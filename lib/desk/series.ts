import { fetchForexSeries, type ForexTimeframe } from "@/lib/forex/dukascopy";
import {
  FOREX_PAIRS,
  resolveForexSymbol,
  type ForexSymbol,
} from "@/lib/forex/instruments";
import { seriesToCandleChart } from "@/lib/forex/to-chart";

import {
  DEFAULT_ANALYZE_SYMBOL,
  DEFAULT_ANALYZE_TF,
  DESK_LOOKBACK_DAYS,
} from "./defaults";
import { parseTimeframe } from "./watchlist";
import type { DeskSeriesResponse } from "./types";

export function parseAnalyzeSymbol(raw?: string | null): ForexSymbol {
  if (!raw?.trim()) return DEFAULT_ANALYZE_SYMBOL;
  return resolveForexSymbol(raw) ?? DEFAULT_ANALYZE_SYMBOL;
}

export async function buildDeskSeries(options?: {
  symbol?: ForexSymbol | string;
  timeframe?: ForexTimeframe | string;
  lookbackDays?: number;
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
    options?.lookbackDays ?? DESK_LOOKBACK_DAYS[timeframe];

  const series = await fetchForexSeries({
    symbol,
    timeframe,
    lookbackDays,
  });
  if ("error" in series) {
    throw new Error(series.error);
  }
  const meta = FOREX_PAIRS[symbol];
  const a = series.analysis;
  const candle = seriesToCandleChart(series, {
    id: `desk-${symbol}-${timeframe}`,
  });

  return {
    symbol,
    label: meta.label,
    timeframe,
    from: series.from,
    to: series.to,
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
    },
    candle,
    fetchedAt: new Date().toISOString(),
  };
}
