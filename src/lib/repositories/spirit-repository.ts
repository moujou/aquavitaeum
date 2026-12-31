import type { Table } from 'dexie';
import { db } from '@/lib/db';
import { Journal, Spirit } from '@/types/spirit.types';
import type { TombstoneRecord } from '@/types/sync.types';
import { parseSafeTimestamp } from '@/lib/schemas/spirit.schema';
import {
  AromaDeleteSource,
  purgeDeletedAromasFromSpirit,
} from '@/lib/flavor-matching';
import { syncTombstoneMirrorAfterCommit } from '@/lib/sync-tombstones';

/**
 * Helper that runs `fn` inside a Dexie read-write transaction when the active `db`
 * supports `.transaction(...)` (real Dexie / fake-indexeddb), falling back gracefully
 * to direct execution if a legacy unit test supplies a lightweight mock object.
 */
async function runWriteTx<T>(
  tables: Table | Table[],
  fn: () => Promise<T>
): Promise<T> {
  if (typeof db.transaction === 'function') {
    if (Array.isArray(tables)) {
      return db.transaction('rw', tables, fn);
    }
    return db.transaction('rw', tables, fn);
  }
  return fn();
}

export interface UpsertResult {
  written: boolean;
  spirit: Spirit;
}

/**
 * Transactional LWW upsert protecting against Lost-Update races during Drive sync.
 * Re-reads the latest local record inside the Dexie transaction before writing,
 * preserves local photos when remote lacks them, and refuses to overwrite a newer local edit.
 */
export async function upsertSpiritIfNewer(
  remoteSpirit: Spirit,
  options: { forceOverwrite?: boolean } = {}
): Promise<UpsertResult> {
  return runWriteTx(db.spirits, async () => {
    const current =
      typeof db.spirits.get === 'function'
        ? await db.spirits.get(remoteSpirit.id)
        : (await db.spirits.toArray()).find((s) => s.id === remoteSpirit.id);

    if (!current) {
      await db.spirits.put(remoteSpirit);
      return { written: true, spirit: remoteSpirit };
    }

    const localTs = parseSafeTimestamp(current.updatedAt || current.dateTasted);
    const remoteTs = parseSafeTimestamp(remoteSpirit.updatedAt || remoteSpirit.dateTasted);

    if (!options.forceOverwrite && remoteTs <= localTs) {
      return { written: false, spirit: current };
    }

    const merged: Spirit = {
      ...remoteSpirit,
      thumbnailImage: remoteSpirit.thumbnailImage || current.thumbnailImage,
      images:
        remoteSpirit.images && remoteSpirit.images.length > 0
          ? remoteSpirit.images
          : current.images,
    };

    await db.spirits.put(merged);
    return { written: true, spirit: merged };
  });
}

/**
 * Atomically deletes a journal, all of its tasting notes, AND writes their tombstones
 * inside ONE single Dexie v5 transaction (`[db.journals, db.spirits, db.tombstones]`).
 */
export async function deleteJournalCascade(journalId: string): Promise<string[]> {
  const nowIso = new Date().toISOString();
  const hasTombstonesTable = Boolean(db.tombstones && typeof db.tombstones.bulkPut === 'function');
  const tables: Table[] = hasTombstonesTable
    ? [db.journals, db.spirits, db.tombstones]
    : [db.journals, db.spirits];

  const { childIds, tombstones } = await runWriteTx(tables, async () => {
    const childSpirits = await db.spirits.where('journalId').equals(journalId).toArray();
    const ids = childSpirits.map((s) => s.id);
    await db.spirits.where('journalId').equals(journalId).delete();
    await db.journals.delete(journalId);

    const records: TombstoneRecord[] = [
      { id: journalId, type: 'journal', deletedAt: nowIso },
      ...ids.map((id): TombstoneRecord => ({ id, type: 'spirit', deletedAt: nowIso })),
    ];

    if (hasTombstonesTable) {
      await db.tombstones.bulkPut(records);
    }

    return { childIds: ids, tombstones: records };
  });

  syncTombstoneMirrorAfterCommit(tombstones);
  return childIds;
}

/**
 * Atomically deletes a single spirit AND writes its tombstone inside ONE Dexie v5 transaction.
 */
export async function deleteSpiritTransactional(spiritId: string): Promise<void> {
  const nowIso = new Date().toISOString();
  const hasTombstonesTable = Boolean(db.tombstones && typeof db.tombstones.put === 'function');
  const tables: Table[] = hasTombstonesTable ? [db.spirits, db.tombstones] : [db.spirits];
  const record: TombstoneRecord = { id: spiritId, type: 'spirit', deletedAt: nowIso };

  await runWriteTx(tables, async () => {
    await db.spirits.delete(spiritId);
    if (hasTombstonesTable) {
      await db.tombstones.put(record);
    }
  });

  syncTombstoneMirrorAfterCommit([record]);
}

/**
 * Atomically imports journals and spirits via transactional `bulkPut` and clears tombstones if requested.
 */
export async function importJournalsAndSpiritsTransactional(
  journals: Journal[],
  spirits: Spirit[],
  options: { clearTombstones?: boolean } = {}
): Promise<{ importedJournals: number; importedSpirits: number }> {
  const hasTombstonesTable = Boolean(
    options.clearTombstones && db.tombstones && typeof db.tombstones.bulkDelete === 'function'
  );
  const tables: Table[] = hasTombstonesTable
    ? [db.journals, db.spirits, db.tombstones]
    : [db.journals, db.spirits];

  await runWriteTx(tables, async () => {
    if (journals.length > 0) {
      if (typeof db.journals.bulkPut === 'function') {
        await db.journals.bulkPut(journals);
      } else {
        for (const j of journals) {
          await db.journals.put(j);
        }
      }
    }
    if (spirits.length > 0) {
      if (typeof db.spirits.bulkPut === 'function') {
        await db.spirits.bulkPut(spirits);
      } else {
        for (const s of spirits) {
          await db.spirits.put(s);
        }
      }
    }
    if (hasTombstonesTable) {
      const ids = [...journals.map((j) => j.id), ...spirits.map((s) => s.id)];
      if (ids.length > 0) {
        await db.tombstones.bulkDelete(ids);
      }
    }
  });

  if (options.clearTombstones) {
    const ids = [...journals.map((j) => j.id), ...spirits.map((s) => s.id)];
    syncTombstoneMirrorAfterCommit([], ids);
  }

  return {
    importedJournals: journals.length,
    importedSpirits: spirits.length,
  };
}

/**
 * Atomically purges deleted aromas from all affected spirits in IndexedDB.
 * Returns the number of modified tasting notes.
 */
export async function bulkPurgeAromasFromSpirits(
  sources: AromaDeleteSource[]
): Promise<number> {
  if (sources.length === 0) return 0;

  return runWriteTx(db.spirits, async () => {
    const allSpirits = await db.spirits.toArray();
    const modified: Spirit[] = [];

    for (const spirit of allSpirits) {
      const cleaned = purgeDeletedAromasFromSpirit(spirit, sources);
      if (cleaned) {
        modified.push(cleaned);
      }
    }

    if (modified.length === 1) {
      await db.spirits.put(modified[0]);
    } else if (modified.length > 1) {
      if (typeof db.spirits.bulkPut === 'function') {
        await db.spirits.bulkPut(modified);
      } else {
        for (const s of modified) {
          await db.spirits.put(s);
        }
      }
    }
    return modified.length;
  });
}

/**
 * Atomically renames all matching aroma tag strings across every spirit in IndexedDB
 * (tags, nose/taste tags, intensities, and finish curves).
 */
export async function bulkRenameAromaInSpirits(
  matchesOld: (tag: string) => boolean,
  newName: string
): Promise<number> {
  return runWriteTx(db.spirits, async () => {
    const allSpirits = await db.spirits.toArray();
    const modified: Spirit[] = [];
    const nowIso = new Date().toISOString();

    for (const spirit of allSpirits) {
      let changed = false;

      const mapList = (list?: string[]): string[] | undefined => {
        if (!list) return list;
        const mapped = list.map((tag) => {
          if (matchesOld(tag) && tag !== newName) {
            changed = true;
            return newName;
          }
          return tag;
        });
        return changed ? Array.from(new Set(mapped)) : list;
      };

      const mapRecord = <T,>(rec?: Record<string, T>): Record<string, T> | undefined => {
        if (!rec) return rec;
        const next: Record<string, T> = {};
        for (const [k, v] of Object.entries(rec)) {
          if (matchesOld(k) && k !== newName) {
            changed = true;
            next[newName] = v;
          } else {
            next[k] = v;
          }
        }
        return next;
      };

      const nextFlavorTags = mapList(spirit.flavorTags) ?? [];
      const nextNoseTags = mapList(spirit.noseFlavorTags);
      const nextTasteTags = mapList(spirit.tasteFlavorTags);
      const nextNoseIntensities = mapRecord(spirit.noseTagIntensities);
      const nextTasteIntensities = mapRecord(spirit.tasteTagIntensities);
      const nextFinishCurves = mapRecord(spirit.finishCurves);

      if (changed) {
        modified.push({
          ...spirit,
          flavorTags: nextFlavorTags,
          noseFlavorTags: nextNoseTags,
          tasteFlavorTags: nextTasteTags,
          noseTagIntensities: nextNoseIntensities,
          tasteTagIntensities: nextTasteIntensities,
          finishCurves: nextFinishCurves,
          updatedAt: nowIso,
        });
      }
    }

    if (modified.length === 1) {
      await db.spirits.put(modified[0]);
    } else if (modified.length > 1) {
      if (typeof db.spirits.bulkPut === 'function') {
        await db.spirits.bulkPut(modified);
      } else {
        for (const s of modified) {
          await db.spirits.put(s);
        }
      }
    }
    return modified.length;
  });
}

/**
 * Atomically purges all locally stored spirits and journals marked as tombstoned.
 */
export async function purgeTombstonedLocals(
  isTombstonedFn: (id: string, updatedAt?: string) => boolean
): Promise<number> {
  return runWriteTx([db.journals, db.spirits], async () => {
    let deletedCount = 0;

    const localSpirits = await db.spirits.toArray();
    for (const s of localSpirits) {
      if (isTombstonedFn(s.id, s.updatedAt || s.dateTasted)) {
        await db.spirits.delete(s.id);
        deletedCount++;
      }
    }

    const localJournals = await db.journals.toArray();
    for (const j of localJournals) {
      if (isTombstonedFn(j.id, j.updatedAt || j.createdAt)) {
        await db.journals.delete(j.id);
        await db.spirits.where('journalId').equals(j.id).delete();
        deletedCount++;
      }
    }

    return deletedCount;
  });
}

/**
 * Atomically re-homes any local spirits whose `journalId` is missing or orphaned.
 */
export async function rehomeOrphanedSpirits(
  fallbackJournalId: string,
  validJournalIds: ReadonlySet<string>
): Promise<number> {
  return runWriteTx(db.spirits, async () => {
    const spirits = await db.spirits.toArray();
    const nowIso = new Date().toISOString();
    const repaired: Spirit[] = [];

    for (const spirit of spirits) {
      if (!spirit.journalId || !validJournalIds.has(spirit.journalId)) {
        repaired.push({
          ...spirit,
          journalId: fallbackJournalId,
          updatedAt: nowIso,
        });
      }
    }

    if (repaired.length > 0) {
      if (typeof db.spirits.bulkPut === 'function') {
        await db.spirits.bulkPut(repaired);
      } else {
        for (const s of repaired) {
          await db.spirits.put(s);
        }
      }
    }
    return repaired.length;
  });
}

/**
 * Loads all spirits from Dexie (encapsulates direct DB access away from UI components).
 */
export async function getAllSpirits(): Promise<Spirit[]> {
  return db.spirits.toArray();
}
