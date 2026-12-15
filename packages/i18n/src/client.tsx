"use client";

/**
 * React binding for @robotics/i18n — the client layer.
 *
 * Import this entry ("@robotics/i18n/client") from components marked
 * "use client" and from client components' parent server files (server
 * components may import the provider from here).
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  resolveLocale,
  translate,
  STORAGE_KEY,
  type I18nDicts,
  type Locale,
} from "@robotics/i18n";

export * from "@robotics/i18n";

export interface I18nValue {
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
  dicts: I18nDicts;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({
  dicts,
  children,
}: {
  dicts: I18nDicts;
  children: ReactNode;
}) {
  // English at prerender; locale from storage/navigator applies after mount.
  const [locale, setLocaleState] = useState<Locale>("en");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "en" || saved === "id") {
        setLocaleState(saved);
        return;
      }
    } catch {
      // storage unavailable — fall through to navigator
    }
    const nav = resolveLocale(window.navigator?.language);
    if (nav && nav !== "en") setLocaleState(nav);
  }, []);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    try {
      window.localStorage.setItem(STORAGE_KEY, l);
    } catch {
      // ignore — session-only preference
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const value = useMemo<I18nValue>(
    () => ({
      locale,
      setLocale,
      dicts,
      t: (key, vars) => translate(dicts, locale, key, vars),
    }),
    [locale, setLocale, dicts],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside <I18nProvider>");
  return ctx;
}

/** Convenience: just the translate function for the current locale. */
export function useT(): I18nValue["t"] {
  return useI18n().t;
}
