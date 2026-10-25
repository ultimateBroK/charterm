import { fetchForexSeries, type ForexSeriesResult, type ForexTimeframe } from "@/lib/forex/series-fetcher";
import {
  FOREX_PAIRS,
  resolveForexSymbol,
  type ForexSymbol,
} from "@/lib/forex/instruments";
import {
  computePivotPoints,
  computeSupportResistance,
  defaultSwingLength,
} from "@/lib/forex/indicators";
import { computeAtrPack } from "@/lib/forex/indicators/atr";
import { analysisBarsOf } from "@/lib/forex/series-bars";
import type { OhlcBar } from "@/lib/forex/analyze";
import { seriesToCandleChart } from "@/lib/forex/to-chart";
import { cacheGet, cacheSet, ttlForTimeframe } from "@/lib/forex/cache";
import {
  computeAnchoredVwap,
  computeEmaPack,
  computeOrderFlowSession,
  computeSmcOrderBlocks,
  computeHtfLevels,
  computeIctKillzones,
  computeMtfDashboard,
  type AdhdBar,
} from "@/lib/forex/indicators/adhd-engine";
import type { DeskAdhdIndicators } from "./types";
import type { ForexDataSource } from "@/lib/forex/data-source";

import {
  DEFAULT_ANALYZE_SYMBOL,
  DEFAULT_ANALYZE_TF,
  DESK_ANALYZE_LOOKBACK,
  DESK_ANALYZE_MAX_BARS,
} from "./defaults";
import type {
  AtrOverlayPoint,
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
  htfBars?: OhlcBar[],
  h4Bars?: OhlcBar[],
  h1Bars?: OhlcBar[],
  m5Bars?: OhlcBar[],
): DeskSeriesIndicators {
  const full = analysisBarsOf(series);
  const atrPack = computeAtrPack(full, { decimals, seriesStep: 1 });
  const atrBy = new Map(atrPack.series.map((r) => [r.index, r]));
  const tsToFull = new Map(full.map((b, i) => [b.timestamp, i]));

  // Align the ATR overlay to chart bars (may be sampled)
  const atrOverlay: AtrOverlayPoint[] = series.bars.map((b) => {
    const fi = tsToFull.get(b.timestamp);
    if (fi == null) return {};
    const atr = atrBy.get(fi);
    return atr ? { atr: atr.value } : {};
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

  // Compute ADHD Pro indicator suite from indicator.pine
  const adhdBars: AdhdBar[] = full.map((b) => ({
    timestamp: b.timestamp,
    open: b.open,
    high: b.high,
    low: b.low,
    close: b.close,
    volume: b.volume,
  }));

  const vwap = computeAnchoredVwap(adhdBars, { anchor: "Daily", stdevMult: 1.5 });
  const ema = computeEmaPack(adhdBars);
  const orderFlow = computeOrderFlowSession(adhdBars, { anchor: "Daily", vaPct: 70 });
  const smcBlocks = computeSmcOrderBlocks(adhdBars, { swingLen: 5, maxCount: 3 });
  const htf = computeHtfLevels(adhdBars);
  const killzones = computeIctKillzones(adhdBars);
  const mtfDashboard = computeMtfDashboard(adhdBars, {
    timeframe,
    htfBars,
    h4Bars,
    h1Bars,
    m5Bars,
    decimals,
  });

  const adhd: DeskAdhdIndicators = {
    vwap,
    ema,
    orderFlow,
    smc: smcBlocks,
    htf,
    killzones,
    mtfDashboard,
  };
  return {
    atr: {
      value: atrPack.value,
      pct: atrPack.pct,
      overlay: atrOverlay,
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
    adhd,
  };
}

export async function buildDeskSeries(options?: {
  symbol?: ForexSymbol | string;
  timeframe?: ForexTimeframe | string;
  lookbackDays?: number;
  beforeTs?: number;
  limit?: number;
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
  const cKey = `desk_series_v6:${symbol}:${timeframe}:${lookbackDays}:${options?.source ?? "default"}:${options?.beforeTs ?? "latest"}:${options?.limit ?? DESK_ANALYZE_MAX_BARS}`;
  if (!options?.bypassCache) {
    const cached = cacheGet<DeskSeriesResponse>(cKey);
    if (cached) return cached;
  }
  const isPagination = Boolean(options?.beforeTs);

  let series: ForexSeriesResult | { error: string } | undefined;
  let d1Series: ForexSeriesResult | { error: string } | null = null;
  let h4Series: ForexSeriesResult | { error: string } | null = null;
  let h1Series: ForexSeriesResult | { error: string } | null = null;
  let m5Series: ForexSeriesResult | { error: string } | null = null;
  if (options?.source === "mt5") {
    // Sequential execution for MT5 to prevent choking the single-threaded local RPC server
    series = await fetchForexSeries({
      symbol,
      timeframe,
      lookbackDays,
      bypassCache: options?.bypassCache,
      maxChartBars: options?.limit ?? DESK_ANALYZE_MAX_BARS,
      beforeTs: options?.beforeTs,
      source: options?.source,
    });
    if (!isPagination) {
      if (timeframe !== "d1") {
        d1Series = await fetchForexSeries({
          symbol,
          timeframe: "d1",
          lookbackDays: 60,
          bypassCache: options?.bypassCache,
          source: options?.source,
        });
      }
      if (timeframe !== "h4") {
        h4Series = await fetchForexSeries({
          symbol,
          timeframe: "h4",
          lookbackDays: 30,
          bypassCache: options?.bypassCache,
          source: options?.source,
        });
      }
      if (timeframe !== "h1") {
        h1Series = await fetchForexSeries({
          symbol,
          timeframe: "h1",
          lookbackDays: 14,
          bypassCache: options?.bypassCache,
          source: options?.source,
        });
      }
      if (timeframe !== "m5") {
        m5Series = await fetchForexSeries({
          symbol,
          timeframe: "m5",
          lookbackDays: 3,
          bypassCache: options?.bypassCache,
          source: options?.source,
        });
      }
    }
  } else {
    // 1. Fetch primary chart series first to guarantee full depth and avoid 429 rate limit contention
    series = await fetchForexSeries({
      symbol,
      timeframe,
      lookbackDays,
      bypassCache: options?.bypassCache,
      maxChartBars: options?.limit ?? DESK_ANALYZE_MAX_BARS,
      beforeTs: options?.beforeTs,
      source: options?.source,
    });

    // 2. Fetch multi-timeframe indicator series (D1, H4, H1, M5) only when not paginating history
    if (!isPagination) {
      [d1Series, h4Series, h1Series, m5Series] = await Promise.all([
        timeframe !== "d1"
          ? fetchForexSeries({
              symbol,
              timeframe: "d1",
              lookbackDays: 60,
              bypassCache: options?.bypassCache,
              source: options?.source,
            })
          : Promise.resolve(null),
        timeframe !== "h4"
          ? fetchForexSeries({
              symbol,
              timeframe: "h4",
              lookbackDays: 30,
              bypassCache: options?.bypassCache,
              source: options?.source,
            })
          : Promise.resolve(null),
        timeframe !== "h1"
          ? fetchForexSeries({
              symbol,
              timeframe: "h1",
              lookbackDays: 14,
              bypassCache: options?.bypassCache,
              source: options?.source,
            })
          : Promise.resolve(null),
        timeframe !== "m5"
          ? fetchForexSeries({
              symbol,
              timeframe: "m5",
              lookbackDays: 3,
              bypassCache: options?.bypassCache,
              source: options?.source,
            })
          : Promise.resolve(null),
      ]);
    }
  }
  if ("error" in series) {
    throw new Error(series.error);
  }
  const meta = FOREX_PAIRS[symbol];
  const a = series.analysis;
  const candle = seriesToCandleChart(series, {
    id: `desk-${symbol}-${timeframe}`,
  });
  const full = analysisBarsOf(series);
  let htfBars: OhlcBar[] | undefined;
  if (d1Series && !("error" in d1Series)) {
    htfBars = analysisBarsOf(d1Series);
  } else if (timeframe === "d1") {
    htfBars = full;
  }
  let h4Bars: OhlcBar[] | undefined;
  if (h4Series && !("error" in h4Series)) {
    h4Bars = analysisBarsOf(h4Series);
  } else if (timeframe === "h4") {
    h4Bars = full;
  }
  let h1Bars: OhlcBar[] | undefined;
  if (h1Series && !("error" in h1Series)) {
    h1Bars = analysisBarsOf(h1Series);
  } else if (timeframe === "h1") {
    h1Bars = full;
  }
  let m5Bars: OhlcBar[] | undefined;
  if (m5Series && !("error" in m5Series)) {
    m5Bars = analysisBarsOf(m5Series);
  } else if (timeframe === "m5") {
    m5Bars = full;
  }
  const indicators: DeskSeriesIndicators = isPagination
    ? {
        atr: { value: null, pct: null, overlay: [] },
        pivot: null,
        sr: { supports: [], resistances: [], method: "none", swingLength: 0, levels: [] },
      }
    : buildIndicators(series, meta.decimals, timeframe, htfBars, h4Bars, h1Bars, m5Bars);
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
      trend: a.trend,
      decimals: meta.decimals,
      cached: series.cached,
    },
    candle,
    indicators,
    fetchedAt: new Date().toISOString(),
  };

  const cacheTtl = isPagination ? 24 * 3600 * 1000 : ttlForTimeframe(timeframe);
  cacheSet(cKey, response, cacheTtl);
  return response;
}
