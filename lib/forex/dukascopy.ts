import {
  getHistoricalRates,
  type JsonItem,
} from "dukascopy-node";

import type { OhlcBar } from "./analyze";
import {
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
import { fetchGateTradfiSeries } from "./gate-tradfi";
import {
  FOREX_PAIRS,
  resolveForexSymbol,
  supportedPairsHelp,
} from "./instruments";
import { resolveServerDataSource } from "./resolve-source";
import type { ForexSeriesResult, ForexTimeframe } from "./series-types";

export type { ForexSeriesResult, ForexTimeframe } from "./series-types";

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
  priceType: string;
  maxChartBars: number;
}) {
  const normFrom = normalizeBucketTime(new Date(opts.fromIso), opts.timeframe);
  const normTo = normalizeBucketTime(new Date(opts.toIso), "m5");
  return [
    "duka",
    opts.instrument,
    opts.timeframe,
    normFrom,
    normTo,
    opts.priceType,
    `mcb${opts.maxChartBars}`,
    "v3",
  ].join(":");
}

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

export type FetchForexSeriesOptions = {
  symbol: string;
  timeframe?: ForexTimeframe;
  /** Prefer this over lookbackDays when user gives an explicit start date */
  fromDate?: string;
  toDate?: string;
  lookbackDays?: number;
  priceType?: "bid" | "ask";
  bypassCache?: boolean;
  /**
   * Max OHLC points returned in `bars` (chart payload).
   * Full series always kept in `fullBars` for indicators.
   * Default 120 (chat tools); desk analyze uses ~1000.
   */
  maxChartBars?: number;
  /**
   * Override market data provider. When omitted, callers should pass
   * the user preference (desk prefs) or DEFAULT_FOREX_DATA_SOURCE.
   */
  source?: ForexDataSource;
};

export async function fetchDukascopySeries(
  options: FetchForexSeriesOptions,
): Promise<ForexSeriesResult | { error: string }> {
  const symbol = resolveForexSymbol(options.symbol);
  if (!symbol) {
    return {
      error: `Cặp không hỗ trợ: “${options.symbol}”. Hỗ trợ: ${supportedPairsHelp()}.`,
    };
  }

  const meta = FOREX_PAIRS[symbol];
  const timeframe: ForexTimeframe = options.timeframe ?? "h1";
  const priceType = options.priceType ?? "bid";
  const maxChartBars = Math.min(
    Math.max(options.maxChartBars ?? 120, 20),
    2000,
  );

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

  const fromIso = from.toISOString();
  const toIso = to.toISOString();

  const key = cacheKey({
    instrument: meta.instrument,
    timeframe,
    fromIso,
    toIso,
    priceType,
    maxChartBars,
  });

  if (!options.bypassCache) {
    const hit = cacheGet<ForexSeriesResult>(key);
    if (hit) {
      return { ...hit, cached: true, source: "dukascopy" };
    }
  }

  try {
    const fromM5 = new Date(to.getTime() - 2 * 24 * 60 * 60 * 1000);
    const needM5 = timeframe !== "m5";

    const fetchMain = getHistoricalRates({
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

    const fetchM5 = needM5
      ? getHistoricalRates({
          instrument: meta.instrument,
          dates: { from: fromM5, to },
          timeframe: "m5",
          format: "json",
          priceType,
          volumes: true,
          useCache: true,
          cacheFolderPath: ".cache/dukascopy-raw",
          batchSize: 15,
          pauseBetweenBatchesMs: 50,
          retryCount: 2,
        }).catch(() => [])
      : Promise.resolve([]);

    const [rawMain, rawM5] = await Promise.all([fetchMain, fetchM5]);

    if (!Array.isArray(rawMain) || rawMain.length === 0) {
      return {
        error: `Không có dữ liệu ${symbol} (${timeframe}, ${fromIso.slice(0, 10)}→${toIso.slice(0, 10)}).`,
      };
    }

    let bars = toBars(rawMain as JsonItem[]);
    if (needM5 && Array.isArray(rawM5) && rawM5.length > 0) {
      const m5Bars = toBars(rawM5 as JsonItem[]);
      bars = mergeM5IntoSeries(bars, m5Bars, periodMsForTimeframe(timeframe));
    }

    const result = buildSeriesResultFromBars({
      symbol,
      instrument: meta.instrument,
      timeframe,
      fromIso,
      toIso,
      bars,
      maxChartBars,
      source: "dukascopy",
    });

    if ("error" in result) return result;

    cacheSet(key, result, ttlForTimeframe(timeframe));
    return result;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { error: `Dukascopy lỗi khi lấy ${symbol}: ${message}` };
  }
}

/**
 * Unified market series fetch. Dispatches to Dukascopy or Gate TradFi.
 * When `source` is omitted, uses desk preference (SQLite) then Dukascopy.
 */
export async function fetchForexSeries(
  options: FetchForexSeriesOptions,
): Promise<ForexSeriesResult | { error: string }> {
  const source = options.source ?? resolveServerDataSource();
  if (source === "gate") {
    return fetchGateTradfiSeries(options);
  }
  return fetchDukascopySeries(options);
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
