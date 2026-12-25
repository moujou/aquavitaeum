import Dexie, { type Table, type Transaction } from 'dexie';
import { AromaCatalogSnapshot, Journal, Spirit } from '@/types/spirit.types';
import type { TombstoneRecord } from '@/types/sync.types';
import { normalizeLegacySpirit } from '@/lib/schemas/spirit.schema';
import { sanitizeAromaCatalogSnapshot } from '@/lib/schemas/aroma-catalog.schema';
import { DEFAULT_JOURNAL_ID } from '@/data/radar-dimensions';
import { STORAGE_KEYS } from '@/lib/storage-keys';

export interface AromaCatalogDbRecord {
  key: string;
  snapshot: AromaCatalogSnapshot;
  updatedAt: string;
}

/**
 * Idempotent v4 upgrade routine that repairs legacy Alpha-era spirit records
 * (e.g. string `glance`, orphaned `journalId`, missing timestamps) while preserving existing IDs.
 */
export async function runLegacySpiritMigration(tx: Transaction): Promise<void> {
  const journals = (await tx.table('journals').toArray()) as Journal[];
  const spirits = (await tx.table('spirits').toArray()) as Record<string, unknown>[];

  if (spirits.length === 0) return;

  let fallbackJournalId =
    journals.find((j) => j.id === DEFAULT_JOURNAL_ID)?.id ?? journals[0]?.id;

  if (!fallbackJournalId) {
    const nowIso = new Date().toISOString();
    fallbackJournalId = DEFAULT_JOURNAL_ID;
    await tx.table('journals').add({
      id: fallbackJournalId,
      name: 'My Journal',
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }

  const validJournalIds = new Set<string>(journals.map((j) => j.id));
  validJournalIds.add(fallbackJournalId);

  const nowIso = new Date().toISOString();

  for (const rawSpirit of spirits) {
    const originalId = typeof rawSpirit.id === 'string' ? rawSpirit.id : '';
    const originalCreatedAt = rawSpirit.createdAt;
    const originalUpdatedAt = rawSpirit.updatedAt;

    const { normalized, repaired } = normalizeLegacySpirit(rawSpirit, {
      assignMissingId: true,
      fallbackJournalId,
      validJournalIds,
      fillMissingTimestamps: true,
      bumpUpdatedAtOnRepair: true,
      nowIso,
    });

    const migrated = normalized as Spirit;
    const timestampsChanged =
      migrated.createdAt !== originalCreatedAt || migrated.updatedAt !== originalUpdatedAt;

    if (repaired || timestampsChanged) {
      if (originalId && originalId !== migrated.id) {
        await tx.table('spirits').delete(originalId);
      }
      await tx.table('spirits').put(migrated);
    }
  }
}

/**
 * Idempotent v5 upgrade routine that migrates existing localStorage tombstones
 * and Aroma Catalog customizations into Dexie IndexedDB tables so deletes + tombstones
 * can commit atomically and Aroma Catalog data is not bound by 5MB localStorage limits.
 */
export async function runV5LocalStorageMigration(tx: Transaction): Promise<void> {
  if (typeof window === 'undefined' || !window.localStorage) return;

  // 1. Migrate tombstones from localStorage -> db.tombstones
  try {
    const rawTombstones = window.localStorage.getItem(STORAGE_KEYS.tombstones);
    if (rawTombstones) {
      const parsed = JSON.parse(rawTombstones) as Record<string, TombstoneRecord>;
      const validRecords: TombstoneRecord[] = [];
      for (const [id, rec] of Object.entries(parsed || {})) {
        if (rec && typeof rec.deletedAt === 'string' && !Number.isNaN(Date.parse(rec.deletedAt))) {
          validRecords.push({
            id: rec.id || id,
            type: rec.type || 'spirit',
            deletedAt: rec.deletedAt,
          });
        }
      }
      if (validRecords.length > 0) {
        await tx.table('tombstones').bulkPut(validRecords);
      }
    }
  } catch {
    // Malformed legacy localStorage tombstones are safely ignored during upgrade
  }

  // 2. Migrate Aroma Catalog customizations from localStorage -> db.aromaCatalog
  try {
    const parseJson = (key: string): unknown => {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : undefined;
    };

    const customFlavors = parseJson(STORAGE_KEYS.customFlavors);
    const standardOverrides = parseJson(STORAGE_KEYS.standardFlavorOverrides);
    const customCategories = parseJson(STORAGE_KEYS.customCategories);
    const customSubcategories = parseJson(STORAGE_KEYS.customSubcategories);
    const deletedDefaultSubcategories = parseJson(STORAGE_KEYS.deletedDefaultSubcategories);

    const hasAny =
      customFlavors !== undefined ||
      standardOverrides !== undefined ||
      customCategories !== undefined ||
      customSubcategories !== undefined ||
      deletedDefaultSubcategories !== undefined;

    if (hasAny) {
      const nowIso = new Date().toISOString();
      const snapshot = sanitizeAromaCatalogSnapshot({
        version: 1,
        updatedAt: nowIso,
        customFlavors: Array.isArray(customFlavors) ? customFlavors : [],
        standardOverrides:
          standardOverrides && typeof standardOverrides === 'object' ? standardOverrides : {},
        customCategories: Array.isArray(customCategories) ? customCategories : [],
        customSubcategories: Array.isArray(customSubcategories) ? customSubcategories : [],
        deletedDefaultSubcategories:
          deletedDefaultSubcategories && typeof deletedDefaultSubcategories === 'object'
            ? deletedDefaultSubcategories
            : {},
      });

      if (snapshot) {
        const existing = await tx.table('aromaCatalog').get('primary');
        if (!existing) {
          await tx.table('aromaCatalog').put({
            key: 'primary',
            snapshot,
            updatedAt: nowIso,
          });
        }
      }
    }
  } catch {
    // Malformed legacy localStorage aroma catalog entries are safely ignored during upgrade
  }
}

export class AquaVitaeumDatabase extends Dexie {
  spirits!: Table<Spirit>;
  journals!: Table<Journal>;
  tombstones!: Table<TombstoneRecord>;
  aromaCatalog!: Table<AromaCatalogDbRecord>;

  constructor(name = 'AquaVitaeumDB') {
    super(name);
    this.version(1).stores({
      spirits: 'id, spiritType, distillery, name, rating100',
    });

    this.version(2)
      .stores({
        spirits: 'id, journalId, spiritType, distillery, name, rating100',
        journals: 'id, name, createdAt',
      })
      .upgrade(async (tx) => {
        const count = await tx.table('journals').count();
        if (count === 0) {
          await tx.table('journals').add({
            id: DEFAULT_JOURNAL_ID,
            name: 'My Journal',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
        }
        await tx
          .table('spirits')
          .toCollection()
          .modify((spirit: Spirit) => {
            if (!spirit.journalId) {
              spirit.journalId = DEFAULT_JOURNAL_ID;
            }
          });
      });

    this.version(3).stores({
      spirits: 'id, journalId, spiritType, distillery, name, rating100',
      journals: 'id, name, createdAt',
    });

    this.version(4)
      .stores({
        spirits: 'id, journalId, spiritType, distillery, name, rating100',
        journals: 'id, name, createdAt',
      })
      .upgrade(async (tx) => {
        await runLegacySpiritMigration(tx);
      });

    // Version 5: Moves Tombstones and Aroma Catalog into Dexie IndexedDB for atomic deletes & unlimited storage
    this.version(5)
      .stores({
        spirits: 'id, journalId, spiritType, distillery, name, rating100',
        journals: 'id, name, createdAt',
        tombstones: 'id, type, deletedAt',
        aromaCatalog: 'key',
      })
      .upgrade(async (tx) => {
        await runV5LocalStorageMigration(tx);
      });
  }
}

export const db = new AquaVitaeumDatabase();
