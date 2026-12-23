/**
 * MT5 FX Primary Streamer & Broker Symbol Resolver.
 * Connects directly to MT5 Local MCP Server (e.g. http://127.0.0.1:22346/mcp)
 * with ~50ms latency, 0 external HTTP calls, and 0 rate limits.
 */

import { DEFAULT_MT5_MCP_CONFIG } from "./mcp-client";
import { getActiveMt5Endpoint, isMt5Connected, loadRuntimeMcpConfig } from "./runtime-config";
import {
  TIMEFRAME_MS,
  TIMEFRAME_SECONDS,
  getBucketTimes,
  normalizeTimeframe,
  type M1Bar,
} from "@/lib/forex/candle-aggregator";
import type { OhlcBar } from "@/lib/forex/analyze";
import { sanitizeOhlcValues, toUnixMillis } from "@/lib/forex/candle";
import { resolveForexSymbol } from "@/lib/forex/instruments";
import { isSymbolMarketClosed } from "@/lib/forex/market-schedule";
import { mcpSessionCache, callMcpTool } from "./mcp-transport";

export type Mt5LiveCandleResult = {
  symbol: string;
  brokerSymbol: string;
  price: number;
  candle: M1Bar;
  source: "mt5";
};

export type Mt5ChartHistoryBar = {
  time: string | number;
  open: number;
  high: number;
  low: number;
  close: number;
  tick_volume?: number;
  volume?: number;
};

// Module-level caches
const brokerSymbolCache = new Map<string, string>();
let consecutiveFailures = 0;
let lastFailureTime = 0;
type BaseBarInfo = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

type ActiveCandleInfo = {
  bucketSec: number;
  open: number;
  high: number;
  low: number;
  liveHigh: number;
  liveLow: number;
  hasAuthoritativeBase: boolean;
  lastClose: number;
  lastResult: Mt5LiveCandleResult;
};

const activeCandleCache = new Map<string, ActiveCandleInfo>();
const baseBarCache = new Map<
  string,
  { bucketSec: number; baseBar: BaseBarInfo | null; fetchedAt: number }
>();

export function clearActiveCandleCache(symbol?: string): void {
  if (!symbol) {
    activeCandleCache.clear();
    baseBarCache.clear();
    cachedOffsetSec = 0;
    lastOffsetCheckTime = 0;
    return;
  }
  const prefix = symbol.trim().toUpperCase();
  for (const key of activeCandleCache.keys()) {
    if (key.startsWith(prefix)) {
      activeCandleCache.delete(key);
    }
  }
  for (const key of baseBarCache.keys()) {
    if (key.startsWith(prefix)) {
      baseBarCache.delete(key);
    }
  }
}

export function getMt5ConsecutiveFailures(): number {
  return consecutiveFailures;
}

export function resetMt5ConsecutiveFailures(): void {
  consecutiveFailures = 0;
}

/**
 * Resolves active endpoint and API key.
 */
export function resolveMt5EndpointConfig(overrideEndpoint?: string, overrideApiKey?: string) {
  const activeEndpoint = overrideEndpoint || getActiveMt5Endpoint() || DEFAULT_MT5_MCP_CONFIG.endpoint;
  const runtimeConfig = loadRuntimeMcpConfig();
  const apiKey = overrideApiKey ?? (runtimeConfig.apiKey || DEFAULT_MT5_MCP_CONFIG.apiKey || "");
  return {
    endpoint: activeEndpoint.trim(),
    apiKey: apiKey.trim(),
  };
}

function asRecord(val: unknown): Record<string, unknown> | null {
  return val !== null && typeof val === "object" && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

function extractSymbolName(item: unknown): string {
  if (typeof item === "string") return item;
  const rec = asRecord(item);
  if (!rec) return "";
  if (typeof rec.symbol === "string" && rec.symbol) return rec.symbol;
  if (typeof rec.name === "string" && rec.name) return rec.name;
  return "";
}

function extractHistoryBars(raw: unknown): Mt5ChartHistoryBar[] {
  if (Array.isArray(raw)) return raw as Mt5ChartHistoryBar[];
  const rec = asRecord(raw);
  if (!rec) return [];
  if (Array.isArray(rec.bars)) return rec.bars as Mt5ChartHistoryBar[];
  if (Array.isArray(rec.history)) return rec.history as Mt5ChartHistoryBar[];
  return [];
}

/**
 * Low-level JSON-RPC MCP tool caller with session reuse and auto-rehandshake.
 */
export async function callMt5Tool<T = unknown>(
  toolName: string,
  args: Record<string, unknown> = {},
  options?: { endpoint?: string; apiKey?: string; timeoutMs?: number }
): Promise<T> {
  const { endpoint, apiKey } = resolveMt5EndpointConfig(options?.endpoint, options?.apiKey);
  const timeoutMs = options?.timeoutMs ?? 3000;

  try {
    const result = await callMcpTool<T>(toolName, args, {
      endpoint,
      apiKey,
      timeoutMs,
      clientName: "charterm-mt5-stream",
    });
    consecutiveFailures = 0;
    return result;
  } catch (err: unknown) {
    consecutiveFailures++;
    lastFailureTime = Date.now();
    throw err;
  }
}

/**
 * Fetches all active symbols currently enabled in MT5 Market Watch.
 */
export async function getMt5MarketWatchSymbols(options?: {
  endpoint?: string;
  apiKey?: string;
  timeoutMs?: number;
}): Promise<string[]> {
  try {
    const raw = await callMt5Tool<unknown>("get_marketwatch_symbols", {}, options);
    if (Array.isArray(raw)) {
      return raw.map(extractSymbolName).filter(Boolean);
    }
    const rec = asRecord(raw);
    if (rec) {
      const list = rec.symbols || rec.items || rec.marketwatch || [];
      if (Array.isArray(list)) {
        return list.map(extractSymbolName).filter(Boolean);
      }
    }
    return [];
  } catch {
    return [];
  }
}

/**
 * Adds a symbol to MT5 Market Watch.
 */
export async function addMt5MarketWatchSymbol(
  symbol: string,
  options?: { endpoint?: string; apiKey?: string; timeoutMs?: number }
): Promise<boolean> {
  try {
    const res = await callMt5Tool<unknown>("add_marketwatch_symbol", { symbol }, options);
    return asRecord(res)?.success !== false;
  } catch {
    return false;
  }
}

/**
 * Resolves a base currency symbol (e.g. "EURUSD", "XAUUSD") to the broker's specific symbol (e.g. "EURUSD.x", "XAUUSD.x").
 * Automatically discovers symbols via Market Watch or candidate suffix injection.
 */
export async function resolveMt5BrokerSymbol(
  baseSymbol: string,
  options?: { endpoint?: string; apiKey?: string; timeoutMs?: number }
): Promise<string> {
  const rawUpper = baseSymbol.trim().toUpperCase();
  if (!rawUpper) return baseSymbol;

  const canonical =
    resolveForexSymbol(rawUpper) ||
    rawUpper.split(".")[0]?.replace(/[^A-Z0-9]/g, "") ||
    rawUpper.replace(/[^A-Z0-9]/g, "");
  if (!canonical) return baseSymbol;

  // Check cache first (by exact input or canonical symbol)
  const cachedExact = brokerSymbolCache.get(rawUpper);
  if (cachedExact) return cachedExact;
  const cachedCanon = brokerSymbolCache.get(canonical);
  if (cachedCanon && rawUpper === canonical) return cachedCanon;

  const mwSymbols = await getMt5MarketWatchSymbols(options);

  // 1. Exact match for caller-supplied broker symbol (e.g. "XAUUSD.x" -> "XAUUSD.x")
  const exactRaw = mwSymbols.find((s) => s.toUpperCase() === rawUpper);
  if (exactRaw) {
    brokerSymbolCache.set(rawUpper, exactRaw);
    brokerSymbolCache.set(canonical, exactRaw);
    return exactRaw;
  }

  // 2. Exact match for canonical symbol (e.g. "XAUUSD")
  const exactCanon = mwSymbols.find((s) => s.toUpperCase() === canonical);
  if (exactCanon) {
    brokerSymbolCache.set(rawUpper, exactCanon);
    brokerSymbolCache.set(canonical, exactCanon);
    return exactCanon;
  }

  // 3. Suffix match (e.g. EURUSD.x, EURUSDm, EURUSD.pro, EURUSD_i, EURUSD#)
  const suffixMatch = mwSymbols.find((s) => {
    const upper = s.toUpperCase();
    return upper.startsWith(canonical) && (upper.length === canonical.length || /^[._#M]/.test(upper.slice(canonical.length)));
  });
  if (suffixMatch) {
    brokerSymbolCache.set(rawUpper, suffixMatch);
    brokerSymbolCache.set(canonical, suffixMatch);
    return suffixMatch;
  }

  // 4. Try to add candidates to Market Watch
  const candidates = Array.from(
    new Set([
      rawUpper,
      canonical,
      `${canonical}.x`,
      `${canonical}m`,
      `${canonical}.pro`,
      `${canonical}#`,
      `${canonical}_i`,
    ])
  );

  for (const cand of candidates) {
    const ok = await addMt5MarketWatchSymbol(cand, options);
    if (ok) {
      brokerSymbolCache.set(rawUpper, cand);
      brokerSymbolCache.set(canonical, cand);
      return cand;
    }
  }

  // Default fallback to canonical symbol
  brokerSymbolCache.set(canonical, canonical);
  return canonical;
}

let cachedOffsetSec = 0;
let lastOffsetCheckTime = 0;

export function resetMt5TradeServerOffset(): void {
  cachedOffsetSec = 0;
  lastOffsetCheckTime = 0;
}

function parseNaiveOrIsoUtcMs(raw: string): number {
  const trimmed = raw.trim().replace(/^(\d{4})\.(\d{2})\.(\d{2})/, "$1-$2-$3");
  const hasExplicitTz = /Z$/i.test(trimmed) || /[+-]\d{2}:?\d{2}$/.test(trimmed);
  const normalized = trimmed.replace(" ", "T");
  return Date.parse(hasExplicitTz ? normalized : `${normalized}Z`);
}

/**
 * Determines the offset in seconds between MT5 broker trade server time and UTC.
 * Cached for 5 minutes to avoid redundant RPC roundtrips.
 * Guards against weekend/idle stale `trade_server_last_known_time` (> 14h skew or > 15m off whole hour).
 */
export async function getMt5TradeServerOffsetSec(options?: {
  endpoint?: string;
  apiKey?: string;
  timeoutMs?: number;
}): Promise<number> {
  const now = Date.now();
  if (lastOffsetCheckTime > 0 && now - lastOffsetCheckTime < 300_000) {
    return cachedOffsetSec;
  }

  try {
    const t = asRecord(await callMt5Tool<unknown>("get_time_information", {}, options));
    const rawServerTime = t?.server_time || t?.trade_server_time || t?.trade_server_last_known_time;
    if (rawServerTime && t?.utc_time) {
      const serverMs = parseNaiveOrIsoUtcMs(String(rawServerTime));
      const utcMs = parseNaiveOrIsoUtcMs(String(t.utc_time));
      if (Number.isFinite(serverMs) && Number.isFinite(utcMs)) {
        const diffHours = (serverMs - utcMs) / 3600000;
        const roundedHours = Math.round(diffHours);
        // Valid broker server timezones lie within [-12, +14] and track UTC within 15 minutes
        if (Math.abs(roundedHours) <= 14 && Math.abs(diffHours - roundedHours) <= 0.25) {
          cachedOffsetSec = roundedHours * 3600;
          lastOffsetCheckTime = now;
          return cachedOffsetSec;
        }
      }
    }
  } catch {}

  return cachedOffsetSec;
}

/**
 * Parses bar timestamp from MT5 and normalizes to UTC seconds.
 */
export function parseMt5BarTime(timeVal: string | number, serverOffsetSec = 0): number {
  if (typeof timeVal === "number") {
    const sec = timeVal > 1e11 ? Math.floor(timeVal / 1000) : Math.floor(timeVal);
    return sec - serverOffsetSec;
  }
  if (typeof timeVal === "string") {
    const trimmed = timeVal.trim();
    const hasExplicitTz = /Z$/i.test(trimmed) || /[+-]\d{2}:?\d{2}$/.test(trimmed);
    const parsedMs = parseNaiveOrIsoUtcMs(trimmed);
    if (Number.isFinite(parsedMs)) {
      const sec = Math.floor(parsedMs / 1000);
      return hasExplicitTz ? sec : sec - serverOffsetSec;
    }
  }
  return Math.floor(Date.now() / 1000);
}

/**
 * Complete ENUM_TIMEFRAMES mapping for MetaTrader 5 (all 21 standard timeframes).
 * Directly maps both canonical identifiers (m1, h1, mn), inverted forms (1m, 1h, 1w),
 * and native MT5 uppercase names (M1, H1, MN1) without needing client aggregation.
 */
export const MT5_PERIOD_MAP: Record<string, string> = {
  // Minute bars (11 standard MT5 timeframes)
  m1: "M1",
  "1m": "M1",
  m2: "M2",
  "2m": "M2",
  m3: "M3",
  "3m": "M3",
  m4: "M4",
  "4m": "M4",
  m5: "M5",
  "5m": "M5",
  m6: "M6",
  "6m": "M6",
  m10: "M10",
  "10m": "M10",
  m12: "M12",
  "12m": "M12",
  m15: "M15",
  "15m": "M15",
  m20: "M20",
  "20m": "M20",
  m30: "M30",
  "30m": "M30",

  // Hourly bars (7 standard MT5 timeframes)
  h1: "H1",
  "1h": "H1",
  h2: "H2",
  "2h": "H2",
  h3: "H3",
  "3h": "H3",
  h4: "H4",
  "4h": "H4",
  h6: "H6",
  "6h": "H6",
  h8: "H8",
  "8h": "H8",
  h12: "H12",
  "12h": "H12",

  // Daily, Weekly, Monthly bars (3 standard MT5 timeframes)
  d1: "D1",
  "1d": "D1",
  w1: "W1",
  "1w": "W1",
  mn: "MN1",
  mn1: "MN1",
  "1mn": "MN1",
  "1mo": "MN1",
  month: "MN1",
};

/** All 21 standard ENUM_TIMEFRAMES native to MT5 broker terminals */
export const MT5_NATIVE_PERIODS: Record<string, true> = {
  M1: true,
  M2: true,
  M3: true,
  M4: true,
  M5: true,
  M6: true,
  M10: true,
  M12: true,
  M15: true,
  M20: true,
  M30: true,
  H1: true,
  H2: true,
  H3: true,
  H4: true,
  H6: true,
  H8: true,
  H12: true,
  D1: true,
  W1: true,
  MN1: true,
};

/**
 * Normalizes any timeframe string into MT5 ENUM_TIMEFRAMES notation (e.g. "m5" -> "M5", "1h" -> "H1", "mn" -> "MN1").
 * Returns native MT5 period string if supported, falling back to "M1".
 */
export function toMt5Period(timeframe: string): string {
  if (!timeframe) return "M1";
  const upper = timeframe.trim().toUpperCase();
  if (upper in MT5_NATIVE_PERIODS) return upper;
  const lower = timeframe.trim().toLowerCase();
  return MT5_PERIOD_MAP[lower] ?? "M1";
}

/**
 * Fetches historical OHLCV bars directly from connected MT5 terminal.
 * Latency ~1ms, 0 external rate limits, 100% matched to broker charts.
 */
export async function fetchMt5Klines(
  symbol: string,
  timeframe: string,
  limit: number = 300,
  options?: { endpoint?: string; apiKey?: string; timeoutMs?: number; beforeTs?: number }
): Promise<OhlcBar[]> {
  const cleanSymbol = symbol.trim().toUpperCase();
  const brokerSymbol = await resolveMt5BrokerSymbol(cleanSymbol, options);
  const period = toMt5Period(timeframe);
  const stepMs = TIMEFRAME_MS[normalizeTimeframe(timeframe)] ?? 60_000;

  const offsetSec = await getMt5TradeServerOffsetSec(options);
  const now = Date.now();
  // MT5 get_chart_history expects datetime_from/datetime_to in broker server time (UTC + offsetSec)
  const brokerEndMs = options?.beforeTs && Number.isFinite(options.beforeTs)
    ? options.beforeTs + offsetSec * 1000
    : now + offsetSec * 1000 + 24 * 3600 * 1000;
  const lookbackMs = Math.max(
    60 * 24 * 3600 * 1000,
    Math.min(10 * 365 * 24 * 3600 * 1000, stepMs * limit * 2.5),
  );
  const fromIso = new Date(brokerEndMs - lookbackMs).toISOString();
  const toIso = new Date(brokerEndMs).toISOString();

  try {
    const raw = await callMt5Tool<unknown>(
      "get_chart_history",
      {
        symbol: brokerSymbol,
        period,
        datetime_from: fromIso,
        datetime_to: toIso,
        limit,
      },
      options
    );

    const bars = extractHistoryBars(raw);
    if (!bars.length) return [];

    const out: OhlcBar[] = [];
    for (const b of bars) {
      const utcSec = parseMt5BarTime(b.time, offsetSec);
      const timestamp = toUnixMillis(utcSec);
      if (!Number.isFinite(timestamp) || timestamp <= 0) continue;
      if (options?.beforeTs && timestamp >= options.beforeTs) continue;
      const clean = sanitizeOhlcValues(
        Number(b.open),
        Number(b.high),
        Number(b.low),
        Number(b.close),
      );
      if (!clean) continue;
      const vol = Number(b.tick_volume ?? b.volume ?? 0);
      out.push({
        timestamp,
        open: clean.open,
        high: clean.high,
        low: clean.low,
        close: clean.close,
        volume: Number.isFinite(vol) ? vol : 0,
      });
    }
    return out.sort((a, b) => a.timestamp - b.timestamp);
  } catch {
    return [];
  }
}

/**
 * Fetches the latest live candle from MT5.
 * Uses get_marketwatch_symbols for sub-millisecond real-time tick prices (bid/ask/mid),
 * and get_chart_history for base bar OHLC levels.
 */
export async function fetchMt5LiveCandle(
  symbol: string,
  period = "M1",
  options?: { endpoint?: string; apiKey?: string; timeoutMs?: number; at?: Date | number }
): Promise<Mt5LiveCandleResult | null> {
  const cleanSymbol = symbol.trim().toUpperCase();
  const canonTf = normalizeTimeframe(period);
  const mt5Period = toMt5Period(period);
  const now = options?.at !== undefined
    ? (typeof options.at === "number" ? options.at : options.at.getTime())
    : Date.now();
  const marketStatus = isSymbolMarketClosed(cleanSymbol, now);
  if (marketStatus.isClosed && marketStatus.status !== "holiday_closed") {
    return null;
  }
  const isHolidayProbe = marketStatus.status === "holiday_closed";
  const cleanBase = cleanSymbol.replace(/[^A-Z0-9]/g, "");
  const cachedBroker = brokerSymbolCache.get(cleanBase);
  const brokerSymbol = cachedBroker ?? (await resolveMt5BrokerSymbol(cleanSymbol, options));
  const tfSec = TIMEFRAME_SECONDS[canonTf] ?? 60;
  const { bucketSec } = getBucketTimes(now, canonTf, cleanSymbol);
  try {
    // 1. Fetch real-time live tick from Market Watch (< 1ms latency)
    let livePrice: number | null = null;
    try {
      const mwRaw = await callMt5Tool<unknown>(
        "get_marketwatch_symbols",
        { symbol: brokerSymbol },
        options ? { ...options, timeoutMs: options.timeoutMs ?? 1500 } : { timeoutMs: 1500 }
      );
      const mwRec = asRecord(mwRaw);
      const symbolsList: unknown[] = Array.isArray(mwRaw)
        ? mwRaw
        : Array.isArray(mwRec?.symbols)
          ? mwRec.symbols
          : [];
      const matchedItem = symbolsList.find((entry) => {
        const rec = asRecord(entry);
        if (!rec) return false;
        const sym = typeof rec.symbol === "string" ? rec.symbol : "";
        return (
          sym === brokerSymbol ||
          sym.toUpperCase() === brokerSymbol.toUpperCase() ||
          sym.toUpperCase() === cleanSymbol
        );
      });
      const firstRec = symbolsList.length === 1 ? asRecord(symbolsList[0]) : null;
      const symInfo =
        asRecord(matchedItem) ?? (firstRec && !firstRec.symbol ? firstRec : undefined);

      if (symInfo) {
        const bid = Number(symInfo.bid);
        const ask = Number(symInfo.ask);
        if (Number.isFinite(bid) && bid > 0) {
          // MT5 chart candlesticks are built on Bid; using mid (bid+ask)/2 injects artificial spread/2 wicks
          livePrice = bid;
        } else if (Number.isFinite(ask) && ask > 0) {
          livePrice = ask;
        }
      }
    } catch {}

    // 2. Fetch history bars for OHLC bounds — cached per bucket to eliminate redundant RPC roundtrips
    const cacheKey = `${cleanSymbol}:${mt5Period}`;
    const cachedBase = baseBarCache.get(cacheKey);
    let baseBar: BaseBarInfo | null = null;

    const hasCurrentBase = cachedBase?.baseBar != null && cachedBase.baseBar.time === bucketSec;
    const needChartHistory =
      !cachedBase ||
      cachedBase.bucketSec !== bucketSec ||
      cachedBase.baseBar === null ||
      (!hasCurrentBase && now - cachedBase.fetchedAt >= 2_000) ||
      now - cachedBase.fetchedAt >= tfSec * 1000;

    if (!needChartHistory && cachedBase) {
      baseBar = cachedBase.baseBar;
    } else {
      try {
        const offsetSec = await getMt5TradeServerOffsetSec(options);
        const brokerNowMs = now + offsetSec * 1000;
        const lookbackMs = Math.max(tfSec * 4 * 1000, 10 * 60_000);
        const fromIso = new Date(brokerNowMs - lookbackMs).toISOString();
        const toIso = new Date(brokerNowMs + tfSec * 2 * 1000).toISOString();
        const histRaw = await callMt5Tool<unknown>(
          "get_chart_history",
          {
            symbol: brokerSymbol,
            period: mt5Period,
            datetime_from: fromIso,
            datetime_to: toIso,
            limit: 12,
          },
          options
        );

        const bars = extractHistoryBars(histRaw);
        if (bars.length > 0) {
          const toBaseInfo = (b: Mt5ChartHistoryBar): BaseBarInfo => ({
            time: parseMt5BarTime(b.time, offsetSec),
            open: Number(b.open) || 0,
            high: Number(b.high) || 0,
            low: Number(b.low) || 0,
            close: Number(b.close) || 0,
            volume: Number(b.tick_volume ?? b.volume ?? 0),
          });
          const parsedBars = bars.map(toBaseInfo).sort((a, b) => a.time - b.time);
          baseBar = parsedBars.find((b) => b.time === bucketSec) ?? parsedBars[parsedBars.length - 1] ?? null;
        }
      } catch {}

      baseBarCache.set(cacheKey, {
        bucketSec,
        baseBar,
        fetchedAt: now,
      });
    }
    const closePrice = livePrice ?? baseBar?.close ?? 0;
    if (!Number.isFinite(closePrice) || closePrice <= 0) {
      return null;
    }

    // Only treat baseBar as authoritative OHLC when it belongs to the CURRENT bucket.
    // Before get_chart_history creates the new bucket bar, track live ticks cleanly from closePrice
    // without anchoring to a stale prior close or stretching wicks artificially.
    const isCurrentBucket = baseBar !== null && baseBar.time === bucketSec;
    const active = activeCandleCache.get(cacheKey);
    if (isHolidayProbe) {
      const hasAdjacentPriceMove =
        active !== undefined &&
        bucketSec - active.bucketSec <= tfSec &&
        livePrice !== null &&
        livePrice !== active.lastClose;
      if (!isCurrentBucket && !hasAdjacentPriceMove) {
        return null;
      }
    }

    const initialOpen =
      isCurrentBucket && baseBar && baseBar.open > 0 ? baseBar.open : closePrice;

    let initialHigh =
      isCurrentBucket && baseBar && baseBar.high > 0
        ? Math.max(baseBar.high, closePrice)
        : Math.max(initialOpen, closePrice);
    let initialLow =
      isCurrentBucket && baseBar && baseBar.low > 0
        ? Math.min(baseBar.low, closePrice)
        : Math.min(initialOpen, closePrice);

    if (livePrice != null) {
      initialHigh = Math.max(initialHigh, livePrice);
      initialLow = Math.min(initialLow, livePrice);
    }
    const volume = isCurrentBucket ? (baseBar?.volume ?? 1) : 1;

    if (!active || active.bucketSec !== bucketSec) {
      const result: Mt5LiveCandleResult = {
        symbol: cleanSymbol,
        brokerSymbol,
        price: closePrice,
        candle: {
          time: bucketSec,
          open: initialOpen,
          high: initialHigh,
          low: initialLow,
          close: closePrice,
          volume,
          source: "mt5",
        },
        source: "mt5",
      };
      activeCandleCache.set(cacheKey, {
        bucketSec,
        open: initialOpen,
        high: initialHigh,
        low: initialLow,
        liveHigh: closePrice,
        liveLow: closePrice,
        hasAuthoritativeBase: isCurrentBucket,
        lastClose: closePrice,
        lastResult: result,
      });
      return result;
    }

    const becameAuthoritative = isCurrentBucket && !active.hasAuthoritativeBase;

    // Fast-path: if price & bounds are identical between micro-poll cycles (50ms), return cached result reference
    if (
      !becameAuthoritative &&
      closePrice === active.lastClose &&
      initialHigh <= active.high &&
      initialLow >= active.low &&
      active.lastResult
    ) {
      return active.lastResult;
    }

    active.liveHigh = Math.max(active.liveHigh, closePrice);
    active.liveLow = Math.min(active.liveLow, closePrice);

    if (becameAuthoritative) {
      // Reconcile provisional open/high/low with MT5's authoritative base bar + live ticks seen in this bucket
      active.open = initialOpen;
      active.high = Math.max(initialHigh, active.liveHigh);
      active.low = Math.min(initialLow, active.liveLow);
      active.hasAuthoritativeBase = true;
    } else {
      active.high = Math.max(active.high, initialHigh);
      active.low = Math.min(active.low, initialLow);
    }

    active.lastClose = closePrice;
    active.lastResult = {
      symbol: cleanSymbol,
      brokerSymbol,
      price: closePrice,
      candle: {
        time: bucketSec,
        open: active.open,
        high: active.high,
        low: active.low,
        close: closePrice,
        volume,
        source: "mt5",
      },
      source: "mt5",
    };
    return active.lastResult;
  } catch (err) {
    return null;
  }
}

/**
 * Checks if MT5 is currently available and healthy.
 */
export async function isMt5StreamAvailable(options?: {
  endpoint?: string;
  apiKey?: string;
  timeoutMs?: number;
}): Promise<boolean> {
  // If consecutive failures threshold reached recently (< 10s), consider offline without blocking
  if (consecutiveFailures >= 3 && Date.now() - lastFailureTime < 10_000) {
    return false;
  }

  if (isMt5Connected()) {
    return true;
  }

  // Probe endpoint directly
  try {
    const symbols = await getMt5MarketWatchSymbols({ ...options, timeoutMs: options?.timeoutMs ?? 1500 });
    return symbols.length > 0;
  } catch {
    return false;
  }
}

export function clearMt5SymbolCache(): void {
  brokerSymbolCache.clear();
}
