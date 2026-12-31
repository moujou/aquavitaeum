import { z } from 'zod';
import {
  AromaCatalogSnapshot,
  CustomFlavorCategory,
  CustomFlavorDescriptor,
  CustomFlavorSubcategory,
  FlavorProfile,
  StandardFlavorOverride,
} from '@/types/spirit.types';
import { RADAR_DIMENSIONS } from '@/data/radar-dimensions';
import { parseSafeTimestamp } from '@/lib/schemas/spirit.schema';

export const AROMA_CATALOG_SCHEMA_VERSION = 1;

export const VALID_AROMA_RADAR_DIMENSIONS: ReadonlySet<keyof FlavorProfile> = new Set<
  keyof FlavorProfile
>(RADAR_DIMENSIONS);

const radarDimSchema = z.enum(RADAR_DIMENSIONS);

function sanitizeIsoTimestamp(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined;
  const ms = parseSafeTimestamp(value);
  return ms > 0 ? new Date(ms).toISOString() : undefined;
}

const rawCustomFlavorSchema = z.object({
  id: z.string().refine((s) => s.trim().length > 0 && s.length <= 120),
  name: z.string().refine((s) => s.trim().length > 0 && s.length <= 120),
  emoji: z.string().max(16),
  radarDimension: radarDimSchema,
  categoryId: z.unknown().optional(),
  color: z.unknown().optional(),
  description: z.unknown().optional(),
  subcategoryId: z.unknown().optional(),
  updatedAt: z.unknown().optional(),
});

const rawStandardOverrideSchema = z.object({
  id: z.string().refine((s) => s.trim().length > 0 && s.length <= 120),
  name: z.object({
    EN: z.string(),
    DE: z.string(),
  }),
  radarDimension: radarDimSchema,
  categoryId: z.unknown().optional(),
  emoji: z.unknown().optional(),
  color: z.unknown().optional(),
  description: z.unknown().optional(),
  subcategoryId: z.unknown().optional(),
  deleted: z.unknown().optional(),
  updatedAt: z.unknown().optional(),
});

const rawCustomCategorySchema = z.object({
  id: z.string().refine((s) => s.trim().length > 0 && s.length <= 120),
  name: z.string().max(120),
  emoji: z.string().max(16),
  color: z.string().refine((s) => s.trim().length > 0 && s.length <= 32),
  radarDimension: radarDimSchema,
  deleted: z.unknown().optional(),
  updatedAt: z.unknown().optional(),
});

const rawCustomSubcategorySchema = z.object({
  id: z.string().refine((s) => s.trim().length > 0 && s.length <= 120),
  name: z.string().refine((s) => s.trim().length > 0 && s.length <= 120),
  categoryId: z.string().refine((s) => s.trim().length > 0 && s.length <= 120),
  emoji: z.unknown().optional(),
  updatedAt: z.unknown().optional(),
});

export function sanitizeCustomFlavorDescriptor(raw: unknown): CustomFlavorDescriptor | null {
  const res = rawCustomFlavorSchema.safeParse(raw);
  if (!res.success) return null;
  const cf = res.data;

  return {
    id: cf.id.trim(),
    name: cf.name.trim(),
    emoji: cf.emoji.trim(),
    radarDimension: cf.radarDimension,
    categoryId:
      typeof cf.categoryId === 'string' && cf.categoryId.trim()
        ? cf.categoryId.trim().slice(0, 120)
        : undefined,
    color: typeof cf.color === 'string' && cf.color.length <= 32 ? cf.color : undefined,
    description:
      typeof cf.description === 'string' && cf.description.trim()
        ? cf.description.trim().slice(0, 300)
        : undefined,
    subcategoryId:
      typeof cf.subcategoryId === 'string' && cf.subcategoryId.trim()
        ? cf.subcategoryId.trim().slice(0, 120)
        : undefined,
    updatedAt: sanitizeIsoTimestamp(cf.updatedAt),
  };
}

export function sanitizeStandardFlavorOverride(raw: unknown): StandardFlavorOverride | null {
  const res = rawStandardOverrideSchema.safeParse(raw);
  if (!res.success) return null;
  const ov = res.data;

  return {
    id: ov.id.trim(),
    name: {
      EN: ov.name.EN.slice(0, 120),
      DE: ov.name.DE.slice(0, 120),
    },
    radarDimension: ov.radarDimension,
    categoryId:
      typeof ov.categoryId === 'string' && ov.categoryId.trim()
        ? ov.categoryId.trim().slice(0, 120)
        : undefined,
    emoji: typeof ov.emoji === 'string' && ov.emoji.length <= 16 ? ov.emoji : undefined,
    color: typeof ov.color === 'string' && ov.color.length <= 32 ? ov.color : undefined,
    description:
      typeof ov.description === 'string' && ov.description.trim()
        ? ov.description.trim().slice(0, 300)
        : undefined,
    subcategoryId:
      typeof ov.subcategoryId === 'string' ? ov.subcategoryId.trim().slice(0, 120) : undefined,
    deleted: Boolean(ov.deleted),
    updatedAt: sanitizeIsoTimestamp(ov.updatedAt),
  };
}

export function sanitizeCustomFlavorCategory(raw: unknown): CustomFlavorCategory | null {
  const res = rawCustomCategorySchema.safeParse(raw);
  if (!res.success) return null;
  const cat = res.data;
  const isDeleted = Boolean(cat.deleted);
  if (!isDeleted && !cat.name.trim()) return null;

  return {
    id: cat.id.trim(),
    name: cat.name.trim(),
    emoji: cat.emoji.trim(),
    color: cat.color.trim(),
    radarDimension: cat.radarDimension,
    deleted: isDeleted,
    updatedAt: sanitizeIsoTimestamp(cat.updatedAt),
  };
}

export function sanitizeCustomFlavorSubcategory(raw: unknown): CustomFlavorSubcategory | null {
  const res = rawCustomSubcategorySchema.safeParse(raw);
  if (!res.success) return null;
  const sub = res.data;

  return {
    id: sub.id.trim(),
    name: sub.name.trim(),
    categoryId: sub.categoryId.trim(),
    emoji: typeof sub.emoji === 'string' && sub.emoji.trim().length <= 16 ? sub.emoji.trim() : '',
    updatedAt: sanitizeIsoTimestamp(sub.updatedAt),
  };
}

/**
 * Sanitizes and validates an untrusted AromaCatalogSnapshot (from Google Drive or JSON backup).
 * Returns null if the top-level payload is not a recognizable aroma catalog structure.
 */
export function sanitizeAromaCatalogSnapshot(raw: unknown): AromaCatalogSnapshot | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;

  const hasRecognizableSection =
    Array.isArray(obj.customFlavors) ||
    (obj.standardOverrides !== undefined &&
      obj.standardOverrides !== null &&
      typeof obj.standardOverrides === 'object' &&
      !Array.isArray(obj.standardOverrides)) ||
    Array.isArray(obj.customCategories) ||
    Array.isArray(obj.customSubcategories) ||
    Array.isArray(obj.deletedDefaultSubcategories) ||
    (obj.deletedDefaultSubcategories !== undefined &&
      obj.deletedDefaultSubcategories !== null &&
      typeof obj.deletedDefaultSubcategories === 'object' &&
      !Array.isArray(obj.deletedDefaultSubcategories));

  if (!hasRecognizableSection) return null;

  const customFlavors: CustomFlavorDescriptor[] = Array.isArray(obj.customFlavors)
    ? obj.customFlavors
        .map(sanitizeCustomFlavorDescriptor)
        .filter((item): item is CustomFlavorDescriptor => item !== null)
    : [];

  const standardOverrides: Record<string, StandardFlavorOverride> = {};
  if (
    obj.standardOverrides &&
    typeof obj.standardOverrides === 'object' &&
    !Array.isArray(obj.standardOverrides)
  ) {
    for (const [key, value] of Object.entries(obj.standardOverrides as Record<string, unknown>)) {
      const sanitized = sanitizeStandardFlavorOverride(value);
      if (sanitized) {
        standardOverrides[key.trim() || sanitized.id] = sanitized;
      }
    }
  }

  const customCategories: CustomFlavorCategory[] = Array.isArray(obj.customCategories)
    ? obj.customCategories
        .map(sanitizeCustomFlavorCategory)
        .filter((item): item is CustomFlavorCategory => item !== null)
    : [];

  const customSubcategories: CustomFlavorSubcategory[] = Array.isArray(obj.customSubcategories)
    ? obj.customSubcategories
        .map(sanitizeCustomFlavorSubcategory)
        .filter((item): item is CustomFlavorSubcategory => item !== null)
    : [];

  const deletedDefaultSubcategories: Record<string, string> = {};
  const fallbackIso = sanitizeIsoTimestamp(obj.updatedAt) ?? new Date(0).toISOString();

  if (Array.isArray(obj.deletedDefaultSubcategories)) {
    for (const id of obj.deletedDefaultSubcategories) {
      if (typeof id === 'string' && id.trim() && id.length <= 120) {
        deletedDefaultSubcategories[id.trim()] = fallbackIso;
      }
    }
  } else if (
    obj.deletedDefaultSubcategories &&
    typeof obj.deletedDefaultSubcategories === 'object'
  ) {
    for (const [id, deletedAt] of Object.entries(
      obj.deletedDefaultSubcategories as Record<string, unknown>
    )) {
      const cleanId = id.trim();
      if (cleanId && cleanId.length <= 120) {
        deletedDefaultSubcategories[cleanId] = sanitizeIsoTimestamp(deletedAt) ?? fallbackIso;
      }
    }
  }

  return {
    version:
      typeof obj.version === 'number' && obj.version > 0
        ? obj.version
        : AROMA_CATALOG_SCHEMA_VERSION,
    updatedAt: sanitizeIsoTimestamp(obj.updatedAt) ?? new Date().toISOString(),
    customFlavors,
    standardOverrides,
    customCategories,
    customSubcategories,
    deletedDefaultSubcategories,
  };
}
