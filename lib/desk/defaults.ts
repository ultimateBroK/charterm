import type { ForexSymbol } from "@/lib/forex/instruments";
import type { ForexTimeframe } from "@/lib/forex/series-fetcher";

/** Product focus instrument — gold-first research desk */
export const DEFAULT_FOCUS_SYMBOL: ForexSymbol = "XAUUSD";

/** Default watchlist: XAUUSD only (keep lean) */
export const DEFAULT_WATCHLIST: ForexSymbol[] = [
  "XAUUSD",
];

export const MAX_WATCHLIST = 8;

export const DEFAULT_WATCHLIST_TF: ForexTimeframe = "h1";
export const DEFAULT_ANALYZE_TF: ForexTimeframe = "h1";
/** Analyze / pin / deep-links default to gold */
export const DEFAULT_ANALYZE_SYMBOL: ForexSymbol = DEFAULT_FOCUS_SYMBOL;

/** Lookback days for desk sparklines / light analyze */
export const DESK_LOOKBACK_DAYS: Record<ForexTimeframe, number> = {
  m1: 1,
  m3: 2,
  m5: 2,
  m15: 3,
  m30: 5,
  m45: 7,
  h1: 7,
  h2: 14,
  h3: 18,
  h4: 21,
  h8: 45,
  h12: 60,
  d1: 90,
  w1: 180,
  mn: 365,
};

/**
 * Analyze page lookback — aim for ~800–1200 chartable bars
 * (H1 ≈ 24×5/week → ~70 calendar days ≈ 1000 sessions).
 */
export const DESK_ANALYZE_LOOKBACK: Record<ForexTimeframe, number> = {
  m1: 1,
  m3: 2,
  m5: 2,
  m15: 7,
  m30: 21,
  m45: 30,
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

/** Max candle points on Analyze chart (zoomable) */
export const DESK_ANALYZE_MAX_BARS = 1000;
