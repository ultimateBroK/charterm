import type { ForexAnalysis, OhlcBar } from "./analyze";
import type { ForexDataSource } from "./data-source";
import type { ForexSymbol } from "./instruments";

export type ForexTimeframe =
  | "m1"
  | "m2"
  | "m3"
  | "m5"
  | "m10"
  | "m15"
  | "m30"
  | "m45"
  | "h1"
  | "h2"
  | "h3"
  | "h4"
  | "h8"
  | "h12"
  | "d1"
  | "w1"
  | "mn";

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
