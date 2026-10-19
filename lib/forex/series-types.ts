import type { ForexAnalysis, OhlcBar } from "./analyze";
import type { ForexDataSource } from "./data-source";
import type { ForexSymbol } from "./instruments";

export type ForexTimeframe = "m1" | "m5" | "m15" | "m30" | "h1" | "h2" | "h4" | "d1";

export type ForexSeriesResult = {
  symbol: ForexSymbol;
  label: string;
  instrument: string;
  timeframe: ForexTimeframe;
  from: string;
  to: string;
  /** Sampled bars for chart rendering */
  bars: OhlcBar[];
  /**
   * Full OHLC series for indicators/SMC (server-side only).
   * May be omitted on cache hits from older cache entries.
   */
  fullBars?: OhlcBar[];
  /** Full unsampled bars for analysis (may equal bars) */
  analysisBars: number;
  analysis: ForexAnalysis;
  /** Which provider produced this series */
  source: ForexDataSource;
  cached?: boolean;
};
