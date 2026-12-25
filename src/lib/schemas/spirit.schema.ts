import { z } from 'zod';
import {
  Spirit,
  SPIRIT_COLOURS,
  SPIRIT_COLOUR_HEX,
  SUPPORTED_CURRENCIES,
} from '@/types/spirit.types';
import { RADAR_DIMENSIONS, DEFAULT_JOURNAL_ID } from '@/data/radar-dimensions';
import { DEFAULT_FLAVOR_PROFILE, generateUuid } from '@/lib/spirit-utils';

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export interface NormalizeLegacySpiritOptions {
  /** Fallback ID (e.g. from canonical Drive filename `spirit_<id>.json`) if `id` is missing/empty. */
  fallbackId?: string;
  /** Generates a new UUID v4 when `id` is missing/empty (used for local DB migration, NOT untrusted rogue files). */
  assignMissingId?: boolean;
  /** Fallback journal ID when `journalId` is missing, empty, or orphaned. */
  fallbackJournalId?: string;
  /** Set of known local journal IDs to detect orphaned `journalId` references. */
  validJournalIds?: ReadonlySet<string>;
  /** Populates missing or unparseable `createdAt`/`updatedAt` timestamps safely. */
  fillMissingTimestamps?: boolean;
  /** Bumps `updatedAt` to `nowIso` whenever a structural legacy repair was performed. */
  bumpUpdatedAtOnRepair?: boolean;
  /** Optional deterministic ISO timestamp override (useful for migrations & tests). */
  nowIso?: string;
}

export interface NormalizeLegacySpiritResult {
  normalized: unknown;
  repaired: boolean;
}

const VALID_COLOUR_SET = new Set<string>([
  ...SPIRIT_COLOURS,
  ...Object.keys(SPIRIT_COLOUR_HEX),
]);

const LEGACY_CHIP_ARRAY_FIELDS = [
  'glance',
  'tastingAdditions',
  'characteristics',
  'finishCharacter',
  'barRole',
] as const;

const SAFE_DATA_IMAGE_REGEX =
  /^data:image\/(jpeg|jpg|png|webp|gif|avif|heic|heif);base64,[A-Za-z0-9+/=\s]+$/i;

/**
 * Validates that an image string is either a safe base64 raster Data URL
 * or a benign relative local asset path (never remote http/https tracking pixels,
 * protocol-relative URLs, SVG data URLs, or javascript: URIs).
 */
export function isSafeImageUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 7_000_000) return false;
  if (SAFE_DATA_IMAGE_REGEX.test(trimmed)) return true;
  // Block any scheme (http:, https:, javascript:, data:text/..., blob:, etc.) or protocol-relative //
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) || trimmed.startsWith('//')) {
    return false;
  }
  return trimmed.length <= 500;
}

export const safeImageSchema = z
  .string()
  .refine(isSafeImageUrl, 'Image must be a safe base64 data:image URL or relative local path.');

const chipItemSchema = z.string().refine((s) => s.trim().length > 0 && s.length <= 50, {
  message: 'Chip must be a non-empty string up to 50 characters.',
});

const radarDimensionSchema = z.enum(RADAR_DIMENSIONS);

export const flavorProfilePartialSchema = z
  .object({
    fruity: z.number().min(0).max(10).optional(),
    floral: z.number().min(0).max(10).optional(),
    spicy: z.number().min(0).max(10).optional(),
    cereal: z.number().min(0).max(10).optional(),
    peaty: z.number().min(0).max(10).optional(),
    sulphury: z.number().min(0).max(10).optional(),
    feinty: z.number().min(0).max(10).optional(),
    nutty: z.number().min(0).max(10).optional(),
    woody: z.number().min(0).max(10).optional(),
    winey: z.number().min(0).max(10).optional(),
    chocolate: z.number().min(0).max(10).optional(),
  })
  .strict();

export const finishCurveParamsSchema = z.object({
  startTime: z.number().min(0).max(30),
  peakTime: z.number().min(0).max(30),
  peakIntensity: z.number().min(0).max(10),
  endTime: z.number().min(0).max(60),
});

export const embeddedCustomFlavorSchema = z.object({
  id: z.string().min(1).max(120),
  name: z.string().refine((s) => s.trim().length > 0 && s.length <= 50),
  emoji: z.string().max(16).optional(),
  radarDimension: radarDimensionSchema,
  categoryId: z.string().max(120).optional(),
  color: z.string().max(32).optional(),
  description: z.string().max(300).optional(),
  subcategoryId: z.string().max(120).optional(),
  updatedAt: z.string().optional(),
});

/**
 * Zod v4 schema for validating partial Spirit payloads (e.g. UI form validation).
 * Unknown keys are stripped automatically on parse.
 */
export const partialSpiritSchema = z.object({
  id: z.string().min(1).max(150).optional(),
  journalId: z.string().max(150).optional(),
  spiritType: z
    .string()
    .refine((s) => s.trim().length > 0 && s.length <= 150, 'Valid spirit type is required.'),
  distillery: z.string().max(150, 'Distillery name cannot exceed 150 characters.').optional(),
  bottler: z.string().max(150, 'Bottler name cannot exceed 150 characters.').optional(),
  name: z.string().max(150, 'Spirit name cannot exceed 150 characters.').optional(),
  region: z.string().max(150, 'Region cannot exceed 150 characters.').optional(),
  age: z.number().min(0).max(120, 'Age must be between 0 and 120 years.').optional(),
  caskNo: z.string().max(100, 'Cask number cannot exceed 100 characters.').optional(),
  abv: z.number().min(0).max(100, 'ABV must be a valid percentage between 0 and 100.').optional(),
  dateTasted: z.string().max(50).optional(),
  distillationDate: z.string().max(50, 'Distillation date cannot exceed 50 characters.').optional(),
  bottlingDate: z.string().max(50, 'Bottling date cannot exceed 50 characters.').optional(),
  rating100: z
    .number()
    .refine((n) => n === 0 || (n >= 1 && n <= 100), 'Rating score must be between 1 and 100.')
    .optional(),
  starRating: z.number().min(0).max(5).optional(),
  barRole: z.array(chipItemSchema).optional(),
  colour: z
    .string()
    .refine((c) => c === '' || VALID_COLOUR_SET.has(c), 'Invalid spirit colour choice.')
    .optional(),
  glance: z.array(chipItemSchema).optional(),
  finish: z.string().max(200, 'Finish cannot exceed 200 characters.').optional(),
  finishCharacter: z.array(chipItemSchema).optional(),
  finishNotes: z.string().max(2000, 'Finish notes cannot exceed 2000 characters.').optional(),
  finishCurves: z.record(z.string(), finishCurveParamsSchema).optional(),
  noseProfile: flavorProfilePartialSchema.optional(),
  tasteProfile: flavorProfilePartialSchema.optional(),
  flavorTags: z.array(z.string()).optional(),
  noseFlavorTags: z.array(z.string()).optional(),
  tasteFlavorTags: z.array(z.string()).optional(),
  noseTagIntensities: z.record(z.string(), z.number().min(0).max(10)).optional(),
  tasteTagIntensities: z.record(z.string(), z.number().min(0).max(10)).optional(),
  customFlavors: z.array(embeddedCustomFlavorSchema).optional(),
  images: z.array(safeImageSchema).optional(),
  thumbnailImage: safeImageSchema.optional(),
  characteristics: z.array(chipItemSchema).optional(),
  isCaskStrength: z.boolean().optional(),
  addedColour: z.boolean().optional(),
  chillFiltered: z.boolean().optional(),
  tastingAdditions: z.array(chipItemSchema).optional(),
  addedWater: z.boolean().optional(),
  onTheRocks: z.boolean().optional(),
  withChocolate: z.boolean().optional(),
  servingNotes: z.string().max(500, 'Serving notes cannot exceed 500 characters.').optional(),
  volumeMl: z.number().min(0).max(5000, 'Volume must be between 0 and 5000 ml.').optional(),
  price: z.number().min(0).max(100000, 'Price must be a positive amount up to 100,000.').optional(),
  currency: z.enum(SUPPORTED_CURRENCIES).optional(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});

/**
 * Full persisted Spirit Zod v4 schema.
 * Enforces required identity fields (`id`, `name`, `spiritType`) and strips unknown keys.
 */
export const spiritRecordSchema = partialSpiritSchema.extend({
  id: z.string().refine((s) => s.trim().length > 0 && s.length <= 150, 'Spirit ID is required.'),
  name: z.string().max(150),
});

/**
 * Safely parses a date/timestamp string into epoch milliseconds, returning 0 on missing or invalid values (never NaN).
 */
export function parseSafeTimestamp(value?: unknown): number {
  if (typeof value !== 'string' || value.trim().length === 0) return 0;
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

function toValidIsoString(value: unknown): string | null {
  if (typeof value !== 'string' || value.trim().length === 0) return null;
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? null : new Date(ms).toISOString();
}

/**
 * Normalizes legacy Alpha-era Spirit records (e.g. string `glance`, orphaned `journalId`, missing timestamps)
 * without altering existing valid IDs (`new-<timestamp>` or UUIDs) or fabricating spirits from rogue JSON.
 */
export function normalizeLegacySpirit(
  raw: unknown,
  options: NormalizeLegacySpiritOptions = {}
): NormalizeLegacySpiritResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { normalized: raw, repaired: false };
  }

  const spirit: Record<string, unknown> = { ...(raw as Record<string, unknown>) };
  const nowIso = options.nowIso ?? new Date().toISOString();
  let repaired = false;

  // 1. Preserve existing non-empty IDs; only repair genuinely missing/empty IDs when requested
  const hasValidId = typeof spirit.id === 'string' && spirit.id.trim().length > 0;
  if (!hasValidId) {
    if (options.fallbackId && options.fallbackId.trim().length > 0) {
      spirit.id = options.fallbackId.trim();
      repaired = true;
    } else if (options.assignMissingId) {
      spirit.id = generateUuid();
      repaired = true;
    }
  }

  // 2. Normalize legacy string chip fields (especially `glance: 'Smooth'` -> `['Smooth']`)
  for (const field of LEGACY_CHIP_ARRAY_FIELDS) {
    const value = spirit[field];
    if (typeof value === 'string') {
      const trimmed = value.trim();
      spirit[field] = trimmed ? [trimmed] : [];
      repaired = true;
    } else if (Array.isArray(value) && value.every((item) => typeof item === 'string')) {
      const cleaned = value.map((item) => item.trim()).filter((item) => item.length > 0);
      if (cleaned.length !== value.length || cleaned.some((item, idx) => item !== value[idx])) {
        spirit[field] = cleaned;
        repaired = true;
      }
    }
  }

  // 3. Repair missing or orphaned journalId references
  if (options.fallbackJournalId) {
    const currentJournalId = typeof spirit.journalId === 'string' ? spirit.journalId.trim() : '';
    const isOrphaned =
      !currentJournalId ||
      (options.validJournalIds ? !options.validJournalIds.has(currentJournalId) : false);
    if (isOrphaned) {
      spirit.journalId = options.fallbackJournalId;
      repaired = true;
    }
  }

  // 4. Normalize missing/unparseable timestamps safely
  const validCreatedAt = toValidIsoString(spirit.createdAt);
  const validUpdatedAt = toValidIsoString(spirit.updatedAt);
  const validDateTasted = toValidIsoString(spirit.dateTasted);

  if (repaired && options.bumpUpdatedAtOnRepair) {
    spirit.updatedAt = nowIso;
    if (!validCreatedAt) {
      spirit.createdAt = validUpdatedAt ?? validDateTasted ?? nowIso;
    }
  } else if (options.fillMissingTimestamps) {
    if (!validCreatedAt) {
      spirit.createdAt = validUpdatedAt ?? validDateTasted ?? nowIso;
    }
    if (!validUpdatedAt) {
      spirit.updatedAt = validCreatedAt ?? validDateTasted ?? new Date(0).toISOString();
    }
  }

  return { normalized: spirit, repaired };
}

/**
 * Validates a Spirit object against Zod v4 domain business rules.
 */
export function validateSpirit(spirit: Partial<Spirit>): ValidationResult {
  const result = partialSpiritSchema.safeParse(spirit);
  if (result.success) {
    return { valid: true, errors: {} };
  }

  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const field = String(issue.path[0] ?? '_global');
    if (!errors[field]) {
      errors[field] = issue.message;
    }
  }
  return { valid: false, errors };
}

/**
 * Parses and sanitizes an untrusted Spirit payload via Zod v4.
 * Strips unknown keys and hydrates structural defaults so callers always receive a safe `Spirit`.
 * Returns `null` if validation fails.
 */
export function parseSpiritData(data: unknown): Spirit | null {
  const result = spiritRecordSchema.safeParse(data);
  if (!result.success) return null;

  const parsed = result.data;
  return {
    ...parsed,
    id: parsed.id,
    journalId: parsed.journalId || DEFAULT_JOURNAL_ID,
    spiritType: parsed.spiritType,
    distillery: parsed.distillery ?? '',
    name: parsed.name,
    region: parsed.region ?? '',
    abv: parsed.abv ?? 0,
    dateTasted: parsed.dateTasted ?? '',
    rating100: parsed.rating100 ?? 0,
    starRating: parsed.starRating ?? 0,
    colour: parsed.colour || 'Amber',
    finishNotes: parsed.finishNotes ?? '',
    noseProfile: { ...DEFAULT_FLAVOR_PROFILE, ...(parsed.noseProfile ?? {}) },
    tasteProfile: { ...DEFAULT_FLAVOR_PROFILE, ...(parsed.tasteProfile ?? {}) },
    flavorTags: parsed.flavorTags ?? [],
  };
}

/**
 * Type-guard verifying that raw data is a valid Spirit record via Zod v4.
 */
export function isValidSpiritData(data: unknown): data is Spirit {
  return spiritRecordSchema.safeParse(data).success;
}
