import {
  DEFAULT_LOCALE,
  detectLocale,
  isLocale,
  persistLocale,
  type Locale,
} from "@/lib/i18n";

export type LabSettings = {
  thinking: boolean;
  locale: Locale;
};

export const LAB_SETTINGS_KEY = "chat-lab:settings";

export const DEFAULT_LAB_SETTINGS: LabSettings = {
  thinking: true,
  locale: DEFAULT_LOCALE,
};

export function loadLabSettings(): LabSettings {
  if (typeof window === "undefined") return DEFAULT_LAB_SETTINGS;

  let thinking = DEFAULT_LAB_SETTINGS.thinking;
  let locale = detectLocale();

  try {
    const raw = localStorage.getItem(LAB_SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LabSettings>;
      if (typeof parsed.thinking === "boolean") thinking = parsed.thinking;
      if (isLocale(parsed.locale)) locale = parsed.locale;
    }
  } catch {
    /* ignore */
  }

  return { thinking, locale };
}

export function saveLabSettings(settings: LabSettings) {
  try {
    localStorage.setItem(LAB_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    /* ignore */
  }
  persistLocale(settings.locale);
}
