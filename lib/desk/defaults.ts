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
