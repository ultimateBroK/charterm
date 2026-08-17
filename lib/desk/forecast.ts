import { cacheGet, cacheSet, ttlForTimeframe } from "@/lib/forex/cache";
import type { ForexDataSource } from "@/lib/forex/data-source";
import {
  computeAutoRegression,
  computeHybridForecast,
  TREND_LENGTHS,
  type AutoRegressionResult,
  type ForecastPoint,
  type SmcBox,
  type SmcTargetLevel,
} from "@/lib/forex/indicators";
import { resolveForexSymbol, type ForexSymbol } from "@/lib/forex/instruments";
import { analysisBarsOf } from "@/lib/forex/series-bars";
import {
  fetchForexSeries,
  type ForexTimeframe,
} from "@/lib/forex/series-fetcher";
import { analyzeSmc } from "@/lib/forex/smc/run";

import { DEFAULT_WATCHLIST } from "./defaults";
import { parseTimeframe } from "./watchlist";

/**
 * Gate TradFi klines hard cap (fetchGateKlines clamps limit to [300, 500]).
 * With forecastBars=50 the longest usable trend length is 450.
 */
export const FORECAST_MAX_BARS = 500;
/** Manual fit-length choices — must leave room for the forecast horizon */
export const FORECAST_FIT_LENGTHS = [100, 200, 300, 400] as const;
export const FORECAST_HORIZONS = [20, 50, 100] as const;

export type DeskForecastResponse = {
  kind: "forex_forecast";
  symbol: ForexSymbol;
  timeframe: ForexTimeframe;
  /** closes of the fetched window (ascending time) */
  closes: number[];
  /** ms timestamps, parallel to closes */
  timestamps: number[];
  /** raw OHLC for candle rendering (parallel to closes) */
  bars: Array<{ timestamp: number; open: number; high: number; low: number; close: number }>;
  result: AutoRegressionResult;
  hybrid?: {
    confluenceScore: number;
    confluenceBias: "bullish" | "bearish" | "neutral";
    convergenceStatus?: {
      isTripleConvergence: boolean;
      agreementCount: number;
      bias: "bullish" | "bearish" | "neutral";
      uciScore: number;
      summary: string;
    };
    kalmanPoints: ForecastPoint[];
    smcTargets: SmcTargetLevel[];
    smcBoxes: SmcBox[];
    dxyCorrelation: number | null;
    garch?: {
      volatilityRatio: number;
      regime: "high" | "normal" | "low";
      dynamicMultiplier: number;
    };
    monteCarlo?: {
      points: Array<{ index: number; q10: number; q50: number; q90: number }>;
      targetHitProbabilities: Array<{ price: number; label: string; hitProbability: number }>;
      simulationsRun: number;
    };
  };
  barCount: number;
  from: string;
  to: string;
  note: string;
  generatedAt: number;
};

export type ForecastQuery = {
  symbol?: string | null;
  timeframe?: string | null;
  source?: ForexDataSource;
  bypassCache?: boolean;
  fitLength?: number | null;
  forecastBars?: number | null;
  autoLength?: boolean;
};

export function parseForecastSymbol(raw?: string | null): ForexSymbol {
  if (raw?.trim()) {
    const s = resolveForexSymbol(raw.trim());
    if (s) return s;
  }
  return DEFAULT_WATCHLIST[0]!;
}

export function parseFitLength(raw?: string | null, fallback = 100): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.min(Math.max(Math.round(n), 50), 400);
}

export function parseForecastBars(raw?: string | null, fallback = 50): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.min(Math.max(Math.round(n), 10), 100);
}

/**
 * Build the desk forecast: fetch ~500 bars from Gate, run the auto-regression
 * indicator + hybrid confluence engine (Kalman, SMC, DXY), cache the payload.
 */
export async function buildDeskForecast(
  options?: ForecastQuery,
): Promise<DeskForecastResponse> {
  const symbol = parseForecastSymbol(options?.symbol);
  const timeframe = parseTimeframe(
    typeof options?.timeframe === "string"
      ? options.timeframe
      : options?.timeframe,
    "h1",
  );
  const fitLength = options?.fitLength ?? 100;
  const forecastBars = options?.forecastBars ?? 50;
  const autoLength = options?.autoLength ?? true;

  const cKey = `desk_forecast:${symbol}:${timeframe}:${fitLength}:${forecastBars}:${autoLength}:${options?.source ?? "pref"}`;
  if (!options?.bypassCache) {
    const cached = cacheGet<DeskForecastResponse>(cKey);
    if (cached) return cached;
  }

  const fetchDxy = symbol !== "USIDX";

  const [series, dxySeries] = await Promise.all([
    fetchForexSeries({
      symbol,
      timeframe,
      source: options?.source,
      maxChartBars: FORECAST_MAX_BARS,
      bypassCache: options?.bypassCache,
    }),
    fetchDxy
      ? fetchForexSeries({
          symbol: "USIDX",
          timeframe,
          source: options?.source,
          maxChartBars: FORECAST_MAX_BARS,
          bypassCache: options?.bypassCache,
        }).catch(() => null)
      : Promise.resolve(null),
  ]);

  if ("error" in series) throw new Error(series.error);

  const bars = analysisBarsOf(series);
  if (bars.length < 2) {
    throw new Error(`Không có đủ dữ liệu ${symbol} (${timeframe}).`);
  }

  const closes = bars.map((b) => b.close);
  const timestamps = bars.map((b) => b.timestamp);
  const result = computeAutoRegression(closes, {
    fitLength,
    forecastBars,
    autoLength,
  });

  let smcResult = null;
  try {
    smcResult = analyzeSmc(bars);
  } catch {
    /* ignore SMC errors */
  }

  let dxyCloses: number[] | null = null;
  if (dxySeries && !("error" in dxySeries)) {
    const dxyBars = analysisBarsOf(dxySeries);
    if (dxyBars.length >= 10) {
      dxyCloses = dxyBars.map((b) => b.close);
    }
  }

  const hybridForecast = computeHybridForecast(closes, smcResult, dxyCloses, {
    fitLength,
    forecastBars,
    autoLength,
  });

  const noteParts: string[] = [];
  if (autoLength && bars.length < 700) {
    const maxLen =
      [...TREND_LENGTHS]
        .reverse()
        .find((len) => len + forecastBars <= bars.length) ?? null;
    noteParts.push(
      `Nguồn dữ liệu giới hạn ${bars.length} bar (Gate tối đa ${FORECAST_MAX_BARS}) — các độ dài > ${maxLen} không được xét.`,
    );
  }
  if (result.accuracy === null) {
    noteParts.push(
      "Không đủ lịch sử để tính độ chính xác walk-forward (cần thêm dữ liệu).",
    );
  }

  const res: DeskForecastResponse = {
    kind: "forex_forecast",
    symbol,
    timeframe,
    closes,
    timestamps,
    bars: bars.map((b) => ({
      timestamp: b.timestamp,
      open: b.open,
      high: b.high,
      low: b.low,
      close: b.close,
    })),
    result,
    hybrid: {
      confluenceScore: hybridForecast.confluenceScore,
      confluenceBias: hybridForecast.confluenceBias,
      convergenceStatus: hybridForecast.convergenceStatus,
      kalmanPoints: hybridForecast.kalmanPoints,
      smcTargets: hybridForecast.smcTargets,
      smcBoxes: hybridForecast.smcBoxes,
      dxyCorrelation: hybridForecast.dxyCorrelation,
      garch: {
        volatilityRatio: hybridForecast.garchResult.volatilityRatio,
        regime: hybridForecast.garchResult.regime,
        dynamicMultiplier: hybridForecast.garchResult.dynamicMultiplier,
      },
      monteCarlo: {
        points: hybridForecast.monteCarloResult.points,
        targetHitProbabilities: hybridForecast.monteCarloResult.targetHitProbabilities,
        simulationsRun: hybridForecast.monteCarloResult.simulationsRun,
      },
    },
    barCount: bars.length,
    from: series.from,
    to: series.to,
    note: noteParts.join(" "),
    generatedAt: Date.now(),
  };

  cacheSet(cKey, res, ttlForTimeframe(timeframe));
  return res;
}
