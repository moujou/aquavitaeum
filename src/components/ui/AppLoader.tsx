'use client';

import React, { useState, useEffect } from 'react';
import { WhiskyLogo } from '@/components/ui/WhiskyLogo';
import { useLanguage } from '@/context/LanguageContext';
import type { TranslationKey } from '@/lib/i18n/translations';

export const APP_LOADING_PHRASE_KEYS: readonly TranslationKey[] = [
  'loadingPhrase1',
  'loadingPhrase2',
  'loadingPhrase3',
  'loadingPhrase4',
  'loadingPhrase5',
  'loadingPhrase6',
  'loadingPhrase7',
] as const;

const ROTATION_INTERVAL_MS = 2200;

export default function AppLoader() {
  const { t } = useLanguage();
  const [phraseIndex, setPhraseIndex] = useState<number>(() => {
    if (typeof window === 'undefined') return 0;
    return Math.floor(Math.random() * APP_LOADING_PHRASE_KEYS.length);
  });

  useEffect(() => {
    const timer = setInterval(() => {
      setPhraseIndex((prev) => (prev + 1) % APP_LOADING_PHRASE_KEYS.length);
    }, ROTATION_INTERVAL_MS);
    return () => clearInterval(timer);
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[var(--pub-bg)] select-none text-center"
      suppressHydrationWarning
    >
      <div className="w-16 h-16 rounded-full border border-[var(--forest-green)]/40 flex items-center justify-center bg-[var(--wood-dark)]/10 mb-4 shadow-[0_0_25px_rgba(35,115,71,0.20)] animate-pulse">
        <WhiskyLogo size={32} className="text-[var(--forest-green)]" />
      </div>
      <h2
        className="font-display text-sm font-semibold text-[var(--forest-green)] tracking-wide animate-pulse"
        suppressHydrationWarning
      >
        {t(APP_LOADING_PHRASE_KEYS[phraseIndex])}
      </h2>
    </div>
  );
}
