import {
  DEFAULT_FOREX_DATA_SOURCE,
  isForexDataSource,
  type ForexDataSource,
} from "@/lib/forex/data-source";
import {
  DEFAULT_LOCALE,
  LOCALE_STORAGE_KEY,
  detectLocale,
  isLocale,
  persistLocale,
  type Locale,
} from "@/lib/i18n";
import {
  loadApiKeys,
  saveApiKeys,
  PROVIDERS,
  type ApiKeys,
  type ProviderId,
} from "@/lib/ai/providers";
import { getMigratedLocalStorageItem } from "@/lib/common/storage";

export type PlaybookSoundPack = "studio" | "meme";

export type PlaybookSoundSettings = {
  enabled: boolean;
  volume: number; // 0..1
  pack?: PlaybookSoundPack;
  onSignal: boolean;
  onFill: boolean;
  onTp1: boolean;
  onTp2: boolean;
  onSl: boolean;
};

export const DEFAULT_PLAYBOOK_SOUND_SETTINGS: PlaybookSoundSettings = {
  enabled: true,
  volume: 0.7,
  pack: "studio",
  onSignal: true,
  onFill: true,
  onTp1: true,
  onTp2: true,
  onSl: true,
};

export function sanitizePlaybookSoundSettings(
  raw?: Partial<PlaybookSoundSettings> | null,
): PlaybookSoundSettings {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_PLAYBOOK_SOUND_SETTINGS };
  }
  const vol =
    typeof raw.volume === "number" && Number.isFinite(raw.volume)
      ? Math.max(0, Math.min(1, Number(raw.volume.toFixed(2))))
      : DEFAULT_PLAYBOOK_SOUND_SETTINGS.volume;
  const pack: PlaybookSoundPack = raw.pack === "meme" ? "meme" : "studio";
  return {
    enabled: typeof raw.enabled === "boolean" ? raw.enabled : DEFAULT_PLAYBOOK_SOUND_SETTINGS.enabled,
    volume: vol,
    pack,
    onSignal: typeof raw.onSignal === "boolean" ? raw.onSignal : DEFAULT_PLAYBOOK_SOUND_SETTINGS.onSignal,
    onFill: typeof raw.onFill === "boolean" ? raw.onFill : DEFAULT_PLAYBOOK_SOUND_SETTINGS.onFill,
    onTp1: typeof raw.onTp1 === "boolean" ? raw.onTp1 : DEFAULT_PLAYBOOK_SOUND_SETTINGS.onTp1,
    onTp2: typeof raw.onTp2 === "boolean" ? raw.onTp2 : DEFAULT_PLAYBOOK_SOUND_SETTINGS.onTp2,
    onSl: typeof raw.onSl === "boolean" ? raw.onSl : DEFAULT_PLAYBOOK_SOUND_SETTINGS.onSl,
  };
}

export type LabSettings = {
  thinking: boolean;
  locale: Locale;
  /** Market data provider preference (synced to server SQLite). */
  dataSource: ForexDataSource;
  /** AI model provider */
  provider: ProviderId;
  /** Model ID within the provider */
  modelId: string;
  /** Client-side API keys (never sent to server, only via chat request header) */
  apiKeys: ApiKeys;
  /** Playbook audio notifications for setups, fills, TP1/TP2, and SL */
  playbookSounds?: PlaybookSoundSettings;
};

export const LAB_SETTINGS_KEY = "charterm:settings";
const LEGACY_LAB_SETTINGS_KEY = "chat-lab:settings";

export const DEFAULT_LAB_SETTINGS: LabSettings = {
  thinking: true,
  locale: DEFAULT_LOCALE,
  dataSource: DEFAULT_FOREX_DATA_SOURCE,
  provider: "deepseek",
  modelId: "deepseek-flash",
  apiKeys: {},
  playbookSounds: { ...DEFAULT_PLAYBOOK_SOUND_SETTINGS },
};

export function loadLabSettings(): LabSettings {
  if (typeof window === "undefined") return DEFAULT_LAB_SETTINGS;

  let thinking = DEFAULT_LAB_SETTINGS.thinking;
  let locale = detectLocale();
  let dataSource = DEFAULT_LAB_SETTINGS.dataSource;
  let provider: ProviderId = DEFAULT_LAB_SETTINGS.provider;
  let modelId = DEFAULT_LAB_SETTINGS.modelId;
  let playbookSounds: PlaybookSoundSettings = { ...DEFAULT_PLAYBOOK_SOUND_SETTINGS };
  const apiKeys = loadApiKeys();

  try {
    const raw = getMigratedLocalStorageItem(LAB_SETTINGS_KEY, LEGACY_LAB_SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LabSettings>;
      if (typeof parsed.thinking === "boolean") thinking = parsed.thinking;
      if (isLocale(parsed.locale)) locale = parsed.locale;
      if (isForexDataSource(parsed.dataSource)) dataSource = parsed.dataSource;
      if (parsed.provider && PROVIDERS[parsed.provider]) provider = parsed.provider;
      if (typeof parsed.modelId === "string") modelId = parsed.modelId;
      if (parsed.playbookSounds) {
        playbookSounds = sanitizePlaybookSoundSettings(parsed.playbookSounds);
      }
    }
  } catch {
    /* ignore */
  }

  // Sanitize modelId: ensure modelId matches provider (for preset providers with fixed lists)
  const providerDef = PROVIDERS[provider];
  if (providerDef) {
    if (providerDef.models.length > 0) {
      const isValidForProvider = providerDef.models.some((m: { id: string }) => m.id === modelId);
      if (!isValidForProvider) {
        modelId = providerDef.defaultModel || providerDef.models[0]?.id || "deepseek-flash";
      }
    } else if (!modelId) {
      modelId = providerDef.defaultModel || "local-model";
    }
  }

  return { thinking, locale, dataSource, provider, modelId, apiKeys, playbookSounds };
}

export function saveLabSettings(settings: LabSettings) {
  if (typeof document !== "undefined") {
    try {
      document.cookie = `${LOCALE_STORAGE_KEY}=${settings.locale}; path=/; max-age=31536000; SameSite=Lax`;
    } catch {
      /* ignore */
    }
  }
  if (typeof window === "undefined") return;
  try {
    if (settings.apiKeys && typeof settings.apiKeys === "object") {
      saveApiKeys(settings.apiKeys);
    }
    const { apiKeys: _, ...rest } = settings;
    localStorage.setItem(LAB_SETTINGS_KEY, JSON.stringify(rest));
  } catch {
    /* ignore */
  }
  persistLocale(settings.locale);
  try {
    window.dispatchEvent(
      new CustomEvent("charterm:settings-changed", { detail: settings }),
    );
    window.dispatchEvent(
      new CustomEvent("charterm:locale-changed", { detail: settings.locale }),
    );
  } catch {
    /* ignore */
  }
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
