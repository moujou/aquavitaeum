'use client';

import type { KeyboardEvent, TouchEvent } from 'react';
import { Trash2, Edit3, Star, FileText, Clock, Compass, CheckCircle2, BookOpen } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import type { JournalWithStats } from '@/hooks/useJournals';
import { tn } from '@/lib/i18n/translations';
import { cn } from '@/lib/utils';
import { getSpinePalette } from '../bookshelf/JournalBookshelfView';
import { JournalEditForm, type JournalEditValues } from './JournalEditForm';

export interface JournalManuscriptCardProps {
  journal: JournalWithStats;
  isEditing: boolean;
  isSelected: boolean;
  isSelectMode: boolean;
  onCardClick: (journalId: string, isEditing: boolean) => void;
  onTouchStart: (e: TouchEvent, journalId: string) => void;
  onTouchEnd: (e: TouchEvent) => void;
  onCancelLongPress: () => void;
  onStartEdit: (journalId: string) => void;
  onCancelEdit: () => void;
  onSaveEdit: (journalId: string, values: JournalEditValues) => Promise<void>;
  onStartDelete: (journalId: string) => void;
}

function buildStableKey(base: string, seen: Map<string, number>): string {
  const count = seen.get(base) ?? 0;
  seen.set(base, count + 1);
  return count === 0 ? base : `${base}#${count}`;
}

export function JournalManuscriptCard({
  journal,
  isEditing,
  isSelected,
  isSelectMode,
  onCardClick,
  onTouchStart,
  onTouchEnd,
  onCancelLongPress,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onStartDelete,
}: JournalManuscriptCardProps) {
  const { t, language } = useLanguage();
  const palette = getSpinePalette(journal);
  const hasCover = Boolean(journal.coverImage);

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (isEditing || e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onCardClick(journal.id, isEditing);
    }
  };

  const recentKeys = new Map<string, number>();
  const dramKeys = new Map<string, number>();
  const regionDisplay =
    journal.regionCount !== undefined && journal.regionCount > 0
      ? journal.regionCount
      : journal.regionsSummary
        ? 1
        : null;

  return (
    <div
      role={isEditing ? undefined : 'button'}
      tabIndex={isEditing ? undefined : 0}
      aria-pressed={isSelectMode && !isEditing ? isSelected : undefined}
      onClick={() => onCardClick(journal.id, isEditing)}
      onKeyDown={handleKeyDown}
      onTouchStart={(e) => onTouchStart(e, journal.id)}
      onTouchEnd={onTouchEnd}
      onTouchMove={onCancelLongPress}
      onContextMenu={(e) => {
        if (!isSelectMode) e.preventDefault();
      }}
      className={cn(
        'group relative flex flex-row w-full min-h-[240px] sm:min-h-[268px] rounded-2xl border overflow-hidden cursor-pointer select-none transition-all duration-300 ease-out',
        'bg-[var(--parchment-bg)] border-[var(--parchment-border)] shadow-[0_6px_20px_-3px_rgba(35,20,8,0.12),0_2px_6px_rgba(35,20,8,0.06)]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brass-accent)] focus-visible:ring-offset-1',
        isSelected
          ? 'border-[var(--wood-selection)] ring-2 ring-[var(--wood-selection)]/45 shadow-[0_0_25px_rgba(46,148,93,0.35)] -translate-y-1'
          : isSelectMode && !isEditing
            ? 'opacity-40 scale-[0.98]'
            : isEditing
              ? ''
              : 'hover:border-[var(--forest-green)] hover:-translate-y-1 hover:shadow-[0_14px_30px_-4px_rgba(35,115,71,0.25),0_4px_12px_rgba(35,20,8,0.08)]',
      )}
    >
      {/* 1. Left Page: Cover / Frontispiece in user's chosen book color (flush to left edge, no outer spine) */}
      <div
        className={cn(
          'relative w-[36%] sm:w-[38%] shrink-0 overflow-hidden flex flex-col',
          palette.bg,
        )}
      >
        {/* Cover image or BookOpen emblem */}
        <div className="relative flex-1 overflow-hidden">
          {hasCover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={journal.coverImage}
              alt={`${journal.name} cover`}
              loading="lazy"
              decoding="async"
              className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105 pointer-events-none"
              draggable={false}
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center p-2">
              <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-full bg-black/15 border border-[var(--fab-text)]/25 flex items-center justify-center transition-transform duration-300 group-hover:scale-110">
                <BookOpen
                  className="w-6 h-6 sm:w-8 sm:h-8 text-[var(--fab-text)]/90 stroke-[1.75]"
                  aria-hidden="true"
                />
              </div>
            </div>
          )}

          {/* Multi-select checkbox (top-left of cover) */}
          {isSelectMode && !isEditing && (
            <div className="absolute top-3 left-3 z-20">
              <div
                className={cn(
                  'w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all shadow-md',
                  isSelected
                    ? 'bg-[var(--wood-selection)] border-[var(--wood-selection)]'
                    : 'bg-[var(--pub-bg-panel)] border-[var(--parchment-border)]',
                )}
              >
                {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-[var(--fab-text)]" />}
              </div>
            </div>
          )}
        </div>

        {/* Soft open-book fold shadow curving into the center spine */}
        <div
          aria-hidden="true"
          className="absolute inset-y-0 right-0 w-5 bg-gradient-to-l from-black/28 via-black/10 to-transparent pointer-events-none z-10"
        />
      </div>

      {/* 2. Center Book Spine / Fold (semantically in the middle of the open spread) */}
      <div
        aria-hidden="true"
        className={cn('relative w-2.5 shrink-0 z-20 border-x border-black/25', palette.bg)}
      >
        <div className="absolute inset-0 bg-gradient-to-r from-black/20 via-black/40 to-black/20" />
        <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-px bg-black/30" />
        {/* Restrained brass binding ornament matching the Hardcover book spine */}
        <div className="absolute inset-0 flex flex-col items-center justify-between py-3.5">
          <div className="w-1 h-1 rounded-full bg-[var(--brass-accent)]/70" />
          <div className="w-0.5 h-2.5 rounded-full bg-[var(--brass-accent)]/45" />
          <div className="w-0.5 h-12 rounded-full bg-[var(--brass-accent)]/35" />
          <div className="w-0.5 h-2.5 rounded-full bg-[var(--brass-accent)]/45" />
          <div className="w-1 h-1 rounded-full bg-[var(--brass-accent)]/70" />
        </div>
      </div>

      {/* 3. Right Page: Open Manuscript Ledger */}
      <div className="flex-1 flex flex-col min-w-0 relative bg-[var(--parchment-bg)] text-left">
        {/* Soft open-book fold shadow curving out from the center spine */}
        <div
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-5 bg-gradient-to-r from-black/16 via-black/5 to-transparent pointer-events-none z-10"
        />

          {/* Page Header: Journal Title & Description on parchment + hover actions */}
          <div className="relative z-10 pl-4 pr-3.5 sm:pl-5 sm:pr-4 pt-3.5 pb-2.5 border-b border-[var(--parchment-border)]/70 flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <h3
                className="font-editorial text-base sm:text-lg font-bold text-[var(--sepia-text)] group-hover:text-[var(--brass-accent)] transition-colors leading-snug line-clamp-2 break-words"
                title={journal.name}
              >
                {journal.name}
              </h3>
              {journal.description && (
                <p className="font-editorial text-xs text-[var(--sepia-muted)] italic line-clamp-1 leading-relaxed mt-0.5">
                  {journal.description}
                </p>
              )}
            </div>

            {!isEditing && !isSelectMode && (
              <div className="flex items-center gap-1 shrink-0 overflow-hidden w-0 opacity-0 transition-[width,opacity] duration-200 group-hover:w-[60px] group-hover:opacity-100 focus-within:w-[60px] focus-within:opacity-100 [@media(hover:none)]:hidden mt-0.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onStartEdit(journal.id);
                  }}
                  onTouchStart={(e) => e.stopPropagation()}
                  className="w-7 h-7 shrink-0 rounded-full border border-[var(--parchment-border)] bg-[var(--pub-bg-alt)] hover:border-[var(--wood-selection)] hover:text-[var(--forest-green)] text-[var(--sepia-text)] flex items-center justify-center transition-all cursor-pointer active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--brass-accent)]"
                  title={t('renameAction')}
                  aria-label={`${t('renameAction')}: ${journal.name}`}
                >
                  <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onStartDelete(journal.id);
                  }}
                  onTouchStart={(e) => e.stopPropagation()}
                  className="w-7 h-7 shrink-0 rounded-full border border-[var(--parchment-border)] bg-[var(--pub-bg-alt)] hover:bg-[var(--danger-bg)] hover:border-[var(--danger-border)] hover:text-[var(--danger-text)] text-[var(--sepia-text)] flex items-center justify-center transition-all cursor-pointer active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--brass-accent)]"
                  title={t('deleteAction')}
                  aria-label={`${t('deleteAction')}: ${journal.name}`}
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          {/* Page Body: Recent & Top Rated ledger entries or inline edit form */}
          <div className="relative z-10 flex-1 pl-4 pr-3.5 sm:pl-5 sm:pr-4 py-3 flex flex-col justify-center">
            {isEditing ? (
              <JournalEditForm
                key={journal.id}
                journal={journal}
                variant="inline"
                onSubmit={(values) => onSaveEdit(journal.id, values)}
                onCancel={onCancelEdit}
                onRequestDelete={() => {
                  onCancelEdit();
                  onStartDelete(journal.id);
                }}
              />
            ) : (journal.recentSpirits && journal.recentSpirits.length > 0) ||
              (journal.topDrams && journal.topDrams.length > 0) ? (
              <div className="flex flex-col gap-2.5">
                {journal.recentSpirits && journal.recentSpirits.length > 0 && (
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] uppercase tracking-wider font-bold text-[var(--sepia-muted)] select-none">
                      {language === 'DE' ? 'Zuletzt verkostet' : 'Recently Tasted'}
                    </span>
                    <div className="flex flex-col gap-1">
                      {journal.recentSpirits.map((item) => {
                        const key = buildStableKey(
                          `${journal.id}-recent-${item.name}-${item.date ?? 'undated'}`,
                          recentKeys,
                        );
                        return (
                          <div
                            key={key}
                            className="flex items-center justify-between gap-2 text-xs px-2 py-1 rounded-lg border border-[var(--parchment-border)]/80 bg-[var(--pub-bg-panel)]/70 text-[var(--sepia-text)] min-w-0"
                          >
                            <div className="flex items-center gap-1.5 min-w-0 flex-1">
                              <Clock className="w-3.5 h-3.5 text-[var(--brass-accent)] shrink-0" />
                              <span
                                className="font-semibold text-xs truncate leading-snug text-[var(--sepia-text)]"
                                title={item.name}
                              >
                                {item.name}
                              </span>
                            </div>
                            {item.date ? (
                              <span className="text-[10px] text-[var(--sepia-muted)] font-mono shrink-0 select-none text-right tabular-nums">
                                {new Date(item.date).toLocaleDateString(
                                  language === 'DE' ? 'de-DE' : 'en-US',
                                  { day: '2-digit', month: '2-digit', year: '2-digit' },
                                )}
                              </span>
                            ) : (
                              <span className="text-[10px] text-[var(--sepia-muted)]/50 font-mono shrink-0 select-none text-right">
                                —
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {journal.topDrams && journal.topDrams.length > 0 && (
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] uppercase tracking-wider font-bold text-[var(--sepia-muted)] select-none">
                      {language === 'DE'
                        ? journal.topDrams.length === 1
                          ? 'Top-Bewertung'
                          : 'Top-Bewertungen'
                        : 'Top Rated'}
                    </span>
                    <div className="flex flex-col gap-1">
                      {journal.topDrams.slice(0, 3).map((dram, idx) => {
                        const medalEmoji = idx === 0 ? '🥇' : idx === 1 ? '🥈' : '🥉';
                        const rankBorder =
                          idx === 0
                            ? 'border-[var(--brass-accent)]/40 bg-[var(--brass-accent)]/8'
                            : 'border-[var(--parchment-border)]/80 bg-[var(--pub-bg-panel)]/70';
                        const key = buildStableKey(
                          `${journal.id}-dram-${dram.name}-${dram.rating}`,
                          dramKeys,
                        );

                        return (
                          <div
                            key={key}
                            className={cn(
                              'flex items-center justify-between gap-2 text-xs px-2 py-1 rounded-lg border text-[var(--sepia-text)] min-w-0',
                              rankBorder,
                            )}
                          >
                            <div className="flex items-center gap-1.5 min-w-0 flex-1">
                              <span className="text-xs shrink-0 select-none">{medalEmoji}</span>
                              <span
                                className="font-semibold text-xs truncate leading-snug text-[var(--sepia-text)]"
                                title={dram.name}
                              >
                                {dram.name}
                              </span>
                            </div>
                            <span className="font-mono text-[11px] font-bold text-[var(--brass-accent)] shrink-0 select-none text-right tabular-nums">
                              {dram.rating}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-3 text-center">
                <p className="font-body text-xs text-[var(--sepia-muted)]/70 italic">
                  {language === 'DE' ? 'Noch keine Notizen erfasst.' : 'No tasting notes yet.'}
                </p>
              </div>
            )}
          </div>

          {/* Page Footer: Note count, regions & average score pill (matching Hardcover footer) */}
          {!isEditing && (
            <div className="relative z-10 bg-[var(--pub-bg-alt)]/35 border-t border-[var(--parchment-border)]/60 pl-4 pr-3.5 sm:pl-5 sm:pr-4 py-2 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-body text-[var(--sepia-muted)] tabular-nums">
                  <FileText className="w-3.5 h-3.5 text-[var(--sepia-muted)] shrink-0" aria-hidden="true" />
                  <span>
                    <span className="font-bold text-[var(--sepia-text)]">{journal.bottleCount}</span>{' '}
                    {tn('noteSingular', 'notePlural', journal.bottleCount, language)}
                  </span>
                </div>

                {regionDisplay !== null && (
                  <div
                    className="flex items-center gap-1 text-xs font-body text-[var(--sepia-muted)] tabular-nums"
                    title={language === 'DE' ? 'Regionen' : 'Regions'}
                  >
                    <Compass className="w-3.5 h-3.5 text-[var(--sepia-muted)] shrink-0" aria-hidden="true" />
                    <span className="font-semibold text-[var(--sepia-text)]">{regionDisplay}</span>
                  </div>
                )}
              </div>

              {journal.averageRating > 0 ? (
                <div
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--brass-accent)]/12 border border-[var(--brass-accent)]/30 text-xs font-mono font-bold text-[var(--brass-accent)] tabular-nums shrink-0"
                  title={`${language === 'DE' ? 'Durchschnittsbewertung' : 'Average Rating'}: ${journal.averageRating}`}
                >
                  <Star className="w-3 h-3 fill-[var(--brass-accent)] shrink-0" aria-hidden="true" />
                  <span>{journal.averageRating}</span>
                </div>
              ) : (
                <span className="text-xs font-mono text-[var(--sepia-muted)]/60">—</span>
              )}
            </div>
          )}
      </div>
    </div>
  );
}
