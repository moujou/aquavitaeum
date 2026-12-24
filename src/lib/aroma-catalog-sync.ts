import {
  AromaCatalogSnapshot,
  CustomFlavorCategory,
  CustomFlavorDescriptor,
  CustomFlavorSubcategory,
  StandardFlavorOverride,
} from '@/types/spirit.types';
import {
  AROMA_CATALOG_SCHEMA_VERSION,
  sanitizeAromaCatalogSnapshot,
} from '@/lib/schemas/aroma-catalog.schema';
import { parseSafeTimestamp } from '@/lib/schemas/spirit.schema';
import { isTombstoned } from '@/lib/sync-tombstones';
import { AromaCatalogStore } from '@/lib/aroma-catalog-store';

export const AROMA_CATALOG_FILE = '_aroma_catalog.json';

export type TombstonePredicate = (id: string, entityUpdatedAt?: string) => boolean;

export interface AromaCatalogMergeResult {
  merged: AromaCatalogSnapshot;
  localChanged: boolean;
  remoteChanged: boolean;
  pulledItems: number;
  pushedItems: number;
}

export interface DriveFileSummary {
  id: string;
  name: string;
  modifiedTime?: string;
}

export interface DriveJsonTransport {
  readJson<T>(fileId: string): Promise<T | null>;
  writeJson(
    parentId: string,
    fileName: string,
    data: unknown,
    existingFileId?: string
  ): Promise<string>;
}

export interface AromaCatalogSyncResult {
  pulledItems: number;
  pushedItems: number;
  localChanged: boolean;
  remoteChanged: boolean;
  skippedInvalidRemote: boolean;
}

function stableSortById<T extends { id: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => a.id.toLowerCase().localeCompare(b.id.toLowerCase()));
}

function stableSortRecord<T>(record: Record<string, T>): Record<string, T> {
  const sorted: Record<string, T> = {};
  for (const key of Object.keys(record).sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()))) {
    sorted[key] = record[key];
  }
  return sorted;
}

function serializeComparableData(snapshot: AromaCatalogSnapshot): string {
  return JSON.stringify({
    customFlavors: stableSortById(snapshot.customFlavors),
    standardOverrides: stableSortRecord(snapshot.standardOverrides),
    customCategories: stableSortById(snapshot.customCategories),
    customSubcategories: stableSortById(snapshot.customSubcategories),
    deletedDefaultSubcategories: stableSortRecord(snapshot.deletedDefaultSubcategories),
  });
}

/**
 * Pure, deterministic item-level merger for AromaCatalogSnapshot records.
 * Applies Last-Write-Wins (via `updatedAt`) and tombstone-aware deletion resolution
 * across custom flavors, standard overrides, categories, and subcategories.
 */
export class AromaCatalogMerger {
  private readonly checkTombstoned: TombstonePredicate;

  constructor(checkTombstoned: TombstonePredicate = isTombstoned) {
    this.checkTombstoned = checkTombstoned;
  }

  public merge(
    local: AromaCatalogSnapshot,
    remote: AromaCatalogSnapshot,
    nowIso = new Date().toISOString()
  ): AromaCatalogMergeResult {
    let pulledItems = 0;
    let pushedItems = 0;

    // 1. Custom flavors (tombstone-aware LWW)
    const flavorsResult = this.mergeEntityArray(
      local.customFlavors,
      remote.customFlavors,
      true
    );
    pulledItems += flavorsResult.pulled;
    pushedItems += flavorsResult.pushed;

    // 2. Standard flavor overrides (embedded `deleted` flag + LWW)
    const overridesResult = this.mergeRecord(
      local.standardOverrides,
      remote.standardOverrides
    );
    pulledItems += overridesResult.pulled;
    pushedItems += overridesResult.pushed;

    // 3. Custom & overridden categories (tombstone-aware for non-deleted entries + LWW)
    const categoriesResult = this.mergeEntityArray(
      local.customCategories,
      remote.customCategories,
      true
    );
    pulledItems += categoriesResult.pulled;
    pushedItems += categoriesResult.pushed;

    // 4. Deleted default subcategories (timestamp map union, newest deletion wins)
    const mergedDeletedSubs = this.mergeTimestampMap(
      local.deletedDefaultSubcategories,
      remote.deletedDefaultSubcategories
    );

    // 5. Custom & overridden subcategories (tombstone-aware + reconciled with deletedDefaultSubcategories)
    const subsResult = this.mergeEntityArray(
      local.customSubcategories,
      remote.customSubcategories,
      true
    );
    pulledItems += subsResult.pulled;
    pushedItems += subsResult.pushed;

    const reconciledSubcategories: CustomFlavorSubcategory[] = [];
    for (const sub of subsResult.items) {
      const deletedAt = mergedDeletedSubs[sub.id];
      if (deletedAt) {
        const delTime = parseSafeTimestamp(deletedAt);
        const subTime = parseSafeTimestamp(sub.updatedAt);
        if (subTime > delTime) {
          // Newer recreation/edit wins over earlier deletion
          delete mergedDeletedSubs[sub.id];
          reconciledSubcategories.push(sub);
        }
        // Otherwise deletion wins -> exclude sub
      } else {
        reconciledSubcategories.push(sub);
      }
    }

    const merged: AromaCatalogSnapshot = {
      version: AROMA_CATALOG_SCHEMA_VERSION,
      updatedAt: nowIso,
      customFlavors: stableSortById(flavorsResult.items),
      standardOverrides: stableSortRecord(overridesResult.record),
      customCategories: stableSortById(categoriesResult.items),
      customSubcategories: stableSortById(reconciledSubcategories),
      deletedDefaultSubcategories: stableSortRecord(mergedDeletedSubs),
    };

    const localSig = serializeComparableData(local);
    const remoteSig = serializeComparableData(remote);
    const mergedSig = serializeComparableData(merged);

    return {
      merged,
      localChanged: localSig !== mergedSig,
      remoteChanged: remoteSig !== mergedSig,
      pulledItems,
      pushedItems,
    };
  }

  private mergeEntityArray<
    T extends { id: string; updatedAt?: string; deleted?: boolean }
  >(
    localItems: T[],
    remoteItems: T[],
    applyTombstones: boolean
  ): { items: T[]; pulled: number; pushed: number } {
    const localMap = new Map<string, T>(localItems.map((item) => [item.id.toLowerCase(), item]));
    const remoteMap = new Map<string, T>(remoteItems.map((item) => [item.id.toLowerCase(), item]));
    const allKeys = new Set<string>([...localMap.keys(), ...remoteMap.keys()]);

    const merged: T[] = [];
    let pulled = 0;
    let pushed = 0;

    for (const key of allKeys) {
      const localItem = localMap.get(key);
      const remoteItem = remoteMap.get(key);

      if (localItem && remoteItem) {
        const localTime = parseSafeTimestamp(localItem.updatedAt);
        const remoteTime = parseSafeTimestamp(remoteItem.updatedAt);
        const winner = remoteTime > localTime ? remoteItem : localItem;

        if (applyTombstones && !winner.deleted && this.checkTombstoned(winner.id, winner.updatedAt)) {
          continue;
        }
        merged.push(winner);
        if (winner === remoteItem && JSON.stringify(localItem) !== JSON.stringify(remoteItem)) {
          pulled++;
        } else if (winner === localItem && JSON.stringify(localItem) !== JSON.stringify(remoteItem)) {
          pushed++;
        }
      } else if (remoteItem) {
        if (applyTombstones && !remoteItem.deleted && this.checkTombstoned(remoteItem.id, remoteItem.updatedAt)) {
          continue;
        }
        merged.push(remoteItem);
        pulled++;
      } else if (localItem) {
        if (applyTombstones && !localItem.deleted && this.checkTombstoned(localItem.id, localItem.updatedAt)) {
          continue;
        }
        merged.push(localItem);
        pushed++;
      }
    }

    return { items: merged, pulled, pushed };
  }

  private mergeRecord(
    localRec: Record<string, StandardFlavorOverride>,
    remoteRec: Record<string, StandardFlavorOverride>
  ): { record: Record<string, StandardFlavorOverride>; pulled: number; pushed: number } {
    const allKeys = new Set<string>([...Object.keys(localRec), ...Object.keys(remoteRec)]);
    const merged: Record<string, StandardFlavorOverride> = {};
    let pulled = 0;
    let pushed = 0;

    for (const key of allKeys) {
      const localItem = localRec[key];
      const remoteItem = remoteRec[key];

      if (localItem && remoteItem) {
        const localTime = parseSafeTimestamp(localItem.updatedAt);
        const remoteTime = parseSafeTimestamp(remoteItem.updatedAt);
        const winner = remoteTime > localTime ? remoteItem : localItem;
        merged[key] = winner;

        if (winner === remoteItem && JSON.stringify(localItem) !== JSON.stringify(remoteItem)) {
          pulled++;
        } else if (winner === localItem && JSON.stringify(localItem) !== JSON.stringify(remoteItem)) {
          pushed++;
        }
      } else if (remoteItem) {
        merged[key] = remoteItem;
        pulled++;
      } else if (localItem) {
        merged[key] = localItem;
        pushed++;
      }
    }

    return { record: merged, pulled, pushed };
  }

  private mergeTimestampMap(
    localMap: Record<string, string>,
    remoteMap: Record<string, string>
  ): Record<string, string> {
    const merged: Record<string, string> = { ...localMap };
    for (const [id, remoteTs] of Object.entries(remoteMap)) {
      const localTs = merged[id];
      if (!localTs || parseSafeTimestamp(remoteTs) > parseSafeTimestamp(localTs)) {
        merged[id] = remoteTs;
      }
    }
    return merged;
  }
}

/**
 * Coordinates bidirectional synchronization of `_aroma_catalog.json` between local
 * `AromaCatalogStore` and Google Drive using an injected `DriveJsonTransport`.
 */
export class AromaCatalogDriveSync {
  private readonly transport: DriveJsonTransport;
  private readonly store: AromaCatalogStore;
  private readonly merger: AromaCatalogMerger;

  constructor(
    transport: DriveJsonTransport,
    store: AromaCatalogStore,
    merger: AromaCatalogMerger = new AromaCatalogMerger()
  ) {
    this.transport = transport;
    this.store = store;
    this.merger = merger;
  }

  public async sync(
    rootFolderId: string,
    rootFiles: DriveFileSummary[]
  ): Promise<AromaCatalogSyncResult> {
    const localSnapshot = this.store.exportSnapshot();
    const remoteFile = rootFiles.find((f) => f.name === AROMA_CATALOG_FILE);

    if (!remoteFile) {
      // Nothing on Drive yet -> push only if user actually customized the catalog
      const hasLocalData = AromaCatalogStore.hasCustomizations(localSnapshot);
      if (!hasLocalData) {
        return {
          pulledItems: 0,
          pushedItems: 0,
          localChanged: false,
          remoteChanged: false,
          skippedInvalidRemote: false,
        };
      }

      // Run a self-merge against an empty remote so tombstoned local entries are purged cleanly
      const emptyRemote: AromaCatalogSnapshot = {
        version: AROMA_CATALOG_SCHEMA_VERSION,
        updatedAt: new Date(0).toISOString(),
        customFlavors: [],
        standardOverrides: {},
        customCategories: [],
        customSubcategories: [],
        deletedDefaultSubcategories: {},
      };
      const cleaned = this.merger.merge(localSnapshot, emptyRemote);
      if (cleaned.localChanged) {
        this.store.applySnapshot(cleaned.merged);
      }

      if (AromaCatalogStore.hasCustomizations(cleaned.merged)) {
        await this.transport.writeJson(rootFolderId, AROMA_CATALOG_FILE, cleaned.merged);
        return {
          pulledItems: 0,
          pushedItems: cleaned.pushedItems,
          localChanged: cleaned.localChanged,
          remoteChanged: true,
          skippedInvalidRemote: false,
        };
      }

      return {
        pulledItems: 0,
        pushedItems: 0,
        localChanged: cleaned.localChanged,
        remoteChanged: false,
        skippedInvalidRemote: false,
      };
    }

    const rawRemote = await this.transport.readJson<unknown>(remoteFile.id);
    const remoteSnapshot = sanitizeAromaCatalogSnapshot(rawRemote);

    if (!remoteSnapshot) {
      console.warn(
        `[Aqua Vitaeum Sync] Skipping invalid ${AROMA_CATALOG_FILE} in Drive without overwriting.`
      );
      return {
        pulledItems: 0,
        pushedItems: 0,
        localChanged: false,
        remoteChanged: false,
        skippedInvalidRemote: true,
      };
    }

    const mergeResult = this.merger.merge(localSnapshot, remoteSnapshot);

    if (mergeResult.localChanged) {
      this.store.applySnapshot(mergeResult.merged);
    }

    if (mergeResult.remoteChanged) {
      await this.transport.writeJson(
        rootFolderId,
        AROMA_CATALOG_FILE,
        mergeResult.merged,
        remoteFile.id
      );
    }

    return {
      pulledItems: mergeResult.pulledItems,
      pushedItems: mergeResult.pushedItems,
      localChanged: mergeResult.localChanged,
      remoteChanged: mergeResult.remoteChanged,
      skippedInvalidRemote: false,
    };
  }
}

export type { CustomFlavorDescriptor, CustomFlavorCategory, CustomFlavorSubcategory };
