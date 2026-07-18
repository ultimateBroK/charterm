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
  "m15" | "m30" | "h1" | "h4" | "d1"
>;

export type ForexSeriesResult = {
  symbol: ForexSymbol;
  label: string;
  instrument: string;
  timeframe: ForexTimeframe;
  from: string;
  to: string;
  bars: OhlcBar[];
  analysis: ForexAnalysis;
  cached?: boolean;
};

const TIMEFRAME_MS: Record<ForexTimeframe, number> = {
  m15: 15 * 60 * 1000,
  m30: 30 * 60 * 1000,
  h1: 60 * 60 * 1000,
  h4: 4 * 60 * 60 * 1000,
  d1: 24 * 60 * 60 * 1000,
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

function cacheKey(opts: {
  instrument: string;
  timeframe: string;
  lookbackDays: number;
  priceType: string;
}) {
  // Bucket "to" by hour so cache hits across requests in the same hour
  const hourBucket = new Date().toISOString().slice(0, 13);
  return [
    opts.instrument,
    opts.timeframe,
    opts.lookbackDays,
    opts.priceType,
    hourBucket,
  ].join(":");
}

export async function fetchForexSeries(options: {
  symbol: string;
  timeframe?: ForexTimeframe;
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
  const lookbackDays = Math.min(Math.max(options.lookbackDays ?? 7, 1), 90);
  const priceType = options.priceType ?? "bid";
  const to = new Date();
  const from = new Date(to.getTime() - lookbackDays * 24 * 60 * 60 * 1000);

  const key = cacheKey({
    instrument: meta.instrument,
    timeframe,
    lookbackDays,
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
        error: `Không có dữ liệu ${symbol} (${timeframe}, ${lookbackDays}d). Thị trường có thể đóng cửa hoặc range quá hẹp.`,
      };
    }

    const bars = toBars(raw as JsonItem[]);
    if (bars.length === 0) {
      return { error: `Dữ liệu ${symbol} rỗng sau khi chuẩn hoá OHLC.` };
    }

    // Cap points for chart UI (candles stay readable)
    const maxPoints = 120;
    const step = Math.max(1, Math.ceil(bars.length / maxPoints));
    const sampled =
      step === 1
        ? bars
        : bars.filter((_, i) => i % step === 0 || i === bars.length - 1);

    const analysis = analyzeBars(sampled);
    if (!analysis) {
      return { error: `Không phân tích được ${symbol}.` };
    }

    const decimals = meta.decimals;
    const roundedBars = sampled.map((b) => ({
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
      from: from.toISOString(),
      to: to.toISOString(),
      bars: roundedBars,
      analysis: {
        ...analysis,
        last: formatPrice(analysis.last, decimals),
        open: formatPrice(analysis.open, decimals),
        high: formatPrice(analysis.high, decimals),
        low: formatPrice(analysis.low, decimals),
        sma: formatPrice(analysis.sma, decimals),
        change: formatPrice(analysis.change, decimals),
        changePct: formatPrice(analysis.changePct, 3),
        range: formatPrice(analysis.range, decimals),
        rangePct: formatPrice(analysis.rangePct, 3),
        volatilityPct: formatPrice(analysis.volatilityPct, 3),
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
  if (TIMEFRAME_MS[timeframe] >= 60 * 60 * 1000) {
    return `${mm}-${dd} ${hh}:${mi}`;
  }
  return `${hh}:${mi}`;
}
