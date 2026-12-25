import {
  FlavorProfile,
  CustomFlavorDescriptor,
  CustomFlavorSubcategory,
  CustomFlavorCategory,
  StandardFlavorOverride,
} from '@/types/spirit.types';
import { aromaCatalogStore } from '@/lib/aroma-catalog-store';
import {
  DEFAULT_CATEGORY_COLOR,
  DEFAULT_DESCRIPTOR_SUBCATEGORY_MAP,
  DEFAULT_FLAVOR_SUBCATEGORIES,
  MAX_FLAVOR_CATEGORIES,
  MIN_FLAVOR_CATEGORIES,
  RADAR_DIMENSION_COLORS,
  SPIRIT_FLAVOR_TAXONOMY,
  type DefaultSubcategorySpec,
  type FlavorCategory,
  type FlavorDescriptor,
  type FlavorSubcategory,
} from '@/data/spirit-flavor-taxonomy';
import {
  generateAromaSearchCandidates,
  inferCategoryIdFromTagName,
  inferEmojiFromTagName,
  matchSubcategoryFromTagName,
} from '@/lib/taxonomy/aroma-inference';
import {
  buildEffectiveFlavorTaxonomy,
  getDefaultCategoryForRadarDimension,
} from '@/lib/taxonomy/taxonomy-builder';

export {
  DEFAULT_CATEGORY_COLOR,
  DEFAULT_DESCRIPTOR_SUBCATEGORY_MAP,
  DEFAULT_FLAVOR_SUBCATEGORIES,
  MAX_FLAVOR_CATEGORIES,
  MIN_FLAVOR_CATEGORIES,
  RADAR_DIMENSION_COLORS,
  SPIRIT_FLAVOR_TAXONOMY,
  inferEmojiFromTagName,
};
export type {
  DefaultSubcategorySpec,
  FlavorCategory,
  FlavorDescriptor,
  FlavorSubcategory,
  StandardFlavorOverride,
};

// ─── Custom Flavor Registry & Storage (delegated to AromaCatalogStore) ───────

function isNameCoveredByStandardTaxonomy(name: string): boolean {
  const q = name.trim().toLowerCase();
  if (!q) return false;
  return SPIRIT_FLAVOR_TAXONOMY.some((cat) =>
    cat.subcategories.some((sub) =>
      sub.descriptors.some(
        (d) =>
          d.id.toLowerCase() === q ||
          d.name.EN.toLowerCase() === q ||
          d.name.DE.toLowerCase() === q ||
          (d.aliases || []).some((a) => a.toLowerCase() === q)
      )
    )
  );
}

export function getStoredCustomFlavors(): CustomFlavorDescriptor[] {
  return aromaCatalogStore.getCustomFlavors((cf) => !isNameCoveredByStandardTaxonomy(cf.name));
}

export function registerCustomFlavor(flavor: CustomFlavorDescriptor): void {
  aromaCatalogStore.registerCustomFlavor(flavor);
}

export function updateStoredCustomFlavor(targetId: string, updatedFlavor: CustomFlavorDescriptor): void {
  aromaCatalogStore.updateCustomFlavor(targetId, updatedFlavor);
}

export function deleteStoredCustomFlavor(id: string): void {
  aromaCatalogStore.deleteCustomFlavor(id);
}

// ─── Standard Flavor Overrides (Editable & Deletable Standard Descriptors) ──

export function getStandardFlavorOverrides(): Record<string, StandardFlavorOverride> {
  return aromaCatalogStore.getStandardOverrides();
}

export function saveStandardFlavorOverride(override: StandardFlavorOverride): void {
  aromaCatalogStore.saveStandardOverride(override);
}

export function deleteStandardFlavor(id: string): void {
  saveStandardFlavorOverride({
    id,
    name: { EN: '', DE: '' },
    radarDimension: 'fruity',
    deleted: true,
  });
}

export function resetStandardFlavorOverride(id: string): void {
  aromaCatalogStore.resetStandardOverride(id);
}

// ─── Custom & Overridden Main Categories (Min 3, Max 12) ───────────────────

export function getStoredCustomCategories(): CustomFlavorCategory[] {
  return aromaCatalogStore.getCustomCategories();
}

export function saveCustomCategory(cat: CustomFlavorCategory): boolean {
  const current = aromaCatalogStore.getCustomCategories();
  const isDefaultCat = SPIRIT_FLAVOR_TAXONOMY.some(
    (d) => d.id.toLowerCase() === cat.id.toLowerCase()
  );
  const existingIdx = current.findIndex(
    (c) => c.id.toLowerCase() === cat.id.toLowerCase()
  );

  // Enforce MAX_FLAVOR_CATEGORIES when creating a brand-new active category
  if (!cat.deleted && !isDefaultCat && existingIdx < 0) {
    const activeCount = getEffectiveFlavorTaxonomy().length;
    if (activeCount >= MAX_FLAVOR_CATEGORIES) {
      return false;
    }
  }

  aromaCatalogStore.upsertCustomCategory(cat);
  return true;
}

export function deleteCustomCategory(categoryId: string): boolean {
  const targetIdLower = categoryId.trim().toLowerCase();
  const activeTaxonomy = getEffectiveFlavorTaxonomy();
  const targetActiveCat = activeTaxonomy.find((c) => c.id.toLowerCase() === targetIdLower);

  // Enforce MIN_FLAVOR_CATEGORIES (at least 3 axes for 2D radar polygon)
  if (targetActiveCat && activeTaxonomy.length <= MIN_FLAVOR_CATEGORIES) {
    return false;
  }

  const defaultCat = SPIRIT_FLAVOR_TAXONOMY.find((c) => c.id.toLowerCase() === targetIdLower);

  if (defaultCat) {
    const tombstone: CustomFlavorCategory = {
      id: defaultCat.id,
      name: defaultCat.name.DE,
      emoji: defaultCat.emoji,
      color: RADAR_DIMENSION_COLORS[defaultCat.radarDimension] ?? DEFAULT_CATEGORY_COLOR,
      radarDimension: defaultCat.radarDimension,
      deleted: true,
    };
    aromaCatalogStore.upsertCustomCategory(tombstone);
  } else {
    aromaCatalogStore.removeCustomCategory(categoryId);
  }

  // Cascade delete subcategories belonging to this category
  const allSubs = getStoredCustomSubcategories();
  for (const sub of allSubs) {
    if (sub.categoryId.toLowerCase() === targetIdLower) {
      deleteCustomSubcategory(sub.id);
    }
  }

  // Cascade delete custom flavors & standard descriptors belonging to this category
  if (targetActiveCat) {
    const customFlavors = getStoredCustomFlavors();
    for (const cf of customFlavors) {
      if (isCustomFlavorInCategory(cf, targetActiveCat)) {
        aromaCatalogStore.deleteCustomFlavor(cf.id);
      }
    }

    for (const sub of targetActiveCat.subcategories) {
      for (const desc of sub.descriptors) {
        deleteStandardFlavor(desc.id);
      }
    }
  }

  return true;
}

export function resetCustomCategories(): void {
  aromaCatalogStore.resetCustomCategories();
}

export function isCustomFlavorInCategory(
  cf: Pick<CustomFlavorDescriptor, 'categoryId' | 'radarDimension'>,
  category: Pick<FlavorCategory, 'id' | 'radarDimension'>
): boolean {
  if (cf.categoryId) {
    return cf.categoryId.toLowerCase() === category.id.toLowerCase();
  }
  const isDefaultCategory = SPIRIT_FLAVOR_TAXONOMY.some(
    (c) => c.id.toLowerCase() === category.id.toLowerCase()
  );
  if (!isDefaultCategory) return false;
  if (category.radarDimension === cf.radarDimension) return true;
  if (category.id === 'suesse' && cf.radarDimension === 'chocolate') return true;
  if (category.id === 'holzig' && cf.radarDimension === 'nutty') return true;
  return false;
}

function getRawUserSubcategories(): CustomFlavorSubcategory[] {
  const customCats = getStoredCustomCategories();
  const validCatIds = new Set([
    ...SPIRIT_FLAVOR_TAXONOMY.map((c) => c.id),
    ...customCats.filter((c) => !c.deleted).map((c) => c.id),
  ]);
  return aromaCatalogStore.getRawUserSubcategories(validCatIds);
}

export function getStoredCustomSubcategories(language: 'DE' | 'EN' = 'DE'): CustomFlavorSubcategory[] {
  const deletedDefaults = aromaCatalogStore.getDeletedDefaultSubcategories();
  const userSubs = getRawUserSubcategories();
  const userSubMap = new Map(userSubs.map((s) => [s.id.toLowerCase(), s]));

  const defaults: CustomFlavorSubcategory[] = DEFAULT_FLAVOR_SUBCATEGORIES
    .filter((d) => !deletedDefaults[d.id])
    .map((d) => {
      const overridden = userSubMap.get(d.id.toLowerCase());
      if (overridden) {
        userSubMap.delete(d.id.toLowerCase());
        return overridden;
      }
      return {
        id: d.id,
        name: d.name[language] ?? d.name.DE,
        categoryId: d.categoryId,
        emoji: d.emoji,
      };
    });

  return [...defaults, ...Array.from(userSubMap.values())];
}

export function saveCustomSubcategory(sub: CustomFlavorSubcategory): void {
  aromaCatalogStore.saveCustomSubcategory(sub);
}

export function deleteCustomSubcategory(subId: string): void {
  const isDefault = DEFAULT_FLAVOR_SUBCATEGORIES.some((d) => d.id.toLowerCase() === subId.toLowerCase());
  aromaCatalogStore.removeCustomSubcategory(subId, isDefault);

  const customFlavors = getStoredCustomFlavors();
  for (const cf of customFlavors) {
    if (cf.subcategoryId === subId) {
      aromaCatalogStore.updateCustomFlavor(cf.id, { ...cf, subcategoryId: undefined });
    }
  }

  const overrides = getStandardFlavorOverrides();
  for (const ov of Object.values(overrides)) {
    if (ov.subcategoryId === subId) {
      aromaCatalogStore.saveStandardOverride({ ...ov, subcategoryId: '' });
    }
  }
}

export function resetCustomSubcategories(): void {
  aromaCatalogStore.resetCustomSubcategories();
}

export function assignAromaToSubcategory(
  aromaId: string,
  isCustom: boolean,
  subcategoryId: string | undefined
): void {
  if (isCustom) {
    const customFlavors = getStoredCustomFlavors();
    const target = customFlavors.find((cf) => cf.id.toLowerCase() === aromaId.toLowerCase());
    if (target) {
      updateStoredCustomFlavor(target.id, {
        ...target,
        subcategoryId: subcategoryId || undefined,
      });
    }
    return;
  }

  const effectiveSubId = subcategoryId === undefined ? '' : subcategoryId;
  const overrides = getStandardFlavorOverrides();
  const existingOv = overrides[aromaId];
  if (existingOv) {
    saveStandardFlavorOverride({
      ...existingOv,
      subcategoryId: effectiveSubId,
    });
    return;
  }

  for (const cat of SPIRIT_FLAVOR_TAXONOMY) {
    for (const sub of cat.subcategories) {
      const desc = sub.descriptors.find((d) => d.id === aromaId);
      if (desc) {
        saveStandardFlavorOverride({
          id: desc.id,
          name: desc.name,
          radarDimension: desc.radarDimension,
          emoji: desc.emoji,
          color: desc.color,
          description: desc.description,
          subcategoryId: effectiveSubId,
        });
        return;
      }
    }
  }
}

// ─── Fingerprint-Memoized Effective Taxonomy & O(1) Lookup ──────────────────

let cachedTaxonomyFingerprint: string | null = null;
let cachedEffectiveTaxonomy: FlavorCategory[] = [];
let cachedDescriptorsFingerprint: string | null = null;
let cachedAllDescriptors: FlavorDescriptor[] = [];
let cachedDescriptorLookup: Map<string, FlavorDescriptor> = new Map();

export function getEffectiveFlavorTaxonomy(): FlavorCategory[] {
  const fp = aromaCatalogStore.getStorageFingerprint();
  if (fp === cachedTaxonomyFingerprint) {
    return cachedEffectiveTaxonomy;
  }
  const built = buildEffectiveFlavorTaxonomy(
    getStandardFlavorOverrides(),
    getStoredCustomCategories()
  );
  cachedTaxonomyFingerprint = fp;
  cachedEffectiveTaxonomy = built;
  return built;
}

function ensureDefaultDescriptorsCache(): {
  list: FlavorDescriptor[];
  lookup: Map<string, FlavorDescriptor>;
} {
  const fp = aromaCatalogStore.getStorageFingerprint();
  if (fp === cachedDescriptorsFingerprint) {
    return { list: cachedAllDescriptors, lookup: cachedDescriptorLookup };
  }
  const list = computeAllFlavorDescriptors(getStoredCustomFlavors());
  const lookup = new Map<string, FlavorDescriptor>();
  for (const desc of list) {
    const keys = [
      desc.id.toLowerCase(),
      desc.name.EN.toLowerCase(),
      desc.name.DE.toLowerCase(),
      ...(desc.aliases || []).map((a) => a.toLowerCase()),
    ];
    for (const k of keys) {
      if (k && !lookup.has(k)) {
        lookup.set(k, desc);
      }
    }
  }
  cachedDescriptorsFingerprint = fp;
  cachedAllDescriptors = list;
  cachedDescriptorLookup = lookup;
  return { list, lookup };
}

function computeAllFlavorDescriptors(customList: CustomFlavorDescriptor[]): FlavorDescriptor[] {
  const baseDescriptors = getEffectiveFlavorTaxonomy().flatMap((cat) =>
    cat.subcategories.flatMap((sub) => sub.descriptors)
  );
  const convertedCustom: FlavorDescriptor[] = customList.map((cf) => ({
    id: cf.id,
    name: { EN: cf.name, DE: cf.name },
    radarDimension: cf.radarDimension,
    categoryId: cf.categoryId,
    subcategoryId: cf.subcategoryId,
    emoji: cf.emoji,
    color: cf.color ?? RADAR_DIMENSION_COLORS[cf.radarDimension] ?? DEFAULT_CATEGORY_COLOR,
    description: cf.description,
    aliases: [cf.name, cf.id, ...(cf.emoji ? [`${cf.emoji} ${cf.name}`] : [])],
  }));

  const seen = new Set<string>();
  const merged: FlavorDescriptor[] = [];

  for (const d of [...baseDescriptors, ...convertedCustom]) {
    const key = d.id.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(d);
    }
  }

  return merged;
}

export function getAllFlavorDescriptors(customFlavors?: CustomFlavorDescriptor[]): FlavorDescriptor[] {
  if (!customFlavors) {
    return ensureDefaultDescriptorsCache().list;
  }
  return computeAllFlavorDescriptors(customFlavors);
}

export function getCategoryForRadarDimension(
  dimension: keyof FlavorProfile
): FlavorCategory | undefined {
  const effective = getEffectiveFlavorTaxonomy();
  if (dimension === 'chocolate') {
    return effective.find((c) => c.id === 'suesse') ?? getDefaultCategoryForRadarDimension(dimension);
  }
  if (dimension === 'nutty') {
    return effective.find((c) => c.id === 'holzig') ?? getDefaultCategoryForRadarDimension(dimension);
  }
  return effective.find((cat) => cat.radarDimension === dimension) ??
    getDefaultCategoryForRadarDimension(dimension);
}

export function inferCategoryFromTagName(name: string): FlavorCategory | undefined {
  const categoryId = inferCategoryIdFromTagName(name);
  if (!categoryId) return undefined;
  const effective = getEffectiveFlavorTaxonomy();
  return effective.find((c) => c.id === categoryId) ?? SPIRIT_FLAVOR_TAXONOMY.find((c) => c.id === categoryId);
}

export function getDescriptorsByCategory(
  categoryId: string,
  customFlavors?: CustomFlavorDescriptor[]
): FlavorDescriptor[] {
  const category = getEffectiveFlavorTaxonomy().find((cat) => cat.id.toLowerCase() === categoryId.toLowerCase());
  if (!category) return [];

  const baseDescriptors = category.subcategories.flatMap((sub) => sub.descriptors);
  const customList = customFlavors ?? getStoredCustomFlavors();

  const matchingCustom: FlavorDescriptor[] = customList
    .filter((cf) => isCustomFlavorInCategory(cf, category))
    .map((cf) => ({
      id: cf.id,
      name: { EN: cf.name, DE: cf.name },
      radarDimension: cf.radarDimension,
      categoryId: cf.categoryId ?? category.id,
      subcategoryId: cf.subcategoryId,
      emoji: cf.emoji,
      color: cf.color ?? category.color ?? RADAR_DIMENSION_COLORS[cf.radarDimension] ?? DEFAULT_CATEGORY_COLOR,
      description: cf.description,
      aliases: [cf.name, cf.id, ...(cf.emoji ? [`${cf.emoji} ${cf.name}`] : [])],
    }));

  return [...baseDescriptors, ...matchingCustom];
}

export function getDescriptorsByRadarDimension(
  dimension: keyof FlavorProfile,
  customFlavors?: CustomFlavorDescriptor[]
): FlavorDescriptor[] {
  return getAllFlavorDescriptors(customFlavors).filter((desc) => desc.radarDimension === dimension);
}

export function findFlavorDescriptor(
  query: string,
  customFlavors?: CustomFlavorDescriptor[]
): FlavorDescriptor | undefined {
  if (!query) return undefined;
  const q = query.trim().toLowerCase();
  if (!q) return undefined;

  if (!customFlavors) {
    return ensureDefaultDescriptorsCache().lookup.get(q);
  }

  return getAllFlavorDescriptors(customFlavors).find((desc) => {
    const descId = desc.id.toLowerCase();
    const descEN = desc.name.EN.toLowerCase();
    const descDE = desc.name.DE.toLowerCase();
    const aliases = (desc.aliases || []).map((a) => a.toLowerCase());

    return descId === q || descEN === q || descDE === q || aliases.includes(q);
  });
}

export function translateFlavorTag(tag: string, language: 'EN' | 'DE'): string {
  const descriptor = findFlavorDescriptor(tag);
  if (descriptor) {
    return descriptor.name[language] ?? descriptor.name.EN;
  }
  return tag;
}

export function getFlavorColor(tagName: string, customFlavors?: CustomFlavorDescriptor[]): string {
  const desc = findFlavorDescriptor(tagName, customFlavors);
  if (desc && desc.color) {
    return desc.color;
  }
  if (desc && desc.categoryId) {
    const cat = getEffectiveFlavorTaxonomy().find((c) => c.id.toLowerCase() === desc.categoryId!.toLowerCase());
    if (cat?.color) return cat.color;
  }
  if (desc && desc.radarDimension && RADAR_DIMENSION_COLORS[desc.radarDimension]) {
    return RADAR_DIMENSION_COLORS[desc.radarDimension];
  }
  let hash = 0;
  for (let i = 0; i < tagName.length; i++) {
    hash = tagName.charCodeAt(i) + ((hash << 5) - hash);
  }
  const h = Math.abs(hash) % 360;
  return `hsl(${h}, 65%, 45%)`;
}

export function getCategoryByDescriptorId(
  tagNameOrId: string,
  customFlavors?: CustomFlavorDescriptor[]
): FlavorCategory | undefined {
  const desc = findFlavorDescriptor(tagNameOrId, customFlavors);
  const effective = getEffectiveFlavorTaxonomy();

  if (desc) {
    if (desc.categoryId) {
      const explicitCat = effective.find(
        (cat) => cat.id.toLowerCase() === desc.categoryId!.toLowerCase()
      );
      if (explicitCat) return explicitCat;
    }

    const directMatch = effective.find((cat) =>
      cat.subcategories.some((sub) =>
        sub.descriptors.some((d) => d.id === desc.id)
      )
    );
    if (directMatch) return directMatch;

    if (desc.radarDimension) {
      const dimensionCategory = getCategoryForRadarDimension(desc.radarDimension);
      if (dimensionCategory) return dimensionCategory;
    }
  }

  return inferCategoryFromTagName(tagNameOrId);
}

export interface ActiveFlavorCategory {
  id: string;
  name: { EN: string; DE: string };
  emoji: string;
  color: string;
  count: number;
}

export function getActiveFlavorCategories(
  tags?: string[],
  customFlavors?: CustomFlavorDescriptor[]
): ActiveFlavorCategory[] {
  if (!tags || tags.length === 0) return [];
  const categoryMap = new Map<
    string,
    { category: FlavorCategory; count: number }
  >();

  for (const tag of tags) {
    const category = getCategoryByDescriptorId(tag, customFlavors);
    if (!category) continue;

    const existing = categoryMap.get(category.id);
    if (existing) {
      existing.count++;
    } else {
      categoryMap.set(category.id, { category, count: 1 });
    }
  }

  return Array.from(categoryMap.values()).map(({ category, count }) => ({
    id: category.id,
    name: category.name,
    emoji: category.emoji,
    color: category.color ?? RADAR_DIMENSION_COLORS[category.radarDimension] ?? DEFAULT_CATEGORY_COLOR,
    count,
  }));
}

export interface SmartAromaResolution {
  isNew: boolean;
  canonicalName: string;
  matchedDescriptor?: FlavorDescriptor;
  targetCategory: FlavorCategory;
  targetSubcategory?: CustomFlavorSubcategory;
  emoji: string;
}

export function inferSubcategoryFromTagName(
  tagName: string,
  categoryId: string,
  language: 'DE' | 'EN' = 'DE'
): CustomFlavorSubcategory | undefined {
  if (!tagName || !categoryId) return undefined;
  const catSubcategories = getStoredCustomSubcategories(language).filter(
    (s) => s.categoryId === categoryId
  );
  return matchSubcategoryFromTagName(tagName, categoryId, catSubcategories);
}

export function resolveSmartCatalogAroma(
  rawTag: string,
  language: 'DE' | 'EN' = 'DE',
  preferredDimension?: keyof FlavorProfile
): SmartAromaResolution {
  const trimmed = rawTag.trim();
  const candidates = generateAromaSearchCandidates(trimmed);
  const effective = getEffectiveFlavorTaxonomy();
  const fallbackCategory = effective[0] ?? SPIRIT_FLAVOR_TAXONOMY[0];

  for (const cand of candidates) {
    const matched = findFlavorDescriptor(cand);
    if (matched) {
      const cat =
        getCategoryByDescriptorId(matched.id) ??
        (matched.radarDimension ? getCategoryForRadarDimension(matched.radarDimension) : undefined) ??
        fallbackCategory;
      const canonicalName = matched.name[language] || matched.name.DE || matched.name.EN;
      return {
        isNew: false,
        canonicalName,
        matchedDescriptor: matched,
        targetCategory: cat,
        emoji: matched.emoji || cat.emoji,
      };
    }
  }

  const targetCategory =
    inferCategoryFromTagName(trimmed) ??
    (preferredDimension ? getCategoryForRadarDimension(preferredDimension) : undefined) ??
    fallbackCategory;

  const targetSubcategory = inferSubcategoryFromTagName(trimmed, targetCategory.id, language);

  return {
    isNew: true,
    canonicalName: trimmed,
    targetCategory,
    targetSubcategory,
    emoji: inferEmojiFromTagName(trimmed),
  };
}

export function registerCustomFlavorIfMissing(
  name: string,
  preferredDimension?: keyof FlavorProfile,
  language: 'DE' | 'EN' = 'DE'
): CustomFlavorDescriptor {
  const trimmed = name.trim();
  const resolution = resolveSmartCatalogAroma(trimmed, language, preferredDimension);

  if (!resolution.isNew && resolution.matchedDescriptor) {
    const existing = resolution.matchedDescriptor;
    return {
      id: existing.id,
      name: resolution.canonicalName,
      radarDimension: existing.radarDimension,
      categoryId: existing.categoryId ?? resolution.targetCategory.id,
      color: existing.color,
      subcategoryId: existing.subcategoryId,
    };
  }

  const dim: keyof FlavorProfile =
    preferredDimension ||
    resolution.targetCategory.radarDimension ||
    'fruity';

  const slug = `custom_${trimmed
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || crypto.randomUUID().slice(0, 8)}`;

  const customFlavor: CustomFlavorDescriptor = {
    id: slug,
    name: trimmed,
    emoji: resolution.emoji,
    radarDimension: dim,
    categoryId: resolution.targetCategory.id,
    color: resolution.targetCategory.color ?? RADAR_DIMENSION_COLORS[dim] ?? DEFAULT_CATEGORY_COLOR,
    subcategoryId: resolution.targetSubcategory?.id,
  };

  registerCustomFlavor(customFlavor);
  return customFlavor;
}
