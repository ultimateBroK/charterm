import type {
  TradingSoundPack,
  TradingSoundSettings,
  TradingSoundVoiceLang,
  TradingTtsEngine,
} from "@/lib/lab-settings";
import type { TradingSoundEventKind } from "@/lib/mt5/trade-events";

export interface TradingTtsVoiceOption {
  id: string;
  labelVi: string;
  labelEn: string;
  engine: "kokoro" | "edge";
  lang: TradingSoundVoiceLang;
}

export const TRADING_TTS_VOICE_OPTIONS: readonly TradingTtsVoiceOption[] = [
  { id: "af_heart", labelVi: "Heart (Nữ US)", labelEn: "Heart (US F)", engine: "kokoro", lang: "en" },
  { id: "am_michael", labelVi: "Michael (Nam US)", labelEn: "Michael (US M)", engine: "kokoro", lang: "en" },
  { id: "bm_george", labelVi: "George (Nam UK)", labelEn: "George (UK M)", engine: "kokoro", lang: "en" },
  { id: "af_bella", labelVi: "Bella (Nữ US)", labelEn: "Bella (US F)", engine: "kokoro", lang: "en" },
  { id: "vi_VN-vais1000-medium", labelVi: "VAIS (Nữ VN · Offline)", labelEn: "VAIS (VN F · Offline)", engine: "kokoro", lang: "vi" },
  { id: "en-US-AvaNeural", labelVi: "Ava (Nữ US)", labelEn: "Ava (US F)", engine: "edge", lang: "en" },
  { id: "en-US-AndrewNeural", labelVi: "Andrew (Nam US)", labelEn: "Andrew (US M)", engine: "edge", lang: "en" },
  { id: "en-GB-RyanNeural", labelVi: "Ryan (Nam UK)", labelEn: "Ryan (UK M)", engine: "edge", lang: "en" },
  { id: "vi-VN-HoaiMyNeural", labelVi: "Hoài My (Nữ VN)", labelEn: "Hoai My (VN F)", engine: "edge", lang: "vi" },
  { id: "vi-VN-NamMinhNeural", labelVi: "Nam Minh (Nam VN)", labelEn: "Nam Minh (VN M)", engine: "edge", lang: "vi" },
] as const;

export function getVoicesForEngineAndLang(
  engine: TradingTtsEngine,
  lang: TradingSoundVoiceLang,
): TradingTtsVoiceOption[] {
  if (engine === "browser") return [];
  return TRADING_TTS_VOICE_OPTIONS.filter((v) => v.lang === lang && v.engine === engine);
}

export interface TradingSoundPackMeta {
  id: TradingSoundPack;
  name: string;
  tag: string;
  descVi: string;
  descEn: string;
}

export const TRADING_SOUND_PACK_META: readonly TradingSoundPackMeta[] = [
  {
    id: "tos",
    name: "Thinkorswim",
    tag: "Cash Bell",
    descVi: "Âm thu thật: chuông quầy kim loại, tiếng xu thắng lệnh 2.2s, bass stop loss dày.",
    descEn: "Real studio audio: metal service bell, 2.2s coin-win chime on TP, deep bass SL.",
  },
  {
    id: "mt5",
    name: "MetaTrader 4/5",
    tag: "Classic",
    descVi: "Âm desktop Forex thu thật (1.3s–2.1s): chuông mở lệnh, target bell & stop buzz.",
    descEn: "Full-length classic Forex desktop audio (1.3s–2.1s): start chime, achievement bell & stop buzz.",
  },
  {
    id: "ctrader",
    name: "cTrader Desk",
    tag: "Bells",
    descVi: "Chuông đôi sân bay & chuông pha lê vang tự nhiên (0.9s–2.2s), trong trẻo nhẹ tai.",
    descEn: "Natural resonant announcement ding & uplifting glass bells (0.9s–2.2s).",
  },
  {
    id: "bloomberg",
    name: "Bloomberg",
    tag: "Studio",
    descVi: "Âm studio bàn desk trầm tĩnh, sắc gọn, ít gây mệt tai khi ngồi phiên dài.",
    descEn: "Composed institutional studio cues designed for long multi-session desk focus.",
  },
  {
    id: "binance",
    name: "Binance / Bybit",
    tag: "Crypto",
    descVi: "Âm tiền xu vàng & xác nhận tốc độ cao thu thật (0.9s–2.0s) cho lệnh biến động nhanh.",
    descEn: "Real gold-coin cascades & crisp confirmation cues (0.9s–2.0s) for fast markets.",
  },
  {
    id: "robinhood",
    name: "Robinhood Soft",
    tag: "Warm",
    descVi: "Âm organic ấm áp khi lời, âm trầm êm khi SL giúp giữ bình tĩnh tránh revenge trade.",
    descEn: "Warm organic win chimes and calm soft SL cue to prevent emotional overtrading.",
  },
  {
    id: "voice",
    name: "IBKR / Ninja Voice",
    tag: "TTS",
    descVi: "Chuông studio thu thật + giọng đọc sự kiện kèm tên cặp tiền (EN / VI).",
    descEn: "Real studio pre-chime + spoken order callout with symbol name (EN / VI).",
  },
] as const;

export const TRADING_SOUND_DURATIONS: Record<
  TradingSoundPack,
  Record<TradingSoundEventKind, number>
> = {
  tos: {
    order_open: 1.18,
    tp_hit: 2.25,
    sl_hit: 1.65,
    manual_close_profit: 1.85,
    manual_close_loss: 1.33,
    manual_close_be: 1.45,
    partial_close: 1.0,
    sl_tp_modify: 1.02,
  },
  mt5: {
    order_open: 1.55,
    tp_hit: 2.15,
    sl_hit: 1.55,
    manual_close_profit: 1.75,
    manual_close_loss: 1.55,
    manual_close_be: 1.55,
    partial_close: 1.25,
    sl_tp_modify: 1.55,
  },
  ctrader: {
    order_open: 1.85,
    tp_hit: 2.2,
    sl_hit: 0.89,
    manual_close_profit: 1.95,
    manual_close_loss: 0.94,
    manual_close_be: 1.65,
    partial_close: 1.65,
    sl_tp_modify: 0.83,
  },
  bloomberg: {
    order_open: 1.25,
    tp_hit: 1.5,
    sl_hit: 0.99,
    manual_close_profit: 0.59,
    manual_close_loss: 1.06,
    manual_close_be: 0.65,
    partial_close: 1.55,
    sl_tp_modify: 0.47,
  },
  binance: {
    order_open: 0.93,
    tp_hit: 1.95,
    sl_hit: 1.22,
    manual_close_profit: 1.9,
    manual_close_loss: 1.1,
    manual_close_be: 1.4,
    partial_close: 1.09,
    sl_tp_modify: 1.1,
  },
  robinhood: {
    order_open: 0.92,
    tp_hit: 2.05,
    sl_hit: 0.76,
    manual_close_profit: 1.06,
    manual_close_loss: 0.82,
    manual_close_be: 0.64,
    partial_close: 1.6,
    sl_tp_modify: 0.71,
  },
  voice: {
    order_open: 1.4,
    tp_hit: 1.8,
    sl_hit: 1.7,
    manual_close_profit: 1.6,
    manual_close_loss: 1.6,
    manual_close_be: 1.5,
    partial_close: 1.5,
    sl_tp_modify: 1.4,
  },
};

/** Returns the public URL for the bundled studio MP3 of a given pack & event. */
export function getBundledTradingSoundUrl(
  pack: TradingSoundPack,
  kind: TradingSoundEventKind,
): string {
  return `/sounds/trading/${pack}/${kind}.mp3`;
}

const SPOKEN_SYMBOL_MAP: Record<string, { en: string; vi: string }> = {
  XAUUSD: { en: "Gold", vi: "Vàng" },
  GOLD: { en: "Gold", vi: "Vàng" },
  XAGUSD: { en: "Silver", vi: "Bạc" },
  SILVER: { en: "Silver", vi: "Bạc" },
  BTCUSD: { en: "Bitcoin", vi: "Bitcoin" },
  BTCUSDT: { en: "Bitcoin", vi: "Bitcoin" },
  ETHUSD: { en: "Ethereum", vi: "Ethereum" },
  ETHUSDT: { en: "Ethereum", vi: "Ethereum" },
  SOLUSD: { en: "Solana", vi: "Solana" },
  SOLUSDT: { en: "Solana", vi: "Solana" },
  EURUSD: { en: "Euro Dollar", vi: "Euro U S D" },
  GBPUSD: { en: "Pound Dollar", vi: "Bảng Anh U S D" },
  USDJPY: { en: "Dollar Yen", vi: "U S D Yên" },
  USDCAD: { en: "Dollar Cad", vi: "U S D C A D" },
  AUDUSD: { en: "Aussie Dollar", vi: "A U D U S D" },
  NZDUSD: { en: "Kiwi Dollar", vi: "N Z D U S D" },
  USDCHF: { en: "Dollar Swiss", vi: "U S D C H F" },
  US30: { en: "US 30", vi: "U S 30" },
  DJ30: { en: "US 30", vi: "U S 30" },
  NAS100: { en: "Nasdaq", vi: "Nasdaq" },
  USTEC: { en: "Nasdaq", vi: "Nasdaq" },
  US100: { en: "Nasdaq", vi: "Nasdaq" },
  US500: { en: "S and P 500", vi: "S P 500" },
  SPX500: { en: "S and P 500", vi: "S P 500" },
};

/**
 * Strips MT5 broker suffixes (`.x`, `.pro`, `.raw`, `.ecn`, `_i`, trailing lowercase `m`/`c`)
 * and formats any traded symbol into clear, natural spoken text for Web Speech API.
 */
export function formatSpokenTradingSymbol(
  rawSymbol: string | undefined,
  lang: TradingSoundVoiceLang = "en",
): string {
  if (!rawSymbol) return "";
  let s = rawSymbol.trim();
  if (!s) return "";

  // Strip dot/underscore/hash suffixes (e.g. XAUUSD.x, EURUSD.pro, BTCUSD_i, US30.cash)
  s = s.replace(/[._#+-][A-Za-z0-9]+$/i, "");
  // Strip trailing single lowercase broker tag on 6-letter FX/metal symbols (e.g. EURUSDm, XAUUSDc)
  if (/^[A-Z]{6}[a-z]$/.test(s)) {
    s = s.slice(0, 6);
  }
  const normalized = s.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  if (!normalized) return "";

  const known = SPOKEN_SYMBOL_MAP[normalized];
  if (known) return lang === "vi" ? known.vi : known.en;

  // 6-letter FX cross (e.g. GBPJPY -> "G B P, J P Y")
  if (/^[A-Z]{6}$/.test(normalized)) {
    const base = normalized.slice(0, 3).split("").join(" ");
    const quote = normalized.slice(3, 6).split("").join(" ");
    return `${base}, ${quote}`;
  }

  // Letters + digits (e.g. GER40 -> "G E R 40")
  const alphaNum = normalized.match(/^([A-Z]+)(\d+)$/);
  if (alphaNum) {
    return `${alphaNum[1].split("").join(" ")} ${alphaNum[2]}`;
  }

  return normalized.slice(0, 8).split("").join(" ");
}

/** Formats a numeric trade price cleanly for speech synthesis without trailing noise. */
export function formatSpokenTradingPrice(price: number | undefined): string {
  if (typeof price !== "number" || !Number.isFinite(price) || price <= 0) {
    return "";
  }
  const decimals = price >= 1000 ? 2 : price >= 10 ? 2 : 5;
  const fixed = price.toFixed(decimals);
  return fixed.includes(".") ? fixed.replace(/\.?0+$/, "") : fixed;
}

/** Builds the spoken callout phrase for a live MT5 trade event. */
export function buildTradingVoicePhrase(
  kind: TradingSoundEventKind,
  options?: {
    voiceLang?: TradingSoundVoiceLang;
    symbol?: string;
    direction?: "BUY" | "SELL";
    price?: number;
    sl?: number;
    tp?: number;
    slChanged?: boolean;
    tpChanged?: boolean;
    includePrice?: boolean;
  },
): string {
  const meta = TRADING_SOUND_EVENT_META.find((m) => m.kind === kind);
  if (!meta) return "";
  const lang: TradingSoundVoiceLang = options?.voiceLang === "vi" ? "vi" : "en";
  const shouldSpeakPrice = options?.includePrice !== false;

  const spokenTp = formatSpokenTradingPrice(options?.tp);
  const spokenSl = formatSpokenTradingPrice(options?.sl);
  const tpLabel = lang === "vi" ? "T P tại" : "TP at";
  const slLabel = lang === "vi" ? "S L tại" : "SL at";

  let basePhrase = lang === "vi" ? meta.voiceVi : meta.voiceEn;
  if (kind === "order_open" && options?.direction) {
    if (lang === "vi") {
      basePhrase = options.direction === "BUY" ? "Đã khớp lệnh Mua" : "Đã khớp lệnh Bán";
    } else {
      basePhrase = options.direction === "BUY" ? "Buy order filled" : "Sell order filled";
    }
  } else if (kind === "sl_tp_modify") {
    const onlyTp = options?.tpChanged === true && options?.slChanged === false;
    const onlySl = options?.slChanged === true && options?.tpChanged === false;
    if (onlyTp) {
      basePhrase = lang === "vi" ? "Đã cập nhật T P" : "Take profit updated";
    } else if (onlySl) {
      basePhrase = lang === "vi" ? "Đã cập nhật S L" : "Stop loss updated";
    }
  }

  const spokenSymbol = formatSpokenTradingSymbol(options?.symbol, lang);
  const parts = [basePhrase];
  if (spokenSymbol) parts.push(spokenSymbol);

  if (shouldSpeakPrice) {
    if (kind === "sl_tp_modify") {
      // Speak TP and/or SL together in one sentence when set or modified
      const includeTp =
        Boolean(spokenTp) &&
        (options?.tpChanged !== false || options?.slChanged === undefined);
      const includeSl =
        Boolean(spokenSl) &&
        (options?.slChanged !== false || options?.tpChanged === undefined);

      if (includeTp) parts.push(`${tpLabel} ${spokenTp}`);
      if (includeSl) parts.push(`${slLabel} ${spokenSl}`);
    } else {
      const spokenPrice = formatSpokenTradingPrice(options?.price);
      if (spokenPrice) {
        parts.push(lang === "vi" ? `tại giá ${spokenPrice}` : `at ${spokenPrice}`);
      }
      if (kind === "order_open") {
        if (spokenTp) parts.push(`${tpLabel} ${spokenTp}`);
        if (spokenSl) parts.push(`${slLabel} ${spokenSl}`);
      }
    }
  }

  return parts.join(", ");
}

// ── Neural TTS Playback (Kokoro Local ONNX + Edge Neural) ───────────────

const neuralTtsCache = new Map<string, string>();
const MAX_CLIENT_TTS_CACHE = 64;
let activeNeuralVoiceAudio: HTMLAudioElement | null = null;
let neuralSpeechGen = 0;

/** Stops any active or pending neural TTS voice announcement. */
export function stopNeuralTradingSpeech(): void {
  neuralSpeechGen += 1;
  if (activeNeuralVoiceAudio) {
    try {
      activeNeuralVoiceAudio.pause();
      activeNeuralVoiceAudio.currentTime = 0;
    } catch {
      // ignore
    }
  }
  if (typeof window !== "undefined" && typeof window.speechSynthesis !== "undefined") {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

export interface NeuralSpeakOptions {
  ttsEngine?: TradingTtsEngine;
  voiceLang?: TradingSoundVoiceLang;
  ttsVoice?: string;
  volume?: number;
  symbol?: string;
  direction?: "BUY" | "SELL";
  price?: number;
  sl?: number;
  tp?: number;
  slChanged?: boolean;
  tpChanged?: boolean;
  includePrice?: boolean;
  /** Minimum delay before speaking so the preceding chime hits cleanly first. */
  minDelayMs?: number;
  /** Optional promise (e.g. HTMLAudioElement `ended`) to wait for before speaking. */
  waitFor?: Promise<void>;
}

/**
 * Fetches & plays natural Neural TTS via `/api/audio/tts` (Kokoro-82M ONNX local for EN,
 * Piper VITS local for VI) while prefetching in parallel with the chime so latency is hidden,
 * and waits until the sound effect fully finishes (`waitFor`) before speaking.
 */
export function playTradingVoiceCallout(
  kind: TradingSoundEventKind,
  options?: NeuralSpeakOptions,
): void {
  if (typeof window === "undefined") return;
  const engine: TradingTtsEngine = options?.ttsEngine ?? "kokoro";
  const delayMs = Math.max(0, options?.minDelayMs ?? 0);
  const readyGate: Promise<void> = options?.waitFor
    ? options.waitFor.then(
        () =>
          new Promise<void>((resolve) => {
            if (delayMs > 0) window.setTimeout(resolve, delayMs);
            else resolve();
          }),
      )
    : new Promise<void>((resolve) => {
        if (delayMs > 0) window.setTimeout(resolve, delayMs);
        else resolve();
      });

  if (engine === "browser" || typeof fetch === "undefined" || typeof Audio === "undefined") {
    const gen = ++neuralSpeechGen;
    void readyGate.then(() => {
      if (gen !== neuralSpeechGen) return;
      speakTradingEvent(kind, options);
    });
    return;
  }

  const text = buildTradingVoicePhrase(kind, options);
  if (!text) return;

  const lang: TradingSoundVoiceLang = options?.voiceLang === "vi" ? "vi" : "en";
  const voice =
    options?.ttsVoice ||
    (lang === "vi"
      ? "vi_VN-vais1000-medium"
      : engine === "edge"
        ? "en-US-AvaNeural"
        : "af_heart");
  const clampedVol = Math.max(0.05, Math.min(1, options?.volume ?? 0.85));
  const gen = ++neuralSpeechGen;
  const cacheKey = `${engine}|${lang}|${voice}|${text}`;

  const playUrl = (blobUrl: string) => {
    void readyGate.then(() => {
      if (gen !== neuralSpeechGen) return;
      try {
        if (activeNeuralVoiceAudio) {
          activeNeuralVoiceAudio.pause();
        }
        const audio = new Audio(blobUrl);
        activeNeuralVoiceAudio = audio;
        audio.volume = clampedVol;
        audio.currentTime = 0;
        const p = audio.play();
        if (p && typeof p.catch === "function") {
          void p.catch(() => {
            if (gen === neuralSpeechGen) speakTradingEvent(kind, options);
          });
        }
      } catch {
        if (gen === neuralSpeechGen) speakTradingEvent(kind, options);
      }
    });
  };

  const cachedUrl = neuralTtsCache.get(cacheKey);
  if (cachedUrl) {
    // Refresh LRU
    neuralTtsCache.delete(cacheKey);
    neuralTtsCache.set(cacheKey, cachedUrl);
    playUrl(cachedUrl);
    return;
  }

  const params = new URLSearchParams({
    text,
    engine,
    lang,
    voice,
  });

  void fetch(`/api/audio/tts?${params.toString()}`)
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      neuralTtsCache.set(cacheKey, blobUrl);
      if (neuralTtsCache.size > MAX_CLIENT_TTS_CACHE) {
        const oldestKey = neuralTtsCache.keys().next().value;
        if (oldestKey !== undefined) {
          const oldUrl = neuralTtsCache.get(oldestKey);
          neuralTtsCache.delete(oldestKey);
          if (oldUrl) {
            try {
              URL.revokeObjectURL(oldUrl);
            } catch {
              // ignore
            }
          }
        }
      }
      playUrl(blobUrl);
    })
    .catch(() => {
      void readyGate.then(() => {
        if (gen === neuralSpeechGen) speakTradingEvent(kind, options);
      });
    });
}

/** Speaks a live order callout via Web Speech API (used as browser fallback). */
export function speakTradingEvent(
  kind: TradingSoundEventKind,
  options?: {
    voiceLang?: TradingSoundVoiceLang;
    volume?: number;
    symbol?: string;
    direction?: "BUY" | "SELL";
    price?: number;
    sl?: number;
    tp?: number;
    slChanged?: boolean;
    tpChanged?: boolean;
    includePrice?: boolean;
  },
): void {
  if (typeof window === "undefined" || typeof window.speechSynthesis === "undefined") {
    return;
  }
  const text = buildTradingVoicePhrase(kind, options);
  if (!text) return;
  try {
    window.speechSynthesis.cancel();
    const lang = options?.voiceLang === "vi" ? "vi" : "en";
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === "vi" ? "vi-VN" : "en-US";
    utter.rate = 1.02;
    utter.volume = Math.max(0.1, Math.min(1, options?.volume ?? 0.85));
    window.speechSynthesis.speak(utter);
  } catch {
    // speech synthesis unavailable
  }
}

export type TradingSoundToggleKey = keyof Pick<
  TradingSoundSettings,
  | "onOrderOpen"
  | "onTpHit"
  | "onSlHit"
  | "onManualCloseProfit"
  | "onManualCloseLoss"
  | "onManualCloseBe"
  | "onPartialClose"
  | "onSlTpModify"
>;

export interface TradingSoundEventMeta {
  kind: TradingSoundEventKind;
  settingKey: TradingSoundToggleKey;
  vi: string;
  en: string;
  hintVi: string;
  hintEn: string;
  voiceEn: string;
  voiceVi: string;
}

export const TRADING_SOUND_EVENT_META: readonly TradingSoundEventMeta[] = [
  {
    kind: "order_open",
    settingKey: "onOrderOpen",
    vi: "Vào lệnh mới",
    en: "Order opened",
    hintVi: "Khi mở vị thế BUY / SELL mới trên MT5",
    hintEn: "When a new BUY / SELL position opens on MT5",
    voiceEn: "Order filled",
    voiceVi: "Đã khớp lệnh",
  },
  {
    kind: "tp_hit",
    settingKey: "onTpHit",
    vi: "Chạm Take Profit",
    en: "TP hit",
    hintVi: "Lệnh tự động chốt lời khi chạm TP",
    hintEn: "Position closed automatically at Take Profit",
    voiceEn: "Target filled",
    voiceVi: "Chạm chốt lời T P",
  },
  {
    kind: "sl_hit",
    settingKey: "onSlHit",
    vi: "Chạm Stop Loss",
    en: "SL hit",
    hintVi: "Lệnh chạm Stop Loss hoặc Stop Out",
    hintEn: "Position stopped out at Stop Loss",
    voiceEn: "Stop loss filled",
    voiceVi: "Chạm cắt lỗ S L",
  },
  {
    kind: "manual_close_profit",
    settingKey: "onManualCloseProfit",
    vi: "Đóng tay (Có lãi)",
    en: "Manual close (Profit)",
    hintVi: "Đóng lệnh thủ công có lợi nhuận ròng dương",
    hintEn: "Position closed manually in net profit",
    voiceEn: "Closed in profit",
    voiceVi: "Đóng tay có lời",
  },
  {
    kind: "manual_close_loss",
    settingKey: "onManualCloseLoss",
    vi: "Đóng tay (Cắt lỗ)",
    en: "Manual close (Loss)",
    hintVi: "Đóng lệnh thủ công chịu lỗ ròng",
    hintEn: "Position closed manually at a net loss",
    voiceEn: "Closed at loss",
    voiceVi: "Đóng tay cắt lỗ",
  },
  {
    kind: "manual_close_be",
    settingKey: "onManualCloseBe",
    vi: "Đóng tay (Hòa vốn)",
    en: "Manual close (BE)",
    hintVi: "Đóng lệnh thủ công tại hòa vốn (Breakeven)",
    hintEn: "Position closed manually near breakeven",
    voiceEn: "Closed breakeven",
    voiceVi: "Đóng hòa vốn",
  },
  {
    kind: "partial_close",
    settingKey: "onPartialClose",
    vi: "Chốt một phần",
    en: "Partial close",
    hintVi: "Khi giảm khối lượng (lot) trên lệnh đang mở",
    hintEn: "When open position volume is partially reduced",
    voiceEn: "Partial closed",
    voiceVi: "Chốt một phần",
  },
  {
    kind: "sl_tp_modify",
    settingKey: "onSlTpModify",
    vi: "Dời SL / TP",
    en: "Modify SL / TP",
    hintVi: "Khi đặt mới hoặc chỉnh sửa mức SL / TP",
    hintEn: "When Stop Loss or Take Profit level changes",
    voiceEn: "Levels updated",
    voiceVi: "Đã cập nhật S L T P",
  },
] as const;

export interface SynthesizeTradingSoundOptions {
  volume?: number;
  direction?: "BUY" | "SELL";
  voiceLang?: TradingSoundVoiceLang;
}

interface ToneOpts {
  freq: number;
  endFreq?: number;
  start: number;
  dur: number;
  type?: OscillatorType;
  gain?: number;
  attack?: number;
  filterFreq?: number;
  filterType?: BiquadFilterType;
  q?: number;
}

function playTone(ctx: AudioContext, volume: number, opts: ToneOpts): void {
  const {
    freq,
    endFreq,
    start,
    dur,
    type = "sine",
    gain = 0.25,
    attack = 0.008,
    filterFreq = 0,
    filterType = "lowpass",
    q = 1,
  } = opts;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq && endFreq > 0) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, start + dur);
  }

  const peak = Math.max(0.0005, gain * volume);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.linearRampToValueAtTime(peak, start + Math.min(attack, dur * 0.35));
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

  if (filterFreq > 0 && typeof ctx.createBiquadFilter === "function") {
    const f = ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.setValueAtTime(filterFreq, start);
    f.Q.setValueAtTime(q, start);
    osc.connect(f);
    f.connect(g);
  } else {
    osc.connect(g);
  }
  g.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

function playFmBell(
  ctx: AudioContext,
  volume: number,
  opts: {
    freq: number;
    modRatio?: number;
    modIndex?: number;
    start: number;
    dur: number;
    gain?: number;
  },
): void {
  const { freq, modRatio = 2.756, modIndex = 120, start, dur, gain = 0.22 } = opts;
  const carrier = ctx.createOscillator();
  const mod = ctx.createOscillator();
  const modGain = ctx.createGain();
  const outGain = ctx.createGain();

  carrier.type = "sine";
  mod.type = "sine";
  carrier.frequency.setValueAtTime(freq, start);
  mod.frequency.setValueAtTime(freq * modRatio, start);

  modGain.gain.setValueAtTime(modIndex, start);
  modGain.gain.exponentialRampToValueAtTime(1, start + dur * 0.6);

  const peak = Math.max(0.0005, gain * volume);
  outGain.gain.setValueAtTime(0.0001, start);
  outGain.gain.linearRampToValueAtTime(peak, start + 0.004);
  outGain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

  mod.connect(modGain);
  modGain.connect(carrier.frequency);
  carrier.connect(outGain);
  outGain.connect(ctx.destination);

  carrier.start(start);
  mod.start(start);
  carrier.stop(start + dur + 0.02);
  mod.stop(start + dur + 0.02);
}

function playNoiseBurst(
  ctx: AudioContext,
  volume: number,
  opts: {
    start: number;
    dur: number;
    filterFreq?: number;
    filterType?: BiquadFilterType;
    q?: number;
    gain?: number;
  },
): void {
  if (typeof ctx.createBuffer !== "function" || typeof ctx.createBufferSource !== "function") {
    return;
  }
  const {
    start,
    dur,
    filterFreq = 3200,
    filterType = "bandpass",
    q = 2.5,
    gain = 0.18,
  } = opts;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const src = ctx.createBufferSource();
  src.buffer = buf;

  const g = ctx.createGain();
  const peak = Math.max(0.0005, gain * volume);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.linearRampToValueAtTime(peak, start + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

  if (typeof ctx.createBiquadFilter === "function") {
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, start);
    filter.Q.setValueAtTime(q, start);
    src.connect(filter);
    filter.connect(g);
  } else {
    src.connect(g);
  }
  g.connect(ctx.destination);
  src.start(start);
  src.stop(start + dur + 0.01);
}

/**
 * Synthesizes a platform-inspired trading audio cue on the provided Web Audio context.
 */
export function synthesizeTradingSound(
  ctx: AudioContext,
  kind: TradingSoundEventKind,
  pack: TradingSoundPack = "tos",
  options?: SynthesizeTradingSoundOptions,
): void {
  const volume = Math.max(0, Math.min(1, options?.volume ?? 0.8));
  if (volume <= 0.005) return;

  // Subtle pitch nuance on order_open so BUY sounds slightly brighter than SELL
  const pitchScale =
    kind === "order_open" && options?.direction === "SELL" ? 0.94 : 1;
  const f = (hz: number) => hz * pitchScale;
  const t = ctx.currentTime + 0.012;

  if (pack === "tos") {
    if (kind === "order_open") {
      playFmBell(ctx, volume, { freq: f(1174.66), modRatio: 3.1, modIndex: 140, start: t, dur: 0.16, gain: 0.22 });
    } else if (kind === "tp_hit") {
      playNoiseBurst(ctx, volume, { start: t, dur: 0.075, filterFreq: 2400, q: 1.4, gain: 0.24 });
      playNoiseBurst(ctx, volume, { start: t + 0.04, dur: 0.05, filterFreq: 5200, q: 3.0, gain: 0.18 });
      playTone(ctx, volume, { freq: 2637.02, start: t + 0.085, dur: 0.45, type: "sine", gain: 0.24, attack: 0.003 });
      playTone(ctx, volume, { freq: 3951.07, start: t + 0.085, dur: 0.36, type: "sine", gain: 0.16, attack: 0.003 });
      playTone(ctx, volume, { freq: 5274.04, start: t + 0.088, dur: 0.24, type: "sine", gain: 0.1, attack: 0.003 });
      playTone(ctx, volume, { freq: 6592.55, start: t + 0.09, dur: 0.16, type: "sine", gain: 0.06, attack: 0.003 });
    } else if (kind === "sl_hit") {
      playTone(ctx, volume, { freq: 311.13, start: t, dur: 0.13, type: "sawtooth", gain: 0.16, filterFreq: 950 });
      playTone(ctx, volume, { freq: 233.08, start: t + 0.13, dur: 0.24, type: "sawtooth", gain: 0.18, filterFreq: 800 });
    } else if (kind === "manual_close_profit") {
      playTone(ctx, volume, { freq: 2093, start: t, dur: 0.26, type: "sine", gain: 0.2, attack: 0.003 });
      playTone(ctx, volume, { freq: 3136, start: t + 0.005, dur: 0.18, type: "sine", gain: 0.12, attack: 0.003 });
    } else if (kind === "manual_close_loss") {
      playTone(ctx, volume, { freq: 349.23, endFreq: 293.66, start: t, dur: 0.18, type: "triangle", gain: 0.22 });
    } else if (kind === "manual_close_be") {
      playTone(ctx, volume, { freq: 880, start: t, dur: 0.09, type: "sine", gain: 0.18 });
    } else if (kind === "partial_close") {
      playNoiseBurst(ctx, volume, { start: t, dur: 0.035, filterFreq: 3500, q: 2, gain: 0.14 });
      playTone(ctx, volume, { freq: 2349.32, start: t + 0.03, dur: 0.2, type: "sine", gain: 0.18, attack: 0.003 });
    } else {
      playTone(ctx, volume, { freq: 1480, start: t, dur: 0.04, type: "sine", gain: 0.16, attack: 0.002 });
    }
    return;
  }

  if (pack === "mt5") {
    if (kind === "order_open") {
      playTone(ctx, volume, { freq: f(698.46), start: t, dur: 0.085, type: "triangle", gain: 0.26, filterFreq: 3200 });
      playTone(ctx, volume, { freq: f(1046.5), start: t + 0.075, dur: 0.16, type: "sine", gain: 0.28 });
      playTone(ctx, volume, { freq: f(2093), start: t + 0.075, dur: 0.11, type: "sine", gain: 0.07 });
    } else if (kind === "tp_hit") {
      playTone(ctx, volume, { freq: 880, start: t, dur: 0.09, type: "triangle", gain: 0.25, filterFreq: 3600 });
      playTone(ctx, volume, { freq: 1174.66, start: t + 0.075, dur: 0.09, type: "triangle", gain: 0.26, filterFreq: 3600 });
      playTone(ctx, volume, { freq: 1760, start: t + 0.15, dur: 0.28, type: "sine", gain: 0.3 });
      playTone(ctx, volume, { freq: 3520, start: t + 0.15, dur: 0.16, type: "sine", gain: 0.07 });
    } else if (kind === "sl_hit") {
      playTone(ctx, volume, { freq: 440, endFreq: 370, start: t, dur: 0.14, type: "sawtooth", gain: 0.18, filterFreq: 1400 });
      playTone(ctx, volume, { freq: 330, endFreq: 261.63, start: t + 0.15, dur: 0.24, type: "sawtooth", gain: 0.2, filterFreq: 1100 });
    } else if (kind === "manual_close_profit") {
      playTone(ctx, volume, { freq: 783.99, start: t, dur: 0.08, type: "sine", gain: 0.24 });
      playTone(ctx, volume, { freq: 1318.51, start: t + 0.075, dur: 0.18, type: "sine", gain: 0.26 });
    } else if (kind === "manual_close_loss") {
      playTone(ctx, volume, { freq: 415.3, start: t, dur: 0.1, type: "triangle", gain: 0.22, filterFreq: 1600 });
      playTone(ctx, volume, { freq: 311.13, start: t + 0.095, dur: 0.18, type: "triangle", gain: 0.22, filterFreq: 1300 });
    } else if (kind === "manual_close_be") {
      playTone(ctx, volume, { freq: 587.33, start: t, dur: 0.08, type: "sine", gain: 0.2 });
      playTone(ctx, volume, { freq: 587.33, start: t + 0.1, dur: 0.12, type: "sine", gain: 0.16 });
    } else if (kind === "partial_close") {
      playTone(ctx, volume, { freq: 987.77, start: t, dur: 0.07, type: "sine", gain: 0.22 });
      playTone(ctx, volume, { freq: 1174.66, start: t + 0.065, dur: 0.11, type: "sine", gain: 0.22 });
    } else {
      playNoiseBurst(ctx, volume, { start: t, dur: 0.025, filterFreq: 2600, q: 3, gain: 0.14 });
      playTone(ctx, volume, { freq: 1320, start: t + 0.008, dur: 0.055, type: "sine", gain: 0.16 });
    }
    return;
  }

  if (pack === "ctrader") {
    if (kind === "order_open") {
      playFmBell(ctx, volume, { freq: f(659.25), modRatio: 2.0, modIndex: 90, start: t, dur: 0.18, gain: 0.22 });
      playFmBell(ctx, volume, { freq: f(987.77), modRatio: 2.0, modIndex: 70, start: t + 0.06, dur: 0.26, gain: 0.2 });
    } else if (kind === "tp_hit") {
      playFmBell(ctx, volume, { freq: 587.33, modRatio: 2.0, modIndex: 80, start: t, dur: 0.22, gain: 0.18 });
      playFmBell(ctx, volume, { freq: 880.0, modRatio: 2.0, modIndex: 90, start: t + 0.07, dur: 0.28, gain: 0.22 });
      playFmBell(ctx, volume, { freq: 1174.66, modRatio: 2.756, modIndex: 110, start: t + 0.14, dur: 0.42, gain: 0.24 });
    } else if (kind === "sl_hit") {
      playFmBell(ctx, volume, { freq: 392.0, modRatio: 1.5, modIndex: 70, start: t, dur: 0.22, gain: 0.22 });
      playFmBell(ctx, volume, { freq: 311.13, modRatio: 1.5, modIndex: 60, start: t + 0.13, dur: 0.34, gain: 0.22 });
    } else if (kind === "manual_close_profit") {
      playFmBell(ctx, volume, { freq: 783.99, modRatio: 2.0, modIndex: 75, start: t, dur: 0.2, gain: 0.2 });
      playFmBell(ctx, volume, { freq: 1046.5, modRatio: 2.0, modIndex: 75, start: t + 0.08, dur: 0.3, gain: 0.22 });
    } else if (kind === "manual_close_loss") {
      playFmBell(ctx, volume, { freq: 369.99, modRatio: 1.5, modIndex: 45, start: t, dur: 0.24, gain: 0.2 });
    } else if (kind === "manual_close_be") {
      playFmBell(ctx, volume, { freq: 523.25, modRatio: 2.0, modIndex: 40, start: t, dur: 0.22, gain: 0.18 });
    } else if (kind === "partial_close") {
      playFmBell(ctx, volume, { freq: 880, modRatio: 2.0, modIndex: 55, start: t, dur: 0.16, gain: 0.2 });
    } else {
      playFmBell(ctx, volume, { freq: 1318.5, modRatio: 2.0, modIndex: 40, start: t, dur: 0.09, gain: 0.14 });
    }
    return;
  }

  if (pack === "bloomberg") {
    if (kind === "order_open") {
      playNoiseBurst(ctx, volume, { start: t, dur: 0.015, filterFreq: 3800, q: 4, gain: 0.2 });
      playTone(ctx, volume, { freq: f(1680), start: t + 0.005, dur: 0.045, type: "square", gain: 0.12, attack: 0.002, filterFreq: 2800 });
    } else if (kind === "tp_hit") {
      playTone(ctx, volume, { freq: 1567.98, start: t, dur: 0.045, type: "square", gain: 0.12, attack: 0.002, filterFreq: 2600 });
      playTone(ctx, volume, { freq: 2093.0, start: t + 0.06, dur: 0.075, type: "square", gain: 0.14, attack: 0.002, filterFreq: 3200 });
    } else if (kind === "sl_hit") {
      playTone(ctx, volume, { freq: 520, start: t, dur: 0.07, type: "square", gain: 0.14, attack: 0.002, filterFreq: 1200 });
      playTone(ctx, volume, { freq: 420, start: t + 0.085, dur: 0.09, type: "square", gain: 0.14, attack: 0.002, filterFreq: 1000 });
    } else if (kind === "manual_close_profit") {
      playTone(ctx, volume, { freq: 1760, start: t, dur: 0.055, type: "triangle", gain: 0.18, attack: 0.002 });
    } else if (kind === "manual_close_loss") {
      playTone(ctx, volume, { freq: 480, start: t, dur: 0.075, type: "triangle", gain: 0.18, attack: 0.002 });
    } else if (kind === "manual_close_be") {
      playTone(ctx, volume, { freq: 960, start: t, dur: 0.045, type: "triangle", gain: 0.16, attack: 0.002 });
    } else if (kind === "partial_close") {
      playNoiseBurst(ctx, volume, { start: t, dur: 0.012, filterFreq: 3200, q: 3, gain: 0.18 });
      playTone(ctx, volume, { freq: 1320, start: t + 0.02, dur: 0.035, type: "triangle", gain: 0.15, attack: 0.002 });
    } else {
      playNoiseBurst(ctx, volume, { start: t, dur: 0.012, filterFreq: 4200, q: 5, gain: 0.16 });
    }
    return;
  }

  if (pack === "binance") {
    if (kind === "order_open") {
      playTone(ctx, volume, { freq: f(520), endFreq: f(1240), start: t, dur: 0.055, type: "sine", gain: 0.24, attack: 0.003 });
      playNoiseBurst(ctx, volume, { start: t, dur: 0.018, filterFreq: 4500, q: 2, gain: 0.12 });
    } else if (kind === "tp_hit") {
      playTone(ctx, volume, { freq: 1318.51, start: t, dur: 0.07, type: "sine", gain: 0.24, attack: 0.003 });
      playTone(ctx, volume, { freq: 1975.53, start: t + 0.06, dur: 0.24, type: "sine", gain: 0.26, attack: 0.003 });
      playTone(ctx, volume, { freq: 3951.07, start: t + 0.06, dur: 0.14, type: "sine", gain: 0.09, attack: 0.003 });
    } else if (kind === "sl_hit") {
      playTone(ctx, volume, { freq: 620, endFreq: 190, start: t, dur: 0.18, type: "triangle", gain: 0.26, attack: 0.004 });
    } else if (kind === "manual_close_profit") {
      playTone(ctx, volume, { freq: 1046.5, endFreq: 1567.98, start: t, dur: 0.11, type: "sine", gain: 0.22, attack: 0.003 });
    } else if (kind === "manual_close_loss") {
      playTone(ctx, volume, { freq: 440, endFreq: 260, start: t, dur: 0.12, type: "sine", gain: 0.22, attack: 0.003 });
    } else if (kind === "manual_close_be") {
      playTone(ctx, volume, { freq: 740, start: t, dur: 0.06, type: "sine", gain: 0.18, attack: 0.003 });
    } else if (kind === "partial_close") {
      playTone(ctx, volume, { freq: 1480, start: t, dur: 0.055, type: "sine", gain: 0.2, attack: 0.002 });
      playTone(ctx, volume, { freq: 1760, start: t + 0.05, dur: 0.08, type: "sine", gain: 0.18, attack: 0.002 });
    } else {
      playTone(ctx, volume, { freq: 1100, endFreq: 1380, start: t, dur: 0.035, type: "sine", gain: 0.14, attack: 0.002 });
    }
    return;
  }

  if (pack === "robinhood") {
    if (kind === "order_open") {
      playTone(ctx, volume, { freq: f(392), endFreq: f(523.25), start: t, dur: 0.09, type: "sine", gain: 0.25, attack: 0.01 });
      playTone(ctx, volume, { freq: f(783.99), start: t + 0.055, dur: 0.18, type: "sine", gain: 0.18, attack: 0.008 });
    } else if (kind === "tp_hit") {
      [523.25, 659.25, 783.99, 1174.66].forEach((hz, idx) => {
        playTone(ctx, volume, { freq: hz, start: t + idx * 0.055, dur: 0.3, type: "sine", gain: 0.2, attack: 0.008 });
      });
    } else if (kind === "sl_hit") {
      playTone(ctx, volume, { freq: 196, endFreq: 128, start: t, dur: 0.18, type: "sine", gain: 0.28, attack: 0.006 });
      playTone(ctx, volume, { freq: 293.66, endFreq: 220, start: t + 0.02, dur: 0.14, type: "triangle", gain: 0.1, filterFreq: 600 });
    } else if (kind === "manual_close_profit") {
      playTone(ctx, volume, { freq: 587.33, start: t, dur: 0.12, type: "sine", gain: 0.22, attack: 0.008 });
      playTone(ctx, volume, { freq: 880, start: t + 0.065, dur: 0.22, type: "sine", gain: 0.22, attack: 0.008 });
    } else if (kind === "manual_close_loss") {
      playTone(ctx, volume, { freq: 246.94, endFreq: 185, start: t, dur: 0.16, type: "sine", gain: 0.22, attack: 0.008 });
    } else if (kind === "manual_close_be") {
      playTone(ctx, volume, { freq: 440, start: t, dur: 0.14, type: "sine", gain: 0.18, attack: 0.01 });
    } else if (kind === "partial_close") {
      playTone(ctx, volume, { freq: 659.25, start: t, dur: 0.11, type: "sine", gain: 0.2, attack: 0.008 });
      playTone(ctx, volume, { freq: 783.99, start: t + 0.06, dur: 0.15, type: "sine", gain: 0.18, attack: 0.008 });
    } else {
      playTone(ctx, volume, { freq: 620, start: t, dur: 0.055, type: "sine", gain: 0.15, attack: 0.006 });
    }
    return;
  }

  // IBKR / NinjaTrader Voice pack
  const preFreq =
    kind === "sl_hit" || kind === "manual_close_loss"
      ? 420
      : kind === "tp_hit"
        ? 1046.5
        : f(783.99);
  playTone(ctx, volume, { freq: preFreq, start: t, dur: 0.08, type: "sine", gain: 0.2, attack: 0.004 });

  if (typeof window !== "undefined" && typeof window.speechSynthesis !== "undefined") {
    const meta = TRADING_SOUND_EVENT_META.find((m) => m.kind === kind);
    if (meta) {
      try {
        window.speechSynthesis.cancel();
        const lang = options?.voiceLang === "vi" ? "vi" : "en";
        const utter = new SpeechSynthesisUtterance(lang === "vi" ? meta.voiceVi : meta.voiceEn);
        utter.lang = lang === "vi" ? "vi-VN" : "en-US";
        utter.rate = 1.08;
        utter.volume = Math.max(0.1, Math.min(1, volume));
        window.speechSynthesis.speak(utter);
      } catch {
        // speech synthesis unavailable
      }
    }
  }
}

/**
 * Auto-maps known trading platform audio filenames (MT4/MT5, NinjaTrader 8, cTrader, Thinkorswim)
 * to Charterm trading sound event kinds. Returns [] if filename isn't recognized.
 */
export function mapPlatformFilenameToEvent(
  filename: string,
): { kinds: TradingSoundEventKind[]; specificity: "exact" | "fallback" } {
  const base = filename
    .trim()
    .toLowerCase()
    .replace(/\.[^.]+$/, "")
    .replace(/[\s-]+/g, "_");

  if (!base) return { kinds: [], specificity: "fallback" };

  // Explicit single-event platform filenames
  if (/^(ok|order_?filled|order_?open|open_?order|entry|fill|filled|confirmation|connect)$/.test(base)) {
    return { kinds: ["order_open"], specificity: "exact" };
  }
  if (/^(target_?filled|tp|tp_?hit|take_?profit|positive_?notification|cha_?ching|cash_?register)$/.test(base)) {
    return { kinds: ["tp_hit"], specificity: "exact" };
  }
  if (/^(stop_?filled|sl|sl_?hit|stop_?loss|negative_?notification|error|oops|bzrrr|disconnect)$/.test(base)) {
    return { kinds: ["sl_hit"], specificity: "exact" };
  }
  if (/^(manual_?close_?profit|manual_?profit|close_?profit|close_?win|manual_?win)$/.test(base)) {
    return { kinds: ["manual_close_profit"], specificity: "exact" };
  }
  if (/^(manual_?close_?loss|manual_?loss|close_?loss|order_?cancelled|cancel)$/.test(base)) {
    return { kinds: ["manual_close_loss"], specificity: "exact" };
  }
  if (/^(manual_?close_?be|manual_?be|auto_?breakeven|breakeven|be)$/.test(base)) {
    return { kinds: ["manual_close_be"], specificity: "exact" };
  }
  if (/^(partial_?close|partial|scale_?out)$/.test(base)) {
    return { kinds: ["partial_close"], specificity: "exact" };
  }
  if (/^(sl_?tp_?modify|modify|auto_?trail|trail|alert2?|tick|announcement|expert)$/.test(base)) {
    return { kinds: ["sl_tp_modify"], specificity: "exact" };
  }

  // MT4/MT5 uses stops.wav for both TP & SL stop triggers
  if (/^(stops|close_?order)$/.test(base)) {
    return { kinds: ["tp_hit", "sl_hit"], specificity: "fallback" };
  }

  // Fuzzy substring fallbacks for custom packs
  if (base.includes("target") || base.includes("takeprofit") || base.includes("chaching")) {
    return { kinds: ["tp_hit"], specificity: "fallback" };
  }
  if (base.includes("stoploss") || base.includes("stop_loss") || base.includes("stopfilled")) {
    return { kinds: ["sl_hit"], specificity: "fallback" };
  }
  if (base.includes("breakeven")) {
    return { kinds: ["manual_close_be"], specificity: "fallback" };
  }
  if (base.includes("partial")) {
    return { kinds: ["partial_close"], specificity: "fallback" };
  }
  if (base.includes("orderfilled") || base.includes("order_open")) {
    return { kinds: ["order_open"], specificity: "fallback" };
  }

  return { kinds: [], specificity: "fallback" };
}
