import type { TombstoneRecord, TombstoneType } from '@/types/sync.types';
import { db } from '@/lib/db';
import { STORAGE_KEYS } from '@/lib/storage-keys';

export type { TombstoneRecord, TombstoneType };

export const TOMBSTONES_STORAGE_KEY = STORAGE_KEYS.tombstones;
export const MAX_TOMBSTONE_AGE_DAYS = 60;

// Fast O(1) in-memory cache synchronized with storage & Dexie v5 (avoids JSON.parse on every sync-loop check)
let cachedRawJson: string | null | undefined = undefined;
let cachedRecords: Record<string, TombstoneRecord> = {};

/**
 * Prunes tombstones older than MAX_TOMBSTONE_AGE_DAYS (60 days).
 */
export function pruneTombstones(
  records: Record<string, TombstoneRecord>,
  maxAgeDays = MAX_TOMBSTONE_AGE_DAYS
): Record<string, TombstoneRecord> {
  const now = Date.now();
  const maxAgeMs = maxAgeDays * 24 * 60 * 60 * 1000;
  const pruned: Record<string, TombstoneRecord> = {};

  for (const [id, record] of Object.entries(records)) {
    const recordTime = new Date(record.deletedAt).getTime();
    if (!Number.isNaN(recordTime) && now - recordTime < maxAgeMs) {
      pruned[id] = record;
    }
  }
  return pruned;
}

function getCachedMap(): Record<string, TombstoneRecord> {
  if (typeof window === 'undefined') return {};
  const raw = localStorage.getItem(TOMBSTONES_STORAGE_KEY);
  if (raw === cachedRawJson) {
    return cachedRecords;
  }
  cachedRawJson = raw;
  if (!raw) {
    cachedRecords = {};
    return cachedRecords;
  }
  try {
    const parsed = JSON.parse(raw) as Record<string, TombstoneRecord>;
    cachedRecords = pruneTombstones(parsed);
    return cachedRecords;
  } catch (err) {
    console.warn('[Aqua Vitaeum] Failed to parse tombstones:', err);
    cachedRecords = {};
    return cachedRecords;
  }
}

function persistTombstonesToDexie(records: Record<string, TombstoneRecord>): void {
  if (!db?.tombstones || typeof db.tombstones.bulkPut !== 'function') return;
  const list = Object.values(records);
  if (list.length > 0) {
    void db.tombstones.bulkPut(list).catch(() => {
      // Non-fatal mirror write when DB is unavailable in isolated unit tests
    });
  }
}

/**
 * Retrieves all stored local tombstones (automatically pruned, O(1) when unchanged).
 */
export function getTombstones(): Record<string, TombstoneRecord> {
  return { ...getCachedMap() };
}

/**
 * Saves tombstones to cache, localStorage mirror, and Dexie v5 `tombstones` table.
 */
export function saveTombstones(records: Record<string, TombstoneRecord>): void {
  if (typeof window === 'undefined') return;
  try {
    const pruned = pruneTombstones(records);
    const serialized = JSON.stringify(pruned);
    localStorage.setItem(TOMBSTONES_STORAGE_KEY, serialized);
    cachedRawJson = serialized;
    cachedRecords = pruned;
    persistTombstonesToDexie(pruned);
  } catch (err) {
    console.warn('[Aqua Vitaeum] Failed to save tombstones:', err);
  }
}

/**
 * Updates the fast in-memory + localStorage mirror immediately after an atomic Dexie transaction
 * that already wrote the given tombstones into `db.tombstones`.
 */
export function syncTombstoneMirrorAfterCommit(added: TombstoneRecord[], removedIds: string[] = []): void {
  if (typeof window === 'undefined') return;
  const current = { ...getCachedMap() };
  for (const rec of added) {
    current[rec.id] = rec;
  }
  for (const id of removedIds) {
    delete current[id];
  }
  try {
    const pruned = pruneTombstones(current);
    const serialized = JSON.stringify(pruned);
    localStorage.setItem(TOMBSTONES_STORAGE_KEY, serialized);
    cachedRawJson = serialized;
    cachedRecords = pruned;
  } catch {
    // Non-fatal mirror sync; authoritative copy is already committed in Dexie
  }
}

/**
 * Hydrates in-memory tombstones from Dexie v5 `db.tombstones` (authoritative IndexedDB store).
 */
export async function hydrateTombstonesFromDexie(): Promise<void> {
  if (!db?.tombstones || typeof db.tombstones.toArray !== 'function') return;
  try {
    const rows = await db.tombstones.toArray();
    if (rows.length === 0) return;
    const merged = { ...getCachedMap() };
    let changed = false;
    for (const row of rows) {
      const existing = merged[row.id];
      if (!existing || Date.parse(row.deletedAt) > Date.parse(existing.deletedAt)) {
        merged[row.id] = row;
        changed = true;
      }
    }
    if (changed) {
      syncTombstoneMirrorAfterCommit(Object.values(merged));
    }
  } catch {
    // Ignore when running outside full IndexedDB
  }
}

/**
 * Records a deletion of an entity with an ISO timestamp.
 */
export function recordTombstone(id: string, type: TombstoneType): void {
  const current = { ...getCachedMap() };
  current[id] = {
    id,
    type,
    deletedAt: new Date().toISOString(),
  };
  saveTombstones(current);
}

/**
 * O(1) check whether an entity is tombstoned (deleted).
 * If `entityUpdatedAt` is provided, returns true only if the deletion happened
 * at or AFTER the entity was last updated.
 */
export function isTombstoned(id: string, entityUpdatedAt?: string): boolean {
  const record = getCachedMap()[id];
  if (!record) return false;

  if (!entityUpdatedAt) return true;

  const deletedTime = new Date(record.deletedAt).getTime();
  const updatedTime = new Date(entityUpdatedAt).getTime();

  if (Number.isNaN(deletedTime) || Number.isNaN(updatedTime)) return true;

  return deletedTime >= updatedTime;
}

/**
 * Removes a tombstone (e.g. if an entity was explicitly re-created or synced).
 */
export function removeTombstone(id: string): void {
  const current = { ...getCachedMap() };
  if (current[id]) {
    delete current[id];
    saveTombstones(current);
    if (db?.tombstones && typeof db.tombstones.delete === 'function') {
      void db.tombstones.delete(id).catch(() => {
        // Non-fatal mirror cleanup
      });
    }
  }
}

/**
 * Merges a remote deletions map (from `_deletions.json` in Google Drive) into local storage + Dexie.
 */
export function mergeRemoteTombstones(
  remoteDeletions: Record<string, { type?: TombstoneType; deletedAt: string }>
): void {
  const current = { ...getCachedMap() };
  let changed = false;

  for (const [id, remote] of Object.entries(remoteDeletions)) {
    const local = current[id];
    if (!local || new Date(remote.deletedAt).getTime() > new Date(local.deletedAt).getTime()) {
      current[id] = {
        id,
        type: remote.type || 'spirit',
        deletedAt: remote.deletedAt,
      };
      changed = true;
    }
  }

  if (changed) {
    saveTombstones(current);
  }
}
