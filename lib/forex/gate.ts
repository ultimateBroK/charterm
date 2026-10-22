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
import type { ForexTimeframe } from "./series-types";
import { resolveForexSymbol } from "./instruments";

const GATE_BASE = "https://api.gateio.ws/api/v4";

/** Map our timeframe to Gate kline_type */
function gateInterval(tf: ForexTimeframe): string {
  switch (tf) {
    case "m1":
      return "1m";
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
    default:
      return "1h";
  }
}

/** Map our symbol to Gate TradFi symbol.
 *  Gate uses standard forex notation: EURUSD, XAUUSD, NAS100, etc.
 *  Returns null if symbol is not available on Gate TradFi. */
function toGateTradFiSymbol(forexSymbol: string): string | null {
  const supported = new Set([
    // Metals
    "XAUUSD", "XAGUSD",
    // Majors
    "EURUSD", "GBPUSD", "USDJPY", "USDCHF", "AUDUSD", "NZDUSD", "USDCAD",
    // Crosses
    "EURGBP", "EURJPY", "GBPJPY", "EURCHF", "GBPCHF",
    "AUDJPY", "CADJPY", "CADCHF", "GBPAUD", "GBPNZD",
    // Commodities
    "XTIUSD", "XBRUSD", "XCU",
    // Indices
    "NAS100", "US30", "US500", "GER40", "UK100", "JPN225", "HK50",
    "EUSTX50", "US2000", "CHCUSD", "USIDX",
  ]);
  return supported.has(forexSymbol) ? forexSymbol : null;
}

/** Map our crypto symbol to Gate Spot pair (e.g. BTCUSD → BTC_USDT) */
const SPOT_CRYPTO_MAP: Record<string, string> = {
  BTCUSD: "BTC_USDT",
  ETHUSD: "ETH_USDT",
};

function toGateSpotSymbol(forexSymbol: string): string | null {
  return SPOT_CRYPTO_MAP[forexSymbol] ?? null;
}

/** Resolve symbol to either TradFi or Spot, returning { type, gateSymbol } */
type GateRoute =
  | { type: "tradfi"; gateSymbol: string }
  | { type: "spot"; gateSymbol: string }
  | null;

function routeGateSymbol(forexSymbol: string): GateRoute {
  const clean = resolveForexSymbol(forexSymbol) || forexSymbol.toUpperCase().split(".")[0] || forexSymbol;
  const tradfi = toGateTradFiSymbol(clean);
  if (tradfi) return { type: "tradfi", gateSymbol: tradfi };
  const spot = toGateSpotSymbol(clean);
  if (spot) return { type: "spot", gateSymbol: spot };
  return null;
}

/** Legacy export — returns TradFi-only symbols */
function toGateSymbol(forexSymbol: string): string | null {
  return toGateTradFiSymbol(forexSymbol);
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

/**
 * Fetch klines from Gate TradFi API.
 * For crypto pairs (BTCUSD, ETHUSD), use the spot API automatically.
 * Includes single-flight deduplication to prevent concurrent API rate-limiting.
 */
export async function fetchGateKlines(
  symbol: string,
  timeframe: ForexTimeframe,
  limit: number = 200,
): Promise<OhlcBar[]> {
  const route = routeGateSymbol(symbol);
  if (!route) return [];

  const flightKey = `${route.gateSymbol}:${timeframe}:${route.type}`;
  const existing = inFlightRequests.get(flightKey);
  if (existing) return existing;

  const promise = (async () => {
    try {
      if (timeframe === "m3") {
        const m1Bars = await fetchGateKlines(symbol, "m1", limit * 3);
        return aggregateOhlcBars(m1Bars, 3 * 60 * 1000);
      }
      if (timeframe === "m45") {
        const m15Bars = await fetchGateKlines(symbol, "m15", limit * 3);
        return aggregateOhlcBars(m15Bars, 45 * 60 * 1000);
      }
      if (timeframe === "h2") {
        const h1Bars = await fetchGateKlines(symbol, "h1", limit * 2);
        return aggregateOhlcBars(h1Bars, 2 * 60 * 60 * 1000);
      }
      if (timeframe === "h3") {
        const h1Bars = await fetchGateKlines(symbol, "h1", limit * 3);
        return aggregateOhlcBars(h1Bars, 3 * 60 * 60 * 1000);
      }
      if (timeframe === "h8") {
        const h4Bars = await fetchGateKlines(symbol, "h4", limit * 2);
        return aggregateOhlcBars(h4Bars, 8 * 60 * 60 * 1000);
      }
      if (timeframe === "h12") {
        const h4Bars = await fetchGateKlines(symbol, "h4", limit * 3);
        return aggregateOhlcBars(h4Bars, 12 * 60 * 60 * 1000);
      }
      if (timeframe === "w1") {
        const d1Bars = await fetchGateKlines(symbol, "d1", limit * 7);
        return aggregateOhlcBars(d1Bars, 7 * 24 * 60 * 60 * 1000);
      }
      if (timeframe === "mn") {
        const d1Bars = await fetchGateKlines(symbol, "d1", limit * 30);
        return aggregateOhlcBars(d1Bars, 30 * 24 * 60 * 60 * 1000);
      }

      if (route.type === "spot") {
        return await fetchGateSpotKlines(route.gateSymbol, timeframe, limit);
      }

      const interval = gateInterval(timeframe);
      const fetchLimit = Math.min(Math.max(limit, 100), 500);
      const url = `${GATE_BASE}/tradfi/symbols/${route.gateSymbol}/klines?kline_type=${interval}&limit=${fetchLimit}`;

      let res = await fetch(url, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(2500),
      }).catch(() => null);

      if (!res || !res.ok) {
        await new Promise((r) => setTimeout(r, 100));
        res = await fetch(url, {
          headers: { Accept: "application/json" },
          signal: AbortSignal.timeout(2500),
        }).catch(() => null);
      }

      if (!res || !res.ok) return [];

      let json = (await res.json().catch(() => null)) as GateKlineResponse | null;
      if (!json || json.label || !json.data?.list || json.data.list.length === 0) {
        await new Promise((r) => setTimeout(r, 100));
        const retryRes = await fetch(url, {
          headers: { Accept: "application/json" },
          signal: AbortSignal.timeout(2500),
        }).catch(() => null);
        if (retryRes && retryRes.ok) {
          json = (await retryRes.json().catch(() => null)) as GateKlineResponse | null;
        }
      }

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

async function fetchGateSpotKlines(
  pair: string,
  timeframe: ForexTimeframe,
  limit: number = 200,
): Promise<OhlcBar[]> {
  if (timeframe === "h2") {
    const h1Bars = await fetchGateSpotKlines(pair, "h1", limit * 2);
    return aggregateOhlcBars(h1Bars, 2 * 60 * 60 * 1000);
  }
  const interval = gateInterval(timeframe);
  const url = `${GATE_BASE}/spot/candlesticks?currency_pair=${pair}&interval=${interval}&limit=${Math.min(limit, 500)}`;

  const res = await fetch(url, {
    headers: { Accept: "application/json" },
  });

  if (!res.ok) return [];

  const data = (await res.json()) as GateSpotCandle[];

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
  const route = routeGateSymbol(symbol);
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
