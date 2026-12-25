'use client';

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  type ReactNode,
} from 'react';
import { Language, TranslationKey, t as translate } from '@/lib/i18n/translations';
import { STORAGE_KEYS } from '@/lib/storage-keys';

interface LanguageContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: TranslationKey) => string;
}

const DEFAULT_LANGUAGE_CONTEXT: LanguageContextValue = {
  language: 'EN',
  setLanguage: () => {},
  t: (key: TranslationKey) => translate(key, 'EN'),
};

const LanguageContext = createContext<LanguageContextValue>(DEFAULT_LANGUAGE_CONTEXT);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    if (typeof window !== 'undefined') {
      const cached = window.localStorage.getItem(STORAGE_KEYS.language);
      if (cached === 'DE' || cached === 'EN') {
        return cached as Language;
      }
      const browserLang = window.navigator.language;
      if (browserLang.startsWith('de')) {
        return 'DE';
      }
    }
    return 'EN';
  });

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language.toLowerCase();
    }
  }, [language]);

  const setLanguage = useCallback((newLang: Language) => {
    setLanguageState(newLang);

    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(STORAGE_KEYS.language, newLang);
      } catch {
        // Ignore storage quota error
      }
    }
  }, []);

  const t = useCallback((key: TranslationKey) => translate(key, language), [language]);

  const value = useMemo<LanguageContextValue>(
    () => ({ language, setLanguage, t }),
    [language, setLanguage, t]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
