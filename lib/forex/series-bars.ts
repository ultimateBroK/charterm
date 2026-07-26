import type { OhlcBar } from "./analyze";
import type { ForexSeriesResult } from "./series-fetcher";

/** Prefer fullBars for indicators/SMC; fall back to chart bars. */
export function analysisBarsOf(series: ForexSeriesResult): OhlcBar[] {
  if (series.fullBars && series.fullBars.length > 0) return series.fullBars;
  return series.bars;
}
