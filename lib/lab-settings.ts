import { setMt5Enabled } from "@/lib/mt5/enabled";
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
import {
  CHART_APPEARANCE_PREF_KEY,
  UI_TEXT_SCALE_CONFIG,
  normalizeUiTextScale,
  type UiTextScale,
} from "@/lib/desk/chart-appearance";
import {
  COLOR_PALETTES,
  COLOR_PALETTE_IDS,
  DEFAULT_COLOR_PALETTE,
  applyColorPaletteToDom,
  isColorPaletteId,
  normalizeColorPalette,
  type ColorPaletteId,
} from "@/lib/desk/color-palette";
import {
  DEFAULT_DISPLAY_TIMEZONE,
  DISPLAY_TIMEZONES,
  DISPLAY_TIMEZONE_IDS,
  isDisplayTimezoneId,
  normalizeDisplayTimezone,
  type DisplayTimezoneId,
} from "@/lib/time/timezone-pref";

export {
  COLOR_PALETTES,
  COLOR_PALETTE_IDS,
  DEFAULT_COLOR_PALETTE,
  DEFAULT_DISPLAY_TIMEZONE,
  DISPLAY_TIMEZONES,
  DISPLAY_TIMEZONE_IDS,
  UI_TEXT_SCALE_CONFIG,
  applyColorPaletteToDom,
  isColorPaletteId,
  isDisplayTimezoneId,
  normalizeColorPalette,
  normalizeDisplayTimezone,
  normalizeUiTextScale,
  type ColorPaletteId,
  type DisplayTimezoneId,
  type UiTextScale,
};

export function isUiTextScale(raw: unknown): raw is UiTextScale {
  return raw === "compact" || raw === "standard" || raw === "large";
}

export const TRADING_SOUND_PACKS = [
  "tos",
  "mt5",
  "ctrader",
  "bloomberg",
  "binance",
  "robinhood",
  "voice",
] as const;

export type TradingSoundPack = (typeof TRADING_SOUND_PACKS)[number];
export type TradingSoundVoiceLang = "en" | "vi";

export const TRADING_TTS_ENGINES = ["kokoro", "browser"] as const;
export type TradingTtsEngine = (typeof TRADING_TTS_ENGINES)[number];

export type TradingSoundSettings = {
  enabled: boolean;
  volume: number; // 0..1
  pack: TradingSoundPack;
  voiceLang: TradingSoundVoiceLang;
  /** Neural TTS engine: Local AI (Kokoro-82M EN + Piper VI offline) or Browser fallback */
  ttsEngine: TradingTtsEngine;
  /** Selected English voice ID (e.g. "af_heart", "am_michael", "bm_george", "af_bella") */
  ttsVoiceEn: string;
  /** Selected Vietnamese voice ID (e.g. "vi_VN-vais1000-medium") */
  ttsVoiceVi: string;
  /** Speech speed multiplier (0.85..1.3, default 1.05) */
  ttsSpeed: number;
  /** Speak event callout after sound effect on non-voice packs as well */
  voiceAfterSound: boolean;
  /** Include execution/close price and TP/SL levels in the spoken callout */
  voiceIncludePrice: boolean;
  /** Include realized profit/loss on trade close callouts */
  voiceIncludeProfit: boolean;
  /** Announce distinct order types (Market, Limit, Stop, Stop Limit, Chase) in voice callouts */
  voiceAnnounceOrderType: boolean;
  onOrderOpen: boolean;
  /** Sound + voice alerts when pending orders (Limit / Stop / Chase) are placed or cancelled */
  onPendingOrder: boolean;
  onTpHit: boolean;
  onSlHit: boolean;
  onManualCloseProfit: boolean;
  onManualCloseLoss: boolean;
  onManualCloseBe: boolean;
  onPartialClose: boolean;
  onSlTpModify: boolean;
};

export const DEFAULT_TRADING_SOUND_SETTINGS: TradingSoundSettings = {
  enabled: true,
  volume: 1,
  pack: "tos",
  voiceLang: "en",
  ttsEngine: "kokoro",
  ttsVoiceEn: "af_heart",
  ttsVoiceVi: "vi_VN-vais1000-medium",
  ttsSpeed: 1.05,
  voiceAfterSound: false,
  voiceIncludePrice: true,
  voiceIncludeProfit: true,
  voiceAnnounceOrderType: true,
  onOrderOpen: true,
  onPendingOrder: true,
  onTpHit: true,
  onSlHit: true,
  onManualCloseProfit: true,
  onManualCloseLoss: true,
  onManualCloseBe: true,
  onPartialClose: true,
  onSlTpModify: true,
};

function isTradingSoundPack(v: unknown): v is TradingSoundPack {
  return (
    typeof v === "string" &&
    (TRADING_SOUND_PACKS as readonly string[]).includes(v)
  );
}

function isTradingTtsEngine(v: unknown): v is TradingTtsEngine {
  return (
    typeof v === "string" &&
    (TRADING_TTS_ENGINES as readonly string[]).includes(v)
  );
}

export function sanitizeTradingSoundSettings(
  raw?: Partial<TradingSoundSettings> | null,
): TradingSoundSettings {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_TRADING_SOUND_SETTINGS };
  }
  const vol =
    typeof raw.volume === "number" && Number.isFinite(raw.volume)
      ? Math.max(0, Math.min(1, Number(raw.volume.toFixed(2))))
      : DEFAULT_TRADING_SOUND_SETTINGS.volume;
  const pack: TradingSoundPack = isTradingSoundPack(raw.pack)
    ? raw.pack
    : DEFAULT_TRADING_SOUND_SETTINGS.pack;
  const voiceLang: TradingSoundVoiceLang = raw.voiceLang === "vi" ? "vi" : "en";
  // Auto-migrate legacy "edge" engine selection to local "kokoro"
  const ttsEngine: TradingTtsEngine = isTradingTtsEngine(raw.ttsEngine)
    ? raw.ttsEngine
    : DEFAULT_TRADING_SOUND_SETTINGS.ttsEngine;
  const rawVoiceEn = typeof raw.ttsVoiceEn === "string" ? raw.ttsVoiceEn.trim() : "";
  const ttsVoiceEn =
    rawVoiceEn && !rawVoiceEn.endsWith("Neural")
      ? rawVoiceEn
      : DEFAULT_TRADING_SOUND_SETTINGS.ttsVoiceEn;
  const rawVoiceVi = typeof raw.ttsVoiceVi === "string" ? raw.ttsVoiceVi.trim() : "";
  const ttsVoiceVi =
    rawVoiceVi && !rawVoiceVi.endsWith("Neural")
      ? rawVoiceVi
      : DEFAULT_TRADING_SOUND_SETTINGS.ttsVoiceVi;
  const ttsSpeed =
    typeof raw.ttsSpeed === "number" && Number.isFinite(raw.ttsSpeed)
      ? Math.max(0.85, Math.min(1.3, Number(raw.ttsSpeed.toFixed(2))))
      : DEFAULT_TRADING_SOUND_SETTINGS.ttsSpeed;
  return {
    enabled:
      typeof raw.enabled === "boolean"
        ? raw.enabled
        : DEFAULT_TRADING_SOUND_SETTINGS.enabled,
    volume: vol,
    pack,
    voiceLang,
    ttsEngine,
    ttsVoiceEn,
    ttsVoiceVi,
    ttsSpeed,
    voiceAfterSound:
      typeof raw.voiceAfterSound === "boolean"
        ? raw.voiceAfterSound
        : DEFAULT_TRADING_SOUND_SETTINGS.voiceAfterSound,
    voiceIncludePrice:
      typeof raw.voiceIncludePrice === "boolean"
        ? raw.voiceIncludePrice
        : DEFAULT_TRADING_SOUND_SETTINGS.voiceIncludePrice,
    voiceIncludeProfit:
      typeof raw.voiceIncludeProfit === "boolean"
        ? raw.voiceIncludeProfit
        : DEFAULT_TRADING_SOUND_SETTINGS.voiceIncludeProfit,
    voiceAnnounceOrderType:
      typeof raw.voiceAnnounceOrderType === "boolean"
        ? raw.voiceAnnounceOrderType
        : DEFAULT_TRADING_SOUND_SETTINGS.voiceAnnounceOrderType,
    onOrderOpen:
      typeof raw.onOrderOpen === "boolean"
        ? raw.onOrderOpen
        : DEFAULT_TRADING_SOUND_SETTINGS.onOrderOpen,
    onPendingOrder:
      typeof raw.onPendingOrder === "boolean"
        ? raw.onPendingOrder
        : DEFAULT_TRADING_SOUND_SETTINGS.onPendingOrder,
    onTpHit:
      typeof raw.onTpHit === "boolean"
        ? raw.onTpHit
        : DEFAULT_TRADING_SOUND_SETTINGS.onTpHit,
    onSlHit:
      typeof raw.onSlHit === "boolean"
        ? raw.onSlHit
        : DEFAULT_TRADING_SOUND_SETTINGS.onSlHit,
    onManualCloseProfit:
      typeof raw.onManualCloseProfit === "boolean"
        ? raw.onManualCloseProfit
        : DEFAULT_TRADING_SOUND_SETTINGS.onManualCloseProfit,
    onManualCloseLoss:
      typeof raw.onManualCloseLoss === "boolean"
        ? raw.onManualCloseLoss
        : DEFAULT_TRADING_SOUND_SETTINGS.onManualCloseLoss,
    onManualCloseBe:
      typeof raw.onManualCloseBe === "boolean"
        ? raw.onManualCloseBe
        : DEFAULT_TRADING_SOUND_SETTINGS.onManualCloseBe,
    onPartialClose:
      typeof raw.onPartialClose === "boolean"
        ? raw.onPartialClose
        : DEFAULT_TRADING_SOUND_SETTINGS.onPartialClose,
    onSlTpModify:
      typeof raw.onSlTpModify === "boolean"
        ? raw.onSlTpModify
        : DEFAULT_TRADING_SOUND_SETTINGS.onSlTpModify,
  };
}

export function isTradingSoundAudible(
  sound: Pick<TradingSoundSettings, "enabled" | "volume">,
): boolean {
  return Boolean(sound.enabled && sound.volume > 0);
}

export function toggleTradingSoundMute(
  sound: TradingSoundSettings,
  restoreVolume?: number,
): TradingSoundSettings {
  if (isTradingSoundAudible(sound)) {
    return sanitizeTradingSoundSettings({ ...sound, enabled: false });
  }
  const nextVolume =
    sound.volume > 0
      ? sound.volume
      : restoreVolume && restoreVolume > 0
        ? restoreVolume
        : DEFAULT_TRADING_SOUND_SETTINGS.volume;
  return sanitizeTradingSoundSettings({ ...sound, enabled: true, volume: nextVolume });
}

export const TRACKING_ACCOUNT_MODES = ["auto", "mt5", "propr"] as const;
export type TrackingAccountMode = (typeof TRACKING_ACCOUNT_MODES)[number];

export type TrackingAccountPreference = {
  /**
   * - "auto": prioritize live MT5 when detected; fallback to Propr Live when MT5 is offline
   * - "mt5": lock tracking to MetaTrader 5
   * - "propr": lock tracking to selected Propr Live account even if MT5 is connected
   */
  mode: TrackingAccountMode;
  proprAccountId?: string | null;
};

export const DEFAULT_TRACKING_ACCOUNT: TrackingAccountPreference = {
  mode: "auto",
  proprAccountId: null,
};

export function sanitizeTrackingAccountPreference(
  raw?: Partial<TrackingAccountPreference> | null,
): TrackingAccountPreference {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_TRACKING_ACCOUNT };
  }
  const mode: TrackingAccountMode =
    raw.mode === "mt5" || raw.mode === "propr" || raw.mode === "auto"
      ? raw.mode
      : DEFAULT_TRACKING_ACCOUNT.mode;
  const proprAccountId =
    typeof raw.proprAccountId === "string" && raw.proprAccountId.trim()
      ? raw.proprAccountId.trim()
      : null;
  return { mode, proprAccountId };
}

export const AI_OUTPUT_LOCALES = ["auto", "vi", "en"] as const;
export type AiOutputLocale = (typeof AI_OUTPUT_LOCALES)[number];

export function isAiOutputLocale(raw: unknown): raw is AiOutputLocale {
  return raw === "auto" || raw === "vi" || raw === "en";
}

export function resolveAiOutputLocale(
  settings: Pick<LabSettings, "locale" | "aiOutputLocale">,
): Locale {
  if (settings.aiOutputLocale === "vi" || settings.aiOutputLocale === "en") {
    return settings.aiOutputLocale;
  }
  return settings.locale;
}

export type LabSettings = {
  thinking: boolean;
  locale: Locale;
  /** Preferred output language for AI chat replies and tool explanations (`auto` follows UI locale). */
  aiOutputLocale?: AiOutputLocale;
  /** Market data provider preference (synced to server SQLite). */
  dataSource: ForexDataSource;
  /** Live account tracking preference across Terminal, StatusBar, and Portfolio */
  trackingAccount?: TrackingAccountPreference;
  /** AI model provider */
  provider: ProviderId;
  /** Model ID within the provider */
  modelId: string;
  /** Global UI & chart axis text scale */
  textScale?: UiTextScale;
  /** Global color template (Emerald & Crimson default, Emerald & Amber) */
  colorPalette?: ColorPaletteId;
  /** Global display & day-grouping timezone across charts, journals, and calendars */
  displayTimezone?: DisplayTimezoneId;
  /** Client-side API keys (never sent to server, only via chat request header) */
  apiKeys: ApiKeys;
  /** Live MT5 trading sound alerts (open, TP/SL, manual close, partial, modify) */
  tradingSounds?: TradingSoundSettings;
};

export const LAB_SETTINGS_KEY = "charterm:settings";
const LEGACY_LAB_SETTINGS_KEY = "chat-lab:settings";

export const DEFAULT_LAB_SETTINGS: LabSettings = {
  thinking: true,
  locale: DEFAULT_LOCALE,
  aiOutputLocale: "auto",
  dataSource: DEFAULT_FOREX_DATA_SOURCE,
  trackingAccount: { ...DEFAULT_TRACKING_ACCOUNT },
  textScale: "standard",
  colorPalette: DEFAULT_COLOR_PALETTE,
  displayTimezone: DEFAULT_DISPLAY_TIMEZONE,
  provider: "deepseek",
  modelId: "deepseek-flash",
  apiKeys: {},
  tradingSounds: { ...DEFAULT_TRADING_SOUND_SETTINGS },
};

export function loadLabSettings(): LabSettings {
  if (typeof window === "undefined") return DEFAULT_LAB_SETTINGS;

  let thinking = DEFAULT_LAB_SETTINGS.thinking;
  let locale = detectLocale();
  let aiOutputLocale: AiOutputLocale = "auto";
  let dataSource = DEFAULT_LAB_SETTINGS.dataSource;
  let trackingAccount: TrackingAccountPreference = { ...DEFAULT_TRACKING_ACCOUNT };
  let textScale: UiTextScale = DEFAULT_LAB_SETTINGS.textScale ?? "standard";
  let hasStoredTextScale = false;
  let colorPalette: ColorPaletteId = DEFAULT_COLOR_PALETTE;
  let displayTimezone: DisplayTimezoneId = DEFAULT_DISPLAY_TIMEZONE;
  let provider: ProviderId = DEFAULT_LAB_SETTINGS.provider;
  let modelId = DEFAULT_LAB_SETTINGS.modelId;
  let tradingSounds: TradingSoundSettings = { ...DEFAULT_TRADING_SOUND_SETTINGS };
  const apiKeys = loadApiKeys();

  try {
    const raw = getMigratedLocalStorageItem(LAB_SETTINGS_KEY, LEGACY_LAB_SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LabSettings>;
      if (typeof parsed.thinking === "boolean") thinking = parsed.thinking;
      if (isLocale(parsed.locale)) locale = parsed.locale;
      if (isAiOutputLocale(parsed.aiOutputLocale)) aiOutputLocale = parsed.aiOutputLocale;
      if (isForexDataSource(parsed.dataSource)) dataSource = parsed.dataSource;
      if (parsed.trackingAccount) {
        trackingAccount = sanitizeTrackingAccountPreference(parsed.trackingAccount);
      }
      if (isUiTextScale(parsed.textScale)) {
        textScale = parsed.textScale;
        hasStoredTextScale = true;
      }
      if (isColorPaletteId(parsed.colorPalette)) {
        colorPalette = parsed.colorPalette;
      }
      if (isDisplayTimezoneId(parsed.displayTimezone)) {
        displayTimezone = parsed.displayTimezone;
      }
      if (parsed.provider && PROVIDERS[parsed.provider]) provider = parsed.provider;
      if (typeof parsed.modelId === "string") modelId = parsed.modelId;
      if (parsed.tradingSounds) {
        tradingSounds = sanitizeTradingSoundSettings(parsed.tradingSounds);
      }
    }
  } catch {
    /* ignore */
  }

  if (!hasStoredTextScale) {
    try {
      const legacyChartRaw = localStorage.getItem(CHART_APPEARANCE_PREF_KEY);
      if (legacyChartRaw) {
        const legacyChart = JSON.parse(legacyChartRaw) as { textScale?: unknown };
        if (isUiTextScale(legacyChart?.textScale)) {
          textScale = legacyChart.textScale;
        }
      }
    } catch {
      /* ignore */
    }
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
      modelId = providerDef.defaultModel || "deepseek-flash";
    }
  }

  return {
    thinking,
    locale,
    aiOutputLocale,
    dataSource,
    trackingAccount,
    textScale,
    colorPalette,
    displayTimezone,
    provider,
    modelId,
    apiKeys,
    tradingSounds,
  };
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
  applyColorPaletteToDom(normalizeColorPalette(settings.colorPalette));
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
    if (!res.ok) throw new Error("Preferences unavailable");
    const json = (await res.json()) as { dataSource?: string; mt5Enabled?: boolean };
    setMt5Enabled(json.mt5Enabled === true);
    if (isForexDataSource(json.dataSource)) return json.dataSource;
  } catch {
    setMt5Enabled(false);
  }
  return DEFAULT_FOREX_DATA_SOURCE;
}
