'use client';

import { useRef, useState, useEffect } from 'react';
import { RefreshCw, Check } from 'lucide-react';
import { Spirit } from '@/types/spirit.types';
import { TranslationKey } from '@/lib/i18n/translations';
import { cn } from '@/lib/utils';

interface TastingHeaderSectionProps {
  spirit: Spirit;
  saved?: boolean;
  displayName: string;
  subtitleLocation: string;
  t: (key: TranslationKey) => string;
}

/**
 * Clean, immersive title banner of the tasting note (no action chrome).
 * Note-level actions (export, delete) live in `TastingCardToolbar` above the card.
 */
export function TastingHeaderSection({
  spirit,
  saved = true,
  displayName,
  subtitleLocation,
  t,
}: TastingHeaderSectionProps) {
  const [showJustSaved, setShowJustSaved] = useState(false);
  const hadUnsavedEditRef = useRef(false);

  useEffect(() => {
    if (!saved) {
      hadUnsavedEditRef.current = true;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setShowJustSaved(false);
      return;
    }
    if (saved && hadUnsavedEditRef.current) {
      hadUnsavedEditRef.current = false;
      setShowJustSaved(true);
      const timer = setTimeout(() => {
        setShowJustSaved(false);
      }, 2400);
      return () => clearTimeout(timer);
    }
  }, [saved]);

  return (
    <div className="relative bg-[var(--wood-dark)] text-center py-4 sm:py-5 px-12 sm:px-16 border-b border-[var(--wood-dark)]/80 flex flex-col items-center justify-center gap-1.5 sm:gap-2 shadow-[inset_0_-10px_20px_-10px_rgba(0,0,0,0.25)]">
      {/* Subtle Auto-Save Status Indicator */}
      <div
        data-testid="autosave-status-indicator"
        className={cn(
          'absolute top-3 left-3 sm:top-3.5 sm:left-4 z-20 flex items-center gap-1.5 px-2 py-1 rounded-full text-[11px] font-body font-medium transition-opacity duration-300 select-none pointer-events-none',
          !saved || showJustSaved
            ? 'opacity-100 bg-black/20 text-[var(--fab-text)]/90 border border-[var(--fab-text)]/15'
            : 'opacity-0'
        )}
      >
        {!saved ? (
          <>
            <RefreshCw size={12} className="animate-spin text-[var(--brass-light)] shrink-0" />
            <span className="hidden sm:inline">{t('saving')}</span>
          </>
        ) : showJustSaved ? (
          <>
            <Check size={12} className="text-[var(--fab-text)] shrink-0" strokeWidth={2.5} />
            <span className="hidden sm:inline">{t('saved')}</span>
          </>
        ) : null}
      </div>

      {spirit.spiritType && (
        <span className="font-editorial text-xs sm:text-sm uppercase font-semibold tracking-[0.2em] text-[var(--brass-light)]">
          {spirit.spiritType}
        </span>
      )}

      <h1 className="font-editorial text-xl sm:text-2xl lg:text-3xl font-bold uppercase tracking-wide text-[var(--fab-text)] leading-tight w-full max-w-4xl mx-auto break-words px-1">
        {displayName}
      </h1>

      {subtitleLocation && (
        <p className="font-editorial text-xs sm:text-sm uppercase tracking-[0.15em] text-[var(--brass-light)] font-medium w-full max-w-3xl mx-auto break-words px-1">
          {subtitleLocation}
        </p>
      )}
    </div>
  );
}
