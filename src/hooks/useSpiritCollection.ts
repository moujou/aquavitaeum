import { useState, useCallback, useMemo, useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Spirit, SpiritType } from '@/types/spirit.types';
import type { SpiritApplyMode } from '@/types/scan.types';
import { createBlankSpirit } from '@/lib/spirit-utils';
import { translateColour, translateGlance } from '@/lib/i18n/translations';
import { SpiritAnalysisResult } from '@/services/ai-assistant-service';
import { registerCustomFlavorIfMissing } from '@/lib/taxonomy/flavor-taxonomy-service';
import {
  applyScanResultToSpirit,
  extractScanSuggestedTags,
} from '@/lib/scan/apply-scan-result';
import { db } from '@/lib/db';
import {
  notifyDataMutated,
  DATA_MUTATED_EVENT,
  REMOTE_SYNC_COMPLETED_EVENT,
} from '@/lib/sync-events';
import { removeTombstone } from '@/lib/sync-tombstones';
import { deleteSpiritTransactional } from '@/lib/repositories/spirit-repository';
import { STORAGE_KEYS } from '@/lib/storage-keys';

interface ScopedSpiritsResult {
  journalId: string;
  spirits: Spirit[];
}

export function useSpiritCollection(
  activeJournalId: string | null,
  preloadedSpirits?: Spirit[]
) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pendingNewSpirit, setPendingNewSpirit] = useState<Spirit | null>(null);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<SpiritType | 'All'>('All');
  const [refreshTick, setRefreshTick] = useState(0);

  const hasPreloaded = activeJournalId !== null && preloadedSpirits !== undefined;

  // Reactive Dexie live query scoped to the active journal.
  // Skips redundant IndexedDB disk reads when the root `useJournals` live query
  // already holds the reactive, up-to-date spirit list for this journal in memory.
  // Tags every result with its `journalId` so switching journals never flashes a stale empty list.
  const liveResult = useLiveQuery(async (): Promise<ScopedSpiritsResult | null> => {
    if (!activeJournalId || hasPreloaded) return null;
    try {
      const localSpirits = await db.spirits.where('journalId').equals(activeJournalId).toArray();
      localSpirits.sort((a, b) => (b.dateTasted || '').localeCompare(a.dateTasted || ''));
      return { journalId: activeJournalId, spirits: localSpirits };
    } catch (err) {
      console.warn('Aqua Vitaeum: Failed to load spirits from IndexedDB.', err);
      return { journalId: activeJournalId, spirits: [] };
    }
  }, [activeJournalId, hasPreloaded, refreshTick]);

  // Listen to remote sync completions (useful when tests or external actors trigger events)
  useEffect(() => {
    const bump = () => setRefreshTick((t) => t + 1);
    const onRemoteSync = () => {
      setPendingNewSpirit(null);
      setRefreshTick((t) => t + 1);
    };
    window.addEventListener(DATA_MUTATED_EVENT, bump);
    window.addEventListener(REMOTE_SYNC_COMPLETED_EVENT, onRemoteSync);
    return () => {
      window.removeEventListener(DATA_MUTATED_EVENT, bump);
      window.removeEventListener(REMOTE_SYNC_COMPLETED_EVENT, onRemoteSync);
    };
  }, []);

  const hasLiveForActiveJournal =
    activeJournalId !== null &&
    liveResult !== null &&
    liveResult !== undefined &&
    liveResult.journalId === activeJournalId;

  const baseSpirits = useMemo(() => {
    if (!activeJournalId) return [];
    if (hasPreloaded) return preloadedSpirits;
    if (hasLiveForActiveJournal) return liveResult.spirits;
    return [];
  }, [activeJournalId, hasPreloaded, preloadedSpirits, hasLiveForActiveJournal, liveResult]);

  const effectiveSpirits = useMemo(() => {
    if (
      pendingNewSpirit &&
      pendingNewSpirit.journalId === activeJournalId &&
      !baseSpirits.some((s) => s.id === pendingNewSpirit.id)
    ) {
      return [pendingNewSpirit, ...baseSpirits];
    }
    return baseSpirits;
  }, [baseSpirits, pendingNewSpirit, activeJournalId]);

  const isLoading =
    activeJournalId !== null &&
    !hasPreloaded &&
    !hasLiveForActiveJournal &&
    !pendingNewSpirit;

  // Derive effective selectedId cleanly without redundant setState loops
  const resolvedSelectedId = useMemo(() => {
    if (!activeJournalId || effectiveSpirits.length === 0) return null;
    if (selectedId && effectiveSpirits.some((s) => s.id === selectedId)) {
      return selectedId;
    }
    const stored =
      typeof window !== 'undefined' ? sessionStorage.getItem(STORAGE_KEYS.activeSpiritId) : null;
    if (stored && effectiveSpirits.some((s) => s.id === stored)) {
      return stored;
    }
    return effectiveSpirits[0]?.id ?? null;
  }, [activeJournalId, effectiveSpirits, selectedId]);

  const activeSpirit = useMemo(() => {
    return (
      effectiveSpirits.find((s) => s.id === resolvedSelectedId) ??
      createBlankSpirit(activeJournalId || undefined)
    );
  }, [effectiveSpirits, resolvedSelectedId, activeJournalId]);

  const filteredSpirits = useMemo(() => {
    return effectiveSpirits.filter((s) => {
      const matchesType = typeFilter === 'All' || s.spiritType === typeFilter;
      const q = search.trim().toLowerCase();
      if (!q) return matchesType;

      const glances = Array.isArray(s.glance) ? s.glance : s.glance ? [s.glance] : [];
      const glanceEN = glances.map((g) => g.toLowerCase()).join(' ');
      const glanceDE = glances.map((g) => translateGlance(g, 'DE').toLowerCase()).join(' ');

      const colourEN = s.colour.toLowerCase();
      const colourDE = translateColour(s.colour, 'DE').toLowerCase();

      const tags = (s.flavorTags || []).join(' ').toLowerCase();
      const finishNotes = (s.finishNotes || '').toLowerCase();
      const caskNo = (s.caskNo || '').toLowerCase();

      const matchesSearch =
        s.distillery.toLowerCase().includes(q) ||
        (s.bottler || '').toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.region.toLowerCase().includes(q) ||
        s.spiritType.toLowerCase().includes(q) ||
        glanceEN.includes(q) ||
        glanceDE.includes(q) ||
        colourEN.includes(q) ||
        colourDE.includes(q) ||
        caskNo.includes(q) ||
        finishNotes.includes(q) ||
        tags.includes(q);

      return matchesType && matchesSearch;
    });
  }, [effectiveSpirits, search, typeFilter]);

  const selectSpirit = useCallback((id: string) => {
    setSelectedId(id);
    if (typeof window !== 'undefined') {
      sessionStorage.setItem(STORAGE_KEYS.activeSpiritId, id);
    }
  }, []);

  const handleNewNote = useCallback(async () => {
    if (!activeJournalId) return null;
    const blank = createBlankSpirit(activeJournalId);
    // Synchronously expose the new spirit so React batches selection + view switch into a single flicker-free render
    setPendingNewSpirit(blank);
    setSelectedId(blank.id);
    if (typeof window !== 'undefined') {
      sessionStorage.setItem(STORAGE_KEYS.activeSpiritId, blank.id);
    }
    try {
      await db.spirits.add(blank);
      notifyDataMutated();
      setTimeout(() => {
        setPendingNewSpirit((prev) => (prev?.id === blank.id ? null : prev));
      }, 250);
      return blank.id;
    } catch (err) {
      setPendingNewSpirit((prev) => (prev?.id === blank.id ? null : prev));
      console.error('Aqua Vitaeum: Failed to create new note.', err);
      return null;
    }
  }, [activeJournalId]);

  const handleSave = useCallback(async (updated: Spirit) => {
    try {
      const spiritToSave: Spirit = {
        ...updated,
        updatedAt: new Date().toISOString(),
      };
      await db.spirits.put(spiritToSave);
      removeTombstone(spiritToSave.id);
      setSelectedId(spiritToSave.id);
      if (typeof window !== 'undefined') {
        sessionStorage.setItem(STORAGE_KEYS.activeSpiritId, spiritToSave.id);
      }
      notifyDataMutated();
    } catch (err) {
      console.error('Aqua Vitaeum: Failed to save spirit locally.', err);
      throw err;
    }
  }, []);

  const handleDelete = useCallback(
    async (id: string) => {
      try {
        setPendingNewSpirit((prev) => (prev?.id === id ? null : prev));
        await deleteSpiritTransactional(id);
        const remaining = effectiveSpirits.filter((s) => s.id !== id);
        if (resolvedSelectedId === id) {
          const nextId = remaining[0]?.id ?? null;
          setSelectedId(nextId);
          if (typeof window !== 'undefined') {
            if (nextId) {
              sessionStorage.setItem(STORAGE_KEYS.activeSpiritId, nextId);
            } else {
              sessionStorage.removeItem(STORAGE_KEYS.activeSpiritId);
            }
          }
        }
        notifyDataMutated();
      } catch (err) {
        console.error('Aqua Vitaeum: Failed to delete spirit locally.', err);
        throw err;
      }
    },
    [effectiveSpirits, resolvedSelectedId]
  );

  const handleNewNoteFromScan = useCallback(
    async (
      result: SpiritAnalysisResult,
      uploadedImage?: string,
      mode: SpiritApplyMode = 'facts-only'
    ) => {
      if (!activeJournalId) return null;
      const blank = createBlankSpirit(activeJournalId);

      for (const { tag, dimension } of extractScanSuggestedTags(result, mode)) {
        registerCustomFlavorIfMissing(tag, dimension);
      }

      const newSpirit = applyScanResultToSpirit(blank, result, uploadedImage, mode, {
        isNewNote: true,
      });

      // Synchronously expose the scanned spirit so the transition into TastingCard never flashes the overview list
      setPendingNewSpirit(newSpirit);
      setSelectedId(newSpirit.id);
      if (typeof window !== 'undefined') {
        sessionStorage.setItem(STORAGE_KEYS.activeSpiritId, newSpirit.id);
      }

      try {
        await db.spirits.add(newSpirit);
        notifyDataMutated();
        setTimeout(() => {
          setPendingNewSpirit((prev) => (prev?.id === newSpirit.id ? null : prev));
        }, 250);
        return newSpirit.id;
      } catch (err) {
        setPendingNewSpirit((prev) => (prev?.id === newSpirit.id ? null : prev));
        console.error('Aqua Vitaeum: Failed to create new note from scan.', err);
        return null;
      }
    },
    [activeJournalId]
  );

  return {
    spirits: effectiveSpirits,
    filteredSpirits,
    selectedId: resolvedSelectedId,
    activeSpirit,
    search,
    setSearch,
    typeFilter,
    setTypeFilter,
    isLoading,
    selectSpirit,
    handleNewNote,
    handleNewNoteFromScan,
    handleSave,
    handleDelete,
  };
}
