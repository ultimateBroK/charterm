export type Locale = "en" | "vi";

export const LOCALES: Locale[] = ["en", "vi"];

export const LOCALE_LABEL: Record<Locale, string> = {
  en: "English",
  vi: "Tiếng Việt",
};

/** SSR / first paint fallback before client detect. */
export const DEFAULT_LOCALE: Locale = "vi";

export const LOCALE_STORAGE_KEY = "chat-lab:locale";

export function isLocale(v: unknown): v is Locale {
  return v === "en" || v === "vi";
}

/** Prefer saved locale, then browser language, then default. */
export function detectLocale(): Locale {
  if (typeof window === "undefined") return DEFAULT_LOCALE;
  try {
    const raw = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (isLocale(raw)) return raw;
  } catch {
    /* ignore */
  }
  try {
    const nav = navigator.language?.toLowerCase() ?? "";
    if (nav.startsWith("vi")) return "vi";
    if (nav.startsWith("en")) return "en";
  } catch {
    /* ignore */
  }
  return DEFAULT_LOCALE;
}

export function persistLocale(locale: Locale) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    window.dispatchEvent(
      new CustomEvent("chat-lab:locale-changed", { detail: locale }),
    );
  } catch {
    /* ignore */
  }
}
