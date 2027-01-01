/* eslint-disable @next/next/no-img-element */
'use client';

import React from 'react';
import { Check, Calendar } from 'lucide-react';
import { Spirit, SPIRIT_COLOUR_HEX, SpiritColour } from '@/types/spirit.types';
import { WhiskyLogo } from '@/components/ui/WhiskyLogo';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/context/LanguageContext';
import { getActiveFlavorCategories } from '@/lib/taxonomy/flavor-taxonomy-service';
import { translateCharacteristic, translateColour } from '@/lib/i18n/translations';
import { formatSpiritCardSpecs, scoreToStars } from '@/lib/spirit-utils';
import { SommelierScoreMedallion } from '@/components/ui/SommelierScoreMedallion';
import { RatingStars } from '@/components/ui/RatingStars';

interface NoteListItemProps {
  spirit: Spirit;
  onClick: () => void;
  isSelectMode?: boolean;
  isSelected?: boolean;
  onTouchStart?: (e: React.TouchEvent) => void;
  onTouchCancel?: () => void;
  onTouchMove?: () => void;
  onTouchEnd?: (e: React.TouchEvent) => void;
  /** Optional desktop hover quick-actions rendered in the header banner */
  actions?: React.ReactNode;
}

function NoteListItemComponent({
  spirit,
  onClick,
  isSelectMode = false,
  isSelected = false,
  onTouchStart,
  onTouchCancel,
  onTouchMove,
  onTouchEnd,
  actions,
}: NoteListItemProps) {
  const { language, t } = useLanguage();
  const colourHex = SPIRIT_COLOUR_HEX[spirit.colour as SpiritColour] ?? '#FFD700';

  const activeCategories = React.useMemo(
    () => getActiveFlavorCategories(spirit.flavorTags),
    [spirit.flavorTags]
  );

  const { formattedDate, specsRow4, specsRow5, specsRow6 } = React.useMemo(
    () => formatSpiritCardSpecs(spirit, language, translateCharacteristic),
    [spirit, language]
  );

  const stars = React.useMemo(
    () => scoreToStars(spirit.rating100 || 1),
    [spirit.rating100]
  );

  // Extract a representative tasting note quote snippet (max 120 chars so cards stay compact)
  const tastingQuote = React.useMemo(() => {
    const raw = (spirit.finishNotes || '').trim();
    if (!raw) return null;
    if (raw.length <= 120) return raw;
    const sliced = raw.slice(0, 120).trimEnd();
    const lastSpace = sliced.lastIndexOf(' ');
    return `${lastSpace > 80 ? sliced.slice(0, lastSpace) : sliced}…`;
  }, [spirit.finishNotes]);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      aria-pressed={isSelectMode ? isSelected : false}
      onTouchStart={onTouchStart}
      onTouchCancel={onTouchCancel}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      style={{ WebkitTouchCallout: 'none' } as React.CSSProperties}
      className={cn(
        'w-full flex flex-col rounded-xl sm:rounded-2xl border transition-all duration-300 cursor-pointer group relative overflow-hidden text-left select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brass-accent)]',
        'bg-[var(--parchment-bg)] border border-[var(--parchment-border)] shadow-[0_6px_20px_-3px_rgba(35,20,8,0.12),0_2px_6px_rgba(35,20,8,0.06)]',
        isSelectMode
          ? isSelected
            ? 'border-[var(--wood-selection)] ring-2 ring-[var(--wood-selection)]/45 shadow-[0_0_28px_rgba(46,148,93,0.35)] scale-[1.01] opacity-100 bg-[var(--pub-bg-panel)] z-10'
            : 'border-[var(--parchment-border)]/50 opacity-40 scale-[0.99] shadow-xs'
          : 'hover:border-[var(--forest-green)] hover:shadow-[0_12px_28px_-3px_rgba(35,115,71,0.20),0_4px_12px_rgba(35,20,8,0.08)] hover:-translate-y-0.5'
      )}
    >
      {/* ── 1. Signature Clover Green Top Header Banner (With Right-Aligned Score Medallion) ── */}
      <div className="w-full bg-[var(--wood-dark)] px-3 sm:px-4 py-1.5 sm:py-2 border-b border-[var(--wood-dark)]/80 flex items-center justify-between min-h-[44px] sm:min-h-[48px] z-10 shrink-0 text-left">
        <div className="min-w-0 flex-1">
          <h3 className="font-editorial text-sm sm:text-base font-bold text-[var(--fab-text)] group-hover:text-[var(--brass-light)] transition-colors leading-snug line-clamp-2 break-words tracking-wide">
            {spirit.name || spirit.distillery || spirit.bottler || 'Untitled Spirit Note'}
          </h3>
        </div>
        {actions}
        {spirit.rating100 ? (
          <div className="shrink-0 flex items-center justify-center self-center ml-3">
            <SommelierScoreMedallion score={spirit.rating100} size="xs" variant="badge" />
          </div>
        ) : null}
      </div>

      {/* ── 2. Showcase Section: Prominent Bottle Image (Left) + Vertical Liquid Wave Seam + Structured Continuous Rows (Right) ── */}
      <div className="w-full flex flex-row items-stretch border-b border-[var(--parchment-divider)]">
        {/* Flush Bottle Showcase Frame (Left, Proportional ~35% Width matching Journal Open Book, 100% Flush) */}
        <div className="w-[35%] sm:w-[36%] lg:w-[35%] max-w-[240px] shrink-0 bg-[var(--pub-bg-alt)]/35 relative flex items-center justify-center p-0 m-0 overflow-hidden min-h-[120px] sm:min-h-[155px] md:min-h-[175px]">
          {spirit.thumbnailImage ? (
            <img
              src={spirit.thumbnailImage}
              alt={spirit.name}
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover p-0 m-0 transition-transform duration-500 ease-out group-hover:scale-105 pointer-events-none z-10"
              draggable={false}
            />
          ) : (
            <div className="w-16 h-16 sm:w-22 sm:h-22 rounded-full bg-[var(--forest-green)]/10 border border-[var(--forest-green)]/30 flex items-center justify-center text-[var(--forest-green)] shadow-xs transition-transform duration-300 group-hover:scale-110 z-10">
              <WhiskyLogo size={36} className="text-[var(--forest-green)] sm:size-[52px]" />
            </div>
          )}

          {/* Select Mode Checkbox (Top-Left) */}
          {isSelectMode && (
            <div className="absolute top-2 left-2 z-30 pointer-events-none">
              <div
                className={cn(
                  'w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all shadow-md',
                  isSelected
                    ? 'bg-[var(--wood-selection)] border-[var(--wood-selection)]'
                    : 'bg-[var(--pub-bg-panel)]/90 border-[var(--parchment-border)] shadow-xs'
                )}
              >
                {isSelected && <Check size={11} strokeWidth={3} className="text-[var(--fab-text)]" />}
              </div>
            </div>
          )}
        </div>

        {/* Vertical Liquid Wave Ribbon along right edge of bottle image (Transparent background so only the moving liquid wave is visible) */}
        <div
          className="w-[11px] sm:w-[13px] shrink-0 relative overflow-hidden pointer-events-none bg-transparent border-r border-[var(--parchment-border)] animate-fluid-flow"
          title={`${t('colour')}: ${translateColour(spirit.colour, language)}`}
        >
          {/* Back Vertical Undulating Wave Layer */}
          <svg
            viewBox="0 0 12 200"
            preserveAspectRatio="none"
            className="absolute inset-x-0 top-0 w-full h-[200%] animate-liquid-wave-y-rev opacity-55"
          >
            <path
              d="M 7.5 0 Q 11 25, 7.5 50 T 7.5 100 T 7.5 150 T 7.5 200 H 0 V 0 Z"
              fill={colourHex}
            />
          </svg>

          {/* Front Vertical Undulating Wave Layer */}
          <svg
            viewBox="0 0 12 200"
            preserveAspectRatio="none"
            className="absolute inset-x-0 top-0 w-full h-[200%] animate-liquid-wave-y"
          >
            <path
              d="M 6.5 0 Q 10 25, 6.5 50 T 6.5 100 T 6.5 150 T 6.5 200 H 0 V 0 Z"
              fill={colourHex}
            />
          </svg>
        </div>

        {/* Editorial Metadata Block (All Specs, Flavor Badges & Tasting Quote) */}
        <div className="flex-1 min-w-0 p-2.5 sm:p-3.5 md:p-4 flex flex-col justify-start gap-1 sm:gap-1.5 z-10">
          {/* Row 1: Typ des Whiskys */}
          {spirit.spiritType && (
            <div className="font-display text-[11px] sm:text-xs md:text-sm uppercase tracking-wider text-[var(--sepia-text)] font-bold leading-tight line-clamp-2 break-words">
              {spirit.spiritType}
            </div>
          )}

          {/* Row 2: Destillerie • Abfüller • Herkunft (Only rendered if at least one is present) */}
          {(spirit.distillery || spirit.bottler || spirit.region) && (
            <div className="text-[12.5px] sm:text-sm md:text-base font-body text-[var(--sepia-text)] font-bold leading-tight flex items-center gap-1.5 min-w-0 flex-wrap">
              {spirit.distillery && <span className="break-words">{spirit.distillery}</span>}
              {spirit.bottler && spirit.bottler.toLowerCase() !== spirit.distillery?.toLowerCase() && (
                <>
                  {spirit.distillery && <span className="text-[var(--sepia-muted)]/50 select-none">·</span>}
                  <span className="font-semibold text-[var(--sepia-text)] break-words">{spirit.bottler}</span>
                </>
              )}
              {spirit.region && (
                <>
                  {(spirit.distillery || (spirit.bottler && spirit.bottler.toLowerCase() !== spirit.distillery?.toLowerCase())) && (
                    <span className="text-[var(--sepia-muted)]/50 select-none">·</span>
                  )}
                  <span className="font-semibold text-[var(--sepia-text)] break-words">{spirit.region}</span>
                </>
              )}
            </div>
          )}

          {/* Row 3: Years · vol · bottle size (Continuous Text) */}
          {specsRow4.length > 0 && (
            <div className="text-xs sm:text-sm md:text-base font-body text-[var(--sepia-text)] font-medium leading-tight flex items-center gap-1 sm:gap-2 flex-wrap">
              {specsRow4.map((item, idx) => (
                <React.Fragment key={idx}>
                  {idx > 0 && <span className="text-[var(--sepia-muted)]/50 select-none">·</span>}
                  <span>{item}</span>
                </React.Fragment>
              ))}
            </div>
          )}

          {/* Row 4: Strength · Added Colour · Chill Filtered (Continuous Text) */}
          <div className="text-[11.5px] sm:text-xs md:text-sm font-body text-[var(--sepia-muted)] font-medium leading-tight flex items-center gap-1 sm:gap-2 flex-wrap">
            {specsRow5.map((item, idx) => (
              <React.Fragment key={idx}>
                {idx > 0 && <span className="text-[var(--sepia-muted)]/50 select-none">·</span>}
                <span>{item}</span>
              </React.Fragment>
            ))}
          </div>

          {/* Row 5: Finish · Cask / Batch No. (Continuous Text, conditional) */}
          {specsRow6.length > 0 && (
            <div className="text-[11.5px] sm:text-xs md:text-sm font-body text-[var(--sepia-muted)] font-medium leading-tight flex items-center gap-1 sm:gap-2 flex-wrap">
              {specsRow6.map((item, idx) => (
                <React.Fragment key={idx}>
                  {idx > 0 && <span className="text-[var(--sepia-muted)]/50 select-none">·</span>}
                  <span>{item}</span>
                </React.Fragment>
              ))}
            </div>
          )}

          {/* Row 6: Active Flavor Category Badges (Circular Category Icons) */}
          {activeCategories.length > 0 && (
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap pt-1">
              {activeCategories.map((cat) => (
                <span
                  key={cat.id}
                  title={`${cat.name[language] ?? cat.name.EN} (${cat.count})`}
                  style={{
                    backgroundColor: `${cat.color}20`,
                    borderColor: `${cat.color}50`,
                  }}
                  className="w-6 h-6 sm:w-7 sm:h-7 rounded-full border flex items-center justify-center text-xs sm:text-sm shadow-2xs shrink-0 select-none cursor-default transition-transform hover:scale-110"
                >
                  <span>{cat.emoji}</span>
                </span>
              ))}
            </div>
          )}

          {/* Row 7: Tasting Notes Snippet Quote */}
          {tastingQuote && (
            <p className="text-[11.5px] sm:text-xs md:text-[13px] text-[var(--sepia-text)]/90 italic font-body leading-relaxed bg-[var(--pub-bg-alt)]/40 border border-[var(--parchment-border)]/50 rounded-lg px-2.5 py-1.5 sm:px-3 sm:py-2 mt-0.5">
              „{tastingQuote}“
            </p>
          )}
        </div>
      </div>

      {/* ── 3. Light Parchment Grounded Footer: Stars (Left) & Date (Right) ── */}
      <div className="w-full bg-[var(--pub-bg-alt)]/35 px-3 sm:px-4 py-1.5 sm:py-2 border-t border-[var(--parchment-border)]/60 flex items-center justify-between gap-2 text-[11px] sm:text-xs shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <RatingStars stars={stars} size={13.5} className="shrink-0 gap-0.5" />
        </div>

        {formattedDate && (
          <div className="flex items-center gap-1 font-mono text-[var(--sepia-muted)] whitespace-nowrap text-right shrink-0">
            <Calendar size={11} className="sm:size-[12px] text-[var(--sepia-light)] shrink-0" />
            <span>{formattedDate}</span>
          </div>
        )}
      </div>
    </div>
  );
}

export const NoteListItem = React.memo(NoteListItemComponent);
