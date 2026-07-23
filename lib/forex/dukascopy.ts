import {
  getHistoricalRates,
  type JsonItem,
} from "dukascopy-node";

import type { OhlcBar } from "./analyze";
import { buildSeriesResultFromBars } from "./build-series-result";
import {
  cacheGet,
  cacheSet,
  ttlForTimeframe,
  normalizeBucketTime,
} from "./cache";
import type { ForexDataSource } from "./data-source";
import {
  FOREX_PAIRS,
  resolveForexSymbol,
  supportedPairsHelp,
} from "./instruments";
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
    "v4",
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

/**
 * Synthesize US Dollar Index (DXY) from 6 underlying major currency pairs:
 * EURUSD (57.6%), USDJPY (13.6%), GBPUSD (11.9%), USDCAD (9.1%), USDSEK (4.2%), USDCHF (3.6%)
 */
async function fetchSyntheticDxyBars(
  timeframe: ForexTimeframe,
  from: Date,
  to: Date,
  priceType: "bid" | "ask" = "bid",
  useCache = true,
): Promise<OhlcBar[]> {
  const componentInstruments = [
    "eurusd",
    "usdjpy",
    "gbpusd",
    "usdcad",
    "usdsek",
    "usdchf",
  ] as const;

  const results = await Promise.all(
    componentInstruments.map(async (instrument) => {
      try {
        const rates = await getHistoricalRates({
          instrument,
          dates: { from, to },
          timeframe,
          format: "json",
          priceType,
          volumes: true,
          useCache,
          cacheFolderPath: ".cache/dukascopy-raw",
          retryCount: 2,
        });
        return toBars(rates as JsonItem[]);
      } catch {
        return [];
      }
    }),
  );

  const [eurusd, usdjpy, gbpusd, usdcad, usdsek, usdchf] = results;
  if (!eurusd || eurusd.length === 0) return [];

  const maps = [usdjpy, gbpusd, usdcad, usdsek, usdchf].map(
    (bars) => new Map(bars.map((b) => [b.timestamp, b])),
  );

  const synthBars: OhlcBar[] = [];
  const calc = (
    e: number,
    j: number,
    g: number,
    c: number,
    s: number,
    ch: number,
  ) =>
    50.14348112 *
    Math.pow(e, -0.576) *
    Math.pow(j, 0.136) *
    Math.pow(g, -0.119) *
    Math.pow(c, 0.091) *
    Math.pow(s, 0.042) *
    Math.pow(ch, 0.036);

  let lastJ = usdjpy[0]?.close ?? 150;
  let lastG = gbpusd[0]?.close ?? 1.25;
  let lastC = usdcad[0]?.close ?? 1.35;
  let lastS = usdsek[0]?.close ?? 10.5;
  let lastCh = usdchf[0]?.close ?? 0.9;

  for (const b0 of eurusd) {
    const ts = b0.timestamp;
    const b1 = maps[0].get(ts);
    const b2 = maps[1].get(ts);
    const b3 = maps[2].get(ts);
    const b4 = maps[3].get(ts);
    const b5 = maps[4].get(ts);

    if (b1) lastJ = b1.open;
    if (b2) lastG = b2.open;
    if (b3) lastC = b3.open;
    if (b4) lastS = b4.open;
    if (b5) lastCh = b5.open;
    const open = calc(
      b0.open,
      b1 ? b1.open : lastJ,
      b2 ? b2.open : lastG,
      b3 ? b3.open : lastC,
      b4 ? b4.open : lastS,
      b5 ? b5.open : lastCh,
    );

    if (b1) lastJ = b1.close;
    if (b2) lastG = b2.close;
    if (b3) lastC = b3.close;
    if (b4) lastS = b4.close;
    if (b5) lastCh = b5.close;
    const close = calc(
      b0.close,
      b1 ? b1.close : lastJ,
      b2 ? b2.close : lastG,
      b3 ? b3.close : lastC,
      b4 ? b4.close : lastS,
      b5 ? b5.close : lastCh,
    );

    const highCalc = calc(
      b0.high,
      b1 ? b1.high : lastJ,
      b2 ? b2.high : lastG,
      b3 ? b3.high : lastC,
      b4 ? b4.high : lastS,
      b5 ? b5.high : lastCh,
    );
    const lowCalc = calc(
      b0.low,
      b1 ? b1.low : lastJ,
      b2 ? b2.low : lastG,
      b3 ? b3.low : lastC,
      b4 ? b4.low : lastS,
      b5 ? b5.low : lastCh,
    );

    const high = Math.max(open, close, highCalc, lowCalc);
    const low = Math.min(open, close, highCalc, lowCalc);

    synthBars.push({
      timestamp: ts,
      open,
      high,
      low,
      close,
    });
  }

  return synthBars;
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
   * Override market data provider (retained for signature compatibility).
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
      timeframe === "m5"
        ? 1
        : timeframe === "m15"
          ? 2
          : timeframe === "m30"
            ? 3
            : timeframe === "d1"
              ? 500
              : 120;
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
    const useCache = true;

    const getRatesWithRetry = async (
      params: Parameters<typeof getHistoricalRates>[0],
    ) => {
      let lastErr: unknown;
      for (let attempt = 0; attempt < 3; attempt++) {
        if (attempt > 0) {
          await new Promise((r) => setTimeout(r, 200 * attempt));
        }
        try {
          return await getHistoricalRates(params);
        } catch (err) {
          lastErr = err;
          const msg = err instanceof Error ? err.message : String(err);
          if (!msg.includes("429") || attempt === 2) throw err;
        }
      }
      throw lastErr;
    };

    let bars: OhlcBar[] = [];

    if (symbol === "DXY" || meta.instrument === "dollaridxusd") {
      try {
        const rawMain = await getRatesWithRetry({
          instrument: meta.instrument,
          dates: { from, to },
          timeframe,
          format: "json",
          priceType,
          volumes: true,
          useCache,
          cacheFolderPath: ".cache/dukascopy-raw",
          retryCount: 2,
        });
        if (Array.isArray(rawMain) && rawMain.length > 0) {
          bars = toBars(rawMain as JsonItem[]);
        }
      } catch {
        /* fallback to synthetic DXY below */
      }

      if (bars.length === 0) {
        bars = await fetchSyntheticDxyBars(
          timeframe,
          from,
          to,
          priceType,
          useCache,
        );
      }
    } else {
      const rawMain = await getRatesWithRetry({
        instrument: meta.instrument,
        dates: { from, to },
        timeframe,
        format: "json",
        priceType,
        volumes: true,
        useCache,
        cacheFolderPath: ".cache/dukascopy-raw",
        retryCount: 2,
      });

      if (Array.isArray(rawMain) && rawMain.length > 0) {
        bars = toBars(rawMain as JsonItem[]);
      }
    }

    if (bars.length === 0) {
      return {
        error: `Không có dữ liệu ${symbol} (${timeframe}, ${fromIso.slice(0, 10)}→${toIso.slice(0, 10)}).`,
      };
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
    const hit = cacheGet<ForexSeriesResult>(key);
    if (hit) {
      return { ...hit, cached: true, source: "dukascopy" };
    }
    const message = error instanceof Error ? error.message : String(error);
    return { error: `Dukascopy lỗi khi lấy ${symbol}: ${message}` };
  }
}

/**
 * Unified market series fetch. Returns Dukascopy series.
 */
export async function fetchForexSeries(
  options: FetchForexSeriesOptions,
): Promise<ForexSeriesResult | { error: string }> {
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
