/**
 * Forex/Commodity/Index Series Fetcher — Gate TradFi
 *
 * Single-source architecture: Gate TradFi CFDs (662 symbols).
 *
 * Public API — no auth required.
 * Rate limit: ~5 req/s. RAM cache with 30s-120s TTL.
 */

import type { OhlcBar } from "./analyze";
import { buildSeriesResultFromBars } from "./build-series-result";
import { cacheGet, cacheSet } from "./cache";
import type { ForexDataSource } from "./data-source";
import {
  FOREX_PAIRS,
  resolveForexSymbol,
  supportedPairsHelp,
  type ForexSymbol,
} from "./instruments";
import type { ForexSeriesResult, ForexTimeframe } from "./series-types";
import { fetchGateKlines, fetchGateTicker } from "./gate";
import { fetchMt5Klines, fetchMt5LiveCandle } from "@/lib/mt5/market-stream";
import { isMt5Connected } from "@/lib/mt5/background-worker";
import { loadRuntimeMcpConfig } from "@/lib/mt5/runtime-config";
import { isCryptoSymbol } from "./gate-ws";
import {
  saveCandlesBatch,
  queryHistoricalCandles,
} from "./candle-storage";

export type { ForexSeriesResult, ForexTimeframe } from "./series-types";
export { fetchGateKlines } from "./gate";

// ── Pairs available on Gate TradFi ────────────────────────

const GATE_PAIRS = new Set([
  // Metals
  "XAUUSD",
  "XAGUSD",
  // Crypto (routed via Gate Spot API, not TradFi)
  "BTCUSD",
  "ETHUSD",
  // Forex majors
  "EURUSD",
  "GBPUSD",
  "USDJPY",
  "USDCHF",
  "AUDUSD",
  "NZDUSD",
  "USDCAD",
  // Forex crosses
  "EURGBP",
  "EURJPY",
  "GBPJPY",
  "EURCHF",
  "GBPCHF",
  "AUDJPY",
  "CADJPY",
  "CADCHF",
  "GBPAUD",
  "GBPNZD",
  // Commodities
  "XTIUSD",
  "XBRUSD",
  // Indices
  "NAS100",
  "US30",
  "US500",
  "GER40",
  "UK100",
  "JPN225",
  "USIDX",
]);

// ── Cache ─────────────────────────────────────────────────

function gateTtl(tf: ForexTimeframe): number {
  switch (tf) {
    case "m1":
    case "m2":
      return 15_000;
    case "m3":
      return 20_000;
    case "m5":
    case "m10":
      return 30_000;
    case "m15":
      return 30_000;
    case "m30":
      return 30_000;
    case "h1":
      return 60_000;
    case "h2":
      return 60_000;
    case "h4":
      return 60_000;
    case "d1":
      return 120_000;
    default:
      return 60_000;
  }
}

function gateCacheKey(
  symbol: ForexSymbol,
  tf: ForexTimeframe,
  limit: number,
): string {
  return `gate:${symbol}:${tf}:limit${limit}:v3`;
}

// ── Public Types ──────────────────────────────────────────

export type FetchForexSeriesOptions = {
  symbol: string;
  timeframe?: ForexTimeframe;
  fromDate?: string;
  toDate?: string;
  lookbackDays?: number;
  priceType?: "bid" | "ask";
  bypassCache?: boolean;
  maxChartBars?: number;
  source?: ForexDataSource;
  beforeTs?: number;
};

// ── Main Fetch ────────────────────────────────────────────

export async function fetchForexSeries(
  opts: FetchForexSeriesOptions,
): Promise<ForexSeriesResult | { error: string }> {
  const symbol = resolveForexSymbol(opts.symbol);
  if (!symbol) {
    return {
      error: `Unsupported pair: "${opts.symbol}". Supported: ${supportedPairsHelp()}.`,
    };
  }

  const tf = opts.timeframe ?? "h1";
  const barsPerDay: Record<ForexTimeframe, number> = {
    m1: 1440,
    m2: 720,
    m3: 480,
    m5: 288,
    m10: 144,
    m15: 96,
    m30: 48,
    m45: 32,
    h1: 24,
    h2: 12,
    h3: 8,
    h4: 6,
    h8: 3,
    h12: 2,
    d1: 1,
    w1: 1 / 7,
    mn: 1 / 30,
  };

  const SECONDS_PER_BAR: Record<ForexTimeframe, number> = {
    m1: 60,
    m2: 120,
    m3: 180,
    m5: 300,
    m10: 600,
    m15: 900,
    m30: 1800,
    m45: 2700,
    h1: 3600,
    h2: 7200,
    h3: 10800,
    h4: 14400,
    h8: 28800,
    h12: 43200,
    d1: 86400,
    w1: 604800,
    mn: 2592000,
  };

  const calculatedBars = opts.lookbackDays
    ? Math.ceil(opts.lookbackDays * (barsPerDay[tf] ?? 24))
    : 500;
  const mcb = opts.maxChartBars ?? Math.min(3000, Math.max(120, calculatedBars));

  const isTest =
    process.env.NODE_ENV === "test" ||
    Boolean(process.env.VITEST) ||
    Boolean(process.env.NODE_TEST_CONTEXT);

  // 1. Try MT5 Primary for non-crypto symbols when MT5 is configured or connected
  const mcpConfig = isTest ? null : loadRuntimeMcpConfig();
  const isMcpConfigured = mcpConfig ? mcpConfig.enabled !== false && Boolean(mcpConfig.endpoint) : false;
  const shouldTryMt5 =
    !isCryptoSymbol(symbol) &&
    opts.source !== "gate" &&
    (opts.source === "mt5" || (!isTest && (isMt5Connected() || isMcpConfigured)));
  if (shouldTryMt5) {
    const mt5Key = `mt5:${symbol}:${tf}:${mcb}:${opts.beforeTs ?? "latest"}`;
    if (!opts.bypassCache) {
      const hit = cacheGet<ForexSeriesResult>(mt5Key);
      if (hit) return { ...hit, cached: true, source: "mt5" };
    }

    try {
      const bars = await fetchMt5Klines(symbol, tf, mcb);
      if (bars.length > 0) {
        // Overlay real-time Market Watch live tick onto the forming candle
        const liveCandle = await fetchMt5LiveCandle(symbol).catch(() => null);
        if (liveCandle && liveCandle.price > 0 && bars.length > 0) {
          const lastBar = bars[bars.length - 1]!;
          lastBar.close = liveCandle.price;
          lastBar.high = Math.max(lastBar.high, liveCandle.price);
          lastBar.low = Math.min(lastBar.low, liveCandle.price);
        }

        saveCandlesBatch(symbol, tf, bars);
        const meta = FOREX_PAIRS[symbol];
        const result = buildSeriesResultFromBars({
          symbol,
          instrument: meta.instrument,
          timeframe: tf,
          fromIso: new Date(bars[0]!.timestamp).toISOString(),
          toIso: new Date(bars[bars.length - 1]!.timestamp).toISOString(),
          bars,
          maxChartBars: mcb,
          source: "mt5",
        });

        if (!("error" in result)) {
          const mt5Ttl = opts.beforeTs ? 24 * 3600 * 1000 : 5_000;
          cacheSet(mt5Key, result, mt5Ttl);
          return result;
        }
      }
    } catch {}
  }

  if (!GATE_PAIRS.has(symbol)) {
    return {
      error: `${symbol} is not available on Gate TradFi. Supported Gate pairs: ${[...GATE_PAIRS].join(", ")}.`,
    };
  }

  // Memory Cache check
  const cKey = `gate:${symbol}:${tf}:mcb${mcb}:${opts.beforeTs ?? "latest"}:v4`;
  if (!opts.bypassCache) {
    const hit = cacheGet<ForexSeriesResult>(cKey);
    if (hit) return { ...hit, cached: true, source: "gate" };
  }

  try {
    let bars: OhlcBar[] = [];

    if (opts.beforeTs) {
      // Historical pagination (infinite scroll back)
      bars = queryHistoricalCandles({
        symbol,
        timeframe: tf,
        beforeTs: opts.beforeTs,
        limit: mcb,
      });

      // If local DB doesn't have enough history before beforeTs, backfill from Gate
      if (bars.length < mcb) {
        const endTimeSec = Math.floor(opts.beforeTs / 1000);
        const spanMultiplier =
          tf === "m1" || tf === "m3" || tf === "m5" || tf === "m15" ? 3.5 : 2.0;
        const spanSec = (SECONDS_PER_BAR[tf] ?? 3600) * mcb * spanMultiplier;
        const beginTimeSec = Math.max(0, endTimeSec - Math.ceil(spanSec));

        const fetched = await fetchGateKlines(symbol, tf, {
          beginTimeSec,
          endTimeSec,
        });

        if (fetched.length > 0) {
          saveCandlesBatch(symbol, tf, fetched);
          bars = queryHistoricalCandles({
            symbol,
            timeframe: tf,
            beforeTs: opts.beforeTs,
            limit: mcb,
          });
        }
      }
    } else {
      // Recent / live series query
      // 1. Fetch recent live bars to keep current price & head up-to-date
      let latestGateTs: number | undefined;
      try {
        const liveBars = await fetchGateKlines(symbol, tf, Math.min(mcb, 300));
        if (liveBars.length > 0) {
          saveCandlesBatch(symbol, tf, liveBars);
          latestGateTs = liveBars[liveBars.length - 1]!.timestamp;
        }
      } catch {
        // Fall back to stored candles if network error occurs
      }

      // 2. Query SQLite for full requested depth up to latest Gate candle
      bars = queryHistoricalCandles({
        symbol,
        timeframe: tf,
        limit: mcb,
        toTs: latestGateTs,
      });
      // 3. If SQLite still has fewer bars than requested mcb (e.g. unseeded deep history), fetch deep range
      if (bars.length < mcb) {
        const nowSec = Math.floor(Date.now() / 1000);
        const spanMultiplier =
          tf === "m1" || tf === "m3" || tf === "m5" || tf === "m15" ? 3.5 : 2.0;
        const spanSec = (SECONDS_PER_BAR[tf] ?? 3600) * mcb * spanMultiplier;
        const beginTimeSec = Math.max(0, nowSec - Math.ceil(spanSec));

        const deepBars = await fetchGateKlines(symbol, tf, {
          beginTimeSec,
          endTimeSec: nowSec,
        });

        if (deepBars.length > 0) {
          saveCandlesBatch(symbol, tf, deepBars);
          bars = queryHistoricalCandles({
            symbol,
            timeframe: tf,
            limit: mcb,
            toTs: latestGateTs,
          });
        }
      }
    }

    if (bars.length === 0) {
      return { error: `No data for ${symbol} (${tf}).` };
    }

    const meta = FOREX_PAIRS[symbol];
    const result = buildSeriesResultFromBars({
      symbol,
      instrument: meta.instrument,
      timeframe: tf,
      fromIso: new Date(bars[0]!.timestamp).toISOString(),
      toIso: new Date(bars[bars.length - 1]!.timestamp).toISOString(),
      bars,
      maxChartBars: mcb,
      source: "gate",
    });

    if ("error" in result) return result;
    const ttl = opts.beforeTs ? 24 * 3600 * 1000 : gateTtl(tf);
    cacheSet(cKey, result, ttl);
    return result;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { error: `Gate fetch error for ${symbol}: ${message}` };
  }
}

// ── Bar Label Formatting ──────────────────────────────────

const PAD_2DIGITS = Array.from({ length: 100 }, (_, i) => (i < 10 ? `0${i}` : `${i}`));

export function formatBarLabel(
  timestamp: number,
  timeframe: ForexTimeframe,
): string {
  const d = new Date(timestamp);
  if (timeframe === "d1") return d.toISOString().slice(5, 10);
  const m = PAD_2DIGITS[d.getUTCMonth() + 1] ?? "01";
  const day = PAD_2DIGITS[d.getUTCDate()] ?? "01";
  const h = PAD_2DIGITS[d.getUTCHours()] ?? "00";
  const min = PAD_2DIGITS[d.getUTCMinutes()] ?? "00";
  return `${m}-${day} ${h}:${min}`;
}

// ── Real-Time Spot Price ──────────────────────────────────

export async function fetchRealTimeSpotPrice(
  symbol: string,
): Promise<{ price: number; timestamp: number } | { error: string }> {
  if (GATE_PAIRS.has(symbol)) {
    return fetchGateTicker(symbol);
  }
  return { error: `${symbol} not available on Gate.` };
}
