import type { TradingOverviewData } from "./analytics-types";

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
      { date: "2026-07-22", fullDate: "2026-07-22", ts: Date.UTC(2026, 6, 22), pnl: -150.0, cumulativePnl: -150.0 },
      { date: "2026-07-24", fullDate: "2026-07-24", ts: Date.UTC(2026, 6, 24), pnl: 250.0, cumulativePnl: 100.0, isPeak: true },
      { date: "2026-07-26", fullDate: "2026-07-26", ts: Date.UTC(2026, 6, 26), pnl: -307.5, cumulativePnl: -207.5, isTrough: true },
      { date: "2026-07-28", fullDate: "2026-07-28", ts: Date.UTC(2026, 6, 28), pnl: 380.0, cumulativePnl: 172.5 },
      { date: "2026-07-30", fullDate: "2026-07-30", ts: Date.UTC(2026, 6, 30), pnl: 147.5, cumulativePnl: 320.0 },
      { date: "2026-08-03", fullDate: "2026-08-03", ts: Date.UTC(2026, 7, 3), pnl: 199.7, cumulativePnl: 519.7, isPeak: true },
      { date: "2026-08-07", fullDate: "2026-08-07", ts: Date.UTC(2026, 7, 7), pnl: -520.24, cumulativePnl: -0.54 },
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
    totalSwap: -6.5,
  },

  dailyPnl: {
    daysCount: 11,
    bestDayDate: "Jul 23",
    worstDayDate: "Aug 6",
    points: [
      { date: "Jul 22", fullDate: "2026-07-22", ts: Date.UTC(2026, 6, 22), pnl: -120, ma7: -50 },
      { date: "Jul 23", fullDate: "2026-07-23", ts: Date.UTC(2026, 6, 23), pnl: 222.24, ma7: 10, isBest: true },
      { date: "Jul 24", fullDate: "2026-07-24", ts: Date.UTC(2026, 6, 24), pnl: -320, ma7: -20 },
      { date: "Jul 28", fullDate: "2026-07-28", ts: Date.UTC(2026, 6, 28), pnl: 140, ma7: 15 },
      { date: "Jul 29", fullDate: "2026-07-29", ts: Date.UTC(2026, 6, 29), pnl: 160, ma7: 35 },
      { date: "Jul 30", fullDate: "2026-07-30", ts: Date.UTC(2026, 6, 30), pnl: 200, ma7: 55 },
      { date: "Jul 31", fullDate: "2026-07-31", ts: Date.UTC(2026, 6, 31), pnl: -350, ma7: 20 },
      { date: "Aug 3", fullDate: "2026-08-03", ts: Date.UTC(2026, 7, 3), pnl: 180, ma7: 65.38 },
      { date: "Aug 5", fullDate: "2026-08-05", ts: Date.UTC(2026, 7, 5), pnl: 190, ma7: 50 },
      { date: "Aug 6", fullDate: "2026-08-06", ts: Date.UTC(2026, 7, 6), pnl: -380, ma7: -30, isWorst: true },
      { date: "Aug 7", fullDate: "2026-08-07", ts: Date.UTC(2026, 7, 7), pnl: -120, ma7: -45 },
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
      subtitle: "XAUUSD.x leads with 100%",
      leadSymbol: "XAUUSD.x",
      leadPercent: 100,
      data: [
        { label: "XAUUSD.x", value: -4.68, profitPercent: -4.68, trades: 33 },
        { label: "EURUSD", value: 0, profitPercent: 0, trades: 0 },
        { label: "GBPUSD", value: 0, profitPercent: 0, trades: 0 },
        { label: "USDJPY", value: 0, profitPercent: 0, trades: 0 },
        { label: "AUDUSD", value: 0, profitPercent: 0, trades: 0 },
      ],
      best: "XAUUSD.x -4.68%",
      bestPnl: -336.8,
      bestPair: "XAUUSD.x",
      bestPercent: -4.68,
      bestTrades: 33,
      worst: "None",
      worstPnl: undefined,
      worstPair: undefined,
      worstPercent: 0,
      worstTrades: 0,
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
