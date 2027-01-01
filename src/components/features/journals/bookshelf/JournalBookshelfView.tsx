'use client';

import type { KeyboardEvent, TouchEvent } from 'react';
import { Star, FileText, Edit3, Trash2, CheckCircle2, BookOpen } from 'lucide-react';
import type { JournalWithStats } from '@/hooks/useJournals';
import { cn } from '@/lib/utils';
import { tn } from '@/lib/i18n/translations';
import { useLanguage } from '@/context/LanguageContext';

interface JournalBookshelfViewProps {
  journals: JournalWithStats[];
  selectedIds: Set<string>;
  isSelectMode: boolean;
  editingId: string | null;
  onCardClick: (journalId: string, isEditing: boolean) => void;
  onTouchStart: (e: TouchEvent, journalId: string) => void;
  onTouchEnd: (e: TouchEvent) => void;
  onCancelLongPress: () => void;
  onStartEdit: (journal: JournalWithStats) => void;
  onStartDelete: (journalId: string) => void;
}

/** Book cover colour palette. Colours resolve through theme-aware `--spine-*` CSS tokens (light & dark). */
export interface SpinePalette {
  key: string;
  nameDE: string;
  nameEN: string;
  bg: string;
}

export const BOOK_SPINE_PALETTES: SpinePalette[] = [
  { key: 'green', nameDE: 'Irisches Moosgrün', nameEN: 'Irish Moss Green', bg: 'bg-[var(--spine-green)]' },
  { key: 'ruby', nameDE: 'Portwein Rubinrot', nameEN: 'Port Wine Ruby', bg: 'bg-[var(--spine-ruby)]' },
  { key: 'amber', nameDE: 'Pot-Still Bernstein', nameEN: 'Pot-Still Amber', bg: 'bg-[var(--spine-amber)]' },
  { key: 'teal', nameDE: 'Islay Maritime-Petrol', nameEN: 'Islay Sea Teal', bg: 'bg-[var(--spine-teal)]' },
  { key: 'havana', nameDE: 'Havanna Sattelleder', nameEN: 'Havana Leather', bg: 'bg-[var(--spine-havana)]' },
  { key: 'indigo', nameDE: 'Atlantik Tiefsee-Indigo', nameEN: 'Atlantic Deep Indigo', bg: 'bg-[var(--spine-indigo)]' },
  { key: 'heather', nameDE: 'Highland Heideviolett', nameEN: 'Highland Heather', bg: 'bg-[var(--spine-heather)]' },
  { key: 'slate', nameDE: 'Oxford Schiefergrau', nameEN: 'Oxford Slate Charcoal', bg: 'bg-[var(--spine-slate)]' },
];

/**
 * Resolves a cover palette: uses the user-selected colour first, or falls back to a deterministic hash of the journal ID/name.
 */
export function getSpinePalette(journal: JournalWithStats): SpinePalette {
  if (journal.id === 'default-compendium') {
    return BOOK_SPINE_PALETTES[0];
  }
  if (journal.color) {
    const matched = BOOK_SPINE_PALETTES.find((p) => p.key === journal.color);
    if (matched) return matched;
  }
  let hash = 0;
  const str = journal.id || journal.name || 'journal';
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return BOOK_SPINE_PALETTES[hash % BOOK_SPINE_PALETTES.length];
}

const COVER_ACTION_BTN =
  'w-8 h-8 rounded-full flex items-center justify-center bg-black/30 hover:bg-black/50 text-[var(--fab-text)] backdrop-blur-sm transition-all cursor-pointer active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brass-light)]';

export function JournalBookshelfView({
  journals,
  selectedIds,
  isSelectMode,
  editingId,
  onCardClick,
  onTouchStart,
  onTouchEnd,
  onCancelLongPress,
  onStartEdit,
  onStartDelete,
}: JournalBookshelfViewProps) {
  const { language, t } = useLanguage();

  return (
    <div className="w-full max-w-6xl mx-auto pt-2 pb-14 animate-fade-in select-none">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7 sm:gap-8 w-full justify-items-center">
        {journals.map((journal) => {
          const isEditing = editingId === journal.id;
          const isSelected = selectedIds.has(journal.id);
          const palette = getSpinePalette(journal);
          const hasCover = Boolean(journal.coverImage);

          const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
            if (e.target !== e.currentTarget) return;
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onCardClick(journal.id, isEditing);
            }
          };

          return (
            <div
              key={journal.id}
              className={cn(
                'relative group w-full max-w-[320px] pr-1.5 transition-all duration-300 ease-out',
                isSelectMode && !isSelected && 'opacity-40 scale-[0.98]'
              )}
            >
              {/* Page block: fore-edge of the pages peeking out on the right, moves with the cover */}
              <div
                aria-hidden="true"
                className={cn(
                  'absolute top-3 bottom-3 right-0 w-6 rounded-r-xl border border-[var(--parchment-border)] bg-[var(--parchment-bg)] shadow-[inset_6px_0_6px_-4px_rgba(0,0,0,0.28)] transition-all duration-300 ease-out',
                  isSelected
                    ? '-translate-y-1'
                    : isSelectMode
                      ? ''
                      : 'group-hover:-translate-y-1'
                )}
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(to right, transparent 0, transparent 2px, var(--parchment-border) 2px, var(--parchment-border) 3px)',
                }}
              />

              <div
                role="button"
                tabIndex={0}
                aria-pressed={isSelectMode ? isSelected : undefined}
                onClick={() => onCardClick(journal.id, isEditing)}
                onKeyDown={handleKeyDown}
                onTouchStart={(e) => onTouchStart(e, journal.id)}
                onTouchEnd={onTouchEnd}
                onTouchMove={onCancelLongPress}
                onContextMenu={(e) => {
                  if (!isSelectMode) e.preventDefault();
                }}
                className={cn(
                  'relative z-10 flex flex-col w-full min-h-[340px] sm:min-h-[360px] rounded-2xl border overflow-hidden cursor-pointer select-none transition-all duration-300 ease-out',
                  'bg-[var(--parchment-bg)] border-[var(--parchment-border)] shadow-[0_6px_20px_-3px_rgba(35,20,8,0.12),0_2px_6px_rgba(35,20,8,0.06)]',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brass-accent)] focus-visible:ring-offset-1',
                  isSelected
                    ? 'border-[var(--wood-selection)] ring-2 ring-[var(--wood-selection)]/45 shadow-[0_0_25px_rgba(46,148,93,0.35)] -translate-y-1'
                    : isSelectMode
                      ? ''
                      : 'hover:border-[var(--forest-green)] hover:-translate-y-1 hover:shadow-[0_14px_30px_-4px_rgba(35,115,71,0.25),0_4px_12px_rgba(35,20,8,0.08)]'
                )}
              >
                {/* Book spine: slim, softly shaded strip with two subtle raised bands */}
                <div aria-hidden="true" className={cn('absolute inset-y-0 left-0 w-3.5 z-20', palette.bg)}>
                  <div className="absolute inset-0 bg-gradient-to-r from-black/30 to-black/5" />
                  <div className="absolute inset-y-0 right-0 w-px bg-black/25" />
                  {/* Classic spine ornament: dot · dash · line · dash · dot */}
                  <div className="absolute inset-0 flex flex-col items-center justify-between py-3.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-[var(--brass-accent)]/70" />
                    <div className="w-1 h-3 rounded-full bg-[var(--brass-accent)]/45" />
                    <div className="w-0.5 h-16 rounded-full bg-[var(--brass-accent)]/35" />
                    <div className="w-1 h-3 rounded-full bg-[var(--brass-accent)]/45" />
                    <div className="w-1.5 h-1.5 rounded-full bg-[var(--brass-accent)]/70" />
                  </div>
                </div>

                {/* Cover */}
                <div className={cn('relative flex-1 ml-3.5 min-h-[200px] sm:min-h-[220px] overflow-hidden', palette.bg)}>
                  {hasCover ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={journal.coverImage}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105 pointer-events-none"
                      draggable={false}
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-16 h-16 rounded-full bg-black/15 border border-[var(--fab-text)]/25 flex items-center justify-center transition-transform duration-300 group-hover:scale-110">
                        <BookOpen className="w-8 h-8 text-[var(--fab-text)]/90 stroke-[1.75]" aria-hidden="true" />
                      </div>
                    </div>
                  )}

                  {/* Top controls: select checkbox or hover actions */}
                  <div className="absolute top-3 inset-x-3 z-20 flex items-center justify-between">
                    {isSelectMode ? (
                      <div
                        className={cn(
                          'w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all shadow-md',
                          isSelected
                            ? 'bg-[var(--wood-selection)] border-[var(--wood-selection)]'
                            : 'bg-[var(--pub-bg-panel)] border-[var(--parchment-border)]'
                        )}
                      >
                        {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-[var(--fab-text)]" />}
                      </div>
                    ) : (
                      <span />
                    )}

                    {!isSelectMode && (
                      <div className="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity [@media(hover:none)]:hidden">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onStartEdit(journal);
                          }}
                          className={COVER_ACTION_BTN}
                          title={language === 'DE' ? 'Bearbeiten' : 'Edit'}
                          aria-label={`${language === 'DE' ? 'Bearbeiten' : 'Edit'}: ${journal.name}`}
                        >
                          <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onStartDelete(journal.id);
                          }}
                          className={cn(COVER_ACTION_BTN, 'hover:bg-[var(--danger-bg)]')}
                          title={t('deleteAction')}
                          aria-label={`${t('deleteAction')}: ${journal.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Title segment: full-width, flush with the cover, separated by a fine hairline */}
                <div className="ml-3.5 bg-[var(--parchment-bg)] border-t border-[var(--parchment-border)] px-4 py-3 text-left">
                  <h3
                    className="font-editorial font-bold text-base text-[var(--sepia-text)] group-hover:text-[var(--brass-accent)] transition-colors leading-snug line-clamp-2 break-words"
                    title={journal.name}
                  >
                    {journal.name}
                  </h3>
                  {journal.description && (
                    <p className="font-editorial text-xs text-[var(--sepia-muted)] italic line-clamp-2 leading-relaxed mt-0.5">
                      {journal.description}
                    </p>
                  )}
                </div>

                {/* Footer: note count & average score */}
                <div className="ml-3.5 bg-[var(--pub-bg-alt)]/35 border-t border-[var(--parchment-border)]/60 px-4 py-2 flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-body text-[var(--sepia-muted)] tabular-nums">
                    <FileText className="w-3.5 h-3.5 text-[var(--sepia-muted)] shrink-0" aria-hidden="true" />
                    <span>
                      <span className="font-bold text-[var(--sepia-text)]">{journal.bottleCount}</span>{' '}
                      {tn('noteSingular', 'notePlural', journal.bottleCount, language)}
                    </span>
                  </div>

                  {journal.averageRating > 0 ? (
                    <div
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--brass-accent)]/12 border border-[var(--brass-accent)]/30 text-xs font-mono font-bold text-[var(--brass-accent)] tabular-nums"
                      title={`${language === 'DE' ? 'Durchschnittsbewertung' : 'Average Rating'}: ${journal.averageRating}`}
                    >
                      <Star className="w-3 h-3 fill-[var(--brass-accent)] shrink-0" aria-hidden="true" />
                      <span>{journal.averageRating}</span>
                    </div>
                  ) : (
                    <span className="text-xs font-mono text-[var(--sepia-muted)]/60">—</span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
