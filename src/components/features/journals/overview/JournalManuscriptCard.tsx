'use client';

import type { KeyboardEvent, TouchEvent } from 'react';
import { Trash2, Edit3, Star, FileText, Clock, Compass, CheckCircle2, BookOpen } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import type { JournalWithStats } from '@/hooks/useJournals';
import { cn } from '@/lib/utils';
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

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (isEditing || e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onCardClick(journal.id, isEditing);
    }
  };

  const recentKeys = new Map<string, number>();
  const dramKeys = new Map<string, number>();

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
        'group relative flex flex-col rounded-xl sm:rounded-2xl border transition-all duration-300 transform overflow-hidden cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brass-accent)] focus-visible:ring-offset-1',
        'bg-[var(--parchment-bg)] border border-[var(--parchment-border)] shadow-[0_6px_20px_-3px_rgba(35,20,8,0.12),0_2px_6px_rgba(35,20,8,0.06)]',
        isSelected
          ? 'border-[var(--wood-selection)] ring-2 ring-[var(--wood-selection)]/45 shadow-[0_0_25px_rgba(46,148,93,0.35)] scale-[1.01] opacity-100 bg-[var(--pub-bg-panel)] z-10'
          : isSelectMode
            ? 'border-[var(--parchment-border)]/50 scale-[0.98] opacity-40 shadow-xs'
            : 'hover:border-[var(--forest-green)] hover:shadow-[0_12px_28px_-3px_rgba(35,115,71,0.20),0_4px_12px_rgba(35,20,8,0.08)] hover:-translate-y-0.5',
      )}
    >
      {/* 1. Signature Irish Forest / Pub Wood Top Header Banner */}
      <div
        className={cn(
          'w-full bg-[var(--wood-dark)] px-3.5 sm:px-4 border-b border-[var(--wood-dark)]/80 flex items-center justify-between z-10 shrink-0 text-left',
          journal.description ? 'py-2 min-h-[48px] sm:min-h-[52px]' : 'h-11 sm:h-12',
        )}
      >
        <div className="flex flex-col justify-center min-w-0 flex-1 pr-2">
          <h3 className="font-display text-sm sm:text-base font-bold text-[var(--fab-text)] group-hover:text-[var(--brass-light)] transition-colors truncate tracking-wide leading-tight">
            {journal.name}
          </h3>
          {journal.description && (
            <p className="text-[11px] sm:text-xs text-[var(--fab-text)]/75 italic truncate max-w-full font-body mt-0.5 leading-snug">
              {journal.description}
            </p>
          )}
        </div>

        {/* Right: Action overlay & select checkbox */}
        <div className="flex items-center gap-2 shrink-0 my-auto">
          {isSelectMode && !isEditing && (
            <div
              className={cn(
                'w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all shadow-md',
                isSelected
                  ? 'bg-[var(--wood-selection)] border-[var(--wood-selection)]'
                  : 'bg-[var(--pub-bg-panel)]/90 border-[var(--parchment-border)] shadow-xs',
              )}
            >
              {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-[var(--fab-text)]" />}
            </div>
          )}

          {!isEditing && !isSelectMode && (
            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-within:opacity-100 transition-opacity my-auto">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onStartEdit(journal.id);
                }}
                className="p-1 rounded bg-black/30 hover:bg-black/50 text-[var(--fab-text)] transition-all cursor-pointer focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brass-light)]"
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
                className="p-1 rounded bg-black/30 hover:bg-red-900/80 text-[var(--fab-text)] hover:text-red-200 transition-all cursor-pointer focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brass-light)]"
                title={t('deleteAction')}
                aria-label={`${t('deleteAction')}: ${journal.name}`}
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 2. Journal Content (Left: Image Canvas, Right: Tasting Manuscript) */}
      <div className="flex flex-row flex-1 min-h-[190px] sm:min-h-[220px]">
        {/* Left side: Cover artwork */}
        <div className="flex w-[36%] sm:w-[38%] lg:w-[36%] shrink-0 border-r border-[var(--parchment-border)]/50 min-h-[150px] sm:min-h-full overflow-hidden bg-[var(--pub-bg-alt)]/60">
          <div className="flex-1 relative flex flex-col items-center justify-center p-0 m-0 w-full h-full overflow-hidden">
            {journal.coverImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={journal.coverImage}
                alt={`${journal.name} cover`}
                className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105 pointer-events-none"
                draggable={false}
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-2 sm:p-4 text-center">
                <div className="w-11 h-11 sm:w-16 sm:h-16 rounded-full bg-[var(--forest-green)]/10 border border-[var(--forest-green)]/30 flex items-center justify-center text-[var(--forest-green)] shadow-2xs transition-transform duration-300 group-hover:scale-110 mb-1.5 sm:mb-2">
                  <BookOpen className="w-5 h-5 sm:w-8 sm:h-8 text-[var(--forest-green)] stroke-[1.75]" />
                </div>
                <span className="text-[10px] sm:text-[11px] font-display font-bold text-[var(--sepia-text)] tracking-wider text-center leading-tight">
                  Journal
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Right side: Manuscript ledger or inline edit form */}
        <div className="flex-1 flex flex-col justify-between p-3 sm:p-4 text-left relative min-w-0 bg-[var(--parchment-bg)]">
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
          ) : (
            <div className="flex flex-col justify-between h-full">
              {(journal.recentSpirits && journal.recentSpirits.length > 0) ||
              (journal.topDrams && journal.topDrams.length > 0) ? (
                <div className="flex flex-col gap-2.5 my-auto">
                  {journal.recentSpirits && journal.recentSpirits.length > 0 && (
                    <div className="flex flex-col gap-1">
                      <span className="text-[10px] uppercase tracking-wider font-bold text-[var(--sepia-muted)] select-none">
                        {language === 'DE' ? 'Zuletzt verkostet:' : 'Recently Tasted:'}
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
                              className="flex items-center justify-between gap-2 text-xs px-2 py-0.5 rounded-md border border-[var(--parchment-border)] bg-[var(--parchment-bg-alt)]/60 text-[var(--sepia-text)] min-w-0"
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
                            ? 'Top-Bewertung:'
                            : 'Top-Bewertungen:'
                          : 'Top Rated:'}
                      </span>
                      <div className="flex flex-col gap-1">
                        {journal.topDrams.slice(0, 3).map((dram, idx) => {
                          const medalEmoji = idx === 0 ? '🥇' : idx === 1 ? '🥈' : '🥉';
                          const rankBorder =
                            idx === 0
                              ? 'bg-amber-500/10 border-amber-500/35'
                              : idx === 1
                                ? 'bg-slate-400/10 border-slate-400/35'
                                : 'bg-amber-700/10 border-amber-700/35';
                          const key = buildStableKey(
                            `${journal.id}-dram-${dram.name}-${dram.rating}`,
                            dramKeys,
                          );

                          return (
                            <div
                              key={key}
                              className={`flex items-center justify-between gap-2 text-xs px-2 py-0.5 rounded-md border ${rankBorder} bg-[var(--parchment-bg-alt)]/60 text-[var(--sepia-text)] min-w-0`}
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
                <div className="flex flex-col items-center justify-center my-auto py-3 text-center">
                  <p className="font-body text-xs text-[var(--sepia-muted)]/70 italic">
                    {language === 'DE' ? 'Noch keine Notizen erfasst.' : 'No tasting notes yet.'}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 3. Dedicated Grounded Ledger Footer Bar */}
      {!isEditing && (
        <div className="w-full bg-[var(--pub-bg-alt)]/65 border-t border-[var(--parchment-border)] px-4 py-2 sm:py-2.5 grid grid-cols-3 gap-2 shrink-0">
          <div className="flex flex-col">
            <span className="text-[10px] sm:text-[10.5px] text-[var(--sepia-muted)] uppercase tracking-wider font-bold">
              {language === 'DE' ? 'Notizen' : 'Notes'}
            </span>
            <span className="font-bold text-[var(--sepia-text)] text-xs sm:text-sm mt-0.5 flex items-center gap-1">
              <FileText className="w-3.5 h-3.5 text-[var(--sepia-muted)] shrink-0" />
              {journal.bottleCount}
            </span>
          </div>

          <div className="flex flex-col items-center">
            <span className="text-[10px] sm:text-[10.5px] text-[var(--sepia-muted)] uppercase tracking-wider font-bold">
              {language === 'DE' ? 'Ø Score' : 'Avg Score'}
            </span>
            <span className="font-bold text-[var(--sepia-text)] text-xs sm:text-sm mt-0.5 flex items-center gap-1">
              <Star className="w-3.5 h-3.5 text-[var(--brass-accent)] fill-[var(--brass-accent)] -mt-0.5" />
              {journal.averageRating > 0 ? journal.averageRating : '—'}
            </span>
          </div>

          <div className="flex flex-col items-end">
            <span className="text-[10px] sm:text-[10.5px] text-[var(--sepia-muted)] uppercase tracking-wider font-bold">
              {language === 'DE' ? 'Regionen' : 'Regions'}
            </span>
            <span className="font-bold text-[var(--sepia-text)] text-xs sm:text-sm mt-0.5 flex items-center gap-1 truncate max-w-full">
              <Compass className="w-3.5 h-3.5 text-[var(--sepia-muted)] shrink-0" />
              {journal.regionCount !== undefined && journal.regionCount > 0
                ? journal.regionCount
                : journal.regionsSummary
                  ? 1
                  : '—'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
