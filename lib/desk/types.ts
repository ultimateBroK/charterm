import type {
  OrderFlowSession,
  VirginPoc,
  SmcBlock,
  HtfLevels,
  IctKillzone,
  MtfDashboardResult,
} from "@/lib/forex/indicators/suite-engine";

export type DeskIndicatorSuite = {
  vwap: {
    vwap: Array<{ time: number; value: number }>;
    upperBand: Array<{ time: number; value: number }>;
    lowerBand: Array<{ time: number; value: number }>;
  };
  ema: {
    ema89: Array<{ time: number; value: number }>;
  };
  orderFlow: {
    currentSession: OrderFlowSession | null;
    historySessions: OrderFlowSession[];
    vpocs: VirginPoc[];
  };
  smc: {
    bullObs: SmcBlock[];
    bearObs: SmcBlock[];
    bullBbs: SmcBlock[];
    bearBbs: SmcBlock[];
  };
  htf: HtfLevels;
  killzones: IctKillzone[];
  mtfDashboard: MtfDashboardResult;
};

import type { ForexDataSource } from "@/lib/forex/data-source";
import type { ForexTimeframe } from "@/lib/forex/series-types";
import type { CandleChartPayload } from "@/lib/forex/to-chart";

export const WATCHLIST_PREF_KEY = "desk:watchlist:symbols";
export const DATA_SOURCE_PREF_KEY = "desk:dataSource";

export type DeskWatchlistPrefs = {
  symbols: string[];
  updatedAt: string;
};

export type DeskDataSourcePrefs = {
  dataSource: ForexDataSource;
  updatedAt: string;
};

export type DeskPrefs = DeskWatchlistPrefs & {
  dataSource: ForexDataSource;
};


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
  weekOffset?: number;
  cached?: boolean;
  fetchedAt: string;
  /** biquote | fxempire */
  source?: "biquote" | "fxempire";
  /** True when upstreams failed and the last successful fetch is served. */
  stale?: boolean;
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
  marketStatus?: "open" | "holiday_early_close" | "weekend_closed" | "daily_break" | "holiday_closed" | "off_hours";
  closedReason: string | null;
  closedReasonEn?: string | null;
  holidayNotice?: string | null;
  holidayNoticeEn?: string | null;
  reopenTimeVN?: string | null;
  reopenCountdownVi?: string | null;
  reopenCountdownEn?: string | null;
  symbol?: string;
  sessions: DeskActiveWindow[];
  killzones: DeskActiveWindow[];
  silverBullets: Array<{
    id: string;
    label: string;
    active: boolean;
  }>;
  fetchedAt: string;
};

/** Parallel to candle.data — ATR values for the SL-buffer / displacement overlay */
export type AtrOverlayPoint = {
  atr?: number;
};

export type DeskSeriesIndicators = {
  /**
   * ATR(14) — measure of compression (<0.5) and displacement (>1.2) and the
   * stop-loss buffer. Never a direction signal.
   */
  atr: {
    value: number | null;
    pct: number | null;
    /** Parallel to candle.data */
    overlay: AtrOverlayPoint[];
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
        r4?: number;
        s4?: number;
        r5?: number;
        s5?: number;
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
      isFlip?: boolean;
      isMajorSwing?: boolean;
      hasStrongWick?: boolean;
      departureAtr?: number;
      sliceThroughCount?: number;
      chopped?: boolean;
    }>;
  };
  /** Indicator Suite results from indicator.pine */
  suite?: DeskIndicatorSuite;
};

export type FeedStatus =
  | "LIVE"
  | "DELAYED"
  | "STALE"
  | "FALLBACK"
  | "DISCONNECTED"
  | "MARKET_CLOSED"
  | "REPLAY";

export type FeedAgeBasis = "vendor_ts" | "server_rx" | "none";

export type FeedFreshness = {
  status: FeedStatus;
  vendorTsMs: number | null;
  serverRxMs: number | null;
  ageMs: number | null;
  ageBasis: FeedAgeBasis;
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
    trend: "up" | "down" | "sideways";
    decimals: number;
    cached?: boolean;
  };
  candle: CandleChartPayload;
  indicators: DeskSeriesIndicators;
  freshness?: FeedFreshness;
  fetchedAt: string;
};
