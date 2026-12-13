import type { ForexSymbol } from "@/lib/forex/instruments";
import type { ForexTimeframe } from "@/lib/forex/series-types";

/** Product focus instrument — gold-first research desk */
export const DEFAULT_FOCUS_SYMBOL: ForexSymbol = "XAUUSD";

/** Default watchlist: XAUUSD only (keep lean) */
export const DEFAULT_WATCHLIST: ForexSymbol[] = [
  "XAUUSD",
];

export const MAX_WATCHLIST = 8;

export const DEFAULT_WATCHLIST_TF: ForexTimeframe = "h1";
export const DEFAULT_ANALYZE_TF: ForexTimeframe = "h1";
/** Initial bar count requested by the trading terminal chart */
export const INITIAL_SERIES_LIMIT = 1500;
/** Analyze / pin / deep-links default to gold */
export const DEFAULT_ANALYZE_SYMBOL: ForexSymbol = DEFAULT_FOCUS_SYMBOL;

/** Lookback days for desk sparklines / light analyze */
export const DESK_LOOKBACK_DAYS: Record<ForexTimeframe, number> = {
  m1: 7,
  m2: 8,
  m3: 10,
  m5: 14,
  m10: 20,
  m15: 30,
  m30: 45,
  m45: 60,
  h1: 70,
  h2: 90,
  h3: 100,
  h4: 120,
  h8: 180,
  h12: 250,
  d1: 400,
  w1: 700,
  mn: 1200,
};

/**
 * Analyze page lookback — aim for ~800–1200 chartable bars
 * (H1 ≈ 24×5/week → ~70 calendar days ≈ 1000 sessions).
 */
export const DESK_ANALYZE_LOOKBACK: Record<ForexTimeframe, number> = {
  m1: 14,
  m2: 16,
  m3: 21,
  m5: 30,
  m10: 45,
  m15: 60,
  m30: 90,
  m45: 90,
  h1: 90,
  h2: 120,
  h3: 150,
  h4: 180,
  h8: 250,
  h12: 365,
  d1: 700,
  w1: 1200,
  mn: 2000,
};

/** Max candle points on Analyze chart (zoomable) */
export const DESK_ANALYZE_MAX_BARS = 2500;
