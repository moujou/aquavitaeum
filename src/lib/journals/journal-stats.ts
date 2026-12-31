import { Journal, Spirit } from '@/types/spirit.types';
import { DEFAULT_JOURNAL_ID } from '@/data/radar-dimensions';
import { formatSpiritDisplayName } from '@/lib/spirit-utils';
import { parseSafeTimestamp } from '@/lib/schemas/spirit.schema';
import { getCategoryByDescriptorId, getFlavorColor } from '@/lib/taxonomy/flavor-taxonomy-service';

export interface TopDramItem {
  name: string;
  rating: number;
}

export interface TopFlavorItem {
  name: string;
  emoji: string;
  color?: string;
}

export interface RecentSpiritItem {
  name: string;
  date?: string | null;
  rating?: number;
}

export interface JournalWithStats extends Journal {
  bottleCount: number;
  averageRating: number;
  latestTastedDate: string | null;
  lastActivityAt?: string;
  latestSpiritName?: string | null;
  recentSpirits?: RecentSpiritItem[];
  topScore?: number;
  recentImages: string[];
  topDram?: TopDramItem | null;
  topDrams?: TopDramItem[];
  topFlavors?: TopFlavorItem[];
  distilleriesSummary?: string;
  distilleryCount?: number;
  regionsSummary?: string;
  regionCount?: number;
}

/**
 * Pure O(J + S) stats aggregator grouping all spirits by `journalId` in a single pass
 * (eliminates the previous N+1 IndexedDB queries per journal).
 */
export function computeJournalsWithStats(
  allJournals: Journal[],
  allSpirits: Spirit[]
): JournalWithStats[] {
  const spiritsByJournal = new Map<string, Spirit[]>();
  for (const spirit of allSpirits) {
    const bucket = spiritsByJournal.get(spirit.journalId);
    if (bucket) {
      bucket.push(spirit);
    } else {
      spiritsByJournal.set(spirit.journalId, [spirit]);
    }
  }

  const journalsStats: JournalWithStats[] = allJournals.map((journal) => {
    const spirits = spiritsByJournal.get(journal.id) ?? [];
    const bottleCount = spirits.length;

    const averageRating =
      bottleCount > 0
        ? Math.round(spirits.reduce((acc, s) => acc + s.rating100, 0) / bottleCount)
        : 0;

    const latestTastedDate = spirits.reduce<string | null>((latest, s) => {
      if (!s.dateTasted) return latest;
      if (!latest) return s.dateTasted;
      return s.dateTasted > latest ? s.dateTasted : latest;
    }, null);

    const journalMetaMs = parseSafeTimestamp(journal.updatedAt || journal.createdAt);
    const latestSpiritMs = spirits.reduce<number>((maxMs, s) => {
      const spiritMs = parseSafeTimestamp(s.updatedAt || s.createdAt || s.dateTasted);
      return spiritMs > maxMs ? spiritMs : maxMs;
    }, 0);
    const lastActivityMs = Math.max(journalMetaMs, latestSpiritMs);
    const lastActivityAt =
      lastActivityMs > 0
        ? new Date(lastActivityMs).toISOString()
        : journal.updatedAt || journal.createdAt;

    const sortedSpirits = [...spirits].sort((a, b) =>
      (b.dateTasted || '').localeCompare(a.dateTasted || '')
    );
    const recentImages = sortedSpirits
      .map((s) => s.thumbnailImage || (s.images && s.images[0]))
      .filter((img): img is string => !!img)
      .slice(0, 3);

    const recentSpirits: RecentSpiritItem[] = sortedSpirits.slice(0, 3).map((s) => ({
      name: formatSpiritDisplayName(s),
      date: s.dateTasted || null,
      rating: s.rating100,
    }));

    const latestSpiritName = recentSpirits.length > 0 ? recentSpirits[0].name : null;

    const ratedSpirits = spirits
      .filter((s) => s.rating100 && s.rating100 > 0)
      .sort((a, b) => (b.rating100 || 0) - (a.rating100 || 0));

    const topScore = ratedSpirits.length > 0 ? ratedSpirits[0].rating100 || 0 : 0;

    const topDrams: TopDramItem[] = ratedSpirits.slice(0, 3).map((s) => ({
      name: formatSpiritDisplayName(s),
      rating: s.rating100,
    }));

    const topDram = topDrams.length > 0 ? topDrams[0] : null;

    const uniqueDistilleries = Array.from(
      new Set(
        spirits.map((s) => s.distillery).filter((d): d is string => !!d && d.trim().length > 0)
      )
    );
    const distilleryCount = uniqueDistilleries.length;
    const distilleriesSummary =
      uniqueDistilleries.length > 0
        ? uniqueDistilleries.slice(0, 3).join(' · ') +
          (uniqueDistilleries.length > 3 ? ` +${uniqueDistilleries.length - 3}` : '')
        : undefined;

    const uniqueRegions = Array.from(
      new Set(spirits.map((s) => s.region).filter((r): r is string => !!r && r.trim().length > 0))
    );
    const regionCount = uniqueRegions.length;
    const regionsSummary =
      uniqueRegions.length > 0
        ? uniqueRegions.slice(0, 3).join(' · ') +
          (uniqueRegions.length > 3 ? ` +${uniqueRegions.length - 3}` : '')
        : undefined;

    const tagCounts: Record<string, number> = {};
    for (const s of spirits) {
      const uniqueTags = new Set([
        ...(s.flavorTags || []),
        ...(s.noseFlavorTags || []),
        ...(s.tasteFlavorTags || []),
      ]);
      for (const tag of uniqueTags) {
        if (tag && tag.trim()) {
          tagCounts[tag] = (tagCounts[tag] || 0) + 1;
        }
      }
    }

    const topFlavorNames = Object.entries(tagCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([tag]) => tag);

    const topFlavors: TopFlavorItem[] = topFlavorNames.map((tag) => {
      const cat = getCategoryByDescriptorId(tag);
      return {
        name: tag,
        emoji: cat?.emoji || '🌿',
        color: getFlavorColor(tag),
      };
    });

    return {
      ...journal,
      bottleCount,
      averageRating,
      latestTastedDate,
      lastActivityAt,
      latestSpiritName,
      recentSpirits,
      topScore,
      recentImages,
      topDram,
      topDrams,
      topFlavors,
      distilleriesSummary,
      distilleryCount,
      regionsSummary,
      regionCount,
    };
  });

  journalsStats.sort((a, b) => {
    if (a.id === DEFAULT_JOURNAL_ID) return -1;
    if (b.id === DEFAULT_JOURNAL_ID) return 1;
    return b.createdAt.localeCompare(a.createdAt);
  });

  return journalsStats;
}
