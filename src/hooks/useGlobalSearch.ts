import { useMemo, useDeferredValue } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { DEFAULT_JOURNAL_ID } from '@/data/radar-dimensions';
import { SpiritType } from '@/types/spirit.types';
import { JournalWithStats } from '@/hooks/useJournals';
import { useFlavorTaxonomy } from '@/hooks/useFlavorTaxonomy';
import {
  DEFAULT_CATEGORY_COLOR,
  getStoredCustomFlavors,
  isCustomFlavorInCategory,
  RADAR_DIMENSION_COLORS,
} from '@/lib/taxonomy/flavor-taxonomy-service';
import type { Language } from '@/lib/i18n/translations';
import type { AppView } from '@/types/navigation.types';

export interface GlobalSearchJournalHit {
  id: string;
  name: string;
  coverImage?: string;
  recentImages?: string[];
  bottleCount: number;
  averageRating: number;
  description?: string;
}

export interface GlobalSearchSpiritHit {
  id: string;
  name: string;
  distillery: string;
  bottler?: string;
  journalId: string;
  journalName: string;
  thumbnailImage?: string;
  region: string;
  rating100: number;
  spiritType: string;
}

export interface GlobalSearchAromaHit {
  id: string;
  name: string;
  emoji: string;
  color: string;
  categoryName: string;
  categoryEmoji: string;
}

export interface GlobalSearchResults {
  journals: GlobalSearchJournalHit[];
  spirits: GlobalSearchSpiritHit[];
  aromas: GlobalSearchAromaHit[];
}

const EMPTY_RESULTS: GlobalSearchResults = {
  journals: [],
  spirits: [],
  aromas: [],
};

/**
 * Reactive, deferred global search across journals, spirits (Dexie live query), and aromas.
 * Replaces per-keystroke full-table scans inside `GlobalSearch.tsx`.
 */
export function useGlobalSearch(
  rawQuery: string,
  journals: JournalWithStats[],
  language: Language,
  activeView?: AppView,
  globalTypeFilter?: SpiritType | 'All'
): GlobalSearchResults {
  const deferredQuery = useDeferredValue(rawQuery);
  const trimmedQuery = deferredQuery.trim().toLowerCase();
  const isSearchActive = Boolean(trimmedQuery) && activeView !== 'aroma-catalog';

  const effectiveTaxonomy = useFlavorTaxonomy();

  // Only read Dexie spirits when a search query is actually active; reactive to live DB changes
  const allSpirits = useLiveQuery(async () => {
    if (!isSearchActive) return [];
    try {
      return await db.spirits.toArray();
    } catch (err) {
      console.error('Failed to perform global search:', err);
      return [];
    }
  }, [isSearchActive]);

  return useMemo(() => {
    if (!isSearchActive) return EMPTY_RESULTS;

    const matchingJournals: GlobalSearchJournalHit[] = journals
      .filter(
        (j) =>
          j.name.toLowerCase().includes(trimmedQuery) ||
          (j.description && j.description.toLowerCase().includes(trimmedQuery))
      )
      .map((j) => ({
        id: j.id,
        name: j.name,
        coverImage: j.coverImage,
        recentImages: j.recentImages,
        bottleCount: j.bottleCount,
        averageRating: j.averageRating,
        description: j.description,
      }));

    const journalLookup = new Map(journals.map((j) => [j.id, j]));
    const matchingSpirits: GlobalSearchSpiritHit[] = (allSpirits ?? [])
      .filter((s) => {
        const matchesType =
          !globalTypeFilter || globalTypeFilter === 'All' || s.spiritType === globalTypeFilter;
        const matchesText =
          (s.name || '').toLowerCase().includes(trimmedQuery) ||
          (s.distillery || '').toLowerCase().includes(trimmedQuery) ||
          (s.bottler || '').toLowerCase().includes(trimmedQuery) ||
          (s.region || '').toLowerCase().includes(trimmedQuery) ||
          (s.spiritType || '').toLowerCase().includes(trimmedQuery) ||
          (s.noseFlavorTags || []).some((tag) => tag.toLowerCase().includes(trimmedQuery)) ||
          (s.tasteFlavorTags || []).some((tag) => tag.toLowerCase().includes(trimmedQuery)) ||
          (s.flavorTags || []).some((tag) => tag.toLowerCase().includes(trimmedQuery));
        return matchesType && matchesText;
      })
      .map((s) => {
        const journal = journalLookup.get(s.journalId);
        const targetJournalId = s.journalId || (journals[0]?.id ?? DEFAULT_JOURNAL_ID);
        const targetJournalName = journal ? journal.name : (journals[0]?.name ?? 'My Journal');
        return {
          id: s.id,
          name: s.name,
          distillery: s.distillery,
          bottler: s.bottler,
          journalId: targetJournalId,
          journalName: targetJournalName,
          thumbnailImage: s.thumbnailImage,
          region: s.region,
          rating100: s.rating100,
          spiritType: s.spiritType,
        };
      });

    const customFlavors = getStoredCustomFlavors();
    const matchingAromas: GlobalSearchAromaHit[] = [];
    const seenAromaIds = new Set<string>();

    for (const cat of effectiveTaxonomy) {
      const catTitle = cat.name[language] ?? cat.name.EN;
      const catColor =
        cat.color ?? RADAR_DIMENSION_COLORS[cat.radarDimension] ?? DEFAULT_CATEGORY_COLOR;

      for (const cf of customFlavors) {
        if (!isCustomFlavorInCategory(cf, cat) || seenAromaIds.has(cf.id)) continue;
        const matchesCf =
          cf.name.toLowerCase().includes(trimmedQuery) ||
          (cf.description && cf.description.toLowerCase().includes(trimmedQuery));
        if (matchesCf) {
          seenAromaIds.add(cf.id);
          matchingAromas.push({
            id: cf.id,
            name: cf.name,
            emoji: cf.emoji || cat.emoji,
            color: cf.color || catColor,
            categoryName: catTitle,
            categoryEmoji: cat.emoji,
          });
        }
      }

      for (const sub of cat.subcategories) {
        for (const desc of sub.descriptors) {
          if (seenAromaIds.has(desc.id)) continue;
          const matchesDesc =
            desc.name.EN.toLowerCase().includes(trimmedQuery) ||
            desc.name.DE.toLowerCase().includes(trimmedQuery) ||
            desc.id.toLowerCase().includes(trimmedQuery) ||
            (desc.description && desc.description.toLowerCase().includes(trimmedQuery)) ||
            (desc.aliases || []).some((a) => a.toLowerCase().includes(trimmedQuery));
          if (matchesDesc) {
            seenAromaIds.add(desc.id);
            matchingAromas.push({
              id: desc.id,
              name: desc.name[language] ?? desc.name.EN,
              emoji: desc.emoji || cat.emoji,
              color: desc.color || catColor,
              categoryName: catTitle,
              categoryEmoji: cat.emoji,
            });
          }
        }
      }
    }

    matchingAromas.sort((a, b) => {
      const aStarts = a.name.toLowerCase().startsWith(trimmedQuery) ? 0 : 1;
      const bStarts = b.name.toLowerCase().startsWith(trimmedQuery) ? 0 : 1;
      if (aStarts !== bStarts) return aStarts - bStarts;
      return a.name.localeCompare(b.name);
    });

    return {
      journals: matchingJournals,
      spirits: matchingSpirits,
      aromas: matchingAromas.slice(0, 10),
    };
  }, [isSearchActive, journals, allSpirits, globalTypeFilter, trimmedQuery, effectiveTaxonomy, language]);
}
