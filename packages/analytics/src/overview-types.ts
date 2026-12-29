import type { DailyPnlPoint } from "./daily-analytics";
export type { DailyPnlPoint } from "./daily-analytics";

export type SessionPerformance = {
  name: string;
  timeRange: string;
  timeRangeUtc7?: string;
  flag: string;
  profitPercent: number;
  trades: number;
  winRate: number;
  type: "PROFIT" | "LOSS" | "BREAKEVEN";
  netPnl?: number;
  wins?: number;
  losses?: number;
  profitFactor?: number;
  expectancy?: number;
  avgDuration?: string;
};

export type WeekdayDistribution = {
  day: string;
  wins: number;
  losses: number;
  be: number;
  pnl?: number;
  trades?: number;
  winRate?: number;
  expectancy?: number;
};

export type CumulativePnlPoint = {
  date: string;
  fullDate?: string;
  ts?: number;
  pnl: number;
  cumulativePnl: number;
  isPeak?: boolean;
  isTrough?: boolean;
};

export type RecentTradeItem = {
  id: string | number;
  closeDate: string;
  symbol: string;
  pnl: number;
  type: "BUY" | "SELL";
  volume?: number;
  duration?: string;
  rMultiple?: number | null;
};

export type RadarPoint = {
  label: string;
  value: number;
  profitPercent?: number;
  pnl?: number;
  trades?: number;
  winRate?: number;
};

export type HourlyEdgePoint = {
  hour: number;
  label: string;
  trades: number;
  wins: number;
  losses: number;
  netPnl: number;
  winRate: number;
  expectancy: number;
};

export type RDistributionBucket = {
  bucket: string;
  count: number;
  netPnl: number;
  tone: "loss" | "neutral" | "win";
};

export type DurationBucketStat = {
  key: string;
  label: string;
  trades: number;
  wins: number;
  losses: number;
  winRate: number;
  netPnl: number;
  expectancy: number;
  profitFactor: number;
};

export type DirectionSideStats = {
  trades: number;
  sharePct: number;
  wins: number;
  losses: number;
  winRate: number;
  netPnl: number;
  profitFactor: number;
  avgRR: number;
  expectancy: number;
  avgDuration: string;
  bestTrade: number;
  worstTrade: number;
};

export type QuantEdgeMetrics = {
  maxDrawdownUsd: number;
  maxDrawdownPct: number;
  currentDrawdownUsd: number;
  currentDrawdownPct: number;
  longestRecoveryTrades: number;
  sharpe: number;
  sortino: number;
  sqn: number;
  halfKellyPct: number;
  zScore: number;
  consistencyBestDayPct: number;
  tradesToday: number;
  avgTradesPerDay: number;
  currentStreakType: "win" | "loss" | "flat";
  currentStreakCount: number;
  recentForm: Array<"W" | "L" | "BE">;
};

export type SymbolDeepDive = {
  activeSymbolsCount: number;
  primarySymbol: string;
  sharePct: number;
  longCount: number;
  shortCount: number;
  longPnl: number;
  shortPnl: number;
  feeDragPct: number;
  lotBuckets: Array<{ label: string; trades: number; winRate: number; netPnl: number }>;
  exitMix: Array<{ label: string; count: number; pct: number; netPnl: number }>;
};

export type TradingOverviewData = {
  netPnL: number;
  netPnLChangePercent: number;
  sparklineData: { date: string; value: number }[];

  avgRealizedRR: number;
  targetRR: number;

  winRatePercent: number;
  winRateChangePercent: number;
  winsCount: number;
  lossesCount: number;
  beCount: number;

  profitFactor: number;

  weeklyDistribution: WeekdayDistribution[];

  sessions: {
    london: SessionPerformance;
    newYork: SessionPerformance;
    asia: SessionPerformance;
    outside: SessionPerformance;
  };

  cumulativePnl: {
    points: CumulativePnlPoint[];
    current: number;
    period: number;
    peak: number;
    trough: number;
    bestDayDate?: string;
    worstDayDate?: string;
  };

  pnlStats: {
    avgDailyPnL: number;
    avgTradePnL: number;
    avgWinningTrade: number;
    avgLosingTrade: number;
    avgWinningDay: number;
    avgLosingDay: number;
  };

  tradingActivity: {
    totalTrades: number;
    winningTrades: number;
    losingTrades: number;
    openTrades: number;
    tradingDays: number;
    avgDailyVolume: number;
  };

  streaksAndPatterns: {
    maxWinStreak: number;
    maxLossStreak: number;
    maxWinningDays: number;
    maxLosingDays: number;
  };

  costsAndFees: {
    totalCommissions: number;
    totalSwap: number;
  };

  dailyPnl: {
    points: DailyPnlPoint[];
    bestDayDate?: string;
    worstDayDate?: string;
    daysCount: number;
  };

  performanceOverview: {
    avgTradeWin: number;
    avgTradeLoss: number;
    weeklyBest: number;
    weeklyWorst: number;
    avgStreakWin: number;
    avgStreakLoss: number;
    bestTrade: number;
    worstTrade: number;
    monthlyBest: number;
    monthlyWorst: number;
    maxStreakWin: number;
    maxStreakLoss: number;
  };

  longShortStats: {
    totalTrades: number;
    win: {
      totalWinners: number;
      bestWin: number;
      avgWin: number;
      avgWinDuration: string;
      avgWinStreak: number;
      maxWinStreak: number;
    };
    loss: {
      totalLosers: number;
      worstLoss: number;
      avgLoss: number;
      avgLossDuration: string;
      avgLossStreak: number;
      maxLossStreak: number;
    };
  };

  recentTrades: RecentTradeItem[];

  radars: {
    weekday: {
      subtitle: string;
      data: RadarPoint[];
      best: string;
      bestPnl?: number;
      bestDay?: string;
      bestPercent?: number;
      bestTrades?: number;
      worst: string;
      worstPnl?: number;
      worstDay?: string;
      worstPercent?: number;
      worstTrades?: number;
    };
    session: {
      subtitle: string;
      overlapPercent?: number;
      data: RadarPoint[];
      best: string;
      bestPnl?: number;
      bestSession?: string;
      bestPercent?: number;
      bestTrades?: number;
      worst: string;
      worstPnl?: number;
      worstSession?: string;
      worstPercent?: number;
      worstTrades?: number;
    };
    pairs: {
      subtitle: string;
      leadSymbol?: string;
      leadPercent?: number;
      data: RadarPoint[];
      best: string;
      bestPnl?: number;
      bestPair?: string;
      bestPercent?: number;
      bestTrades?: number;
      worst: string;
      worstPnl?: number;
      worstPair?: string;
      worstPercent?: number;
      worstTrades?: number;
    };
  };

  hourlyEdge?: HourlyEdgePoint[];
  rDistribution?: {
    estimatedFromAvgLoss: boolean;
    buckets: RDistributionBucket[];
    above2RCount: number;
    belowMinus1RCount: number;
  };
  durationBuckets?: DurationBucketStat[];
  directionComparison?: {
    long: DirectionSideStats;
    short: DirectionSideStats;
  };
  quantMetrics?: QuantEdgeMetrics;
  symbolDeepDive?: SymbolDeepDive;
};

/** Broker-neutral closed trade. Times are Unix milliseconds, amounts in account currency. */
export interface AnalyticsTrade {
  ticket: number;
  symbol: string;
  type: "BUY" | "SELL";
  volume: number;
  openPrice: number;
  closePrice: number;
  sl?: number;
  tp?: number;
  netPnl: number;
  swap: number;
  commission: number;
  openTime: number;
  closeTime: number;
}
