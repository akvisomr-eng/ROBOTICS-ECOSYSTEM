/**
 * i18n — pure utilities and dictionary construction.
 *
 * Server-safe: no React, no client directives. The provider/hooks live in
 * ./react.tsx (which re-exports nothing from here for app convenience — apps
 * import pure helpers from this file and client hooks from "@robotics/i18n"
 * through the package entry, which re-exports both layers).
 *
 * Supported locales: English ("en") and Bahasa Indonesia ("id").
 * Static export renders English at build time; the provider hydrates the
 * saved/navigator locale on mount (documented behaviour — no middleware
 * needed for `output: "export"`).
 */

export type Locale = "en" | "id";

export const LOCALES: readonly Locale[] = ["en", "id"] as const;

export const LOCALE_LABELS: Record<Locale, string> = {
  en: "English",
  id: "Bahasa Indonesia",
};

export type Dictionary = Record<string, string>;

export interface I18nDicts {
  en: Dictionary;
  id: Dictionary;
}

/**
 * Declare a dictionary pair. The `id` side must contain every key present in
 * `en` — TypeScript fails the build on missing translations.
 */
export function defineDict<T extends Dictionary>(d: {
  en: T;
  id: Record<keyof T, string>;
}): { en: T; id: Record<keyof T, string> } {
  return d;
}

/** Pure lookup with fallback: requested locale → English → key itself. */
export function translate(
  dicts: I18nDicts,
  locale: Locale,
  key: string,
  vars?: Record<string, string | number>,
): string {
  const raw = dicts[locale]?.[key] ?? dicts.en[key] ?? key;
  if (!vars) return raw;
  return raw.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match,
  );
}

/** Resolve the preferred locale from a BCP-47 tag (e.g. "id-ID" → "id"). */
export function resolveLocale(tag: string | undefined | null): Locale | null {
  if (!tag) return null;
  const lower = tag.toLowerCase();
  if (lower === "id" || lower.startsWith("id-")) return "id";
  if (lower === "en" || lower.startsWith("en-")) return "en";
  return null;
}

export const STORAGE_KEY = "rc.locale";
