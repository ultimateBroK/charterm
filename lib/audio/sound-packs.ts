import type {
  TradingSoundPack,
  TradingSoundSettings,
  TradingSoundVoiceLang,
  TradingTtsEngine,
} from "@/lib/lab-settings";
import type {
  TradeOrderStatus,
  TradeOrderType,
  TradingSoundEventKind,
} from "@/lib/mt5/trade-events";
import {
  computeMasterGain,
  decodeMasterArrayBuffer,
  getMasterBusInput,
  playMasterAudioBuffer,
  stopTrackedSources,
} from "./audio-master";

export interface TradingTtsVoiceOption {
  id: string;
  labelVi: string;
  labelEn: string;
  engine: "kokoro";
  lang: TradingSoundVoiceLang;
}

export const TRADING_TTS_VOICE_OPTIONS: readonly TradingTtsVoiceOption[] = [
  { id: "af_heart", labelVi: "Heart (Nữ US)", labelEn: "Heart (US F)", engine: "kokoro", lang: "en" },
  { id: "am_michael", labelVi: "Michael (Nam US)", labelEn: "Michael (US M)", engine: "kokoro", lang: "en" },
  { id: "bm_george", labelVi: "George (Nam UK)", labelEn: "George (UK M)", engine: "kokoro", lang: "en" },
  { id: "af_bella", labelVi: "Bella (Nữ US)", labelEn: "Bella (US F)", engine: "kokoro", lang: "en" },
  { id: "vi_VN-vais1000-medium", labelVi: "VAIS (Nữ VN · Offline)", labelEn: "VAIS (VN F · Offline)", engine: "kokoro", lang: "vi" },
] as const;

export function getVoicesForEngineAndLang(
  engine: TradingTtsEngine,
  lang: TradingSoundVoiceLang,
): TradingTtsVoiceOption[] {
  if (engine === "browser") return [];
  return TRADING_TTS_VOICE_OPTIONS.filter((v) => v.lang === lang);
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
    tag: "AI TTS",
    descVi: "Chuông ngắn studio + giọng Local AI (Kokoro EN / Piper VI) đọc cặp tiền, giá & lãi/lỗ.",
    descEn: "Short studio pre-chime + Local AI voice (Kokoro EN / Piper VI) reading symbol, price & P/L.",
  },
] as const;

/** Exact measured durations (seconds) of bundled MP3 chimes in public/sounds/trading/. */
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
    order_open: 0.52,
    tp_hit: 0.85,
    sl_hit: 0.75,
    manual_close_profit: 0.59,
    manual_close_loss: 0.7,
    manual_close_be: 0.64,
    partial_close: 0.75,
    sl_tp_modify: 0.47,
  },
};

export function getBundledTradingSoundUrl(
  pack: TradingSoundPack,
  kind: TradingSoundEventKind,
): string {
  return `/sounds/trading/${pack}/${kind}.mp3`;
}

// Spoken symbol, price, and P/L formatting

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
 * and formats any traded symbol into clear, natural spoken text.
 */
export function formatSpokenTradingSymbol(
  rawSymbol: string | undefined,
  lang: TradingSoundVoiceLang = "en",
): string {
  if (!rawSymbol) return "";
  let s = rawSymbol.trim();
  if (!s) return "";

  s = s.replace(/[._#+-][A-Za-z0-9]+$/i, "");
  if (/^[A-Z]{6}[a-z]$/.test(s)) {
    s = s.slice(0, 6);
  }
  const normalized = s.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  if (!normalized) return "";

  const known = SPOKEN_SYMBOL_MAP[normalized];
  if (known) return lang === "vi" ? known.vi : known.en;

  if (/^[A-Z]{6}$/.test(normalized)) {
    const base = normalized.slice(0, 3).split("").join(" ");
    const quote = normalized.slice(3, 6).split("").join(" ");
    return `${base}, ${quote}`;
  }

  const alphaNum = normalized.match(/^([A-Z]+)(\d+)$/);
  if (alphaNum) {
    return `${alphaNum[1].split("").join(" ")} ${alphaNum[2]}`;
  }

  return normalized.slice(0, 8).split("").join(" ");
}

/**
 * Formats a numeric trade price cleanly for speech synthesis.
 * In Vietnamese, converts `.` to `" phẩy "` so Piper VITS pronounces decimals naturally.
 */
export function formatSpokenTradingPrice(
  price: number | undefined,
  lang: TradingSoundVoiceLang = "en",
): string {
  if (typeof price !== "number" || !Number.isFinite(price) || price <= 0) {
    return "";
  }
  const decimals = price >= 1000 ? 2 : price >= 10 ? 2 : 5;
  const fixed = price.toFixed(decimals);
  const trimmed = fixed.includes(".") ? fixed.replace(/\.?0+$/, "") : fixed;
  if (lang === "vi" && trimmed.includes(".")) {
    return trimmed.replace(".", " phẩy ");
  }
  return trimmed;
}

/** Formats realized trade P/L into a short natural spoken clause. */
export function formatSpokenTradingProfit(
  profit: number | undefined,
  lang: TradingSoundVoiceLang = "en",
): string {
  if (typeof profit !== "number" || !Number.isFinite(profit) || Math.abs(profit) < 0.01) {
    return "";
  }
  const abs = Math.abs(profit);
  const fixed = abs >= 100 ? Math.round(abs).toString() : abs.toFixed(2).replace(/\.?0+$/, "");
  const spokenAmount = lang === "vi" ? fixed.replace(".", " phẩy ") : fixed;
  if (lang === "vi") {
    return profit > 0 ? `lãi ${spokenAmount} đô` : `lỗ ${spokenAmount} đô`;
  }
  return profit > 0 ? `plus ${spokenAmount} dollars` : `minus ${spokenAmount} dollars`;
}

export interface VoicePhraseOptions {
  voiceLang?: TradingSoundVoiceLang;
  symbol?: string;
  direction?: "BUY" | "SELL";
  orderType?: TradeOrderType;
  orderStatus?: TradeOrderStatus;
  /** When false, falls back to generic Buy/Sell callout without specifying Market/Limit/Stop/Chase. */
  announceOrderType?: boolean;
  price?: number;
  profit?: number;
  sl?: number;
  tp?: number;
  slChanged?: boolean;
  tpChanged?: boolean;
  includePrice?: boolean;
  includeProfit?: boolean;
  /** When > 1, produces one summarized callout for a batch close instead of per-order phrasing. */
  batchCount?: number;
}

const ORDER_TYPE_SPOKEN_EN: Record<TradeOrderType, string> = {
  market: "market",
  limit: "limit",
  chase: "chase",
  stop_market: "stop",
  stop_limit: "stop limit",
  take_profit_market: "take profit",
  take_profit_limit: "take profit limit",
};

const ORDER_TYPE_SPOKEN_VI: Record<TradeOrderType, string> = {
  market: "Market",
  limit: "Limit",
  chase: "Chase",
  stop_market: "Stop",
  stop_limit: "Stop Limit",
  take_profit_market: "chốt lời",
  take_profit_limit: "chốt lời Limit",
};

function buildOrderOpenVoiceBase(
  lang: TradingSoundVoiceLang,
  direction?: "BUY" | "SELL",
  orderType?: TradeOrderType,
  orderStatus?: TradeOrderStatus,
): string | null {
  const sideEn = direction === "BUY" ? "Buy " : direction === "SELL" ? "Sell " : "";
  const sideVi = direction === "BUY" ? " Mua" : direction === "SELL" ? " Bán" : "";

  if (!orderType) {
    if (!direction && orderStatus !== "open" && orderStatus !== "partially_filled") {
      return null;
    }
    if (orderStatus === "open") {
      if (lang === "vi") return `Đã đặt lệnh chờ${sideVi}`;
      return `${sideEn}pending order placed`.replace(/^./, (c) => c.toUpperCase());
    }
    if (orderStatus === "partially_filled") {
      if (lang === "vi") return `Khớp một phần lệnh${sideVi}`;
      return `${sideEn}order partially filled`.replace(/^./, (c) => c.toUpperCase());
    }
    if (lang === "vi") {
      return direction === "BUY" ? "Đã khớp lệnh Mua" : "Đã khớp lệnh Bán";
    }
    return direction === "BUY" ? "Buy order filled" : "Sell order filled";
  }

  const status: TradeOrderStatus =
    orderStatus ?? (orderType === "market" ? "filled" : "open");

  const tEn = ORDER_TYPE_SPOKEN_EN[orderType];
  const tVi = ORDER_TYPE_SPOKEN_VI[orderType];

  if (status === "partially_filled") {
    if (lang === "vi") return `Khớp một phần lệnh ${tVi}${sideVi}`;
    return `${sideEn}${tEn} partially filled`.replace(/^./, (c) => c.toUpperCase());
  }
  if (status === "open") {
    if (lang === "vi") {
      const waitPrefix = orderType === "limit" || orderType === "stop_market" || orderType === "stop_limit"
        ? "Đã đặt lệnh chờ "
        : "Đã đặt lệnh ";
      return `${waitPrefix}${tVi}${sideVi}`;
    }
    return `${sideEn}${tEn} order placed`.replace(/^./, (c) => c.toUpperCase());
  }
  if (lang === "vi") {
    return `Đã khớp lệnh ${tVi}${sideVi}`;
  }
  return `${sideEn}${tEn} order filled`.replace(/^./, (c) => c.toUpperCase());
}

function buildCancelledOrderVoiceBase(
  lang: TradingSoundVoiceLang,
  orderType?: TradeOrderType,
  direction?: "BUY" | "SELL",
): string {
  const sideEn = direction === "BUY" ? "Buy " : direction === "SELL" ? "Sell " : "";
  const sideVi = direction === "BUY" ? " Mua" : direction === "SELL" ? " Bán" : "";
  if (!orderType) {
    if (lang === "vi") return `Đã huỷ lệnh${sideVi}`;
    return `${sideEn}order cancelled`.trim().replace(/^./, (c) => c.toUpperCase());
  }
  if (lang === "vi") {
    return `Đã huỷ lệnh ${ORDER_TYPE_SPOKEN_VI[orderType]}${sideVi}`;
  }
  return `${sideEn}${ORDER_TYPE_SPOKEN_EN[orderType]} order cancelled`.replace(/^./, (c) =>
    c.toUpperCase(),
  );
}

function buildCloseOrderTypeVoiceBase(
  kind: "partial_close" | "manual_close_profit" | "manual_close_loss" | "manual_close_be",
  lang: TradingSoundVoiceLang,
  orderType?: TradeOrderType,
  orderStatus?: TradeOrderStatus,
): string | null {
  if (!orderType) return null;
  if (kind === "partial_close") {
    if (orderStatus === "open") {
      const tVi = ORDER_TYPE_SPOKEN_VI[orderType];
      const tEn = ORDER_TYPE_SPOKEN_EN[orderType];
      if (lang === "vi") {
        return orderType === "chase"
          ? `Đã đặt lệnh ${tVi} giảm vị thế`
          : `Đã đặt lệnh chờ ${tVi} giảm vị thế`;
      }
      return `Reduce only ${tEn} order placed`;
    }
    if (orderType === "limit" || orderType === "chase") {
      return lang === "vi"
        ? `Chốt một phần bằng lệnh ${ORDER_TYPE_SPOKEN_VI[orderType]}`
        : `Partial close via ${ORDER_TYPE_SPOKEN_EN[orderType]}`;
    }
    if (orderType === "stop_market" || orderType === "stop_limit") {
      return lang === "vi"
        ? `Chốt một phần bằng lệnh ${ORDER_TYPE_SPOKEN_VI[orderType]}`
        : `Partial ${ORDER_TYPE_SPOKEN_EN[orderType]} close filled`;
    }
    return null;
  }

  if (
    orderType !== "limit" &&
    orderType !== "chase" &&
    orderType !== "stop_market" &&
    orderType !== "stop_limit"
  ) {
    return null;
  }

  const tEn = ORDER_TYPE_SPOKEN_EN[orderType];
  const tVi = ORDER_TYPE_SPOKEN_VI[orderType];
  if (kind === "manual_close_profit") {
    return lang === "vi" ? `Đóng lệnh ${tVi} có lời` : `Closed in profit via ${tEn}`;
  }
  if (kind === "manual_close_loss") {
    return lang === "vi" ? `Đóng lệnh ${tVi} lỗ` : `Closed in loss via ${tEn}`;
  }
  return lang === "vi" ? `Đóng lệnh ${tVi} hòa vốn` : `Closed breakeven via ${tEn}`;
}

export interface OrderTypeVoicePreset {
  id: string;
  labelEn: string;
  labelVi: string;
  badge: string;
  kind: TradingSoundEventKind;
  orderType: TradeOrderType;
  orderStatus: TradeOrderStatus;
  direction: "BUY" | "SELL";
  symbol: string;
  price: number;
  tp?: number;
  sl?: number;
}

export const ORDER_TYPE_VOICE_PRESETS: readonly OrderTypeVoicePreset[] = [
  {
    id: "market_fill",
    labelEn: "Market",
    labelVi: "Market",
    badge: "FILL",
    kind: "order_open",
    orderType: "market",
    orderStatus: "filled",
    direction: "BUY",
    symbol: "XAUUSD",
    price: 2650.5,
    tp: 2675,
    sl: 2640,
  },
  {
    id: "limit_open",
    labelEn: "Limit Placed",
    labelVi: "Đặt Limit",
    badge: "OPEN",
    kind: "order_open",
    orderType: "limit",
    orderStatus: "open",
    direction: "BUY",
    symbol: "XAUUSD",
    price: 2640,
    tp: 2670,
    sl: 2630,
  },
  {
    id: "limit_filled",
    labelEn: "Limit Filled",
    labelVi: "Khớp Limit",
    badge: "FILL",
    kind: "order_open",
    orderType: "limit",
    orderStatus: "filled",
    direction: "BUY",
    symbol: "XAUUSD",
    price: 2640,
    tp: 2670,
    sl: 2630,
  },
  {
    id: "stop_open",
    labelEn: "Stop Order",
    labelVi: "Lệnh Stop",
    badge: "OPEN",
    kind: "order_open",
    orderType: "stop_market",
    orderStatus: "open",
    direction: "SELL",
    symbol: "XAUUSD",
    price: 2635,
    tp: 2610,
    sl: 2648,
  },
  {
    id: "stop_limit_open",
    labelEn: "Stop Limit",
    labelVi: "Stop Limit",
    badge: "OPEN",
    kind: "order_open",
    orderType: "stop_limit",
    orderStatus: "open",
    direction: "BUY",
    symbol: "XAUUSD",
    price: 2655,
    tp: 2680,
    sl: 2642,
  },
  {
    id: "chase_open",
    labelEn: "Chase Order",
    labelVi: "Lệnh Chase",
    badge: "CHASE",
    kind: "order_open",
    orderType: "chase",
    orderStatus: "open",
    direction: "BUY",
    symbol: "XAUUSD",
    price: 2651,
  },
  {
    id: "limit_partial",
    labelEn: "Partial Limit",
    labelVi: "Chốt 1 phần Limit",
    badge: "TP",
    kind: "partial_close",
    orderType: "limit",
    orderStatus: "filled",
    direction: "BUY",
    symbol: "XAUUSD",
    price: 2662,
  },
  {
    id: "limit_cancelled",
    labelEn: "Limit Cancelled",
    labelVi: "Huỷ Limit",
    badge: "CANCEL",
    kind: "sl_tp_modify",
    orderType: "limit",
    orderStatus: "cancelled",
    direction: "BUY",
    symbol: "XAUUSD",
    price: 2640,
  },
];

const CLOSE_EVENT_KINDS = new Set<TradingSoundEventKind>([
  "tp_hit",
  "sl_hit",
  "manual_close_profit",
  "manual_close_loss",
]);

/** Builds the spoken callout phrase for a live MT5 trade event. */
export function buildTradingVoicePhrase(
  kind: TradingSoundEventKind,
  options?: VoicePhraseOptions,
): string {
  const meta = TRADING_SOUND_EVENT_META.find((m) => m.kind === kind);
  if (!meta) return "";
  const lang: TradingSoundVoiceLang = options?.voiceLang === "vi" ? "vi" : "en";
  const shouldSpeakPrice = options?.includePrice !== false;
  const shouldSpeakProfit = options?.includeProfit !== false;
  const effectiveOrderType =
    options?.announceOrderType === false ? undefined : options?.orderType;

  const spokenTp = formatSpokenTradingPrice(options?.tp, lang);
  const spokenSl = formatSpokenTradingPrice(options?.sl, lang);
  const tpLabel = lang === "vi" ? "chốt lời tại" : "TP at";
  const slLabel = lang === "vi" ? "cắt lỗ tại" : "SL at";

  let basePhrase = lang === "vi" ? meta.voiceVi : meta.voiceEn;
  if (kind === "order_open") {
    const orderOpenBase = buildOrderOpenVoiceBase(
      lang,
      options?.direction,
      effectiveOrderType,
      options?.orderStatus,
    );
    if (orderOpenBase) {
      basePhrase = orderOpenBase;
    }
  } else if (
    kind === "partial_close" ||
    kind === "manual_close_profit" ||
    kind === "manual_close_loss" ||
    kind === "manual_close_be"
  ) {
    if (kind === "partial_close" && options?.orderStatus === "open" && !effectiveOrderType) {
      basePhrase =
        lang === "vi" ? "Đã đặt lệnh chờ giảm vị thế" : "Reduce only order placed";
    } else {
      const closeBase = buildCloseOrderTypeVoiceBase(
        kind,
        lang,
        effectiveOrderType,
        options?.orderStatus,
      );
      if (closeBase) {
        basePhrase = closeBase;
      }
    }
  } else if (kind === "sl_tp_modify") {
    if (options?.orderStatus === "cancelled") {
      basePhrase = buildCancelledOrderVoiceBase(
        lang,
        effectiveOrderType,
        options.direction,
      );
    } else {
      const onlyTp = options?.tpChanged === true && options?.slChanged === false;
      const onlySl = options?.slChanged === true && options?.tpChanged === false;
      if (onlyTp) {
        basePhrase = lang === "vi" ? "Đã cập nhật chốt lời" : "Take profit updated";
      } else if (onlySl) {
        basePhrase = lang === "vi" ? "Đã cập nhật cắt lỗ" : "Stop loss updated";
      }
    }
  }

  const spokenSymbol = formatSpokenTradingSymbol(options?.symbol, lang);

  if (options?.batchCount && options.batchCount > 1) {
    const count = Math.round(options.batchCount);
    const batchBase =
      kind === "tp_hit"
        ? lang === "vi"
          ? `Đã chốt lời ${count} lệnh`
          : `Take profit hit on ${count} positions`
        : kind === "sl_hit"
          ? lang === "vi"
            ? `Đã cắt lỗ ${count} lệnh`
            : `Stop loss hit on ${count} positions`
          : lang === "vi"
            ? `Đã đóng ${count} lệnh`
            : `Closed ${count} positions`;
    const batchParts = [batchBase];
    if (spokenSymbol) batchParts.push(spokenSymbol);
    if (shouldSpeakProfit && CLOSE_EVENT_KINDS.has(kind)) {
      const spokenProfit = formatSpokenTradingProfit(options?.profit, lang);
      if (spokenProfit) batchParts.push(spokenProfit);
    }
    return batchParts.join(", ");
  }

  const parts = [basePhrase];
  if (spokenSymbol) parts.push(spokenSymbol);

  if (shouldSpeakPrice) {
    if (kind === "sl_tp_modify" && options?.orderStatus !== "cancelled") {
      const includeTp =
        Boolean(spokenTp) &&
        (options?.tpChanged !== false || options?.slChanged === undefined);
      const includeSl =
        Boolean(spokenSl) &&
        (options?.slChanged !== false || options?.tpChanged === undefined);

      if (includeTp) parts.push(`${tpLabel} ${spokenTp}`);
      if (includeSl) parts.push(`${slLabel} ${spokenSl}`);
    } else {
      const spokenPrice = formatSpokenTradingPrice(options?.price, lang);
      if (spokenPrice) {
        parts.push(lang === "vi" ? `tại giá ${spokenPrice}` : `at ${spokenPrice}`);
      }
      if (kind === "order_open") {
        if (spokenTp) parts.push(`${tpLabel} ${spokenTp}`);
        if (spokenSl) parts.push(`${slLabel} ${spokenSl}`);
      }
    }
  }

  if (shouldSpeakProfit && CLOSE_EVENT_KINDS.has(kind)) {
    const spokenProfit = formatSpokenTradingProfit(options?.profit, lang);
    if (spokenProfit) parts.push(spokenProfit);
  }

  return parts.join(", ");
}

// Neural TTS playback (Kokoro local EN and Piper local VI)

interface CachedNeuralVoice {
  blobUrl: string;
  buffer: AudioBuffer | null;
}

const neuralTtsCache = new Map<string, CachedNeuralVoice>();
const MAX_CLIENT_TTS_CACHE = 64;
const activeNeuralVoiceSources = new Set<AudioBufferSourceNode>();
let activeNeuralVoiceAudio: HTMLAudioElement | null = null;
let activeNeuralTtsAbort: AbortController | null = null;
let neuralSpeechGen = 0;

export function stopNeuralTradingSpeech(): void {
  neuralSpeechGen += 1;
  if (activeNeuralTtsAbort) {
    try {
      activeNeuralTtsAbort.abort();
    } catch {
      // ignore
    }
    activeNeuralTtsAbort = null;
  }
  stopTrackedSources(activeNeuralVoiceSources);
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

export type TtsPlaybackStatus = "loading" | "speaking" | "idle";

export interface NeuralSpeakOptions extends VoicePhraseOptions {
  ttsEngine?: TradingTtsEngine;
  ttsVoice?: string;
  ttsSpeed?: number;
  volume?: number;
  minDelayMs?: number;
  waitFor?: Promise<void>;
  onStatusChange?: (status: TtsPlaybackStatus) => void;
}

/**
 * Fetches & plays natural Local Neural TTS via `/api/audio/tts` (Kokoro-82M EN / Piper VITS VI)
 * while prefetching in parallel with the chime, then resolves AFTER the voice finishes speaking.
 */
export function playTradingVoiceCallout(
  kind: TradingSoundEventKind,
  options?: NeuralSpeakOptions,
): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  const engine: TradingTtsEngine = options?.ttsEngine ?? "kokoro";
  const delayMs = Math.max(0, options?.minDelayMs ?? 0);
  const notify = (s: TtsPlaybackStatus) => {
    try {
      options?.onStatusChange?.(s);
    } catch {
      // ignore listener errors
    }
  };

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
    return readyGate.then(() => {
      if (gen !== neuralSpeechGen) return;
      notify("speaking");
      return speakTradingEvent(kind, options).finally(() => {
        if (gen === neuralSpeechGen) notify("idle");
      });
    });
  }

  const text = buildTradingVoicePhrase(kind, options);
  if (!text) return Promise.resolve();

  const lang: TradingSoundVoiceLang = options?.voiceLang === "vi" ? "vi" : "en";
  const voice =
    options?.ttsVoice || (lang === "vi" ? "vi_VN-vais1000-medium" : "af_heart");
  const speed =
    typeof options?.ttsSpeed === "number" && Number.isFinite(options.ttsSpeed)
      ? Math.max(0.85, Math.min(1.3, Number(options.ttsSpeed.toFixed(2))))
      : 1.05;
  const clampedVol = Math.max(0.05, Math.min(1, options?.volume ?? 1));
  const gen = ++neuralSpeechGen;
  const cacheKey = `${lang}|${voice}|${speed}|${text}`;

  const playEntryAfterGate = (entry: CachedNeuralVoice): Promise<void> =>
    readyGate.then(async () => {
      if (gen !== neuralSpeechGen) return;
      if (entry.buffer) {
        notify("speaking");
        const ok = await playMasterAudioBuffer(entry.buffer, {
          volume: clampedVol,
          bus: "voice",
          trackSet: activeNeuralVoiceSources,
        });
        if (ok) {
          if (gen === neuralSpeechGen) notify("idle");
          return;
        }
      }
      if (gen !== neuralSpeechGen) return;
      return new Promise<void>((resolve) => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          if (gen === neuralSpeechGen) notify("idle");
          resolve();
        };
        const safetyTimer = window.setTimeout(finish, 9000);
        try {
          if (activeNeuralVoiceAudio) {
            activeNeuralVoiceAudio.pause();
          }
          const audio = new Audio(entry.blobUrl);
          activeNeuralVoiceAudio = audio;
          audio.volume = clampedVol;
          audio.currentTime = 0;
          notify("speaking");
          const onEnd = () => {
            window.clearTimeout(safetyTimer);
            audio.removeEventListener("ended", onEnd);
            audio.removeEventListener("error", onEnd);
            finish();
          };
          audio.addEventListener("ended", onEnd, { once: true });
          audio.addEventListener("error", onEnd, { once: true });

          const p = audio.play();
          if (p && typeof p.catch === "function") {
            void p.catch(() => {
              window.clearTimeout(safetyTimer);
              if (gen === neuralSpeechGen) {
                void speakTradingEvent(kind, options).finally(finish);
              } else {
                finish();
              }
            });
          }
        } catch {
          window.clearTimeout(safetyTimer);
          if (gen === neuralSpeechGen) {
            void speakTradingEvent(kind, options).finally(finish);
          } else {
            finish();
          }
        }
      });
    });

  const cachedEntry = neuralTtsCache.get(cacheKey);
  if (cachedEntry) {
    neuralTtsCache.delete(cacheKey);
    neuralTtsCache.set(cacheKey, cachedEntry);
    return playEntryAfterGate(cachedEntry);
  }

  notify("loading");
  if (activeNeuralTtsAbort) {
    try {
      activeNeuralTtsAbort.abort();
    } catch {
      // ignore
    }
  }
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  activeNeuralTtsAbort = controller;
  const params = new URLSearchParams({
    text,
    engine: "kokoro",
    lang,
    voice,
    speed: String(speed),
  });

  return fetch(`/api/audio/tts?${params.toString()}`, controller ? { signal: controller.signal } : undefined)
    .then(async (res) => {
      if (activeNeuralTtsAbort === controller) {
        activeNeuralTtsAbort = null;
      }
      if (gen !== neuralSpeechGen || controller?.signal.aborted) return;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const arr = await res.arrayBuffer();
      if (gen !== neuralSpeechGen || controller?.signal.aborted) return;
      const mime = res.headers.get("content-type") || "audio/wav";
      const blob = new Blob([arr], { type: mime });
      const blobUrl = URL.createObjectURL(blob);
      const buffer = await decodeMasterArrayBuffer(arr);
      const entry: CachedNeuralVoice = { blobUrl, buffer };
      neuralTtsCache.set(cacheKey, entry);
      if (neuralTtsCache.size > MAX_CLIENT_TTS_CACHE) {
        const oldestKey = neuralTtsCache.keys().next().value;
        if (oldestKey !== undefined) {
          const oldEntry = neuralTtsCache.get(oldestKey);
          neuralTtsCache.delete(oldestKey);
          if (oldEntry) {
            try {
              URL.revokeObjectURL(oldEntry.blobUrl);
            } catch {
              // ignore
            }
          }
        }
      }
      return playEntryAfterGate(entry);
    })
    .catch(() => {
      if (activeNeuralTtsAbort === controller) {
        activeNeuralTtsAbort = null;
      }
      if (controller?.signal.aborted || gen !== neuralSpeechGen) return;
      return readyGate.then(() => {
        if (gen !== neuralSpeechGen) return;
        notify("speaking");
        return speakTradingEvent(kind, options).finally(() => {
          if (gen === neuralSpeechGen) notify("idle");
        });
      });
    });
}

/** Speaks a live order callout via Web Speech API (browser fallback). */
export function speakTradingEvent(
  kind: TradingSoundEventKind,
  options?: VoicePhraseOptions & { volume?: number; ttsSpeed?: number },
): Promise<void> {
  if (typeof window === "undefined" || typeof window.speechSynthesis === "undefined") {
    return Promise.resolve();
  }
  const text = buildTradingVoicePhrase(kind, options);
  if (!text) return Promise.resolve();

  return new Promise<void>((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve();
    };
    const timer = window.setTimeout(done, 7000);
    try {
      window.speechSynthesis.cancel();
      const lang = options?.voiceLang === "vi" ? "vi" : "en";
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang === "vi" ? "vi-VN" : "en-US";
      utter.rate =
        typeof options?.ttsSpeed === "number" && Number.isFinite(options.ttsSpeed)
          ? Math.max(0.85, Math.min(1.3, options.ttsSpeed))
          : 1.05;
      utter.volume = Math.max(0.1, Math.min(1, options?.volume ?? 0.85));
      utter.onend = done;
      utter.onerror = done;
      window.speechSynthesis.speak(utter);
    } catch {
      done();
    }
  });
}

// Event metadata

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
    voiceVi: "Chạm chốt lời",
  },
  {
    kind: "sl_hit",
    settingKey: "onSlHit",
    vi: "Chạm Stop Loss",
    en: "SL hit",
    hintVi: "Lệnh chạm Stop Loss hoặc Stop Out",
    hintEn: "Position stopped out at Stop Loss",
    voiceEn: "Stop loss filled",
    voiceVi: "Chạm cắt lỗ",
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
    voiceVi: "Đã cập nhật chốt lời cắt lỗ",
  },
] as const;

// Compact Web Audio fallback (used only if MP3 fails)

export interface SynthesizeTradingSoundOptions {
  volume?: number;
  direction?: "BUY" | "SELL";
  voiceLang?: TradingSoundVoiceLang;
}

export function synthesizeTradingSound(
  ctx: AudioContext,
  kind: TradingSoundEventKind,
  _pack: TradingSoundPack = "tos",
  options?: SynthesizeTradingSoundOptions,
): void {
  const volume = Math.max(0, Math.min(1, options?.volume ?? 1));
  const masterGain = computeMasterGain(volume, "synth");
  if (masterGain <= 0) return;

  const bus = getMasterBusInput(ctx, "chime");
  const t = ctx.currentTime + 0.01;

  const isPositive =
    kind === "tp_hit" || kind === "manual_close_profit" || kind === "partial_close";
  const isNegative = kind === "sl_hit" || kind === "manual_close_loss";

  const notes = isPositive
    ? [659.25, 880.0, 1318.51]
    : isNegative
      ? [349.23, 246.94]
      : [587.33, 880.0];

  const peakAmp = 0.52 * masterGain;
  notes.forEach((hz, idx) => {
    const start = t + idx * 0.095;
    const dur = idx === notes.length - 1 ? 0.34 : 0.14;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isNegative ? "triangle" : "sine";
    osc.frequency.setValueAtTime(hz, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(Math.max(0.0005, peakAmp), start + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain);
    gain.connect(bus);
    osc.start(start);
    osc.stop(start + dur + 0.02);

    const overtone = ctx.createOscillator();
    const overtoneGain = ctx.createGain();
    overtone.type = "sine";
    overtone.frequency.setValueAtTime(hz * 2, start);
    overtoneGain.gain.setValueAtTime(0.0001, start);
    overtoneGain.gain.linearRampToValueAtTime(Math.max(0.0003, peakAmp * 0.18), start + 0.004);
    overtoneGain.gain.exponentialRampToValueAtTime(0.0001, start + dur * 0.65);
    overtone.connect(overtoneGain);
    overtoneGain.connect(bus);
    overtone.start(start);
    overtone.stop(start + dur * 0.65 + 0.02);
  });
}

// Native platform filename mapper

export function mapPlatformFilenameToEvent(
  filename: string,
): { kinds: TradingSoundEventKind[]; specificity: "exact" | "fallback" } {
  const base = filename
    .trim()
    .toLowerCase()
    .replace(/\.[^.]+$/, "")
    .replace(/[\s-]+/g, "_");

  if (!base) return { kinds: [], specificity: "fallback" };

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

  if (/^(stops|close_?order)$/.test(base)) {
    return { kinds: ["tp_hit", "sl_hit"], specificity: "fallback" };
  }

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
