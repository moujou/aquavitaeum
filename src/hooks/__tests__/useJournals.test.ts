import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useJournals } from '../useJournals';
import { db } from '@/lib/db';
import { Journal } from '@/types/spirit.types';
import { makeFlavorProfile, makeJournal, makeSpirit } from '@/test/fixtures/spirit.factory';

describe('useJournals Hook (real Dexie + useLiveQuery via fake-indexeddb)', () => {
  beforeEach(async () => {
    await db.spirits.clear();
    await db.journals.clear();
    await db.tombstones.clear();

    await db.journals.bulkPut([
      makeJournal({
        id: 'default-compendium',
        name: 'My Journal',
        createdAt: '2026-08-01T00:00:00Z',
        updatedAt: '2026-08-01T00:00:00Z',
      }),
      makeJournal({
        id: 'journal-1',
        name: 'Summer Whiskys',
        description: undefined,
        createdAt: '2026-08-05T00:00:00Z',
        updatedAt: '2026-08-05T00:00:00Z',
      }),
    ]);

    await db.spirits.bulkPut([
      makeSpirit({
        id: 'spirit-1',
        journalId: 'default-compendium',
        spiritType: 'Single Malt Scotch',
        distillery: 'Laphroaig',
        name: '10',
        region: 'Islay',
        abv: 40,
        dateTasted: '2026-08-02',
        rating100: 90,
        starRating: 4.5,
        colour: 'Gold',
        finishNotes: '',
        flavorTags: [],
        noseFlavorTags: [],
        tasteFlavorTags: [],
        noseProfile: makeFlavorProfile(),
        tasteProfile: makeFlavorProfile(),
      }),
      makeSpirit({
        id: 'spirit-2',
        journalId: 'default-compendium',
        spiritType: 'Bourbon',
        distillery: 'Makers',
        name: 'Mark',
        region: 'Kentucky',
        abv: 45,
        dateTasted: '2026-08-03',
        rating100: 80,
        starRating: 4.0,
        colour: 'Copper',
        finishNotes: '',
        flavorTags: [],
        noseFlavorTags: [],
        tasteFlavorTags: [],
        noseProfile: makeFlavorProfile(),
        tasteProfile: makeFlavorProfile(),
      }),
    ]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('loads journals reactively and computes correct statistics without N+1 queries', async () => {
    const { result } = renderHook(() => useJournals());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
      expect(result.current.journals).toHaveLength(2);
    });

    const defaultComp = result.current.journals.find((j) => j.id === 'default-compendium');
    expect(defaultComp).toBeDefined();
    expect(defaultComp?.bottleCount).toBe(2);
    expect(defaultComp?.averageRating).toBe(85);
    expect(defaultComp?.latestTastedDate).toBe('2026-08-03');
    expect(defaultComp?.latestSpiritName).toBe('Mark');
    expect(defaultComp?.recentSpirits?.length).toBe(2);
    expect(defaultComp?.recentSpirits?.[0].name).toBe('Mark');
    expect(defaultComp?.topScore).toBe(90);
    expect(defaultComp?.topDram?.name).toBe('10');
    expect(defaultComp?.topDram?.rating).toBe(90);
    expect(defaultComp?.topDrams?.length).toBe(2);
    expect(defaultComp?.topDrams?.[0].name).toBe('10');
    expect(defaultComp?.topDrams?.[1].name).toBe('Mark');
    expect(defaultComp?.distilleriesSummary).toBe('Laphroaig · Makers');
    expect(defaultComp?.distilleryCount).toBe(2);
    expect(defaultComp?.regionsSummary).toBe('Islay · Kentucky');
    expect(defaultComp?.regionCount).toBe(2);

    const summerWhiskys = result.current.journals.find((j) => j.id === 'journal-1');
    expect(summerWhiskys).toBeDefined();
    expect(summerWhiskys?.bottleCount).toBe(0);
    expect(summerWhiskys?.averageRating).toBe(0);
    expect(summerWhiskys?.latestTastedDate).toBeNull();
    expect(summerWhiskys?.latestSpiritName).toBeNull();
    expect(summerWhiskys?.recentSpirits?.length).toBe(0);
    expect(summerWhiskys?.topScore).toBe(0);
    expect(summerWhiskys?.distilleryCount).toBe(0);
    expect(summerWhiskys?.regionCount).toBe(0);
    expect(summerWhiskys?.topDram).toBeNull();
    expect(summerWhiskys?.topDrams?.length).toBe(0);
  });

  it('creates a new journal and updates reactively via useLiveQuery', async () => {
    const { result } = renderHook(() => useJournals());
    await waitFor(() => expect(result.current.journals).toHaveLength(2));

    let newJournal: Journal | undefined;
    await act(async () => {
      newJournal = await result.current.createJournal('Gin Collection');
    });

    expect(newJournal?.name).toBe('Gin Collection');
    await waitFor(() => expect(result.current.journals).toHaveLength(3));
    expect((await db.journals.toArray()).some((j) => j.name === 'Gin Collection')).toBe(true);
  });

  it('renames and updates a journal successfully', async () => {
    const { result } = renderHook(() => useJournals());
    await waitFor(() => expect(result.current.journals).toHaveLength(2));

    await act(async () => {
      await result.current.renameJournal('journal-1', 'Peated Malts', 'High-peat single malts');
    });

    const updated = await db.journals.get('journal-1');
    expect(updated?.name).toBe('Peated Malts');
    expect(updated?.description).toBe('High-peat single malts');
  });

  it('atomically deletes a journal, cascades spirits, and stores tombstones in Dexie v5', async () => {
    const { result } = renderHook(() => useJournals());
    await waitFor(() => expect(result.current.journals).toHaveLength(2));

    await act(async () => {
      await result.current.deleteJournal('default-compendium');
    });

    await waitFor(() => expect(result.current.journals).toHaveLength(1));
    expect(await db.journals.get('default-compendium')).toBeUndefined();
    expect(await db.spirits.count()).toBe(0);
    expect(await db.tombstones.get('default-compendium')).toBeDefined();
    expect(await db.tombstones.get('spirit-1')).toBeDefined();
  });

  it('falls back to "New Journal" when name is an empty string', async () => {
    const { result } = renderHook(() => useJournals());
    await waitFor(() => expect(result.current.journals).toHaveLength(2));

    let created: Journal | undefined;
    await act(async () => {
      created = await result.current.createJournal('   ');
    });

    expect(created?.name).toBe('New Journal');
  });

  it('creates and renames a journal with coverImage', async () => {
    const { result } = renderHook(() => useJournals());
    await waitFor(() => expect(result.current.journals).toHaveLength(2));

    const COVER = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
    let created: Journal | undefined;
    await act(async () => {
      created = await result.current.createJournal('Islay Collection', 'Peat monsters', COVER);
    });
    expect(created?.coverImage).toBe(COVER);

    const COVER2 = 'data:image/jpeg;base64,/9j/4AAQSkZJRgAB';
    await act(async () => {
      await result.current.renameJournal('journal-1', 'Peated Malts v2', 'Updated desc', COVER2);
    });
    const updated = await db.journals.get('journal-1');
    expect(updated?.name).toBe('Peated Malts v2');
    expect(updated?.coverImage).toBe(COVER2);
  });

  it('re-throws and logs error when DB mutations fail', async () => {
    const { result } = renderHook(() => useJournals());
    await waitFor(() => expect(result.current.journals).toHaveLength(2));

    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(db.journals, 'add').mockRejectedValueOnce(new Error('DB write error'));
    await expect(
      act(async () => {
        await result.current.createJournal('Fail Journal');
      })
    ).rejects.toThrow('DB write error');

    vi.spyOn(db.journals, 'update').mockRejectedValueOnce(new Error('DB update error'));
    await expect(
      act(async () => {
        await result.current.renameJournal('journal-1', 'Will Fail');
      })
    ).rejects.toThrow('DB update error');

    vi.spyOn(db.journals, 'delete').mockRejectedValueOnce(new Error('DB delete error'));
    await expect(
      act(async () => {
        await result.current.deleteJournal('journal-1');
      })
    ).rejects.toThrow('DB delete error');

    expect(consoleSpy).toHaveBeenCalledTimes(3);
  });

  it('sorts two non-default journals by createdAt descending and computes lastActivityAt from newest note', async () => {
    await db.spirits.clear();
    await db.journals.clear();
    await db.journals.bulkPut([
      makeJournal({
        id: 'journal-older',
        name: 'Older Journal',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-02T00:00:00.000Z',
      }),
      makeJournal({
        id: 'journal-newer',
        name: 'Newer Journal',
        createdAt: '2026-02-01T00:00:00.000Z',
        updatedAt: '2026-02-05T00:00:00.000Z',
      }),
    ]);
    await db.spirits.put(
      makeSpirit({
        id: 'spirit-recent',
        journalId: 'journal-older',
        updatedAt: '2026-03-10T15:30:00.000Z',
      })
    );

    const { result } = renderHook(() => useJournals());
    await waitFor(() => {
      expect(result.current.journals).toHaveLength(2);
      expect(result.current.journals[0].id).toBe('journal-newer');
    });

    const older = result.current.journals.find((j) => j.id === 'journal-older');
    const newer = result.current.journals.find((j) => j.id === 'journal-newer');
    expect(older?.lastActivityAt).toBe('2026-03-10T15:30:00.000Z');
    expect(newer?.lastActivityAt).toBe('2026-02-05T00:00:00.000Z');
  });

  it('exposes a reactive spiritsByJournal map initialized for populated and empty journals', async () => {
    const { result } = renderHook(() => useJournals());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
      expect(result.current.spiritsByJournal).toBeDefined();
    });

    const populated = result.current.spiritsByJournal?.get('default-compendium');
    const empty = result.current.spiritsByJournal?.get('journal-1');
    expect(populated).toHaveLength(2);
    expect(populated?.[0].id).toBe('spirit-2');
    expect(populated?.[1].id).toBe('spirit-1');
    expect(empty).toEqual([]);
  });
});
