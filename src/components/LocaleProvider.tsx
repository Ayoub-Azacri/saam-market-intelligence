'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { DICT, type UiDict, type UiLocale, UI_LOCALES } from '@/lib/i18n';
import { PageTranslator } from './PageTranslator';

const STORAGE_KEY = 'nj_ui_locale_v1';

interface LocaleContextValue {
  locale: UiLocale;
  setLocale: (next: UiLocale) => void;
  t: UiDict;
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: 'fr',
  setLocale: () => {},
  t: DICT.fr,
});

function isUiLocale(value: unknown): value is UiLocale {
  return UI_LOCALES.some((item) => item.code === value);
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<UiLocale>('fr');

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (isUiLocale(saved)) {
        setLocaleState(saved);
        document.documentElement.lang = saved;
      }
    } catch {
      /* localStorage unavailable */
    }
  }, []);

  function setLocale(next: UiLocale) {
    setLocaleState(next);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = next;
    }
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* localStorage unavailable */
    }
  }

  return (
    <LocaleContext.Provider value={{ locale, setLocale, t: DICT[locale] }}>
      {children}
      <PageTranslator />
    </LocaleContext.Provider>
  );
}

export function useLocale() {
  return useContext(LocaleContext);
}
