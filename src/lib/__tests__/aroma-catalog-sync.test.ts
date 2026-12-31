import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  AromaCatalogStore,
  AROMA_STORAGE_KEYS,
  type KeyValueStorage,
} from '@/lib/aroma-catalog-store';
import {
  AROMA_CATALOG_FILE,
  AromaCatalogDriveSync,
  AromaCatalogMerger,
  type DriveJsonTransport,
} from '@/lib/aroma-catalog-sync';
import {
  AROMA_CATALOG_SCHEMA_VERSION,
  sanitizeAromaCatalogSnapshot,
} from '@/lib/schemas/aroma-catalog.schema';
import {
  TOMBSTONES_STORAGE_KEY,
  isTombstoned,
  recordTombstone,
} from '@/lib/sync-tombstones';
import type { AromaCatalogSnapshot } from '@/types/spirit.types';

class InMemoryStorage implements KeyValueStorage {
  private readonly map = new Map<string, string>();

  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null;
  }

  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }

  removeItem(key: string): void {
    this.map.delete(key);
  }
}

function createEmptySnapshot(updatedAt = '2026-01-01T00:00:00.000Z'): AromaCatalogSnapshot {
  return {
    version: AROMA_CATALOG_SCHEMA_VERSION,
    updatedAt,
    customFlavors: [],
    standardOverrides: {},
    customCategories: [],
    customSubcategories: [],
    deletedDefaultSubcategories: {},
  };
}

describe('Aroma Catalog OOP Architecture (Store, Merger, DriveSync)', () => {
  beforeEach(() => {
    localStorage.removeItem(TOMBSTONES_STORAGE_KEY);
    Object.values(AROMA_STORAGE_KEYS).forEach((k) => localStorage.removeItem(k));
  });

  describe('AromaCatalogStore', () => {
    it('stamps updatedAt on mutations, records tombstones on delete, and clears tombstones on re-create', () => {
      const storage = new InMemoryStorage();
      const store = new AromaCatalogStore(storage);

      store.registerCustomFlavor(
        {
          id: 'custom_manuka_honey_1234',
          name: 'Manuka Honig',
          emoji: '🍯',
          radarDimension: 'cereal',
          categoryId: 'suesse',
        },
        '2026-08-01T10:00:00.000Z'
      );

      const stored = store.getCustomFlavors();
      expect(stored).toHaveLength(1);
      expect(stored[0].updatedAt).toBe('2026-08-01T10:00:00.000Z');
      expect(isTombstoned('custom_manuka_honey_1234')).toBe(false);

      // Delete records tombstone
      store.deleteCustomFlavor('custom_manuka_honey_1234');
      expect(store.getCustomFlavors()).toHaveLength(0);
      expect(isTombstoned('custom_manuka_honey_1234')).toBe(true);

      // Re-create clears tombstone
      store.registerCustomFlavor({
        id: 'custom_manuka_honey_1234',
        name: 'Manuka Honig',
        emoji: '🍯',
        radarDimension: 'cereal',
        categoryId: 'suesse',
      });
      expect(isTombstoned('custom_manuka_honey_1234')).toBe(false);
    });

    it('reads legacy string[] deletedDefaultSubcategories backward-compatibly', () => {
      const storage = new InMemoryStorage();
      storage.setItem(AROMA_STORAGE_KEYS.deletedDefaultSubcategories, JSON.stringify(['sub_zitrus']));
      const store = new AromaCatalogStore(storage);

      const deletedMap = store.getDeletedDefaultSubcategories();
      expect(deletedMap['sub_zitrus']).toBe('1970-01-01T00:00:00.000Z');
    });

    it('exports and applies full snapshots losslessly', () => {
      const source = new AromaCatalogStore(new InMemoryStorage());
      source.registerCustomFlavor(
        {
          id: 'custom_yuzu_99',
          name: 'Yuzu',
          emoji: '🍋',
          radarDimension: 'fruity',
          categoryId: 'fruchtig',
        },
        '2026-08-10T10:00:00.000Z'
      );
      source.upsertCustomCategory(
        {
          id: 'cat_exotic_11',
          name: 'Exotik',
          emoji: '🌺',
          color: '#D81B60',
          radarDimension: 'fruity',
        },
        '2026-08-10T10:00:00.000Z'
      );
      source.saveCustomSubcategory(
        {
          id: 'subcat_asian_citrus_22',
          name: 'Asiatische Zitrus',
          categoryId: 'cat_exotic_11',
          emoji: '🍋',
        },
        '2026-08-10T10:00:00.000Z'
      );

      const snapshot = source.exportSnapshot('2026-08-10T10:00:00.000Z');
      expect(AromaCatalogStore.hasCustomizations(snapshot)).toBe(true);

      const target = new AromaCatalogStore(new InMemoryStorage());
      target.applySnapshot(snapshot);

      expect(target.getCustomFlavors()).toHaveLength(1);
      expect(target.getCustomCategories()).toHaveLength(1);
      expect(target.getRawUserSubcategories()).toHaveLength(1);
    });
  });

  describe('AromaCatalogMerger', () => {
    it('merges concurrent additions from two devices without losing either item', () => {
      const merger = new AromaCatalogMerger(() => false);
      const local: AromaCatalogSnapshot = {
        ...createEmptySnapshot(),
        customFlavors: [
          {
            id: 'custom_device_a',
            name: 'Karamellisierte Birne',
            emoji: '🍐',
            radarDimension: 'fruity',
            updatedAt: '2026-08-10T10:00:00.000Z',
          },
        ],
      };
      const remote: AromaCatalogSnapshot = {
        ...createEmptySnapshot(),
        customFlavors: [
          {
            id: 'custom_device_b',
            name: 'Geräucherte Pflaume',
            emoji: '🍑',
            radarDimension: 'peaty',
            updatedAt: '2026-08-10T10:05:00.000Z',
          },
        ],
      };

      const result = merger.merge(local, remote);
      expect(result.localChanged).toBe(true);
      expect(result.remoteChanged).toBe(true);
      expect(result.pulledItems).toBe(1);
      expect(result.pushedItems).toBe(1);
      expect(result.merged.customFlavors.map((f) => f.id)).toEqual([
        'custom_device_a',
        'custom_device_b',
      ]);
    });

    it('resolves conflicting edits with Last-Write-Wins via updatedAt', () => {
      const merger = new AromaCatalogMerger(() => false);
      const local: AromaCatalogSnapshot = {
        ...createEmptySnapshot(),
        customFlavors: [
          {
            id: 'custom_shared_1',
            name: 'Alter Name',
            emoji: '🥃',
            radarDimension: 'woody',
            updatedAt: '2026-08-10T10:00:00.000Z',
          },
        ],
      };
      const remote: AromaCatalogSnapshot = {
        ...createEmptySnapshot(),
        customFlavors: [
          {
            id: 'custom_shared_1',
            name: 'Neuer Name',
            emoji: '🪵',
            radarDimension: 'woody',
            updatedAt: '2026-08-10T12:00:00.000Z',
          },
        ],
      };

      const result = merger.merge(local, remote);
      expect(result.localChanged).toBe(true);
      expect(result.remoteChanged).toBe(false);
      expect(result.merged.customFlavors[0].name).toBe('Neuer Name');
    });

    it('drops tombstoned aromas during merge so deletions sync cleanly across devices', () => {
      recordTombstone('custom_deleted_aroma', 'aroma');
      const merger = new AromaCatalogMerger(isTombstoned);

      const local = createEmptySnapshot();
      const remote: AromaCatalogSnapshot = {
        ...createEmptySnapshot(),
        customFlavors: [
          {
            id: 'custom_deleted_aroma',
            name: 'Zu löschen',
            emoji: '💨',
            radarDimension: 'peaty',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
      };

      const result = merger.merge(local, remote);
      expect(result.merged.customFlavors).toHaveLength(0);
      expect(result.localChanged).toBe(false);
      expect(result.remoteChanged).toBe(true);
    });

    it('reconciles default subcategory deletion vs newer restoration', () => {
      const merger = new AromaCatalogMerger(() => false);
      const local: AromaCatalogSnapshot = {
        ...createEmptySnapshot(),
        deletedDefaultSubcategories: {
          sub_zitrus: '2026-08-10T10:00:00.000Z',
        },
      };
      const remote: AromaCatalogSnapshot = {
        ...createEmptySnapshot(),
        customSubcategories: [
          {
            id: 'sub_zitrus',
            name: 'Zitrusfrüchte',
            categoryId: 'fruchtig',
            emoji: '🍋',
            updatedAt: '2026-08-10T11:00:00.000Z',
          },
        ],
      };

      const result = merger.merge(local, remote);
      expect(result.merged.customSubcategories).toHaveLength(1);
      expect(result.merged.deletedDefaultSubcategories['sub_zitrus']).toBeUndefined();
    });

    it('reports zero changes when local and remote snapshots are already identical', () => {
      const merger = new AromaCatalogMerger(() => false);
      const snapshot: AromaCatalogSnapshot = {
        ...createEmptySnapshot(),
        customFlavors: [
          {
            id: 'custom_same',
            name: 'Matcha',
            emoji: '🍵',
            radarDimension: 'floral',
            updatedAt: '2026-08-10T10:00:00.000Z',
          },
        ],
      };

      const result = merger.merge(snapshot, { ...snapshot });
      expect(result.localChanged).toBe(false);
      expect(result.remoteChanged).toBe(false);
      expect(result.pulledItems).toBe(0);
      expect(result.pushedItems).toBe(0);
    });
  });

  describe('AromaCatalogDriveSync', () => {
    it('does nothing when neither local nor remote has customizations', async () => {
      const store = new AromaCatalogStore(new InMemoryStorage());
      const transport: DriveJsonTransport = {
        readJson: vi.fn(),
        writeJson: vi.fn(),
      };
      const sync = new AromaCatalogDriveSync(transport, store);

      const res = await sync.sync('root-1', []);
      expect(res.localChanged).toBe(false);
      expect(res.remoteChanged).toBe(false);
      expect(transport.readJson).not.toHaveBeenCalled();
      expect(transport.writeJson).not.toHaveBeenCalled();
    });

    it('uploads _aroma_catalog.json on first sync when local has custom aromas', async () => {
      const store = new AromaCatalogStore(new InMemoryStorage());
      store.registerCustomFlavor({
        id: 'custom_saffron_1',
        name: 'Safran',
        emoji: '🌶️',
        radarDimension: 'spicy',
        categoryId: 'wuerzig',
      });

      const transport: DriveJsonTransport = {
        readJson: vi.fn(),
        writeJson: vi.fn().mockResolvedValue('drive-aroma-file-1'),
      };
      const sync = new AromaCatalogDriveSync(transport, store);

      const res = await sync.sync('root-1', []);
      expect(res.remoteChanged).toBe(true);
      expect(res.pushedItems).toBe(1);
      expect(transport.writeJson).toHaveBeenCalledWith(
        'root-1',
        AROMA_CATALOG_FILE,
        expect.objectContaining({
          customFlavors: expect.arrayContaining([
            expect.objectContaining({ id: 'custom_saffron_1', name: 'Safran' }),
          ]),
        })
      );
    });

    it('pulls remote aromas, merges with local, persists locally, and updates Drive', async () => {
      const store = new AromaCatalogStore(new InMemoryStorage());
      store.registerCustomFlavor(
        {
          id: 'custom_local_only',
          name: 'Lokal-Aroma',
          emoji: '🍯',
          radarDimension: 'cereal',
          categoryId: 'suesse',
        },
        '2026-08-10T10:00:00.000Z'
      );

      const remoteCatalog: AromaCatalogSnapshot = {
        ...createEmptySnapshot('2026-08-10T10:05:00.000Z'),
        customFlavors: [
          {
            id: 'custom_remote_only',
            name: 'Remote-Aroma',
            emoji: '🔥',
            radarDimension: 'peaty',
            categoryId: 'torf',
            updatedAt: '2026-08-10T10:05:00.000Z',
          },
        ],
      };

      const transport: DriveJsonTransport = {
        readJson: vi.fn().mockResolvedValue(remoteCatalog),
        writeJson: vi.fn().mockResolvedValue('drive-aroma-file-1'),
      };
      const sync = new AromaCatalogDriveSync(transport, store);

      const res = await sync.sync('root-1', [
        { id: 'drive-aroma-file-1', name: AROMA_CATALOG_FILE },
      ]);

      expect(res.localChanged).toBe(true);
      expect(res.remoteChanged).toBe(true);
      expect(res.pulledItems).toBe(1);
      expect(res.pushedItems).toBe(1);
      expect(store.getCustomFlavors().map((f) => f.id)).toEqual([
        'custom_local_only',
        'custom_remote_only',
      ]);
      expect(transport.writeJson).toHaveBeenCalledWith(
        'root-1',
        AROMA_CATALOG_FILE,
        expect.objectContaining({
          customFlavors: expect.arrayContaining([
            expect.objectContaining({ id: 'custom_local_only' }),
            expect.objectContaining({ id: 'custom_remote_only' }),
          ]),
        }),
        'drive-aroma-file-1'
      );
    });

    it('skips corrupt remote _aroma_catalog.json non-destructively without overwriting', async () => {
      const store = new AromaCatalogStore(new InMemoryStorage());
      const transport: DriveJsonTransport = {
        readJson: vi.fn().mockResolvedValue({ corrupted: true }),
        writeJson: vi.fn(),
      };
      const sync = new AromaCatalogDriveSync(transport, store);

      const res = await sync.sync('root-1', [
        { id: 'drive-bad-file', name: AROMA_CATALOG_FILE },
      ]);

      expect(res.skippedInvalidRemote).toBe(true);
      expect(transport.writeJson).not.toHaveBeenCalled();
    });
  });

  describe('sanitizeAromaCatalogSnapshot', () => {
    it('rejects unrecognized payloads and sanitizes valid snapshots with legacy deletedDefaultSubcategories array', () => {
      expect(sanitizeAromaCatalogSnapshot(null)).toBeNull();
      expect(sanitizeAromaCatalogSnapshot({ random: 'payload' })).toBeNull();

      const sanitized = sanitizeAromaCatalogSnapshot({
        version: 1,
        updatedAt: '2026-08-10T10:00:00.000Z',
        customFlavors: [
          {
            id: 'custom_ok',
            name: 'Valid Aroma',
            emoji: '🍋',
            radarDimension: 'fruity',
          },
          {
            id: 'bad_dim',
            name: 'Broken',
            emoji: '❌',
            radarDimension: 'invalid_dimension',
          },
        ],
        deletedDefaultSubcategories: ['sub_zitrus'],
      });

      expect(sanitized).not.toBeNull();
      expect(sanitized!.customFlavors).toHaveLength(1);
      expect(sanitized!.customFlavors[0].id).toBe('custom_ok');
      expect(sanitized!.deletedDefaultSubcategories['sub_zitrus']).toBe(
        '2026-08-10T10:00:00.000Z'
      );
    });
  });
});
