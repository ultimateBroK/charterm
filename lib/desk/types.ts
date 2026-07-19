import type { ForexTimeframe } from "@/lib/forex/dukascopy";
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

export type DeskSeriesResponse = {
  symbol: string;
  label: string;
  timeframe: ForexTimeframe;
  from: string;
  to: string;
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
  };
  candle: CandleChartPayload;
  fetchedAt: string;
};
