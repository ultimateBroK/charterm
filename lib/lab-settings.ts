import {
  DEFAULT_FOREX_DATA_SOURCE,
  isForexDataSource,
  type ForexDataSource,
} from "@/lib/forex/data-source";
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
  /** Market data provider preference (synced to server SQLite). */
  dataSource: ForexDataSource;
};

export const LAB_SETTINGS_KEY = "chat-lab:settings";

export const DEFAULT_LAB_SETTINGS: LabSettings = {
  thinking: true,
  locale: DEFAULT_LOCALE,
  dataSource: DEFAULT_FOREX_DATA_SOURCE,
};

export function loadLabSettings(): LabSettings {
  if (typeof window === "undefined") return DEFAULT_LAB_SETTINGS;

  let thinking = DEFAULT_LAB_SETTINGS.thinking;
  let locale = detectLocale();
  let dataSource = DEFAULT_LAB_SETTINGS.dataSource;

  try {
    const raw = localStorage.getItem(LAB_SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LabSettings>;
      if (typeof parsed.thinking === "boolean") thinking = parsed.thinking;
      if (isLocale(parsed.locale)) locale = parsed.locale;
      if (isForexDataSource(parsed.dataSource)) dataSource = parsed.dataSource;
    }
  } catch {
    /* ignore */
  }

  return { thinking, locale, dataSource };
}

export function saveLabSettings(settings: LabSettings) {
  try {
    localStorage.setItem(LAB_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    /* ignore */
  }
  persistLocale(settings.locale);
}

/** Persist data source to server (desk prefs SQLite). */
export async function persistDataSourceToServer(
  dataSource: ForexDataSource,
): Promise<void> {
  const res = await fetch("/api/desk/prefs", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
    body: JSON.stringify({ dataSource }),
  });
  const json = (await res.json().catch(() => ({}))) as {
    error?: string;
    dataSource?: string;
  };
  if (!res.ok) {
    throw new Error(json.error || `HTTP ${res.status}`);
  }
}

/** Load data source from server prefs (authoritative for series fetch). */
export async function fetchServerDataSource(): Promise<ForexDataSource> {
  try {
    const res = await fetch("/api/desk/prefs", {
      method: "GET",
      cache: "no-store",
    });
    if (!res.ok) return DEFAULT_FOREX_DATA_SOURCE;
    const json = (await res.json()) as { dataSource?: string };
    if (isForexDataSource(json.dataSource)) return json.dataSource;
  } catch {
    /* ignore */
  }
  return DEFAULT_FOREX_DATA_SOURCE;
}
