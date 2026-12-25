import {
  FlavorProfile,
  SPIRIT_COLOURS,
  SPIRIT_FINISH_DURATIONS,
  SpiritBarRole,
  SpiritCharacteristic,
  SpiritColour,
  SpiritFinishCharacter,
  SpiritFinishDuration,
  SpiritGlance,
  SpiritType,
} from '@/types/spirit.types';
import { RADAR_DIMENSIONS } from '@/data/radar-dimensions';
import {
  findFlavorDescriptor,
  inferCategoryFromTagName,
  resolveSmartCatalogAroma,
} from '@/lib/taxonomy/flavor-taxonomy-service';
import type { SpiritAnalysisResult } from '@/services/ai/ai-types';

const VALID_DIMENSION_SET = new Set<keyof FlavorProfile>(RADAR_DIMENSIONS);

export function parseJsonFromAiResponse(rawText: string): Record<string, unknown> {
  let clean = rawText.trim();
  if (clean.startsWith('```')) {
    clean = clean.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '').trim();
  }
  return JSON.parse(clean) as Record<string, unknown>;
}

function parseAbv(raw: unknown): number {
  if (typeof raw === 'number' && !Number.isNaN(raw) && raw > 0 && raw <= 100) {
    return Math.round(raw * 10) / 10;
  }
  if (typeof raw === 'string') {
    const parsed = parseFloat(raw.replace(/[^0-9.]/g, ''));
    if (!Number.isNaN(parsed) && parsed > 0 && parsed <= 100) {
      return Math.round(parsed * 10) / 10;
    }
  }
  return 40.0;
}

function parseVolumeMl(raw: unknown): number {
  if (typeof raw === 'number' && !Number.isNaN(raw) && raw > 0 && raw <= 5000) {
    return Math.round(raw);
  }
  if (typeof raw === 'string') {
    const str = raw.toLowerCase().trim();
    const numeric = parseFloat(str.replace(/[^0-9.]/g, ''));
    if (!Number.isNaN(numeric) && numeric > 0) {
      if (str.includes('cl')) return Math.round(numeric * 10);
      if (str.includes('l') && !str.includes('ml')) return Math.round(numeric * 1000);
      return Math.round(numeric);
    }
  }
  return 700;
}

function parseNonEmptyStrings(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw.filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
}

function resolveCanonicalTagName(rawTag: string): string {
  const trimmed = rawTag.trim();
  if (findFlavorDescriptor(trimmed)) return trimmed;

  const res = resolveSmartCatalogAroma(trimmed);
  if (!res.isNew && res.matchedDescriptor) {
    const d = res.matchedDescriptor;
    const lower = trimmed.toLowerCase();
    const isEnglishInput =
      lower === d.name.EN.toLowerCase() ||
      lower.includes(d.name.EN.toLowerCase()) ||
      d.name.EN.toLowerCase().includes(lower.replace(/s$/, ''));
    return isEnglishInput ? d.name.EN : d.name.DE || d.name.EN;
  }
  return trimmed;
}

function canonicalizeTags(rawTags: string[]): { tags: string[]; aliasMap: Map<string, string> } {
  const aliasMap = new Map<string, string>();
  const tags = Array.from(
    new Set(
      rawTags.map((t) => {
        const canonical = resolveCanonicalTagName(t);
        aliasMap.set(t.trim(), canonical);
        return canonical;
      })
    )
  );
  return { tags, aliasMap };
}

function sanitizeIntensities(obj: unknown, aliasMap: Map<string, string>): Record<string, number> {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return {};
  const result: Record<string, number> = {};
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (typeof k === 'string' && k.trim().length > 0) {
      const num = typeof v === 'number' ? v : typeof v === 'string' ? parseFloat(v) : Number.NaN;
      if (!Number.isNaN(num)) {
        const canonicalKey = aliasMap.get(k.trim()) || resolveCanonicalTagName(k.trim());
        result[canonicalKey] = Math.max(1, Math.min(10, Math.round(num)));
      }
    }
  }
  return result;
}

function sanitizeFlavorProfile(obj: unknown): Partial<FlavorProfile> | undefined {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return undefined;
  const profile: Partial<FlavorProfile> = {};
  for (const key of RADAR_DIMENSIONS) {
    const val = (obj as Record<string, unknown>)[key];
    const num =
      typeof val === 'number' ? val : typeof val === 'string' ? parseFloat(val) : Number.NaN;
    if (!Number.isNaN(num)) {
      profile[key] = Math.max(0, Math.min(10, Math.round(num)));
    }
  }
  return Object.keys(profile).length > 0 ? profile : undefined;
}

function sanitizeTagDimensions(
  obj: unknown,
  tags: string[],
  aliasMap: Map<string, string>
): Record<string, keyof FlavorProfile> | undefined {
  const result: Record<string, keyof FlavorProfile> = {};
  const rawObj =
    obj && typeof obj === 'object' && !Array.isArray(obj) ? (obj as Record<string, unknown>) : {};
  const normalizedRawObj: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(rawObj)) {
    normalizedRawObj[aliasMap.get(k.trim()) || resolveCanonicalTagName(k.trim())] = v;
  }

  for (const tag of tags) {
    const rawDim = normalizedRawObj[tag];
    if (
      typeof rawDim === 'string' &&
      VALID_DIMENSION_SET.has(rawDim.toLowerCase().trim() as keyof FlavorProfile)
    ) {
      result[tag] = rawDim.toLowerCase().trim() as keyof FlavorProfile;
    } else {
      const res = resolveSmartCatalogAroma(tag);
      if (!res.isNew && res.matchedDescriptor) {
        result[tag] = res.matchedDescriptor.radarDimension;
      } else {
        const inferredCat = inferCategoryFromTagName(tag);
        if (inferredCat) result[tag] = inferredCat.radarDimension;
      }
    }
  }

  return Object.keys(result).length > 0 ? result : undefined;
}

export function sanitizeAnalysisResult(raw: Record<string, unknown>): SpiritAnalysisResult {
  if (
    raw.notFound === true ||
    raw.name === 'NOT_FOUND' ||
    raw.name === 'Unknown Spirit' ||
    !raw.name ||
    typeof raw.name !== 'string' ||
    raw.name.trim().length === 0
  ) {
    throw new Error('NOT_FOUND');
  }

  const name = raw.name.trim();
  const distillery = typeof raw.distillery === 'string' ? raw.distillery.trim() : '';
  const bottler =
    typeof raw.bottler === 'string' && raw.bottler.trim().length > 0
      ? raw.bottler.trim()
      : undefined;
  const region = typeof raw.region === 'string' ? raw.region.trim() : '';
  const spiritType: SpiritType =
    typeof raw.spiritType === 'string' && raw.spiritType.trim()
      ? raw.spiritType.trim()
      : 'Single Malt Scotch';

  const age =
    typeof raw.age === 'number' && raw.age > 0 && raw.age < 150 ? Math.round(raw.age) : undefined;
  const caskNo =
    typeof raw.caskNo === 'string' && raw.caskNo.trim().length > 0 ? raw.caskNo.trim() : undefined;
  const caskTypes = parseNonEmptyStrings(raw.caskTypes);
  const caskFinish =
    typeof raw.caskFinish === 'string' && raw.caskFinish.trim().length > 0
      ? raw.caskFinish.trim()
      : caskTypes && caskTypes.length > 0
        ? caskTypes.join(', ')
        : undefined;

  const colour: SpiritColour =
    typeof raw.colour === 'string' && (SPIRIT_COLOURS as readonly string[]).includes(raw.colour)
      ? raw.colour
      : 'Amber';

  const finishDuration: SpiritFinishDuration =
    typeof raw.finishDuration === 'string' &&
    SPIRIT_FINISH_DURATIONS.includes(raw.finishDuration as SpiritFinishDuration)
      ? (raw.finishDuration as SpiritFinishDuration)
      : 'Medium';

  const { tags: suggestedNoseTags, aliasMap: noseAliasMap } = canonicalizeTags(
    parseNonEmptyStrings(raw.suggestedNoseTags) ?? []
  );
  const { tags: suggestedTasteTags, aliasMap: tasteAliasMap } = canonicalizeTags(
    parseNonEmptyStrings(raw.suggestedTasteTags) ?? []
  );

  const noseTagIntensities = sanitizeIntensities(raw.noseTagIntensities, noseAliasMap);
  const tasteTagIntensities = sanitizeIntensities(raw.tasteTagIntensities, tasteAliasMap);

  const finishNotes =
    typeof raw.finishNotes === 'string' && raw.finishNotes.trim().length > 0
      ? raw.finishNotes.trim()
      : typeof raw.finish === 'string' && raw.finish.trim().length > 15
        ? raw.finish.trim()
        : undefined;

  return {
    name,
    distillery,
    bottler,
    region,
    spiritType,
    abv: parseAbv(raw.abv),
    age,
    volumeMl: parseVolumeMl(raw.volumeMl),
    caskNo,
    caskFinish,
    caskTypes,
    characteristics: parseNonEmptyStrings(raw.characteristics) as SpiritCharacteristic[] | undefined,
    colour,
    glance: parseNonEmptyStrings(raw.glance) as SpiritGlance[] | undefined,
    noseNotes: typeof raw.noseNotes === 'string' ? raw.noseNotes.trim() : undefined,
    tasteNotes: typeof raw.tasteNotes === 'string' ? raw.tasteNotes.trim() : undefined,
    finishNotes,
    finish: finishNotes || (typeof raw.finish === 'string' ? raw.finish.trim() : undefined),
    finishDuration,
    finishCharacter: parseNonEmptyStrings(raw.finishCharacter) as SpiritFinishCharacter[] | undefined,
    servingNotes: typeof raw.servingNotes === 'string' ? raw.servingNotes.trim() : undefined,
    barRole: parseNonEmptyStrings(raw.barRole) as SpiritBarRole[] | undefined,
    suggestedNoseTags,
    suggestedTasteTags,
    suggestedNoseTagDimensions: sanitizeTagDimensions(
      raw.suggestedNoseTagDimensions,
      suggestedNoseTags,
      noseAliasMap
    ),
    suggestedTasteTagDimensions: sanitizeTagDimensions(
      raw.suggestedTasteTagDimensions,
      suggestedTasteTags,
      tasteAliasMap
    ),
    noseTagIntensities: Object.keys(noseTagIntensities).length > 0 ? noseTagIntensities : undefined,
    tasteTagIntensities:
      Object.keys(tasteTagIntensities).length > 0 ? tasteTagIntensities : undefined,
    noseProfile: sanitizeFlavorProfile(raw.noseProfile),
    tasteProfile: sanitizeFlavorProfile(raw.tasteProfile),
    confidence: typeof raw.confidence === 'number' ? raw.confidence : 0.9,
  };
}
