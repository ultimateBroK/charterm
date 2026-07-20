import { fetchForexSeries, type ForexTimeframe } from "@/lib/forex/dukascopy";
import {
  FOREX_PAIRS,
  resolveForexSymbol,
  type ForexSymbol,
} from "@/lib/forex/instruments";
import {
  computeEmaPack,
  computePivotPoints,
  computeSupportResistance,
  defaultSwingLength,
} from "@/lib/forex/indicators";
import { analysisBarsOf } from "@/lib/forex/series-bars";
import { seriesToCandleChart } from "@/lib/forex/to-chart";
import type { ForexDataSource } from "@/lib/forex/data-source";

import {
  DEFAULT_ANALYZE_SYMBOL,
  DEFAULT_ANALYZE_TF,
  DESK_ANALYZE_LOOKBACK,
  DESK_ANALYZE_MAX_BARS,
} from "./defaults";
import type { DeskSeriesIndicators, DeskSeriesResponse } from "./types";
import { parseTimeframe } from "./watchlist";

export function parseAnalyzeSymbol(raw?: string | null): ForexSymbol {
  if (!raw?.trim()) return DEFAULT_ANALYZE_SYMBOL;
  return resolveForexSymbol(raw) ?? DEFAULT_ANALYZE_SYMBOL;
}

function buildIndicators(
  series: Exclude<Awaited<ReturnType<typeof fetchForexSeries>>, { error: string }>,
  decimals: number,
  timeframe: string,
): DeskSeriesIndicators {
  const full = analysisBarsOf(series);
  const emaPack = computeEmaPack(full, { decimals, seriesStep: 1 });
  const byIndex = new Map(emaPack.series.map((row) => [row.index, row]));
  const tsToFull = new Map(full.map((b, i) => [b.timestamp, i]));

  // Align EMA overlay to chart bars (may be sampled)
  const overlay = series.bars.map((b) => {
    const fi = tsToFull.get(b.timestamp);
    if (fi == null) return {};
    const row = byIndex.get(fi);
    if (!row) return {};
    return {
      ema21: row.ema21,
      ema34: row.ema34,
      ema89: row.ema89,
    };
  });

  // Fibonacci + Auto pivot TF (Pine: ≤15m→D, other intraday→W, D→M)
  const pivot = computePivotPoints(full, {
    method: "fibonacci",
    anchor: "auto",
    chartTimeframe: timeframe,
    decimals,
    maxHistory: 12,
  });

  // AIO Pine pattern S/R (fallback → swing cluster)
  const sr = computeSupportResistance(full, {
    swingLength: defaultSwingLength(timeframe),
    decimals,
    maxLevels: 3,
    method: "aio_pattern",
  });

  return {
    ema: {
      ema21: emaPack.ema21,
      ema34: emaPack.ema34,
      ema89: emaPack.ema89,
      alignment: emaPack.alignment,
      priceVsEma: emaPack.priceVsEma,
      overlay,
    },
    pivot: pivot
      ? {
          method: pivot.method,
          anchor: pivot.anchor,
          pivot: pivot.pivot,
          r1: pivot.r1,
          r2: pivot.r2,
          r3: pivot.r3,
          s1: pivot.s1,
          s2: pivot.s2,
          s3: pivot.s3,
          r4: pivot.r4,
          s4: pivot.s4,
          r5: pivot.r5,
          s5: pivot.s5,
          basis: {
            high: pivot.basis.high,
            low: pivot.basis.low,
            close: pivot.basis.close,
            period: pivot.basis.period,
            periodKey: pivot.basis.periodKey,
          },
          history: (pivot.history ?? []).map((h) => ({
            periodKey: h.periodKey,
            startTs: h.startTs,
            endTs: h.endTs,
            levels: { ...h.levels },
            basis: { ...h.basis },
          })),
        }
      : null,
    sr: {
      supports: sr.supports,
      resistances: sr.resistances,
      method: sr.method,
      swingLength: sr.swingLength,
    },
  };
}

function emaAlignmentLabel(
  alignment: DeskSeriesIndicators["ema"]["alignment"],
): string | undefined {
  switch (alignment) {
    case "bullish_stack":
      return "EMA stack bullish";
    case "bearish_stack":
      return "EMA stack bearish";
    case "mixed":
      return "EMA mixed";
    default:
      return undefined;
  }
}

export async function buildDeskSeries(options?: {
  symbol?: ForexSymbol | string;
  timeframe?: ForexTimeframe | string;
  lookbackDays?: number;
  source?: ForexDataSource;
}): Promise<DeskSeriesResponse> {
  const symbol =
    typeof options?.symbol === "string"
      ? parseAnalyzeSymbol(options.symbol)
      : (options?.symbol ?? DEFAULT_ANALYZE_SYMBOL);
  const timeframe = parseTimeframe(
    typeof options?.timeframe === "string"
      ? options.timeframe
      : options?.timeframe,
    DEFAULT_ANALYZE_TF,
  );
  const lookbackDays =
    options?.lookbackDays ?? DESK_ANALYZE_LOOKBACK[timeframe] ?? 70;

  const series = await fetchForexSeries({
    symbol,
    timeframe,
    lookbackDays,
    maxChartBars: DESK_ANALYZE_MAX_BARS,
    source: options?.source,
  });
  if ("error" in series) {
    throw new Error(series.error);
  }
  const meta = FOREX_PAIRS[symbol];
  const a = series.analysis;
  const candle = seriesToCandleChart(series, {
    id: `desk-${symbol}-${timeframe}`,
  });
  const indicators = buildIndicators(series, meta.decimals, timeframe);

  return {
    symbol,
    label: meta.label,
    timeframe,
    from: series.from,
    to: series.to,
    source: series.source,
    snapshot: {
      kind: "forex_snapshot",
      symbol,
      label: meta.label,
      timeframe,
      from: series.from,
      to: series.to,
      bars: a.bars,
      last: a.last,
      changePct: a.changePct,
      rangePct: a.rangePct,
      volatilityPct: a.volatilityPct,
      sma: a.sma,
      trend: a.trend,
      decimals: meta.decimals,
      cached: series.cached,
      ema21: indicators.ema.ema21,
      ema34: indicators.ema.ema34,
      ema89: indicators.ema.ema89,
      emaAlignment: emaAlignmentLabel(indicators.ema.alignment),
    },
    candle,
    indicators,
    fetchedAt: new Date().toISOString(),
  };
}
