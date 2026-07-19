import {
  getHistoricalRates,
  type JsonItem,
  type TimeframeType,
} from "dukascopy-node";

import {
  analyzeBars,
  formatPrice,
  type ForexAnalysis,
  type OhlcBar,
} from "./analyze";
import { cacheGet, cacheSet, ttlForTimeframe } from "./cache";
import {
  FOREX_PAIRS,
  resolveForexSymbol,
  supportedPairsHelp,
  type ForexSymbol,
} from "./instruments";

export type ForexTimeframe = Extract<
  TimeframeType,
  "m5" | "m15" | "m30" | "h1" | "h4" | "d1"
>;

export type ForexSeriesResult = {
  symbol: ForexSymbol;
  label: string;
  instrument: string;
  timeframe: ForexTimeframe;
  from: string;
  to: string;
  /** Sampled bars for chart rendering (≤ ~120) */
  bars: OhlcBar[];
  /**
   * Full OHLC series for indicators/SMC (server-side only — do not stream raw to model).
   * May be omitted on cache hits from older cache entries.
   */
  fullBars?: OhlcBar[];
  /** Full unsampled bars for analysis (may equal bars) */
  analysisBars: number;
  analysis: ForexAnalysis;
  cached?: boolean;
};

function toBars(items: JsonItem[]): OhlcBar[] {
  return items
    .filter(
      (b) =>
        typeof b.timestamp === "number" &&
        typeof b.open === "number" &&
        typeof b.high === "number" &&
        typeof b.low === "number" &&
        typeof b.close === "number",
    )
    .map((b) => ({
      timestamp: b.timestamp,
      open: b.open,
      high: b.high,
      low: b.low,
      close: b.close,
      volume: typeof b.volume === "number" ? b.volume : undefined,
    }))
    .sort((a, b) => a.timestamp - b.timestamp);
}

function parseDateInput(value: string, endOfDay = false): Date | null {
  const raw = value.trim();
  if (!raw) return null;
  // YYYY-MM-DD or full ISO
  const d = new Date(raw.length <= 10 ? `${raw}T${endOfDay ? "23:59:59" : "00:00:00"}.000Z` : raw);
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

function cacheKey(opts: {
  instrument: string;
  timeframe: string;
  fromIso: string;
  toIso: string;
  priceType: string;
}) {
  const hourBucket = new Date().toISOString().slice(0, 13);
  return [
    opts.instrument,
    opts.timeframe,
    opts.fromIso.slice(0, 13),
    opts.toIso.slice(0, 13),
    opts.priceType,
    hourBucket,
  ].join(":");
}

export async function fetchForexSeries(options: {
  symbol: string;
  timeframe?: ForexTimeframe;
  /** Prefer this over lookbackDays when user gives an explicit start date */
  fromDate?: string;
  toDate?: string;
  lookbackDays?: number;
  priceType?: "bid" | "ask";
  bypassCache?: boolean;
}): Promise<ForexSeriesResult | { error: string }> {
  const symbol = resolveForexSymbol(options.symbol);
  if (!symbol) {
    return {
      error: `Cặp không hỗ trợ: “${options.symbol}”. Hỗ trợ: ${supportedPairsHelp()}.`,
    };
  }

  const meta = FOREX_PAIRS[symbol];
  const timeframe: ForexTimeframe = options.timeframe ?? "h1";
  const priceType = options.priceType ?? "bid";

  const to =
    (options.toDate && parseDateInput(options.toDate, true)) || new Date();
  let from: Date;
  if (options.fromDate) {
    const parsed = parseDateInput(options.fromDate, false);
    if (!parsed) {
      return { error: `fromDate không hợp lệ: “${options.fromDate}”. Dùng YYYY-MM-DD.` };
    }
    from = parsed;
  } else {
    const lookbackDays = Math.min(Math.max(options.lookbackDays ?? 7, 1), 90);
    from = new Date(to.getTime() - lookbackDays * 24 * 60 * 60 * 1000);
  }

  if (from.getTime() >= to.getTime()) {
    return { error: "fromDate phải trước toDate." };
  }

  // Cap range: m5 is dense — keep short windows
  const maxDays =
    timeframe === "m5" ? 7 : timeframe === "m15" || timeframe === "m30" ? 30 : 90;
  const maxSpanMs = maxDays * 24 * 60 * 60 * 1000;
  if (to.getTime() - from.getTime() > maxSpanMs) {
    from = new Date(to.getTime() - maxSpanMs);
  }

  const fromIso = from.toISOString();
  const toIso = to.toISOString();

  const key = cacheKey({
    instrument: meta.instrument,
    timeframe,
    fromIso,
    toIso,
    priceType,
  });

  if (!options.bypassCache) {
    const hit = cacheGet<ForexSeriesResult>(key);
    if (hit) {
      return { ...hit, cached: true };
    }
  }

  try {
    const raw = await getHistoricalRates({
      instrument: meta.instrument,
      dates: { from, to },
      timeframe,
      format: "json",
      priceType,
      volumes: true,
      useCache: true,
      cacheFolderPath: ".cache/dukascopy-raw",
      batchSize: 15,
      pauseBetweenBatchesMs: 50,
      retryCount: 2,
    });

    if (!Array.isArray(raw) || raw.length === 0) {
      return {
        error: `Không có dữ liệu ${symbol} (${timeframe}, ${fromIso.slice(0, 10)}→${toIso.slice(0, 10)}).`,
      };
    }

    const bars = toBars(raw as JsonItem[]);
    if (bars.length === 0) {
      return { error: `Dữ liệu ${symbol} rỗng sau khi chuẩn hoá OHLC.` };
    }

    // Analyze on FULL series; sample only for chart rendering
    const analysisFull = analyzeBars(bars);
    if (!analysisFull) {
      return { error: `Không phân tích được ${symbol}.` };
    }

    const maxPoints = 120;
    const step = Math.max(1, Math.ceil(bars.length / maxPoints));
    const sampled =
      step === 1
        ? bars
        : bars.filter((_, i) => i % step === 0 || i === bars.length - 1);

    const decimals = meta.decimals;
    const roundedBars = sampled.map((b) => ({
      ...b,
      open: formatPrice(b.open, decimals),
      high: formatPrice(b.high, decimals),
      low: formatPrice(b.low, decimals),
      close: formatPrice(b.close, decimals),
    }));

    const fullRounded = bars.map((b) => ({
      ...b,
      open: formatPrice(b.open, decimals),
      high: formatPrice(b.high, decimals),
      low: formatPrice(b.low, decimals),
      close: formatPrice(b.close, decimals),
    }));

    const result: ForexSeriesResult = {
      symbol,
      label: meta.label,
      instrument: meta.instrument,
      timeframe,
      from: fromIso,
      to: toIso,
      bars: roundedBars,
      fullBars: fullRounded,
      analysisBars: bars.length,
      analysis: {
        ...analysisFull,
        last: formatPrice(analysisFull.last, decimals),
        open: formatPrice(analysisFull.open, decimals),
        high: formatPrice(analysisFull.high, decimals),
        low: formatPrice(analysisFull.low, decimals),
        sma: formatPrice(analysisFull.sma, decimals),
        change: formatPrice(analysisFull.change, decimals),
        changePct: formatPrice(analysisFull.changePct, 3),
        range: formatPrice(analysisFull.range, decimals),
        rangePct: formatPrice(analysisFull.rangePct, 3),
        volatilityPct: formatPrice(analysisFull.volatilityPct, 3),
      },
      cached: false,
    };

    cacheSet(key, result, ttlForTimeframe(timeframe));
    return result;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { error: `Dukascopy lỗi khi lấy ${symbol}: ${message}` };
  }
}

export function formatBarLabel(
  timestamp: number,
  timeframe: ForexTimeframe,
): string {
  const d = new Date(timestamp);
  if (timeframe === "d1") {
    return d.toISOString().slice(5, 10);
  }
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mi = String(d.getUTCMinutes()).padStart(2, "0");
  if (timeframe === "h1" || timeframe === "h4") {
    return `${mm}-${dd} ${hh}:${mi}`;
  }
  return `${mm}-${dd} ${hh}:${mi}`;
}
