/**
 * Position chart renderer — server-only.
 *
 * Data source chain for the candlestick backdrop:
 *   1. Gate TradFi (existing, cached, no auth) — m30, then m15, then h1, then m5
 *   2. Official MetaTrader MarketData MCP (https://www.metatrader.com/mcp,
 *      `mq-…` key from runtime config) — 1h bars, for symbols Gate lacks
 *
 * Rasterizes the SVG with `sharp` at 2x scale → crisp PNG for Telegram.
 * Returns null when neither source has data for the symbol (caller then
 * sends the text notification without the image).
 */
import sharp from "sharp";
import type { OhlcBar } from "@/lib/forex/analyze";
import { fetchGateKlines } from "@/lib/forex/gate";
import { resolveForexSymbol } from "@/lib/forex/instruments";
import type { ForexTimeframe } from "@/lib/forex/series-types";
import {
  buildPositionChartSvg,
  parseMt5OpenTimeToUtcMs,
  CHART_WIDTH,
  CHART_HEIGHT,
  type PositionChartLevels,
} from "./chart-image";
import {
  TIMEFRAME_MS,
  normalizeTimeframe,
} from "@/lib/forex/candle-aggregator";
import {
  fetchMtMarketDataKlines,
  toOhlcBars,
  type MtMarketDataTimeframe,
} from "@/lib/mt5/market-data";
import { isMt5Connected } from "@/lib/mt5/background-worker";
import { fetchMt5Klines, fetchMt5LiveCandle } from "@/lib/mt5/market-stream";

// Disable Sharp libvips memory/file cache so SVG rasters never get stale in RAM
sharp.cache(false);

export type ChartBarRange = {
  beginTimeSec: number;
  endTimeSec: number;
};

export type ChartBarSource = {
  bars: OhlcBar[];
  timeframe: string;
  source: "gate" | "mt-marketdata" | "mt";
};

const MIN_BARS = 30;
const MAX_BARS = 110;

// M30 first — position charts are scaled to the 30-minute timeframe (M30),
// with m15/h1/m5 as fallbacks.
const GATE_TF_PRIORITY: ForexTimeframe[] = ["m30", "m15", "h1", "m5"];

// In-memory RAM cache with Stale-While-Revalidate (SWR) for rock-solid stability & instant responses.
const barCache = new Map<string, { data: ChartBarSource; ts: number }>();
const inFlightFetches = new Map<string, Promise<ChartBarSource | null>>();

const BAR_CACHE_FRESH_MS = 60_000;   // 1 minute fresh
const BAR_CACHE_STALE_MS = 300_000;  // 5 minutes max stale fallback

/** Completely clear in-memory chart bars and pending fetch requests */
export function clearChartRendererCache(): void {
  barCache.clear();
  inFlightFetches.clear();
}

/** Auto-prune expired entries from barCache */
function pruneExpiredBarCache(now: number): void {
  for (const [key, entry] of barCache.entries()) {
    if (now - entry.ts > BAR_CACHE_STALE_MS) {
      barCache.delete(key);
    }
  }
}

/** Fetch OHLCV bars for a symbol, trying Gate timeframes (M30 first) then MT MarketData. Supports historical range queries. */
export async function fetchChartBars(
  symbol: string,
  mtMarketDataKey?: string,
  preferredTimeframe?: ForexTimeframe,
  bypassCache = false,
  range?: ChartBarRange
): Promise<ChartBarSource | null> {
  const now = Date.now();
  pruneExpiredBarCache(now);

  const tfKey = preferredTimeframe ?? "m30";
  const rangeKey = range
    ? `${Math.floor(range.beginTimeSec)}-${Math.floor(range.endTimeSec)}`
    : "live";
  const cacheKey = `${symbol}:${tfKey}:${mtMarketDataKey ? "mt" : "gate"}:${rangeKey}`;
  const hit = bypassCache ? null : barCache.get(cacheKey);
  if (hit) {
    // If historical range query is provided, data is immutable; return immediately
    if (range) {
      return hit.data;
    }
    const age = now - hit.ts;
    // If completely fresh (< 1 min), return instantly (0ms)
    if (age < BAR_CACHE_FRESH_MS) {
      return hit.data;
    }
    // If within stale window (1-5 min), return cached data instantly and refresh in background
    if (age < BAR_CACHE_STALE_MS) {
      if (!inFlightFetches.has(cacheKey)) {
        const bgPromise = fetchChartBarsUncached(symbol, mtMarketDataKey, preferredTimeframe, range)
          .then((fresh) => {
            if (fresh) {
              barCache.set(cacheKey, { data: fresh, ts: Date.now() });
            }
            return fresh;
          })
          .catch(() => null)
          .finally(() => {
            inFlightFetches.delete(cacheKey);
          });
        inFlightFetches.set(cacheKey, bgPromise);
      }
      return hit.data;
    }
  }

  // Deduplicate concurrent in-flight requests for the same symbol
  const existingFetch = inFlightFetches.get(cacheKey);
  if (existingFetch) {
    return existingFetch;
  }

  const fetchPromise = (async () => {
    try {
      const fresh = await fetchChartBarsUncached(symbol, mtMarketDataKey, preferredTimeframe, range);
      if (fresh) {
        barCache.set(cacheKey, { data: fresh, ts: Date.now() });
        if (barCache.size > 128) {
          const oldest = barCache.keys().next().value;
          if (oldest !== undefined) barCache.delete(oldest);
        }
      } else if (hit) {
        // Fallback to older stale data if available rather than failing
        return hit.data;
      }
      return fresh;
    } finally {
      inFlightFetches.delete(cacheKey);
    }
  })();

  inFlightFetches.set(cacheKey, fetchPromise);
  return fetchPromise;
}

function mergeLiveBar(
  bars: OhlcBar[],
  liveBar: { time: number; open: number; high: number; low: number; close: number; volume?: number } | null | undefined,
): OhlcBar[] {
  if (!liveBar || !Number.isFinite(liveBar.time) || liveBar.time <= 0) return bars;
  const liveTs = liveBar.time > 1e11 ? liveBar.time : liveBar.time * 1000;
  if (
    !Number.isFinite(liveBar.open) ||
    !Number.isFinite(liveBar.high) ||
    !Number.isFinite(liveBar.low) ||
    !Number.isFinite(liveBar.close)
  ) {
    return bars;
  }

  const out = bars.slice();
  const idx = out.findIndex((b) => b.timestamp === liveTs);
  if (idx >= 0) {
    const existing = out[idx]!;
    out[idx] = {
      ...existing,
      high: Math.max(existing.high, liveBar.high, liveBar.close),
      low: Math.min(existing.low, liveBar.low, liveBar.close),
      close: liveBar.close,
      volume: Math.max(existing.volume ?? 0, liveBar.volume ?? 0),
    };
    return out;
  }

  const last = out[out.length - 1];
  if (!last || liveTs > last.timestamp) {
    out.push({
      timestamp: liveTs,
      open: liveBar.open,
      high: Math.max(liveBar.high, liveBar.open, liveBar.close),
      low: Math.min(liveBar.low, liveBar.open, liveBar.close),
      close: liveBar.close,
      volume: liveBar.volume ?? 0,
    });
  }
  return out;
}

/**
 * Ensures the rendered candle series includes the active/closing candle bucket
 * and covers minor broker-spread wicks when a trade opens or closes inside the
 * forming candle before REST history publishes it.
 */
export function ensurePositionCandleCoverage(
  bars: OhlcBar[],
  position: PositionChartLevels,
  timeframe = "m30",
): OhlcBar[] {
  if (bars.length === 0) return bars;
  const tfMs = TIMEFRAME_MS[normalizeTimeframe(timeframe)] ?? 30 * 60 * 1000;
  const out = bars.map((b) => ({ ...b }));

  const subPositions =
    position.positions && position.positions.length > 0 ? position.positions : [position];

  const coverPriceAt = (rawTime: string | undefined, price: number | undefined, isExit: boolean) => {
    if (!rawTime || price === undefined || !Number.isFinite(price) || price <= 0) return;
    const utcMs = parseMt5OpenTimeToUtcMs(rawTime, out, price);
    if (utcMs === null || !Number.isFinite(utcMs)) return;

    const bucketMs = Math.floor(utcMs / tfMs) * tfMs;
    const lastBar = out[out.length - 1]!;

    // Append forming candle if trade happened in the newest bucket not yet returned by history
    if (bucketMs > lastBar.timestamp && bucketMs - lastBar.timestamp <= tfMs * 4) {
      const gap = Math.round((bucketMs - lastBar.timestamp) / tfMs);
      let prevClose = lastBar.close;
      for (let step = 1; step <= gap; step++) {
        const ts = lastBar.timestamp + step * tfMs;
        const isTarget = step === gap;
        const barOpen = prevClose;
        const barClose = isTarget ? price : prevClose;
        out.push({
          timestamp: ts,
          open: barOpen,
          high: Math.max(barOpen, barClose),
          low: Math.min(barOpen, barClose),
          close: barClose,
        });
        prevClose = barClose;
      }
      return;
    }

    // Only adjust wick on the matching candle (and within tight 0.5% spread tolerance)
    const idx = out.findIndex((b, i) =>
      utcMs >= b.timestamp && (i === out.length - 1 ? utcMs < b.timestamp + tfMs : utcMs < out[i + 1]!.timestamp)
    );
    if (idx < 0) return;
    const target = out[idx]!;
    const spreadTol = target.close * 0.005;
    if (price < target.low && target.low - price <= spreadTol) {
      target.low = price;
      if (isExit && idx === out.length - 1) target.close = price;
    } else if (price > target.high && price - target.high <= spreadTol) {
      target.high = price;
      if (isExit && idx === out.length - 1) target.close = price;
    }
  };

  for (const sub of subPositions) {
    coverPriceAt(sub.openTime ?? position.openTime, sub.openPrice, false);
    const isClosed = sub.isClosed === true || position.isClosed === true;
    if (isClosed) {
      const exitTime = sub.closeTime ?? position.closeTime;
      const exitPrice = sub.currentPrice ?? position.currentPrice;
      coverPriceAt(exitTime, exitPrice, true);
    }
  }

  return out;
}

async function fetchChartBarsUncached(
  symbol: string,
  mtMarketDataKey?: string,
  preferredTimeframe?: ForexTimeframe,
  range?: ChartBarRange
): Promise<ChartBarSource | null> {
  // Normalize symbol (e.g. XAUUSD.x → XAUUSD, EURUSD.pro → EURUSD)
  const cleanSymbol = resolveForexSymbol(symbol) || symbol.toUpperCase().split(".")[0] || symbol;

  const targetTf: ForexTimeframe = preferredTimeframe || "m30";

  const minBarsThreshold = range ? 10 : MIN_BARS;

  // 1. If MT5 Terminal is connected, fetch direct broker candles (+ live forming candle)
  if (isMt5Connected()) {
    try {
      const stepMs = TIMEFRAME_MS[normalizeTimeframe(targetTf)] ?? 30 * 60 * 1000;
      const needsLiveBar = !range || range.endTimeSec * 1000 >= Date.now() - 2 * stepMs;
      const [mtRes, liveRes] = await Promise.all([
        fetchMt5Klines(symbol, targetTf.toUpperCase(), 500).catch(() => null),
        needsLiveBar ? fetchMt5LiveCandle(symbol, targetTf.toUpperCase()).catch(() => null) : Promise.resolve(null),
      ]);
      let mtBars = mtRes;
      if (!mtBars || mtBars.length < minBarsThreshold) {
        mtBars = await fetchMt5Klines(cleanSymbol, targetTf.toUpperCase(), 500).catch(() => null);
      }
      if (mtBars && mtBars.length >= minBarsThreshold) {
        if (liveRes?.candle) {
          mtBars = mergeLiveBar(mtBars, liveRes.candle);
        }
        let matchingBars = mtBars;
        if (range) {
          const startMs = range.beginTimeSec * 1000;
          const endMs = range.endTimeSec * 1000;
          matchingBars = mtBars.filter((b) => b.timestamp >= startMs && b.timestamp <= endMs);
        }
        if (matchingBars.length >= minBarsThreshold) {
          return {
            bars: range ? matchingBars : matchingBars.slice(-MAX_BARS),
            timeframe: targetTf.toUpperCase(),
            source: "mt",
          };
        }
      }
    } catch {
      // fallback to Gate TradFi
    }
  }

  // 2. Fast-path: Try preferred timeframe from Gate TradFi
  try {
    const klineOpts = range
      ? { beginTimeSec: range.beginTimeSec, endTimeSec: range.endTimeSec }
      : 120;
    const bars = await fetchGateKlines(cleanSymbol, targetTf, klineOpts);
    if (bars.length >= minBarsThreshold) {
      return {
        bars: range ? bars : bars.slice(-MAX_BARS),
        timeframe: targetTf.toUpperCase(),
        source: "gate",
      };
    }
  } catch {
    // continue to fallbacks
  }

  // Fallback timeframes in parallel instead of slow sequential loop
  const fallbackTfs: ForexTimeframe[] = (["m15", "h1", "m5"] as ForexTimeframe[]).filter(
    (tf) => tf !== targetTf
  );

  const fallbackResults = await Promise.all(
    fallbackTfs.map(async (tf) => {
      try {
        const klineOpts = range
          ? { beginTimeSec: range.beginTimeSec, endTimeSec: range.endTimeSec }
          : 120;
        const bars = await fetchGateKlines(cleanSymbol, tf, klineOpts);
        if (bars.length >= minBarsThreshold) {
          return {
            bars: range ? bars : bars.slice(-MAX_BARS),
            timeframe: tf.toUpperCase(),
            source: "gate" as const,
          };
        }
      } catch {
        // ignore
      }
      return null;
    })
  );

  for (const res of fallbackResults) {
    if (res) return res;
  }

  // 3. Official MetaTrader MarketData MCP
  if (mtMarketDataKey) {
    try {
      const toIso = range
        ? new Date(range.endTimeSec * 1000).toISOString()
        : new Date().toISOString();
      const fromIso = range
        ? new Date(range.beginTimeSec * 1000).toISOString()
        : new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
      const tf: MtMarketDataTimeframe = "1h";
      const raw = await fetchMtMarketDataKlines(
        mtMarketDataKey,
        cleanSymbol,
        tf,
        fromIso,
        toIso
      );
      const bars = toOhlcBars(raw);
      if (bars.length >= minBarsThreshold) {
        return {
          bars: range ? bars : bars.slice(-MAX_BARS),
          timeframe: "H1",
          source: "mt-marketdata",
        };
      }
    } catch {
      // no bars available from MetaTrader MCP either
    }
  }

  return null;
}

export type RenderPositionChartOptions = {
  language?: "vi" | "en";
  mtMarketDataKey?: string;
  sourceNote?: string;
  timeframe?: ForexTimeframe;
  bypassCache?: boolean;
  range?: ChartBarRange;
};

/**
 * Render a position chart PNG (black theme, ENTRY/TP/SL levels drawn).
 * Returns null when no price data exists for the symbol.
 */
export async function renderPositionChartPng(
  symbol: string,
  position: PositionChartLevels,
  opts: RenderPositionChartOptions = {}
): Promise<Buffer | null> {
  const data = await fetchChartBars(symbol, opts.mtMarketDataKey, opts.timeframe, opts.bypassCache, opts.range);
  if (!data) return null;

  let pos = { ...position };
  if (data.bars.length > 0) {
    const bars = data.bars;
    const lastBar = bars[bars.length - 1]!;

    if (pos.positions && pos.positions.length > 0) {
      pos.positions = pos.positions.map((p, idx) => {
        if (!p.openTime) {
          const entryIdx = Math.max(0, bars.length - 30 - idx * 5);
          const entryBar = bars[entryIdx] || lastBar;
          return {
            ...p,
            openTime: new Date(entryBar.timestamp).toISOString(),
            currentPrice: p.currentPrice && p.currentPrice > 0 ? p.currentPrice : lastBar.close,
          };
        }
        return p;
      });
    } else if (!pos.openTime) {
      const entryIdx = Math.max(0, bars.length - 30);
      const entryBar = bars[entryIdx]!;
      const entryPrice = pos.openPrice && pos.openPrice > 0 ? pos.openPrice : entryBar.close;
      const currentPrice = pos.currentPrice && pos.currentPrice > 0 ? pos.currentPrice : lastBar.close;

      const type = pos.type ?? "BUY";
      const digits = entryPrice < 20 ? 5 : 2;
      const scale = Math.pow(10, -digits);
      const contractSize = symbol.toUpperCase().includes("XAU") ? 100 : symbol.toUpperCase().includes("BTC") ? 1 : 100000;
      const volume = pos.volume && pos.volume > 0 ? pos.volume : 0.1;

      const profit =
        pos.profit !== undefined
          ? pos.profit
          : type === "BUY"
          ? (currentPrice - entryPrice) * volume * contractSize
          : (entryPrice - currentPrice) * volume * contractSize;

      pos = buildDemoPosition(symbol, entryPrice, {
        ...pos,
        openPrice: entryPrice,
        currentPrice,
        profit,
        openTime: new Date(entryBar.timestamp).toISOString(),
      });
    } else if ((!pos.openPrice || pos.openPrice <= 0) && lastBar.close > 0) {
      pos = buildDemoPosition(symbol, lastBar.close, pos);
    }
  }

  const coveredBars = ensurePositionCandleCoverage(data.bars, pos, data.timeframe);

  const sourceNote =
    opts.sourceNote ??
    (data.source === "gate"
      ? "Nguồn: Gate TradFi · MetaTrader MCP fallback"
      : "Nguồn: MetaTrader MarketData MCP");

  const svg = buildPositionChartSvg({
    bars: coveredBars,
    symbol,
    position: pos,
    language: opts.language ?? "vi",
    timeframeLabel: data.timeframe,
    sourceNote,
  });

  // High-performance direct rasterization at 144dpi (1600x900) with fast PNG compression
  const png = await sharp(Buffer.from(svg), {
    density: 144,
  })
    .png({ compressionLevel: 6, effort: 3 })
    .toBuffer();

  return png;
}

/** Convenience: build a demo position (used by the "Test chart" button). */
export function buildDemoPosition(
  symbol: string,
  price: number,
  overrides: Partial<PositionChartLevels> = {}
): PositionChartLevels {
  let basePrice = price;
  if (!Number.isFinite(basePrice) || basePrice <= 0) {
    const sym = symbol.toUpperCase();
    if (sym.includes("XAU") || sym.includes("GOLD")) basePrice = 2500;
    else if (sym.includes("BTC")) basePrice = 60000;
    else if (sym.includes("ETH")) basePrice = 3000;
    else if (sym.includes("JPY")) basePrice = 155;
    else if (sym.includes("EUR") || sym.includes("GBP")) basePrice = 1.1;
    else basePrice = 100;
  }

  const openPrice =
    overrides.openPrice && overrides.openPrice > 0
      ? overrides.openPrice
      : basePrice;

  const digits = openPrice < 20 ? 5 : 2;
  const scale = Math.pow(10, -digits);
  const type = overrides.type ?? "BUY";

  const tp =
    overrides.tp && overrides.tp > 0
      ? overrides.tp
      : type === "BUY"
      ? openPrice + 200 * scale * 2
      : openPrice - 200 * scale * 2;

  const sl =
    overrides.sl && overrides.sl > 0
      ? overrides.sl
      : type === "BUY"
      ? openPrice - 150 * scale * 2
      : openPrice + 150 * scale * 2;

  return {
    type,
    openPrice,
    sl,
    tp,
    volume: overrides.volume && overrides.volume > 0 ? overrides.volume : 0.1,
    ticket: overrides.ticket ?? 1000001,
    currentPrice:
      overrides.currentPrice && overrides.currentPrice > 0
        ? overrides.currentPrice
        : openPrice,
    profit: overrides.profit,
    openTime: overrides.openTime,
    isClosed: overrides.isClosed,
  };
}
