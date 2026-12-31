import { useCallback, useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Journal } from '@/types/spirit.types';
import { db } from '@/lib/db';
import {
  notifyDataMutated,
  DATA_MUTATED_EVENT,
  REMOTE_SYNC_COMPLETED_EVENT,
} from '@/lib/sync-events';
import { hydrateTombstonesFromDexie, removeTombstone } from '@/lib/sync-tombstones';
import { aromaCatalogStore } from '@/lib/aroma-catalog-store';
import { deleteJournalCascade } from '@/lib/repositories/spirit-repository';
import { generateUuid } from '@/lib/spirit-utils';
import {
  computeJournalsWithStats,
  type JournalWithStats,
  type RecentSpiritItem,
  type TopDramItem,
  type TopFlavorItem,
} from '@/lib/journals/journal-stats';

export type { JournalWithStats, RecentSpiritItem, TopDramItem, TopFlavorItem };

let dexieV5Hydrated = false;

export function useJournals() {
  const [refreshTick, setRefreshTick] = useState(0);

  // Hydrate Dexie v5 tombstones & aroma catalog once per browser session
  useEffect(() => {
    if (dexieV5Hydrated) return;
    dexieV5Hydrated = true;
    void hydrateTombstonesFromDexie();
    void aromaCatalogStore.hydrateFromDexie();
  }, []);

  // Reactive Dexie live query: automatically updates whenever journals or spirits change in IndexedDB
  const liveJournals = useLiveQuery(async () => {
    try {
      const [allJournals, allSpirits] = await Promise.all([
        db.journals.toArray(),
        db.spirits.toArray(),
      ]);
      return computeJournalsWithStats(allJournals, allSpirits);
    } catch (err) {
      console.warn('Aqua Vitaeum: Failed to load journals from IndexedDB.', err);
      return [] as JournalWithStats[];
    }
  }, [refreshTick]);

  // Also re-query when external sync / catalog mutation events fire (e.g. flavor color/emoji changed)
  useEffect(() => {
    const bump = () => setRefreshTick((t) => t + 1);
    window.addEventListener(DATA_MUTATED_EVENT, bump);
    window.addEventListener(REMOTE_SYNC_COMPLETED_EVENT, bump);
    return () => {
      window.removeEventListener(DATA_MUTATED_EVENT, bump);
      window.removeEventListener(REMOTE_SYNC_COMPLETED_EVENT, bump);
    };
  }, []);

  const refreshJournals = useCallback(async () => {
    setRefreshTick((t) => t + 1);
  }, []);

  const createJournal = useCallback(
    async (name: string, description?: string, coverImage?: string, color?: string) => {
      const newJournal: Journal = {
        id: generateUuid(),
        name: name.trim() || 'New Journal',
        description,
        coverImage,
        color,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      try {
        await db.journals.add(newJournal);
        removeTombstone(newJournal.id);
        notifyDataMutated();
        return newJournal;
      } catch (err) {
        console.error('Aqua Vitaeum: Failed to create journal.', err);
        throw err;
      }
    },
    []
  );

  const renameJournal = useCallback(
    async (
      id: string,
      newName: string,
      newDescription?: string,
      newCoverImage?: string,
      newColor?: string
    ) => {
      try {
        await db.journals.update(id, {
          name: newName.trim(),
          description: newDescription !== undefined ? newDescription.trim() : undefined,
          ...(newCoverImage !== undefined && { coverImage: newCoverImage }),
          ...(newColor !== undefined && { color: newColor }),
          updatedAt: new Date().toISOString(),
        });
        removeTombstone(id);
        notifyDataMutated();
      } catch (err) {
        console.error('Aqua Vitaeum: Failed to rename journal.', err);
        throw err;
      }
    },
    []
  );

  const deleteJournal = useCallback(async (id: string) => {
    try {
      await deleteJournalCascade(id);
      notifyDataMutated();
    } catch (err) {
      console.error('Aqua Vitaeum: Failed to delete journal.', err);
      throw err;
    }
  }, []);

  return {
    journals: liveJournals ?? [],
    isLoading: liveJournals === undefined,
    createJournal,
    renameJournal,
    deleteJournal,
    refreshJournals,
  };
}
