import type { FlavorDescriptor } from '@/data/spirit-flavor-taxonomy';
import type { CustomFlavorDescriptor, Spirit } from '@/types/spirit.types';

/**
 * Checks whether a single tasting tag string matches a canonical FlavorDescriptor
 * by id, EN/DE name, or alias (case-insensitive, trimmed).
 */
export function doesTagMatchDescriptor(tag: string, desc: FlavorDescriptor): boolean {
  const normalized = tag.trim().toLowerCase();
  if (!normalized) return false;

  if (normalized === desc.id.toLowerCase()) return true;
  if (normalized === desc.name.EN.toLowerCase()) return true;
  if (normalized === desc.name.DE.toLowerCase()) return true;

  if (desc.aliases && desc.aliases.length > 0) {
    return desc.aliases.some((alias) => alias.trim().toLowerCase() === normalized);
  }
  return false;
}

/**
 * Checks whether a single tasting tag string matches a CustomFlavorDescriptor
 * by id, name, or legacy `"emoji name"` format (case-insensitive, trimmed).
 */
export function doesTagMatchCustomFlavor(tag: string, cf: CustomFlavorDescriptor): boolean {
  const normalized = tag.trim().toLowerCase();
  if (!normalized) return false;

  if (normalized === cf.id.toLowerCase()) return true;
  if (normalized === cf.name.trim().toLowerCase()) return true;
  if (cf.emoji) {
    const withEmoji = `${cf.emoji} ${cf.name}`.trim().toLowerCase();
    if (normalized === withEmoji) return true;
  }
  return false;
}

/**
 * Returns true if any tag in `selectedTags` matches the given canonical FlavorDescriptor.
 */
export function isTagSelected(desc: FlavorDescriptor, selectedTags: string[] = []): boolean {
  if (!selectedTags || selectedTags.length === 0) return false;
  return selectedTags.some((tag) => doesTagMatchDescriptor(tag, desc));
}

/**
 * Returns true if any tag in `selectedTags` matches the given CustomFlavorDescriptor.
 */
export function isCustomFlavorSelected(
  cf: CustomFlavorDescriptor,
  selectedTags: string[] = []
): boolean {
  if (!selectedTags || selectedTags.length === 0) return false;
  return selectedTags.some((tag) => doesTagMatchCustomFlavor(tag, cf));
}

export type AromaDeleteSource =
  | { type: 'standard'; desc: FlavorDescriptor }
  | { type: 'custom'; cf: CustomFlavorDescriptor };

export function doesTagMatchAromaSource(tag: string, source: AromaDeleteSource): boolean {
  return source.type === 'standard'
    ? doesTagMatchDescriptor(tag, source.desc)
    : doesTagMatchCustomFlavor(tag, source.cf);
}

/**
 * Pure helper that strips deleted aromas from a Spirit's flavor tag arrays,
 * tag intensity maps, and finish curves. Returns `null` if the spirit is untouched.
 */
export function purgeDeletedAromasFromSpirit(
  spirit: Spirit,
  sources: AromaDeleteSource[]
): Spirit | null {
  if (sources.length === 0) return null;

  const isDeleted = (tag: string) => sources.some((src) => doesTagMatchAromaSource(tag, src));
  let changed = false;

  const filterList = (list?: string[]): string[] | undefined => {
    if (!list) return list;
    const filtered = list.filter((tag) => !isDeleted(tag));
    if (filtered.length !== list.length) changed = true;
    return filtered;
  };

  const filterRecord = <T,>(rec?: Record<string, T>): Record<string, T> | undefined => {
    if (!rec) return rec;
    const next: Record<string, T> = {};
    for (const [k, v] of Object.entries(rec)) {
      if (isDeleted(k)) {
        changed = true;
      } else {
        next[k] = v;
      }
    }
    return next;
  };

  const nextFlavorTags = filterList(spirit.flavorTags) ?? [];
  const nextNoseTags = filterList(spirit.noseFlavorTags);
  const nextTasteTags = filterList(spirit.tasteFlavorTags);
  const nextNoseIntensities = filterRecord(spirit.noseTagIntensities);
  const nextTasteIntensities = filterRecord(spirit.tasteTagIntensities);
  const nextFinishCurves = filterRecord(spirit.finishCurves);

  if (!changed) return null;

  return {
    ...spirit,
    flavorTags: nextFlavorTags,
    noseFlavorTags: nextNoseTags,
    tasteFlavorTags: nextTasteTags,
    noseTagIntensities: nextNoseIntensities,
    tasteTagIntensities: nextTasteIntensities,
    finishCurves: nextFinishCurves,
    updatedAt: new Date().toISOString(),
  };
}
