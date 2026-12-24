import {
  Spirit,
  SPIRIT_COLOURS,
  SPIRIT_COLOUR_HEX,
  SUPPORTED_CURRENCIES,
  FlavorProfile,
} from '@/types/spirit.types';
import { generateUuid, isValidAbv } from '@/lib/spirit-utils';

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

const RADAR_DIMENSIONS: (keyof FlavorProfile)[] = [
  'fruity',
  'floral',
  'spicy',
  'cereal',
  'peaty',
  'sulphury',
  'feinty',
  'nutty',
  'woody',
  'winey',
  'chocolate',
];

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
 * Validates a Spirit object against domain business rules.
 */
export function validateSpirit(spirit: Partial<Spirit>): ValidationResult {
  const errors: Record<string, string> = {};

  if (
    !spirit.spiritType ||
    typeof spirit.spiritType !== 'string' ||
    spirit.spiritType.trim().length === 0 ||
    spirit.spiritType.length > 150
  ) {
    errors.spiritType = 'Valid spirit type is required.';
  }

  if (spirit.colour && (typeof spirit.colour !== 'string' || !VALID_COLOUR_SET.has(spirit.colour))) {
    errors.colour = 'Invalid spirit colour choice.';
  }

  if (spirit.glance) {
    if (!Array.isArray(spirit.glance)) {
      errors.glance = 'Mouthfeel must be an array of choices.';
    } else {
      const hasInvalid = spirit.glance.some(
        (g) => typeof g !== 'string' || g.trim().length === 0 || g.length > 50
      );
      if (hasInvalid) {
        errors.glance = 'Invalid spirit mouthfeel choice(s).';
      }
    }
  }

  if (spirit.tastingAdditions) {
    if (!Array.isArray(spirit.tastingAdditions)) {
      errors.tastingAdditions = 'Tasting additions must be an array of choices.';
    } else {
      const hasInvalid = spirit.tastingAdditions.some(
        (a) => typeof a !== 'string' || a.trim().length === 0 || a.length > 50
      );
      if (hasInvalid) {
        errors.tastingAdditions = 'Invalid spirit tasting addition choice(s).';
      }
    }
  }

  if (spirit.characteristics) {
    if (!Array.isArray(spirit.characteristics)) {
      errors.characteristics = 'Characteristics must be an array of choices.';
    } else {
      const hasInvalid = spirit.characteristics.some(
        (c) => typeof c !== 'string' || c.trim().length === 0 || c.length > 50
      );
      if (hasInvalid) {
        errors.characteristics = 'Invalid spirit characteristic choice(s).';
      }
    }
  }

  if (spirit.finishCharacter) {
    if (!Array.isArray(spirit.finishCharacter)) {
      errors.finishCharacter = 'Finish character must be an array of choices.';
    } else {
      const hasInvalid = spirit.finishCharacter.some(
        (fc) => typeof fc !== 'string' || fc.trim().length === 0 || fc.length > 50
      );
      if (hasInvalid) {
        errors.finishCharacter = 'Invalid finish character choice(s).';
      }
    }
  }

  if (spirit.barRole) {
    if (!Array.isArray(spirit.barRole)) {
      errors.barRole = 'Bar role must be an array of choices.';
    } else {
      const hasInvalid = spirit.barRole.some(
        (br) => typeof br !== 'string' || br.trim().length === 0 || br.length > 50
      );
      if (hasInvalid) {
        errors.barRole = 'Invalid bar role choice(s).';
      }
    }
  }

  if (spirit.customFlavors) {
    if (!Array.isArray(spirit.customFlavors)) {
      errors.customFlavors = 'Custom flavors must be an array.';
    } else {
      const hasInvalid = spirit.customFlavors.some(
        (f) =>
          !f ||
          typeof f.id !== 'string' ||
          typeof f.name !== 'string' ||
          f.name.trim().length === 0 ||
          f.name.length > 50 ||
          typeof f.radarDimension !== 'string'
      );
      if (hasInvalid) {
        errors.customFlavors = 'Invalid custom flavor descriptor(s).';
      }
    }
  }

  if (spirit.finishCurves) {
    for (const [tag, curve] of Object.entries(spirit.finishCurves)) {
      if (
        curve.startTime < 0 ||
        curve.startTime > 30 ||
        curve.peakTime < 0 ||
        curve.peakTime > 30 ||
        curve.endTime < 0 ||
        curve.endTime > 60 ||
        curve.peakIntensity < 0 ||
        curve.peakIntensity > 10
      ) {
        errors.finishCurves = `Invalid curve parameters for ${tag}.`;
        break;
      }
    }
  }

  if (spirit.abv !== undefined && !isValidAbv(spirit.abv)) {
    errors.abv = 'ABV must be a valid percentage between 0 and 100.';
  }

  if (spirit.rating100 !== undefined && spirit.rating100 !== 0 && (spirit.rating100 < 1 || spirit.rating100 > 100)) {
    errors.rating100 = 'Rating score must be between 1 and 100.';
  }

  if (spirit.age !== undefined && (spirit.age < 0 || spirit.age > 120)) {
    errors.age = 'Age must be between 0 and 120 years.';
  }

  if (spirit.price !== undefined && (spirit.price < 0 || spirit.price > 100000)) {
    errors.price = 'Price must be a positive amount up to 100,000.';
  }

  if (spirit.currency && !(SUPPORTED_CURRENCIES as readonly string[]).includes(spirit.currency)) {
    errors.currency = 'Invalid currency choice.';
  }

  if (spirit.distillery && spirit.distillery.length > 150) {
    errors.distillery = 'Distillery name cannot exceed 150 characters.';
  }

  if (spirit.bottler && (typeof spirit.bottler !== 'string' || spirit.bottler.length > 150)) {
    errors.bottler = 'Bottler name cannot exceed 150 characters.';
  }

  if (spirit.name && spirit.name.length > 150) {
    errors.name = 'Spirit name cannot exceed 150 characters.';
  }

  if (spirit.region && spirit.region.length > 150) {
    errors.region = 'Region cannot exceed 150 characters.';
  }

  if (spirit.caskNo && spirit.caskNo.length > 100) {
    errors.caskNo = 'Cask number cannot exceed 100 characters.';
  }

  if (spirit.finish && spirit.finish.length > 200) {
    errors.finish = 'Finish cannot exceed 200 characters.';
  }

  if (spirit.distillationDate && (typeof spirit.distillationDate !== 'string' || spirit.distillationDate.length > 50)) {
    errors.distillationDate = 'Distillation date cannot exceed 50 characters.';
  }

  if (spirit.bottlingDate && (typeof spirit.bottlingDate !== 'string' || spirit.bottlingDate.length > 50)) {
    errors.bottlingDate = 'Bottling date cannot exceed 50 characters.';
  }

  if (spirit.servingNotes && (typeof spirit.servingNotes !== 'string' || spirit.servingNotes.length > 500)) {
    errors.servingNotes = 'Serving notes cannot exceed 500 characters.';
  }

  if (spirit.finishNotes && spirit.finishNotes.length > 2000) {
    errors.finishNotes = 'Finish notes cannot exceed 2000 characters.';
  }

  if (spirit.volumeMl !== undefined && (spirit.volumeMl < 0 || spirit.volumeMl > 5000)) {
    errors.volumeMl = 'Volume must be between 0 and 5000 ml.';
  }

  // Boolean attributes validation
  if (spirit.isCaskStrength !== undefined && typeof spirit.isCaskStrength !== 'boolean') {
    errors.isCaskStrength = 'isCaskStrength must be a boolean.';
  }
  if (spirit.addedColour !== undefined && typeof spirit.addedColour !== 'boolean') {
    errors.addedColour = 'addedColour must be a boolean.';
  }
  if (spirit.chillFiltered !== undefined && typeof spirit.chillFiltered !== 'boolean') {
    errors.chillFiltered = 'chillFiltered must be a boolean.';
  }
  if (spirit.addedWater !== undefined && typeof spirit.addedWater !== 'boolean') {
    errors.addedWater = 'addedWater must be a boolean.';
  }
  if (spirit.onTheRocks !== undefined && typeof spirit.onTheRocks !== 'boolean') {
    errors.onTheRocks = 'onTheRocks must be a boolean.';
  }
  if (spirit.withChocolate !== undefined && typeof spirit.withChocolate !== 'boolean') {
    errors.withChocolate = 'withChocolate must be a boolean.';
  }

  // Array attributes validation
  if (spirit.flavorTags !== undefined && (!Array.isArray(spirit.flavorTags) || spirit.flavorTags.some(t => typeof t !== 'string'))) {
    errors.flavorTags = 'flavorTags must be an array of strings.';
  }
  if (spirit.noseFlavorTags !== undefined && (!Array.isArray(spirit.noseFlavorTags) || spirit.noseFlavorTags.some(t => typeof t !== 'string'))) {
    errors.noseFlavorTags = 'noseFlavorTags must be an array of strings.';
  }
  if (spirit.tasteFlavorTags !== undefined && (!Array.isArray(spirit.tasteFlavorTags) || spirit.tasteFlavorTags.some(t => typeof t !== 'string'))) {
    errors.tasteFlavorTags = 'tasteFlavorTags must be an array of strings.';
  }
  if (spirit.images !== undefined && (!Array.isArray(spirit.images) || spirit.images.some(i => typeof i !== 'string'))) {
    errors.images = 'images must be an array of strings.';
  }

  // Radar profiles validation
  if (spirit.noseProfile !== undefined) {
    if (typeof spirit.noseProfile !== 'object' || spirit.noseProfile === null) {
      errors.noseProfile = 'noseProfile must be an object.';
    } else {
      for (const dim of RADAR_DIMENSIONS) {
        const val = spirit.noseProfile[dim];
        if (val !== undefined && (typeof val !== 'number' || val < 0 || val > 10)) {
          errors.noseProfile = `Invalid noseProfile value for ${dim}. Must be a number between 0 and 10.`;
          break;
        }
      }
    }
  }

  if (spirit.tasteProfile !== undefined) {
    if (typeof spirit.tasteProfile !== 'object' || spirit.tasteProfile === null) {
      errors.tasteProfile = 'tasteProfile must be an object.';
    } else {
      for (const dim of RADAR_DIMENSIONS) {
        const val = spirit.tasteProfile[dim];
        if (val !== undefined && (typeof val !== 'number' || val < 0 || val > 10)) {
          errors.tasteProfile = `Invalid tasteProfile value for ${dim}. Must be a number between 0 and 10.`;
          break;
        }
      }
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Type-guard verifying that raw data is a valid Spirit record.
 */
export function isValidSpiritData(data: unknown): data is Spirit {
  if (!data || typeof data !== 'object') return false;
  const spirit = data as Partial<Spirit>;
  if (!spirit.id || typeof spirit.id !== 'string') return false;
  if (typeof spirit.name !== 'string') return false;
  if (!spirit.spiritType || typeof spirit.spiritType !== 'string') return false;

  const validation = validateSpirit(spirit);
  return validation.valid;
}
