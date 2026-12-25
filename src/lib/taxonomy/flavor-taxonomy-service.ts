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

export {
  DEFAULT_CATEGORY_COLOR,
  DEFAULT_DESCRIPTOR_SUBCATEGORY_MAP,
  DEFAULT_FLAVOR_SUBCATEGORIES,
  MAX_FLAVOR_CATEGORIES,
  MIN_FLAVOR_CATEGORIES,
  RADAR_DIMENSION_COLORS,
  SPIRIT_FLAVOR_TAXONOMY,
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

export function inferEmojiFromTagName(name: string, fallback = '🥃'): string {
  const q = (name || '').toLowerCase();
  if (/(lemon|zitrone|lime|limette|citrus|zitrus|bergamot)/i.test(q)) return '🍋';
  if (/(orange|grapefruit|mandarin|tangerine)/i.test(q)) return '🍊';
  if (/(apple|apfel)/i.test(q)) return '🍎';
  if (/(pear|birne|quince|quitte)/i.test(q)) return '🍐';
  if (/(banana|banane)/i.test(q)) return '🍌';
  if (/(pineapple|ananas)/i.test(q)) return '🍍';
  if (/(mango|papaya|maracuja|passion)/i.test(q)) return '🥭';
  if (/(cherry|kirsche|currant|johannisbeere)/i.test(q)) return '🍒';
  if (/(strawberry|erdbeere|raspberry|himbeere)/i.test(q)) return '🍓';
  if (/(berry|beere|cassis|blueberry|blackberry|brombeere|blaubeere)/i.test(q)) return '🫐';
  if (/(peach|pfirsich|apricot|aprikose|plum|pflaume|mirabelle|guava|guave)/i.test(q)) return '🍑';
  if (/(grape|traube|raisin|rosine|wine|wein)/i.test(q)) return '🍇';
  if (/(coconut|kokos)/i.test(q)) return '🥥';
  if (/(smoke|rauch|ash|asche)/i.test(q)) return '💨';
  if (/(peat|torf|fire|feuer)/i.test(q)) return '🔥';
  if (/(oak|eiche|wood|holz|cask|fass|cedar|zeder|cinnamon|zimt)/i.test(q)) return '🪵';
  if (/(vanilla|vanille)/i.test(q)) return '🍦';
  if (/(honey|honig|molasses|melasse)/i.test(q)) return '🍯';
  if (/(caramel|karamell|custard|pudding|brulee)/i.test(q)) return '🍮';
  if (/(chocolate|schokolade|truffle|trüffel|nougat)/i.test(q)) return '🍫';
  if (/(coffee|kaffee|espresso|cocoa|kakao)/i.test(q)) return '☕';
  if (/(salt|salz)/i.test(q)) return '🧂';
  if (/(sea|meer|brine|sole|ocean|maritim)/i.test(q)) return '🌊';
  if (/(leather|leder)/i.test(q)) return '👞';
  if (/(tobacco|tabak|leaves|laub)/i.test(q)) return '🍂';
  if (/(wax|wachs)/i.test(q)) return '🕯️';
  if (/(pepper|pfeffer|chili|spice|würz)/i.test(q)) return '🌶️';
  if (/(ginger|ingwer)/i.test(q)) return '🫚';
  if (/(nut|nuss|almond|mandel|pecan|peanut|erdnuss)/i.test(q)) return '🥜';
  if (/(malt|malz|barley|gerste|wheat|weizen|rye|roggen|hay|heu)/i.test(q)) return '🌾';
  if (/(bread|brot)/i.test(q)) return '🍞';
  if (/(biscuit|keks|cookie|shortbread)/i.test(q)) return '🍪';
  if (/(mint|minze|eucalyptus|eukalyptus|herb|kraut)/i.test(q)) return '🌿';
  if (/(sherry|port|madeira)/i.test(q)) return '🍷';
  return fallback;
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
      color: RADAR_DIMENSION_COLORS[defaultCat.radarDimension] ?? '#C59B27',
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

  // Cascade delete custom flavors belonging to this category
  if (targetActiveCat) {
    const customFlavors = getStoredCustomFlavors();
    for (const cf of customFlavors) {
      if (isCustomFlavorInCategory(cf, targetActiveCat)) {
        aromaCatalogStore.deleteCustomFlavor(cf.id);
      }
    }

    // Cascade delete standard descriptors currently residing in this category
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

  // Unassign any custom flavors that were inside this deleted subcategory
  const customFlavors = getStoredCustomFlavors();
  for (const cf of customFlavors) {
    if (cf.subcategoryId === subId) {
      aromaCatalogStore.updateCustomFlavor(cf.id, { ...cf, subcategoryId: undefined });
    }
  }

  // Unassign any standard flavor overrides that were inside this deleted subcategory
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

  // Standard descriptor (use '' to explicitly mark as unassigned/General so it overrides DEFAULT_DESCRIPTOR_SUBCATEGORY_MAP)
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

  // Find original standard descriptor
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

let cachedTaxonomyFingerprint: string | null = null;
let cachedEffectiveTaxonomy: FlavorCategory[] = [];
let cachedDescriptorsFingerprint: string | null = null;
let cachedAllDescriptors: FlavorDescriptor[] = [];
let cachedDescriptorLookup: Map<string, FlavorDescriptor> = new Map();

function buildEffectiveFlavorTaxonomyUncached(): FlavorCategory[] {
  const overrides = getStandardFlavorOverrides();
  const customCategories = getStoredCustomCategories();
  const customCatMap = new Map(customCategories.map((c) => [c.id.toLowerCase(), c]));
  const movedByTargetCategory = new Map<string, FlavorDescriptor[]>();

  // First pass: apply default category overrides/deletions, default subcategory mappings, and descriptor overrides
  const basePass: FlavorCategory[] = [];

  for (const cat of SPIRIT_FLAVOR_TAXONOMY) {
    const catOv = customCatMap.get(cat.id.toLowerCase());
    const isCatDeleted = Boolean(catOv?.deleted);

    const processedSubcategories = cat.subcategories.map((sub) => {
      const remainingDescriptors: FlavorDescriptor[] = [];
      for (const desc of sub.descriptors) {
        const defaultSubId = desc.subcategoryId ?? DEFAULT_DESCRIPTOR_SUBCATEGORY_MAP[desc.id];
        const ov = overrides[desc.id];
        if (!ov) {
          if (!isCatDeleted) {
            remainingDescriptors.push(
              defaultSubId ? { ...desc, subcategoryId: defaultSubId } : desc
            );
          }
          continue;
        }
        if (ov.deleted) {
          continue;
        }
        const resolvedSubcategoryId =
          ov.subcategoryId !== undefined ? (ov.subcategoryId || undefined) : defaultSubId;
        const targetCatId =
          ov.categoryId ||
          getDefaultCategoryForRadarDimension(ov.radarDimension)?.id ||
          cat.id;
        const updatedDesc: FlavorDescriptor = {
          ...desc,
          name: ov.name,
          radarDimension: ov.radarDimension,
          categoryId: targetCatId,
          emoji: ov.emoji ?? desc.emoji,
          color: ov.color ?? desc.color ?? RADAR_DIMENSION_COLORS[ov.radarDimension],
          description: ov.description ?? desc.description,
          subcategoryId: resolvedSubcategoryId,
          aliases: Array.from(
            new Set([
              ...(desc.aliases || []),
              desc.name.EN,
              desc.name.DE,
              ov.name.EN,
              ov.name.DE,
              ...(ov.emoji ? [`${ov.emoji} ${ov.name.EN}`, `${ov.emoji} ${ov.name.DE}`] : []),
            ])
          ),
        };
        if (targetCatId.toLowerCase() === cat.id.toLowerCase()) {
          if (!isCatDeleted) {
            remainingDescriptors.push(updatedDesc);
          }
        } else {
          const list = movedByTargetCategory.get(targetCatId.toLowerCase()) || [];
          list.push(updatedDesc);
          movedByTargetCategory.set(targetCatId.toLowerCase(), list);
        }
      }
      return {
        ...sub,
        descriptors: remainingDescriptors,
      };
    });

    if (!isCatDeleted) {
      basePass.push({
        ...cat,
        name: catOv ? { EN: catOv.name, DE: catOv.name } : cat.name,
        emoji: catOv !== undefined ? catOv.emoji : cat.emoji,
        color: catOv?.color || cat.color || RADAR_DIMENSION_COLORS[cat.radarDimension],
        subcategories: processedSubcategories,
      });
    }
  }

  // Append user-created custom categories (not overrides of default categories)
  const defaultIds = new Set(SPIRIT_FLAVOR_TAXONOMY.map((c) => c.id.toLowerCase()));
  for (const customCat of customCategories) {
    if (customCat.deleted || defaultIds.has(customCat.id.toLowerCase())) {
      continue;
    }
    if (basePass.length >= MAX_FLAVOR_CATEGORIES) {
      break;
    }
    const catDim: keyof FlavorProfile = customCat.radarDimension ?? 'woody';
    basePass.push({
      id: customCat.id,
      name: { EN: customCat.name, DE: customCat.name },
      emoji: customCat.emoji,
      radarDimension: catDim,
      color: customCat.color || RADAR_DIMENSION_COLORS[catDim] || DEFAULT_CATEGORY_COLOR,
      subcategories: [
        {
          id: `${customCat.id}_general`,
          name: { EN: customCat.name, DE: customCat.name },
          descriptors: [],
        },
      ],
    });
  }

  const cappedPass = basePass.slice(0, MAX_FLAVOR_CATEGORIES);

  if (movedByTargetCategory.size === 0) {
    return cappedPass;
  }

  return cappedPass.map((cat) => {
    const moved = movedByTargetCategory.get(cat.id.toLowerCase());
    if (!moved || moved.length === 0 || cat.subcategories.length === 0) {
      return cat;
    }
    const [firstSub, ...restSubs] = cat.subcategories;
    return {
      ...cat,
      subcategories: [
        {
          ...firstSub,
          descriptors: [...firstSub.descriptors, ...moved],
        },
        ...restSubs,
      ],
    };
  });
}

export function getEffectiveFlavorTaxonomy(): FlavorCategory[] {
  const fp = aromaCatalogStore.getStorageFingerprint();
  if (fp === cachedTaxonomyFingerprint) {
    return cachedEffectiveTaxonomy;
  }
  const built = buildEffectiveFlavorTaxonomyUncached();
  cachedTaxonomyFingerprint = fp;
  cachedEffectiveTaxonomy = built;
  return built;
}

// ─── SSOT Derived Helpers ───────────────────────────────────────────────────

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

function getDefaultCategoryForRadarDimension(
  dimension: keyof FlavorProfile
): FlavorCategory | undefined {
  if (dimension === 'chocolate') {
    return SPIRIT_FLAVOR_TAXONOMY.find((c) => c.id === 'suesse');
  }
  if (dimension === 'nutty') {
    return SPIRIT_FLAVOR_TAXONOMY.find((c) => c.id === 'holzig');
  }
  return SPIRIT_FLAVOR_TAXONOMY.find((cat) => cat.radarDimension === dimension);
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
  if (!name) return undefined;
  const q = name.toLowerCase();
  const effective = getEffectiveFlavorTaxonomy();
  const findCat = (id: string) =>
    effective.find((c) => c.id === id) ?? SPIRIT_FLAVOR_TAXONOMY.find((c) => c.id === id);

  // 1. Peat & Smoke
  if (/(torf|rauch|smoke|peat|asche|kamin|teer|phenol|jod|barbecue|charcoal|glow)/i.test(q)) {
    return findCat('torf');
  }
  // 2. Fruit & Citrus
  if (/(apfel|birne|frucht|beere|zitrone|limette|grapefruit|bergamotte|mandarine|yuzu|kumquat|pomelo|orange|banane|ananas|mango|litschi|lychee|papaya|kiwi|melone|guave|guava|kirsche|pfirsich|maracuja|passionsfrucht|aprikose|holunder|cranberry|stachelbeere|grape|berry|apple|citrus|fruit|plum|pear|lemon|lime|cherry|tropical|tangerine)/i.test(q)) {
    return findCat('fruchtig');
  }
  // 3. Sweets & Cereal
  if (/(honig|vanille|karamell|zucker|toffee|malz|schokolade|kakao|getreide|butter|fudge|biskuit|keks|sweet|honey|vanilla|caramel|malt|cocoa|chocolate)/i.test(q)) {
    return findCat('suesse');
  }
  // 4. Oak & Wood
  if (/(eiche|fass|holz|oak|wood|zeder|sawdust|tannin|toast|cask)/i.test(q)) {
    return findCat('holzig');
  }
  // 5. Spices & Pepper
  if (/(pfeffer|zimt|nelke|ingwer|muskat|kardamom|würz|spice|pepper|cinnamon|clove|ginger|nutmeg|würzig|anise)/i.test(q)) {
    return findCat('wuerzig');
  }
  // 6. Dried Fruit & Wine
  if (/(sherry|port|wein|rosine|dörrobst|feige|sultana|dattel|raisin|wine|fig|date|prune)/i.test(q)) {
    return findCat('weinartig');
  }
  // 7. Herbal & Green
  if (/(blume|heide|gras|kraut|tee|minze|lavendel|floral|herb|grass|heather|mint|eukalyptus|leaf|foliage)/i.test(q)) {
    return findCat('pflanzlich');
  }
  // 8. Maritime & Mineral
  if (/(salz|meer|sole|maritim|alge|brine|salt|sea|maritime|seaweed|mineral|küste)/i.test(q)) {
    return findCat('maritim');
  }
  // 9. Leather & Feinty
  if (/(leder|tabak|zigarre|wachs|leather|tobacco|wax|fleisch|meaty|umami)/i.test(q)) {
    return findCat('feinty');
  }

  return undefined;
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

  // 1. Explicit categoryId assignment or direct standard subcategory match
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

    // 2. Custom flavor or descriptor with radarDimension
    if (desc.radarDimension) {
      const dimensionCategory = getCategoryForRadarDimension(desc.radarDimension);
      if (dimensionCategory) return dimensionCategory;
    }
  }

  // 3. Heuristic keyword fallback for arbitrary or unmapped tags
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

function generateAromaSearchCandidates(rawTag: string): string[] {
  const base = rawTag.trim().toLowerCase();
  if (!base) return [];

  const candidates = new Set<string>([base]);

  // 1. Strip common sensory adjective modifiers (DE & EN)
  const strippedAdj = base
    .replace(
      /^(dunkle[rsnm]?|helle[rsnm]?|süße[rsnm]?|suesse[rsnm]?|frische[rsnm]?|reife[rsnm]?|warme[rsnm]?|kräftige[rsnm]?|leichte[rsnm]?|sanfte[rsnm]?|intensive[rsnm]?|feine[rsnm]?|rote[rsnm]?|grüne[rsnm]?|gelbe[rsnm]?|wild[erns]*|dark|light|sweet|fresh|ripe|warm|rich|heavy|soft|red|green|golden)\s+/gi,
      ''
    )
    .trim();
  if (strippedAdj && strippedAdj !== base) {
    candidates.add(strippedAdj);
  }

  // 2. Specific common German/English plural-to-singular mappings
  const pluralMap: Record<string, string> = {
    rosinen: 'rosine',
    'grüne äpfel': 'grüner apfel',
    'rote äpfel': 'roter apfel',
    äpfel: 'apfel',
    birnen: 'birne',
    kirschen: 'kirsche',
    beeren: 'beere',
    erdbeeren: 'erdbeere',
    himbeeren: 'himbeere',
    brombeeren: 'brombeere',
    pflaumen: 'pflaume',
    feigen: 'feige',
    datteln: 'dattel',
    aprikosen: 'aprikose',
    pfirsiche: 'pfirsich',
    zitronen: 'zitrone',
    limetten: 'limette',
    orangen: 'orange',
    bananen: 'banane',
    mandeln: 'mandel',
    walnüsse: 'walnuss',
    haselnüsse: 'haselnuss',
    nüsse: 'nuss',
    nelken: 'nelke',
    kräuter: 'kräuter',
    gewürze: 'gewürz',
    raisins: 'raisin',
    apples: 'apple',
    pears: 'pear',
    cherries: 'cherry',
    berries: 'berry',
    strawberries: 'strawberry',
    raspberries: 'raspberry',
    blackberries: 'blackberry',
    plums: 'plum',
    figs: 'fig',
    dates: 'date',
    apricots: 'apricot',
    peaches: 'peach',
    lemons: 'lemon',
    limes: 'lime',
    oranges: 'orange',
    bananas: 'banana',
    almonds: 'almond',
    walnuts: 'walnut',
    hazelnuts: 'hazelnut',
    cloves: 'clove',
  };

  for (const cand of Array.from(candidates)) {
    if (pluralMap[cand]) {
      candidates.add(pluralMap[cand]);
    }
    // Generic suffix singularization for longer words
    if (cand.length > 5) {
      if (cand.endsWith('ies')) {
        candidates.add(`${cand.slice(0, -3)}y`);
      }
      if (cand.endsWith('en')) {
        candidates.add(cand.slice(0, -2));
        candidates.add(cand.slice(0, -1)); // e.g. rosinen -> rosine
      } else if (cand.endsWith('n') || cand.endsWith('s') || cand.endsWith('e')) {
        candidates.add(cand.slice(0, -1));
      }
    }
  }

  return Array.from(candidates);
}

export function inferSubcategoryFromTagName(
  tagName: string,
  categoryId: string,
  language: 'DE' | 'EN' = 'DE'
): CustomFlavorSubcategory | undefined {
  if (!tagName || !categoryId) return undefined;
  const q = tagName.toLowerCase();
  const catSubcategories = getStoredCustomSubcategories(language).filter(
    (s) => s.categoryId === categoryId
  );
  if (catSubcategories.length === 0) return undefined;

  if (categoryId === 'fruchtig') {
    if (/(zitrone|limette|orange|grapefruit|bergamotte|mandarine|yuzu|blutorange|kumquat|pomelo|zitrus|lemon|lime|citrus|tangerine)/i.test(q)) {
      return catSubcategories.find((s) => s.id === 'sub_zitrus' || /zitrus|citrus/i.test(s.name));
    }
    if (/(ananas|banane|mango|kokos|maracuja|papaya|litschi|lychee|passionsfrucht|guava|guave|kiwi|melone|tropisch|pineapple|coconut|passionfruit|tropical)/i.test(q)) {
      return catSubcategories.find((s) => s.id === 'sub_tropisch' || /tropisch|tropical/i.test(s.name));
    }
    if (/(beere|erdbeere|himbeere|brombeere|johannisbeere|heidelbeere|blaubeere|cranberry|holunder|stachelbeere|kirsche|berry|berries|strawberry|raspberry|blackberry|blueberry|currant|cherry)/i.test(q)) {
      return catSubcategories.find((s) => s.id === 'sub_beeren' || /beeren|berries/i.test(s.name));
    }
  }

  if (categoryId === 'suesse') {
    if (/(schoko|kakao|praline|nougat|trüffel|chocolate|cocoa)/i.test(q)) {
      return catSubcategories.find((s) => s.id === 'sub_schokolade' || /schoko|chocolate|kakao/i.test(s.name));
    }
    if (/(keks|biskuit|kuchen|brot|waffel|marzipan|brioche|croissant|gebäck|teig|biscuit|pastry|bread|bakery)/i.test(q)) {
      return catSubcategories.find((s) => s.id === 'sub_gebaeck' || /gebäck|pastry|bakery/i.test(s.name));
    }
    if (/(malz|getreide|gerste|weizen|hafer|mais|malt|cereal|grain|oat)/i.test(q)) {
      return catSubcategories.find((s) => s.id === 'sub_getreide' || /getreide|grain|malz|malt/i.test(s.name));
    }
    if (/(karamell|toffee|fudge|butterscotch|caramel)/i.test(q)) {
      return catSubcategories.find((s) => s.id === 'sub_karamell' || /karamell|caramel/i.test(s.name));
    }
  }

  if (categoryId === 'holzig') {
    if (/(nuss|nüsse|mandel|walnuss|haselnuss|pekannuss|pistazie|kastanie|marone|cashew|macadamia|erdnuss|nut|almond|walnut|hazelnut|pecan|pistachio|chestnut)/i.test(q)) {
      return catSubcategories.find((s) => s.id === 'sub_nuesse' || /nüsse|nuesse|nuts/i.test(s.name));
    }
    if (/(kaffee|espresso|mokka|röst|roest|coffee|mocha|roast)/i.test(q)) {
      return catSubcategories.find((s) => s.id === 'sub_roest' || /röst|roast/i.test(s.name));
    }
  }

  return undefined;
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

  // 1. Check direct & normalized candidate matches against all catalog descriptors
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

  // 2. Truly new aroma -> infer category & optional subcategory folder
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

