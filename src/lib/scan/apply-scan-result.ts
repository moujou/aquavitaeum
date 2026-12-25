import type { Spirit } from '@/types/spirit.types';
import type { SpiritApplyMode } from '@/types/scan.types';
import type { SpiritAnalysisResult } from '@/services/ai-assistant-service';
import {
  buildInitialFinishCurves,
  deduplicateTags,
  formatCombinedScanNotes,
} from '@/lib/spirit-utils';

export interface ApplyScanOptions {
  /** When true, creates a new note from a blank base (replaces empty defaults). When false, merges onto an existing spirit. */
  isNewNote?: boolean;
  nowIso?: string;
}

/**
 * Pure domain mapper that applies an AI scan analysis result onto a base `Spirit`
 * (either a freshly created blank spirit or an existing tasting card).
 *
 * Does NOT fabricate missing cask finish strings (no invented `'Ex-Bourbon Casks'`).
 * Has zero side effects — custom flavor registration is triggered separately via `collectNewScanFlavors`.
 */
export function applyScanResultToSpirit(
  base: Spirit,
  result: SpiritAnalysisResult,
  uploadedImage?: string,
  mode: SpiritApplyMode = 'facts-only',
  options: ApplyScanOptions = {}
): Spirit {
  const isNew = options.isNewNote ?? false;
  const nowIso = options.nowIso ?? new Date().toISOString();

  let updatedImages = isNew ? (uploadedImage ? [uploadedImage] : []) : [...(base.images ?? [])];
  let updatedThumbnail = isNew ? uploadedImage : base.thumbnailImage;

  if (!isNew && uploadedImage && !updatedImages.includes(uploadedImage)) {
    updatedImages = [uploadedImage, ...updatedImages];
    if (!updatedThumbnail) {
      updatedThumbnail = uploadedImage;
    }
  }

  const detectedCaskFinish =
    result.caskFinish ||
    (result.caskTypes && result.caskTypes.length > 0 ? result.caskTypes.join(', ') : base.finish || '');

  const nextSpirit: Spirit = {
    ...base,
    name: result.name || (isNew ? 'Unknown Spirit' : base.name),
    distillery: result.distillery || base.distillery,
    bottler: result.bottler || base.bottler,
    region: result.region || base.region,
    spiritType: result.spiritType || base.spiritType || 'Single Malt Scotch',
    abv: result.abv || (isNew ? 40.0 : base.abv),
    age: result.age !== undefined ? result.age : base.age,
    volumeMl: result.volumeMl !== undefined ? result.volumeMl : base.volumeMl || 700,
    caskNo: result.caskNo || base.caskNo,
    characteristics:
      result.characteristics && result.characteristics.length > 0
        ? result.characteristics
        : isNew
          ? []
          : base.characteristics,
    colour: result.colour || base.colour || 'Amber',
    glance:
      result.glance && result.glance.length > 0 ? result.glance : isNew ? [] : base.glance,
    finish: detectedCaskFinish,
    finishCharacter:
      result.finishCharacter && result.finishCharacter.length > 0
        ? result.finishCharacter
        : isNew
          ? []
          : base.finishCharacter,
    servingNotes: result.servingNotes || base.servingNotes,
    barRole:
      result.barRole && result.barRole.length > 0 ? result.barRole : isNew ? [] : base.barRole,
    images: updatedImages,
    thumbnailImage: updatedThumbnail,
    updatedAt: nowIso,
  };

  if (mode === 'full') {
    const combinedNotes = formatCombinedScanNotes(result);
    if (combinedNotes) {
      nextSpirit.finishNotes = combinedNotes;
    }

    if (result.suggestedNoseTags && result.suggestedNoseTags.length > 0) {
      nextSpirit.noseFlavorTags = isNew
        ? [...result.suggestedNoseTags]
        : Array.from(new Set([...(base.noseFlavorTags ?? []), ...result.suggestedNoseTags]));
    }

    if (result.suggestedTasteTags && result.suggestedTasteTags.length > 0) {
      nextSpirit.tasteFlavorTags = isNew
        ? [...result.suggestedTasteTags]
        : Array.from(new Set([...(base.tasteFlavorTags ?? []), ...result.suggestedTasteTags]));
    }

    if (result.noseTagIntensities && Object.keys(result.noseTagIntensities).length > 0) {
      nextSpirit.noseTagIntensities = isNew
        ? { ...result.noseTagIntensities }
        : { ...(base.noseTagIntensities ?? {}), ...result.noseTagIntensities };
    }

    if (result.tasteTagIntensities && Object.keys(result.tasteTagIntensities).length > 0) {
      nextSpirit.tasteTagIntensities = isNew
        ? { ...result.tasteTagIntensities }
        : { ...(base.tasteTagIntensities ?? {}), ...result.tasteTagIntensities };
    }

    if (result.noseProfile) {
      nextSpirit.noseProfile = {
        ...nextSpirit.noseProfile,
        ...result.noseProfile,
      };
    }

    if (result.tasteProfile) {
      nextSpirit.tasteProfile = {
        ...nextSpirit.tasteProfile,
        ...result.tasteProfile,
      };
    }

    if (isNew || !base.finishCurves || Object.keys(base.finishCurves).length === 0) {
      const initialCurves = buildInitialFinishCurves(result);
      if (initialCurves) {
        nextSpirit.finishCurves = initialCurves;
      }
    }

    nextSpirit.flavorTags = deduplicateTags([
      ...(nextSpirit.noseFlavorTags ?? []),
      ...(nextSpirit.tasteFlavorTags ?? []),
    ]);
  }

  return nextSpirit;
}

/**
 * Extracts all suggested tag + radarDimension pairs from a scan result so callers can
 * register missing custom flavors cleanly OUTSIDE React state updaters.
 */
export function extractScanSuggestedTags(
  result: SpiritAnalysisResult,
  mode: SpiritApplyMode
): Array<{ tag: string; dimension?: keyof Spirit['noseProfile'] }> {
  if (mode !== 'full') return [];
  const entries: Array<{ tag: string; dimension?: keyof Spirit['noseProfile'] }> = [];
  for (const tag of result.suggestedNoseTags ?? []) {
    entries.push({ tag, dimension: result.suggestedNoseTagDimensions?.[tag] });
  }
  for (const tag of result.suggestedTasteTags ?? []) {
    entries.push({ tag, dimension: result.suggestedTasteTagDimensions?.[tag] });
  }
  return entries;
}
