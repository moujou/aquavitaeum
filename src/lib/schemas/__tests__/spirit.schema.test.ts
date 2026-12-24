import { describe, it, expect } from 'vitest';
import {
  validateSpirit,
  isValidSpiritData,
  normalizeLegacySpirit,
  parseSafeTimestamp,
} from '../spirit.schema';
import { SpiritType, SpiritColour, SpiritGlance, Currency, FlavorProfile } from '@/types/spirit.types';
import { DEFAULT_FLAVOR_PROFILE } from '@/lib/spirit-utils';

describe('Spirit Schema Validation', () => {
  it('validates a valid spirit object with no errors', () => {
    const validSpirit = {
      id: 'spirit-123',
      name: 'Lagavulin 16',
      spiritType: 'Single Malt Scotch' as const,
      colour: 'Gold' as const,
      glance: ['Oily'] as SpiritGlance[],
      abv: 43.0,
      rating100: 92,
      age: 12,
      price: 59.99,
      currency: '€' as const,
      addedColour: false,
      chillFiltered: true,
      tastingAdditions: ['Water'],
      characteristics: ['Single Cask'],
      finishCharacter: ['Long'],
      barRole: ['Showcase'],
      images: ['img1.jpg'],
      noseProfile: { ...DEFAULT_FLAVOR_PROFILE, peaty: 8, fruity: 3 },
      tasteProfile: { ...DEFAULT_FLAVOR_PROFILE, peaty: 9, chocolate: 4 },
      finishCurves: {
        'Peat Smoke': { startTime: 0, peakTime: 4, peakIntensity: 8, endTime: 20 },
      },
    };
    const result = validateSpirit(validSpirit);
    expect(result.valid).toBe(true);
    expect(Object.keys(result.errors).length).toEqual(0);

    expect(isValidSpiritData(validSpirit)).toBe(true);
  });

  it('accepts custom free-text spiritType and rejects empty or oversized values', () => {
    expect(validateSpirit({ spiritType: 'Speyside Single Malt' as SpiritType }).valid).toBe(true);
    expect(validateSpirit({ spiritType: 'Moonshine' as SpiritType }).valid).toBe(true);

    const emptyType = validateSpirit({ spiritType: '   ' as SpiritType });
    expect(emptyType.valid).toBe(false);
    expect(emptyType.errors.spiritType).toBeDefined();

    const oversizedType = validateSpirit({ spiritType: 'A'.repeat(151) as SpiritType });
    expect(oversizedType.valid).toBe(false);
    expect(oversizedType.errors.spiritType).toBeDefined();
  });

  it('detects invalid colour values outside as const tuple', () => {
    const invalidColour = {
      spiritType: 'Bourbon' as const,
      colour: 'Neon Blue' as unknown as SpiritColour,
    };
    const result = validateSpirit(invalidColour);
    expect(result.valid).toBe(false);
    expect(result.errors.colour).toBeDefined();
  });

  it('accepts custom glance/mouthfeel chips and rejects non-arrays or invalid chip items', () => {
    expect(validateSpirit({ spiritType: 'Irish Whiskey', glance: ['Smooth', 'Vollmundig'] }).valid).toBe(true);

    const emptyChip = validateSpirit({ spiritType: 'Irish Whiskey', glance: [''] });
    expect(emptyChip.valid).toBe(false);
    expect(emptyChip.errors.glance).toBeDefined();

    const oversizedChip = validateSpirit({ spiritType: 'Irish Whiskey', glance: ['A'.repeat(51)] });
    expect(oversizedChip.valid).toBe(false);
    expect(oversizedChip.errors.glance).toBeDefined();

    expect(validateSpirit({ spiritType: 'Bourbon', glance: 'Oily' as unknown as SpiritGlance[] }).valid).toBe(false);
  });

  it('detects invalid tastingAdditions, characteristics, finishCharacter, and barRole', () => {
    expect(validateSpirit({ spiritType: 'Bourbon', tastingAdditions: 'Water' as unknown as string[] }).valid).toBe(false);
    expect(validateSpirit({ spiritType: 'Bourbon', characteristics: 123 as unknown as string[] }).valid).toBe(false);
    expect(validateSpirit({ spiritType: 'Bourbon', finishCharacter: 'Long' as unknown as string[] }).valid).toBe(false);
    expect(validateSpirit({ spiritType: 'Bourbon', barRole: 'NotAnArray' as unknown as string[] }).valid).toBe(false);

    expect(validateSpirit({ spiritType: 'Bourbon', characteristics: [''] }).valid).toBe(false);
    expect(validateSpirit({ spiritType: 'Bourbon', barRole: ['A'.repeat(51)] }).valid).toBe(false);
  });

  it('detects invalid radar profiles (out of bounds or non-object)', () => {
    expect(validateSpirit({ spiritType: 'Bourbon', noseProfile: 'invalid' as unknown as FlavorProfile }).valid).toBe(false);
    expect(validateSpirit({ spiritType: 'Bourbon', tasteProfile: null as unknown as FlavorProfile }).valid).toBe(false);

    expect(validateSpirit({ spiritType: 'Bourbon', noseProfile: { ...DEFAULT_FLAVOR_PROFILE, peaty: 15 } }).valid).toBe(false);
    expect(validateSpirit({ spiritType: 'Bourbon', tasteProfile: { ...DEFAULT_FLAVOR_PROFILE, fruity: -2 } }).valid).toBe(false);
  });

  it('detects invalid images array', () => {
    expect(validateSpirit({ spiritType: 'Bourbon', images: 'photo.jpg' as unknown as string[] }).valid).toBe(false);
  });

  it('detects invalid finishCurves parameter values', () => {
    const invalidFinish = {
      spiritType: 'Japanese Whisky' as const,
      finishCurves: {
        'Peat Smoke': { startTime: -5, peakTime: 4, peakIntensity: 15, endTime: 20 },
      },
    };
    const result = validateSpirit(invalidFinish);
    expect(result.valid).toBe(false);
    expect(result.errors.finishCurves).toBeDefined();
  });

  it('detects invalid ABV values', () => {
    const invalidAbv = {
      spiritType: 'Bourbon' as const,
      abv: 120, // invalid > 100
    };
    const result = validateSpirit(invalidAbv);
    expect(result.valid).toBe(false);
    expect(result.errors.abv).toBeDefined();
  });

  it('detects invalid rating100 score', () => {
    const invalidRating = {
      spiritType: 'Rum' as const,
      rating100: 150, // invalid > 100
    };
    const result = validateSpirit(invalidRating);
    expect(result.valid).toBe(false);
    expect(result.errors.rating100).toBeDefined();
  });

  it('detects invalid age', () => {
    const invalidAge = {
      spiritType: 'Gin' as const,
      age: -5,
    };
    const result = validateSpirit(invalidAge);
    expect(result.valid).toBe(false);
    expect(result.errors.age).toBeDefined();
  });

  it('detects invalid price or currency', () => {
    const invalidPrice = {
      spiritType: 'Single Malt Scotch' as const,
      price: -10,
    };
    expect(validateSpirit(invalidPrice).valid).toBe(false);

    const invalidCurrency = {
      spiritType: 'Single Malt Scotch' as const,
      currency: 'BTC' as unknown as Currency,
    };
    expect(validateSpirit(invalidCurrency).valid).toBe(false);
  });

  it('detects string length boundary violations', () => {
    const oversizedDistillery = {
      spiritType: 'Single Malt Scotch' as const,
      distillery: 'A'.repeat(151),
    };
    const result = validateSpirit(oversizedDistillery);
    expect(result.valid).toBe(false);
    expect(result.errors.distillery).toBeDefined();

    const oversizedBottler = {
      spiritType: 'Single Malt Scotch' as const,
      bottler: 'B'.repeat(151),
    };
    const bottlerResult = validateSpirit(oversizedBottler);
    expect(bottlerResult.valid).toBe(false);
    expect(bottlerResult.errors.bottler).toBeDefined();

    const validBottler = {
      spiritType: 'Single Malt Scotch' as const,
      bottler: 'Signatory Vintage',
    };
    expect(validateSpirit(validBottler).valid).toBe(true);
  });

  it('validates with isValidSpiritData guard', () => {
    expect(isValidSpiritData(null)).toBe(false);
    expect(isValidSpiritData({})).toBe(false);
    expect(isValidSpiritData({ id: '1', name: 'Whisky' })).toBe(false);
    expect(isValidSpiritData({ id: '1', name: 'Whisky', spiritType: '' })).toBe(false);
    expect(isValidSpiritData({ id: '1', name: 'Whisky', spiritType: 'A'.repeat(151) })).toBe(false);
  });

  describe('parseSafeTimestamp', () => {
    it('parses valid ISO dates and returns 0 instead of NaN for missing or invalid dates', () => {
      expect(parseSafeTimestamp('2026-08-16T12:00:00.000Z')).toBe(Date.parse('2026-08-16T12:00:00.000Z'));
      expect(parseSafeTimestamp(undefined)).toBe(0);
      expect(parseSafeTimestamp('')).toBe(0);
      expect(parseSafeTimestamp('not-a-date')).toBe(0);
      expect(parseSafeTimestamp('15.01.2026')).toBe(0);
    });
  });

  describe('normalizeLegacySpirit', () => {
    it('repairs legacy string glance while preserving existing new-<timestamp> ID', () => {
      const legacyAlphaSpirit = {
        id: 'new-1734567890123',
        journalId: 'default-compendium',
        spiritType: 'Single Malt Scotch',
        name: 'Ardbeg 10',
        glance: 'Smooth',
        colour: 'Gold',
        dateTasted: '2026-01-10',
      };

      const { normalized, repaired } = normalizeLegacySpirit(legacyAlphaSpirit, {
        fillMissingTimestamps: true,
        bumpUpdatedAtOnRepair: true,
        nowIso: '2026-12-24T22:00:00.000Z',
      });

      expect(repaired).toBe(true);
      expect(isValidSpiritData(normalized)).toBe(true);
      const spirit = normalized as Record<string, unknown>;
      expect(spirit.id).toBe('new-1734567890123');
      expect(spirit.glance).toEqual(['Smooth']);
      expect(spirit.updatedAt).toBe('2026-12-24T22:00:00.000Z');
      expect(spirit.createdAt).toBe('2026-01-10T00:00:00.000Z');
    });

    it('assigns UUID only when id is missing and assignMissingId is true', () => {
      const noIdSpirit = {
        spiritType: 'Bourbon',
        name: 'Buffalo Trace',
      };

      const withoutAssign = normalizeLegacySpirit(noIdSpirit);
      expect(isValidSpiritData(withoutAssign.normalized)).toBe(false);

      const withAssign = normalizeLegacySpirit(noIdSpirit, { assignMissingId: true });
      expect(withAssign.repaired).toBe(true);
      expect(isValidSpiritData(withAssign.normalized)).toBe(true);
      expect(typeof (withAssign.normalized as Record<string, unknown>).id).toBe('string');
      expect(((withAssign.normalized as Record<string, unknown>).id as string).length).toBeGreaterThan(10);
    });

    it('re-homes orphaned or missing journalId to fallbackJournalId', () => {
      const orphaned = {
        id: 'new-999',
        journalId: 'deleted-journal-id',
        spiritType: 'Single Malt Scotch',
        name: 'Talisker 10',
      };

      const { normalized, repaired } = normalizeLegacySpirit(orphaned, {
        fallbackJournalId: 'default-compendium',
        validJournalIds: new Set(['default-compendium']),
      });

      expect(repaired).toBe(true);
      expect((normalized as Record<string, unknown>).journalId).toBe('default-compendium');
    });

    it('does not bump updatedAt on clean records that only lack updatedAt', () => {
      const cleanOldNote = {
        id: 'new-1734567890999',
        journalId: 'default-compendium',
        spiritType: 'Single Malt Scotch',
        name: 'Springbank 10',
        glance: ['Oily'],
        dateTasted: '2026-01-15',
      };

      const { normalized, repaired } = normalizeLegacySpirit(cleanOldNote, {
        fillMissingTimestamps: true,
        bumpUpdatedAtOnRepair: true,
        nowIso: '2026-12-24T22:00:00.000Z',
      });

      expect(repaired).toBe(false);
      expect((normalized as Record<string, unknown>).updatedAt).toBe('2026-01-15T00:00:00.000Z');
    });

    it('leaves primitives and arrays untouched so rogue files stay rejected', () => {
      expect(normalizeLegacySpirit(null)).toEqual({ normalized: null, repaired: false });
      expect(normalizeLegacySpirit('hello')).toEqual({ normalized: 'hello', repaired: false });
      expect(normalizeLegacySpirit([1, 2, 3])).toEqual({ normalized: [1, 2, 3], repaired: false });
    });
  });
});
