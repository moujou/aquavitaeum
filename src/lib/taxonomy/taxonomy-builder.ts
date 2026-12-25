import type {
  CustomFlavorCategory,
  FlavorProfile,
  StandardFlavorOverride,
} from '@/types/spirit.types';
import {
  DEFAULT_CATEGORY_COLOR,
  DEFAULT_DESCRIPTOR_SUBCATEGORY_MAP,
  MAX_FLAVOR_CATEGORIES,
  RADAR_DIMENSION_COLORS,
  SPIRIT_FLAVOR_TAXONOMY,
  type FlavorCategory,
  type FlavorDescriptor,
} from '@/data/spirit-flavor-taxonomy';

export function getDefaultCategoryForRadarDimension(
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

/**
 * Pure projection that merges the static SWRI taxonomy with user standard-descriptor overrides
 * and custom/overridden main categories (capped at `MAX_FLAVOR_CATEGORIES`).
 */
export function buildEffectiveFlavorTaxonomy(
  overrides: Record<string, StandardFlavorOverride>,
  customCategories: CustomFlavorCategory[]
): FlavorCategory[] {
  const customCatMap = new Map(customCategories.map((c) => [c.id.toLowerCase(), c]));
  const movedByTargetCategory = new Map<string, FlavorDescriptor[]>();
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
