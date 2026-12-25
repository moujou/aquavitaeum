/* eslint-disable @next/next/no-img-element */
'use client';

import React from 'react';
import { CheckCircle2, Calendar } from 'lucide-react';
import { Spirit, SPIRIT_COLOUR_HEX, SpiritColour } from '@/types/spirit.types';
import { WhiskyLogo } from '@/components/ui/WhiskyLogo';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/context/LanguageContext';
import { getActiveFlavorCategories } from '@/lib/taxonomy/flavor-taxonomy-service';
import { translateCharacteristic, translateColour } from '@/lib/i18n/translations';
import { formatSpiritCardSpecs, scoreToStars } from '@/lib/spirit-utils';
import { SommelierScoreMedallion } from '@/components/ui/SommelierScoreMedallion';
import { RatingStars } from '@/components/ui/RatingStars';

interface SpiritCardProps {
  spirit: Spirit;
  isSelected: boolean;
  onClick: () => void;
  /** True when the sidebar is in long-press multi-select mode */
  isSelectMode?: boolean;
  /** True when this card is checked (selected for bulk delete) */
  isSelectChecked?: boolean;
  /** Touch handlers — must be placed on the same element as onClick for correct preventDefault behaviour */
  onTouchStart?: (e: React.TouchEvent) => void;
  onTouchEnd?: (e: React.TouchEvent) => void;
  onTouchCancel?: () => void;
  onTouchMove?: () => void;
}

export function SpiritCard({
  spirit,
  isSelected,
  onClick,
  isSelectMode = false,
  isSelectChecked = false,
  onTouchStart,
  onTouchEnd,
  onTouchCancel,
  onTouchMove,
}: SpiritCardProps) {
  const { language, t } = useLanguage();
  const colourHex = SPIRIT_COLOUR_HEX[spirit.colour as SpiritColour] ?? '#FFD700';

  // Extract high-level active flavor categories for circular icon badges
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
    <button
      id={`spirit-card-${spirit.id}`}
      type="button"
      onClick={onClick}
      aria-pressed={isSelectMode ? isSelectChecked : isSelected}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchCancel}
      onTouchMove={onTouchMove}
      style={{ WebkitTouchCallout: 'none' } as React.CSSProperties}
      className={cn(
        'w-full h-auto flex flex-col justify-between text-left rounded-xl sm:rounded-2xl border transition-all duration-300 ease-out group overflow-hidden cursor-pointer relative shrink-0 select-none',
        'bg-[var(--parchment-bg)] border border-[var(--parchment-border)] shadow-[0_6px_20px_-3px_rgba(35,20,8,0.12),0_2px_6px_rgba(35,20,8,0.06)]',
        isSelectMode
          ? isSelectChecked
            ? 'border-[var(--wood-selection)] ring-2 ring-[var(--wood-selection)]/45 shadow-[0_0_25px_rgba(46,148,93,0.35)] scale-[1.01] opacity-100 bg-[var(--pub-bg-panel)] z-10'
            : 'border-[var(--parchment-border)]/50 opacity-40 scale-[0.99] shadow-xs'
          : isSelected
          ? 'border-[var(--wood-selection)] ring-2 ring-[var(--wood-selection)]/35 shadow-[0_12px_28px_-3px_rgba(46,148,93,0.22)] -translate-y-0.5'
          : 'hover:border-[var(--forest-green)] hover:shadow-[0_12px_28px_-3px_rgba(35,115,71,0.20),0_4px_12px_rgba(35,20,8,0.08)] hover:-translate-y-0.5',
      )}
    >
      {/* 1. Signature Clover Green Top Header Banner */}
      <div className="w-full bg-[var(--wood-dark)] px-3 sm:px-3.5 py-2 sm:py-2.5 border-b border-[var(--wood-dark)]/80 flex flex-col justify-center min-h-[44px] sm:min-h-[48px] z-10 shrink-0 text-left">
        <h3 className="font-display text-sm sm:text-base font-bold text-[var(--fab-text)] group-hover:text-[var(--brass-light)] transition-colors leading-snug line-clamp-2 break-words tracking-wide">
          {spirit.name || spirit.distillery || spirit.bottler || 'Untitled Spirit Note'}
        </h3>
      </div>

      {/* 2. Generous Bottle Showcase Frame (Edge-to-edge crisp canvas, aspect-square on mobile for portrait bottles without excessive card height, aspect-[3/4] on tablet/desktop) */}
      <div className="relative w-full aspect-square sm:aspect-[3/4] bg-[var(--pub-bg-alt)]/60 border-b border-[var(--parchment-border)]/50 overflow-hidden flex items-center justify-center p-0">
        {spirit.thumbnailImage ? (
          <img
            src={spirit.thumbnailImage}
            alt={spirit.name}
            className="w-full h-full object-cover object-center p-0 m-0 transition-transform duration-500 ease-out group-hover:scale-105 pointer-events-none"
            draggable={false}
          />
        ) : (
          <div className="w-16 h-16 sm:w-24 sm:h-24 rounded-full bg-[var(--forest-green)]/10 border border-[var(--forest-green)]/30 flex items-center justify-center text-[var(--forest-green)] shadow-xs transition-transform duration-300 group-hover:scale-110">
            <WhiskyLogo size={36} className="text-[var(--forest-green)] sm:size-[52px]" />
          </div>
        )}

        {/* Floating Sommelier Award Seal (Top-Right of Bottle Canvas) */}
        {spirit.rating100 ? (
          <div className="absolute top-2 right-2 z-20 pointer-events-none transition-transform duration-300 group-hover:scale-105">
            <SommelierScoreMedallion score={spirit.rating100} size="card" variant="badge" />
          </div>
        ) : null}

        {/* Multi-Select Circle Checkbox Overlay (Top-Left of photo) */}
        {isSelectMode && (
          <div className="absolute top-2 left-2 z-20 pointer-events-none">
            <div
              className={cn(
                'w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all shadow-md',
                isSelectChecked
                  ? 'bg-[var(--wood-selection)] border-[var(--wood-selection)]'
                  : 'bg-[var(--pub-bg-panel)]/90 border-[var(--parchment-border)] shadow-xs',
              )}
            >
              {isSelectChecked && <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[var(--fab-text)]" />}
            </div>
          </div>
        )}
      </div>

      {/* 3. Signature Liquid Wave Ribbon (Transparent background so only the moving liquid wave is visible) */}
      <div
        className="w-full h-[11px] sm:h-[13px] shrink-0 relative overflow-hidden pointer-events-none bg-transparent border-b border-[var(--parchment-border)] animate-fluid-flow"
        title={`${t('colour')}: ${translateColour(spirit.colour, language)}`}
      >
        {/* Back Undulating Wave Layer */}
        <svg
          viewBox="0 0 200 12"
          preserveAspectRatio="none"
          className="absolute inset-y-0 left-0 w-[200%] h-full animate-liquid-wave-x-rev opacity-55"
        >
          <path
            d="M 0 4.5 Q 25 1, 50 4.5 T 100 4.5 T 150 4.5 T 200 4.5 V 12 H 0 Z"
            fill={colourHex}
          />
        </svg>

        {/* Front Undulating Wave Layer */}
        <svg
          viewBox="0 0 200 12"
          preserveAspectRatio="none"
          className="absolute inset-y-0 left-0 w-[200%] h-full animate-liquid-wave-x"
        >
          <path
            d="M 0 5.5 Q 25 2, 50 5.5 T 100 5.5 T 150 5.5 T 200 5.5 V 12 H 0 Z"
            fill={colourHex}
          />
        </svg>
      </div>

      {/* 4. Editorial Card Body: Specs & Aromas (Full Width) */}
      <div className="w-full p-2.5 sm:p-3.5 flex flex-col gap-1.5 flex-1 min-w-0">
        {/* Row 1: Typ des Whiskys */}
        <div className="font-display text-[11px] sm:text-xs uppercase tracking-wider text-[var(--sepia-text)] font-bold leading-tight line-clamp-2 break-words">
          {spirit.spiritType}
        </div>

        {/* Row 2: Destillerie • Abfüller • Herkunft (Only rendered if at least one is present) */}
        {(spirit.distillery || spirit.bottler || spirit.region) && (
          <div className="text-[12.5px] sm:text-[13.5px] font-body text-[var(--sepia-text)] font-bold leading-tight flex items-center gap-1.5 min-w-0 flex-wrap">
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
          <div className="text-xs sm:text-[13px] font-body text-[var(--sepia-text)] font-medium leading-tight flex items-center gap-1.5 flex-wrap min-w-0">
            {specsRow4.map((item, idx) => (
              <React.Fragment key={idx}>
                {idx > 0 && <span className="text-[var(--sepia-muted)]/50 select-none">·</span>}
                <span className="truncate">{item}</span>
              </React.Fragment>
            ))}
          </div>
        )}

        {/* Row 4: Strength · Added Colour · Chill Filtered (Continuous Text) */}
        <div className="text-[11.5px] sm:text-xs font-body text-[var(--sepia-muted)] font-medium leading-tight flex items-center gap-1.5 flex-wrap min-w-0">
          {specsRow5.map((item, idx) => (
            <React.Fragment key={idx}>
              {idx > 0 && <span className="text-[var(--sepia-muted)]/50 select-none">·</span>}
              <span className="truncate">{item}</span>
            </React.Fragment>
          ))}
        </div>

        {/* Row 5: Finish · Cask / Batch No. (Continuous Text, conditional) */}
        {specsRow6.length > 0 && (
          <div className="text-[11.5px] sm:text-xs font-body text-[var(--sepia-muted)] font-medium leading-tight flex items-center gap-1.5 flex-wrap min-w-0">
            {specsRow6.map((item, idx) => (
              <React.Fragment key={idx}>
                {idx > 0 && <span className="text-[var(--sepia-muted)]/50 select-none">·</span>}
                <span className="truncate">{item}</span>
              </React.Fragment>
            ))}
          </div>
        )}

        {/* Row 6: Active Flavor Category Badges (Circular Category Icons) */}
        {activeCategories.length > 0 && (
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap min-w-0 pt-1">
            {activeCategories.slice(0, 8).map((cat) => (
              <span
                key={cat.id}
                title={`${cat.name[language] ?? cat.name.EN} (${cat.count})`}
                style={{
                  backgroundColor: `${cat.color}20`,
                  borderColor: `${cat.color}50`,
                }}
                className="w-7 h-7 sm:w-7.5 sm:h-7.5 rounded-full border flex items-center justify-center text-sm sm:text-base shadow-2xs shrink-0 select-none cursor-default transition-transform hover:scale-110"
              >
                <span>{cat.emoji}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* 5. Tasting Notes Quote Snippet (Conditional, capped at 120 chars) */}
      {tastingQuote && (
        <div className="w-full px-3.5 sm:px-4 pb-3 z-10">
          <p className="text-[12.5px] sm:text-sm text-[var(--sepia-text)]/90 italic font-body leading-relaxed bg-[var(--pub-bg-alt)]/40 border border-[var(--parchment-border)]/50 rounded-lg px-3 py-2 break-words">
            „{tastingQuote}“
          </p>
        </div>
      )}

      {/* 6. Light Parchment Grounded Footer: Stars (Left) & Date (Right) */}
      <div className="w-full bg-[var(--pub-bg-alt)]/35 px-3 sm:px-3.5 py-1.5 sm:py-2 border-t border-[var(--parchment-border)]/60 flex items-center justify-between gap-1 sm:gap-2 text-[11px] sm:text-xs shrink-0">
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
    </button>
  );
}
