import type { ForexSymbol } from "@/lib/forex/instruments";
import type { ForexTimeframe } from "@/lib/forex/dukascopy";

/** Product focus instrument — gold-first research desk */
export const DEFAULT_FOCUS_SYMBOL: ForexSymbol = "XAUUSD";

/** Default watchlist: XAUUSD first, then majors */
export const DEFAULT_WATCHLIST: ForexSymbol[] = [
  "XAUUSD",
  "EURUSD",
  "GBPUSD",
  "USDJPY",
  "DXY",
  "AUDUSD",
  "USDCAD",
];

export const MAX_WATCHLIST = 8;

export const DEFAULT_WATCHLIST_TF: ForexTimeframe = "h1";
export const DEFAULT_ANALYZE_TF: ForexTimeframe = "h1";
/** Analyze / pin / deep-links default to gold */
export const DEFAULT_ANALYZE_SYMBOL: ForexSymbol = DEFAULT_FOCUS_SYMBOL;

/** Lookback days for desk sparklines / light analyze */
export const DESK_LOOKBACK_DAYS: Record<ForexTimeframe, number> = {
  m5: 2,
  m15: 3,
  m30: 5,
  h1: 7,
  h4: 21,
  d1: 90,
};

/**
 * Analyze page lookback — aim for ~800–1200 chartable bars
 * (H1 ≈ 24×5/week → ~70 calendar days ≈ 1000 sessions).
 */
export const DESK_ANALYZE_LOOKBACK: Record<ForexTimeframe, number> = {
  m5: 5,
  m15: 14,
  m30: 28,
  h1: 70,
  h4: 120,
  d1: 400,
};

/** Max candle points on Analyze chart (zoomable) */
export const DESK_ANALYZE_MAX_BARS = 1000;
