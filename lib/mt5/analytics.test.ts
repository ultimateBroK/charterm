import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculateTradingOverview } from "./analytics";
import type { Mt5HistoryTrade, Mt5Position, Mt5AccountSummary } from "./types";

const ACCOUNT: Mt5AccountSummary = {
  login: 88492015,
  broker: "FTMO",
  server: "FTMO-Demo",
  currency: "USD",
  balance: 102450.8,
  equity: 102450.8,
  margin: 1850,
  freeMargin: 100600.8,
  marginLevel: 553.8,
  floatingProfit: 2450.8,
  leverage: 100,
  isLive: false,
  lastUpdated: "2026-08-09T12:00:00.000Z",
};

const trade = (
  overrides: Partial<Mt5HistoryTrade> & Pick<Mt5HistoryTrade, "ticket" | "profit" | "closeTime">
): Mt5HistoryTrade => ({
  symbol: "XAUUSD.x",
  type: "BUY",
  volume: 0.1,
  openPrice: 2400,
  closePrice: 2410,
  swap: 0,
  commission: 0,
  openTime: "2026-08-08T08:00:00.000Z",
  ...overrides,
});

const emptyPositions: Mt5Position[] = [];

describe("calculateTradingOverview", () => {
  it("computes everything from real history — no mock leakage for 2 trades", () => {
    const history = [
      trade({ ticket: 1, profit: 100, closeTime: "2026-08-07T09:00:00.000Z" }), // win
      trade({ ticket: 2, profit: -40, type: "SELL", closeTime: "2026-08-08T14:30:00.000Z" }), // loss
    ];
    const data = calculateTradingOverview(history, emptyPositions, ACCOUNT);

    assert.equal(data.netPnL, 60);
    assert.equal(data.winsCount, 1);
    assert.equal(data.lossesCount, 1);
    assert.equal(data.beCount, 0);
    assert.equal(data.tradingActivity.totalTrades, 2);
    assert.equal(data.recentTrades.length, 2);
    // cumulative curve built from the 2 real trades
    assert.equal(data.cumulativePnl.current, 60);
    assert.equal(data.dailyPnl.daysCount, 2);
  });

  it("computes net P&L, win rate, profit factor and R:R from real trades", () => {
    const history = [
      trade({ ticket: 1, profit: 200, closeTime: "2026-08-07T09:00:00.000Z" }),
      trade({ ticket: 2, profit: -50, closeTime: "2026-08-08T10:00:00.000Z" }),
      trade({ ticket: 3, profit: 150, closeTime: "2026-08-09T11:00:00.000Z" }),
    ];
    const data = calculateTradingOverview(history, emptyPositions, ACCOUNT);

    assert.equal(data.netPnL, 300);
    assert.equal(data.winsCount, 2);
    assert.equal(data.lossesCount, 1);
    assert.equal(data.winRatePercent, 66.67);
    assert.equal(data.profitFactor, 350 / 50); // 7
    // avg win 175, avg loss -50 → R:R 3.5
    assert.equal(data.avgRealizedRR, 3.5);
    assert.equal(data.tradingActivity.totalTrades, 3);
    assert.equal(data.tradingActivity.winningTrades, 2);
    assert.equal(data.tradingActivity.losingTrades, 1);
    assert.equal(data.tradingActivity.openTrades, 0);
  });

  it("derives sessions, weekly distribution, cumulative P&L and daily P&L from close times", () => {
    const history = [
      // London session (09:00 UTC), Monday
      trade({ ticket: 1, profit: 100, closeTime: "2026-08-03T09:00:00.000Z" }),
      // New York session (14:30 UTC), same Monday
      trade({ ticket: 2, profit: -40, closeTime: "2026-08-03T14:30:00.000Z" }),
      // Asia session (03:00 UTC), Tuesday
      trade({ ticket: 3, profit: 60, closeTime: "2026-08-04T03:00:00.000Z" }),
    ];
    const data = calculateTradingOverview(history, emptyPositions, ACCOUNT);

    // sessions: london +100, newYork -40, asia +60 (ACCOUNT.balance = 102450.8)
    assert.equal(data.sessions.london.trades, 1);
    assert.equal(data.sessions.newYork.trades, 1);
    assert.equal(data.sessions.asia.trades, 1);
    assert.equal(data.sessions.london.profitPercent, 0.1); // 100 / 102450.8 * 100 = 0.1%
    assert.equal(data.sessions.newYork.profitPercent, -0.04); // -40 / 102450.8 * 100 = -0.04%
    assert.equal(data.sessions.asia.profitPercent, 0.06); // 60 / 102450.8 * 100 = 0.06%
    assert.equal(data.sessions.london.type, "PROFIT");
    assert.equal(data.sessions.newYork.type, "LOSS");

    // weekly: Monday 2 trades, Tuesday 1 trade
    const monday = data.weeklyDistribution.find((d) => d.day === "Monday");
    const tuesday = data.weeklyDistribution.find((d) => d.day === "Tuesday");
    assert.ok(monday);
    assert.equal(monday.wins, 1);
    assert.equal(monday.losses, 1);
    assert.ok(tuesday);
    assert.equal(tuesday.wins, 1);

    // cumulative: trade-by-trade (3 trades), +120 total (100 - 40 + 60)
    assert.equal(data.cumulativePnl.points.length, 3);
    assert.equal(data.cumulativePnl.current, 120);
    assert.equal(data.cumulativePnl.period, 120);
    assert.equal(data.dailyPnl.daysCount, 2);
    assert.equal(data.dailyPnl.points.length, 2);
  });

  it("returns mock fallback when unconnected demo mode, but returns EMPTY_OVERVIEW when connected MT5 account has 0 trades", () => {
    // Unconnected demo mode (ACCOUNT.login === 88492015)
    const mockOverview = calculateTradingOverview([], emptyPositions, ACCOUNT, 3, true);
    assert.equal(mockOverview.netPnL, 12.0); // DEFAULT_MOCK_OVERVIEW signature value
    assert.equal(mockOverview.winsCount, 9);

    // Connected real MT5 account with 0 trades
    const realAccount: Mt5AccountSummary = { ...ACCOUNT, login: 414233820, broker: "Goat Funded Ltd." };
    const emptyOverview = calculateTradingOverview([], emptyPositions, realAccount, 3, false);
    assert.equal(emptyOverview.netPnL, 0);
    assert.equal(emptyOverview.winRatePercent, 0);
    assert.equal(emptyOverview.winsCount, 0);
    assert.equal(emptyOverview.lossesCount, 0);
    assert.equal(emptyOverview.profitFactor, 0);
    assert.equal(emptyOverview.avgRealizedRR, 0);
    assert.equal(emptyOverview.tradingActivity.totalTrades, 0);
  });

  it("computes streaks, performance overview and long/short stats from sequence", () => {
    const history = [
      trade({ ticket: 1, profit: 10, openTime: "2026-08-01T08:00:00.000Z", closeTime: "2026-08-01T09:00:00.000Z" }),
      trade({ ticket: 2, profit: 20, openTime: "2026-08-01T10:00:00.000Z", closeTime: "2026-08-01T11:00:00.000Z" }),
      trade({ ticket: 3, profit: -30, openTime: "2026-08-01T12:00:00.000Z", closeTime: "2026-08-01T13:00:00.000Z" }),
      trade({ ticket: 4, profit: 40, openTime: "2026-08-01T14:00:00.000Z", closeTime: "2026-08-01T15:00:00.000Z" }),
    ];
    const data = calculateTradingOverview(history, emptyPositions, ACCOUNT);

    assert.equal(data.streaksAndPatterns.maxWinStreak, 2);
    assert.equal(data.streaksAndPatterns.maxLossStreak, 1);
    assert.equal(data.performanceOverview.bestTrade, 40);
    assert.equal(data.performanceOverview.worstTrade, -30);
    assert.equal(data.longShortStats.win.totalWinners, 3);
    assert.equal(data.longShortStats.loss.totalLosers, 1);
    assert.equal(data.longShortStats.win.avgWinDuration, "1h 00m");
    assert.equal(data.recentTrades.length, 4);
    assert.equal(data.recentTrades[0].symbol, "XAUUSD.x");
  });

  it("aggregates radars (weekday, session, pairs) from real data", () => {
    const history = [
      trade({ ticket: 1, symbol: "XAUUSD.x", profit: 80, closeTime: "2026-08-03T09:00:00.000Z" }), // Monday London
      trade({ ticket: 2, symbol: "EURUSD", profit: -20, closeTime: "2026-08-03T15:00:00.000Z" }), // Monday NY
      trade({ ticket: 3, symbol: "XAUUSD.x", profit: 40, closeTime: "2026-08-04T04:00:00.000Z" }), // Tuesday Asia
    ];
    const data = calculateTradingOverview(history, emptyPositions, ACCOUNT);

    // Radar values plot profitPercent per group
    assert.equal(data.radars.weekday.data.length, 7);
    const monday = data.radars.weekday.data.find((d) => d.label === "Monday");
    assert.ok(monday);
    assert.equal(monday.value, 0.06);
    assert.equal(data.radars.weekday.subtitle, "2/7 profitable days");
    assert.equal(data.radars.weekday.best, "Monday +0.06%");

    assert.equal(data.radars.session.data.length, 4);
    const london = data.radars.session.data.find((d) => d.label === "London");
    const newYork = data.radars.session.data.find((d) => d.label === "New York");
    assert.ok(london && newYork);
    assert.equal(london.value, 0.08);
    assert.equal(newYork.value, -0.02);

    assert.equal(data.radars.pairs.data.length, 5);
    const xau = data.radars.pairs.data.find((d) => d.label === "XAUUSD.x");
    assert.ok(xau);
    assert.equal(xau.value, 0.12);
    assert.equal(data.radars.pairs.best, "XAUUSD.x +0.12%");
    assert.equal(data.radars.pairs.leadSymbol, "XAUUSD.x");
    assert.equal(data.radars.pairs.leadPercent, 66.67);
    assert.equal(data.radars.pairs.subtitle, "XAUUSD.x leads with 66.67%");
  });

  it("handles broker suffixes (.x) without duplicate base symbols and calculates correct lead pair", () => {
    // Exact user screenshot scenario:
    // EURUSD.x: 2 trades, profit +400 (+0.39%)
    // XAUUSD.x: 16 trades, profit -7468 (-7.29%)
    const history: Mt5HistoryTrade[] = [
      trade({ ticket: 1, symbol: "EURUSD.x", profit: 200, closeTime: "2026-08-01T10:00:00.000Z" }),
      trade({ ticket: 2, symbol: "EURUSD.x", profit: 200, closeTime: "2026-08-01T11:00:00.000Z" }),
      ...Array.from({ length: 16 }, (_, i) =>
        trade({
          ticket: 10 + i,
          symbol: "XAUUSD.x",
          profit: -466.75,
          closeTime: "2026-08-02T10:00:00.000Z",
        })
      ),
    ];

    const data = calculateTradingOverview(history, emptyPositions, ACCOUNT);

    // Total 18 trades
    assert.equal(data.tradingActivity.totalTrades, 18);

    // Lead pair should be XAUUSD.x (16 trades out of 18 = 88.89%)
    assert.equal(data.radars.pairs.leadSymbol, "XAUUSD.x");
    assert.equal(data.radars.pairs.leadPercent, 88.89);
    assert.equal(data.radars.pairs.subtitle, "XAUUSD.x leads with 88.89%");

    // Best pair is EURUSD.x, Worst is XAUUSD.x
    assert.equal(data.radars.pairs.bestPair, "EURUSD.x");
    assert.equal(data.radars.pairs.bestTrades, 2);
    assert.equal(data.radars.pairs.worstPair, "XAUUSD.x");
    assert.equal(data.radars.pairs.worstTrades, 16);

    // Radar data must contain 5 unique base symbols (no duplicate EURUSD or XAUUSD)
    const labels = data.radars.pairs.data.map((d) => d.label);
    assert.equal(labels.length, 5);
    assert.ok(labels.includes("EURUSD.x"));
    assert.ok(labels.includes("XAUUSD.x"));
    assert.ok(!labels.includes("EURUSD")); // Must NOT duplicate EURUSD
    assert.ok(!labels.includes("XAUUSD")); // Must NOT duplicate XAUUSD
  });

  it("correctly converts MT5 server local timestamps and accounts for serverOffsetHours", () => {
    // MT5 server time "2026.08.10 01:30:00" with serverOffsetHours = 3 (UTC+3)
    // 01:30:00 UTC+3 is 2026-08-09 22:30:00 UTC (Sunday)
    const history = [
      trade({
        ticket: 101,
        profit: 150,
        openTime: "2026.08.10 00:30:00",
        closeTime: "2026.08.10 01:30:00",
      }),
    ];
    const data = calculateTradingOverview(history, emptyPositions, ACCOUNT, 3);
    assert.equal(data.recentTrades[0].closeDate, "09/08/26");
    assert.equal(data.longShortStats.win.avgWinDuration, "1h 00m");
    const monday = data.weeklyDistribution.find((d) => d.day === "Monday");
    assert.ok(monday);
    assert.equal(monday.wins, 1);
  });

  it("handles 100% win rate (0 losses) without returning 0.00R", () => {
    const history = [
      trade({ ticket: 1, profit: 100, closeTime: "2026-08-01T10:00:00.000Z" }),
      trade({ ticket: 2, profit: 200, closeTime: "2026-08-02T10:00:00.000Z" }),
    ];
    const data = calculateTradingOverview(history, emptyPositions, ACCOUNT);
    assert.equal(data.winsCount, 2);
    assert.equal(data.lossesCount, 0);
    assert.equal(data.winRatePercent, 100);
    assert.equal(data.avgRealizedRR, 99);
  });

  it("handles missing or invalid openTime safely without duration overflow", () => {
    const history = [
      trade({ ticket: 1, profit: 100, openTime: undefined, closeTime: "2026-08-01T10:00:00.000Z" }),
      trade({ ticket: 2, profit: 50, openTime: "", closeTime: "2026-08-01T11:00:00.000Z" }),
    ];
    const data = calculateTradingOverview(history, emptyPositions, ACCOUNT);
    assert.equal(data.longShortStats.win.avgWinDuration, "—");
  });

  it("attaches valid fullDate (YYYY-MM-DD) and numeric ts to cumulative points", () => {
    const history = [
      trade({ ticket: 1, profit: 100, closeTime: "2026-08-25T14:30:00.000Z" }),
    ];
    const data = calculateTradingOverview(history, emptyPositions, ACCOUNT, 3);
    assert.equal(data.cumulativePnl.points.length, 1);
    assert.ok(data.cumulativePnl.points[0].fullDate);
    assert.ok(data.cumulativePnl.points[0].ts);
    assert.equal(typeof data.cumulativePnl.points[0].ts, "number");
    assert.equal(data.cumulativePnl.points[0].fullDate, "2026-08-25");
  });

  it("computes winRateChangePercent, 24h hourlyEdge, R-distribution, durationBuckets, quantMetrics and symbolDeepDive", () => {
    const history: Mt5HistoryTrade[] = [
      // Prev 7-day window (2026-08-01..03): 1 win, 2 losses => 33.33% WR
      trade({ ticket: 1, symbol: "XAUUSD.x", type: "BUY", volume: 0.1, profit: 120, openPrice: 2400, sl: 2394, closePrice: 2412, openTime: "2026-08-01T08:00:00.000Z", closeTime: "2026-08-01T09:00:00.000Z" }),
      trade({ ticket: 2, symbol: "XAUUSD.x", type: "SELL", volume: 0.1, profit: -60, openPrice: 2410, sl: 2416, closePrice: 2416, openTime: "2026-08-02T10:00:00.000Z", closeTime: "2026-08-02T10:20:00.000Z" }),
      trade({ ticket: 3, symbol: "XAUUSD.x", type: "BUY", volume: 0.1, profit: -60, openPrice: 2405, sl: 2411, closePrice: 2399, openTime: "2026-08-03T12:00:00.000Z", closeTime: "2026-08-03T12:10:00.000Z" }),
      // Recent 7-day window (2026-08-10..11): 3 wins, 1 loss => 75% WR (+41.67% delta)
      trade({ ticket: 4, symbol: "XAUUSD.x", type: "BUY", volume: 0.2, profit: 180, openPrice: 2420, sl: 2414, closePrice: 2438, openTime: "2026-08-10T08:00:00.000Z", closeTime: "2026-08-10T11:00:00.000Z" }),
      trade({ ticket: 5, symbol: "XAUUSD.x", type: "BUY", volume: 0.2, profit: 150, openPrice: 2425, sl: 2419, closePrice: 2435, openTime: "2026-08-10T13:00:00.000Z", closeTime: "2026-08-10T16:00:00.000Z" }),
      trade({ ticket: 6, symbol: "XAUUSD.x", type: "SELL", volume: 0.1, profit: -50, openPrice: 2440, sl: 2445, closePrice: 2445, openTime: "2026-08-11T07:00:00.000Z", closeTime: "2026-08-11T07:30:00.000Z" }),
      trade({ ticket: 7, symbol: "XAUUSD.x", type: "BUY", volume: 0.2, profit: 210, openPrice: 2430, sl: 2424, closePrice: 2448, openTime: "2026-08-11T09:00:00.000Z", closeTime: "2026-08-11T15:00:00.000Z" }),
    ];

    const data = calculateTradingOverview(history, emptyPositions, ACCOUNT, 0);

    // Non-zero weekly winRateChangePercent
    assert.equal(data.winRateChangePercent, 41.67);

    // Enriched sessions (tickets 1,2,3,4,6 in London 07-12 UTC: 120 - 60 - 60 + 180 - 50 = 130)
    assert.equal(data.sessions.london.netPnl, 130);
    assert.ok((data.sessions.london.profitFactor ?? 0) > 1);
    assert.notEqual(data.sessions.london.avgDuration, "—");

    // 24 hourly buckets summing to totalTrades
    assert.equal(data.hourlyEdge?.length, 24);
    assert.equal(data.hourlyEdge?.reduce((s, h) => s + h.trades, 0), 7);

    // R-distribution uses explicit SLs
    assert.equal(data.rDistribution?.estimatedFromAvgLoss, false);
    assert.equal(data.rDistribution?.buckets.reduce((s, b) => s + b.count, 0), 7);
    assert.ok((data.rDistribution?.above2RCount ?? 0) >= 2);

    // Duration buckets cover all 7 trades
    assert.equal(data.durationBuckets?.length, 5);
    assert.equal(data.durationBuckets?.reduce((s, b) => s + b.trades, 0), 7);

    // Direction comparison
    assert.equal(data.directionComparison?.long.trades, 5);
    assert.equal(data.directionComparison?.short.trades, 2);

    // Quant metrics & Symbol deep dive
    assert.ok(data.quantMetrics);
    assert.ok(data.quantMetrics.maxDrawdownUsd <= 0);
    assert.equal(data.quantMetrics.recentForm.length, 7);
    assert.equal(data.symbolDeepDive?.activeSymbolsCount, 1);
    assert.equal(data.symbolDeepDive?.primarySymbol, "XAUUSD.x");
    assert.ok((data.symbolDeepDive?.lotBuckets.length ?? 0) >= 2);

    // Recent trades enriched with volume & duration
    assert.equal(data.recentTrades.length, 7);
    assert.equal(data.recentTrades[0]?.volume, 0.2);
    assert.notEqual(data.recentTrades[0]?.duration, "—");
  });
});


it("uses the same commission and swap aliases for the native and browser overview", () => {
  const row = {
    ...trade({ ticket: 21, profit: 100, closeTime: "2026-08-08T09:00:00Z" }),
    storage: -2, fee: -3,
  };
  const previous = process.env.CHARTERM_FORCE_TS;
  try {
    for (const forceTs of ["0", "1"]) {
      process.env.CHARTERM_FORCE_TS = forceTs;
      const result = calculateTradingOverview([row], [], ACCOUNT);
      assert.equal(result.netPnL, 95);
      assert.equal(result.costsAndFees.totalCommissions, -3);
      assert.equal(result.costsAndFees.totalSwap, -2);
    }
  } finally {
    if (previous === undefined) delete process.env.CHARTERM_FORCE_TS;
    else process.env.CHARTERM_FORCE_TS = previous;
  }
});

it("counts a loss of -1.05R but excludes exactly -1R in both overview paths", () => {
  const history = [2379, 2380, 2440].map((closePrice, i) =>
    trade({ ticket: i + 1, sl: 2380, closePrice, profit: closePrice - 2400, closeTime: "2026-08-08T09:00:00Z" }),
  );
  const previous = process.env.CHARTERM_FORCE_TS;
  try {
    for (const forceTs of ["0", "1"]) {
      process.env.CHARTERM_FORCE_TS = forceTs;
      const result = calculateTradingOverview(history, [], ACCOUNT);
      assert.equal(result.rDistribution?.belowMinus1RCount, 1);
      assert.equal(result.rDistribution?.above2RCount, 1);
    }
  } finally {
    if (previous === undefined) delete process.env.CHARTERM_FORCE_TS;
    else process.env.CHARTERM_FORCE_TS = previous;
  }
});
