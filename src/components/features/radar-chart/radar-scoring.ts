import type { FlavorProfile, CustomFlavorDescriptor } from '@/types/spirit.types';
import {
  SPIRIT_FLAVOR_TAXONOMY,
  RADAR_DIMENSION_COLORS,
  DEFAULT_CATEGORY_COLOR,
  getEffectiveFlavorTaxonomy,
  getDescriptorsByRadarDimension,
  getDescriptorsByCategory,
  getCategoryByDescriptorId,
  type FlavorCategory,
} from '@/lib/taxonomy/flavor-taxonomy-service';
import { doesTagMatchDescriptor, isTagSelected } from '@/lib/flavor-matching';

// ─── 9 Canonical Taxonomy Radar Dimensions (Natural Clockwise Sensory Sequence) ───

export const CANONICAL_RADAR_CATEGORIES = [
  { key: 'fruity' as keyof FlavorProfile,   taxonomyId: 'fruchtig',   labelEn: 'Fruity, Tropical & Citrus', labelDe: 'Früchte, Tropisch & Zitrus', shortEn: 'Fruit', shortDe: 'Früchte', emoji: '🍌', color: '#E11D48' },
  { key: 'winey' as keyof FlavorProfile,    taxonomyId: 'weinartig',  labelEn: 'Dried Fruit & Wine',        labelDe: 'Trockenobst & Wein',         shortEn: 'Dried Fruit & Wine', shortDe: 'Trockenobst & Wein', emoji: '🍇', color: '#881337' },
  { key: 'cereal' as keyof FlavorProfile,   taxonomyId: 'suesse',     labelEn: 'Sweet, Malt & Grain',       labelDe: 'Süß & Getreide',             shortEn: 'Sweetness', shortDe: 'Süße', emoji: '🍯', color: '#D97706' },
  { key: 'woody' as keyof FlavorProfile,    taxonomyId: 'holzig',     labelEn: 'Oak & Wood',                labelDe: 'Eichenholz & Fass',          shortEn: 'Wood & Oak', shortDe: 'Holz & Fass', emoji: '🪵', color: '#854D0E' },
  { key: 'spicy' as keyof FlavorProfile,    taxonomyId: 'wuerzig',    labelEn: 'Spices & Pepper',           labelDe: 'Würzig & Pfeffrig',          shortEn: 'Spices', shortDe: 'Gewürze', emoji: '🌶️', color: '#EA580C' },
  { key: 'floral' as keyof FlavorProfile,   taxonomyId: 'pflanzlich', labelEn: 'Herbal & Green',            labelDe: 'Kräuter, Laub & Grasig',     shortEn: 'Herbal', shortDe: 'Kräuter', emoji: '🌿', color: '#16A34A' },
  { key: 'sulphury' as keyof FlavorProfile, taxonomyId: 'maritim',    labelEn: 'Maritime & Mineral',        labelDe: 'Maritim & Mineralisch',      shortEn: 'Maritime', shortDe: 'Maritim', emoji: '🌊', color: '#0284C7' },
  { key: 'peaty' as keyof FlavorProfile,    taxonomyId: 'torf',       labelEn: 'Peat & Smoke',              labelDe: 'Torf & Rauch',               shortEn: 'Peat & Smoke', shortDe: 'Torf & Rauch', emoji: '🔥', color: '#DC2626' },
  { key: 'feinty' as keyof FlavorProfile,   taxonomyId: 'feinty',     labelEn: 'Leather, Meaty & Feinty',   labelDe: 'Leder, Fleischig & Wachs',   shortEn: 'Leather & Wax', shortDe: 'Leder & Wachs', emoji: '🐂', color: '#A16207' },
] as const;

interface RadarActiveNote {
  id: string;
  name: string;
  intensity: number;
  sensoryType: 'nose' | 'taste';
}

export interface RadarChartDataPoint {
  dimensionKey: keyof FlavorProfile;
  taxonomyId: string;
  dimension: string;
  shortDimension: string;
  emoji: string;
  color: string;
  Nose: number;
  Taste: number;
  activeNoseTags: string[];
  activeTasteTags: string[];
  activeNoseNotes: RadarActiveNote[];
  activeTasteNotes: RadarActiveNote[];
}

function formatShortRadarLabel(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length <= 18) return trimmed;
  return `${trimmed.slice(0, 16).trim()}…`;
}

export function getDynamicRadarCategories(effectiveTaxonomy?: FlavorCategory[]) {
  const effective = effectiveTaxonomy ?? getEffectiveFlavorTaxonomy();
  const canonicalOrder = new Map<string, number>(
    CANONICAL_RADAR_CATEGORIES.map((c, idx) => [c.taxonomyId, idx])
  );

  const ordered = [...effective].sort((a, b) => {
    const idxA = canonicalOrder.get(a.id) ?? 999;
    const idxB = canonicalOrder.get(b.id) ?? 999;
    return idxA - idxB;
  });

  return ordered.map((cat) => {
    const canonical = CANONICAL_RADAR_CATEGORIES.find((c) => c.taxonomyId === cat.id);
    const origDefault = SPIRIT_FLAVOR_TAXONOMY.find((c) => c.id === cat.id);
    const wasRenamed =
      !origDefault ||
      cat.name.DE !== origDefault.name.DE ||
      cat.name.EN !== origDefault.name.EN;

    return {
      key: cat.radarDimension,
      taxonomyId: cat.id,
      labelEn: cat.name.EN,
      labelDe: cat.name.DE,
      shortEn: !wasRenamed && canonical ? canonical.shortEn : formatShortRadarLabel(cat.name.EN),
      shortDe: !wasRenamed && canonical ? canonical.shortDe : formatShortRadarLabel(cat.name.DE),
      emoji: cat.emoji !== undefined ? cat.emoji : (canonical?.emoji || ''),
      color: cat.color || canonical?.color || RADAR_DIMENSION_COLORS[cat.radarDimension] || DEFAULT_CATEGORY_COLOR,
    };
  });
}

// Compute radar dimension score from active tag intensities using arithmetic average (Sum / Count)
export function computeRadarDimensionScore(
  dimKey: keyof FlavorProfile,
  activeTags: string[],
  tagIntensities: Record<string, number>,
  taxonomyId?: string,
  customFlavors?: CustomFlavorDescriptor[]
): number {
  const dimDescriptors = taxonomyId
    ? getDescriptorsByCategory(taxonomyId, customFlavors)
    : getDescriptorsByRadarDimension(dimKey, customFlavors);
  const activeForDim = dimDescriptors.filter((d) => isTagSelected(d, activeTags));

  // Find any active tags that map to this category/dimension via getCategoryByDescriptorId
  const matchedDescriptorTags = new Set<string>();
  activeForDim.forEach((d) => {
    activeTags.forEach((t) => {
      if (doesTagMatchDescriptor(t, d)) {
        matchedDescriptorTags.add(t.trim().toLowerCase());
      }
    });
  });

  const additionalUnmatchedForDim = activeTags.filter((t) => {
    if (matchedDescriptorTags.has(t.trim().toLowerCase())) return false;
    const cat = getCategoryByDescriptorId(t, customFlavors);
    if (cat) {
      if (taxonomyId && cat.id === taxonomyId) return true;
      if (
        !taxonomyId &&
        (cat.radarDimension === dimKey ||
          (dimKey === 'cereal' && cat.id === 'suesse') ||
          (dimKey === 'woody' && cat.id === 'holzig'))
      ) {
        return true;
      }
    }
    return false;
  });

  if (activeForDim.length === 0 && additionalUnmatchedForDim.length === 0) {
    return 0;
  }

  const scores: number[] = [];

  activeForDim.forEach((d) => {
    const matchedTag = activeTags.find((t) => doesTagMatchDescriptor(t, d));
    const val =
      (matchedTag ? tagIntensities[matchedTag] : undefined) ??
      tagIntensities[d.name.EN] ??
      tagIntensities[d.name.DE] ??
      tagIntensities[d.id] ??
      5;
    scores.push(val);
  });

  additionalUnmatchedForDim.forEach((t) => {
    scores.push(tagIntensities[t] ?? 5);
  });

  const sum = scores.reduce((a, b) => a + b, 0);
  const avg = sum / scores.length;
  return Number(avg.toFixed(1));
}

export function buildRadarChartData(
  dynamicRadarCategories: ReturnType<typeof getDynamicRadarCategories>,
  noseFlavorTags: string[],
  tasteFlavorTags: string[],
  noseTagIntensities: Record<string, number>,
  tasteTagIntensities: Record<string, number>,
  language: 'DE' | 'EN'
): RadarChartDataPoint[] {
  return dynamicRadarCategories.map(
    ({ key, taxonomyId, labelEn, labelDe, shortEn, shortDe, emoji, color }) => {
      const noseScore = computeRadarDimensionScore(
        key,
        noseFlavorTags,
        noseTagIntensities,
        taxonomyId
      );
      const tasteScore = computeRadarDimensionScore(
        key,
        tasteFlavorTags,
        tasteTagIntensities,
        taxonomyId
      );

      const dimDescriptors = getDescriptorsByCategory(taxonomyId);

      const activeNoseNotes = dimDescriptors
        .filter((d) => isTagSelected(d, noseFlavorTags))
        .map((d) => {
          const name = d.name[language] ?? d.name.EN;
          const matchedTag = noseFlavorTags.find((t) => doesTagMatchDescriptor(t, d));
          const intensity =
            (matchedTag ? noseTagIntensities[matchedTag] : undefined) ??
            noseTagIntensities[d.name.EN] ??
            noseTagIntensities[d.name.DE] ??
            noseTagIntensities[d.id] ??
            5;
          return { id: d.id, name, intensity, sensoryType: 'nose' as const };
        });

      const activeTasteNotes = dimDescriptors
        .filter((d) => isTagSelected(d, tasteFlavorTags))
        .map((d) => {
          const name = d.name[language] ?? d.name.EN;
          const matchedTag = tasteFlavorTags.find((t) => doesTagMatchDescriptor(t, d));
          const intensity =
            (matchedTag ? tasteTagIntensities[matchedTag] : undefined) ??
            tasteTagIntensities[d.name.EN] ??
            tasteTagIntensities[d.name.DE] ??
            tasteTagIntensities[d.id] ??
            5;
          return { id: d.id, name, intensity, sensoryType: 'taste' as const };
        });

      return {
        dimensionKey: key,
        taxonomyId,
        dimension: language === 'DE' ? labelDe : labelEn,
        shortDimension: language === 'DE' ? shortDe : shortEn,
        emoji,
        color,
        Nose: noseScore,
        Taste: tasteScore,
        activeNoseTags: activeNoseNotes.map((d) => d.name),
        activeTasteTags: activeTasteNotes.map((d) => d.name),
        activeNoseNotes,
        activeTasteNotes,
      };
    }
  );
}

// Calculate straight linear polygon path with precision-rounded vertex corners (Fillet Radius) for 100% data fidelity & center 0-anchors
export function getPrecisionRoundedPolygonPath(
  points: { x: number; y: number }[],
  radius = 5
): string {
  const n = points.length;
  if (n < 3) {
    if (n === 2) return `M ${points[0].x},${points[0].y} L ${points[1].x},${points[1].y}`;
    return '';
  }

  let path = '';

  for (let i = 0; i < n; i++) {
    const prev = points[(i - 1 + n) % n];
    const curr = points[i];
    const next = points[(i + 1) % n];

    const dPrev = Math.hypot(curr.x - prev.x, curr.y - prev.y);
    const dNext = Math.hypot(next.x - curr.x, next.y - curr.y);

    // If consecutive points are both at center (d < 0.5), connect directly without fillet
    if (dPrev < 0.5 || dNext < 0.5) {
      if (i === 0) path += `M ${curr.x.toFixed(2)},${curr.y.toFixed(2)}`;
      else path += ` L ${curr.x.toFixed(2)},${curr.y.toFixed(2)}`;
      continue;
    }

    // Constrain corner radius so it never exceeds 1/3 of the shortest adjacent edge
    const r = Math.min(radius, dPrev / 3, dNext / 3);

    // Incoming tangent point along the straight edge
    const inX = curr.x - ((curr.x - prev.x) / dPrev) * r;
    const inY = curr.y - ((curr.y - prev.y) / dPrev) * r;

    // Outgoing tangent point along the straight edge
    const outX = curr.x + ((next.x - curr.x) / dNext) * r;
    const outY = curr.y + ((next.y - curr.y) / dNext) * r;

    if (i === 0) {
      path += `M ${inX.toFixed(2)},${inY.toFixed(2)}`;
    } else {
      path += ` L ${inX.toFixed(2)},${inY.toFixed(2)}`;
    }

    path += ` Q ${curr.x.toFixed(2)},${curr.y.toFixed(2)} ${outX.toFixed(2)},${outY.toFixed(2)}`;
  }

  return path + ' Z';
}
