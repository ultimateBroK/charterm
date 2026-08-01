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

export type GeoRegion = "us" | "cn" | "eu" | "ru" | "me" | "global";

export type GeopoliticalArticle = {
  id: string;
  title: string;
  content: string;
  url: string;
  source: string;
  sourceKey: string;
  region: GeoRegion;
  importance: 0 | 1 | 2;
  lang: "zh" | "en";
  publishedAt: string;
  fetchedAt: string;
};

export type GeoSourceStatus = {
  sourceKey: string;
  name: string;
  status: "success" | "error";
  statusCode?: number;
  error?: string;
  articles: GeopoliticalArticle[];
};

export type GeopoliticalResponse = {
  fetchedAt: string;
  regionFilter: GeoRegion | "all";
  totalArticles: number;
  activeSourcesCount: number;
  failedSourcesCount: number;
  cached?: boolean;
  articles: GeopoliticalArticle[];
  sourceStatuses: GeoSourceStatus[];
};
