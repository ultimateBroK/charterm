import { fetchForexSeries, type ForexTimeframe } from "@/lib/forex/series-fetcher";
import {
  FOREX_PAIRS,
  resolveForexSymbol,
  type ForexSymbol,
} from "@/lib/forex/instruments";
import {
  computeClassicPack,
  computeEmaPack,
  computePivotPoints,
  computeSupportResistance,
  defaultSwingLength,
} from "@/lib/forex/indicators";
import { analysisBarsOf } from "@/lib/forex/series-bars";
import { seriesToCandleChart } from "@/lib/forex/to-chart";
import { cacheGet, cacheSet, ttlForTimeframe } from "@/lib/forex/cache";
import type { ForexDataSource } from "@/lib/forex/data-source";

import {
  DEFAULT_ANALYZE_SYMBOL,
  DEFAULT_ANALYZE_TF,
  DESK_ANALYZE_LOOKBACK,
  DESK_ANALYZE_MAX_BARS,
} from "./defaults";
import type {
  DeskClassicOverlayPoint,
  DeskSeriesIndicators,
  DeskSeriesResponse,
} from "./types";
import { parseTimeframe } from "./watchlist";

export function parseAnalyzeSymbol(raw?: string | null): ForexSymbol {
  if (!raw?.trim()) return DEFAULT_ANALYZE_SYMBOL;
  return resolveForexSymbol(raw) ?? DEFAULT_ANALYZE_SYMBOL;
}

function buildIndicators(
  series: Exclude<Awaited<ReturnType<typeof fetchForexSeries>>, { error: string }>,
  decimals: number,
  timeframe: string,
  htfBars?: ReturnType<typeof analysisBarsOf>,
): DeskSeriesIndicators {
  const full = analysisBarsOf(series);
  const emaPack = computeEmaPack(full, { decimals, seriesStep: 1 });
  const classic = computeClassicPack(full, { decimals, seriesStep: 1 });
  const byIndex = new Map(emaPack.series.map((row) => [row.index, row]));
  const rsiBy = new Map(classic.rsi.series.map((r) => [r.index, r]));
  const macdBy = new Map(classic.macd.series.map((r) => [r.index, r]));
  const adxBy = new Map(classic.adx.series.map((r) => [r.index, r]));
  const atrBy = new Map(classic.atr.series.map((r) => [r.index, r]));
  const bbBy = new Map(classic.bollinger.series.map((r) => [r.index, r]));
  const tsToFull = new Map(full.map((b, i) => [b.timestamp, i]));

  // Align overlays to chart bars (may be sampled)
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

  const classicOverlay: DeskClassicOverlayPoint[] = series.bars.map((b) => {
    const fi = tsToFull.get(b.timestamp);
    if (fi == null) return {};
    const rsi = rsiBy.get(fi);
    const macd = macdBy.get(fi);
    const adx = adxBy.get(fi);
    const atr = atrBy.get(fi);
    const bb = bbBy.get(fi);
    const point: DeskClassicOverlayPoint = {};
    if (rsi) point.rsi = rsi.value;
    if (macd) {
      if (macd.macd != null) point.macd = macd.macd;
      if (macd.signal != null) point.macdSignal = macd.signal;
      if (macd.histogram != null) point.macdHist = macd.histogram;
    }
    if (adx) {
      if (adx.adx != null) point.adx = adx.adx;
      if (adx.plusDi != null) point.plusDi = adx.plusDi;
      if (adx.minusDi != null) point.minusDi = adx.minusDi;
    }
    if (atr) point.atr = atr.value;
    if (bb) {
      if (bb.upper != null) point.bbUpper = bb.upper;
      if (bb.middle != null) point.bbMiddle = bb.middle;
      if (bb.lower != null) point.bbLower = bb.lower;
    }
    return point;
  });

  // Fibonacci + Auto pivot TF (Pine: ≤15m→D, other intraday→W, D→M)
  const pivot = computePivotPoints(full, {
    method: "fibonacci",
    anchor: "auto",
    chartTimeframe: timeframe,
    decimals,
    maxHistory: 12,
    htfBars,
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
    classic: {
      rsi: {
        period: classic.rsi.period,
        value: classic.rsi.value,
        zone: classic.rsi.zone,
      },
      macd: {
        macd: classic.macd.macd,
        signal: classic.macd.signal,
        histogram: classic.macd.histogram,
        cross: classic.macd.cross,
      },
      adx: {
        adx: classic.adx.adx,
        plusDi: classic.adx.plusDi,
        minusDi: classic.adx.minusDi,
        strength: classic.adx.strength,
        bias: classic.adx.bias,
      },
      atr: {
        value: classic.atr.value,
        pct: classic.atr.pct,
      },
      bollinger: {
        upper: classic.bollinger.upper,
        middle: classic.bollinger.middle,
        lower: classic.bollinger.lower,
        percentB: classic.bollinger.percentB,
        bandwidth: classic.bollinger.bandwidth,
        position: classic.bollinger.position,
      },
      divergence: classic.divergence,
      overlay: classicOverlay,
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
      levels: sr.levels,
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
  bypassCache?: boolean;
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

  // Response-level cache (parity with smc/correlation builders): every 60s
  // client poll otherwise recomputes the full indicator pack from scratch.
  const cKey = `desk_series:${symbol}:${timeframe}:${lookbackDays}:${options?.source ?? "default"}`;
  if (!options?.bypassCache) {
    const cached = cacheGet<DeskSeriesResponse>(cKey);
    if (cached) return cached;
  }

  const [series, d1Series] = await Promise.all([
    fetchForexSeries({
      symbol,
      timeframe,
      lookbackDays,
      bypassCache: options?.bypassCache,
      maxChartBars: DESK_ANALYZE_MAX_BARS,
      source: options?.source,
    }),
    timeframe !== "d1"
      ? fetchForexSeries({
          symbol,
          timeframe: "d1",
          lookbackDays: 60,
          bypassCache: options?.bypassCache,
          source: options?.source,
        })
      : Promise.resolve(null),
  ]);

  if ("error" in series) {
    throw new Error(series.error);
  }
  const meta = FOREX_PAIRS[symbol];
  const a = series.analysis;
  const candle = seriesToCandleChart(series, {
    id: `desk-${symbol}-${timeframe}`,
  });
  let htfBars: ReturnType<typeof analysisBarsOf> | undefined;
  if (d1Series && !("error" in d1Series)) {
    htfBars = analysisBarsOf(d1Series);
  }

  const indicators = buildIndicators(series, meta.decimals, timeframe, htfBars);

  const response: DeskSeriesResponse = {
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

  cacheSet(cKey, response, ttlForTimeframe(timeframe));
  return response;
}
