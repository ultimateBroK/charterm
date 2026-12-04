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
import { isMt5Connected } from "@/lib/mt5/background-worker";
import { loadRuntimeMcpConfig } from "@/lib/mt5/runtime-config";
import {
  fetchHyperliquidKlines,
  fetchProprLiveMark,
  isProprSupportedSymbol,
} from "@/lib/propr/market-data";
import { getBucketTimes, TIMEFRAME_CONFIG } from "./candle-aggregator";
import { isCandleIntervalMarketClosed } from "./market-schedule";
import {
  saveCandlesBatch,
  queryHistoricalCandles,
} from "./candle-storage";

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

function findOpenMarketGapWindows(
  symbol: string,
  tf: ForexTimeframe,
  bars: OhlcBar[],
  maxSpanMs: number,
): Array<{ fromTs: number; toTs: number }> {
  if (bars.length < 2) return [];
  const stepMs = TIMEFRAME_CONFIG[tf]?.ms ?? 3_600_000;
  const thresholdMs =
    tf === "mn"
      ? 35 * 86_400_000
      : tf === "w1"
        ? 10 * 86_400_000
        : stepMs * 1.5;

  const rawGaps: Array<{ fromTs: number; toTs: number }> = [];
  for (let i = 1; i < bars.length; i++) {
    const prevTs = bars[i - 1]!.timestamp;
    const currTs = bars[i]!.timestamp;
    if (currTs - prevTs <= thresholdMs) continue;

    if (tf === "w1" || tf === "mn") {
      rawGaps.push({ fromTs: prevTs, toTs: currTs });
      continue;
    }

    // Check if at least one intermediate bar slot overlaps open market hours
    let hasOpenSlot = false;
    for (let t = prevTs + stepMs; t < currTs - stepMs * 0.25; t += stepMs) {
      if (!isCandleIntervalMarketClosed(symbol, t, stepMs)) {
        hasOpenSlot = true;
        break;
      }
    }
    if (hasOpenSlot) {
      rawGaps.push({ fromTs: prevTs, toTs: currTs });
    }
  }

  if (rawGaps.length === 0) return [];

  // Merge gap windows within 1,200 bars (fits comfortably in a single Gate TradFi range call)
  // so scattered historical gaps are healed in 1-2 requests instead of dozens.
  const mergeToleranceMs = Math.min(maxSpanMs, stepMs * 1200);
  const merged: Array<{ fromTs: number; toTs: number }> = [];
  for (const g of rawGaps) {
    const clampedFrom = Math.max(g.fromTs, g.toTs - maxSpanMs);
    const prev = merged[merged.length - 1];
    if (
      prev &&
      clampedFrom - prev.toTs <= mergeToleranceMs &&
      g.toTs - prev.fromTs <= stepMs * 3000
    ) {
      prev.toTs = Math.max(prev.toTs, g.toTs);
    } else {
      merged.push({ fromTs: clampedFrom, toTs: g.toTs });
    }
  }

  // Prioritize the 3 most recent gap windows (closest to visible viewport)
  return merged.slice(-3).reverse();
}

async function backfillGapWindows(
  symbol: string,
  tf: ForexTimeframe,
  windows: Array<{ fromTs: number; toTs: number }>,
): Promise<boolean> {
  if (windows.length === 0) return false;
  const stepMs = TIMEFRAME_CONFIG[tf]?.ms ?? 3_600_000;
  let savedAny = false;

  for (const w of windows) {
    const attemptKey = `gap_backfill_v2:${symbol}:${tf}:${w.fromTs}:${w.toTs}`;
    if (cacheGet<boolean>(attemptKey)) continue;

    const beginTimeSec = Math.max(0, Math.floor((w.fromTs - stepMs) / 1000));
    const endTimeSec = Math.ceil((w.toTs + stepMs) / 1000);
    let fetched: OhlcBar[] = [];
    let failed = false;
    try {
      fetched = await fetchGateKlines(symbol, tf, {
        beginTimeSec,
        endTimeSec,
      });
    } catch {
      failed = true;
    }

    if (fetched.length > 0) {
      saveCandlesBatch(symbol, tf, fetched);
      savedAny = true;
      // Only apply long cooldown when fetched data reaches near the start of the gap;
      // partial fills get a brief cooldown so remaining sub-gaps heal on follow-up passes.
      if (fetched[0]!.timestamp <= w.fromTs + stepMs * 2) {
        cacheSet(attemptKey, true, 15 * 60_000);
      } else {
        cacheSet(attemptKey, true, 30_000);
      }
    } else {
      cacheSet(attemptKey, true, failed ? 30_000 : 120_000);
    }
  }

  return savedAny;
}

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

        saveCandlesBatch(symbol, tf, bars);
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
    let bars: OhlcBar[] = [];

    if (opts.beforeTs) {
      // Historical pagination (infinite scroll back)
      bars = queryHistoricalCandles({
        symbol,
        timeframe: tf,
        beforeTs: opts.beforeTs,
        limit: mcb,
      });

      const spanMultiplier =
        tf === "m1" || tf === "m3" || tf === "m5" || tf === "m15" ? 2.0 : 1.75;
      const spanSec = (TIMEFRAME_CONFIG[tf]?.seconds ?? 3600) * mcb * spanMultiplier;

      // If local DB doesn't have enough history before beforeTs, backfill from Gate
      if (bars.length < mcb) {
        const endTimeSec = Math.floor(opts.beforeTs / 1000);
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
      } else {
        const gapWindows = findOpenMarketGapWindows(symbol, tf, bars, spanSec * 1000);
        if (await backfillGapWindows(symbol, tf, gapWindows)) {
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

      const spanMultiplier =
        tf === "m1" || tf === "m3" || tf === "m5" || tf === "m15" ? 2.0 : 1.75;
      const spanSec = (TIMEFRAME_CONFIG[tf]?.seconds ?? 3600) * mcb * spanMultiplier;

      // 3. If SQLite has fewer bars than requested mcb (unseeded deep history) or is stale at head, fetch deep range
      const stepMs = TIMEFRAME_CONFIG[tf]?.ms ?? 3_600_000;
      const nowMs = Date.now();
      const isHeadStale =
        latestGateTs === undefined &&
        bars.length > 0 &&
        nowMs - bars[bars.length - 1]!.timestamp > stepMs * 2 &&
        !isCandleIntervalMarketClosed(symbol, bars[bars.length - 1]!.timestamp + stepMs, stepMs);

      if (bars.length < mcb || isHeadStale) {
        const nowSec = Math.floor(nowMs / 1000);
        const hasInternalGap =
          bars.length > 1 &&
          findOpenMarketGapWindows(symbol, tf, bars, spanSec * 1000).length > 0;
        const endTimeSec =
          !isHeadStale && !hasInternalGap && latestGateTs !== undefined && bars.length > 0
            ? Math.floor(bars[0]!.timestamp / 1000)
            : nowSec;
        const remainingNeeded =
          !isHeadStale && !hasInternalGap && latestGateTs !== undefined
            ? Math.max(1, mcb - bars.length)
            : mcb;
        const beginTimeSec = Math.max(0, nowSec - Math.ceil(spanSec));

        const deepBars =
          endTimeSec > beginTimeSec
            ? await fetchGateKlines(symbol, tf, {
                beginTimeSec,
                endTimeSec,
                targetBars: remainingNeeded,
                maxChunks: 4,
              })
            : [];

        if (deepBars.length > 0) {
          saveCandlesBatch(symbol, tf, deepBars);
          bars = queryHistoricalCandles({
            symbol,
            timeframe: tf,
            limit: mcb,
            toTs: latestGateTs ?? deepBars[deepBars.length - 1]!.timestamp,
          });
        }
      } else {
        // 4. Detect & backfill any internal open-market gaps (e.g. between older SQLite history and latest 300 live bars)
        const gapWindows = findOpenMarketGapWindows(symbol, tf, bars, spanSec * 1000);
        if (await backfillGapWindows(symbol, tf, gapWindows)) {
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
