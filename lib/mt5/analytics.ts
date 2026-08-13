import type { Mt5HistoryTrade, Mt5Position, Mt5AccountSummary } from "./types";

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

/**
 * Default mock overview data structured to match the user's reference screenshots exactly.
 */
export const DEFAULT_MOCK_OVERVIEW: TradingOverviewData = {
  netPnL: 12.0,
  netPnLChangePercent: 0.0,
  sparklineData: [
    { date: "Day 1", value: 0 },
    { date: "Day 2", value: 3 },
    { date: "Day 3", value: 1.5 },
    { date: "Day 4", value: 8 },
    { date: "Day 5", value: 6 },
    { date: "Day 6", value: 12 },
    { date: "Day 7", value: 12 },
  ],
  avgRealizedRR: 0.84,
  targetRR: 2.0,

  winRatePercent: 30.0,
  winRateChangePercent: 0.0,
  winsCount: 9,
  lossesCount: 21,
  beCount: 0,

  profitFactor: 1.01,

  weeklyDistribution: [
    { day: "Sunday", wins: 0, losses: 0, be: 0 },
    { day: "Monday", wins: 2, losses: 1, be: 0 },
    { day: "Tuesday", wins: 2, losses: 5, be: 0 },
    { day: "Wednesday", wins: 1, losses: 3, be: 0 },
    { day: "Thursday", wins: 2, losses: 5, be: 0 },
    { day: "Friday", wins: 2, losses: 7, be: 0 },
    { day: "Saturday", wins: 0, losses: 0, be: 0 },
  ],

  sessions: {
    london: {
      name: "London",
      timeRange: "7 AM – 1 PM UTC",
      timeRangeUtc7: "14:00 – 20:00 (UTC+7)",
      flag: "🇬🇧",
      profitPercent: 2.55,
      trades: 10,
      winRate: 30.0,
      type: "PROFIT",
    },
    newYork: {
      name: "New York",
      timeRange: "1 PM – 10 PM UTC",
      timeRangeUtc7: "20:00 – 05:00 (UTC+7)",
      flag: "🇺🇸",
      profitPercent: -0.3,
      trades: 18,
      winRate: 33.33,
      type: "LOSS",
    },
    asia: {
      name: "Asia",
      timeRange: "12 AM – 6 AM UTC",
      timeRangeUtc7: "07:00 – 13:00 (UTC+7)",
      flag: "🇯🇵",
      profitPercent: -1.94,
      trades: 2,
      winRate: 0.0,
      type: "LOSS",
    },
    outside: {
      name: "Outside",
      timeRange: "Other",
      timeRangeUtc7: "Khác",
      flag: "🌐",
      profitPercent: 0.0,
      trades: 0,
      winRate: 0.0,
      type: "BREAKEVEN",
    },
  },

  cumulativePnl: {
    current: -0.54,
    period: 171.76,
    peak: 519.7,
    trough: -207.5,
    bestDayDate: "2026-07-24",
    worstDayDate: "2026-08-06",
    points: [
      { date: "2026-07-22", pnl: -150.0, cumulativePnl: -150.0 },
      { date: "2026-07-24", pnl: 250.0, cumulativePnl: 100.0, isPeak: true },
      { date: "2026-07-26", pnl: -307.5, cumulativePnl: -207.5, isTrough: true },
      { date: "2026-07-28", pnl: 380.0, cumulativePnl: 172.5 },
      { date: "2026-07-30", pnl: 147.5, cumulativePnl: 320.0 },
      { date: "2026-08-03", pnl: 199.7, cumulativePnl: 519.7, isPeak: true },
      { date: "2026-08-07", pnl: -520.24, cumulativePnl: -0.54 },
    ],
  },

  pnlStats: {
    avgDailyPnL: 1.11,
    avgTradePnL: 0.41,
    avgWinningTrade: 189.11,
    avgLosingTrade: -79.85,
    avgWinningDay: 219.13,
    avgLosingDay: -250.5,
  },

  tradingActivity: {
    totalTrades: 30,
    winningTrades: 9,
    losingTrades: 21,
    openTrades: 0,
    tradingDays: 11,
    avgDailyVolume: 0.23,
  },

  streaksAndPatterns: {
    maxWinStreak: 2,
    maxLossStreak: 5,
    maxWinningDays: 3,
    maxLosingDays: 2,
  },

  costsAndFees: {
    totalCommissions: -12.8,
    totalSwap: 0.0,
  },

  dailyPnl: {
    daysCount: 11,
    bestDayDate: "Jul 23",
    worstDayDate: "Aug 6",
    points: [
      { date: "Jul 22", pnl: -120, ma7: -50 },
      { date: "Jul 23", pnl: 222.24, ma7: 10, isBest: true },
      { date: "Jul 24", pnl: -320, ma7: -20 },
      { date: "Jul 28", pnl: 140, ma7: 15 },
      { date: "Jul 29", pnl: 160, ma7: 35 },
      { date: "Jul 30", pnl: 200, ma7: 55 },
      { date: "Jul 31", pnl: -350, ma7: 20 },
      { date: "Aug 3", pnl: 180, ma7: 65.38 },
      { date: "Aug 5", pnl: 190, ma7: 50 },
      { date: "Aug 6", pnl: -380, ma7: -30, isWorst: true },
      { date: "Aug 7", pnl: -120, ma7: -45 },
    ],
  },

  performanceOverview: {
    avgTradeWin: 189,
    avgTradeLoss: -80,
    weeklyBest: 497,
    weeklyWorst: -281,
    avgStreakWin: 1.22,
    avgStreakLoss: 2.19,
    bestTrade: 324,
    worstTrade: -144,
    monthlyBest: 293,
    monthlyWorst: -281,
    maxStreakWin: 2,
    maxStreakLoss: 5,
  },

  longShortStats: {
    totalTrades: 30,
    win: {
      totalWinners: 9,
      bestWin: 324,
      avgWin: 189,
      avgWinDuration: "5h 53m",
      avgWinStreak: 1.22,
      maxWinStreak: 2.0,
    },
    loss: {
      totalLosers: 21,
      worstLoss: -144,
      avgLoss: -80,
      avgLossDuration: "1h 40m",
      avgLossStreak: 2.19,
      maxLossStreak: 5.0,
    },
  },

  recentTrades: [
    { id: 1, closeDate: "08/08/26", symbol: "XAUUSD.x", pnl: -58, type: "SELL" },
    { id: 2, closeDate: "08/08/26", symbol: "XAUUSD.x", pnl: 1, type: "BUY" },
    { id: 3, closeDate: "07/08/26", symbol: "XAUUSD.x", pnl: -144, type: "SELL" },
    { id: 4, closeDate: "04/08/26", symbol: "XAUUSD.x", pnl: -83, type: "BUY" },
    { id: 5, closeDate: "04/08/26", symbol: "XAUUSD.x", pnl: -81, type: "SELL" },
  ],

  radars: {
    weekday: {
      subtitle: "2/7 profitable days",
      data: [
        { label: "Sunday", value: 0 },
        { label: "Monday", value: 4 },
        { label: "Tuesday", value: 9 },
        { label: "Wednesday", value: 3 },
        { label: "Thursday", value: 1 },
        { label: "Friday", value: 5 },
        { label: "Saturday", value: 0 },
      ],
      best: "Monday +3.08%",
      bestPnl: 221.84,
      bestDay: "Monday",
      bestPercent: 3.08,
      bestTrades: 4,
      worst: "Tuesday -4.54%",
      worstPnl: -332.9,
      worstDay: "Tuesday",
      worstPercent: -4.54,
      worstTrades: 9,
    },
    session: {
      subtitle: "30% London/NY overlap",
      overlapPercent: 30,
      data: [
        { label: "London", value: 2.67, profitPercent: 2.67, trades: 10 },
        { label: "New York", value: 0.3, profitPercent: 0.3, trades: 4 },
        { label: "Asia", value: -4.62, profitPercent: -4.62, trades: 4 },
        { label: "Outside", value: 0, profitPercent: 0, trades: 0 },
      ],
      best: "London +2.67%",
      bestPnl: 192.36,
      bestSession: "London",
      bestPercent: 2.67,
      bestTrades: 10,
      worst: "Asia -4.62%",
      worstPnl: -332.9,
      worstSession: "Asia",
      worstPercent: -4.62,
      worstTrades: 4,
    },
    pairs: {
      subtitle: "USDEUR leads with 0%",
      leadSymbol: "USDEUR",
      leadPercent: 0,
      data: [
        { label: "XAUUSD.x", value: -4.68, profitPercent: -4.68, trades: 33 },
        { label: "USDEUR", value: 0, profitPercent: 0, trades: 0 },
        { label: "EURUSD", value: 0, profitPercent: 0, trades: 0 },
        { label: "EURGBP", value: 0, profitPercent: 0, trades: 0 },
        { label: "GBPUSD", value: 0, profitPercent: 0, trades: 0 },
      ],
      best: "USDEUR +0.00%",
      bestPnl: 0,
      bestPair: "USDEUR",
      bestPercent: 0,
      bestTrades: 0,
      worst: "XAUUSD.x -4.68%",
      worstPnl: -336.8,
      worstPair: "XAUUSD.x",
      worstPercent: -4.68,
      worstTrades: 33,
    },
  },
};

/**
 * Clean zeroed overview data for a real connected MT5 account with 0 closed trades.
 */
export const EMPTY_OVERVIEW: TradingOverviewData = {
  netPnL: 0,
  netPnLChangePercent: 0,
  sparklineData: [],
  avgRealizedRR: 0,
  targetRR: 2.0,

  winRatePercent: 0,
  winRateChangePercent: 0,
  winsCount: 0,
  lossesCount: 0,
  beCount: 0,

  profitFactor: 0,

  weeklyDistribution: [
    { day: "Sunday", wins: 0, losses: 0, be: 0 },
    { day: "Monday", wins: 0, losses: 0, be: 0 },
    { day: "Tuesday", wins: 0, losses: 0, be: 0 },
    { day: "Wednesday", wins: 0, losses: 0, be: 0 },
    { day: "Thursday", wins: 0, losses: 0, be: 0 },
    { day: "Friday", wins: 0, losses: 0, be: 0 },
    { day: "Saturday", wins: 0, losses: 0, be: 0 },
  ],

  sessions: {
    london: {
      name: "London",
      timeRange: "7 AM – 1 PM UTC",
      timeRangeUtc7: "14:00 – 20:00 (UTC+7)",
      flag: "🇬🇧",
      profitPercent: 0,
      trades: 0,
      winRate: 0,
      type: "BREAKEVEN",
    },
    newYork: {
      name: "New York",
      timeRange: "1 PM – 10 PM UTC",
      timeRangeUtc7: "20:00 – 05:00 (UTC+7)",
      flag: "🇺🇸",
      profitPercent: 0,
      trades: 0,
      winRate: 0,
      type: "BREAKEVEN",
    },
    asia: {
      name: "Asia",
      timeRange: "12 AM – 6 AM UTC",
      timeRangeUtc7: "07:00 – 13:00 (UTC+7)",
      flag: "🇯🇵",
      profitPercent: 0,
      trades: 0,
      winRate: 0,
      type: "BREAKEVEN",
    },
    outside: {
      name: "Outside",
      timeRange: "Other",
      timeRangeUtc7: "Khác",
      flag: "🌐",
      profitPercent: 0,
      trades: 0,
      winRate: 0,
      type: "BREAKEVEN",
    },
  },

  cumulativePnl: {
    current: 0,
    period: 0,
    peak: 0,
    trough: 0,
    points: [],
  },

  pnlStats: {
    avgDailyPnL: 0,
    avgTradePnL: 0,
    avgWinningTrade: 0,
    avgLosingTrade: 0,
    avgWinningDay: 0,
    avgLosingDay: 0,
  },

  tradingActivity: {
    totalTrades: 0,
    winningTrades: 0,
    losingTrades: 0,
    openTrades: 0,
    tradingDays: 0,
    avgDailyVolume: 0,
  },

  streaksAndPatterns: {
    maxWinStreak: 0,
    maxLossStreak: 0,
    maxWinningDays: 0,
    maxLosingDays: 0,
  },

  costsAndFees: {
    totalCommissions: 0,
    totalSwap: 0,
  },

  dailyPnl: {
    daysCount: 0,
    points: [],
  },

  performanceOverview: {
    avgTradeWin: 0,
    avgTradeLoss: 0,
    weeklyBest: 0,
    weeklyWorst: 0,
    avgStreakWin: 0,
    avgStreakLoss: 0,
    bestTrade: 0,
    worstTrade: 0,
    monthlyBest: 0,
    monthlyWorst: 0,
    maxStreakWin: 0,
    maxStreakLoss: 0,
  },

  longShortStats: {
    totalTrades: 0,
    win: {
      totalWinners: 0,
      bestWin: 0,
      avgWin: 0,
      avgWinDuration: "—",
      avgWinStreak: 0,
      maxWinStreak: 0,
    },
    loss: {
      totalLosers: 0,
      worstLoss: 0,
      avgLoss: 0,
      avgLossDuration: "—",
      avgLossStreak: 0,
      maxLossStreak: 0,
    },
  },

  recentTrades: [],

  radars: {
    weekday: {
      subtitle: "0/7 profitable days",
      data: [
        { label: "Sunday", value: 0, profitPercent: 0, trades: 0 },
        { label: "Monday", value: 0, profitPercent: 0, trades: 0 },
        { label: "Tuesday", value: 0, profitPercent: 0, trades: 0 },
        { label: "Wednesday", value: 0, profitPercent: 0, trades: 0 },
        { label: "Thursday", value: 0, profitPercent: 0, trades: 0 },
        { label: "Friday", value: 0, profitPercent: 0, trades: 0 },
        { label: "Saturday", value: 0, profitPercent: 0, trades: 0 },
      ],
      best: "None",
      worst: "None",
    },
    session: {
      subtitle: "No session data",
      data: [
        { label: "London", value: 0, profitPercent: 0, trades: 0 },
        { label: "New York", value: 0, profitPercent: 0, trades: 0 },
        { label: "Asia", value: 0, profitPercent: 0, trades: 0 },
        { label: "Outside", value: 0, profitPercent: 0, trades: 0 },
      ],
      best: "None",
      worst: "None",
    },
    pairs: {
      subtitle: "No pairs data",
      data: [],
      best: "None",
      worst: "None",
    },
  },
};

/**
 * Calculates complete trading overview analytics from raw MT5 history and positions.
 *
 * Every section is computed from the REAL history — nothing is borrowed from
 * DEFAULT_MOCK_OVERVIEW except when there are zero closed trades at all on an unconnected demo/mock account.
 */
export function calculateTradingOverview(
  history: Mt5HistoryTrade[],
  positions: Mt5Position[],
  account: Mt5AccountSummary,
  serverOffsetHours: number = 3,
  isMock?: boolean
): TradingOverviewData {
  const trades = (history ?? []).slice();

  const isDemoMock =
    isMock !== undefined
      ? isMock
      : account.login === 88492015 || account.name === "Prop Firm Demo Account";

  if (trades.length === 0) {
    if (isDemoMock) {
      return DEFAULT_MOCK_OVERVIEW;
    }
    return {
      ...EMPTY_OVERVIEW,
      tradingActivity: {
        ...EMPTY_OVERVIEW.tradingActivity,
        openTrades: (positions || []).length,
      },
    };
  }

  // ── helpers ──────────────────────────────────────────────────────────────
  const parseDateMs = (dateStr: string | number): number => {
    if (typeof dateStr === "number") {
      return dateStr < 1e11 ? dateStr * 1000 : dateStr;
    }
    if (!dateStr) return 0;
    const trimmed = String(dateStr).trim();
    if (!trimmed) return 0;

    if (/^\d{9,13}$/.test(trimmed)) {
      const val = Number(trimmed);
      return val < 1e11 ? val * 1000 : val;
    }

    if (trimmed.endsWith("Z") || /[+-]\d{2}:?\d{2}$/.test(trimmed)) {
      const parsed = new Date(trimmed).getTime();
      if (!isNaN(parsed)) return parsed;
    }

    const match = trimmed.match(/^(\d{4})[./-](\d{2})[./-](\d{2})[\sT](\d{2}):(\d{2}):(\d{2})/);
    if (match) {
      const [, y, m, d, hh, mm, ss] = match;
      const utcMs = Date.UTC(+y, +m - 1, +d, +hh, +mm, +ss);
      return utcMs - serverOffsetHours * 3600 * 1000;
    }

    const parsed = new Date(trimmed).getTime();
    return isNaN(parsed) ? 0 : parsed;
  };

  const tradePnl = (t: Mt5HistoryTrade) =>
    (t.profit || 0) + (t.swap || 0) + (t.commission || 0);
  const closeTime = (t: Mt5HistoryTrade) => parseDateMs(t.closeTime);
  const serverTimeMs = (ts: number) => ts + serverOffsetHours * 3600 * 1000;
  const dayKey = (ts: number) => new Date(serverTimeMs(ts)).toISOString().slice(0, 10);
  const dayShort = (ts: number) =>
    new Date(serverTimeMs(ts)).toLocaleDateString("en-US", { month: "short", day: "2-digit", timeZone: "UTC" });
  const weekdayName = (ts: number) => {
    const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    return WEEKDAYS[new Date(serverTimeMs(ts)).getUTCDay()];
  };
  const fmtDuration = (ms: number) => {
    if (!ms || ms <= 0) return "—";
    const h = Math.floor(ms / 3_600_000);
    const m = Math.round((ms % 3_600_000) / 60_000);
    return h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m`;
  };

  // Sort oldest → newest once; streaks & cumulative need a stable sequence.
  const ordered = trades
    .filter((t) => t.closeTime)
    .sort((a, b) => closeTime(a) - closeTime(b));

  // Trades exist but none carry a close time → nothing real to aggregate.
  if (ordered.length === 0) {
    if (isDemoMock) {
      return DEFAULT_MOCK_OVERVIEW;
    }
    return {
      ...EMPTY_OVERVIEW,
      tradingActivity: {
        ...EMPTY_OVERVIEW.tradingActivity,
        openTrades: (positions || []).length,
      },
    };
  }

  // ── basic aggregates ─────────────────────────────────────────────────────
  let netPnL = 0;
  let grossProfit = 0;
  let grossLoss = 0;
  let winsCount = 0;
  let lossesCount = 0;
  let beCount = 0;
  let totalCommissions = 0;
  let totalSwap = 0;
  let totalVolume = 0;
  let bestWin = 0;
  let worstLoss = 0;

  const pnlSeq: number[] = [];
  for (const trade of ordered) {
    const pnl = tradePnl(trade);
    pnlSeq.push(pnl);
    netPnL += pnl;
    totalCommissions += trade.commission || 0;
    totalSwap += trade.swap || 0;
    totalVolume += trade.volume || 0;

    if (pnl > 0.01) {
      winsCount++;
      grossProfit += pnl;
      if (pnl > bestWin) bestWin = pnl;
    } else if (pnl < -0.01) {
      lossesCount++;
      grossLoss += Math.abs(pnl);
      if (pnl < worstLoss) worstLoss = pnl;
    } else {
      beCount++;
    }
  }

  const totalTrades = ordered.length;
  const winRatePercent = totalTrades > 0 ? (winsCount / totalTrades) * 100 : 0;
  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? 99 : 1.0;
  const avgWin = winsCount > 0 ? grossProfit / winsCount : 0;
  const avgLoss = lossesCount > 0 ? -grossLoss / lossesCount : 0;
  const avgRealizedRR = Math.abs(avgLoss) > 0 ? avgWin / Math.abs(avgLoss) : 0;

  // ── daily buckets (cumulative P&L + daily P&L share the same grouping) ──
  const byDay = new Map<string, { ts: number; pnl: number }>();
  ordered.forEach((t, i) => {
    const key = dayKey(closeTime(t));
    const bucket = byDay.get(key) ?? { ts: closeTime(t), pnl: 0 };
    bucket.pnl += pnlSeq[i];
    byDay.set(key, bucket);
  });
  const dayBuckets = [...byDay.entries()]
    .sort((a, b) => a[1].ts - b[1].ts)
    .map(([key, b]) => ({ key, ...b }));

  // Cumulative series (trade-by-trade for exact equity curve)
  let running = 0;
  const cumulativePoints: CumulativePnlPoint[] = ordered.map((t, i) => {
    const pnl = pnlSeq[i];
    running += pnl;

    const ts = closeTime(t);
    let dateStr = dayKey(ts);
    if (ts > 0) {
      const d = new Date(serverTimeMs(ts));
      const day = String(d.getUTCDate()).padStart(2, "0");
      const month = String(d.getUTCMonth() + 1).padStart(2, "0");
      const hours = String(d.getUTCHours()).padStart(2, "0");
      const mins = String(d.getUTCMinutes()).padStart(2, "0");
      dateStr = `${day}/${month} ${hours}:${mins}`;
    }

    return {
      date: dateStr,
      pnl: round2(pnl),
      cumulativePnl: round2(running),
    };
  });

  // Mark global peak / trough on the cumulative curve
  let peakVal = -Infinity;
  let troughVal = Infinity;
  let peakIdx = -1;
  let troughIdx = -1;
  cumulativePoints.forEach((p, i) => {
    if (p.cumulativePnl > peakVal) {
      peakVal = p.cumulativePnl;
      peakIdx = i;
    }
    if (p.cumulativePnl < troughVal) {
      troughVal = p.cumulativePnl;
      troughIdx = i;
    }
  });
  if (peakIdx >= 0) cumulativePoints[peakIdx].isPeak = true;
  if (troughIdx >= 0) cumulativePoints[troughIdx].isTrough = true;
  const currentPnl = cumulativePoints.length
    ? cumulativePoints[cumulativePoints.length - 1].cumulativePnl
    : 0;
  const peakPnl = cumulativePoints.length ? peakVal : 0;
  const troughPnl = cumulativePoints.length ? troughVal : 0;

  // ── daily P&L (per-day bars + 7-day MA) ─────────────────────────────────
  const dailyPoints: DailyPnlPoint[] = dayBuckets.map((d) => ({
    date: dayShort(d.ts),
    fullDate: d.key,
    ts: d.ts,
    pnl: round2(d.pnl),
  }));
  dailyPoints.forEach((p, i) => {
    const window = dailyPoints.slice(Math.max(0, i - 6), i + 1);
    p.ma7 = round2(window.reduce((s, w) => s + w.pnl, 0) / window.length);
  });
  let bestDayIdx = -1;
  let worstDayIdx = -1;
  let bestDayVal = -Infinity;
  let worstDayVal = Infinity;
  dailyPoints.forEach((p, i) => {
    if (p.pnl > bestDayVal) {
      bestDayVal = p.pnl;
      bestDayIdx = i;
    }
    if (p.pnl < worstDayVal) {
      worstDayVal = p.pnl;
      worstDayIdx = i;
    }
  });
  if (bestDayIdx >= 0) dailyPoints[bestDayIdx].isBest = true;
  if (worstDayIdx >= 0) dailyPoints[worstDayIdx].isWorst = true;
  const daysCount = dayBuckets.length;

  // ── weekday distribution ─────────────────────────────────────────────────
  const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const weekdayAgg = new Map<string, { wins: number; losses: number; be: number; pnl: number; trades: number }>();
  WEEKDAYS.forEach((d) => weekdayAgg.set(d, { wins: 0, losses: 0, be: 0, pnl: 0, trades: 0 }));
  for (const trade of ordered) {
    const pnl = tradePnl(trade);
    const agg = weekdayAgg.get(weekdayName(closeTime(trade)))!;
    agg.trades++;
    agg.pnl += pnl;
    if (pnl > 0.01) agg.wins++;
    else if (pnl < -0.01) agg.losses++;
    else agg.be++;
  }
  const weeklyDistribution: WeekdayDistribution[] = WEEKDAYS.map((day) => {
    const a = weekdayAgg.get(day)!;
    return { day, wins: a.wins, losses: a.losses, be: a.be };
  });

  // ── sessions (UTC hours) ─────────────────────────────────────────────────
  type SessionKey = "london" | "newYork" | "asia" | "outside";
  const SESSION_META: Record<SessionKey, { name: string; timeRange: string; timeRangeUtc7: string; flag: string }> = {
    london: { name: "London", timeRange: "7 AM – 1 PM UTC", timeRangeUtc7: "14:00 – 20:00 (UTC+7)", flag: "🇬🇧" },
    newYork: { name: "New York", timeRange: "1 PM – 10 PM UTC", timeRangeUtc7: "20:00 – 05:00 (UTC+7)", flag: "🇺🇸" },
    asia: { name: "Asia", timeRange: "12 AM – 6 AM UTC", timeRangeUtc7: "07:00 – 13:00 (UTC+7)", flag: "🇯🇵" },
    outside: { name: "Outside", timeRange: "Other", timeRangeUtc7: "Khác", flag: "🌐" },
  };
  const sessionOf = (ts: number): SessionKey => {
    const h = new Date(ts).getUTCHours();
    if (h < 7) return "asia";
    if (h < 13) return "london";
    if (h < 22) return "newYork";
    return "outside";
  };
  const sessionAgg = new Map<SessionKey, { pnl: number; trades: number; wins: number }>(
    (Object.keys(SESSION_META) as SessionKey[]).map((k) => [k, { pnl: 0, trades: 0, wins: 0 }]),
  );
  for (const trade of ordered) {
    const pnl = tradePnl(trade);
    const agg = sessionAgg.get(sessionOf(closeTime(trade)))!;
    agg.pnl += pnl;
    agg.trades++;
    if (pnl > 0.01) agg.wins++;
  }
  const baseBalance = account.initialBalance || account.balance || 100000;
  const buildSession = (key: SessionKey): SessionPerformance => {
    const a = sessionAgg.get(key)!;
    const profitPercent = (a.pnl / baseBalance) * 100;
    return {
      ...SESSION_META[key],
      profitPercent: round2(profitPercent),
      trades: a.trades,
      winRate: a.trades > 0 ? (a.wins / a.trades) * 100 : 0,
      type: profitPercent > 0.005 ? "PROFIT" : profitPercent < -0.005 ? "LOSS" : "BREAKEVEN",
    };
  };
  const sessions = {
    london: buildSession("london"),
    newYork: buildSession("newYork"),
    asia: buildSession("asia"),
    outside: buildSession("outside"),
  };
  // ── streaks (trade sequence) ─────────────────────────────────────────────
  const streakStats = (seq: number[]) => {
    let maxWin = 0;
    let maxLoss = 0;
    let curWin = 0;
    let curLoss = 0;
    const winStreaks: number[] = [];
    const lossStreaks: number[] = [];
    for (const p of seq) {
      if (p > 0.01) {
        if (curLoss > 0) {
          lossStreaks.push(curLoss);
          curLoss = 0;
        }
        curWin++;
        maxWin = Math.max(maxWin, curWin);
      } else if (p < -0.01) {
        if (curWin > 0) {
          winStreaks.push(curWin);
          curWin = 0;
        }
        curLoss++;
        maxLoss = Math.max(maxLoss, curLoss);
      } else {
        if (curWin > 0) winStreaks.push(curWin);
        if (curLoss > 0) lossStreaks.push(curLoss);
        curWin = 0;
        curLoss = 0;
      }
    }
    if (curWin > 0) winStreaks.push(curWin);
    if (curLoss > 0) lossStreaks.push(curLoss);
    const avg = (arr: number[]) =>
      arr.length ? arr.reduce((s, n) => s + n, 0) / arr.length : 0;
    return {
      maxWinStreak: maxWin,
      maxLossStreak: maxLoss,
      avgWinStreak: avg(winStreaks),
      avgLossStreak: avg(lossStreaks),
    };
  };
  const streaks = streakStats(pnlSeq);

  // ── day streaks (winning/losing days) ────────────────────────────────────
  const dayStreakStats = (dayPnl: number[]) => {
    let maxWinning = 0;
    let maxLosing = 0;
    let curW = 0;
    let curL = 0;
    for (const p of dayPnl) {
      if (p > 0.01) {
        curW++;
        curL = 0;
        maxWinning = Math.max(maxWinning, curW);
      } else if (p < -0.01) {
        curL++;
        curW = 0;
        maxLosing = Math.max(maxLosing, curL);
      } else {
        curW = 0;
        curL = 0;
      }
    }
    return { maxWinningDays: maxWinning, maxLosingDays: maxLosing };
  };
  const dayStreaks = dayStreakStats(dayBuckets.map((d) => d.pnl));

  // ── P&L statistics ───────────────────────────────────────────────────────
  const winningDays = dayBuckets.filter((d) => d.pnl > 0.01);
  const losingDays = dayBuckets.filter((d) => d.pnl < -0.01);
  const sum = (arr: number[]) => arr.reduce((s, n) => s + n, 0);
  const avgOf = (arr: number[]) => (arr.length ? sum(arr) / arr.length : 0);
  const pnlStats = {
    avgDailyPnL: round2(daysCount > 0 ? netPnL / daysCount : 0),
    avgTradePnL: round2(totalTrades > 0 ? netPnL / totalTrades : 0),
    avgWinningTrade: round2(avgWin),
    avgLosingTrade: round2(avgLoss),
    avgWinningDay: round2(avgOf(winningDays.map((d) => d.pnl))),
    avgLosingDay: round2(avgOf(losingDays.map((d) => d.pnl))),
  };

  // ── trading activity ─────────────────────────────────────────────────────
  const tradingActivity = {
    totalTrades,
    winningTrades: winsCount,
    losingTrades: lossesCount,
    openTrades: positions?.length ?? 0,
    tradingDays: daysCount,
    avgDailyVolume: round2(daysCount > 0 ? totalVolume / daysCount : 0),
  };

  // ── performance overview ─────────────────────────────────────────────────
  const weekKey = (ts: number) => {
    const d = new Date(ts);
    const start = new Date(d);
    start.setUTCDate(d.getUTCDate() - d.getUTCDay());
    return start.toISOString().slice(0, 10);
  };
  const monthKey = (ts: number) => new Date(ts).toISOString().slice(0, 7);

  const byWeek = new Map<string, number>();
  const byMonth = new Map<string, number>();
  ordered.forEach((t, i) => {
    const ts = closeTime(t);
    const p = pnlSeq[i];
    const wK = weekKey(ts);
    const mK = monthKey(ts);
    byWeek.set(wK, (byWeek.get(wK) ?? 0) + p);
    byMonth.set(mK, (byMonth.get(mK) ?? 0) + p);
  });
  const weeklyPnLs = [...byWeek.values()];
  const monthlyPnLs = [...byMonth.values()];

  const performanceOverview = {
    avgTradeWin: round2(avgWin),
    avgTradeLoss: round2(avgLoss),
    weeklyBest: round2(weeklyPnLs.length ? Math.max(...weeklyPnLs) : 0),
    weeklyWorst: round2(weeklyPnLs.length ? Math.min(...weeklyPnLs) : 0),
    avgStreakWin: round2(streaks.avgWinStreak),
    avgStreakLoss: round2(streaks.avgLossStreak),
    bestTrade: round2(bestWin),
    worstTrade: round2(worstLoss),
    monthlyBest: round2(monthlyPnLs.length ? Math.max(...monthlyPnLs) : 0),
    monthlyWorst: round2(monthlyPnLs.length ? Math.min(...monthlyPnLs) : 0),
    maxStreakWin: streaks.maxWinStreak,
    maxStreakLoss: streaks.maxLossStreak,
  };

  // ── long / short stats ───────────────────────────────────────────────────
  const winTrades = ordered.filter((t) => tradePnl(t) > 0.01);
  const lossTrades = ordered.filter((t) => tradePnl(t) < -0.01);
  const avgDuration = (arr: Mt5HistoryTrade[]) => {
    if (!arr.length) return "—";
    const totalMs = arr.reduce((s, t) => {
      const open = parseDateMs(t.openTime || 0);
      const close = parseDateMs(t.closeTime);
      return s + (close > open ? close - open : 0);
    }, 0);
    return fmtDuration(totalMs / arr.length);
  };
  const winPnlSeq = winTrades.map(tradePnl);
  const lossPnlSeq = lossTrades.map((t) => -tradePnl(t));
  const longShortStats = {
    totalTrades,
    win: {
      totalWinners: winTrades.length,
      bestWin: round2(Math.max(...winPnlSeq, 0)),
      avgWin: round2(avgOf(winPnlSeq)),
      avgWinDuration: avgDuration(winTrades),
      avgWinStreak: round2(streaks.avgWinStreak),
      maxWinStreak: streaks.maxWinStreak,
    },
    loss: {
      totalLosers: lossTrades.length,
      worstLoss: round2(-Math.max(...lossPnlSeq, 0)),
      avgLoss: round2(-avgOf(lossPnlSeq)),
      avgLossDuration: avgDuration(lossTrades),
      avgLossStreak: round2(streaks.avgLossStreak),
      maxLossStreak: streaks.maxLossStreak,
    },
  };

  // ── recent trades ────────────────────────────────────────────────────────
  const recentTrades: RecentTradeItem[] = ordered
    .slice(-5)
    .reverse()
    .map((h) => {
      const d = new Date(closeTime(h));
      const dd = String(d.getUTCDate()).padStart(2, "0");
      const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
      const yy = String(d.getUTCFullYear()).slice(-2);
      return {
        id: h.ticket,
        closeDate: `${dd}/${mm}/${yy}`,
        symbol: h.symbol,
        pnl: round2(tradePnl(h)),
        type: h.type,
      };
    });

  // ── radars: trade counts per group (stable, honest MT5 data) ─────────────
  // Values are NUMBER OF TRADES per weekday/session/symbol — unlike a P&L
  // share, adding one trade only bumps its own group, so the radar keeps its
  // shape across polls instead of distorting.
  const fmtBestWorst = (label: string, a: { pnl: number; trades: number }) =>
    `${label} ${a.pnl >= 0 ? "+" : ""}$${round2(a.pnl)} (${a.trades} trades)`;

  // Weekday radar: plot profitPercent per weekday
  const weekdayRadarData = WEEKDAYS.map((day) => {
    const a = weekdayAgg.get(day)!;
    const profitPercent = round2((a.pnl / baseBalance) * 100);
    return {
      label: day,
      value: profitPercent,
      profitPercent,
      pnl: round2(a.pnl),
      trades: a.trades,
    };
  });
  const activeWeekdays = [...weekdayAgg.entries()]
    .filter(([, a]) => a.trades > 0)
    .sort((a, b) => b[1].pnl - a[1].pnl);
  const weekdayBest = activeWeekdays.length > 0 ? activeWeekdays[0] : null;
  const weekdayWorst =
    activeWeekdays.length > 1 && activeWeekdays[activeWeekdays.length - 1][1].pnl < activeWeekdays[0][1].pnl
      ? activeWeekdays[activeWeekdays.length - 1]
      : null;

  // Session radar: plot profitPercent per session
  const sessionRadarData = (Object.keys(SESSION_META) as SessionKey[]).map((k) => {
    const a = sessionAgg.get(k)!;
    const profitPercent = round2((a.pnl / baseBalance) * 100);
    return {
      label: SESSION_META[k].name,
      value: profitPercent,
      profitPercent,
      pnl: round2(a.pnl),
      trades: a.trades,
    };
  });
  const activeSessions = (Object.keys(SESSION_META) as SessionKey[])
    .map((k) => ({
      key: k,
      ...SESSION_META[k],
      pnl: sessionAgg.get(k)!.pnl,
      trades: sessionAgg.get(k)!.trades,
    }))
    .filter((s) => s.trades > 0)
    .sort((a, b) => b.pnl - a.pnl);
  const sessionBest = activeSessions.length > 0 ? activeSessions[0] : null;
  const sessionWorst =
    activeSessions.length > 1 && activeSessions[activeSessions.length - 1].pnl < activeSessions[0].pnl
      ? activeSessions[activeSessions.length - 1]
      : null;

  // Pairs radar: top 5 symbols by P&L
  const DEFAULT_PAIRS = ["XAUUSD.x", "USDEUR", "EURUSD", "EURGBP", "GBPUSD"];
  const pairAgg = new Map<string, { pnl: number; trades: number }>();
  for (const trade of ordered) {
    const agg = pairAgg.get(trade.symbol) ?? { pnl: 0, trades: 0 };
    agg.pnl += tradePnl(trade);
    agg.trades++;
    pairAgg.set(trade.symbol, agg);
  }

  const actualPairs = [...pairAgg.entries()].map(([symbol, a]) => ({
    label: symbol,
    pnl: a.pnl,
    trades: a.trades,
    profitPercent: round2((a.pnl / baseBalance) * 100),
  }));

  const pairDataMap = new Map<string, { label: string; pnl: number; trades: number; profitPercent: number }>();
  for (const p of actualPairs) {
    pairDataMap.set(p.label, p);
  }
  for (const defSymbol of DEFAULT_PAIRS) {
    if (pairDataMap.size >= 5) break;
    if (!pairDataMap.has(defSymbol)) {
      pairDataMap.set(defSymbol, { label: defSymbol, pnl: 0, trades: 0, profitPercent: 0 });
    }
  }

  const top5Pairs = [...pairDataMap.values()].slice(0, 5);
  const pairsRadarData = top5Pairs.map((p) => ({
    label: p.label,
    value: p.profitPercent,
    profitPercent: p.profitPercent,
    pnl: round2(p.pnl),
    trades: p.trades,
  }));

  const sortedPairsByPnl = [...top5Pairs].sort((a, b) => b.pnl - a.pnl);
  const pairsBestItem = sortedPairsByPnl[0];
  const pairsWorstItem =
    sortedPairsByPnl.length > 1 && sortedPairsByPnl[sortedPairsByPnl.length - 1].pnl < sortedPairsByPnl[0].pnl
      ? sortedPairsByPnl[sortedPairsByPnl.length - 1]
      : null;

  const leadPair = actualPairs.length > 0 ? [...actualPairs].sort((a, b) => b.trades - a.trades)[0] : null;
  const leadSymbol = pairsBestItem ? pairsBestItem.label : (leadPair ? leadPair.label : "USDEUR");
  const leadPercent = totalTrades > 0 && leadPair && leadPair.label === leadSymbol ? round2((leadPair.trades / totalTrades) * 100) : 0;

  const profitableWeekdaysCount = [...weekdayAgg.values()].filter((a) => a.pnl > 0.01).length;
  const londonTrades = sessionAgg.get("london")?.trades ?? 0;
  const nyTrades = sessionAgg.get("newYork")?.trades ?? 0;
  const overlapPercent = totalTrades > 0 ? round2(((londonTrades + nyTrades) / totalTrades) * 100) : 30;

  const radars = {
    weekday: {
      subtitle: `${profitableWeekdaysCount}/7 profitable days`,
      data: weekdayRadarData,
      best: weekdayBest ? `${weekdayBest[0]} ${weekdayBest[1].pnl >= 0 ? "+" : ""}${round2((weekdayBest[1].pnl / baseBalance) * 100)}%` : "None",
      bestPnl: weekdayBest ? weekdayBest[1].pnl : undefined,
      bestTrades: weekdayBest ? weekdayBest[1].trades : 0,
      bestDay: weekdayBest ? weekdayBest[0] : undefined,
      bestPercent: weekdayBest ? round2((weekdayBest[1].pnl / baseBalance) * 100) : 0,
      worst: weekdayWorst ? `${weekdayWorst[0]} ${round2((weekdayWorst[1].pnl / baseBalance) * 100)}%` : "None",
      worstPnl: weekdayWorst ? weekdayWorst[1].pnl : undefined,
      worstTrades: weekdayWorst ? weekdayWorst[1].trades : 0,
      worstDay: weekdayWorst ? weekdayWorst[0] : undefined,
      worstPercent: weekdayWorst ? round2((weekdayWorst[1].pnl / baseBalance) * 100) : 0,
    },
    session: {
      subtitle: `${overlapPercent}% London/NY overlap`,
      overlapPercent,
      data: sessionRadarData,
      best: sessionBest ? `${sessionBest.name} ${sessionBest.pnl >= 0 ? "+" : ""}${round2((sessionBest.pnl / baseBalance) * 100)}%` : "None",
      bestPnl: sessionBest ? sessionBest.pnl : undefined,
      bestSession: sessionBest ? sessionBest.name : undefined,
      bestPercent: sessionBest ? round2((sessionBest.pnl / baseBalance) * 100) : 0,
      bestTrades: sessionBest ? sessionBest.trades : 0,
      worst: sessionWorst ? `${sessionWorst.name} ${round2((sessionWorst.pnl / baseBalance) * 100)}%` : "None",
      worstPnl: sessionWorst ? sessionWorst.pnl : undefined,
      worstSession: sessionWorst ? sessionWorst.name : undefined,
      worstPercent: sessionWorst ? round2((sessionWorst.pnl / baseBalance) * 100) : 0,
      worstTrades: sessionWorst ? sessionWorst.trades : 0,
    },
    pairs: {
      subtitle: `${leadSymbol} leads with ${leadPercent}%`,
      leadSymbol,
      leadPercent,
      data: pairsRadarData,
      best: pairsBestItem ? `${pairsBestItem.label} ${pairsBestItem.pnl >= 0 ? "+" : ""}${pairsBestItem.profitPercent}%` : "None",
      bestPnl: pairsBestItem ? pairsBestItem.pnl : undefined,
      bestPair: pairsBestItem ? pairsBestItem.label : undefined,
      bestPercent: pairsBestItem ? pairsBestItem.profitPercent : 0,
      bestTrades: pairsBestItem ? pairsBestItem.trades : 0,
      worst: pairsWorstItem ? `${pairsWorstItem.label} ${pairsWorstItem.profitPercent}%` : "None",
      worstPnl: pairsWorstItem ? pairsWorstItem.pnl : undefined,
      worstPair: pairsWorstItem ? pairsWorstItem.label : undefined,
      worstPercent: pairsWorstItem ? pairsWorstItem.profitPercent : 0,
      worstTrades: pairsWorstItem ? pairsWorstItem.trades : 0,
    },
  };

  // ── sparkline: cumulative P&L over time ──────────────────────────────────
  const sparklineData = cumulativePoints.map((p, i) => ({
    date: dayShort(dayBuckets[i]?.ts ?? parseDateMs(p.date)),
    value: p.cumulativePnl,
  }));

  const calcNetPnLPercent = round2((netPnL / baseBalance) * 100);

  return {
    netPnL: round2(netPnL),
    netPnLChangePercent: calcNetPnLPercent,
    sparklineData: sparklineData.length > 0 ? sparklineData : [{ date: "Day 1", value: 0 }],
    avgRealizedRR: round2(avgRealizedRR),
    targetRR: 2.0,
    winRatePercent: round2(winRatePercent),
    winRateChangePercent: 0,
    winsCount,
    lossesCount,
    beCount,
    profitFactor: round2(profitFactor),
    weeklyDistribution,
    sessions,
    cumulativePnl: {
      points: cumulativePoints,
      current: round2(currentPnl),
      period: round2(netPnL),
      peak: round2(peakPnl),
      trough: round2(troughPnl),
      bestDayDate: cumulativePoints[bestDayIdx]?.date,
      worstDayDate: cumulativePoints[worstDayIdx]?.date,
    },
    pnlStats,
    tradingActivity,
    streaksAndPatterns: {
      maxWinStreak: streaks.maxWinStreak,
      maxLossStreak: streaks.maxLossStreak,
      maxWinningDays: dayStreaks.maxWinningDays,
      maxLosingDays: dayStreaks.maxLosingDays,
    },
    costsAndFees: {
      totalCommissions: round2(totalCommissions),
      totalSwap: round2(totalSwap),
    },
    dailyPnl: {
      points: dailyPoints,
      bestDayDate: dailyPoints[bestDayIdx]?.date,
      worstDayDate: dailyPoints[worstDayIdx]?.date,
      daysCount,
    },
    performanceOverview,
    longShortStats,
    recentTrades,
    radars,
  };
}

const round2 = (n: number) => parseFloat(n.toFixed(2));
