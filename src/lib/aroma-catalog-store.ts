import {
  AromaCatalogSnapshot,
  CustomFlavorCategory,
  CustomFlavorDescriptor,
  CustomFlavorSubcategory,
  StandardFlavorOverride,
} from '@/types/spirit.types';
import {
  AROMA_CATALOG_SCHEMA_VERSION,
  sanitizeCustomFlavorCategory,
  sanitizeCustomFlavorDescriptor,
  sanitizeCustomFlavorSubcategory,
  sanitizeStandardFlavorOverride,
} from '@/lib/schemas/aroma-catalog.schema';
import { parseSafeTimestamp } from '@/lib/schemas/spirit.schema';
import { recordTombstone, removeTombstone } from '@/lib/sync-tombstones';
import { db } from '@/lib/db';
import { STORAGE_KEYS } from '@/lib/storage-keys';

export const AROMA_STORAGE_KEYS = {
  customFlavors: STORAGE_KEYS.customFlavors,
  standardOverrides: STORAGE_KEYS.standardFlavorOverrides,
  customCategories: STORAGE_KEYS.customCategories,
  customSubcategories: STORAGE_KEYS.customSubcategories,
  deletedDefaultSubcategories: STORAGE_KEYS.deletedDefaultSubcategories,
} as const;

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
 * Encapsulates persistence, sanitization, timestamping, tombstone tracking, and snapshot I/O
 * for all user-customized Aroma Catalog entities (custom aromas, standard overrides, categories,
 * and subcategories). Works seamlessly in browser (`localStorage`) and SSR/test environments.
 */
export class AromaCatalogStore {
  private readonly customStorage?: KeyValueStorage;
  private version = 0;
  private readonly listeners = new Set<() => void>();
  private dexieSyncQueued = false;

  private memoryCustomFlavors: CustomFlavorDescriptor[] = [];
  private memoryStandardOverrides: Record<string, StandardFlavorOverride> = {};
  private memoryCustomCategories: CustomFlavorCategory[] = [];
  private memoryCustomSubcategories: CustomFlavorSubcategory[] = [];
  private memoryDeletedDefaultSubcategories: Record<string, string> = {};

  constructor(storage?: KeyValueStorage) {
    this.customStorage = storage;
  }

  public getVersion(): number {
    return this.version;
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Returns a lightweight fingerprint covering both in-memory version and raw backing storage,
   * so derived caches invalidate even when tests mutate localStorage directly.
   */
  public getStorageFingerprint(): string {
    const store = this.storage;
    if (!store) return `mem:${this.version}`;
    return [
      this.version,
      store.getItem(AROMA_STORAGE_KEYS.customFlavors) ?? '',
      store.getItem(AROMA_STORAGE_KEYS.standardOverrides) ?? '',
      store.getItem(AROMA_STORAGE_KEYS.customCategories) ?? '',
      store.getItem(AROMA_STORAGE_KEYS.customSubcategories) ?? '',
      store.getItem(AROMA_STORAGE_KEYS.deletedDefaultSubcategories) ?? '',
    ].join('|');
  }

  private bumpVersionAndNotify(): void {
    this.version += 1;
    for (const listener of this.listeners) {
      listener();
    }
    this.scheduleDexieMirror();
  }

  private scheduleDexieMirror(): void {
    if (this.customStorage || this.dexieSyncQueued) return;
    if (!db?.aromaCatalog || typeof db.aromaCatalog.put !== 'function') return;
    this.dexieSyncQueued = true;
    queueMicrotask(() => {
      this.dexieSyncQueued = false;
      const nowIso = new Date().toISOString();
      const snapshot = this.exportSnapshot(nowIso);
      void db.aromaCatalog
        .put({ key: 'primary', snapshot, updatedAt: nowIso })
        .catch(() => {
          // Non-fatal mirror write when DB is unavailable
        });
    });
  }

  /**
   * Hydrates the store from Dexie v5 `db.aromaCatalog` when localStorage is empty
   * (e.g., after browser storage eviction or fresh hydration).
   */
  public async hydrateFromDexie(): Promise<boolean> {
    if (this.customStorage) return false;
    if (!db?.aromaCatalog || typeof db.aromaCatalog.get !== 'function') return false;
    try {
      const record = await db.aromaCatalog.get('primary');
      if (!record?.snapshot) return false;
      const current = this.exportSnapshot();
      if (!AromaCatalogStore.hasCustomizations(current) && AromaCatalogStore.hasCustomizations(record.snapshot)) {
        this.applySnapshot(record.snapshot);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  private get storage(): KeyValueStorage | null {
    if (this.customStorage) return this.customStorage;
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    return null;
  }

  private safeWrite(key: string, value: unknown): void {
    const store = this.storage;
    if (store) {
      try {
        store.setItem(key, JSON.stringify(value));
      } catch {
        // ignore quota/private-mode storage errors; Dexie mirror still persists
      }
    }
    this.bumpVersionAndNotify();
  }

  private safeRemove(key: string): void {
    const store = this.storage;
    if (store) {
      try {
        store.removeItem(key);
      } catch {
        // ignore storage errors
      }
    }
    this.bumpVersionAndNotify();
  }

  // ─── Custom Flavors ────────────────────────────────────────────────────────

  public getCustomFlavors(
    predicate?: (descriptor: CustomFlavorDescriptor) => boolean
  ): CustomFlavorDescriptor[] {
    const store = this.storage;
    if (!store) {
      return predicate ? this.memoryCustomFlavors.filter(predicate) : [...this.memoryCustomFlavors];
    }

    try {
      const raw = store.getItem(AROMA_STORAGE_KEYS.customFlavors);
      if (!raw) {
        this.memoryCustomFlavors = [];
        return [];
      }
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const sanitized = parsed
          .map(sanitizeCustomFlavorDescriptor)
          .filter((item): item is CustomFlavorDescriptor => item !== null)
          .filter((item) => (predicate ? predicate(item) : true));

        this.memoryCustomFlavors = sanitized;
        if (sanitized.length !== parsed.length) {
          this.safeWrite(AROMA_STORAGE_KEYS.customFlavors, sanitized);
        }
        return sanitized;
      }
    } catch {
      // ignore malformed JSON
    }

    return [...this.memoryCustomFlavors];
  }

  public setCustomFlavors(flavors: CustomFlavorDescriptor[]): void {
    const sanitized = flavors
      .map(sanitizeCustomFlavorDescriptor)
      .filter((item): item is CustomFlavorDescriptor => item !== null);
    this.memoryCustomFlavors = sanitized;
    this.safeWrite(AROMA_STORAGE_KEYS.customFlavors, sanitized);
  }

  public registerCustomFlavor(flavor: CustomFlavorDescriptor, nowIso = new Date().toISOString()): void {
    const stamped: CustomFlavorDescriptor = {
      ...flavor,
      updatedAt: flavor.updatedAt || nowIso,
    };
    const current = this.getCustomFlavors();
    const existingIdx = current.findIndex(
      (f) =>
        f.id.toLowerCase() === stamped.id.toLowerCase() ||
        f.name.toLowerCase() === stamped.name.toLowerCase()
    );
    const updated =
      existingIdx >= 0
        ? current.map((f, i) => (i === existingIdx ? stamped : f))
        : [...current, stamped];

    this.setCustomFlavors(updated);
    removeTombstone(stamped.id);
  }

  public updateCustomFlavor(
    targetId: string,
    updatedFlavor: CustomFlavorDescriptor,
    nowIso = new Date().toISOString()
  ): void {
    const stamped: CustomFlavorDescriptor = {
      ...updatedFlavor,
      updatedAt: nowIso,
    };
    const current = this.getCustomFlavors();
    const idx = current.findIndex((f) => f.id.toLowerCase() === targetId.toLowerCase());
    const updated =
      idx >= 0 ? current.map((f, i) => (i === idx ? stamped : f)) : [...current, stamped];

    this.setCustomFlavors(updated);
    removeTombstone(stamped.id);
  }

  public deleteCustomFlavor(idOrName: string): void {
    const targetLower = idOrName.trim().toLowerCase();
    const current = this.getCustomFlavors();
    const removed = current.filter(
      (f) => f.id.toLowerCase() === targetLower || f.name.toLowerCase() === targetLower
    );
    const remaining = current.filter(
      (f) => f.id.toLowerCase() !== targetLower && f.name.toLowerCase() !== targetLower
    );

    for (const item of removed) {
      recordTombstone(item.id, 'aroma');
    }
    if (removed.length === 0 && idOrName.trim()) {
      recordTombstone(idOrName.trim(), 'aroma');
    }

    this.setCustomFlavors(remaining);
  }

  // ─── Standard Flavor Overrides ─────────────────────────────────────────────

  public getStandardOverrides(): Record<string, StandardFlavorOverride> {
    const store = this.storage;
    if (!store) {
      return { ...this.memoryStandardOverrides };
    }

    try {
      const raw = store.getItem(AROMA_STORAGE_KEYS.standardOverrides);
      if (!raw) {
        this.memoryStandardOverrides = {};
        return {};
      }
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const sanitized: Record<string, StandardFlavorOverride> = {};
        for (const [key, val] of Object.entries(parsed as Record<string, unknown>)) {
          const item = sanitizeStandardFlavorOverride(val);
          if (item) {
            sanitized[key] = item;
          }
        }
        this.memoryStandardOverrides = sanitized;
        return { ...sanitized };
      }
    } catch {
      // ignore malformed JSON
    }

    return { ...this.memoryStandardOverrides };
  }

  public setStandardOverrides(overrides: Record<string, StandardFlavorOverride>): void {
    const sanitized: Record<string, StandardFlavorOverride> = {};
    for (const [key, val] of Object.entries(overrides)) {
      const item = sanitizeStandardFlavorOverride(val);
      if (item) {
        sanitized[key] = item;
      }
    }
    this.memoryStandardOverrides = sanitized;
    this.safeWrite(AROMA_STORAGE_KEYS.standardOverrides, sanitized);
  }

  public saveStandardOverride(
    override: StandardFlavorOverride,
    nowIso = new Date().toISOString()
  ): void {
    const stamped: StandardFlavorOverride = {
      ...override,
      updatedAt: nowIso,
    };
    const current = { ...this.getStandardOverrides(), [stamped.id]: stamped };
    this.setStandardOverrides(current);
  }

  public resetStandardOverride(id: string): void {
    const current = { ...this.getStandardOverrides() };
    delete current[id];
    this.setStandardOverrides(current);
  }

  // ─── Custom & Overridden Categories ────────────────────────────────────────

  public getCustomCategories(): CustomFlavorCategory[] {
    const store = this.storage;
    if (!store) {
      return [...this.memoryCustomCategories];
    }

    try {
      const raw = store.getItem(AROMA_STORAGE_KEYS.customCategories);
      if (!raw) {
        this.memoryCustomCategories = [];
        return [];
      }
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const sanitized = parsed
          .map(sanitizeCustomFlavorCategory)
          .filter((item): item is CustomFlavorCategory => item !== null);
        this.memoryCustomCategories = sanitized;
        return sanitized;
      }
    } catch {
      // ignore malformed JSON
    }

    return [...this.memoryCustomCategories];
  }

  public setCustomCategories(categories: CustomFlavorCategory[]): void {
    const sanitized = categories
      .map(sanitizeCustomFlavorCategory)
      .filter((item): item is CustomFlavorCategory => item !== null);
    this.memoryCustomCategories = sanitized;
    this.safeWrite(AROMA_STORAGE_KEYS.customCategories, sanitized);
  }

  public upsertCustomCategory(
    cat: CustomFlavorCategory,
    nowIso = new Date().toISOString()
  ): void {
    const stamped: CustomFlavorCategory = {
      id: cat.id.trim(),
      name: cat.name.trim(),
      emoji: cat.emoji.trim(),
      color: cat.color.trim(),
      radarDimension: cat.radarDimension,
      deleted: Boolean(cat.deleted),
      updatedAt: nowIso,
    };
    const current = this.getCustomCategories();
    const existingIdx = current.findIndex((c) => c.id.toLowerCase() === stamped.id.toLowerCase());
    const updated =
      existingIdx >= 0
        ? current.map((c, i) => (i === existingIdx ? stamped : c))
        : [...current, stamped];

    this.setCustomCategories(updated);
    if (!stamped.deleted) {
      removeTombstone(stamped.id);
    }
  }

  public removeCustomCategory(categoryId: string): void {
    const targetLower = categoryId.trim().toLowerCase();
    const current = this.getCustomCategories();
    const removed = current.filter((c) => c.id.toLowerCase() === targetLower);
    const updated = current.filter((c) => c.id.toLowerCase() !== targetLower);

    for (const item of removed) {
      recordTombstone(item.id, 'aroma_category');
    }
    if (removed.length === 0 && categoryId.trim()) {
      recordTombstone(categoryId.trim(), 'aroma_category');
    }

    this.setCustomCategories(updated);
  }

  public resetCustomCategories(): void {
    this.memoryCustomCategories = [];
    this.safeRemove(AROMA_STORAGE_KEYS.customCategories);
  }

  // ─── Subcategories & Deleted Default Subcategories ─────────────────────────

  public getDeletedDefaultSubcategories(): Record<string, string> {
    const store = this.storage;
    if (!store) {
      return { ...this.memoryDeletedDefaultSubcategories };
    }

    try {
      const raw = store.getItem(AROMA_STORAGE_KEYS.deletedDefaultSubcategories);
      if (!raw) {
        this.memoryDeletedDefaultSubcategories = {};
        return {};
      }
      const parsed: unknown = JSON.parse(raw);
      const result: Record<string, string> = {};
      if (Array.isArray(parsed)) {
        const legacyIso = new Date(0).toISOString();
        for (const id of parsed) {
          if (typeof id === 'string' && id.trim()) {
            result[id.trim()] = legacyIso;
          }
        }
      } else if (parsed && typeof parsed === 'object') {
        for (const [id, ts] of Object.entries(parsed as Record<string, unknown>)) {
          const cleanId = id.trim();
          if (cleanId) {
            const ms = parseSafeTimestamp(ts);
            result[cleanId] = ms > 0 ? new Date(ms).toISOString() : new Date(0).toISOString();
          }
        }
      }
      this.memoryDeletedDefaultSubcategories = result;
      return { ...result };
    } catch {
      // ignore malformed JSON
    }

    return { ...this.memoryDeletedDefaultSubcategories };
  }

  public setDeletedDefaultSubcategories(map: Record<string, string>): void {
    this.memoryDeletedDefaultSubcategories = { ...map };
    this.safeWrite(AROMA_STORAGE_KEYS.deletedDefaultSubcategories, this.memoryDeletedDefaultSubcategories);
  }

  public getRawUserSubcategories(validCategoryIds?: ReadonlySet<string>): CustomFlavorSubcategory[] {
    const store = this.storage;
    if (!store) {
      return validCategoryIds
        ? this.memoryCustomSubcategories.filter((s) => validCategoryIds.has(s.categoryId))
        : [...this.memoryCustomSubcategories];
    }

    try {
      const raw = store.getItem(AROMA_STORAGE_KEYS.customSubcategories);
      if (!raw) {
        this.memoryCustomSubcategories = [];
        return [];
      }
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const sanitized = parsed
          .map(sanitizeCustomFlavorSubcategory)
          .filter((item): item is CustomFlavorSubcategory => item !== null)
          .filter((item) => (validCategoryIds ? validCategoryIds.has(item.categoryId) : true));
        this.memoryCustomSubcategories = sanitized;
        return sanitized;
      }
    } catch {
      // ignore malformed JSON
    }

    return [...this.memoryCustomSubcategories];
  }

  public setRawUserSubcategories(subcategories: CustomFlavorSubcategory[]): void {
    const sanitized = subcategories
      .map(sanitizeCustomFlavorSubcategory)
      .filter((item): item is CustomFlavorSubcategory => item !== null);
    this.memoryCustomSubcategories = sanitized;
    this.safeWrite(AROMA_STORAGE_KEYS.customSubcategories, sanitized);
  }

  public saveCustomSubcategory(
    sub: CustomFlavorSubcategory,
    nowIso = new Date().toISOString()
  ): void {
    const deletedDefaults = this.getDeletedDefaultSubcategories();
    if (deletedDefaults[sub.id]) {
      delete deletedDefaults[sub.id];
      this.setDeletedDefaultSubcategories(deletedDefaults);
    }

    const stamped: CustomFlavorSubcategory = {
      ...sub,
      updatedAt: nowIso,
    };
    const current = this.getRawUserSubcategories();
    const idx = current.findIndex((s) => s.id.toLowerCase() === stamped.id.toLowerCase());
    const updated =
      idx >= 0 ? current.map((s, i) => (i === idx ? stamped : s)) : [...current, stamped];

    this.setRawUserSubcategories(updated);
    removeTombstone(stamped.id);
  }

  public removeCustomSubcategory(
    subId: string,
    isDefaultSubcategory: boolean,
    nowIso = new Date().toISOString()
  ): void {
    if (isDefaultSubcategory) {
      const deletedDefaults = this.getDeletedDefaultSubcategories();
      deletedDefaults[subId] = nowIso;
      this.setDeletedDefaultSubcategories(deletedDefaults);
    } else if (subId.trim()) {
      recordTombstone(subId.trim(), 'aroma_subcategory');
    }

    const current = this.getRawUserSubcategories();
    const updated = current.filter((s) => s.id.toLowerCase() !== subId.toLowerCase());
    this.setRawUserSubcategories(updated);
  }

  public resetCustomSubcategories(): void {
    this.memoryCustomSubcategories = [];
    this.memoryDeletedDefaultSubcategories = {};
    this.safeRemove(AROMA_STORAGE_KEYS.customSubcategories);
    this.safeRemove(AROMA_STORAGE_KEYS.deletedDefaultSubcategories);
  }

  // ─── Snapshot Export / Import (for Cloud Sync & Local Backups) ─────────────

  public exportSnapshot(nowIso = new Date().toISOString()): AromaCatalogSnapshot {
    return {
      version: AROMA_CATALOG_SCHEMA_VERSION,
      updatedAt: nowIso,
      customFlavors: this.getCustomFlavors(),
      standardOverrides: this.getStandardOverrides(),
      customCategories: this.getCustomCategories(),
      customSubcategories: this.getRawUserSubcategories(),
      deletedDefaultSubcategories: this.getDeletedDefaultSubcategories(),
    };
  }

  public applySnapshot(snapshot: AromaCatalogSnapshot): void {
    this.setCustomFlavors(snapshot.customFlavors);
    this.setStandardOverrides(snapshot.standardOverrides);
    this.setCustomCategories(snapshot.customCategories);
    this.setRawUserSubcategories(snapshot.customSubcategories);
    this.setDeletedDefaultSubcategories(snapshot.deletedDefaultSubcategories);
  }

  public static hasCustomizations(snapshot: AromaCatalogSnapshot): boolean {
    return (
      snapshot.customFlavors.length > 0 ||
      Object.keys(snapshot.standardOverrides).length > 0 ||
      snapshot.customCategories.length > 0 ||
      snapshot.customSubcategories.length > 0 ||
      Object.keys(snapshot.deletedDefaultSubcategories).length > 0
    );
  }
}

export const aromaCatalogStore = new AromaCatalogStore();
