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
 * @see https://github.com/gate/gateapi-python — TradFiApi.query_symbol_kline
 */

import type { OhlcBar } from "./analyze";
import type { ForexTimeframe } from "./series-types";

const GATE_BASE = "https://api.gateio.ws/api/v4";

/** Map our timeframe to Gate kline_type */
function gateInterval(tf: ForexTimeframe): string {
  switch (tf) {
    case "m5":
      return "5m";
    case "m15":
      return "15m";
    case "m30":
      return "30m";
    case "h1":
      return "1h";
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
function toGateSymbol(forexSymbol: string): string | null {
  // Gate supports these directly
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
    "EUSTX50", "US2000", "CHCUSD",
  ]);
  return supported.has(forexSymbol) ? forexSymbol : null;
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

export async function fetchGateKlines(
  symbol: string,
  timeframe: ForexTimeframe,
  limit: number = 200,
): Promise<OhlcBar[]> {
  const gs = toGateSymbol(symbol);
  if (!gs) return [];

  const interval = gateInterval(timeframe);
  const url = `${GATE_BASE}/tradfi/symbols/${gs}/klines?kline_type=${interval}&limit=${Math.min(limit, 500)}`;

  const res = await fetch(url, {
    headers: { Accept: "application/json" },
  });

  if (!res.ok) return [];

  const json = (await res.json()) as GateKlineResponse;

  if (json.label || !json.data?.list) return [];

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
}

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

/** Fetch current price from Gate TradFi ticker */
export async function fetchGateTicker(
  symbol: string,
): Promise<{ price: number; timestamp: number } | { error: string }> {
  const gs = toGateSymbol(symbol);
  if (!gs) {
    return { error: `${symbol} not available on Gate TradFi.` };
  }

  const url = `${GATE_BASE}/tradfi/symbols/${gs}/tickers`;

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

export { gateInterval, toGateSymbol, GATE_BASE };
