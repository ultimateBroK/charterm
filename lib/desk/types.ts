import type { ForexDataSource } from "@/lib/forex/data-source";
import type { ForexTimeframe } from "@/lib/forex/series-fetcher";
import type { CandleChartPayload } from "@/lib/forex/to-chart";


export type DeskApiError = {
  error: string;
  code?: "BAD_SYMBOL" | "UPSTREAM" | "VALIDATION";
};

export type DeskSnapshotRow = {
  symbol: string;
  label: string;
  timeframe: ForexTimeframe;
  last: number;
  changePct: number;
  rangePct: number;
  volatilityPct: number;
  sma: number;
  trend: "up" | "down" | "sideways";
  decimals: number;
  bars: number;
  from: string;
  to: string;
  cached?: boolean;
  /** Last N closes for sparkline (≤ 40) */
  spark: number[];
  error?: string;
};

export type WatchlistResponse = {
  items: DeskSnapshotRow[];
  timeframe: ForexTimeframe;
  fetchedAt: string;
};

export type DeskCalendarEvent = {
  title: string;
  currency: string;
  at: string;
  impact: "high" | "medium" | "low" | "holiday" | "unknown";
  forecast?: string;
  previous?: string;
  actual?: string;
};

export type DeskCalendarResponse = {
  events: DeskCalendarEvent[];
  scope: string;
  scopeLabel: string;
  from: string;
  to: string;
  highImpactCount: number;
  cached?: boolean;
  fetchedAt: string;
  /** fxempire | forexfactory (scrapling) | forexfactory-weekly */
  source?: "fxempire" | "forexfactory" | "forexfactory-weekly";
};

export type DeskActiveWindow = {
  id: string;
  label: string;
  kind: "session" | "killzone";
  startMin: number;
  endMin: number;
};

export type DeskSessionResponse = {
  nowUtc: string;
  minuteOfDay: number;
  isClosed: boolean;
  closedReason: string | null;
  sessions: DeskActiveWindow[];
  killzones: DeskActiveWindow[];
  silverBullets: Array<{
    id: string;
    label: string;
    active: boolean;
  }>;
  fetchedAt: string;
};

export type DeskEmaOverlayPoint = {
  ema21?: number;
  ema34?: number;
  ema89?: number;
};

/** Parallel to candle.data — classic indicator values for chart panes/overlays */
export type DeskClassicOverlayPoint = {
  rsi?: number;
  macd?: number;
  macdSignal?: number;
  macdHist?: number;
  adx?: number;
  plusDi?: number;
  minusDi?: number;
  atr?: number;
  bbUpper?: number;
  bbMiddle?: number;
  bbLower?: number;
};

export type DeskSeriesIndicators = {
  ema: {
    ema21: number | null;
    ema34: number | null;
    ema89: number | null;
    alignment: "bullish_stack" | "bearish_stack" | "mixed" | "insufficient";
    priceVsEma: {
      above21: boolean | null;
      above34: boolean | null;
      above89: boolean | null;
    };
    /** Parallel to candle.data — values for chart overlays */
    overlay: DeskEmaOverlayPoint[];
  };
  /** RSI / MACD / ADX / ATR / Bollinger */
  classic: {
    rsi: {
      period: number;
      value: number | null;
      zone: "overbought" | "oversold" | "neutral" | "insufficient";
    };
    macd: {
      macd: number | null;
      signal: number | null;
      histogram: number | null;
      cross: "bullish" | "bearish" | "none" | "insufficient";
    };
    adx: {
      adx: number | null;
      plusDi: number | null;
      minusDi: number | null;
      strength: "weak" | "moderate" | "strong" | "very_strong" | "insufficient";
      bias: "bullish" | "bearish" | "neutral" | "insufficient";
    };
    atr: {
      value: number | null;
      pct: number | null;
    };
    bollinger: {
      upper: number | null;
      middle: number | null;
      lower: number | null;
      percentB: number | null;
      bandwidth: number | null;
      position: "above_upper" | "below_lower" | "inside" | "insufficient";
    };
    divergence?: {
      items: Array<{
        type: "bullish_regular" | "bearish_regular" | "bullish_hidden" | "bearish_hidden";
        indicator: "rsi" | "macd_hist" | "macd_line";
        barIndex1: number;
        barIndex2: number;
        price1: number;
        price2: number;
        indicator1: number;
        indicator2: number;
        strength: "strong" | "moderate";
        description: string;
      }>;
      hasBullish: boolean;
      hasBearish: boolean;
      activeSummary: string;
    };
    vwap?: {
      anchorType: "session" | "daily" | "full";
      vwap: number | null;
      upper1: number | null;
      lower1: number | null;
      upper2: number | null;
      lower2: number | null;
      bias: "bullish" | "bearish" | "neutral" | "insufficient";
      position:
        | "above_upper2"
        | "above_upper1"
        | "inside_bands"
        | "below_lower1"
        | "below_lower2"
        | "insufficient";
    };
    /** Parallel to candle.data */
    overlay: DeskClassicOverlayPoint[];
  };
  pivot: {
    method: string;
    /** Resolved Auto anchor: daily | weekly | monthly */
    anchor?: string;
    pivot: number;
    r1: number;
    r2: number;
    r3: number;
    s1: number;
    s2: number;
    s3: number;
    r4?: number;
    s4?: number;
    r5?: number;
    s5?: number;
    basis: {
      high: number;
      low: number;
      close: number;
      period: string;
      periodKey?: string;
    };
    /** Historical Fib segments (TV/AIO style period boxes) */
    history?: Array<{
      periodKey: string;
      startTs: number;
      endTs: number;
      levels: {
        pivot: number;
        r1: number;
        r2: number;
        r3: number;
        s1: number;
        s2: number;
        s3: number;
      };
      basis: {
        high: number;
        low: number;
        close: number;
        fromKey: string;
      };
    }>;
  } | null;
  sr: {
    supports: number[];
    resistances: number[];
    method: string;
    swingLength: number;
    levels: Array<{
      price: number;
      kind: "support" | "resistance";
      touches: number;
      zoneHigh?: number;
      zoneLow?: number;
      index?: number;
      pattern?: "r1" | "r2" | "s1" | "s2";
    }>;
  };
};

export type DeskSeriesResponse = {
  symbol: string;
  label: string;
  timeframe: ForexTimeframe;
  from: string;
  to: string;
  /** Market data provider used for this series */
  source?: ForexDataSource;
  snapshot: {
    kind: "forex_snapshot";
    symbol: string;
    label: string;
    timeframe: string;
    from: string;
    to: string;
    bars: number;
    last: number;
    changePct: number;
    rangePct: number;
    volatilityPct: number;
    sma: number;
    trend: "up" | "down" | "sideways";
    decimals: number;
    cached?: boolean;
    ema21?: number | null;
    ema34?: number | null;
    ema89?: number | null;
    emaAlignment?: string;
  };
  candle: CandleChartPayload;
  indicators: DeskSeriesIndicators;
  fetchedAt: string;
};
