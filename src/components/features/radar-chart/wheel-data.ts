import type { CustomFlavorDescriptor } from '@/types/spirit.types';
import {
  SPIRIT_FLAVOR_TAXONOMY,
  getEffectiveFlavorTaxonomy,
  getStoredCustomFlavors,
  findFlavorDescriptor,
  getCategoryByDescriptorId,
  isCustomFlavorInCategory,
  RADAR_DIMENSION_COLORS,
  DEFAULT_CATEGORY_COLOR,
  type FlavorCategory,
  type FlavorSubcategory,
  type FlavorDescriptor,
} from '@/lib/taxonomy/flavor-taxonomy-service';
import { doesTagMatchDescriptor, doesTagMatchCustomFlavor } from '@/lib/flavor-matching';
import type { SensoryFilterMode } from '@/hooks/useAromaPinState';

// ─── Sunburst Geometry Constants & Polar Helpers ──────────────────────────────

export const WHEEL_GEOMETRY = {
  cx: 220,
  cy: 220,
  rCenter: 42,
  rInnerStart: 47,
  rInnerEnd: 95,
  rMidStart: 99,
  rMidEnd: 145,
  rOuterBase: 149,
  rOuterMax: 212,
  rMidGuide: 180.5, // 5/10 intensity guide ring
} as const;

export function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180.0;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startAngle: number,
  endAngle: number,
  padAngle: number = 0
): string {
  const span = endAngle - startAngle;
  const safePad = span > 0 ? Math.min(padAngle, span * 0.45) : 0;
  const s = startAngle + safePad / 2;
  const e = endAngle - safePad / 2;

  const safeEnd = e - s >= 360 ? s + 359.99 : e;
  if (safeEnd <= s) return '';

  const p1 = polarToCartesian(cx, cy, rOuter, s);
  const p2 = polarToCartesian(cx, cy, rOuter, safeEnd);
  const p3 = polarToCartesian(cx, cy, rInner, safeEnd);
  const p4 = polarToCartesian(cx, cy, rInner, s);
  const largeArcFlag = safeEnd - s <= 180 ? '0' : '1';

  return [
    `M ${p1.x} ${p1.y}`,
    `A ${rOuter} ${rOuter} 0 ${largeArcFlag} 1 ${p2.x} ${p2.y}`,
    `L ${p3.x} ${p3.y}`,
    `A ${rInner} ${rInner} 0 ${largeArcFlag} 0 ${p4.x} ${p4.y}`,
    'Z',
  ].join(' ');
}

// ─── Distinct Distillery Palette for All 9 Categories ─────────────────────────

export const CATEGORY_WHEEL_COLORS: Record<
  string,
  { base: string; light: string; dark: string; stroke: string; glow: string }
> = {
  // 1. Torf & Peat (Smoldering Peat Ember & Islay Smoke)
  torf:                { base: '#DC2626', light: '#F87171', dark: '#991B1B', stroke: '#7F1D1D', glow: 'rgba(220, 38, 38, 0.4)' },
  peat:                { base: '#DC2626', light: '#F87171', dark: '#991B1B', stroke: '#7F1D1D', glow: 'rgba(220, 38, 38, 0.4)' },
  peaty:               { base: '#DC2626', light: '#F87171', dark: '#991B1B', stroke: '#7F1D1D', glow: 'rgba(220, 38, 38, 0.4)' },

  // 2. Feinty & Leather (Old Book Leather, Saddle & Beeswax)
  feinty:              { base: '#B45309', light: '#F59E0B', dark: '#78350F', stroke: '#713F12', glow: 'rgba(180, 83, 9, 0.4)' },

  // 3. Maritime & Sea (Atlantic Ocean Coastal Salinity)
  maritim:             { base: '#0284C7', light: '#38BDF8', dark: '#0369A1', stroke: '#075985', glow: 'rgba(2, 132, 199, 0.4)' },
  mineralisch_maritim: { base: '#0284C7', light: '#38BDF8', dark: '#0369A1', stroke: '#075985', glow: 'rgba(2, 132, 199, 0.4)' },
  sulphury:            { base: '#0284C7', light: '#38BDF8', dark: '#0369A1', stroke: '#075985', glow: 'rgba(2, 132, 199, 0.4)' },

  // 4. Herbal & Green (Wild Meadow Herbs, Mint & Fresh Grass)
  pflanzlich:          { base: '#16A34A', light: '#4ADE80', dark: '#15803D', stroke: '#14532D', glow: 'rgba(22, 163, 74, 0.4)' },
  floral_herbal:       { base: '#16A34A', light: '#4ADE80', dark: '#15803D', stroke: '#14532D', glow: 'rgba(22, 163, 74, 0.4)' },
  floral:              { base: '#16A34A', light: '#4ADE80', dark: '#15803D', stroke: '#14532D', glow: 'rgba(22, 163, 74, 0.4)' },

  // 5. Spices (Warm Saffron, Cinnamon & Black Pepper)
  wuerzig:             { base: '#EA580C', light: '#FB923C', dark: '#C2410C', stroke: '#9A3412', glow: 'rgba(234, 88, 12, 0.4)' },
  spicy:               { base: '#EA580C', light: '#FB923C', dark: '#C2410C', stroke: '#9A3412', glow: 'rgba(234, 88, 12, 0.4)' },

  // 6. Woody & Oak (Toasted American White Oak & Cask Char)
  holzig:              { base: '#854D0E', light: '#D97706', dark: '#5C330A', stroke: '#451A03', glow: 'rgba(133, 77, 14, 0.4)' },
  holz_nuss:           { base: '#854D0E', light: '#D97706', dark: '#5C330A', stroke: '#451A03', glow: 'rgba(133, 77, 14, 0.4)' },
  woody:               { base: '#854D0E', light: '#D97706', dark: '#5C330A', stroke: '#451A03', glow: 'rgba(133, 77, 14, 0.4)' },

  // 7. Fruity & Citrus (Ripe Orchard Fruit, Citrus Peel & Berries)
  fruchtig:            { base: '#E11D48', light: '#FB7185', dark: '#9F1239', stroke: '#881337', glow: 'rgba(225, 29, 72, 0.4)' },
  frisch_fruchtig:     { base: '#E11D48', light: '#FB7185', dark: '#9F1239', stroke: '#881337', glow: 'rgba(225, 29, 72, 0.4)' },
  fruity:              { base: '#E11D48', light: '#FB7185', dark: '#9F1239', stroke: '#881337', glow: 'rgba(225, 29, 72, 0.4)' },

  // 8. Wine & Sherry (Oloroso Sherry, Port & Dried Raisins)
  weinartig:           { base: '#881337', light: '#C026D3', dark: '#4C0519', stroke: '#350411', glow: 'rgba(136, 19, 55, 0.4)' },
  getrocknet_wein:     { base: '#881337', light: '#C026D3', dark: '#4C0519', stroke: '#350411', glow: 'rgba(136, 19, 55, 0.4)' },
  winey:               { base: '#881337', light: '#C026D3', dark: '#4C0519', stroke: '#350411', glow: 'rgba(136, 19, 55, 0.4)' },

  // 9. Sweetness & Bakery (Golden Malt, Scottish Shortbread & Honey)
  suesse:              { base: '#D97706', light: '#FBBF24', dark: '#92400E', stroke: '#78350F', glow: 'rgba(217, 119, 6, 0.4)' },
  suess_getreide:      { base: '#D97706', light: '#FBBF24', dark: '#92400E', stroke: '#78350F', glow: 'rgba(217, 119, 6, 0.4)' },
  sweetness:           { base: '#D97706', light: '#FBBF24', dark: '#92400E', stroke: '#78350F', glow: 'rgba(217, 119, 6, 0.4)' },
  cereal:              { base: '#D97706', light: '#FBBF24', dark: '#92400E', stroke: '#78350F', glow: 'rgba(217, 119, 6, 0.4)' },
};

export function getCategoryWheelColorConfig(cat: FlavorCategory): {
  base: string;
  light: string;
  dark: string;
  stroke: string;
  glow: string;
} {
  const defaultColorForCat = SPIRIT_FLAVOR_TAXONOMY.find((c) => c.id === cat.id)
    ? RADAR_DIMENSION_COLORS[cat.radarDimension]
    : undefined;
  const preset = CATEGORY_WHEEL_COLORS[cat.id] || CATEGORY_WHEEL_COLORS[cat.radarDimension];
  if (cat.color && (!defaultColorForCat || cat.color.toLowerCase() !== defaultColorForCat.toLowerCase())) {
    return {
      base: cat.color,
      light: cat.color,
      dark: cat.color,
      stroke: cat.color,
      glow: `${cat.color}66`,
    };
  }
  return (
    preset || {
      base: cat.color || '#D97706',
      light: cat.color || '#FBBF24',
      dark: cat.color || '#92400E',
      stroke: cat.color || '#78350F',
      glow: 'rgba(217, 119, 6, 0.4)',
    }
  );
}

// ─── Active Category Aggregation (Unified Matching via flavor-matching) ───────

export interface ActiveCategoryData {
  category: FlavorCategory;
  activeDescriptors: {
    descriptor: FlavorDescriptor;
    subcategory: FlavorSubcategory;
    intensity: number;
  }[];
  subcategories: {
    subcategory: FlavorSubcategory;
    activeDescriptors: {
      descriptor: FlavorDescriptor;
      subcategory: FlavorSubcategory;
      intensity: number;
    }[];
  }[];
}

export function computeActiveCategoriesData(
  activeTags: string[],
  tagIntensities: Record<string, number>,
  customFlavors?: CustomFlavorDescriptor[],
  effectiveTaxonomyOverride?: FlavorCategory[]
): ActiveCategoryData[] {
  const customList = customFlavors ?? getStoredCustomFlavors();
  const normalizedActiveTags = Array.from(new Set(activeTags.map((t) => t.trim()).filter(Boolean)));
  const effectiveTaxonomy = effectiveTaxonomyOverride ?? getEffectiveFlavorTaxonomy();

  return effectiveTaxonomy
    .map((cat) => {
      const activeDescriptorsInCat: {
        descriptor: FlavorDescriptor;
        subcategory: FlavorSubcategory;
        intensity: number;
      }[] = [];

      const activeSubcats: {
        subcategory: FlavorSubcategory;
        activeDescriptors: {
          descriptor: FlavorDescriptor;
          subcategory: FlavorSubcategory;
          intensity: number;
        }[];
      }[] = [];

      const matchedActiveTags = new Set<string>();

      cat.subcategories.forEach((sub) => {
        const activeInSub: {
          descriptor: FlavorDescriptor;
          subcategory: FlavorSubcategory;
          intensity: number;
        }[] = [];

        sub.descriptors.forEach((desc) => {
          const matchingTags = normalizedActiveTags.filter((t) =>
            doesTagMatchDescriptor(t, desc)
          );
          if (matchingTags.length === 0) return;

          matchingTags.forEach((t) => matchedActiveTags.add(t.toLowerCase()));

          let intensity = 5;
          let foundExplicitIntensity = false;
          for (const mt of matchingTags) {
            if (tagIntensities[mt] !== undefined) {
              intensity = foundExplicitIntensity
                ? Math.max(intensity, tagIntensities[mt])
                : tagIntensities[mt];
              foundExplicitIntensity = true;
            }
          }
          if (!foundExplicitIntensity) {
            intensity =
              tagIntensities[desc.name.EN] ??
              tagIntensities[desc.name.DE] ??
              tagIntensities[desc.id] ??
              5;
          }

          const existingInCat = activeDescriptorsInCat.find((item) => item.descriptor.id === desc.id);
          if (existingInCat) {
            existingInCat.intensity = Math.max(existingInCat.intensity, intensity);
          } else {
            const item = { descriptor: desc, subcategory: sub, intensity };
            activeDescriptorsInCat.push(item);
            activeInSub.push(item);
          }
        });

        if (activeInSub.length > 0) {
          activeSubcats.push({
            subcategory: sub,
            activeDescriptors: activeInSub,
          });
        }
      });

      // Check for active custom flavors or unmapped tags that belong to this category
      const remainingInCat = normalizedActiveTags.filter((tag) => {
        if (matchedActiveTags.has(tag.toLowerCase())) return false;
        const matchedCustom = customList.find((cf) => doesTagMatchCustomFlavor(tag, cf));
        if (matchedCustom) {
          return isCustomFlavorInCategory(matchedCustom, cat);
        }
        const catForTag = getCategoryByDescriptorId(tag, customList);
        return catForTag?.id === cat.id;
      });

      if (remainingInCat.length > 0) {
        const customSubcat: FlavorSubcategory = {
          id: `${cat.id}_custom`,
          name: { EN: cat.name.EN, DE: cat.name.DE },
          descriptors: [],
        };
        const activeInCustomSub: {
          descriptor: FlavorDescriptor;
          subcategory: FlavorSubcategory;
          intensity: number;
        }[] = [];

        remainingInCat.forEach((tag) => {
          matchedActiveTags.add(tag.toLowerCase());
          const matchedCustom = customList.find((cf) => doesTagMatchCustomFlavor(tag, cf));
          const found: FlavorDescriptor | undefined = matchedCustom
            ? {
                id: matchedCustom.id,
                name: { EN: matchedCustom.name, DE: matchedCustom.name },
                radarDimension: matchedCustom.radarDimension,
                categoryId: matchedCustom.categoryId ?? cat.id,
                subcategoryId: matchedCustom.subcategoryId,
                emoji: matchedCustom.emoji,
                color:
                  matchedCustom.color ??
                  cat.color ??
                  RADAR_DIMENSION_COLORS[matchedCustom.radarDimension] ??
                  DEFAULT_CATEGORY_COLOR,
                description: matchedCustom.description,
                aliases: [
                  matchedCustom.name,
                  matchedCustom.id,
                  ...(matchedCustom.emoji ? [`${matchedCustom.emoji} ${matchedCustom.name}`] : []),
                ],
              }
            : findFlavorDescriptor(tag, customList);

          const desc: FlavorDescriptor = found ?? {
            id: tag.toLowerCase().replace(/\s+/g, '_'),
            name: { EN: tag, DE: tag },
            radarDimension: cat.radarDimension,
            color: RADAR_DIMENSION_COLORS[cat.radarDimension] ?? DEFAULT_CATEGORY_COLOR,
            aliases: [tag],
          };

          const intensity =
            tagIntensities[tag] ??
            tagIntensities[desc.id] ??
            tagIntensities[desc.name.EN] ??
            tagIntensities[desc.name.DE] ??
            5;

          const existingInCat = activeDescriptorsInCat.find((item) => item.descriptor.id === desc.id);
          if (existingInCat) {
            existingInCat.intensity = Math.max(existingInCat.intensity, intensity);
          } else {
            const item = { descriptor: desc, subcategory: customSubcat, intensity };
            activeDescriptorsInCat.push(item);
            activeInCustomSub.push(item);
            customSubcat.descriptors.push(desc);
          }
        });

        if (activeInCustomSub.length > 0) {
          activeSubcats.push({
            subcategory: customSubcat,
            activeDescriptors: activeInCustomSub,
          });
        }
      }

      return {
        category: cat,
        activeDescriptors: activeDescriptorsInCat,
        subcategories: activeSubcats,
      };
    })
    .filter((item) => item.activeDescriptors.length > 0);
}

// ─── Sensory Tag & Intensity Merging ──────────────────────────────────────────

export function mergeSensoryProfile(
  sensoryMode: SensoryFilterMode,
  noseFlavorTags: string[],
  tasteFlavorTags: string[],
  noseTagIntensities: Record<string, number>,
  tasteTagIntensities: Record<string, number>
): { activeTags: string[]; tagIntensities: Record<string, number> } {
  const activeTags =
    sensoryMode === 'nose'
      ? Array.from(new Set(noseFlavorTags))
      : sensoryMode === 'taste'
        ? Array.from(new Set(tasteFlavorTags))
        : Array.from(new Set([...noseFlavorTags, ...tasteFlavorTags]));

  const tagIntensities: Record<string, number> = {};
  if (sensoryMode === 'nose' || sensoryMode === 'both') {
    Object.assign(tagIntensities, noseTagIntensities);
  }
  if (sensoryMode === 'taste' || sensoryMode === 'both') {
    Object.entries(tasteTagIntensities).forEach(([k, v]) => {
      tagIntensities[k] = Math.max(tagIntensities[k] ?? 0, v);
    });
  }

  return { activeTags, tagIntensities };
}

// ─── Sunburst Geometry Slice & Summary Builders ───────────────────────────────

export function computeWheelTotalStats(activeCategoriesData: ActiveCategoryData[]) {
  const scores: number[] = [];
  activeCategoriesData.forEach((c) => {
    c.activeDescriptors.forEach((d) => scores.push(d.intensity));
  });
  const count = scores.length;
  const avg = count > 0 ? (scores.reduce((a, b) => a + b, 0) / count).toFixed(1) : '0';
  return { count, avg };
}

export function buildWheelSlices(activeCategoriesData: ActiveCategoryData[]) {
  const numActiveCats = activeCategoriesData.length;
  if (numActiveCats === 0) return [];

  const { cx, cy, rInnerStart, rInnerEnd, rMidStart, rMidEnd, rOuterBase, rOuterMax } =
    WHEEL_GEOMETRY;
  const categoryAngleSpan = 360 / numActiveCats;

  return activeCategoriesData.map((catData, catIdx) => {
    const { category: cat, activeDescriptors: activeDescriptorsInCat, subcategories: subcats } =
      catData;
    const catStartAngle = catIdx * categoryAngleSpan;
    const catEndAngle = catStartAngle + categoryAngleSpan;
    const catColorConfig = getCategoryWheelColorConfig(cat);
    const maxIntensityInCat = activeDescriptorsInCat.reduce((m, d) => Math.max(m, d.intensity), 0);

    // Subcategories subdivision with 1.2° padding
    const subAngleSpan = subcats.length > 0 ? categoryAngleSpan / subcats.length : categoryAngleSpan;
    const subSlices = subcats.map((subItem, subIdx) => {
      const subStart = catStartAngle + subIdx * subAngleSpan;
      const subEnd = subStart + subAngleSpan;
      return {
        subcategory: subItem.subcategory,
        activeDescriptors: subItem.activeDescriptors,
        startAngle: subStart,
        endAngle: subEnd,
        isActive: true,
        path: describeArc(cx, cy, rMidStart, rMidEnd, subStart, subEnd, 1.2),
      };
    });

    // Individual Descriptors (Petals) subdivision with 1.6° floating padding
    const itemAngleSpan =
      activeDescriptorsInCat.length > 0
        ? categoryAngleSpan / activeDescriptorsInCat.length
        : categoryAngleSpan;

    const outerPetals = activeDescriptorsInCat.map((item, itemIdx) => {
      const itemStart = catStartAngle + itemIdx * itemAngleSpan;
      const itemEnd = itemStart + itemAngleSpan;
      const intensityRatio = Math.max(0.18, item.intensity / 10);
      const currentOuterR = rOuterBase + intensityRatio * (rOuterMax - rOuterBase);
      const midAngle = (itemStart + itemEnd) / 2;

      return {
        descriptor: item.descriptor,
        subcategory: item.subcategory,
        intensity: item.intensity,
        startAngle: itemStart,
        endAngle: itemEnd,
        itemAngleSpan,
        path: describeArc(cx, cy, rOuterBase, currentOuterR, itemStart, itemEnd, 1.6),
        tipPoint: polarToCartesian(cx, cy, currentOuterR - 2, midAngle),
        labelPoint: polarToCartesian(
          cx,
          cy,
          Math.max(rOuterBase + 13, currentOuterR - 10),
          midAngle
        ),
      };
    });

    return {
      category: cat,
      startAngle: catStartAngle,
      endAngle: catEndAngle,
      colorConfig: catColorConfig,
      maxIntensity: maxIntensityInCat,
      activeCount: activeDescriptorsInCat.length,
      innerPath: describeArc(cx, cy, rInnerStart, rInnerEnd, catStartAngle, catEndAngle, 2.0),
      midSlices: subSlices,
      outerPetals,
    };
  });
}
