/**
 * Official MetaTrader MarketData MCP client.
 *
 * Talks to MetaQuotes' public market-data MCP server at
 * `https://www.metatrader.com/mcp` (SSE transport, stateless JSON-RPC over
 * POST — each request is answered by one SSE `data:` frame; no session id).
 *
 * Verified 2026-08 with an `mq-…` API key:
 *   - serverInfo: MarketData 1.0.0 ("Use tools from this server to query
 *     public MetaTrader market data.")
 *   - tools: marketdata_symbol_history (1h/4h/1d OHLCV bars),
 *     marketdata_symbol_get (quote + profile), marketdata_symbol_news,
 *     marketdata_symbol_holdings, marketdata_symbol_income_statement.
 *
 * Used as a FALLBACK price source for Telegram position charts when Gate
 * TradFi does not carry the MT5 symbol (exotic pairs, indices, …).
 * Server-only module (fetch-based, no node:fs — safe for API routes).
 */
import type { OhlcBar } from "@/lib/forex/analyze";
import { sanitizeOhlcValues } from "@/lib/forex/candle";

export const MT_MARKETDATA_MCP_URL = "https://www.metatrader.com/mcp";

export type MtMarketDataTimeframe = "1h" | "4h" | "1d";

export type MtMarketDataQuote = {
  symbol: string;
  last: number;
  digits: number;
  lastDate?: string;
  todaysOpen?: number;
  todaysHigh?: number;
  todaysLow?: number;
  sector?: string;
  subcat?: string;
};

export type MtMarketDataBar = {
  time: string; // ISO UTC, e.g. "2026-08-10T01:00:00.0000000Z"
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

// SSE frame parsing (the server answers every POST with one or more
// `event: message` / `data: {json}` frames).
export function parseMtSseFrames(chunk: string | Uint8Array): unknown[] {
  const text =
    typeof chunk === "string" ? chunk : Buffer.from(chunk).toString("utf-8");
  const events: unknown[] = [];
  for (const raw of text.split("\n\n")) {
    if (!raw.trim()) continue;
    const dataLines: string[] = [];
    for (const line of raw.split("\n")) {
      if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
    }
    if (dataLines.length === 0) continue;
    const payload = dataLines.join("\n");
    try {
      events.push(JSON.parse(payload));
    } catch {
      events.push(payload);
    }
  }
  return events;
}

type MtRpcEnvelope = {
  jsonrpc?: string;
  id?: number;
  result?: { content?: Array<{ type: string; text: string }>; isError?: boolean };
  error?: { code: number; message: string };
};

async function mtRpc(
  apiKey: string,
  method: string,
  params: Record<string, unknown>,
  timeoutMs = 20_000
): Promise<MtRpcEnvelope[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(MT_MARKETDATA_MCP_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey.trim()}`,
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method,
        params,
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`MetaTrader MCP HTTP ${res.status}: ${res.statusText}`);
    }
    const raw = await res.arrayBuffer();
    return parseMtSseFrames(new Uint8Array(raw)) as MtRpcEnvelope[];
  } finally {
    clearTimeout(timer);
  }
}

/**
 * The MarketData server answers each tools/call with ONE result whose
 * `content` array holds TWO text items sharing the same response: first a
 * human message ("Returned symbol profile for xauusd."), then the actual
 * JSON payload. Return the LAST content text of the last result frame.
 */
function envelopeResultText(envs: MtRpcEnvelope[]): string | null {
  let last: string | null = null;
  for (const env of envs) {
    if (!env || !env.result) continue;
    if (env.result.isError) {
      const text = env.result.content?.[0]?.text;
      if (text) throw new Error(`MetaTrader MCP tool error: ${text}`);
      continue;
    }
    for (const c of env.result.content ?? []) {
      if (c.text) last = c.text;
    }
  }
  return last;
}

/** Normalize a symbol to the lowercase form the MarketData server expects. */
export function normalizeMtSymbol(symbol: string): string {
  return symbol.trim().toUpperCase();
}

/**
 * Fetch OHLCV bars from the official MetaTrader MarketData MCP server.
 * `from`/`to` are ISO UTC strings; returns bars sorted ascending by time.
 * Throws on auth/tool errors; returns [] when the symbol is unknown.
 */
export async function fetchMtMarketDataKlines(
  apiKey: string,
  symbol: string,
  timeframe: MtMarketDataTimeframe,
  fromIso: string,
  toIso: string,
  timeoutMs?: number
): Promise<MtMarketDataBar[]> {
  const env = await mtRpc(
    apiKey,
    "tools/call",
    {
      name: "marketdata_symbol_history",
      arguments: {
        symbol: normalizeMtSymbol(symbol),
        timeframe,
        from: fromIso,
        to: toIso,
      },
    },
    timeoutMs
  );
  const text = envelopeResultText(env);
  if (!text) return [];
  const parsed = JSON.parse(text) as {
    bars?: MtMarketDataBar[];
    symbol?: string;
  };
  if (!Array.isArray(parsed.bars)) return [];
  return [...parsed.bars].sort(
    (a, b) => parseMtTime(a.time) - parseMtTime(b.time)
  );
}

/**
 * Parse the MarketData ISO timestamp ("2026-08-10T01:00:00.0000000Z") into
 * epoch ms. Manual parse: V8's Date.parse mishandles 7-digit fractional
 * seconds, silently shifting the hour.
 */
export function parseMtTime(s: string): number {
  const m = s.match(
    /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|[+-]\d{2}:?\d{2})?/
  );
  if (!m) return NaN;
  const [, y, mo, d, hh, mi, ss, tz] = m;
  let ms = Date.UTC(+y, +mo - 1, +d, +hh, +mi, +ss);
  if (tz && tz !== "Z") {
    const sign = tz[0] === "-" ? -1 : 1;
    const tzm = tz.match(/(\d{2}):?(\d{2})/);
    if (tzm) ms -= sign * ((+tzm[1]! * 60 + +tzm[2]!) * 60_000);
  }
  return ms;
}

/** Map MarketData bars to the desk's OhlcBar shape. */
export function toOhlcBars(bars: MtMarketDataBar[]): OhlcBar[] {
  const out: OhlcBar[] = [];
  for (const b of bars) {
    const timestamp = parseMtTime(b.time);
    if (!Number.isFinite(timestamp) || timestamp <= 0) continue;
    const clean = sanitizeOhlcValues(b.open, b.high, b.low, b.close);
    if (!clean) continue;
    out.push({
      timestamp,
      open: clean.open,
      high: clean.high,
      low: clean.low,
      close: clean.close,
    });
  }
  return out.sort((a, b) => a.timestamp - b.timestamp);
}

/** Fetch the latest quote/profile for a symbol (marketdata_symbol_get). */
export async function fetchMtMarketDataQuote(
  apiKey: string,
  symbol: string,
  timeoutMs?: number
): Promise<MtMarketDataQuote | null> {
  const env = await mtRpc(
    apiKey,
    "tools/call",
    {
      name: "marketdata_symbol_get",
      arguments: { symbol: normalizeMtSymbol(symbol) },
    },
    timeoutMs
  );
  const text = envelopeResultText(env);
  if (!text) return null;
  const parsed = JSON.parse(text) as Record<string, unknown>;
  if (!parsed || parsed.symbol === undefined && parsed.name === undefined) {
    return null;
  }
  const last = Number(parsed.last ?? NaN);
  if (!Number.isFinite(last)) return null;
  return {
    symbol: String(parsed.symbol || parsed.name || symbol).toUpperCase(),
    last,
    digits: Number(parsed.digits ?? 0),
    lastDate: parsed.last_date ? String(parsed.last_date) : undefined,
    todaysOpen: toFinite(parsed.todays_open),
    todaysHigh: toFinite(parsed.todays_high),
    todaysLow: toFinite(parsed.todays_low),
    sector: parsed.sector ? String(parsed.sector) : undefined,
    subcat: parsed.subcat ? String(parsed.subcat) : undefined,
  };
}

function toFinite(v: unknown): number | undefined {
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}
