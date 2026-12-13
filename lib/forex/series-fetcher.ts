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
  getDynamicInstrumentMeta,
  getInstrumentMeta,
  resolveForexSymbol,
  supportedPairsHelp,
  canonicalizeGateSymbol,
  isCryptoSymbol,
} from "./instruments";
import { ensureSourceCatalogLoaded } from "./source-catalog";
import type { ForexSeriesResult, ForexTimeframe } from "./series-types";
import { fetchGateKlines, fetchGateTicker } from "./gate";
import { fetchMt5Klines, fetchMt5LiveCandle } from "@/lib/mt5/market-stream";
import { isMt5Connected, loadRuntimeMcpConfig } from "@/lib/mt5/runtime-config";
import {
  fetchHyperliquidKlines,
  fetchProprLiveMark,
  isProprSupportedSymbol,
} from "@/lib/propr/market-data";
import { getBucketTimes, TIMEFRAME_CONFIG } from "./candle-aggregator";
import { isCandleIntervalMarketClosed } from "./market-schedule";

export type { ForexSeriesResult, ForexTimeframe } from "./series-types";
export { fetchGateKlines } from "./gate";

// ── Pairs available on Gate TradFi ────────────────────────

function gateTtl(tf: ForexTimeframe): number {
  return TIMEFRAME_CONFIG[tf]?.defaultTtlMs ?? 180_000;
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
  const isTest =
    process.env.NODE_ENV === "test" ||
    Boolean(process.env.VITEST) ||
    Boolean(process.env.NODE_TEST_CONTEXT);

  const rawUpper = opts.symbol.trim().toUpperCase();
  let symbol: string | null = null;
  if (rawUpper in FOREX_PAIRS) {
    symbol = rawUpper;
  } else if (getDynamicInstrumentMeta(rawUpper)) {
    symbol = rawUpper;
  } else if (isProprSupportedSymbol(rawUpper)) {
    symbol = rawUpper;
  } else {
    symbol = resolveForexSymbol(opts.symbol);
  }

  // On a cold non-test server, prime the active source catalog once before rejecting unfamiliar tickers
  if (!symbol && !isTest && rawUpper) {
    const targetSource: ForexDataSource = opts.source ?? "gate";
    await ensureSourceCatalogLoaded(targetSource);
    if (getDynamicInstrumentMeta(rawUpper) || (targetSource === "propr" && isProprSupportedSymbol(rawUpper))) {
      symbol = rawUpper;
    }
  }

  if (!symbol) {
    return {
      error: `Unsupported pair: "${opts.symbol}". Supported: ${supportedPairsHelp()}.`,
    };
  }

  const tf = opts.timeframe ?? "h1";
  const calculatedBars = opts.lookbackDays
    ? Math.ceil(opts.lookbackDays * (TIMEFRAME_CONFIG[tf]?.barsPerDay ?? 24))
    : 500;
  const mcb = opts.maxChartBars ?? Math.min(3000, Math.max(120, calculatedBars));

  // 0. Propr / Hyperliquid Live source when explicitly requested and symbol is supported
  if (opts.source === "propr" && isProprSupportedSymbol(symbol)) {
    const proprKey = `propr:${symbol}:${tf}:${mcb}:${opts.beforeTs ?? "latest"}`;
    if (!opts.bypassCache) {
      const hit = cacheGet<ForexSeriesResult>(proprKey);
      if (hit) return { ...hit, cached: true, source: "propr" };
    }

    try {
      const bars = await fetchHyperliquidKlines(symbol, tf, {
        count: mcb,
        beforeTs: opts.beforeTs,
      });

      if (bars.length > 0) {
        if (!opts.beforeTs) {
          const livePrice = await fetchProprLiveMark(symbol).catch(() => null);
          if (livePrice && livePrice > 0) {
            const lastBar = bars[bars.length - 1]!;
            const liveBucketMs = getBucketTimes(Date.now(), tf, symbol).bucketMs;
            const lastBucketMs = getBucketTimes(lastBar.timestamp, tf, symbol).bucketMs;
            if (liveBucketMs === lastBucketMs) {
              lastBar.close = livePrice;
              lastBar.high = Math.max(lastBar.high, livePrice);
              lastBar.low = Math.min(lastBar.low, livePrice);
            } else if (liveBucketMs > lastBucketMs) {
              bars.push({
                timestamp: liveBucketMs,
                open: lastBar.close,
                high: Math.max(lastBar.close, livePrice),
                low: Math.min(lastBar.close, livePrice),
                close: livePrice,
                volume: 0,
              });
            }
          }
        }

        const meta = getInstrumentMeta(symbol);
        const result = buildSeriesResultFromBars({
          symbol,
          instrument: meta.instrument,
          timeframe: tf,
          fromIso: new Date(bars[0]!.timestamp).toISOString(),
          toIso: new Date(bars[bars.length - 1]!.timestamp).toISOString(),
          bars,
          maxChartBars: mcb,
          source: "propr",
        });

        if (!("error" in result)) {
          const proprTtl = opts.beforeTs ? 6 * 3600 * 1000 : 8_000;
          cacheSet(proprKey, result, proprTtl);
          return result;
        }
      }
    } catch {
      // Fall through to Gate fallback if Hyperliquid/Propr upstream fails
    }
  }

  // 1. Try MT5 Primary for non-crypto symbols when MT5 is configured or connected
  const mcpConfig = isTest ? null : loadRuntimeMcpConfig();
  const isMcpConfigured = mcpConfig ? mcpConfig.enabled !== false && Boolean(mcpConfig.endpoint) : false;
  const shouldTryMt5 =
    !isCryptoSymbol(symbol) &&
    opts.source !== "gate" &&
    opts.source !== "propr" &&
    (opts.source === "mt5" || (!isTest && (isMt5Connected() || isMcpConfigured)));
  if (shouldTryMt5) {
    const mt5Key = `mt5:${symbol}:${tf}:${mcb}:${opts.beforeTs ?? "latest"}`;
    if (!opts.bypassCache) {
      const hit = cacheGet<ForexSeriesResult>(mt5Key);
      if (hit) return { ...hit, cached: true, source: "mt5" };
    }

    try {
      const bars = await fetchMt5Klines(symbol, tf, mcb, {
        beforeTs: opts.beforeTs,
      });
      if (bars.length > 0) {
        // Overlay real-time Market Watch live tick onto the forming candle (only on latest series, not pagination)
        if (!opts.beforeTs) {
          const liveCandle = await fetchMt5LiveCandle(symbol, tf).catch(() => null);
          if (liveCandle && liveCandle.price > 0 && bars.length > 0) {
            const lastBar = bars[bars.length - 1]!;
            const liveMs = liveCandle.candle.time * 1000;
            const liveBucketMs = getBucketTimes(liveMs, tf, symbol).bucketMs;
            const lastBucketMs = getBucketTimes(lastBar.timestamp, tf, symbol).bucketMs;
            const stepMs = TIMEFRAME_CONFIG[tf]?.ms ?? 3_600_000;
            if (liveBucketMs === lastBucketMs) {
              lastBar.close = liveCandle.price;
              lastBar.high = Math.max(lastBar.high, liveCandle.price);
              lastBar.low = Math.min(lastBar.low, liveCandle.price);
            } else if (liveBucketMs > lastBucketMs) {
              // Avoid creating an unbridged open-market gap if MT5 history lags >1 open bar behind live quote
              let hasOpenGap = false;
              for (let t = lastBucketMs + stepMs; t < liveBucketMs - stepMs * 0.25; t += stepMs) {
                if (!isCandleIntervalMarketClosed(symbol, t, stepMs)) {
                  hasOpenGap = true;
                  break;
                }
              }
              if (!hasOpenGap) {
                bars.push({
                  timestamp: liveBucketMs,
                  open: liveCandle.candle.open,
                  high: Math.max(liveCandle.candle.high, liveCandle.price),
                  low: Math.min(liveCandle.candle.low, liveCandle.price),
                  close: liveCandle.price,
                  volume: liveCandle.candle.volume,
                });
              }
            }
          }
        }

        const meta = getInstrumentMeta(symbol);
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

  if (!canonicalizeGateSymbol(symbol)) {
    return {
      error: `${symbol} is not available on Gate TradFi. Supported Gate pairs: ${supportedPairsHelp()}.`,
    };
  }

  // Memory Cache check
  const cKey = `gate:${symbol}:${tf}:mcb${mcb}:${opts.beforeTs ?? "latest"}:v4`;
  if (!opts.bypassCache) {
    const hit = cacheGet<ForexSeriesResult>(cKey);
    if (hit) return { ...hit, cached: true, source: "gate" };
  }

  try {
    const spanMultiplier =
      tf === "m1" || tf === "m3" || tf === "m5" || tf === "m15" ? 2.0 : 1.75;
    const spanSec = (TIMEFRAME_CONFIG[tf]?.seconds ?? 3600) * mcb * spanMultiplier;

    let bars: OhlcBar[] = [];
    if (opts.beforeTs) {
      const endTimeSec = Math.floor(opts.beforeTs / 1000);
      const beginTimeSec = Math.max(0, endTimeSec - Math.ceil(spanSec));
      bars = await fetchGateKlines(symbol, tf, {
        beginTimeSec,
        endTimeSec,
        targetBars: mcb,
        maxChunks: 4,
      });
    } else if (mcb <= 300) {
      bars = await fetchGateKlines(symbol, tf, mcb);
    } else {
      const nowSec = Math.floor(Date.now() / 1000);
      const beginTimeSec = Math.max(0, nowSec - Math.ceil(spanSec));
      bars = await fetchGateKlines(symbol, tf, {
        beginTimeSec,
        endTimeSec: nowSec,
        targetBars: mcb,
        maxChunks: 4,
      });
    }

    if (bars.length === 0) {
      return { error: `No data for ${symbol} (${tf}).` };
    }

    const meta = getInstrumentMeta(symbol);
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
  if (canonicalizeGateSymbol(symbol)) {
    return fetchGateTicker(symbol);
  }
  return { error: `${symbol} not available on Gate.` };
}
