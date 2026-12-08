import type {
  TradingCandle,
  TradingLevel,
  TradingMarker,
  TradingSegment,
} from "@/lib/charts/types";
import type { Mt5Position, Mt5HistoryTrade, Mt5PendingOrder } from "@/lib/mt5/types";
import { isSymbolMarketClosed } from "@/lib/forex/market-schedule";
import { formatProprQuantity, formatTradeVolume } from "@/lib/propr/volume-unit";

export const TRADE_OVERLAY_PREF_KEY = "desk_chart_trade_overlay_prefs_v1";

export type TradeOverlayDensity = "sleek" | "compact" | "detailed";
export type TradeOverlayEntryStyle = "ray" | "full" | "none";
export type NewsPriorityFilter = "high" | "medium_high" | "all";

export function matchesNewsPriority(
  impact: string | undefined,
  filter: NewsPriorityFilter,
): boolean {
  const norm = (impact || "").toLowerCase().trim();
  if (filter === "high") return norm === "high";
  if (filter === "medium_high") return norm === "high" || norm === "medium";
  return true;
}

export type TradeOverlayConfig = {
  /** Bật/tắt hiển thị thẻ vị thế góc trên biểu đồ (Position HUD) */
  showPositionHud: boolean;
  /** Bật/tắt hiển thị các vị thế đang mở (Entry, SL, TP, Marker) */
  showPositions: boolean;
  /** Bật/tắt hiển thị các lệnh chờ Limit / Stop đang mở */
  showPendingOrders: boolean;
  /** Bật/tắt hiển thị lịch sử lệnh đã đóng */
  showHistory: boolean;
  /** Giới hạn số lượng lệnh lịch sử hiển thị (0 = không giới hạn) */
  historyLimit: number;
  /** Bật/tắt đường nối giữa điểm vào lệnh và thoát lệnh */
  showHistoryLines: boolean;
  /** Hiển thị nhãn PnL (+$/-$) trên đường nối lệnh lịch sử */
  showHistoryPnlLabel: boolean;
  /** Độ chi tiết hiển thị: sleek (gọn gàng), compact (tối giản), detailed (đầy đủ) */
  density: TradeOverlayDensity;
  /** Hiển thị đường mức dừng lỗ (SL) và chốt lời (TP) */
  showSlTp: boolean;
  /** Kiểu hiển thị vị thế vào lệnh: ray (đường ray tới nến hiện tại), full (đường ngang vô tận), none (ẩn đường vào) */
  entryStyle: TradeOverlayEntryStyle;
  /** Bật/tắt hiển thị tin tức kinh tế trên thanh timeline đáy biểu đồ */
  showTimelineNews: boolean;
  /** Bật/tắt hiển thị lịch sử lệnh trên thanh timeline đáy biểu đồ */
  showTimelineTrades: boolean;
  /** Mức độ ưu tiên tin tức hiển thị (mặc định: "high" = tin đỏ) */
  newsPriorityFilter: NewsPriorityFilter;
};

export const DEFAULT_TRADE_OVERLAY_CONFIG: TradeOverlayConfig = {
  showPositionHud: false,
  showPositions: true,
  showPendingOrders: true,
  showHistory: true,
  historyLimit: 0,
  showHistoryLines: true,
  showHistoryPnlLabel: true,
  density: "sleek",
  showSlTp: true,
  entryStyle: "ray",
  showTimelineNews: true,
  showTimelineTrades: true,
  newsPriorityFilter: "high",
};

export type TradeOverlayResult = {
  levels: TradingLevel[];
  markers: TradingMarker[];
  segments: TradingSegment[];
  openPositionsCount: number;
  pendingOrdersCount: number;
  historyTradesCount: number;
};

export type BuildTradeOverlaysParams = {
  positions?: Mt5Position[];
  pendingOrders?: Mt5PendingOrder[];
  history?: Mt5HistoryTrade[];
  symbol: string;
  candles?: TradingCandle[];
  config?: Partial<TradeOverlayConfig>;
  decimals?: number;
  isVi?: boolean;
  isDark?: boolean;
  brokerOffsetHours?: number;
  /** Optional per-ticket strategy classification tags overlaid in detailed mode */
  strategyTags?: Record<number, { shortTag: string; label?: string }>;
  /** When true, format volume using Propr asset ticker (e.g. `1 GOLD`) instead of MT5 `L`. */
  isPropr?: boolean;
};

function getStorage(): Storage | null {
  if (typeof window !== "undefined" && window.localStorage) {
    return window.localStorage;
  }
  if (typeof localStorage !== "undefined") {
    return localStorage;
  }
  return null;
}

/** SSR-safe load of Trade Overlay preferences from localStorage */
export function loadTradeOverlayPrefs(): TradeOverlayConfig {
  const storage = getStorage();
  if (!storage) {
    return { ...DEFAULT_TRADE_OVERLAY_CONFIG };
  }
  try {
    const raw = storage.getItem(TRADE_OVERLAY_PREF_KEY);
    if (!raw) return { ...DEFAULT_TRADE_OVERLAY_CONFIG };
    const parsed = JSON.parse(raw) as Partial<TradeOverlayConfig>;
    const density: TradeOverlayDensity =
      parsed.density === "sleek" ||
      parsed.density === "compact" ||
      parsed.density === "detailed"
        ? parsed.density
        : DEFAULT_TRADE_OVERLAY_CONFIG.density;
    const entryStyle: TradeOverlayEntryStyle =
      parsed.entryStyle === "ray" ||
      parsed.entryStyle === "full" ||
      parsed.entryStyle === "none"
        ? parsed.entryStyle
        : DEFAULT_TRADE_OVERLAY_CONFIG.entryStyle;
    const newsPriorityFilter: NewsPriorityFilter =
      parsed.newsPriorityFilter === "high" ||
      parsed.newsPriorityFilter === "medium_high" ||
      parsed.newsPriorityFilter === "all"
        ? parsed.newsPriorityFilter
        : DEFAULT_TRADE_OVERLAY_CONFIG.newsPriorityFilter;
    return {
      showPositionHud:
        typeof parsed.showPositionHud === "boolean"
          ? parsed.showPositionHud
          : DEFAULT_TRADE_OVERLAY_CONFIG.showPositionHud,
      showPositions:
        typeof parsed.showPositions === "boolean"
          ? parsed.showPositions
          : DEFAULT_TRADE_OVERLAY_CONFIG.showPositions,
      showPendingOrders:
        typeof parsed.showPendingOrders === "boolean"
          ? parsed.showPendingOrders
          : DEFAULT_TRADE_OVERLAY_CONFIG.showPendingOrders,
      showHistory:
        typeof parsed.showHistory === "boolean"
          ? parsed.showHistory
          : DEFAULT_TRADE_OVERLAY_CONFIG.showHistory,
      historyLimit:
        typeof parsed.historyLimit === "number" && parsed.historyLimit >= 0
          ? parsed.historyLimit
          : DEFAULT_TRADE_OVERLAY_CONFIG.historyLimit,
      showHistoryLines:
        typeof parsed.showHistoryLines === "boolean"
          ? parsed.showHistoryLines
          : DEFAULT_TRADE_OVERLAY_CONFIG.showHistoryLines,
      showHistoryPnlLabel:
        typeof parsed.showHistoryPnlLabel === "boolean"
          ? parsed.showHistoryPnlLabel
          : DEFAULT_TRADE_OVERLAY_CONFIG.showHistoryPnlLabel,
      density,
      showSlTp:
        typeof parsed.showSlTp === "boolean"
          ? parsed.showSlTp
          : DEFAULT_TRADE_OVERLAY_CONFIG.showSlTp,
      entryStyle,
      showTimelineNews:
        typeof parsed.showTimelineNews === "boolean"
          ? parsed.showTimelineNews
          : DEFAULT_TRADE_OVERLAY_CONFIG.showTimelineNews,
      showTimelineTrades:
        typeof parsed.showTimelineTrades === "boolean"
          ? parsed.showTimelineTrades
          : DEFAULT_TRADE_OVERLAY_CONFIG.showTimelineTrades,
      newsPriorityFilter,
    };
  } catch {
    return { ...DEFAULT_TRADE_OVERLAY_CONFIG };
  }
}

/** SSR-safe save of Trade Overlay preferences to localStorage */
export function saveTradeOverlayPrefs(prefs: Partial<TradeOverlayConfig>): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    const current = loadTradeOverlayPrefs();
    const updated: TradeOverlayConfig = {
      ...current,
      ...prefs,
    };
    storage.setItem(TRADE_OVERLAY_PREF_KEY, JSON.stringify(updated));
  } catch {
    /* ignore storage errors */
  }
}


/**
 * Estimate the bar duration (seconds) using median positive delta across up to 30 bars,
 * avoiding distortion from weekend or market-holiday gaps on candles[0..1].
 */
export function estimateCandleSpanSec(candles: TradingCandle[]): number {
  if (!candles || candles.length < 2) return 60;
  const deltas: number[] = [];
  const limit = Math.min(candles.length, 32);
  for (let i = 1; i < limit; i++) {
    const d = candles[i]!.time - candles[i - 1]!.time;
    if (d > 0) deltas.push(d);
  }
  if (deltas.length === 0) return 60;
  deltas.sort((a, b) => a - b);
  return Math.max(1, deltas[(deltas.length - 1) >> 1]!);
}

/**
 * Detect the MT5 broker server timezone offset (in hours) relative to UTC.
 * MT5 brokers use a single consistent server timezone across all positions and history
 * (most commonly UTC+3 for EEST summer, UTC+2 for EET winter, UTC+1 for prop firms, UTC+0 for Tickmill/UK).
 *
 * This function evaluates candidate offsets against all available trades and candles
 * to find the single global offset that best explains the trade execution timestamps.
 */
export function detectBrokerOffsetHours(
  positions: Mt5Position[] = [],
  history: Mt5HistoryTrade[] = [],
  candles: TradingCandle[] = [],
  symbol?: string,
  preferredOffset?: number
): number {
  const candidateOffsets = [3, 2, 1, 0, -5, 7];

  if (!candles || candles.length === 0) {
    return preferredOffset ?? 3; // Fallback to preferred or standard EEST
  }
  const allTrades = [...positions, ...history];
  if (allTrades.length === 0) {
    return 3;
  }

  const minCandleSec = candles[0].time;
  const maxCandleSec = candles[candles.length - 1].time;
  const candleSpan = estimateCandleSpanSec(candles);
  const chartEndSec = maxCandleSec + candleSpan;
  const nowUtcSec = Math.floor(Date.now() / 1000);

  let bestOffset = preferredOffset ?? 3;
  let highestScore = -Infinity;

  const sym = (symbol || positions[0]?.symbol || history[0]?.symbol || "").toUpperCase();
  const isGold = sym.includes("XAU") || sym.includes("GOLD");
  const isIndex =
    sym.includes("US30") ||
    sym.includes("NAS100") ||
    sym.includes("SPX") ||
    sym.includes("DJ") ||
    sym.includes("USTEC") ||
    sym.includes("NDX");
  const isForex =
    !isGold &&
    !isIndex &&
    (sym.includes("EUR") ||
      sym.includes("USD") ||
      sym.includes("GBP") ||
      sym.includes("JPY") ||
      sym.includes("AUD") ||
      sym.includes("CAD") ||
      sym.includes("CHF") ||
      sym.includes("NZD"));
  const defaultTol = isGold ? 3.0 : isIndex ? 25.0 : isForex ? 0.0015 : 0.5;

  for (const offH of candidateOffsets) {
    let score = offH === preferredOffset ? 3 : 0; // tie-breaker bonus if matches runtime server
    let futureViolations = 0;

    for (const t of allTrades) {
      const items: Array<[string | undefined, number | undefined]> = [
        [t.openTime, t.openPrice],
      ];
      if ("closeTime" in t && t.closeTime) {
        items.push([t.closeTime, (t as Mt5HistoryTrade).closePrice]);
      }

      for (const [timeStr, price] of items) {
        if (!timeStr) continue;
        const trimmed = String(timeStr).trim();

        // If string already has explicit Z or offset, broker offset doesn't apply
        if (trimmed.includes("Z") || /[+-]\d{2}:?\d{2}$/.test(trimmed)) {
          continue;
        }

        const match = trimmed.match(
          /^(\d{4})[./-](\d{2})[./-](\d{2})[\sT](\d{2}):(\d{2}):(\d{2})/
        );
        if (!match) continue;

        const [, y, m, d, hh, mm, ss] = match.map(Number);
        const naiveUtcSec = Math.floor(Date.UTC(y, m - 1, d, hh, mm, ss) / 1000);
        const tradeUtcSec = naiveUtcSec - offH * 3600;

        // Disqualify / heavily penalize offsets that place trades in the future
        if (tradeUtcSec > nowUtcSec + 60 || tradeUtcSec > chartEndSec + 120) {
          futureViolations++;
          continue;
        }
        // Penalize offsets that place trade execution into weekend closed market
        if (sym) {
          const marketStatus = isSymbolMarketClosed(sym, tradeUtcSec * 1000);
          if (marketStatus.status === "weekend_closed") {
            score -= 50;
          }
        }


        // Check if trade timestamp falls within the available candles
        if (tradeUtcSec >= minCandleSec && tradeUtcSec <= chartEndSec) {
          const cand = candles.find((c, idx) => {
            const next = idx < candles.length - 1 ? candles[idx + 1].time : c.time + candleSpan;
            return tradeUtcSec >= c.time && tradeUtcSec < next;
          });

          if (cand) {
            // Adaptive price match tolerance based on instrument class
            const priceTolerance = isForex
              ? 0.0015
              : Math.max(0.5, (price ?? 0) * 0.0015, defaultTol);
            if (price !== undefined && price > 0 && price >= cand.low - priceTolerance && price <= cand.high + priceTolerance) {
              score += 10;
            } else {
              score += 1;
            }
          }
        }
      }
    }

    if (futureViolations > 0) {
      score -= futureViolations * 100;
    }

    if (score > highestScore) {
      highestScore = score;
      bestOffset = offH;
    }
  }

  return bestOffset;
}
/**
 * Parse MT5 timestamp string or numeric timestamp into UTC milliseconds.
 * Supports:
 * - Numeric epoch seconds / milliseconds
 * - ISO string with explicit 'Z' or timezone offset
 * - Broker server string format: "YYYY.MM.DD HH:mm:ss" or "YYYY-MM-DD HH:mm:ss"
 *   with heuristic timezone offset discovery matching candidate candles and price range.
 */
export function parseMt5TimeToUtcMs(
  timeStr: string | number | undefined | null,
  candles?: TradingCandle[],
  targetPrice?: number,
  brokerOffsetHours?: number,
  symbol?: string
): number | null {
  if (timeStr == null || timeStr === "") return null;

  if (typeof timeStr === "number") {
    return timeStr > 1e11 ? timeStr : timeStr * 1000;
  }

  const trimmed = String(timeStr).trim();
  if (!trimmed) return null;

  // 1. Numeric epoch (seconds or ms)
  if (/^\d{10,}$/.test(trimmed)) {
    const num = parseInt(trimmed, 10);
    return num > 1e11 ? num : num * 1000;
  }

  // 2. Explicit ISO with Z or timezone offset
  if (trimmed.includes("Z") || /[+-]\d{2}:?\d{2}$/.test(trimmed)) {
    const parsed = Date.parse(trimmed);
    return isNaN(parsed) ? null : parsed;
  }

  // 3. Broker server date string: YYYY.MM.DD HH:mm:ss or YYYY-MM-DD HH:mm:ss
  const match = trimmed.match(
    /^(\d{4})[./-](\d{2})[./-](\d{2})[\sT](\d{2}):(\d{2}):(\d{2})/
  );
  if (match) {
    const [, y, m, d, hh, mm, ss] = match.map((v) => parseInt(v, 10));
    const naiveUtc = Date.UTC(y, m - 1, d, hh, mm, ss);

    if (candles && candles.length > 0) {
      const candleSpan = estimateCandleSpanSec(candles);
      const minCandleSec = candles[0].time;
      const maxCandleSec = candles[candles.length - 1].time + Math.max(3600, candleSpan);
      const nowUtcSec = Math.floor(Date.now() / 1000);

      const sym = (symbol || "").toUpperCase();
      const isGold = sym.includes("XAU") || sym.includes("GOLD");
      const isIndex =
        sym.includes("US30") ||
        sym.includes("NAS100") ||
        sym.includes("SPX") ||
        sym.includes("DJ") ||
        sym.includes("USTEC") ||
        sym.includes("NDX");
      const isForex =
        !isGold &&
        !isIndex &&
        (sym.includes("EUR") ||
          sym.includes("USD") ||
          sym.includes("GBP") ||
          sym.includes("JPY") ||
          sym.includes("AUD") ||
          sym.includes("CAD") ||
          sym.includes("CHF") ||
          sym.includes("NZD"));
      const defaultTol = isGold ? 3.0 : isIndex ? 25.0 : isForex ? 0.0015 : 0.5;
      const priceTolerance = isForex ? 0.0015 : Math.max(0.5, (targetPrice || 0) * 0.0015, defaultTol);

      // Candidate broker offsets in hours (prioritize brokerOffsetHours first)
      const rawCandidates = typeof brokerOffsetHours === "number"
        ? [brokerOffsetHours, 3, 2, 1, 0, -5, 7]
        : [3, 2, 1, 0, -5, 7];
      const candidateOffsets = Array.from(new Set(rawCandidates));

      // Pass 1: If targetPrice is provided, look for candidate offset enclosing targetPrice on the candle
      if (targetPrice !== undefined && targetPrice > 0) {
        for (const offH of candidateOffsets) {
          const candUtcMs = naiveUtc - offH * 3600 * 1000;
          const candUtcSec = Math.floor(candUtcMs / 1000);

          if (candUtcSec > nowUtcSec + 60) continue; // Must not be in the future!

          if (candUtcSec >= minCandleSec - Math.max(1800, candleSpan) && candUtcSec <= maxCandleSec) {
            const cand = candles.find((c, idx) => {
              const nextTime =
                idx < candles.length - 1
                  ? candles[idx + 1].time
                  : c.time + Math.max(3600, candleSpan);
              return candUtcSec >= c.time && candUtcSec < nextTime;
            });
            if (cand && targetPrice >= cand.low - priceTolerance && targetPrice <= cand.high + priceTolerance) {
              return candUtcMs;
            }
          }
        }
      }

      // Pass 2: If brokerOffsetHours is explicitly provided, use it
      if (typeof brokerOffsetHours === "number") {
        return naiveUtc - brokerOffsetHours * 3600 * 1000;
      }

      // Pass 3: Pick candidate offset falling cleanly within candles boundary without producing future time
      for (const offH of candidateOffsets) {
        const candUtcMs = naiveUtc - offH * 3600 * 1000;
        const candUtcSec = Math.floor(candUtcMs / 1000);
        if (candUtcSec > nowUtcSec + 60) continue;
        if (candUtcSec >= minCandleSec && candUtcSec <= maxCandleSec) {
          return candUtcMs;
        }
      }
    }

    // Default fallback for MT5: brokerOffsetHours or UTC+3
    return naiveUtc - (brokerOffsetHours ?? 3) * 3600 * 1000;
  }

  const fallback = Date.parse(trimmed);
  return isNaN(fallback) ? null : fallback;
}

export type MatchingCandleResult = {
  candle: TradingCandle;
  index: number;
  isBeforeChart?: boolean;
  isAfterChart?: boolean;
};

/**
 * Find the candle covering the given MT5 timestamp.
 * Returns null if timestamp is unparseable or candles array is empty.
 */
export function findMatchingCandle(
  timeStr: string | number | undefined | null,
  candles: TradingCandle[],
  targetPrice?: number,
  brokerOffsetHours?: number,
  symbol?: string
): MatchingCandleResult | null {
  if (!candles || candles.length === 0) return null;

  const utcMs = parseMt5TimeToUtcMs(timeStr, candles, targetPrice, brokerOffsetHours, symbol);
  if (utcMs === null) return null;
  const targetSec = Math.floor(utcMs / 1000);
  const n = candles.length;
  const firstCandle = candles[0];
  const lastCandle = candles[n - 1];

  if (targetSec < firstCandle.time) {
    return {
      candle: firstCandle,
      index: 0,
      isBeforeChart: true,
    };
  }

  const candleSpan = estimateCandleSpanSec(candles);
  const lastCandleEndSec = lastCandle.time + candleSpan;

  if (targetSec >= lastCandleEndSec) {
    return {
      candle: lastCandle,
      index: n - 1,
      isAfterChart: true,
    };
  }

  if (targetSec >= lastCandle.time) {
    return {
      candle: lastCandle,
      index: n - 1,
      isAfterChart: false,
    };
  }

  // Binary search for candle where candle.time <= targetSec < nextCandle.time
  let low = 0;
  let high = n - 1;
  let matchIdx = 0;

  while (low <= high) {
    const mid = (low + high) >> 1;
    if (candles[mid].time <= targetSec) {
      matchIdx = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  return {
    candle: candles[matchIdx],
    index: matchIdx,
  };
}

/**
 * Return the exact timestamp (seconds) of the matching candle on chart.
 */
export function findMatchingCandleTime(
  timeStr: string | number | undefined | null,
  candles: TradingCandle[],
  targetPrice?: number,
  brokerOffsetHours?: number,
  symbol?: string
): number | null {
  const match = findMatchingCandle(timeStr, candles, targetPrice, brokerOffsetHours, symbol);
  return match ? match.candle.time : null;
}
const SYMBOL_ALIASES: Record<string, string> = {
  GOLD: "XAUUSD",
  SILVER: "XAGUSD",
  WTI: "XTIUSD",
  OIL: "XTIUSD",
  BRENT: "XBRUSD",
  DJ30: "US30",
  USTEC: "NAS100",
  SPX500: "US500",
  DAX: "GER40",
};

/**
 * Normalize MT5 and chart symbols by removing broker prefixes/suffixes:
 * e.g. "XAUUSD.x" -> "XAUUSD", "XAUUSDm" -> "XAUUSD", "GOLD" -> "XAUUSD", "BTCUSDT" -> "BTCUSD"
 */
export function normalizeMt5Symbol(sym: string | undefined | null): string {
  if (!sym) return "";
  let s = sym.trim().toUpperCase().replace(/[\/\-_]/g, "");
  // Strip common broker dot extensions: .x, .m, .raw, .pro, .ecn, .std, etc.
  s = s.replace(/\.[A-Z0-9]+$/i, "");
  // Normalize crypto USDT -> USD
  if (s.endsWith("USDT")) {
    s = s.slice(0, -1);
  }
  if (SYMBOL_ALIASES[s]) {
    return SYMBOL_ALIASES[s];
  }
  // Strip single-char broker suffix on 6-char currency/metal symbols (e.g. XAUUSDm, EURUSDm)
  if (s.length === 7 && /[A-Z0-9]/.test(s.charAt(6))) {
    const base = s.slice(0, 6);
    if (SYMBOL_ALIASES[base]) return SYMBOL_ALIASES[base];
    return base;
  }
  return s;
}

/**
 * Test if an MT5 trade symbol matches a chart symbol (bidirectional suffix/alias safe).
 */
export function isMatchingSymbol(
  tradeSymbol: string | undefined | null,
  chartSymbol: string | undefined | null
): boolean {
  if (!tradeSymbol || !chartSymbol) return false;
  const t = normalizeMt5Symbol(tradeSymbol);
  const c = normalizeMt5Symbol(chartSymbol);
  if (t === c) return true;
  const rawT = tradeSymbol.trim().toUpperCase();
  const rawC = chartSymbol.trim().toUpperCase();
  if (rawT === rawC) return true;
  if (rawT.startsWith(c) || rawC.startsWith(t)) return true;
  return false;
}


function formatPendingOrderTag(ord: Mt5PendingOrder): string {
  if (ord.orderType === "stop_market" || ord.orderType === "stop_limit") {
    return `${ord.side} STOP`;
  }
  if (ord.orderType === "take_profit_market" || ord.orderType === "take_profit_limit") {
    return `${ord.side} TP`;
  }
  return `${ord.side} LIMIT`;
}

/**
 * Build all trading levels, markers, and segments for open positions, pending limit orders, and closed history.
 */
export function buildTradeOverlays(
  params: BuildTradeOverlaysParams
): TradeOverlayResult {
  const {
    positions = [],
    pendingOrders = [],
    history = [],
    symbol,
    candles = [],
    config: partialConfig,
    decimals = 2,
    isVi = true,
    isDark = true,
    strategyTags,
    isPropr = false,
  } = params;

  const config: TradeOverlayConfig = {
    ...DEFAULT_TRADE_OVERLAY_CONFIG,
    ...partialConfig,
  };
  // Theme-aware palette tuned for high contrast in dark/light modes
  const buyEntryColor = isDark ? "#10b981" : "#059669";
  const sellEntryColor = isDark ? "#f43f5e" : "#dc2626";
  const slColor = isDark ? "#f43f5e" : "#dc2626";
  const tpColor = isDark ? "#10b981" : "#059669";

  const posRayBuyColor = isDark ? "rgba(16, 185, 129, 0.75)" : "rgba(5, 150, 105, 0.85)";
  const posRaySellColor = isDark ? "rgba(244, 63, 94, 0.75)" : "rgba(220, 38, 38, 0.85)";

  const histBuyMarkerColor = isDark ? "#06b6d4" : "#0284c7";
  const histSellMarkerColor = isDark ? "#ec4899" : "#be185d";

  const histWinColor = isDark ? "#10b981" : "#059669";
  const histLossColor = isDark ? "#f43f5e" : "#dc2626";
  const histEvenColor = isDark ? "#f59e0b" : "#d97706";

  const histWinLineColor = isDark
    ? config.density === "detailed"
      ? "rgba(16, 185, 129, 0.85)"
      : "rgba(16, 185, 129, 0.32)"
    : config.density === "detailed"
      ? "rgba(5, 150, 105, 0.9)"
      : "rgba(5, 150, 105, 0.45)";

  const histLossLineColor = isDark
    ? config.density === "detailed"
      ? "rgba(244, 63, 94, 0.85)"
      : "rgba(244, 63, 94, 0.32)"
    : config.density === "detailed"
      ? "rgba(220, 38, 38, 0.9)"
      : "rgba(220, 38, 38, 0.45)";

  const histWinLabelBg = isDark ? "rgba(6, 78, 59, 0.9)" : "rgba(240, 253, 244, 0.96)";
  const histWinLabelColor = isDark ? "#10b981" : "#047857";
  const histLossLabelBg = isDark ? "rgba(136, 19, 55, 0.9)" : "rgba(255, 241, 242, 0.96)";
  const histLossLabelColor = isDark ? "#f43f5e" : "#b91c1c";


  const levels: TradingLevel[] = [];
  const markers: TradingMarker[] = [];
  const segments: TradingSegment[] = [];

  // Filter positions, pending orders, and history for current symbol using robust normalization (handles .x, .m, etc.)
  const currentPositions = positions.filter((p) =>
    isMatchingSymbol(p.symbol, symbol)
  );
  const currentPendingOrders = pendingOrders.filter((o) =>
    isMatchingSymbol(o.symbol, symbol)
  );
  const currentHistory = history.filter((h) =>
    isMatchingSymbol(h.symbol, symbol)
  );

  const hasCandles = candles.length > 0;
  const lastCandle = hasCandles ? candles[candles.length - 1] : null;

  // Adaptive broker server timezone offset: verifies candle price match using params.brokerOffsetHours as preferred
  const brokerOffsetHours = hasCandles
    ? detectBrokerOffsetHours(currentPositions, currentHistory, candles, symbol, params.brokerOffsetHours)
    : (params.brokerOffsetHours ?? 3);
  // 1. Open positions overlay
  if (config.showPositions) {
    for (const pos of currentPositions) {
      const isBuy = pos.type === "BUY";
      const entryColor = isBuy ? buyEntryColor : sellEntryColor;
      const isProfit = pos.profit >= 0;
      const posPnlColor = isProfit
        ? (isDark ? "#10b981" : "#047857")
        : (isDark ? "#f43f5e" : "#b91c1c");
      const posPnlBorderColor = isProfit
        ? (isDark ? "rgba(16, 185, 129, 0.8)" : "rgba(5, 150, 105, 0.85)")
        : (isDark ? "rgba(244, 63, 94, 0.8)" : "rgba(220, 38, 38, 0.85)");
      const posPnlBgColor = isProfit
        ? (isDark ? "rgba(6, 78, 59, 0.85)" : "rgba(240, 253, 244, 0.95)")
        : (isDark ? "rgba(136, 19, 55, 0.85)" : "rgba(255, 241, 242, 0.95)");
      const profitFormatted =
        pos.profit >= 0
          ? `+$${pos.profit.toFixed(2)}`
          : `-$${Math.abs(pos.profit).toFixed(2)}`;

      // 1.1 Horizontal Entry Level when user explicitly selects entryStyle === "full"; SL/TP are right-anchored rays when candles exist
      if (config.entryStyle === "full") {
        const volLabel = formatTradeVolume(pos.volume, pos.symbol, isPropr, "L");
        levels.push({
          price: pos.openPrice,
          title:
            config.density === "detailed"
              ? `${pos.type} #${pos.ticket} (${volLabel}) ${profitFormatted}`
              : `${pos.type} ${volLabel} (${profitFormatted})`,
          color: entryColor,
          textColor: posPnlColor,
          dashed: false,
        });
      }

      if (config.showSlTp && (!hasCandles || !lastCandle)) {
        if (pos.sl && pos.sl > 0) {
          const slPts = Math.abs(pos.openPrice - pos.sl).toFixed(decimals > 2 ? 1 : 2);
          const slTitle =
            config.density === "compact"
              ? "SL"
              : config.density === "detailed"
              ? `SL #${pos.ticket} @${pos.sl.toFixed(decimals)} (-${slPts} pts)`
              : `SL (-${slPts} pts)`;

          levels.push({
            price: pos.sl,
            title: slTitle,
            color: slColor,
            dashed: true,
          });
        }

        if (pos.tp && pos.tp > 0) {
          const tpPts = Math.abs(pos.tp - pos.openPrice).toFixed(decimals > 2 ? 1 : 2);
          const tpTitle =
            config.density === "compact"
              ? "TP"
              : config.density === "detailed"
              ? `TP #${pos.ticket} @${pos.tp.toFixed(decimals)} (+${tpPts} pts)`
              : `TP (+${tpPts} pts)`;

          levels.push({
            price: pos.tp,
            title: tpTitle,
            color: tpColor,
            dashed: true,
          });
        }
      }

      // 1.2 Entry Marker & Right-Anchored Running Rays (Entry, SL, TP all aligned on the right)
      if (hasCandles && lastCandle) {
        const entryMatch = findMatchingCandle(pos.openTime, candles, pos.openPrice, brokerOffsetHours, symbol);
        const anchorT1 = entryMatch
          ? entryMatch.isBeforeChart
            ? candles[0].time
            : entryMatch.candle.time
          : candles[0].time;
        const t2 = lastCandle.time;

        // Marker on candle
        const posVolLabel = formatTradeVolume(pos.volume, pos.symbol, isPropr, "L");
        if (entryMatch && !entryMatch.isBeforeChart) {
          markers.push({
            time: entryMatch.candle.time,
            position: isBuy ? "belowBar" : "aboveBar",
            color: entryColor,
            shape: isBuy ? "arrowUp" : "arrowDown",
            text: config.density === "detailed" ? `${pos.type} ${posVolLabel}` : undefined,
            price: pos.openPrice,
            kind: "position",
            priority: 90,
          });
        }

        // Entry Ray extending right to the price scale
        if (entryMatch && config.entryStyle !== "none") {
          const extend = entryMatch.isBeforeChart ? "both" : "right";

          const rayLabel =
            config.density === "detailed"
              ? `${pos.type} #${pos.ticket} (${posVolLabel}) @ ${pos.openPrice.toFixed(decimals)} (${profitFormatted})`
              : `${pos.type} ${posVolLabel} • ${profitFormatted}`;

          segments.push({
            id: `pos-ray-${pos.ticket}`,
            t1: anchorT1,
            y1: pos.openPrice,
            t2,
            y2: pos.openPrice,
            color: isBuy ? posRayBuyColor : posRaySellColor,
            lineWidth: config.density === "sleek" ? 1.2 : 1.5,
            lineStyle: "dashed",
            endpoint: "circle",
            extend,
            label: config.density === "compact" ? undefined : rayLabel,
            labelPosition: "right",
            labelBgColor: posPnlBgColor,
            labelBorderColor: posPnlBorderColor,
            glassBorderColor: posPnlBorderColor,
            labelColor: posPnlColor,
            labelLane: "position",
            kind: "ray",
          });
        }

        // Right-anchored SL & TP rays (labels pinned cleanly on the right edge)
        if (config.showSlTp) {
          if (pos.sl && pos.sl > 0) {
            const slPts = Math.abs(pos.openPrice - pos.sl).toFixed(decimals > 2 ? 1 : 2);
            const slTitle =
              config.density === "compact"
                ? "SL"
                : config.density === "detailed"
                ? `SL #${pos.ticket} @${pos.sl.toFixed(decimals)} (-${slPts} pts)`
                : `SL (-${slPts} pts)`;

            segments.push({
              id: `pos-sl-${pos.ticket}`,
              t1: anchorT1,
              y1: pos.sl,
              t2,
              y2: pos.sl,
              color: slColor,
              lineWidth: 1,
              lineStyle: "dashed",
              opacity: 0.85,
              extend: "right",
              label: slTitle,
              labelPosition: "right",
              labelColor: isDark ? "#fda4af" : "#b91c1c",
              labelBgColor: isDark ? "rgba(136, 19, 55, 0.85)" : "rgba(255, 241, 242, 0.95)",
              glassBorderColor: isDark ? "rgba(244, 63, 94, 0.45)" : "rgba(220, 38, 38, 0.4)",
              labelLane: "position",
              kind: "ray",
            });
          }

          if (pos.tp && pos.tp > 0) {
            const tpPts = Math.abs(pos.tp - pos.openPrice).toFixed(decimals > 2 ? 1 : 2);
            const tpTitle =
              config.density === "compact"
                ? "TP"
                : config.density === "detailed"
                ? `TP #${pos.ticket} @${pos.tp.toFixed(decimals)} (+${tpPts} pts)`
                : `TP (+${tpPts} pts)`;

            segments.push({
              id: `pos-tp-${pos.ticket}`,
              t1: anchorT1,
              y1: pos.tp,
              t2,
              y2: pos.tp,
              color: tpColor,
              lineWidth: 1,
              lineStyle: "dashed",
              opacity: 0.85,
              extend: "right",
              label: tpTitle,
              labelPosition: "right",
              labelColor: isDark ? "#6ee7b7" : "#047857",
              labelBgColor: isDark ? "rgba(6, 78, 59, 0.85)" : "rgba(240, 253, 244, 0.95)",
              glassBorderColor: isDark ? "rgba(16, 185, 129, 0.45)" : "rgba(5, 150, 105, 0.4)",
              labelLane: "position",
              kind: "ray",
            });
          }
        }
      }
    }
  }

  // 1.5 Pending / Limit Orders overlay
  if (config.showPendingOrders) {
    const ptsPrecision = decimals > 2 ? 1 : 2;
    for (const ord of currentPendingOrders) {
      if (!Number.isFinite(ord.price) || ord.price <= 0) continue;
      const isBuy = ord.side === "BUY";
      const kindTag = formatPendingOrderTag(ord);
      const entryColor = isBuy ? buyEntryColor : sellEntryColor;
      const limitLineColor = isBuy
        ? (isDark ? "rgba(16, 185, 129, 0.72)" : "rgba(5, 150, 105, 0.82)")
        : (isDark ? "rgba(244, 63, 94, 0.72)" : "rgba(220, 38, 38, 0.82)");
      const limitLabelColor = isBuy
        ? (isDark ? "#34d399" : "#047857")
        : (isDark ? "#fb7185" : "#b91c1c");
      const limitBorderColor = isBuy
        ? (isDark ? "rgba(16, 185, 129, 0.55)" : "rgba(5, 150, 105, 0.45)")
        : (isDark ? "rgba(244, 63, 94, 0.55)" : "rgba(220, 38, 38, 0.45)");
      const limitBgColor = isDark
        ? "rgba(10, 12, 16, 0.82)"
        : isBuy
          ? "rgba(240, 253, 244, 0.94)"
          : "rgba(255, 241, 242, 0.94)";

      const totalVolLabel = formatTradeVolume(ord.volume, ord.symbol, isPropr, "L");
      const filledQtyStr =
        ord.filledVolume && ord.filledVolume > 0 && ord.filledVolume < ord.volume
          ? isPropr
            ? formatProprQuantity(ord.filledVolume)
            : ord.filledVolume.toFixed(2)
          : null;
      const qtyLabel = filledQtyStr ? `${filledQtyStr}/${totalVolLabel}` : totalVolLabel;
      const tifSuffix = ord.timeInForce === "GTX" ? " [GTX]" : "";
      const reduceSuffix = ord.reduceOnly ? " [Reduce]" : "";

      if (config.entryStyle === "full" || !hasCandles || !lastCandle) {
        levels.push({
          price: ord.price,
          title:
            config.density === "compact"
              ? kindTag
              : `${kindTag}${reduceSuffix} ${qtyLabel} @${ord.price.toFixed(decimals)}`,
          color: entryColor,
          textColor: limitLabelColor,
          dashed: true,
        });
      }

      if (config.showSlTp && (!hasCandles || !lastCandle)) {
        if (ord.sl && ord.sl > 0) {
          const slPts = Math.abs(ord.price - ord.sl).toFixed(ptsPrecision);
          levels.push({
            price: ord.sl,
            title:
              config.density === "compact"
                ? "SL (L)"
                : config.density === "detailed"
                  ? `LIMIT SL @${ord.sl.toFixed(decimals)} (-${slPts} pts)`
                  : `LIMIT SL (-${slPts} pts)`,
            color: slColor,
            dashed: true,
          });
        }
        if (ord.tp && ord.tp > 0) {
          const tpPts = Math.abs(ord.tp - ord.price).toFixed(ptsPrecision);
          levels.push({
            price: ord.tp,
            title:
              config.density === "compact"
                ? "TP (L)"
                : config.density === "detailed"
                  ? `LIMIT TP @${ord.tp.toFixed(decimals)} (+${tpPts} pts)`
                  : `LIMIT TP (+${tpPts} pts)`,
            color: tpColor,
            dashed: true,
          });
        }
      }

      if (hasCandles && lastCandle) {
        const createdMatch = ord.createdAt
          ? findMatchingCandle(ord.createdAt, candles, undefined, brokerOffsetHours, symbol)
          : null;
        const fallbackAnchorIdx = Math.max(0, candles.length - 12);
        const anchorT1 = createdMatch
          ? createdMatch.isBeforeChart
            ? candles[0].time
            : createdMatch.candle.time
          : candles[fallbackAnchorIdx].time;
        const t2 = lastCandle.time;
        const extend = createdMatch?.isBeforeChart ? "both" : "right";

        const deltaFromMarket = lastCandle.close > 0 ? ord.price - lastCandle.close : null;
        const deltaStr =
          deltaFromMarket !== null
            ? `${deltaFromMarket >= 0 ? "+" : "-"}${Math.abs(deltaFromMarket).toFixed(ptsPrecision)} pts`
            : null;

        const rayLabel =
          config.density === "compact"
            ? kindTag
            : config.density === "detailed"
              ? `${kindTag}${tifSuffix}${reduceSuffix} ${qtyLabel} • @${ord.price.toFixed(decimals)}${deltaStr ? ` (${deltaStr})` : ""}`
              : `${kindTag}${reduceSuffix} ${qtyLabel} • @${ord.price.toFixed(decimals)}`;

        const hoverParts = [
          `${kindTag} ${qtyLabel} @ ${ord.price.toFixed(decimals)}`,
          ...(ord.timeInForce ? [ord.timeInForce] : []),
          ...(ord.reduceOnly ? ["Reduce-Only"] : []),
          ...(deltaStr ? [deltaStr] : []),
          ...(ord.sl && ord.sl > 0 ? [`SL ${ord.sl.toFixed(decimals)}`] : []),
          ...(ord.tp && ord.tp > 0 ? [`TP ${ord.tp.toFixed(decimals)}`] : []),
        ];

        segments.push({
          id: `limit-ray-${ord.id}`,
          t1: anchorT1,
          y1: ord.price,
          t2,
          y2: ord.price,
          color: limitLineColor,
          lineWidth: config.density === "sleek" ? 1.2 : 1.4,
          lineStyle: "dotted",
          endpointStart: "hollow_circle",
          endpoint: "none",
          extend,
          label: rayLabel,
          hoverLabel: hoverParts.join(" · "),
          labelPosition: "right",
          labelBgColor: limitBgColor,
          labelBorderColor: limitBorderColor,
          glassBorderColor: limitBorderColor,
          labelColor: limitLabelColor,
          labelLane: "position",
          kind: "ray",
        });

        if (config.showSlTp) {
          if (ord.sl && ord.sl > 0) {
            const slPts = Math.abs(ord.price - ord.sl).toFixed(ptsPrecision);
            const slTitle =
              config.density === "compact"
                ? "SL (L)"
                : config.density === "detailed"
                  ? `LIMIT SL @${ord.sl.toFixed(decimals)} (-${slPts} pts)`
                  : `LIMIT SL • -${slPts} pts`;

            segments.push({
              id: `limit-sl-${ord.id}`,
              t1: anchorT1,
              y1: ord.sl,
              t2,
              y2: ord.sl,
              color: slColor,
              lineWidth: 1,
              lineStyle: "dotted",
              opacity: 0.72,
              extend: "right",
              label: slTitle,
              labelPosition: "right",
              labelColor: isDark ? "#fda4af" : "#b91c1c",
              labelBgColor: isDark ? "rgba(136, 19, 55, 0.85)" : "rgba(255, 241, 242, 0.95)",
              glassBorderColor: isDark ? "rgba(244, 63, 94, 0.45)" : "rgba(220, 38, 38, 0.4)",
              labelLane: "position",
              kind: "ray",
            });
          }

          if (ord.tp && ord.tp > 0) {
            const tpPts = Math.abs(ord.tp - ord.price).toFixed(ptsPrecision);
            const tpTitle =
              config.density === "compact"
                ? "TP (L)"
                : config.density === "detailed"
                  ? `LIMIT TP @${ord.tp.toFixed(decimals)} (+${tpPts} pts)`
                  : `LIMIT TP • +${tpPts} pts`;

            segments.push({
              id: `limit-tp-${ord.id}`,
              t1: anchorT1,
              y1: ord.tp,
              t2,
              y2: ord.tp,
              color: tpColor,
              lineWidth: 1,
              lineStyle: "dotted",
              opacity: 0.72,
              extend: "right",
              label: tpTitle,
              labelPosition: "right",
              labelColor: isDark ? "#6ee7b7" : "#047857",
              labelBgColor: isDark ? "rgba(6, 78, 59, 0.85)" : "rgba(240, 253, 244, 0.95)",
              glassBorderColor: isDark ? "rgba(16, 185, 129, 0.45)" : "rgba(5, 150, 105, 0.4)",
              labelLane: "position",
              kind: "ray",
            });
          }
        }
      }
    }
  }

  // 2. Closed history trades overlay
  if (config.showHistory && hasCandles) {
    // Sort trades newest first by closeTime using consistent broker offset
    const sortedHistory = [...currentHistory].sort((a, b) => {
      const tsA = parseMt5TimeToUtcMs(a.closeTime, candles, a.closePrice, brokerOffsetHours) || 0;
      const tsB = parseMt5TimeToUtcMs(b.closeTime, candles, b.closePrice, brokerOffsetHours) || 0;
      return tsB - tsA;
    });

    const limit =
      typeof config.historyLimit === "number" && config.historyLimit > 0
        ? config.historyLimit
        : undefined;
    const visibleHistory = limit ? sortedHistory.slice(0, limit) : sortedHistory;
    for (const h of visibleHistory) {
      const netPnl = Number(
        (h.profit + (h.swap || 0) + (h.commission || 0)).toFixed(2)
      );
      const isWin = netPnl >= 0;
      const pnlColor = netPnl > 0 ? histWinColor : netPnl < 0 ? histLossColor : histEvenColor;
      const pnlText =
        netPnl >= 0
          ? `+$${netPnl.toFixed(2)}`
          : `-$${Math.abs(netPnl).toFixed(2)}`;
      const isBuy = h.type === "BUY";

      // Match exit candle using consistent broker offset
      const exitMatch = findMatchingCandle(h.closeTime, candles, h.closePrice, brokerOffsetHours, symbol);
      if (!exitMatch || exitMatch.isBeforeChart || exitMatch.isAfterChart) {
        // Closed outside visible chart range (either before chart start or after chart end)
        // Omit to maintain clean performance and prevent clamping exit to live candle
        continue;
      }

      const exitCandleTime = exitMatch.candle.time;

      // Match entry candle using consistent broker offset
      const entryMatch = h.openTime
        ? findMatchingCandle(h.openTime, candles, h.openPrice, brokerOffsetHours, symbol)
        : null;
      // Invariant: exit must not be earlier than entry on chart
      if (entryMatch && !entryMatch.isBeforeChart && exitCandleTime < entryMatch.candle.time) {
        continue;
      }
      const tagInfo = strategyTags?.[h.ticket];
      const tagSuffix = tagInfo?.shortTag ? ` [${tagInfo.shortTag}]` : "";

      // 2.1 Entry Marker (if within chart boundaries)
      if (entryMatch && !entryMatch.isBeforeChart) {
        markers.push({
          time: entryMatch.candle.time,
          position: isBuy ? "belowBar" : "aboveBar",
          color: isBuy ? histBuyMarkerColor : histSellMarkerColor,
          shape: isBuy ? "arrowUp" : "arrowDown",
          text:
            config.density === "detailed"
              ? `${h.type} ${formatTradeVolume(h.volume, h.symbol, isPropr, "L")}${tagSuffix}`
              : undefined,
          price: h.openPrice,
          kind: "history",
          priority: 30,
        });
      }

      // 2.2 Exit Marker
      markers.push({
        time: exitCandleTime,
        position: isWin ? "aboveBar" : "belowBar",
        color: pnlColor,
        shape: isWin ? "circle" : "square",
        text: config.density === "detailed" ? pnlText : undefined,
        price: h.closePrice,
        kind: "history",
        priority: 20,
      });
      // 2.3 Trade Segment (Entry -> Exit)
      if (config.showHistoryLines) {
        const isEntryBefore = !entryMatch || entryMatch.isBeforeChart;
        const t1 = isEntryBefore ? candles[0].time : entryMatch.candle.time;
        const extend = isEntryBefore ? "left" : "none";

        // Segment must never point backwards
        if (!isEntryBefore && exitCandleTime < t1) {
          continue;
        }

        let segmentLabel: string | undefined = undefined;
        if (config.showHistoryPnlLabel) {
          if (config.density === "detailed") {
            segmentLabel = `${h.type} #${h.ticket}${tagSuffix} ${pnlText}`;
          } else if (config.density === "sleek") {
            segmentLabel = pnlText;
          } else {
            segmentLabel = undefined;
          }
        }

        segments.push({
          id: `hist-seg-${h.ticket}`,
          t1,
          y1: h.openPrice,
          t2: exitCandleTime,
          y2: h.closePrice,
          color: isWin ? histWinLineColor : histLossLineColor,
          lineWidth: config.density === "detailed" ? 1.5 : 1,
          lineStyle: "dashed",
          endpoint: "none",
          endpointStart: "hollow_circle",
          fadeStart: true,
          extend,
          label: segmentLabel,
          labelPosition: "right",
          labelBgColor: isWin ? histWinLabelBg : histLossLabelBg,
          glassBorderColor: isWin
            ? (isDark ? "rgba(16, 185, 129, 0.48)" : "rgba(5, 150, 105, 0.35)")
            : (isDark ? "rgba(244, 63, 94, 0.48)" : "rgba(220, 38, 38, 0.35)"),
          labelColor: isWin ? histWinLabelColor : histLossLabelColor,
          labelVisibility: config.density === "detailed" ? "always" : "hover",
          kind: "custom",
        });
      }
    }
  }

  // Ensure all markers are sorted ascending by time for chart engine compatibility
  markers.sort((a, b) => a.time - b.time);

  return {
    levels,
    markers,
    segments,
    openPositionsCount: currentPositions.length,
    pendingOrdersCount: currentPendingOrders.length,
    historyTradesCount: currentHistory.length,
  };
}
