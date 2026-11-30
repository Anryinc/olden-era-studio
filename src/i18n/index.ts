import { ru, ruPatterns } from "./ru";

/**
 * Minimal i18n: UI strings are written in English in the source (upstream code) and wrapped in t().
 * Russian is the default locale; English is kept as a fallback (and is used by the upstream test-suite).
 * Strings that are already Russian simply pass through.
 */
export type Locale = "ru" | "en";

const STORAGE_KEY = "olden-era-studio.locale";

function readStoredLocale(): Locale | undefined {
  try {
    const value = globalThis.localStorage?.getItem(STORAGE_KEY);
    return value === "en" || value === "ru" ? value : undefined;
  } catch {
    return undefined;
  }
}

let currentLocale: Locale = readStoredLocale() ?? "ru";

export function getLocale(): Locale {
  return currentLocale;
}

export function setLocale(locale: Locale, persist = false): void {
  currentLocale = locale;
  if (!persist) return;
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, locale);
  } catch {
    // Ignore storage failures.
  }
}

function interpolate(text: string, params?: Record<string, string | number>): string {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, key: string) => (key in params ? String(params[key]) : match));
}

export function translate(text: string): string {
  if (currentLocale !== "ru" || !text) return text;
  const exact = ru[text];
  if (exact !== undefined) return exact;
  const trimmed = text.trim();
  if (trimmed !== text) {
    const inner = ru[trimmed];
    if (inner !== undefined) return text.replace(trimmed, inner);
  }
  for (const [pattern, replacement] of ruPatterns) {
    if (pattern.test(text)) return text.replace(pattern, replacement);
  }
  return text;
}

export function t(text: string, params?: Record<string, string | number>): string {
  return interpolate(translate(text), params);
}

/** Russian plural form: 1 город, 2 города, 5 городов. */
export function ruPlural(n: number, one: string, few: string, many: string): string {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return many;
  if (last === 1) return one;
  if (last >= 2 && last <= 4) return few;
  return many;
}
