import { describe, expect, it } from "../test-compat";
import {
  calculateCalendarMonth,
  calculateCalendarGlobalStats,
  formatMonthYear,
  getTradePnl,
} from "./calendar-calc";
import type { Mt5HistoryTrade, Mt5AccountSummary } from "./types";

const mockAccount: Mt5AccountSummary = {
  login: 88492015,
  broker: "FTMO",
  server: "Demo",
  currency: "USD",
  balance: 100000,
  equity: 99959.36,
  margin: 0,
  freeMargin: 99959.36,
  marginLevel: 0,
  floatingProfit: 0,
  leverage: 100,
  isLive: false,
  initialBalance: 100000,
  lastUpdated: new Date().toISOString(),
};

describe("calendar-calc", () => {
  it("computes exact numbers from screenshot with a single loss trade on Oct 15, 2026", () => {
    const singleTrade: Mt5HistoryTrade = {
      ticket: 998811,
      symbol: "EURUSD",
      type: "BUY",
      volume: 0.5,
      openPrice: 1.0920,
      closePrice: 1.0880,
      profit: -35.64,
      swap: 0,
      commission: -5.0,
      closeTime: "2026-10-15T10:15:00.000Z",
    };

    expect(getTradePnl(singleTrade)).toBe(-40.64);

    const refToday = new Date("2026-10-16T07:00:00.000Z");
    const monthData = calculateCalendarMonth([singleTrade], mockAccount, 2026, 9, refToday); // month index 9 = October

    expect(monthData.monthName).toBe("October 2026");
    expect(monthData.tradingDays).toBe(1);
    expect(monthData.winningDays).toBe(0);
    expect(monthData.losingDays).toBe(1);
    expect(monthData.dayWinRate).toBe(0);
    expect(monthData.totalWins).toBe(0);
    expect(monthData.totalLosses).toBe(1);
    expect(monthData.totalBreakeven).toBe(0);
    expect(monthData.monthNetPnl).toBe(-40.64);

    // Week 1 to 5 checks
    expect(monthData.weeks.length).toBe(5);
    expect(monthData.weeks[0].label).toBe("Week 1");
    expect(monthData.weeks[0].netPnl).toBe(0);
    expect(monthData.weeks[0].tradesCount).toBe(0);

    expect(monthData.weeks[1].label).toBe("Week 2");
    expect(monthData.weeks[1].netPnl).toBe(0);
    expect(monthData.weeks[1].tradesCount).toBe(0);

    // Week 3 contains Oct 15
    expect(monthData.weeks[2].label).toBe("Week 3");
    expect(monthData.weeks[2].netPnl).toBe(-40.64);
    expect(monthData.weeks[2].tradesCount).toBe(1);

    expect(monthData.weeks[3].label).toBe("Week 4");
    expect(monthData.weeks[3].netPnl).toBe(0);
    expect(monthData.weeks[3].tradesCount).toBe(0);

    expect(monthData.weeks[4].label).toBe("Week 5");
    expect(monthData.weeks[4].netPnl).toBe(0);
    expect(monthData.weeks[4].tradesCount).toBe(0);

    // Global stats check
    const globalStats = calculateCalendarGlobalStats([singleTrade]);
    expect(globalStats.bestMonth?.dateLabel).toBe("Oct 2026");
    expect(globalStats.bestMonth?.pnl).toBe(-40.64);
    expect(globalStats.bestMonth?.tradesCount).toBe(1);
    expect(globalStats.bestMonth?.winRate).toBe(0);

    expect(globalStats.worstMonth?.dateLabel).toBe("Oct 2026");
    expect(globalStats.worstMonth?.pnl).toBe(-40.64);

    expect(globalStats.bestWeek?.dateLabel).toContain("Oct 12 – Oct 18, 2026");
    expect(globalStats.bestWeek?.pnl).toBe(-40.64);

    expect(globalStats.worstWeek?.dateLabel).toContain("Oct 12 – Oct 18, 2026");
    expect(globalStats.worstWeek?.pnl).toBe(-40.64);

    expect(globalStats.winStreak).toBe(0);
    expect(globalStats.lossStreak).toBe(1);
    expect(globalStats.profitableDaysPercent).toBe(0);
    expect(globalStats.avgTradesPerDay).toBe(1);
  });

  it("handles leading empty days correctly for Monday-first calendar (Oct 2026 starts on Thursday)", () => {
    const monthData = calculateCalendarMonth([], mockAccount, 2026, 9);
    // Oct 1 2026 is Thu, so offset = (4 + 6) % 7 = 3. First 3 items are null (Mon, Tue, Wed)
    expect(monthData.calendarGrid[0]).toBeNull();
    expect(monthData.calendarGrid[1]).toBeNull();
    expect(monthData.calendarGrid[2]).toBeNull();
    expect(monthData.calendarGrid[3]?.dayNumber).toBe(1);
  });
});
