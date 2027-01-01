import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useSpiritCollection } from '../useSpiritCollection';
import { MOCK_SPIRITS } from '@/test/fixtures/mock-spirits';
import { db } from '@/lib/db';
import { SpiritAnalysisResult } from '@/services/ai-assistant-service';

describe('useSpiritCollection Hook (real Dexie + useLiveQuery via fake-indexeddb)', () => {
  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    await db.spirits.clear();
    await db.tombstones.clear();
    await db.spirits.bulkPut(MOCK_SPIRITS);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('initializes with spirits from IndexedDB and sets activeSpirit to newest tasted spirit', async () => {
    const { result } = renderHook(() => useSpiritCollection('default-compendium'));

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
      expect(result.current.spirits).toHaveLength(MOCK_SPIRITS.length);
    });

    const sortedSpirits = [...MOCK_SPIRITS].sort((a, b) => b.dateTasted.localeCompare(a.dateTasted));
    expect(result.current.selectedId).toBe(sortedSpirits[0].id);
    expect(result.current.activeSpirit.id).toBe(sortedSpirits[0].id);
  });

  it('selects a spirit by id correctly', async () => {
    const { result } = renderHook(() => useSpiritCollection('default-compendium'));
    await waitFor(() => expect(result.current.spirits).toHaveLength(MOCK_SPIRITS.length));

    const targetId = MOCK_SPIRITS[1].id;
    act(() => {
      result.current.selectSpirit(targetId);
    });

    expect(result.current.selectedId).toBe(targetId);
    expect(result.current.activeSpirit.id).toBe(targetId);
  });

  it('creates a new blank spirit note reactively', async () => {
    const { result } = renderHook(() => useSpiritCollection('default-compendium'));
    await waitFor(() => expect(result.current.spirits).toHaveLength(MOCK_SPIRITS.length));

    await act(async () => {
      await result.current.handleNewNote();
    });

    await waitFor(() => expect(result.current.spirits).toHaveLength(MOCK_SPIRITS.length + 1));
    expect(result.current.selectedId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    );
  });

  it('creates a new note from scan in full mode without fabricating cask finish when absent', async () => {
    const { result } = renderHook(() => useSpiritCollection('default-compendium'));
    await waitFor(() => expect(result.current.spirits).toHaveLength(MOCK_SPIRITS.length));

    const scanResult: SpiritAnalysisResult = {
      name: 'Macallan 12 Double Cask',
      distillery: 'Macallan',
      region: 'Speyside',
      spiritType: 'Single Malt Scotch',
      abv: 40,
      age: 12,
      caskTypes: ['American & European Oak Oloroso Sherry'],
      suggestedNoseTags: ['Vanilla Custard', 'Candied Orange'],
      suggestedTasteTags: ['Wood Spice', 'Honey'],
      finishNotes: 'Warm oak and ginger',
    };

    let newId: string | null = null;
    await act(async () => {
      newId = await result.current.handleNewNoteFromScan(scanResult, 'bottle_photo.jpg', 'full');
    });

    expect(newId).toBeDefined();
    await waitFor(() => expect(result.current.activeSpirit.name).toBe('Macallan 12 Double Cask'));
    expect(result.current.activeSpirit.distillery).toBe('Macallan');
    expect(result.current.activeSpirit.thumbnailImage).toBe('bottle_photo.jpg');
    expect(result.current.activeSpirit.finishNotes).toBe('Warm oak and ginger');
    expect(result.current.activeSpirit.flavorTags).toContain('Vanilla Custard');
  });

  it('saves an updated spirit note reactively', async () => {
    const { result } = renderHook(() => useSpiritCollection('default-compendium'));
    await waitFor(() => expect(result.current.spirits).toHaveLength(MOCK_SPIRITS.length));

    const updatedSpirit = { ...MOCK_SPIRITS[0], name: 'Updated Laphroaig Name' };
    await act(async () => {
      await result.current.handleSave(updatedSpirit);
    });

    await waitFor(() => expect(result.current.activeSpirit.name).toBe('Updated Laphroaig Name'));
  });

  it('deletes a spirit note atomically with tombstone and auto-selects remaining spirit', async () => {
    const { result } = renderHook(() => useSpiritCollection('default-compendium'));
    await waitFor(() => expect(result.current.spirits).toHaveLength(MOCK_SPIRITS.length));

    const sortedSpirits = [...MOCK_SPIRITS].sort((a, b) => b.dateTasted.localeCompare(a.dateTasted));
    const idToDelete = sortedSpirits[0].id;
    const nextExpectedId = sortedSpirits[1].id;

    await act(async () => {
      await result.current.handleDelete(idToDelete);
    });

    await waitFor(() => {
      expect(result.current.spirits.some((s) => s.id === idToDelete)).toBe(false);
    });
    expect(result.current.selectedId).toBe(nextExpectedId);
    expect(await db.tombstones.get(idToDelete)).toBeDefined();
  });

  it('filters spirits by spiritType', async () => {
    const { result } = renderHook(() => useSpiritCollection('default-compendium'));
    await waitFor(() => expect(result.current.spirits).toHaveLength(MOCK_SPIRITS.length));

    act(() => {
      result.current.setTypeFilter('Bourbon');
    });
    expect(result.current.filteredSpirits.every((s) => s.spiritType === 'Bourbon')).toBe(true);

    act(() => {
      result.current.setTypeFilter('All');
    });
    expect(result.current.filteredSpirits).toHaveLength(MOCK_SPIRITS.length);
  });

  it('filters spirits by search query including German translated attributes', async () => {
    const { result } = renderHook(() => useSpiritCollection('default-compendium'));
    await waitFor(() => expect(result.current.spirits).toHaveLength(MOCK_SPIRITS.length));

    act(() => {
      result.current.setSearch('Lagavulin');
    });
    expect(result.current.filteredSpirits).toHaveLength(1);
    expect(result.current.filteredSpirits[0].distillery).toBe('Lagavulin');

    act(() => {
      result.current.setSearch('Ölig');
    });
    expect(result.current.filteredSpirits.some((s) => s.id === 'laphroaig-10')).toBe(true);
  });

  it('keeps isLoading true synchronously when switching from null to a journal so empty state never flickers', async () => {
    const { result, rerender } = renderHook(
      ({ journalId }: { journalId: string | null }) => useSpiritCollection(journalId),
      { initialProps: { journalId: null as string | null } }
    );

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
      expect(result.current.spirits).toHaveLength(0);
    });

    // Transitioning from overview (null) into a journal must NEVER expose (isLoading: false, spirits: [])
    rerender({ journalId: 'default-compendium' });
    expect(result.current.isLoading).toBe(true);

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
      expect(result.current.spirits).toHaveLength(MOCK_SPIRITS.length);
    });
  });

  it('renders preloaded spirits synchronously on frame 0 without redundant IndexedDB queries', async () => {
    const whereSpy = vi.spyOn(db.spirits, 'where');
    const preloaded = [...MOCK_SPIRITS].sort((a, b) => b.dateTasted.localeCompare(a.dateTasted));

    const { result, rerender } = renderHook(
      ({ journalId, cached }: { journalId: string | null; cached?: typeof preloaded }) =>
        useSpiritCollection(journalId, cached),
      { initialProps: { journalId: null as string | null, cached: undefined as typeof preloaded | undefined } }
    );

    rerender({ journalId: 'default-compendium', cached: preloaded });

    expect(result.current.isLoading).toBe(false);
    expect(result.current.spirits).toHaveLength(MOCK_SPIRITS.length);
    expect(whereSpy).not.toHaveBeenCalled();
  });
});
