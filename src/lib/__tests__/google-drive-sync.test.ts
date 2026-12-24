import { describe, it, expect, vi } from 'vitest';
import {
  sanitizeFileName,
  getDriveSpiritFileName,
  isValidSpiritData,
  parseSingleSpiritFile,
  importJournalFile,
  importSpiritsIntoJournal,
  GOOGLE_DRIVE_ROOT_FOLDER,
  JOURNAL_METADATA_FILE,
} from '../google-drive-sync';
import { Spirit } from '@/types/spirit.types';

// Mock IndexedDB Dexie db
vi.mock('@/lib/db', () => ({
  db: {
    journals: {
      put: vi.fn().mockResolvedValue('j-test-1'),
      update: vi.fn().mockResolvedValue(1),
      delete: vi.fn().mockResolvedValue(undefined),
      toArray: vi.fn().mockResolvedValue([
        {
          id: 'j-1',
          name: 'Islay Malts',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ]),
      where: vi.fn().mockReturnValue({
        anyOf: vi.fn().mockReturnValue({
          toArray: vi.fn().mockResolvedValue([]),
        }),
      }),
    },
    spirits: {
      put: vi.fn().mockResolvedValue('s-test-1'),
      delete: vi.fn().mockResolvedValue(undefined),
      toArray: vi.fn().mockResolvedValue([
        {
          id: 's-1',
          journalId: 'j-1',
          spiritType: 'Single Malt Scotch',
          name: 'Laphroaig 10',
          distillery: 'Laphroaig',
          region: 'Islay',
          abv: 40,
          dateTasted: '2026-01-01',
          rating100: 92,
          starRating: 5,
          colour: 'Pale Gold',
          finishNotes: 'Smoky finish',
          flavorTags: ['Peat'],
          noseProfile: { fruity: 1, floral: 1, spicy: 3, cereal: 1, peaty: 8, sulphury: 0, feinty: 1, nutty: 1, woody: 3, winey: 0, chocolate: 0 },
          tasteProfile: { fruity: 1, floral: 1, spicy: 3, cereal: 1, peaty: 9, sulphury: 0, feinty: 1, nutty: 1, woody: 4, winey: 0, chocolate: 0 },
        },
      ]),
      where: vi.fn().mockReturnValue({
        equals: vi.fn().mockReturnValue({
          delete: vi.fn().mockResolvedValue(0),
        }),
        anyOf: vi.fn().mockReturnValue({
          toArray: vi.fn().mockResolvedValue([]),
        }),
      }),
    },
  },
}));

describe('Google Drive Sync Engine & Rogue-File Guards', () => {
  it('has standard constants defined', () => {
    expect(GOOGLE_DRIVE_ROOT_FOLDER).toBe('Aqua Vitaeum');
    expect(JOURNAL_METADATA_FILE).toBe('_journal.json');
  });

  describe('getDriveSpiritFileName', () => {
    it('constructs canonical spirit_<UUID>.json filenames', () => {
      expect(getDriveSpiritFileName('550e8400-e29b-41d4-a716-446655440000')).toBe(
        'spirit_550e8400-e29b-41d4-a716-446655440000.json'
      );
      expect(getDriveSpiritFileName('abc-123')).toBe('spirit_abc-123.json');
    });
  });

  describe('sanitizeFileName', () => {
    it('strips illegal filesystem and path characters', () => {
      expect(sanitizeFileName('Ardbeg 10: Special Edition/Cask#1?')).toBe('Ardbeg 10_ Special Edition_Cask#1_');
      expect(sanitizeFileName('Glenfiddich <12> *Superb* | Oak')).toBe('Glenfiddich _12_ _Superb_ _ Oak');
    });

    it('handles empty or whitespace strings gracefully', () => {
      expect(sanitizeFileName('')).toBe('Untitled');
      expect(sanitizeFileName('   ')).toBe('Untitled');
    });
  });

  describe('isValidSpiritData (Rogue File & Schema Protection)', () => {
    it('accepts a fully valid Spirit record', () => {
      const validSpirit: Spirit = {
        id: 'spirit-123',
        journalId: 'journal-default',
        spiritType: 'Single Malt Scotch',
        name: 'Lagavulin 16',
        distillery: 'Lagavulin',
        region: 'Islay',
        abv: 43,
        dateTasted: '2026-08-16',
        rating100: 92,
        starRating: 5,
        colour: 'Amber',
        finishNotes: 'Classic maritime peat.',
        flavorTags: ['Peat Smoke', 'Sea Salt'],
        noseProfile: {
          fruity: 4,
          floral: 2,
          spicy: 5,
          cereal: 3,
          peaty: 9,
          sulphury: 1,
          feinty: 3,
          nutty: 4,
          woody: 6,
          winey: 3,
          chocolate: 2,
        },
        tasteProfile: {
          fruity: 3,
          floral: 1,
          spicy: 6,
          cereal: 3,
          peaty: 10,
          sulphury: 1,
          feinty: 4,
          nutty: 5,
          woody: 7,
          winey: 2,
          chocolate: 3,
        },
        createdAt: '2026-08-16T00:00:00.000Z',
        updatedAt: '2026-08-16T00:00:00.000Z',
      };

      expect(isValidSpiritData(validSpirit)).toBe(true);
    });

    it('accepts a blank/in-progress Spirit record with empty name', () => {
      const blankSpirit: Spirit = {
        id: 'spirit-blank-123',
        journalId: 'journal-default',
        spiritType: 'Single Malt Scotch',
        name: '',
        distillery: '',
        region: '',
        abv: 0,
        dateTasted: '',
        rating100: 0,
        starRating: 0,
        colour: 'Clear',
        finishNotes: '',
        flavorTags: [],
        noseProfile: { fruity: 0, floral: 0, spicy: 0, cereal: 0, peaty: 0, sulphury: 0, feinty: 0, nutty: 0, woody: 0, winey: 0, chocolate: 0 },
        tasteProfile: { fruity: 0, floral: 0, spicy: 0, cereal: 0, peaty: 0, sulphury: 0, feinty: 0, nutty: 0, woody: 0, winey: 0, chocolate: 0 },
        createdAt: '2026-08-16T00:00:00.000Z',
        updatedAt: '2026-08-16T00:00:00.000Z',
      };

      expect(isValidSpiritData(blankSpirit)).toBe(true);
    });

    it('rejects rogue foreign files or non-objects', () => {
      expect(isValidSpiritData(null)).toBe(false);
      expect(isValidSpiritData(undefined)).toBe(false);
      expect(isValidSpiritData('random text from a txt file')).toBe(false);
      expect(isValidSpiritData(12345)).toBe(false);
      expect(isValidSpiritData([])).toBe(false);
    });

    it('rejects corrupt or incomplete JSON objects', () => {
      // Missing spiritType
      expect(isValidSpiritData({ id: '1', name: 'Whisky without type' })).toBe(false);

      // Missing name
      expect(isValidSpiritData({ id: '2', spiritType: 'Single Malt Scotch' })).toBe(false);

      // Empty or oversized spirit type
      expect(isValidSpiritData({ id: '3', name: 'Vodka', spiritType: '   ' })).toBe(false);
      expect(isValidSpiritData({ id: '3b', name: 'Vodka', spiritType: 'X'.repeat(151) })).toBe(false);

      // Invalid ABV percentage (>100)
      expect(isValidSpiritData({
        id: '4',
        name: 'Rocket Fuel',
        spiritType: 'Single Malt Scotch',
        abv: 150,
      })).toBe(false);
    });
  });

  function createMockFile(content: string, name: string): File {
    const file = new File([content], name, { type: 'application/json' });
    file.text = async () => content;
    return file;
  }

  describe('parseSingleSpiritFile', () => {
    it('successfully parses and validates a single spirit file', async () => {
      const validSpirit = {
        id: 'spirit-abc',
        journalId: 'journal-123',
        spiritType: 'Bourbon',
        name: 'Woodford Reserve',
        distillery: 'Woodford',
        region: 'Kentucky',
        abv: 45.2,
        dateTasted: '2026-08-16',
        rating100: 88,
        starRating: 4,
        colour: 'Honey',
        finishNotes: 'Rich vanilla caramel finish.',
        flavorTags: ['Vanilla & Honey'],
        noseProfile: { fruity: 2, floral: 1, spicy: 4, cereal: 2, peaty: 0, sulphury: 0, feinty: 1, nutty: 3, woody: 5, winey: 1, chocolate: 2 },
        tasteProfile: { fruity: 2, floral: 0, spicy: 5, cereal: 2, peaty: 0, sulphury: 0, feinty: 1, nutty: 4, woody: 6, winey: 1, chocolate: 3 },
      };

      const file = createMockFile(JSON.stringify(validSpirit), 'Woodford.json');
      const parsed = await parseSingleSpiritFile(file);
      expect(parsed.name).toBe('Woodford Reserve');
      expect(parsed.spiritType).toBe('Bourbon');
    });

    it('throws on invalid or corrupt files', async () => {
      const badFile = createMockFile('not a json string', 'Corrupt.json');
      await expect(parseSingleSpiritFile(badFile)).rejects.toThrow();
    });
  });

  describe('importJournalFile', () => {
    it('successfully parses and imports journals and spirits', async () => {
      const validPayload = {
        version: '1.0',
        exportedAt: '2026-08-16T00:00:00.000Z',
        type: 'journal-export',
        journals: [
          { id: 'j-test-1', name: 'Islay Malts', description: 'Torfige Whiskys' }
        ],
        spirits: [
          {
            id: 's-test-1',
            journalId: 'j-test-1',
            spiritType: 'Single Malt Scotch',
            name: 'Laphroaig 10',
            distillery: 'Laphroaig',
            region: 'Islay',
            abv: 40,
            dateTasted: '2026-08-16',
            rating100: 90,
            starRating: 5,
            colour: 'Straw',
            finishNotes: 'Long smoky finish',
            flavorTags: ['Peat Smoke'],
            noseProfile: { fruity: 1, floral: 0, spicy: 3, cereal: 1, peaty: 10, sulphury: 0, feinty: 3, nutty: 2, woody: 4, winey: 0, chocolate: 1 },
            tasteProfile: { fruity: 1, floral: 0, spicy: 4, cereal: 1, peaty: 10, sulphury: 0, feinty: 3, nutty: 2, woody: 5, winey: 0, chocolate: 1 },
          }
        ]
      };

      const file = createMockFile(JSON.stringify(validPayload), 'Journal - Islay Malts.json');
      const result = await importJournalFile(file);
      expect(result.journalCount).toBe(1);
      expect(result.spiritCount).toBe(1);
    });

    it('successfully parses and imports spirits-only export payloads', async () => {
      const spiritsPayload = {
        version: '1.0',
        exportedAt: '2026-08-16T00:00:00.000Z',
        type: 'spirits-export',
        journalName: 'Islay Malts',
        spirits: [
          {
            id: 's-test-2',
            journalId: 'j-test-1',
            spiritType: 'Single Malt Scotch',
            name: 'Bowmore 15',
            distillery: 'Bowmore',
            region: 'Islay',
            abv: 43,
            dateTasted: '2026-08-16',
            rating100: 88,
            starRating: 4,
            colour: 'Amber',
            flavorTags: ['Dark Chocolate'],
            noseProfile: { fruity: 2, floral: 0, spicy: 2, cereal: 1, peaty: 6, sulphury: 0, feinty: 1, nutty: 3, woody: 4, winey: 5, chocolate: 6 },
            tasteProfile: { fruity: 2, floral: 0, spicy: 3, cereal: 1, peaty: 5, sulphury: 0, feinty: 1, nutty: 3, woody: 5, winey: 6, chocolate: 7 },
          },
        ],
      };

      const file = createMockFile(JSON.stringify(spiritsPayload), 'Notes - Islay Malts-1-2026-08-16.json');
      const result = await importJournalFile(file);
      expect(result.journalCount).toBe(0);
      expect(result.spiritCount).toBe(1);
    });

    it('rejects completely invalid journal files', async () => {
      const invalidFile = createMockFile('{"something": "wrong"}', 'Invalid.json');
      await expect(importJournalFile(invalidFile)).rejects.toThrow();
    });
  });

  describe('importSpiritsIntoJournal', () => {
    it('imports single spirit note assigning target journalId and new UUID v4', async () => {
      const singleSpirit = {
        id: 'old-uuid-from-friend',
        journalId: 'friends-journal',
        spiritType: 'Single Malt Scotch',
        name: 'Ardbeg Corryvreckan',
        distillery: 'Ardbeg',
        region: 'Islay',
        abv: 57.1,
        dateTasted: '2026-08-16',
        rating100: 94,
        starRating: 5,
        colour: 'Amber',
        finishNotes: 'Intense peppery finish.',
        flavorTags: ['Sea Salt', 'Black Pepper'],
        noseProfile: { fruity: 2, floral: 0, spicy: 6, cereal: 2, peaty: 10, sulphury: 0, feinty: 4, nutty: 3, woody: 5, winey: 2, chocolate: 4 },
        tasteProfile: { fruity: 2, floral: 0, spicy: 7, cereal: 2, peaty: 10, sulphury: 0, feinty: 4, nutty: 3, woody: 6, winey: 2, chocolate: 4 },
      };

      const file = createMockFile(JSON.stringify(singleSpirit), 'Ardbeg - Corryvreckan.json');
      const result = await importSpiritsIntoJournal(file, 'my-target-journal-123');

      expect(result.importedCount).toBe(1);
    });

    it('imports multi-spirit export payload assigning target journalId', async () => {
      const multiPayload = {
        version: '1.0',
        exportedAt: '2026-08-16T00:00:00.000Z',
        type: 'spirits-export',
        journalName: 'Islay Malts',
        spirits: [
          {
            id: 'old-id-1',
            journalId: 'old-journal',
            spiritType: 'Single Malt Scotch',
            name: 'Talisker 10',
            distillery: 'Talisker',
            region: 'Islands',
            abv: 45.8,
            dateTasted: '2026-08-16',
            rating100: 89,
            starRating: 4.5,
            colour: 'Gold',
            finishNotes: 'Smoky pepper finish',
            flavorTags: ['Maritime'],
            noseProfile: { fruity: 3, floral: 1, spicy: 5, cereal: 2, peaty: 7, sulphury: 0, feinty: 2, nutty: 2, woody: 4, winey: 1, chocolate: 1 },
            tasteProfile: { fruity: 3, floral: 1, spicy: 6, cereal: 2, peaty: 8, sulphury: 0, feinty: 2, nutty: 2, woody: 5, winey: 1, chocolate: 1 },
          },
          {
            id: 'old-id-2',
            journalId: 'old-journal',
            spiritType: 'Single Malt Scotch',
            name: 'Highland Park 12',
            distillery: 'Highland Park',
            region: 'Islands',
            abv: 40,
            dateTasted: '2026-08-16',
            rating100: 86,
            starRating: 4,
            colour: 'Gold',
            finishNotes: 'Heather honey smoke',
            flavorTags: ['Honey', 'Heather Smoke'],
            noseProfile: { fruity: 4, floral: 3, spicy: 3, cereal: 3, peaty: 4, sulphury: 0, feinty: 2, nutty: 3, woody: 4, winey: 2, chocolate: 2 },
            tasteProfile: { fruity: 4, floral: 2, spicy: 3, cereal: 3, peaty: 4, sulphury: 0, feinty: 2, nutty: 3, woody: 4, winey: 2, chocolate: 2 },
          },
        ],
      };

      const file = createMockFile(JSON.stringify(multiPayload), 'Islay-Export.json');
      const result = await importSpiritsIntoJournal(file, 'my-target-journal-123');

      expect(result.importedCount).toBe(2);
    });

    it('rejects corrupt tasting note files', async () => {
      const corruptFile = createMockFile('not valid json at all', 'Corrupt.json');
      await expect(importSpiritsIntoJournal(corruptFile, 'target-journal')).rejects.toThrow();
    });
  });

  describe('renameDriveFile', () => {
    it('sends PATCH request to Google Drive API with new name', async () => {
      const { renameDriveFile } = await import('../google-drive-sync');

      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ id: 'folder-123', name: 'Renamed Folder' }),
      });
      vi.stubGlobal('fetch', mockFetch);

      await renameDriveFile('mock-token-123', 'folder-123', 'Hebriden Malts');

      expect(mockFetch).toHaveBeenCalledWith(
        'https://www.googleapis.com/drive/v3/files/folder-123',
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ name: 'Hebriden Malts' }),
        })
      );

      const callArgs = mockFetch.mock.calls[0];
      const headers = callArgs[1].headers as Headers;
      expect(headers.get('Authorization')).toBe('Bearer mock-token-123');
      expect(headers.get('Content-Type')).toBe('application/json');

      vi.restoreAllMocks();
    });
  });

  describe('Local Backup & File Export Functions', () => {
    it('executes downloadLocalBackupFile and triggers anchor click', async () => {
      const { downloadLocalBackupFile } = await import('../google-drive-sync');
      const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

      await downloadLocalBackupFile();

      expect(clickSpy).toHaveBeenCalled();
      clickSpy.mockRestore();
    });

    it('executes exportSingleSpiritFile and triggers anchor click', async () => {
      const { exportSingleSpiritFile } = await import('../google-drive-sync');
      const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

      const mockSpirit: Spirit = {
        id: 's-exp-1',
        journalId: 'j-1',
        spiritType: 'Single Malt Scotch',
        name: 'Bowmore 12',
        distillery: 'Bowmore',
        region: 'Islay',
        abv: 40,
        dateTasted: '2026-01-01',
        rating100: 85,
        starRating: 4,
        colour: 'Warm Amber',
        finishNotes: 'Gentle peat and citrus',
        flavorTags: ['Peat'],
        noseProfile: { fruity: 2, floral: 1, spicy: 2, cereal: 2, peaty: 5, sulphury: 0, feinty: 1, nutty: 2, woody: 3, winey: 1, chocolate: 1 },
        tasteProfile: { fruity: 3, floral: 1, spicy: 2, cereal: 2, peaty: 5, sulphury: 0, feinty: 1, nutty: 2, woody: 3, winey: 1, chocolate: 1 },
      };

      exportSingleSpiritFile(mockSpirit);

      expect(clickSpy).toHaveBeenCalled();
      clickSpy.mockRestore();
    });

    it('executes exportJournalsToFile and exportSpiritsToFile', async () => {
      const { exportJournalsToFile, exportSpiritsToFile } = await import('../google-drive-sync');
      const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

      await exportJournalsToFile(['j-1']);
      await exportSpiritsToFile(['s-1', 's-2'], 'Islay Collection');

      expect(clickSpy).toHaveBeenCalled();
      clickSpy.mockRestore();
    });

    it('imports local backup file with validation', async () => {
      const { importLocalBackupFile } = await import('../google-drive-sync');
      const backupData = {
        version: 3,
        exportedAt: '2026-01-01T00:00:00.000Z',
        journals: [
          {
            id: 'b-j-1',
            name: 'Backup Journal',
            createdAt: '2026-01-01',
            updatedAt: '2026-01-01',
          },
        ],
        spirits: [
          {
            id: 'b-s-1',
            journalId: 'b-j-1',
            spiritType: 'Single Malt Scotch',
            name: 'Backup Spirit',
            distillery: 'Distillery',
            region: 'Region',
            abv: 43,
            dateTasted: '2026-01-01',
            rating100: 88,
            starRating: 4,
            colour: 'Old Gold',
            finishNotes: 'Finish notes',
            flavorTags: ['Vanilla'],
            noseProfile: { fruity: 2, floral: 1, spicy: 2, cereal: 2, peaty: 0, sulphury: 0, feinty: 1, nutty: 2, woody: 3, winey: 1, chocolate: 1 },
            tasteProfile: { fruity: 2, floral: 1, spicy: 2, cereal: 2, peaty: 0, sulphury: 0, feinty: 1, nutty: 2, woody: 3, winey: 1, chocolate: 1 },
          },
        ],
      };

      const file = new File([JSON.stringify(backupData)], 'backup.json', { type: 'application/json' });
      const result = await importLocalBackupFile(file);

      expect(result.importedJournals).toBe(1);
      expect(result.importedSpirits).toBe(1);
    });
  });

  describe('performGoogleDriveSync Engine Integration', () => {
    it('executes delta sync with mocked Google Drive API endpoints', async () => {
      const { performGoogleDriveSync } = await import('../google-drive-sync');

      // Mock fetch responses for folder lookup and file queries
      const mockFetch = vi.fn().mockImplementation((url: string) => {
        if (url.includes('mimeType = \'application/vnd.google-apps.folder\'')) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ files: [{ id: 'root-folder-id', name: 'Aqua Vitaeum' }] }),
          });
        }
        if (url.includes('parents in \'root-folder-id\'')) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({
              files: [
                {
                  id: 'journal-folder-1',
                  name: 'Islay Malts',
                  mimeType: 'application/vnd.google-apps.folder',
                  modifiedTime: '2026-01-01T00:00:00.000Z',
                },
              ],
            }),
          });
        }
        if (url.includes('parents in \'journal-folder-1\'')) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({
              files: [
                {
                  id: 'metadata-file-1',
                  name: '_journal.json',
                  mimeType: 'application/json',
                  modifiedTime: '2026-01-01T00:00:00.000Z',
                },
              ],
            }),
          });
        }
        if (url.includes('/files/metadata-file-1?alt=media')) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({
              id: 'remote-j-1',
              name: 'Islay Malts',
              createdAt: '2026-01-01T00:00:00.000Z',
              updatedAt: '2026-01-01T00:00:00.000Z',
            }),
          });
        }
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ id: 'file-created-id' }),
        });
      });

      vi.stubGlobal('fetch', mockFetch);

      const result = await performGoogleDriveSync('mock-access-token');
      expect(result).toBeDefined();
      expect(result.lastSyncedAt).toBeDefined();

      vi.restoreAllMocks();
    });

    it('pulls legacy alpha spirit with string glance, custom spiritType/glance, migrates valid legacy file, and does NOT delete invalid files', async () => {
      const { performGoogleDriveSync } = await import('../google-drive-sync');
      const { db } = await import('@/lib/db');

      const deletedFileIds: string[] = [];
      const uploadedBodies: Array<{ url: string; method?: string; body?: unknown }> = [];

      const mockFetch = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
        const decodedUrl = decodeURIComponent(url);
        const method = init?.method || 'GET';

        if (method === 'DELETE') {
          deletedFileIds.push(url);
          return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
        }

        if (url.includes('/upload/drive/v3/files')) {
          uploadedBodies.push({ url, method, body: init?.body });
          return Promise.resolve({ ok: true, json: () => Promise.resolve({ id: 'uploaded-file-id' }) });
        }

        // Root folder lookup
        if (decodedUrl.includes("name='Aqua Vitaeum'")) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ files: [{ id: 'root-folder-id', name: 'Aqua Vitaeum' }] }),
          });
        }

        // Subfolders in root
        if (
          decodedUrl.includes("mimeType='application/vnd.google-apps.folder'") &&
          decodedUrl.includes("'root-folder-id' in parents")
        ) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                files: [
                  {
                    id: 'journal-folder-1',
                    name: 'Islay Malts',
                    mimeType: 'application/vnd.google-apps.folder',
                    modifiedTime: '2026-01-01T00:00:00.000Z',
                  },
                ],
              }),
          });
        }

        // Files in root (no _deletions.json)
        if (decodedUrl.includes("'root-folder-id' in parents")) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ files: [] }),
          });
        }

        // Files in journal folder: canonical alpha note + legacy named alpha note + rogue JSON file
        if (decodedUrl.includes("'journal-folder-1' in parents")) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                files: [
                  {
                    id: 'meta-1',
                    name: '_journal.json',
                    mimeType: 'application/json',
                    modifiedTime: '2026-01-01T00:00:00.000Z',
                  },
                  {
                    id: 'alpha-canonical-file',
                    name: 'spirit_new-1734567890123.json',
                    mimeType: 'application/json',
                    modifiedTime: '2026-02-01T00:00:00.000Z',
                  },
                  {
                    id: 'alpha-legacy-named-file',
                    name: 'Ardbeg - Ten.json',
                    mimeType: 'application/json',
                    modifiedTime: '2026-01-15T00:00:00.000Z',
                  },
                  {
                    id: 'rogue-user-file',
                    name: 'notes-other-app.json',
                    mimeType: 'application/json',
                    modifiedTime: '2026-01-20T00:00:00.000Z',
                  },
                ],
              }),
          });
        }

        if (url.includes('/files/meta-1?alt=media')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                id: 'j-1',
                name: 'Islay Malts',
                createdAt: '2026-01-01T00:00:00.000Z',
                updatedAt: '2026-01-01T00:00:00.000Z',
              }),
          });
        }

        if (url.includes('/files/alpha-canonical-file?alt=media')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                id: 'new-1734567890123',
                journalId: 'j-1',
                spiritType: 'Single Malt', // custom free-text spiritType
                name: 'Lagavulin 8',
                distillery: 'Lagavulin',
                region: 'Islay',
                abv: 48,
                dateTasted: '2026-01-10',
                rating100: 88,
                starRating: 4.5,
                colour: 'Gold',
                glance: 'Smooth', // legacy string glance!
                finishNotes: 'Crisp peat',
                flavorTags: ['Peat'],
              }),
          });
        }

        if (url.includes('/files/alpha-legacy-named-file?alt=media')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                id: 'new-1734567890555',
                journalId: 'j-1',
                spiritType: 'Single Malt Scotch',
                name: 'Ardbeg 10',
                distillery: 'Ardbeg',
                region: 'Islay',
                abv: 46,
                dateTasted: '2026-01-05',
                rating100: 91,
                starRating: 4.5,
                colour: 'Straw',
                glance: 'Oily', // legacy string glance!
                finishNotes: 'Long smoky finish',
                flavorTags: ['Peat Smoke'],
              }),
          });
        }

        if (url.includes('/files/rogue-user-file?alt=media')) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ arbitrary: 'unrelated user json' }),
          });
        }

        return Promise.resolve({ ok: true, json: () => Promise.resolve({ files: [] }) });
      });

      vi.stubGlobal('fetch', mockFetch);
      vi.mocked(db.spirits.put).mockClear();

      const stats = await performGoogleDriveSync('mock-access-token');

      // Both alpha spirits were pulled and normalized (glance -> string[])
      expect(stats.pulledSpirits).toBe(2);
      // Only the truly unrecognized rogue file was skipped
      expect(stats.skippedInvalidFiles).toBe(1);
      // Valid legacy named file was migrated and its old duplicate removed,
      // while the unrecognized rogue file was NOT deleted!
      expect(deletedFileIds.some((u) => u.includes('alpha-legacy-named-file'))).toBe(true);
      expect(deletedFileIds.some((u) => u.includes('rogue-user-file'))).toBe(false);

      const savedCanonical = vi.mocked(db.spirits.put).mock.calls.find(
        (call) => call[0].id === 'new-1734567890123'
      )?.[0];
      expect(savedCanonical).toBeDefined();
      expect(savedCanonical?.glance).toEqual(['Smooth']);
      expect(savedCanonical?.spiritType).toBe('Single Malt');

      const savedLegacyNamed = vi.mocked(db.spirits.put).mock.calls.find(
        (call) => call[0].id === 'new-1734567890555'
      )?.[0];
      expect(savedLegacyNamed).toBeDefined();
      expect(savedLegacyNamed?.glance).toEqual(['Oily']);

      // Canonical file for migrated legacy note was uploaded
      expect(
        uploadedBodies.some((req) => String(req.body).includes('spirit_new-1734567890555.json'))
      ).toBe(true);

      vi.restoreAllMocks();
    });

    it('imports legacy alpha backup JSON with string glance losslessly', async () => {
      const { importLocalBackupFile } = await import('../google-drive-sync');
      const legacyBackup = {
        version: 2,
        exportedAt: '2026-01-10T00:00:00.000Z',
        journals: [
          {
            id: 'default-compendium',
            name: 'My Journal',
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
        spirits: [
          {
            id: 'new-1734567890777',
            journalId: 'default-compendium',
            spiritType: 'Single Malt',
            name: 'Glenfarclas 15',
            distillery: 'Glenfarclas',
            region: 'Speyside',
            abv: 46,
            dateTasted: '2026-01-08',
            rating100: 90,
            starRating: 4.5,
            colour: 'Amber',
            glance: 'Smooth',
            finishNotes: 'Sherry oak',
            flavorTags: ['Sherry'],
          },
        ],
      };

      const file = createMockFile(JSON.stringify(legacyBackup), 'legacy-backup.json');
      const result = await importLocalBackupFile(file);
      expect(result.importedJournals).toBe(1);
      expect(result.importedSpirits).toBe(1);
    });

    it('restores custom aromas from v4 full backup file via AromaCatalogMerger', async () => {
      const { importLocalBackupFile } = await import('../google-drive-sync');
      const { aromaCatalogStore } = await import('../aroma-catalog-store');

      aromaCatalogStore.setCustomFlavors([]);

      const v4Backup = {
        version: 4,
        exportedAt: '2026-08-20T00:00:00.000Z',
        journals: [],
        spirits: [],
        aromaCatalog: {
          version: 1,
          updatedAt: '2026-08-20T00:00:00.000Z',
          customFlavors: [
            {
              id: 'custom_backup_bergamot',
              name: 'Kandierte Bergamotte',
              emoji: '🍋',
              radarDimension: 'fruity',
              categoryId: 'fruchtig',
              updatedAt: '2026-08-20T00:00:00.000Z',
            },
          ],
          standardOverrides: {},
          customCategories: [],
          customSubcategories: [],
          deletedDefaultSubcategories: {},
        },
      };

      const file = createMockFile(JSON.stringify(v4Backup), 'v4-backup.json');
      await importLocalBackupFile(file);

      expect(
        aromaCatalogStore.getCustomFlavors().some((f) => f.id === 'custom_backup_bergamot')
      ).toBe(true);

      // Clean up after test
      aromaCatalogStore.setCustomFlavors([]);
    });
  });
});
