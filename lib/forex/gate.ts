/**
 * Gate TradFi CFD Kline & Ticker Fetcher
 *
 * Gate TradFi offers 662 CFD symbols across forex, commodities, indices, and stocks.
 * Public API — no auth required for market data.
 *
 * Rate limit: ~5 req/s (documented 300/min for candlesticks).
 * Recommend caching to avoid hitting limits.
 *
 * Supported: XAUUSD, XAGUSD, EURUSD, GBPUSD, USDJPY, USDCHF, AUDUSD, NZDUSD,
 *            XTIUSD, XBRUSD, NAS100, US30, US500, GER40, UK100, JPN225, etc.
 *
 * Crypto pairs (BTCUSD, ETHUSD) use Gate Spot API — TradFi doesn't list them.
 *
 * @see https://github.com/gate/gateapi-python — TradFiApi.query_symbol_kline
 */

import type { OhlcBar } from "./analyze";
import { aggregateOhlcBars } from "./build-series-result";
import { TIMEFRAME_SECONDS } from "./candle-aggregator";
import type { ForexTimeframe } from "./series-types";
import { resolveForexSymbol, canonicalizeGateSymbol, toGateTradFiSymbol } from "./instruments";

const GATE_BASE = "https://api.gateio.ws/api/v4";

// Lightweight concurrency limiter (max 3 concurrent Gate TradFi HTTP calls)
// to prevent 429 bursts during parallel multi-timeframe buildDeskSeries calls.
let activeTradFiCalls = 0;
const tradFiWaiters: Array<() => void> = [];

async function withTradFiSlot<T>(fn: () => Promise<T>): Promise<T> {
  if (activeTradFiCalls >= 3) {
    await new Promise<void>((resolve) => {
      tradFiWaiters.push(resolve);
    });
  }
  activeTradFiCalls++;
  try {
    return await fn();
  } finally {
    activeTradFiCalls--;
    const next = tradFiWaiters.shift();
    if (next) next();
  }
}

/** Map our timeframe to Gate kline_type */
function gateInterval(tf: ForexTimeframe | string): string {
  switch (tf) {
    case "m1":
      return "1m";
    case "m3":
      return "3m";
    case "m5":
      return "5m";
    case "m15":
      return "15m";
    case "m30":
      return "30m";
    case "h1":
      return "1h";
    case "h2":
      return "2h";
    case "h4":
      return "4h";
    case "d1":
      return "1d";
    case "w1":
      return "7d";
    case "mn":
      return "30d";
    default:
      return "1h";
  }
}

/**
 * Natively supported intervals on Gate TradFi REST API (/tradfi/symbols/{symbol}/klines):
 * - 1m, 3m, 5m, 15m, 30m
 * - 1h, 4h
 * - 1d, 7d (weekly), 30d (monthly)
 */
export const GATE_TRADFI_NATIVE_TIMEFRAMES: Record<string, true> = {
  m1: true,
  m3: true,
  m5: true,
  m15: true,
  m30: true,
  h1: true,
  h4: true,
  d1: true,
  w1: true,
  mn: true,
};

/**
 * Timeframes requiring client-side candle aggregation on Gate TradFi:
 * - m2 (aggregated from m1)
 * - m10 (aggregated from m5)
 * - m45 (aggregated from m15)
 * - h2 (aggregated from h1, since Gate TradFi returns 400 for 2h)
 * - h3 (aggregated from h1)
 * - h8 (aggregated from h4)
 * - h12 (aggregated from h4)
 */
export const GATE_TRADFI_AGGREGATED_TIMEFRAMES: Record<string, string> = {
  m2: "m1",
  m10: "m5",
  m45: "m15",
  h2: "h1",
  h3: "h1",
  h8: "h4",
  h12: "h4",
};

function toGateSymbol(forexSymbol: string): string | null {
  const route = canonicalizeGateSymbol(forexSymbol);
  return route?.type === "tradfi" ? route.gateSymbol : null;
}
type GateKlineItem = {
  o: string;
  c: string;
  h: string;
  l: string;
  t: number; // seconds
};

type GateKlineResponse = {
  label: string;
  data: {
    list: GateKlineItem[];
  };
};

const inFlightRequests = new Map<string, Promise<OhlcBar[]>>();

export type FetchGateKlineOptions = {
  limit?: number;
  beginTimeSec?: number;
  endTimeSec?: number;
};

/**
 * Fetch klines from Gate TradFi API.
 * For crypto pairs (BTCUSD, ETHUSD), use the spot API automatically.
 * Includes single-flight deduplication to prevent concurrent API rate-limiting.
 * Supports range queries via beginTimeSec and endTimeSec.
 */
export async function fetchGateKlines(
  symbol: string,
  timeframe: ForexTimeframe,
  options?: FetchGateKlineOptions | number,
): Promise<OhlcBar[]> {
  const opts: FetchGateKlineOptions =
    typeof options === "number"
      ? { limit: options }
      : (options ?? { limit: 200 });

  const route = canonicalizeGateSymbol(symbol);
  if (!route) return [];

  const flightKey = `${route.gateSymbol}:${timeframe}:${route.type}:${opts.limit ?? ""}:${opts.beginTimeSec ?? ""}:${opts.endTimeSec ?? ""}`;
  const existing = inFlightRequests.get(flightKey);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const hasRange =
        opts.beginTimeSec !== undefined &&
        opts.endTimeSec !== undefined &&
        Number.isFinite(opts.beginTimeSec) &&
        Number.isFinite(opts.endTimeSec);
      if (timeframe === "m2") {
        const m1Bars = await fetchGateKlines(
          symbol,
          "m1",
          hasRange ? opts : { ...opts, limit: (opts.limit ?? 200) * 2 },
        );
        return aggregateOhlcBars(m1Bars, 2 * 60 * 1000);
      }
      if (timeframe === "m10") {
        const m5Bars = await fetchGateKlines(
          symbol,
          "m5",
          hasRange ? opts : { ...opts, limit: (opts.limit ?? 200) * 2 },
        );
        return aggregateOhlcBars(m5Bars, 10 * 60 * 1000);
      }
      if (timeframe === "m45") {
        const m15Bars = await fetchGateKlines(
          symbol,
          "m15",
          hasRange ? opts : { ...opts, limit: (opts.limit ?? 200) * 3 },
        );
        return aggregateOhlcBars(m15Bars, 45 * 60 * 1000);
      }
      if (timeframe === "h2") {
        const h1Bars = await fetchGateKlines(
          symbol,
          "h1",
          hasRange ? opts : { ...opts, limit: (opts.limit ?? 200) * 2 },
        );
        return aggregateOhlcBars(h1Bars, 2 * 60 * 60 * 1000);
      }
      if (timeframe === "h3") {
        const h1Bars = await fetchGateKlines(
          symbol,
          "h1",
          hasRange ? opts : { ...opts, limit: (opts.limit ?? 200) * 3 },
        );
        return aggregateOhlcBars(h1Bars, 3 * 60 * 60 * 1000);
      }
      if (timeframe === "h8") {
        const h4Bars = await fetchGateKlines(
          symbol,
          "h4",
          hasRange ? opts : { ...opts, limit: (opts.limit ?? 200) * 2 },
        );
        return aggregateOhlcBars(h4Bars, 8 * 60 * 60 * 1000);
      }
      if (timeframe === "h12") {
        const h4Bars = await fetchGateKlines(
          symbol,
          "h4",
          hasRange ? opts : { ...opts, limit: (opts.limit ?? 200) * 3 },
        );
        return aggregateOhlcBars(h4Bars, 12 * 60 * 60 * 1000);
      }

      if (route.type === "spot") {
        return await fetchGateSpotKlines(route.gateSymbol, timeframe, opts);
      }

      const interval = gateInterval(timeframe);
      // Gate TradFi caps ?limit= at 500. When an aggregated TF asks for >500 base bars,
      // automatically switch to a begin_time/end_time range request so full depth is returned.
      let effectiveRange = hasRange
        ? { beginTimeSec: Math.floor(opts.beginTimeSec!), endTimeSec: Math.floor(opts.endTimeSec!) }
        : null;
      if (!effectiveRange && opts.limit !== undefined && opts.limit > 500) {
        const tfSec = TIMEFRAME_SECONDS[timeframe] ?? 3600;
        const spanMult = tfSec <= 900 ? 3.5 : 2.0;
        const endSec = Math.floor(Date.now() / 1000);
        const beginSec = Math.max(0, endSec - Math.ceil(tfSec * opts.limit * spanMult));
        effectiveRange = { beginTimeSec: beginSec, endTimeSec: endSec };
      }

      let url: string;
      if (effectiveRange) {
        // Omit limit when begin_time and end_time are passed to avoid 400 INVALID_ARGUMENT
        // and to receive all bars in the time window
        url = `${GATE_BASE}/tradfi/symbols/${route.gateSymbol}/klines?kline_type=${interval}&begin_time=${effectiveRange.beginTimeSec}&end_time=${effectiveRange.endTimeSec}`;
      } else {
        const fetchLimit = Math.min(Math.max(opts.limit ?? 200, 100), 500);
        url = `${GATE_BASE}/tradfi/symbols/${route.gateSymbol}/klines?kline_type=${interval}&limit=${fetchLimit}`;
      }

      const timeoutMs = effectiveRange ? 15000 : 2500;
      const json = await withTradFiSlot(async () => {
        for (let attempt = 0; attempt < 3; attempt++) {
          const res = await fetch(url, {
            headers: { Accept: "application/json" },
            signal: AbortSignal.timeout(timeoutMs),
          }).catch(() => null);

          if (!res || !res.ok) {
            if (attempt >= 1 && res?.status !== 429) return null;
            if (attempt >= 2) return null;
            const delayMs = res?.status === 429 ? 450 + attempt * 400 : 120;
            const { promise, resolve } = Promise.withResolvers<void>();
            setTimeout(resolve, delayMs);
            await promise;
            continue;
          }

          const parsed = (await res.json().catch(() => null)) as GateKlineResponse | null;
          if (parsed && !parsed.label && parsed.data?.list && parsed.data.list.length > 0) {
            return parsed;
          }

          if (attempt >= 1 && parsed?.label !== "TOO_MANY_REQUESTS") {
            return parsed;
          }
          if (attempt >= 2) return parsed;
          const delayMs = parsed?.label === "TOO_MANY_REQUESTS" ? 450 + attempt * 400 : 120;
          const { promise, resolve } = Promise.withResolvers<void>();
          setTimeout(resolve, delayMs);
          await promise;
        }
        return null;
      });

      if (!json || json.label || !json.data?.list) return [];

      return json.data.list
        .map((row) => ({
          timestamp: row.t * 1000, // seconds → ms
          open: Number(row.o),
          high: Number(row.h),
          low: Number(row.l),
          close: Number(row.c),
        }))
        .filter((b) => Number.isFinite(b.timestamp) && Number.isFinite(b.close))
        .sort((a, b) => a.timestamp - b.timestamp);
    } finally {
      inFlightRequests.delete(flightKey);
    }
  })();

  inFlightRequests.set(flightKey, promise);
  return promise;
}

// ── Spot API (crypto) ────────────────────────────────────────────

/**
 * Gate Spot candlestick response format:
 *   [timestamp_s, volume_quote, close, high, low, open, volume_base, is_negative]
 */
type GateSpotCandle = [
  string, // 0: timestamp (seconds)
  string, // 1: quote volume
  string, // 2: close
  string, // 3: high
  string, // 4: low
  string, // 5: open
  string, // 6: base volume
  string, // 7: is_negative ("true"/"false")
];

async function fetchGateSpotRangeChunk(
  pair: string,
  interval: string,
  fromSec: number,
  toSec: number,
  timeoutMs: number,
): Promise<OhlcBar[]> {
  const url = `${GATE_BASE}/spot/candlesticks?currency_pair=${pair}&interval=${interval}&from=${Math.floor(fromSec)}&to=${Math.floor(toSec)}`;
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(timeoutMs),
  }).catch(() => null);

  if (!res || !res.ok) return [];
  const data = (await res.json().catch(() => null)) as GateSpotCandle[] | null;
  if (!Array.isArray(data)) return [];

  return data
    .map((row) => ({
      timestamp: Number(row[0]) * 1000, // seconds → ms
      open: Number(row[5]),
      high: Number(row[3]),
      low: Number(row[4]),
      close: Number(row[2]),
    }))
    .filter((b) => Number.isFinite(b.timestamp) && Number.isFinite(b.close));
}

async function fetchGateSpotChunkedRange(
  pair: string,
  interval: string,
  stepSec: number,
  beginSec: number,
  endSec: number,
): Promise<OhlcBar[]> {
  const MAX_SPOT_CHUNK_BARS = 900;
  const MAX_SPOT_CHUNKS = 8;
  const byTs = new Map<number, OhlcBar>();
  const chunkSpanSec = MAX_SPOT_CHUNK_BARS * Math.max(1, stepSec);
  let cursorEnd = endSec;
  for (let i = 0; i < MAX_SPOT_CHUNKS && cursorEnd > beginSec; i++) {
    const cursorStart = Math.max(beginSec, cursorEnd - chunkSpanSec);
    const chunkBars = await fetchGateSpotRangeChunk(pair, interval, cursorStart, cursorEnd, 15000);
    for (const b of chunkBars) {
      byTs.set(b.timestamp, b);
    }
    if (chunkBars.length === 0) break;
    cursorEnd = cursorStart - stepSec;
  }
  return Array.from(byTs.values()).sort((a, b) => a.timestamp - b.timestamp);
}

async function fetchGateSpotKlines(
  pair: string,
  timeframe: ForexTimeframe,
  options?: FetchGateKlineOptions | number,
): Promise<OhlcBar[]> {
  const opts: FetchGateKlineOptions =
    typeof options === "number"
      ? { limit: options }
      : (options ?? { limit: 200 });

  const hasRange =
    opts.beginTimeSec !== undefined &&
    opts.endTimeSec !== undefined &&
    Number.isFinite(opts.beginTimeSec) &&
    Number.isFinite(opts.endTimeSec);

  if (timeframe === "h2") {
    const h1Bars = await fetchGateSpotKlines(
      pair,
      "h1",
      hasRange ? opts : { ...opts, limit: (opts.limit ?? 200) * 2 },
    );
    return aggregateOhlcBars(h1Bars, 2 * 60 * 60 * 1000);
  }
  const interval = gateInterval(timeframe);
  const stepSec = TIMEFRAME_SECONDS[timeframe] ?? 3600;

  // Gate Spot /spot/candlesticks rejects requests spanning > 1000 points (HTTP 400).
  // Chunk large ranges or limits > 1000 backwards in <= 900-candle windows.
  if (hasRange) {
    const beginSec = Math.floor(opts.beginTimeSec!);
    const endSec = Math.floor(opts.endTimeSec!);
    const estimatedBars = (endSec - beginSec) / Math.max(1, stepSec);

    if (estimatedBars <= 950) {
      const bars = await fetchGateSpotRangeChunk(pair, interval, beginSec, endSec, 15000);
      return bars.sort((a, b) => a.timestamp - b.timestamp);
    }
    return fetchGateSpotChunkedRange(pair, interval, stepSec, beginSec, endSec);
  }

  if (opts.limit !== undefined && opts.limit > 1000) {
    const endSec = Math.floor(Date.now() / 1000);
    const beginSec = Math.max(0, endSec - Math.ceil(opts.limit * Math.max(1, stepSec)));
    return fetchGateSpotChunkedRange(pair, interval, stepSec, beginSec, endSec);
  }

  const url = `${GATE_BASE}/spot/candlesticks?currency_pair=${pair}&interval=${interval}&limit=${Math.min(opts.limit ?? 200, 1000)}`;

  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(4000),
  }).catch(() => null);

  if (!res || !res.ok) return [];

  const data = (await res.json().catch(() => null)) as GateSpotCandle[] | null;

  if (!Array.isArray(data)) return [];

  return data
    .map((row) => ({
      timestamp: Number(row[0]) * 1000, // seconds → ms
      open: Number(row[5]),
      high: Number(row[3]),
      low: Number(row[4]),
      close: Number(row[2]),
    }))
    .filter((b) => Number.isFinite(b.timestamp) && Number.isFinite(b.close))
    .sort((a, b) => a.timestamp - b.timestamp);
}

// ── Ticker ───────────────────────────────────────────────────────

type GateTickerResponse = {
  label: string;
  data: {
    last_price: string;
    high_24h?: string;
    low_24h?: string;
    volume_24h?: string;
    change_percentage?: string;
  };
};

/** Fetch current price from Gate (TradFi or Spot depending on symbol) */
export async function fetchGateTicker(
  symbol: string,
): Promise<{ price: number; timestamp: number } | { error: string }> {
  const route = canonicalizeGateSymbol(symbol);
  if (!route) {
    return { error: `${symbol} not available on Gate.` };
  }

  if (route.type === "spot") {
    return fetchGateSpotTicker(route.gateSymbol);
  }

  const url = `${GATE_BASE}/tradfi/symbols/${route.gateSymbol}/tickers`;

  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      return { error: `Gate ticker HTTP ${res.status}` };
    }
    const json = (await res.json()) as GateTickerResponse;
    if (json.label || !json.data?.last_price) {
      return { error: "Gate ticker empty" };
    }
    const price = Number(json.data.last_price);
    if (!Number.isFinite(price)) {
      return { error: "Invalid price from Gate" };
    }
    return { price, timestamp: Date.now() };
  } catch (err) {
    return {
      error: `Gate ticker error: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

/**
 * Gate Spot ticker format:
 *   [{ currency_pair, last, high_24h, low_24h, ... }]
 */
type GateSpotTickerItem = {
  currency_pair: string;
  last: string;
  high_24h?: string;
  low_24h?: string;
  base_volume?: string;
  change_percentage?: string;
};

async function fetchGateSpotTicker(
  pair: string,
): Promise<{ price: number; timestamp: number } | { error: string }> {
  const url = `${GATE_BASE}/spot/tickers?currency_pair=${pair}`;

  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      return { error: `Gate spot ticker HTTP ${res.status}` };
    }
    const items = (await res.json()) as GateSpotTickerItem[];
    if (!Array.isArray(items) || items.length === 0) {
      return { error: "Gate spot ticker empty" };
    }
    const price = Number(items[0]!.last);
    if (!Number.isFinite(price)) {
      return { error: "Invalid price from Gate spot" };
    }
    return { price, timestamp: Date.now() };
  } catch (err) {
    return {
      error: `Gate spot ticker error: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

export { gateInterval, toGateSymbol, GATE_BASE };
