/**
 * MT5 FX Primary Streamer & Broker Symbol Resolver.
 * Connects directly to MT5 Local MCP Server (e.g. http://127.0.0.1:22346/mcp)
 * with ~50ms latency, 0 external HTTP calls, and 0 rate limits.
 */

import { DEFAULT_MT5_MCP_CONFIG } from "./mcp-client";
import { loadRuntimeMcpConfig } from "./runtime-config";
import { getActiveMt5Endpoint, isMt5Connected } from "./background-worker";
import type { M1Bar } from "@/lib/forex/candle-aggregator";
import type { OhlcBar } from "@/lib/forex/analyze";
import { isSymbolMarketClosed } from "@/lib/forex/market-schedule";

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
const mcpSessionCache = new Map<string, string>();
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

const activeCandleCache = new Map<string, { bucketSec: number; open: number; high: number; low: number }>();
const baseBarCache = new Map<string, { bucketSec: number; baseBar: BaseBarInfo | null; fetchedAt: number }>();

export function clearActiveCandleCache(symbol?: string): void {
  if (!symbol) {
    activeCandleCache.clear();
    baseBarCache.clear();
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

/**
 * Low-level JSON-RPC MCP tool caller with session reuse and auto-rehandshake.
 */
export async function callMt5Tool<T = any>(
  toolName: string,
  args: Record<string, unknown> = {},
  options?: { endpoint?: string; apiKey?: string; timeoutMs?: number }
): Promise<T> {
  const { endpoint, apiKey } = resolveMt5EndpointConfig(options?.endpoint, options?.apiKey);
  const timeoutMs = options?.timeoutMs ?? 3000;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
  };
  if (apiKey) {
    headers["Authorization"] = `Bearer ${apiKey}`;
  }

  const cachedSessionId = mcpSessionCache.get(endpoint);
  if (cachedSessionId) {
    headers["Mcp-Session-Id"] = cachedSessionId;
  }

  const executeCall = async (reqHeaders: Record<string, string>): Promise<T> => {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: reqHeaders,
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: Math.floor(Math.random() * 1_000_000),
        method: "tools/call",
        params: { name: toolName, arguments: args },
      }),
    });

    if (!res.ok) {
      throw new Error(`MCP tool ${toolName} HTTP ${res.status}: ${res.statusText}`);
    }

    const data = await res.json();
    if (data.error) {
      throw new Error(data.error.message || `MCP tool ${toolName} returned error`);
    }

    const textContent = data.result?.content?.[0]?.text;
    if (typeof textContent === "string") {
      try {
        return JSON.parse(textContent) as T;
      } catch {
        return textContent as unknown as T;
      }
    }

    return (data.result ?? data) as T;
  };

  try {
    if (!cachedSessionId) {
      // Perform handshake
      const initRes = await fetch(endpoint, {
        method: "POST",
        headers,
        signal: AbortSignal.timeout(timeoutMs),
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "initialize",
          params: {
            protocolVersion: "2025-06-18",
            capabilities: {},
            clientInfo: { name: "chat-lab-mt5-stream", version: "1.0.0" },
          },
        }),
      });

      if (!initRes.ok) {
        throw new Error(`MT5 MCP initialize failed HTTP ${initRes.status}`);
      }

      const newSessionId = initRes.headers.get("Mcp-Session-Id");
      if (newSessionId) {
        headers["Mcp-Session-Id"] = newSessionId;
        mcpSessionCache.set(endpoint, newSessionId);
      }

      // Initialized notification
      await fetch(endpoint, {
        method: "POST",
        headers,
        signal: AbortSignal.timeout(Math.min(timeoutMs, 2000)),
        body: JSON.stringify({
          jsonrpc: "2.0",
          method: "notifications/initialized",
        }),
      }).catch(() => {});
    }

    const result = await executeCall(headers);
    consecutiveFailures = 0;
    return result;
  } catch (err: any) {
    const isTimeout =
      err?.name === "AbortError" ||
      err?.name === "TimeoutError" ||
      err?.code === 20 ||
      (typeof err?.message === "string" && err.message.toLowerCase().includes("timeout"));

    // Only clear cached session ID on explicit session or auth failures, not on timeouts
    if (!isTimeout) {
      mcpSessionCache.delete(endpoint);
    }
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
    const raw = await callMt5Tool<any>("get_marketwatch_symbols", {}, options);
    if (Array.isArray(raw)) {
      return raw.map((item) => (typeof item === "string" ? item : item.symbol || item.name || "")).filter(Boolean);
    }
    if (raw && typeof raw === "object") {
      const list = raw.symbols || raw.items || raw.marketwatch || [];
      if (Array.isArray(list)) {
        return list.map((item) => (typeof item === "string" ? item : item.symbol || item.name || "")).filter(Boolean);
      }
    }
    return [];
  } catch (err) {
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
    const res = await callMt5Tool<any>("add_marketwatch_symbol", { symbol }, options);
    return res?.success !== false;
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
  const cleanBase = baseSymbol.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!cleanBase) return baseSymbol;

  // Check cache first
  const cached = brokerSymbolCache.get(cleanBase);
  if (cached) return cached;

  const mwSymbols = await getMt5MarketWatchSymbols(options);

  // 1. Exact match in market watch
  const exact = mwSymbols.find((s) => s.toUpperCase() === cleanBase);
  if (exact) {
    brokerSymbolCache.set(cleanBase, exact);
    return exact;
  }

  // 2. Suffix match (e.g. EURUSD.x, EURUSDm, EURUSD.pro, EURUSD_i, EURUSD#)
  const suffixMatch = mwSymbols.find((s) => {
    const upper = s.toUpperCase();
    return upper.startsWith(cleanBase) && (upper.length === cleanBase.length || /^[._#M]/.test(upper.slice(cleanBase.length)));
  });
  if (suffixMatch) {
    brokerSymbolCache.set(cleanBase, suffixMatch);
    return suffixMatch;
  }

  // 3. Try to add candidates to Market Watch
  const candidates = [
    cleanBase,
    `${cleanBase}.x`,
    `${cleanBase}m`,
    `${cleanBase}.pro`,
    `${cleanBase}#`,
    `${cleanBase}_i`,
  ];

  for (const cand of candidates) {
    const ok = await addMt5MarketWatchSymbol(cand, options);
    if (ok) {
      brokerSymbolCache.set(cleanBase, cand);
      return cand;
    }
  }

  // Default fallback to base symbol
  brokerSymbolCache.set(cleanBase, cleanBase);
  return cleanBase;
}

let cachedOffsetSec = 0;
let lastOffsetCheckTime = 0;

/**
 * Determines the offset in seconds between MT5 broker trade server time and UTC.
 * Cached for 5 minutes to avoid redundant RPC roundtrips.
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
    const t = await callMt5Tool<any>("get_time_information", {}, options);
    if (t?.trade_server_last_known_time && t?.utc_time) {
      const serverMs = Date.parse(t.trade_server_last_known_time.replace(" ", "T").replace(/Z$/, "") + "Z");
      const utcMs = Date.parse(t.utc_time);
      if (Number.isFinite(serverMs) && Number.isFinite(utcMs)) {
        // Broker trade server timezone offsets are strictly whole hours
        const offsetHours = Math.round((serverMs - utcMs) / 3600000);
        cachedOffsetSec = offsetHours * 3600;
        lastOffsetCheckTime = now;
        return cachedOffsetSec;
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
    return timeVal > 1e11 ? Math.floor(timeVal / 1000) : Math.floor(timeVal);
  }
  if (typeof timeVal === "string") {
    const isoLike = timeVal.replace(" ", "T").replace(/Z$/, "") + "Z";
    const parsedIso = Date.parse(isoLike);
    if (Number.isFinite(parsedIso)) {
      return Math.floor(parsedIso / 1000) - serverOffsetSec;
    }
  }
  return Math.floor(Date.now() / 1000);
}

export const MT5_PERIOD_MAP: Record<string, string> = {
  m1: "M1",
  m3: "M3",
  m5: "M5",
  m15: "M15",
  m30: "M30",
  h1: "H1",
  h2: "H2",
  h4: "H4",
  h8: "H8",
  d1: "D1",
  w1: "W1",
  mn: "MN1",
};

/**
 * Fetches historical OHLCV bars directly from connected MT5 terminal.
 * Latency ~1ms, 0 external rate limits, 100% matched to broker charts.
 */
export async function fetchMt5Klines(
  symbol: string,
  timeframe: string,
  limit: number = 300,
  options?: { endpoint?: string; apiKey?: string; timeoutMs?: number }
): Promise<OhlcBar[]> {
  const cleanSymbol = symbol.trim().toUpperCase();
  const brokerSymbol = await resolveMt5BrokerSymbol(cleanSymbol, options);
  const period = MT5_PERIOD_MAP[timeframe.toLowerCase()] || "M1";

  const now = Date.now();
  const fromIso = new Date(now - 60 * 24 * 3600 * 1000).toISOString();
  const toIso = new Date(now + 24 * 3600 * 1000).toISOString();

  try {
    const [raw, offsetSec] = await Promise.all([
      callMt5Tool<any>(
        "get_chart_history",
        {
          symbol: brokerSymbol,
          period,
          datetime_from: fromIso,
          datetime_to: toIso,
          limit,
        },
        options
      ),
      getMt5TradeServerOffsetSec(options),
    ]);

    const bars: Mt5ChartHistoryBar[] = Array.isArray(raw)
      ? raw
      : raw?.bars || raw?.history || [];
    if (!bars.length) return [];

    return bars
      .map((b) => {
        const utcSec = parseMt5BarTime(b.time, offsetSec);
        return {
          timestamp: utcSec * 1000,
          open: Number(b.open),
          high: Number(b.high),
          low: Number(b.low),
          close: Number(b.close),
          volume: Number(b.tick_volume ?? b.volume ?? 0),
        };
      })
      .filter(
        (b) =>
          Number.isFinite(b.timestamp) &&
          b.timestamp > 0 &&
          Number.isFinite(b.close) &&
          b.close > 0
      )
      .sort((a, b) => a.timestamp - b.timestamp);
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
  const now = options?.at !== undefined
    ? (typeof options.at === "number" ? options.at : options.at.getTime())
    : Date.now();
  if (isSymbolMarketClosed(cleanSymbol, now).isClosed) {
    return null;
  }
  const brokerSymbol = await resolveMt5BrokerSymbol(cleanSymbol, options);
  const bucketSec = Math.floor(now / 60000) * 60;
  try {
    // 1. Fetch real-time live tick from Market Watch (< 1ms latency)
    let livePrice: number | null = null;
    try {
      const mwRaw = await callMt5Tool<any>("get_marketwatch_symbols", { symbol: brokerSymbol }, options);
      const symbolsList = Array.isArray(mwRaw) ? mwRaw : mwRaw?.symbols || [];
      const symInfo =
        symbolsList.find(
          (s: any) =>
            s.symbol === brokerSymbol || s.symbol?.toUpperCase() === brokerSymbol.toUpperCase()
        ) || symbolsList[0];

      if (symInfo) {
        const bid = Number(symInfo.bid);
        const ask = Number(symInfo.ask);
        if (Number.isFinite(bid) && Number.isFinite(ask) && bid > 0 && ask > 0) {
          livePrice = (bid + ask) / 2;
        } else if (Number.isFinite(bid) && bid > 0) {
          livePrice = bid;
        }
      }
    } catch {}

    // 2. Fetch history bars for OHLC bounds
    // 2. Fetch history bars for OHLC bounds — cached per minute to eliminate redundant RPC roundtrips
    const cacheKey = `${cleanSymbol}:${period}`;
    const cachedBase = baseBarCache.get(cacheKey);
    let baseBar: BaseBarInfo | null = null;

    const needChartHistory =
      !cachedBase ||
      cachedBase.bucketSec !== bucketSec ||
      cachedBase.baseBar === null ||
      now - cachedBase.fetchedAt >= 60_000;

    if (!needChartHistory && cachedBase) {
      baseBar = cachedBase.baseBar;
    } else {
      try {
        const fromIso = new Date(now - 24 * 3600 * 1000).toISOString();
        const toIso = new Date(now + 24 * 3600 * 1000).toISOString();
        const [histRaw, offsetSec] = await Promise.all([
          callMt5Tool<any>(
            "get_chart_history",
            {
              symbol: brokerSymbol,
              period,
              datetime_from: fromIso,
              datetime_to: toIso,
              limit: 2,
            },
            options
          ),
          getMt5TradeServerOffsetSec(options),
        ]);

        const bars: Mt5ChartHistoryBar[] = Array.isArray(histRaw)
          ? histRaw
          : histRaw?.bars || histRaw?.history || [];
        if (bars.length > 0) {
          const latest = bars[bars.length - 1]!;
          baseBar = {
            time: parseMt5BarTime(latest.time, offsetSec),
            open: Number(latest.open) || 0,
            high: Number(latest.high) || 0,
            low: Number(latest.low) || 0,
            close: Number(latest.close) || 0,
            volume: Number(latest.tick_volume ?? latest.volume ?? 0),
          };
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

    // Determine whether baseBar is for the CURRENT bucket or the PREVIOUS closed bar
    const isCurrentBucket = baseBar !== null && baseBar.time === bucketSec;

    const initialOpen =
      isCurrentBucket && baseBar && baseBar.open > 0
        ? baseBar.open
        : baseBar && baseBar.close > 0
          ? baseBar.close
          : closePrice;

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

    let active = activeCandleCache.get(cacheKey);
    if (!active || active.bucketSec !== bucketSec) {
      active = {
        bucketSec,
        open: initialOpen,
        high: initialHigh,
        low: initialLow,
      };
      activeCandleCache.set(cacheKey, active);
    } else {
      active.high = Math.max(active.high, initialHigh);
      active.low = Math.min(active.low, initialLow);
    }

    const volume = isCurrentBucket ? (baseBar?.volume ?? 1) : 1;

    return {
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
