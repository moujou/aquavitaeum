'use client';

import { useState, useMemo, useCallback } from 'react';
import type { JournalSortOption } from '@/types/spirit.types';
import type { JournalWithStats } from '@/hooks/useJournals';
import { STORAGE_KEYS } from '@/lib/storage-keys';
import { parseSafeTimestamp } from '@/lib/schemas/spirit.schema';

const VALID_JOURNAL_SORTS: ReadonlySet<string> = new Set<JournalSortOption>([
  'last_updated',
  'bottle_count',
  'rating',
  'name_asc',
  'name_desc',
]);

function readInitialSort(): JournalSortOption {
  if (typeof window === 'undefined') return 'last_updated';
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.journalSort);
    if (saved && VALID_JOURNAL_SORTS.has(saved)) {
      return saved as JournalSortOption;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'last_updated';
}

export function useJournalSort(journals: JournalWithStats[]) {
  const [sortBy, setSortByState] = useState<JournalSortOption>(readInitialSort);

  const setSortBy = useCallback((nextSort: JournalSortOption) => {
    setSortByState(nextSort);
    try {
      localStorage.setItem(STORAGE_KEYS.journalSort, nextSort);
    } catch {
      // Ignore quota / private-mode storage issues
    }
  }, []);

  const sortedJournals = useMemo(() => {
    const list = [...journals];
    switch (sortBy) {
      case 'bottle_count':
        return list.sort((a, b) => (b.bottleCount || 0) - (a.bottleCount || 0));
      case 'rating':
        return list.sort((a, b) => (b.averageRating || 0) - (a.averageRating || 0));
      case 'name_asc':
        return list.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
      case 'name_desc':
        return list.sort((a, b) => b.name.localeCompare(a.name, undefined, { sensitivity: 'base' }));
      case 'last_updated':
      default:
        return list.sort((a, b) => {
          const dateA = parseSafeTimestamp(a.lastActivityAt || a.updatedAt || a.createdAt);
          const dateB = parseSafeTimestamp(b.lastActivityAt || b.updatedAt || b.createdAt);
          return dateB - dateA;
        });
    }
  }, [journals, sortBy]);

  return { sortBy, setSortBy, sortedJournals };
}
