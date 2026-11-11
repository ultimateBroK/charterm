import { getMigratedLocalStorageItem } from "@/lib/common/storage";

export type Locale = "en" | "vi";

export const LOCALES: Locale[] = ["en", "vi"];

export const LOCALE_LABEL: Record<Locale, string> = {
  en: "English",
  vi: "Tiếng Việt",
};

/** SSR / first paint fallback before client detect. */
export const DEFAULT_LOCALE: Locale = "vi";

export const LOCALE_STORAGE_KEY = "charterm:locale";
const LEGACY_LOCALE_STORAGE_KEY = "chat-lab:locale";

export function isLocale(v: unknown): v is Locale {
  return v === "en" || v === "vi";
}

function readLocaleCookie(key: string): Locale | null {
  if (typeof document === "undefined") return null;
  try {
    const match = document.cookie.match(
      new RegExp(`(?:^|; )${key.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&")}=([^;]*)`),
    );
    if (match && isLocale(match[1])) return match[1];
  } catch {
    /* ignore */
  }
  return null;
}

/** Prefer saved locale, then browser language, then default. */
export function detectLocale(): Locale {
  if (typeof window === "undefined") return DEFAULT_LOCALE;
  const raw = getMigratedLocalStorageItem(LOCALE_STORAGE_KEY, LEGACY_LOCALE_STORAGE_KEY);
  if (isLocale(raw)) return raw;
  const cookieLocale = readLocaleCookie(LOCALE_STORAGE_KEY) ?? readLocaleCookie(LEGACY_LOCALE_STORAGE_KEY);
  if (cookieLocale) return cookieLocale;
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
  if (typeof document !== "undefined") {
    try {
      document.cookie = `${LOCALE_STORAGE_KEY}=${locale}; path=/; max-age=31536000; SameSite=Lax`;
    } catch {
      /* ignore */
    }
  }
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    window.dispatchEvent(
      new CustomEvent("charterm:locale-changed", { detail: locale }),
    );
  } catch {
    /* ignore */
  }
}
