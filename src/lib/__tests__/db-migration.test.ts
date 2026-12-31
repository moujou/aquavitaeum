import Dexie from 'dexie';
import { describe, it, expect, afterEach } from 'vitest';
import { AquaVitaeumDatabase } from '@/lib/db';

const createdDbNames: string[] = [];

function uniqueDbName(prefix: string): string {
  const name = `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  createdDbNames.push(name);
  return name;
}

afterEach(async () => {
  while (createdDbNames.length > 0) {
    const name = createdDbNames.pop()!;
    await Dexie.delete(name);
  }
});

describe('Database Migrations (real IndexedDB via fake-indexeddb)', () => {
  it('upgrades a real v1 database through v2, v3 and v4, creating default journal and repairing legacy spirits', async () => {
    const dbName = uniqueDbName('v1_to_v4_upgrade');

    // 1. Seed a genuine v1 schema database with legacy Alpha-era records
    const v1Db = new Dexie(dbName);
    v1Db.version(1).stores({
      spirits: 'id, spiritType, distillery, name, rating100',
    });
    await v1Db.open();
    await v1Db.table('spirits').bulkAdd([
      {
        id: 'new-1734567890123',
        spiritType: 'Single Malt Scotch',
        distillery: 'Ardbeg',
        name: 'Legacy Ardbeg 10',
        region: 'Islay',
        abv: 46,
        dateTasted: '2026-01-05',
        rating100: 90,
        starRating: 4.5,
        colour: 'Amber',
        glance: 'Smooth', // legacy string glance instead of string[]
        finishNotes: 'Long smoky finish',
        flavorTags: ['Peat Smoke'],
      },
      {
        id: '550e8400-e29b-41d4-a716-446655440000',
        journalId: 'ghost-journal', // orphaned journalId
        spiritType: 'Bourbon',
        distillery: 'Blantons',
        name: 'Modern Blantons',
        region: 'Kentucky',
        abv: 46.5,
        dateTasted: '2026-06-01',
        rating100: 88,
        starRating: 4.4,
        colour: 'Amber',
        glance: ['Oily'],
        finishNotes: 'Warm vanilla',
        flavorTags: ['Vanilla'],
        createdAt: '2026-06-01T10:00:00.000Z',
        updatedAt: '2026-06-02T10:00:00.000Z',
      },
    ]);
    v1Db.close();

    // 2. Open with the real AquaVitaeumDatabase class (runs actual v2, v3, v4 upgrades)
    const upgraded = new AquaVitaeumDatabase(dbName);
    await upgraded.open();

    const journals = await upgraded.journals.toArray();
    expect(journals).toHaveLength(1);
    expect(journals[0].id).toBe('default-compendium');
    expect(journals[0].name).toBe('My Journal');

    const spirits = await upgraded.spirits.toArray();
    expect(spirits).toHaveLength(2);

    const legacy = spirits.find((s) => s.id === 'new-1734567890123');
    expect(legacy).toBeDefined();
    expect(legacy?.journalId).toBe('default-compendium');
    expect(legacy?.glance).toEqual(['Smooth']);
    expect(legacy?.createdAt).toBe('2026-01-05T00:00:00.000Z');
    expect(legacy?.updatedAt).toBeDefined();

    const orphaned = spirits.find((s) => s.id === '550e8400-e29b-41d4-a716-446655440000');
    expect(orphaned).toBeDefined();
    expect(orphaned?.journalId).toBe('default-compendium');
    expect(orphaned?.glance).toEqual(['Oily']);

    // Verify indexed queries work after upgrade
    const byJournal = await upgraded.spirits.where('journalId').equals('default-compendium').toArray();
    expect(byJournal).toHaveLength(2);

    upgraded.close();
  });

  it('v4 upgrade leaves clean modern records untouched and preserves their original updatedAt', async () => {
    const dbName = uniqueDbName('v3_to_v4_clean');

    const v3Db = new Dexie(dbName);
    v3Db.version(3).stores({
      spirits: 'id, journalId, spiritType, distillery, name, rating100',
      journals: 'id, name, createdAt',
    });
    await v3Db.open();
    await v3Db.table('journals').add({
      id: 'my-journal',
      name: 'Peat Shelf',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });
    await v3Db.table('spirits').add({
      id: '550e8400-e29b-41d4-a716-446655440000',
      journalId: 'my-journal',
      spiritType: 'Single Malt Scotch',
      distillery: 'Lagavulin',
      name: '16 Year Old',
      region: 'Islay',
      abv: 43,
      dateTasted: '2026-06-01',
      rating100: 94,
      starRating: 4.8,
      colour: 'Amber',
      glance: ['Creamy'],
      finishNotes: 'Peat and sherry',
      flavorTags: ['Peat Smoke'],
      noseProfile: {
        fruity: 5, floral: 2, spicy: 6, cereal: 4, peaty: 9,
        sulphury: 1, feinty: 4, nutty: 5, woody: 7, winey: 6, chocolate: 5,
      },
      tasteProfile: {
        fruity: 6, floral: 2, spicy: 7, cereal: 4, peaty: 9,
        sulphury: 1, feinty: 4, nutty: 6, woody: 7, winey: 7, chocolate: 6,
      },
      createdAt: '2026-06-01T10:00:00.000Z',
      updatedAt: '2026-06-02T10:00:00.000Z',
    });
    v3Db.close();

    const upgraded = new AquaVitaeumDatabase(dbName);
    await upgraded.open();

    const spirit = await upgraded.spirits.get('550e8400-e29b-41d4-a716-446655440000');
    expect(spirit).toBeDefined();
    expect(spirit?.updatedAt).toBe('2026-06-02T10:00:00.000Z');
    expect(spirit?.journalId).toBe('my-journal');

    upgraded.close();
  });

  it('v5 upgrade idempotently migrates localStorage tombstones and aroma catalog into Dexie tables', async () => {
    const dbName = uniqueDbName('v4_to_v5_storage');

    // Seed v4 DB
    const v4Db = new Dexie(dbName);
    v4Db.version(4).stores({
      spirits: 'id, journalId, spiritType, distillery, name, rating100',
      journals: 'id, name, createdAt',
    });
    await v4Db.open();
    v4Db.close();

    // Seed legacy localStorage entries before opening v5
    localStorage.setItem(
      'aqua-vitaeum-tombstones',
      JSON.stringify({
        'deleted-spirit-1': {
          id: 'deleted-spirit-1',
          type: 'spirit',
          deletedAt: '2026-06-10T10:00:00.000Z',
        },
      })
    );
    localStorage.setItem(
      'aquavitaeum_custom_flavors',
      JSON.stringify([
        {
          id: 'custom_smoked_plum',
          name: 'Smoked Plum',
          emoji: '🍑',
          radarDimension: 'fruity',
          categoryId: 'fruchtig',
        },
      ])
    );

    const upgraded = new AquaVitaeumDatabase(dbName);
    await upgraded.open();

    const migratedTombstone = await upgraded.tombstones.get('deleted-spirit-1');
    expect(migratedTombstone?.type).toBe('spirit');
    expect(migratedTombstone?.deletedAt).toBe('2026-06-10T10:00:00.000Z');

    const migratedCatalog = await upgraded.aromaCatalog.get('primary');
    expect(migratedCatalog?.snapshot.customFlavors).toHaveLength(1);
    expect(migratedCatalog?.snapshot.customFlavors[0].name).toBe('Smoked Plum');

    upgraded.close();
  });
});
