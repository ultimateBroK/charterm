"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  type ReactNode,
} from "react";

import {
  DEFAULT_LOCALE,
  type Locale,
  persistLocale,
} from "./locale";
import { MESSAGES, type Messages } from "./messages";

type I18nContextValue = {
  locale: Locale;
  t: Messages;
  setLocale: (locale: Locale) => void;
};

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({
  locale,
  onLocaleChange,
  children,
}: {
  locale: Locale;
  onLocaleChange?: (locale: Locale) => void;
  children: ReactNode;
}) {
  const setLocale = useCallback(
    (next: Locale) => {
      persistLocale(next);
      onLocaleChange?.(next);
    },
    [onLocaleChange],
  );

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.lang = locale;
  }, [locale]);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      t: MESSAGES[locale] ?? MESSAGES[DEFAULT_LOCALE],
      setLocale,
    }),
    [locale, setLocale],
  );

  return (
    <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
  );
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    // Safe fallback for components rendered outside provider (SSR edge / tests)
    return {
      locale: DEFAULT_LOCALE,
      t: MESSAGES[DEFAULT_LOCALE],
      setLocale: () => {},
    };
  }
  return ctx;
}
