import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { db } from '@/lib/db';
import { makeJournal, makeSpirit } from '@/test/fixtures/spirit.factory';
import {
  listDriveFiles,
  performGoogleDriveSync,
  DriveApiError,
} from '@/lib/google-drive-sync';
import {
  upsertSpiritIfNewer,
  deleteJournalCascade,
  bulkPurgeAromasFromSpirits,
  bulkRenameAromaInSpirits,
} from '@/lib/repositories/spirit-repository';
import { parseSpiritData, validateSpirit } from '@/lib/schemas/spirit.schema';
import { parseJournalData } from '@/lib/schemas/journal.schema';
import { parseDeletionsManifest } from '@/lib/schemas/deletions.schema';
import { getActiveAiApiKey } from '@/services/ai-assistant-service';
import { isTombstoned } from '@/lib/sync-tombstones';

describe('Phase 1: Data Integrity, Sync Correctness, Zod Schemas & Strict BYOK', () => {
  beforeEach(async () => {
    await db.spirits.clear();
    await db.journals.clear();
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('Strict BYOK Security (Zero NEXT_PUBLIC_GEMINI_API_KEY fallback)', () => {
    it('ignores process.env.NEXT_PUBLIC_GEMINI_API_KEY so keys are never leaked into static bundles', () => {
      const prev = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
      process.env.NEXT_PUBLIC_GEMINI_API_KEY = 'AIzaShouldNeverBeUsedInBundle12345';
      try {
        expect(getActiveAiApiKey()).toBeUndefined();
      } finally {
        if (prev === undefined) delete process.env.NEXT_PUBLIC_GEMINI_API_KEY;
        else process.env.NEXT_PUBLIC_GEMINI_API_KEY = prev;
      }
    });
  });

  describe('Zod v4 Schema Security & Hardening', () => {
    it('strips unknown injected keys and rejects remote http/https tracking pixel image URLs', () => {
      const validWithExtra = {
        ...makeSpirit({ id: 'zod-1' }),
        __injectedEvilProp: 'pwned',
      };
      const parsed = parseSpiritData(validWithExtra);
      expect(parsed).not.toBeNull();
      expect((parsed as unknown as Record<string, unknown>).__injectedEvilProp).toBeUndefined();

      const withTrackingPixel = {
        ...makeSpirit({ id: 'zod-2' }),
        images: ['https://tracker.evil.example/pixel.png'],
      };
      expect(parseSpiritData(withTrackingPixel)).toBeNull();

      const withSvgScript = {
        ...makeSpirit({ id: 'zod-3' }),
        thumbnailImage: 'data:image/svg+xml;base64,PHNjcmlwdD4=',
      };
      expect(parseSpiritData(withSvgScript)).toBeNull();

      const withSafeBase64 = {
        ...makeSpirit({ id: 'zod-4' }),
        images: ['data:image/jpeg;base64,/9j/4AAQSkZJRg=='],
      };
      expect(parseSpiritData(withSafeBase64)).not.toBeNull();
    });

    it('rejects malformed finishCurves (null entry) and stringified numbers without throwing TypeError', () => {
      const nullCurve = {
        spiritType: 'Single Malt Scotch',
        finishCurves: { Peat: null } as unknown as Record<string, never>,
      };
      expect(() => validateSpirit(nullCurve)).not.toThrow();
      expect(validateSpirit(nullCurve).valid).toBe(false);

      const stringNumber = {
        spiritType: 'Bourbon',
        rating100: '50' as unknown as number,
      };
      expect(validateSpirit(stringNumber).valid).toBe(false);
    });

    it('validates _journal.json and _deletions.json payloads and strips rogue entries', () => {
      const journalWithPixel = parseJournalData({
        id: 'j-1',
        name: 'Test',
        coverImage: 'https://evil.example/track.jpg',
      });
      expect(journalWithPixel).toBeNull();

      const validJournal = parseJournalData({
        id: 'j-1',
        name: 'Islay Shelf',
        rogueKey: true,
      });
      expect(validJournal).not.toBeNull();
      expect((validJournal as unknown as Record<string, unknown>).rogueKey).toBeUndefined();

      const deletions = parseDeletionsManifest({
        deletions: {
          'valid-id': { type: 'spirit', deletedAt: '2026-06-01T10:00:00.000Z' },
          'bad-ts': { type: 'spirit', deletedAt: 'not-a-timestamp' },
          'bad-type': { type: 'evil_type', deletedAt: '2026-06-01T10:00:00.000Z' },
        },
      });
      expect(deletions).toEqual({
        'valid-id': { type: 'spirit', deletedAt: '2026-06-01T10:00:00.000Z' },
      });
    });
  });

  describe('Transactional Dexie Repository (Lost-Update Race & Atomic Cascades)', () => {
    it('refuses to overwrite a newer local edit during sync (Lost-Update protection)', async () => {
      const newerLocal = makeSpirit({
        id: 'race-spirit-1',
        name: 'Local Fresh Edit',
        updatedAt: '2026-06-15T12:05:00.000Z',
      });
      await db.spirits.put(newerLocal);

      const staleRemote = makeSpirit({
        id: 'race-spirit-1',
        name: 'Stale Remote Version',
        updatedAt: '2026-06-15T12:00:00.000Z',
      });

      const res = await upsertSpiritIfNewer(staleRemote);
      expect(res.written).toBe(false);

      const stored = await db.spirits.get('race-spirit-1');
      expect(stored?.name).toBe('Local Fresh Edit');
    });

    it('atomically cascades journal deletion and records tombstones after commit', async () => {
      const j = makeJournal({ id: 'j-cascade' });
      const s1 = makeSpirit({ id: 's-c1', journalId: 'j-cascade' });
      const s2 = makeSpirit({ id: 's-c2', journalId: 'j-cascade' });
      await db.journals.put(j);
      await db.spirits.bulkPut([s1, s2]);

      const deletedIds = await deleteJournalCascade('j-cascade');
      expect(deletedIds.sort()).toEqual(['s-c1', 's-c2']);
      expect(await db.journals.get('j-cascade')).toBeUndefined();
      expect(await db.spirits.where('journalId').equals('j-cascade').count()).toBe(0);
      expect(isTombstoned('j-cascade')).toBe(true);
      expect(isTombstoned('s-c1')).toBe(true);
      expect(isTombstoned('s-c2')).toBe(true);
    });

    it('atomically renames and purges aromas across multiple spirits', async () => {
      const s1 = makeSpirit({
        id: 's-a1',
        flavorTags: ['Peat Smoke', 'Vanilla'],
        noseFlavorTags: ['Peat Smoke'],
        noseTagIntensities: { 'Peat Smoke': 9 },
      });
      const s2 = makeSpirit({
        id: 's-a2',
        flavorTags: ['Peat Smoke'],
        tasteFlavorTags: ['Peat Smoke'],
      });
      await db.spirits.bulkPut([s1, s2]);

      const renamed = await bulkRenameAromaInSpirits(
        (t) => t.toLowerCase() === 'peat smoke',
        'Islay Peat'
      );
      expect(renamed).toBe(2);
      expect((await db.spirits.get('s-a1'))?.noseFlavorTags).toEqual(['Islay Peat']);
      expect((await db.spirits.get('s-a1'))?.noseTagIntensities).toEqual({ 'Islay Peat': 9 });

      const purged = await bulkPurgeAromasFromSpirits([
        {
          type: 'custom',
          cf: { id: 'custom-peat', name: 'Islay Peat', radarDimension: 'peaty' },
        },
      ]);
      expect(purged).toBe(2);
      expect((await db.spirits.get('s-a1'))?.flavorTags).toEqual(['Vanilla']);
      expect((await db.spirits.get('s-a2'))?.tasteFlavorTags).toEqual([]);
    });
  });

  describe('Google Drive Sync Critical Fixes (C1, C2, C3)', () => {
    it('C2: paginates through all nextPageToken pages in listDriveFiles', async () => {
      const mockFetch = vi.fn().mockImplementation((url: string) => {
        if (url.includes('pageToken=page-2')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                files: [{ id: 'f-101', name: 'spirit_101.json', mimeType: 'application/json' }],
              }),
          });
        }
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              files: [{ id: 'f-1', name: 'spirit_1.json', mimeType: 'application/json' }],
              nextPageToken: 'page-2',
            }),
        });
      });
      vi.stubGlobal('fetch', mockFetch);

      const files = await listDriveFiles('token', 'folder-1');
      expect(files).toHaveLength(2);
      expect(files.map((f) => f.id)).toEqual(['f-1', 'f-101']);
      expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    it('C1: merges spirits from duplicate journal folders BEFORE deleting the duplicate folder', async () => {
      const journal = makeJournal({
        id: 'j-dup',
        name: 'Islay Shelf',
        updatedAt: '2026-06-01T10:00:00.000Z',
      });
      await db.journals.put(journal);

      const rescuedSpirit = makeSpirit({
        id: 'spirit-only-in-dup',
        journalId: 'j-dup',
        name: 'Rescued Port Ellen',
        updatedAt: '2026-06-02T10:00:00.000Z',
      });

      const operations: string[] = [];

      const mockFetch = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
        const decoded = decodeURIComponent(url);
        const method = init?.method || 'GET';

        if (method === 'DELETE') {
          operations.push(`DELETE:${url}`);
          return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
        }
        if (url.includes('/upload/drive/v3/files')) {
          operations.push(`UPLOAD:${method}`);
          return Promise.resolve({ ok: true, json: () => Promise.resolve({ id: 'new-file-id' }) });
        }
        if (decoded.includes("name='Aqua Vitaeum'")) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ files: [{ id: 'root-id', name: 'Aqua Vitaeum' }] }),
          });
        }
        if (
          decoded.includes("mimeType='application/vnd.google-apps.folder'") &&
          decoded.includes("'root-id' in parents")
        ) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                files: [
                  { id: 'folder-primary', name: 'Islay Shelf', mimeType: 'application/vnd.google-apps.folder' },
                  { id: 'folder-duplicate', name: 'Islay Shelf', mimeType: 'application/vnd.google-apps.folder' },
                ],
              }),
          });
        }
        if (decoded.includes("'root-id' in parents")) {
          return Promise.resolve({ ok: true, json: () => Promise.resolve({ files: [] }) });
        }
        if (decoded.includes("'folder-primary' in parents")) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                files: [{ id: 'meta-primary', name: '_journal.json', mimeType: 'application/json' }],
              }),
          });
        }
        if (decoded.includes("'folder-duplicate' in parents")) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                files: [
                  { id: 'meta-dup', name: '_journal.json', mimeType: 'application/json' },
                  {
                    id: 'file-rescued',
                    name: 'spirit_spirit-only-in-dup.json',
                    mimeType: 'application/json',
                    appProperties: { recordUpdatedAt: rescuedSpirit.updatedAt },
                  },
                ],
              }),
          });
        }
        if (url.includes('/files/meta-primary?alt=media') || url.includes('/files/meta-dup?alt=media')) {
          return Promise.resolve({ ok: true, json: () => Promise.resolve(journal) });
        }
        if (url.includes('/files/file-rescued?alt=media')) {
          operations.push('READ:file-rescued');
          return Promise.resolve({ ok: true, json: () => Promise.resolve(rescuedSpirit) });
        }
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ files: [] }) });
      });

      vi.stubGlobal('fetch', mockFetch);

      const stats = await performGoogleDriveSync('token');
      expect(stats.pulledSpirits).toBe(1);

      // Spirit from duplicate folder MUST be preserved locally
      const saved = await db.spirits.get('spirit-only-in-dup');
      expect(saved?.name).toBe('Rescued Port Ellen');

      // Duplicate folder MUST be read BEFORE it is deleted
      const readIdx = operations.indexOf('READ:file-rescued');
      const deleteIdx = operations.findIndex((op) => op.includes('DELETE:') && op.includes('folder-duplicate'));
      expect(readIdx).toBeGreaterThanOrEqual(0);
      expect(deleteIdx).toBeGreaterThan(readIdx);
    });

    it('C3: performs ZERO redundant spirit downloads on idle sync when appProperties.recordUpdatedAt matches local updatedAt', async () => {
      const journal = makeJournal({
        id: 'j-idle',
        name: 'Idle Journal',
        updatedAt: '2026-06-01T10:00:00.000Z',
      });
      const spirit = makeSpirit({
        id: 's-idle-1',
        journalId: 'j-idle',
        updatedAt: '2026-06-01T10:00:00.000Z',
      });
      await db.journals.put(journal);
      await db.spirits.put(spirit);

      const downloadedFileIds: string[] = [];

      const mockFetch = vi.fn().mockImplementation((url: string) => {
        const decoded = decodeURIComponent(url);
        if (url.includes('?alt=media')) {
          downloadedFileIds.push(url);
        }
        if (decoded.includes("name='Aqua Vitaeum'")) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ files: [{ id: 'root-id', name: 'Aqua Vitaeum' }] }),
          });
        }
        if (
          decoded.includes("mimeType='application/vnd.google-apps.folder'") &&
          decoded.includes("'root-id' in parents")
        ) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                files: [{ id: 'f-idle', name: 'Idle Journal', mimeType: 'application/vnd.google-apps.folder' }],
              }),
          });
        }
        if (decoded.includes("'root-id' in parents")) {
          return Promise.resolve({ ok: true, json: () => Promise.resolve({ files: [] }) });
        }
        if (decoded.includes("'f-idle' in parents")) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                files: [
                  {
                    id: 'meta-idle',
                    name: '_journal.json',
                    mimeType: 'application/json',
                    modifiedTime: '2026-06-01T10:00:05.000Z', // 5s newer Drive server clock!
                    appProperties: { recordUpdatedAt: '2026-06-01T10:00:00.000Z' },
                  },
                  {
                    id: 'spirit-idle-file',
                    name: 'spirit_s-idle-1.json',
                    mimeType: 'application/json',
                    modifiedTime: '2026-06-01T10:00:05.000Z', // 5s newer Drive server clock!
                    appProperties: { recordUpdatedAt: '2026-06-01T10:00:00.000Z' },
                  },
                ],
              }),
          });
        }
        if (url.includes('/files/meta-idle?alt=media')) {
          return Promise.resolve({ ok: true, json: () => Promise.resolve(journal) });
        }
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ id: 'ok' }) });
      });

      vi.stubGlobal('fetch', mockFetch);

      const stats = await performGoogleDriveSync('token');
      expect(stats.pulledSpirits).toBe(0);
      expect(stats.pushedSpirits).toBe(0);
      expect(downloadedFileIds.some((u) => u.includes('spirit-idle-file'))).toBe(false);
    });

    it('propagates DriveApiError on 401 auth failure instead of swallowing as skippedInvalidFiles', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: false,
          status: 401,
          statusText: 'Unauthorized',
          text: async () => 'Invalid Credentials',
        })
      );

      await expect(performGoogleDriveSync('expired-token')).rejects.toBeInstanceOf(DriveApiError);
    });
  });
});
