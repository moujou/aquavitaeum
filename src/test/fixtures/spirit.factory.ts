import type { FlavorProfile, Journal, Spirit } from '@/types/spirit.types';

let sequence = 1;

export function makeFlavorProfile(overrides: Partial<FlavorProfile> = {}): FlavorProfile {
  return {
    fruity: 5,
    floral: 3,
    spicy: 5,
    cereal: 4,
    peaty: 2,
    sulphury: 0,
    feinty: 1,
    nutty: 3,
    woody: 6,
    winey: 4,
    chocolate: 3,
    ...overrides,
  };
}

export function makeJournal(overrides: Partial<Journal> = {}): Journal {
  const idx = sequence++;
  const now = '2026-06-01T12:00:00.000Z';
  return {
    id: `journal-${idx}`,
    name: `Tasting Journal ${idx}`,
    description: 'Curated tasting notes',
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

export function makeSpirit(overrides: Partial<Spirit> = {}): Spirit {
  const idx = sequence++;
  const now = '2026-06-15T12:00:00.000Z';
  return {
    id: `spirit-${idx}`,
    journalId: 'default-compendium',
    spiritType: 'Single Malt Scotch',
    distillery: 'Springbank',
    name: `15 Year Old Batch ${idx}`,
    region: 'Campbeltown',
    age: 15,
    abv: 46.0,
    dateTasted: '2026-06-15',
    rating100: 89,
    starRating: 4.5,
    colour: 'Amber',
    glance: ['Oily'],
    finish: 'Long',
    finishNotes: 'Sherry oak and subtle maritime smoke',
    noseProfile: makeFlavorProfile(),
    tasteProfile: makeFlavorProfile(),
    flavorTags: ['Peat Smoke', 'Dark Chocolate'],
    noseFlavorTags: ['Peat Smoke'],
    tasteFlavorTags: ['Dark Chocolate'],
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}
