import Dexie, { type Table, type Transaction } from 'dexie';
import { Spirit, Journal } from '@/types/spirit.types';
import { normalizeLegacySpirit } from '@/lib/schemas/spirit.schema';

/**
 * Idempotent v4 upgrade routine that repairs legacy Alpha-era spirit records
 * (e.g. string `glance`, orphaned `journalId`, missing timestamps) while preserving existing IDs.
 */
export async function runLegacySpiritMigration(tx: Transaction): Promise<void> {
  const journals = (await tx.table('journals').toArray()) as Journal[];
  const spirits = (await tx.table('spirits').toArray()) as Record<string, unknown>[];

  if (spirits.length === 0) return;

  let fallbackJournalId =
    journals.find((j) => j.id === 'default-compendium')?.id ?? journals[0]?.id;

  if (!fallbackJournalId) {
    const nowIso = new Date().toISOString();
    fallbackJournalId = 'default-compendium';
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

export class AquaVitaeumDatabase extends Dexie {
  spirits!: Table<Spirit>;
  journals!: Table<Journal>;

  constructor(name = 'AquaVitaeumDB') {
    super(name);
    this.version(1).stores({
      spirits: 'id, spiritType, distillery, name, rating100' // primary key and indexes
    });

    this.version(2).stores({
      spirits: 'id, journalId, spiritType, distillery, name, rating100', // Added journalId index
      journals: 'id, name, createdAt' // New journals table
    }).upgrade(async (tx) => {
      const defaultId = 'default-compendium';
      const count = await tx.table('journals').count();
      if (count === 0) {
        await tx.table('journals').add({
          id: defaultId,
          name: 'My Journal',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        });
      }
      await tx.table('spirits').toCollection().modify((spirit: Spirit) => {
        if (!spirit.journalId) {
          spirit.journalId = defaultId;
        }
      });
    });

    // Version 3: adds optional coverImage field to Journal.
    // No data migration needed — existing records simply won't have coverImage set.
    this.version(3).stores({
      spirits: 'id, journalId, spiritType, distillery, name, rating100',
      journals: 'id, name, createdAt',
    });

    // Version 4: repairs legacy Alpha-era spirits (string glance, missing timestamps, orphaned journalId)
    // without altering existing valid IDs so Google Drive sync stays duplicate-free.
    this.version(4).stores({
      spirits: 'id, journalId, spiritType, distillery, name, rating100',
      journals: 'id, name, createdAt',
    }).upgrade(async (tx) => {
      await runLegacySpiritMigration(tx);
    });
  }
}

export const db = new AquaVitaeumDatabase();
