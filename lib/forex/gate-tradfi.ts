import type { OhlcBar } from "./analyze";
import {
  aggregateOhlcBars,
  buildSeriesResultFromBars,
  mergeM5IntoSeries,
} from "./build-series-result";
import {
  cacheGet,
  cacheSet,
  ttlForTimeframe,
  normalizeBucketTime,
  periodMsForTimeframe,
} from "./cache";
import type { ForexDataSource } from "./data-source";
import {
  FOREX_PAIRS,
  resolveForexSymbol,
  supportedPairsHelp,
  type ForexSymbol,
} from "./instruments";
import type { ForexSeriesResult, ForexTimeframe } from "./series-types";

const GATE_API_BASE = "https://api.gateio.ws/api/v4";

/** Gate TradFi native kline types (public API). */
type GateKlineType = "1m" | "15m" | "1h" | "4h" | "1d";

/** Symbols without a Gate TradFi contract (use Dukascopy instead). */
const GATE_UNSUPPORTED: ReadonlySet<ForexSymbol> = new Set(["DXY"]);

type GateKlineItem = {
  o?: string;
  h?: string;
  l?: string;
  c?: string;
  t?: number;
};

type GateApiResp<T> = {
  label?: string;
  message?: string;
  data?: T;
  timestamp?: number;
};

function gateSymbolOf(symbol: ForexSymbol): string {
  // Desk symbols already match Gate (EURUSD, XAUUSD, …)
  return symbol;
}

function mapTimeframe(tf: ForexTimeframe): {
  klineType: GateKlineType;
  /** Aggregate this many native bars into one desk bar (1 = no agg). */
  aggregateFactor: number;
  periodMs: number;
} {
  switch (tf) {
    case "m5":
      return { klineType: "1m", aggregateFactor: 5, periodMs: 5 * 60_000 };
    case "m15":
      return { klineType: "15m", aggregateFactor: 1, periodMs: 15 * 60_000 };
    case "m30":
      return { klineType: "15m", aggregateFactor: 2, periodMs: 30 * 60_000 };
    case "h1":
      return { klineType: "1h", aggregateFactor: 1, periodMs: 60 * 60_000 };
    case "h4":
      return { klineType: "4h", aggregateFactor: 1, periodMs: 4 * 60 * 60_000 };
    case "d1":
      return { klineType: "1d", aggregateFactor: 1, periodMs: 24 * 60 * 60_000 };
  }
}

function parseDateInput(value: string, endOfDay = false): Date | null {
  const raw = value.trim();
  if (!raw) return null;
  const d = new Date(
    raw.length <= 10
      ? `${raw}T${endOfDay ? "23:59:59" : "00:00:00"}.000Z`
      : raw,
  );
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

function cacheKey(opts: {
  instrument: string;
  timeframe: string;
  fromIso: string;
  toIso: string;
  maxChartBars: number;
}) {
  const normFrom = normalizeBucketTime(new Date(opts.fromIso), opts.timeframe);
  const normTo = normalizeBucketTime(new Date(opts.toIso), "m5");
  return [
    "gate",
    opts.instrument,
    opts.timeframe,
    normFrom,
    normTo,
    `mcb${opts.maxChartBars}`,
    "v3",
  ].join(":");
}

function toBars(items: GateKlineItem[]): OhlcBar[] {
  return items
    .map((item) => {
      const t = item.t;
      const o = Number(item.o);
      const h = Number(item.h);
      const l = Number(item.l);
      const c = Number(item.c);
      if (
        typeof t !== "number" ||
        !Number.isFinite(o) ||
        !Number.isFinite(h) ||
        !Number.isFinite(l) ||
        !Number.isFinite(c)
      ) {
        return null;
      }
      // Gate returns unix seconds
      const timestamp = t < 1e12 ? t * 1000 : t;
      return { timestamp, open: o, high: h, low: l, close: c } satisfies OhlcBar;
    })
    .filter((b): b is OhlcBar => b != null)
    .sort((a, b) => a.timestamp - b.timestamp);
}

async function gateGetJson<T>(path: string): Promise<T> {
  const url = `${GATE_API_BASE}${path}`;
  let lastError: Error | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) {
      await new Promise((r) => setTimeout(r, attempt * 300));
    }
    try {
      const res = await fetch(url, {
        method: "GET",
        headers: {
          Accept: "application/json",
          "User-Agent": "chat-lab-desk/1.0",
        },
        cache: "no-store",
      });
      const text = await res.text();
      let body: GateApiResp<T> | null = null;
      try {
        body = JSON.parse(text) as GateApiResp<T>;
      } catch {
        /* non-json */
      }
      if (!res.ok) {
        const msg =
          body?.message || body?.label || text.slice(0, 200) || `HTTP ${res.status}`;
        const err = new Error(`Gate TradFi ${res.status}: ${msg}`);
        if (res.status === 429 && attempt < 2) {
          lastError = err;
          continue;
        }
        throw err;
      }
      if (body?.label && body.label !== "" && body.data == null) {
        throw new Error(`Gate TradFi: ${body.message || body.label}`);
      }
      return (body?.data ?? body) as T;
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (attempt === 2) throw lastError;
    }
  }
  throw lastError || new Error("Gate TradFi request failed");
}

/**
 * Fetch Gate TradFi klines.
 * Prefer begin_time/end_time (no limit) for ranges; falls back to limit≤500.
 */
async function fetchGateKlines(options: {
  symbol: string;
  klineType: GateKlineType;
  fromSec: number;
  toSec: number;
}): Promise<GateKlineItem[]> {
  const { symbol, klineType, fromSec, toSec } = options;
  const path =
    `/tradfi/symbols/${encodeURIComponent(symbol)}/klines` +
    `?kline_type=${klineType}` +
    `&begin_time=${fromSec}&end_time=${toSec}`;

  try {
    const data = await gateGetJson<{ list?: GateKlineItem[] }>(path);
    return Array.isArray(data?.list) ? data.list : [];
  } catch {
    // Fallback: recent bars by limit (max 500)
    const spanSec = Math.max(0, toSec - fromSec);
    const barSec =
      klineType === "1m"
        ? 60
        : klineType === "15m"
          ? 900
          : klineType === "1h"
            ? 3600
            : klineType === "4h"
              ? 14400
              : 86400;
    const need = Math.min(500, Math.ceil(spanSec / barSec) + 5);
    const fallback =
      `/tradfi/symbols/${encodeURIComponent(symbol)}/klines` +
      `?kline_type=${klineType}&limit=${Math.max(10, need)}`;
    const data = await gateGetJson<{ list?: GateKlineItem[] }>(fallback);
    const list = Array.isArray(data?.list) ? data.list : [];
    const fromMs = fromSec * 1000;
    const toMs = toSec * 1000;
    return list.filter((item) => {
      const t = typeof item.t === "number" ? (item.t < 1e12 ? item.t * 1000 : item.t) : 0;
      return t >= fromMs && t <= toMs;
    });
  }
}

export async function fetchGateTradfiSeries(options: {
  symbol: string;
  timeframe?: ForexTimeframe;
  fromDate?: string;
  toDate?: string;
  lookbackDays?: number;
  priceType?: "bid" | "ask";
  bypassCache?: boolean;
  maxChartBars?: number;
}): Promise<ForexSeriesResult | { error: string }> {
  const source: ForexDataSource = "gate";
  const symbol = resolveForexSymbol(options.symbol);
  if (!symbol) {
    return {
      error: `Cặp không hỗ trợ: “${options.symbol}”. Hỗ trợ: ${supportedPairsHelp()}.`,
    };
  }

  if (GATE_UNSUPPORTED.has(symbol)) {
    return {
      error: `${symbol} không có trên Gate TradFi. Chọn nguồn Dukascopy hoặc bỏ symbol này.`,
    };
  }

  const meta = FOREX_PAIRS[symbol];
  const timeframe: ForexTimeframe = options.timeframe ?? "h1";
  const maxChartBars = Math.min(Math.max(options.maxChartBars ?? 120, 20), 2000);
  const { klineType, aggregateFactor, periodMs } = mapTimeframe(timeframe);

  const to =
    (options.toDate && parseDateInput(options.toDate, true)) || new Date();
  let from: Date;
  if (options.fromDate) {
    const parsed = parseDateInput(options.fromDate, false);
    if (!parsed) {
      return {
        error: `fromDate không hợp lệ: “${options.fromDate}”. Dùng YYYY-MM-DD.`,
      };
    }
    from = parsed;
  } else {
    const lookbackCap =
      timeframe === "m5" ? 7 : timeframe === "d1" ? 500 : 120;
    const lookbackDays = Math.min(
      Math.max(options.lookbackDays ?? 7, 1),
      lookbackCap,
    );
    from = new Date(to.getTime() - lookbackDays * 24 * 60 * 60 * 1000);
  }

  if (from.getTime() >= to.getTime()) {
    return { error: "fromDate phải trước toDate." };
  }

  const maxDays =
    timeframe === "m5"
      ? 7
      : timeframe === "m15" || timeframe === "m30"
        ? 45
        : timeframe === "d1"
          ? 500
          : 120;
  const maxSpanMs = maxDays * 24 * 60 * 60 * 1000;
  if (to.getTime() - from.getTime() > maxSpanMs) {
    from = new Date(to.getTime() - maxSpanMs);
  }

  // Extra lookback when aggregating so first buckets are complete
  if (aggregateFactor > 1) {
    from = new Date(from.getTime() - periodMs * aggregateFactor);
  }

  const fromIso = from.toISOString();
  const toIso = to.toISOString();
  const instrument = gateSymbolOf(symbol);

  const key = cacheKey({
    instrument,
    timeframe,
    fromIso,
    toIso,
    maxChartBars,
  });

  if (!options.bypassCache) {
    const hit = cacheGet<ForexSeriesResult>(key);
    if (hit) return { ...hit, cached: true, source };
  }

  try {
    const needM5 = timeframe !== "m5";
    const fetchMain = fetchGateKlines({
      symbol: instrument,
      klineType,
      fromSec: Math.floor(from.getTime() / 1000),
      toSec: Math.floor(to.getTime() / 1000),
    });

    const fetchM5 = needM5
      ? fetchGateKlines({
          symbol: instrument,
          klineType: "15m",
          fromSec: Math.floor(Math.max(from.getTime(), to.getTime() - 2 * 24 * 60 * 60 * 1000) / 1000),
          toSec: Math.floor(to.getTime() / 1000),
        }).catch(() => [])
      : Promise.resolve([]);

    const [rawMain, rawM5] = await Promise.all([fetchMain, fetchM5]);

    let bars = toBars(rawMain);
    if (aggregateFactor > 1) {
      bars = aggregateOhlcBars(bars, periodMs);
    }

    if (needM5 && Array.isArray(rawM5) && rawM5.length > 0) {
      const m5Bars = toBars(rawM5);
      bars = mergeM5IntoSeries(bars, m5Bars, periodMsForTimeframe(timeframe));
    }

    // Clip to requested window after aggregation
    const fromMs = new Date(fromIso).getTime();
    const toMs = new Date(toIso).getTime();
    bars = bars.filter((b) => b.timestamp >= fromMs && b.timestamp <= toMs);

    // Live patch: Ensure open candle for current bucket contains up-to-the-minute price
    try {
      const liveTicker = await fetchGateTradfiTicker(symbol);
      if (!("error" in liveTicker) && typeof liveTicker.last === "number" && Number.isFinite(liveTicker.last)) {
        const livePrice = liveTicker.last;
        const curPeriodMs = periodMsForTimeframe(timeframe);
        const currentBucket = Math.floor(Date.now() / curPeriodMs) * curPeriodMs;
        if (bars.length > 0) {
          const lastBar = bars[bars.length - 1]!;
          if (lastBar.timestamp < currentBucket) {
            bars.push({
              timestamp: currentBucket,
              open: lastBar.close,
              high: Math.max(lastBar.close, livePrice),
              low: Math.min(lastBar.close, livePrice),
              close: livePrice,
            });
          } else if (lastBar.timestamp === currentBucket) {
            lastBar.high = Math.max(lastBar.high, livePrice);
            lastBar.low = Math.min(lastBar.low, livePrice);
            lastBar.close = livePrice;
          }
        }
      }
    } catch {
      /* ignore ticker patch error */
    }

    if (bars.length === 0) {
      return {
        error: `Gate TradFi: không có nến ${symbol} (${timeframe}, ${fromIso.slice(0, 10)}→${toIso.slice(0, 10)}).`,
      };
    }

    const result = buildSeriesResultFromBars({
      symbol,
      instrument,
      timeframe,
      fromIso,
      toIso,
      bars,
      maxChartBars,
      source,
    });

    if ("error" in result) return result;

    cacheSet(key, result, ttlForTimeframe(timeframe));
    return result;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { error: `Gate TradFi lỗi khi lấy ${symbol}: ${message}` };
  }
}

/** Live ticker (last / bid / ask) — optional for snapshot enrichment. */
export async function fetchGateTradfiTicker(symbol: string): Promise<
  | {
      last: number;
      bid?: number;
      ask?: number;
      status?: string;
    }
  | { error: string }
> {
  const resolved = resolveForexSymbol(symbol);
  if (!resolved) return { error: `Cặp không hỗ trợ: ${symbol}` };
  if (GATE_UNSUPPORTED.has(resolved)) {
    return { error: `${resolved} không có trên Gate TradFi` };
  }
  try {
    const data = await gateGetJson<{
      last_price?: string;
      bid_price?: string;
      ask_price?: string;
      status?: string;
    }>(`/tradfi/symbols/${encodeURIComponent(resolved)}/tickers`);
    const last = Number(data.last_price);
    if (!Number.isFinite(last)) {
      return { error: `Gate ticker rỗng cho ${resolved}` };
    }
    return {
      last,
      bid: Number(data.bid_price) || undefined,
      ask: Number(data.ask_price) || undefined,
      status: data.status,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { error: message };
  }
}
