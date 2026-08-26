export type SessionPerformance = {
  name: string;
  timeRange: string;
  timeRangeUtc7?: string;
  flag: string;
  profitPercent: number;
  trades: number;
  winRate: number;
  type: "PROFIT" | "LOSS" | "BREAKEVEN";
};

export type WeekdayDistribution = {
  day: string;
  wins: number;
  losses: number;
  be: number;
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

export type DailyPnlPoint = {
  date: string;
  fullDate?: string;
  ts?: number;
  pnl: number;
  ma7?: number;
  isBest?: boolean;
  isWorst?: boolean;
};

export type RecentTradeItem = {
  id: string | number;
  closeDate: string;
  symbol: string;
  pnl: number;
  type: "BUY" | "SELL";
};

export type RadarPoint = {
  label: string;
  value: number;
  profitPercent?: number;
  pnl?: number;
  trades?: number;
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
};
