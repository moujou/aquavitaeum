import { describe, it, expect } from 'vitest';
import {
  isValidAbv,
  deduplicateTags,
  generateUuid,
  createBlankSpirit,
  formatDateByLanguage,
  parseDateInputToIso,
  calculateAgeFromDates,
  formatSpiritDisplayName,
  formatSpiritProvenance,
  formatCombinedScanNotes,
  buildInitialFinishCurves,
} from '../spirit-utils';
import { MOCK_SPIRITS } from '@/test/fixtures/mock-spirits';

describe('Spirit Utilities', () => {
  describe('generateUuid', () => {
    it('generates standard 36-character RFC4122 v4 UUIDs', () => {
      const uuid1 = generateUuid();
      const uuid2 = generateUuid();
      expect(uuid1).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
      expect(uuid2).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
      expect(uuid1).not.toBe(uuid2);
    });
  });

  describe('createBlankSpirit', () => {
    it('initializes a new spirit object with default attributes, UUID and ISO timestamps', () => {
      const blank = createBlankSpirit();
      expect(blank.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
      expect(blank.spiritType).toBe('Single Malt Scotch');
      expect(blank.name).toBe('');
      expect(blank.distillery).toBe('');
      expect(blank.bottler).toBe('');
      expect(blank.isCaskStrength).toBe(false);
      expect(blank.addedColour).toBe(false);
      expect(blank.chillFiltered).toBe(false);
      expect(blank.addedWater).toBe(false);
      expect(blank.onTheRocks).toBe(false);
      expect(blank.withChocolate).toBe(false);
      expect(blank.currency).toBe('€');
      expect(blank.createdAt).toBeDefined();
      expect(blank.updatedAt).toBeDefined();
    });
  });

  describe('formatSpiritDisplayName', () => {
    it('prioritizes spirit name, falling back to distillery, bottler, or Unnamed Spirit', () => {
      expect(formatSpiritDisplayName({ name: 'Quarter Cask', distillery: 'Laphroaig' })).toBe('Quarter Cask');
      expect(formatSpiritDisplayName({ name: '', distillery: 'Laphroaig' })).toBe('Laphroaig');
      expect(formatSpiritDisplayName({ name: '', distillery: '', bottler: 'Signatory Vintage' })).toBe('Signatory Vintage');
      expect(formatSpiritDisplayName({ name: '', distillery: '', bottler: '' })).toBe('Unnamed Spirit');
    });
  });

  describe('formatSpiritProvenance', () => {
    it('formats distillery, bottler, and region without duplicates', () => {
      expect(
        formatSpiritProvenance({
          distillery: 'Caol Ila',
          bottler: 'Signatory Vintage',
          region: 'Islay, Scotland',
        })
      ).toBe('Caol Ila · Signatory Vintage · Islay, Scotland');

      expect(
        formatSpiritProvenance({
          distillery: 'Laphroaig',
          bottler: 'Laphroaig',
          region: 'Islay, Scotland',
        })
      ).toBe('Laphroaig · Islay, Scotland');

      expect(
        formatSpiritProvenance({
          distillery: 'Laphroaig',
          region: 'Islay, Scotland',
        })
      ).toBe('Laphroaig · Islay, Scotland');

      expect(
        formatSpiritProvenance({
          bottler: 'Gordon & MacPhail',
          region: 'Speyside',
        })
      ).toBe('Gordon & MacPhail · Speyside');

      expect(formatSpiritProvenance({})).toBe('');
    });
  });

  describe('isValidAbv', () => {
    it('returns true for valid ABV values between 0 and 100', () => {
      expect(isValidAbv(40.0)).toBe(true);
      expect(isValidAbv(0)).toBe(true);
      expect(isValidAbv(100)).toBe(true);
      expect(isValidAbv(58.2)).toBe(true);
    });

    it('returns false for invalid ABV values', () => {
      expect(isValidAbv(-5)).toBe(false);
      expect(isValidAbv(105)).toBe(false);
      expect(isValidAbv(NaN)).toBe(false);
    });
  });

  describe('deduplicateTags', () => {
    it('trims whitespace and removes duplicate tags', () => {
      const rawTags = [' Peat Smoke ', 'Peat Smoke', 'Vanilla', ' Vanilla '];
      expect(deduplicateTags(rawTags)).toEqual(['Peat Smoke', 'Vanilla']);
    });

    it('filters out empty strings', () => {
      const rawTags = ['Oak', '', '  ', 'Citrus'];
      expect(deduplicateTags(rawTags)).toEqual(['Oak', 'Citrus']);
    });

    it('returns an empty array when given non-array inputs', () => {
      expect(deduplicateTags(null as unknown as string[])).toEqual([]);
      expect(deduplicateTags(undefined as unknown as string[])).toEqual([]);
    });
  });

  describe('formatDateByLanguage', () => {
    it('formats ISO dates correctly according to language setting', () => {
      expect(formatDateByLanguage('2026-08-04', 'DE')).toBe('04.08.2026');
      expect(formatDateByLanguage('2026-08-04', 'EN')).toBe('08/04/2026');
      expect(formatDateByLanguage('2026-01-01', 'DE')).toBe('01.01.2026');
      expect(formatDateByLanguage('2026-12-31', 'EN')).toBe('12/31/2026');
    });

    it('handles empty or malformed date strings gracefully', () => {
      expect(formatDateByLanguage('')).toBe('');
      expect(formatDateByLanguage(undefined)).toBe('');
      expect(formatDateByLanguage('invalid-date')).toBe('invalid-date');
    });
  });

  describe('parseDateInputToIso', () => {
    it('parses German DD.MM.YYYY input strings into ISO YYYY-MM-DD', () => {
      expect(parseDateInputToIso('04.08.2026', 'DE')).toBe('2026-08-04');
      expect(parseDateInputToIso('4.8.2026', 'DE')).toBe('2026-08-04');
    });

    it('parses English MM/DD/YYYY input strings into ISO YYYY-MM-DD', () => {
      expect(parseDateInputToIso('08/04/2026', 'EN')).toBe('2026-08-04');
      expect(parseDateInputToIso('8/4/2026', 'EN')).toBe('2026-08-04');
    });

    it('accepts existing YYYY-MM-DD ISO strings directly', () => {
      expect(parseDateInputToIso('2026-08-04', 'DE')).toBe('2026-08-04');
      expect(parseDateInputToIso('2026-08-04', 'EN')).toBe('2026-08-04');
    });

    it('returns null for invalid date inputs', () => {
      expect(parseDateInputToIso('invalid', 'DE')).toBeNull();
      expect(parseDateInputToIso('99.99.9999', 'DE')).toBeNull();
      expect(parseDateInputToIso('', 'EN')).toBeNull();
    });
  });

  describe('calculateAgeFromDates', () => {
    it('calculates age from 4-digit vintage years', () => {
      expect(calculateAgeFromDates('1996', '2021')).toBe(25);
      expect(calculateAgeFromDates('2010', '2022')).toBe(12);
    });

    it('calculates exact age from full German date strings', () => {
      expect(calculateAgeFromDates('15.03.1996', '20.03.2021')).toBe(25);
      expect(calculateAgeFromDates('15.03.1996', '10.03.2021')).toBe(24);
    });

    it('calculates exact age from ISO date strings', () => {
      expect(calculateAgeFromDates('1996-03-15', '2021-03-20')).toBe(25);
      expect(calculateAgeFromDates('1996-03-15', '2021-03-10')).toBe(24);
    });

    it('returns null for missing, inverted, or invalid dates', () => {
      expect(calculateAgeFromDates(undefined, '2021')).toBeNull();
      expect(calculateAgeFromDates('2021', '1996')).toBeNull();
      expect(calculateAgeFromDates('invalid', 'dates')).toBeNull();
    });
  });

  describe('Integration with MOCK_SPIRITS dataset', () => {
    it('validates that all mock spirits have valid ABVs', () => {
      MOCK_SPIRITS.forEach((spirit) => {
        expect(isValidAbv(spirit.abv)).toBe(true);
      });
    });

    it('validates that all mock spirits have non-empty, deduplicated flavor tags', () => {
      MOCK_SPIRITS.forEach((spirit) => {
        const cleaned = deduplicateTags(spirit.flavorTags);
        expect(cleaned.length).toBeGreaterThan(0);
        expect(cleaned).toEqual(spirit.flavorTags);
      });
    });

    it('validates that all mock spirits have finish notes properties', () => {
      MOCK_SPIRITS.forEach((spirit) => {
        expect(typeof spirit.finishNotes).toBe('string');
        expect(spirit.finishNotes.length).toBeGreaterThan(0);
      });
    });
  });

  describe('formatCombinedScanNotes & buildInitialFinishCurves', () => {
    it('combines nose, palate, and finish prose cleanly in DE and EN while preserving plain finishNotes when nose/taste absent', () => {
      expect(formatCombinedScanNotes({ finishNotes: 'Warm oak and ginger' })).toBe(
        'Warm oak and ginger'
      );

      const combinedDe = formatCombinedScanNotes(
        {
          noseNotes: 'Kräftiger Torfrauch und Rosinen.',
          tasteNotes: 'Öliger Sherry und dunkle Schokolade.',
          finishNotes: 'Sehr lang und wärmend.',
        },
        'DE'
      );
      expect(combinedDe).toBe(
        'Nase: Kräftiger Torfrauch und Rosinen.\n\nGeschmack: Öliger Sherry und dunkle Schokolade.\n\nAbgang: Sehr lang und wärmend.'
      );

      const combinedEn = formatCombinedScanNotes(
        {
          noseNotes: 'Peat smoke and raisins.',
          tasteNotes: 'Oily sherry and dark chocolate.',
          finishNotes: 'Very long and warming.',
        },
        'EN'
      );
      expect(combinedEn).toBe(
        'Nose: Peat smoke and raisins.\n\nPalate: Oily sherry and dark chocolate.\n\nFinish: Very long and warming.'
      );
    });

    it('derives schema-valid initial finish curves from top palate tags and finishDuration', () => {
      const curves = buildInitialFinishCurves({
        suggestedTasteTags: ['Sherry', 'Rauch', 'Schokolade', 'Eiche', 'Pfeffer'],
        tasteTagIntensities: { Sherry: 8, Rauch: 9, Schokolade: 7, Eiche: 6, Pfeffer: 4 },
        finishDuration: 'Very Long',
      });

      expect(curves).toBeDefined();
      const entries = Object.entries(curves!);
      expect(entries).toHaveLength(4);
      expect(entries[0][0]).toBe('Rauch'); // highest intensity first
      for (const [, c] of entries) {
        expect(c.startTime).toBeGreaterThanOrEqual(0);
        expect(c.startTime).toBeLessThanOrEqual(30);
        expect(c.peakTime).toBeGreaterThanOrEqual(0);
        expect(c.peakTime).toBeLessThanOrEqual(30);
        expect(c.endTime).toBeGreaterThanOrEqual(0);
        expect(c.endTime).toBeLessThanOrEqual(60);
        expect(c.peakIntensity).toBeGreaterThanOrEqual(1);
        expect(c.peakIntensity).toBeLessThanOrEqual(10);
      }
    });
  });
});
