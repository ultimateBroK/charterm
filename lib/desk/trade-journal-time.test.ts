import { describe, expect, it } from "bun:test";
import {
  formatJournalShortTime,
  getJournalTradeDateKey,
  formatJournalDayGroupLabel,
  JOURNAL_DISPLAY_OFFSET_HOURS,
} from "./trade-journal-time";
import { parseDateMs } from "./behavioral-bias-engine";
import { calculateCalendarMonth } from "@/lib/mt5/calendar-calc";
import type { Mt5AccountSummary, Mt5HistoryTrade } from "@/lib/mt5/types";

const mockAccount: Mt5AccountSummary = {
  login: 123456,
  broker: "Test",
  server: "Test-Live",
  currency: "USD",
  balance: 10000,
  equity: 10000,
  margin: 0,
  freeMargin: 10000,
  marginLevel: 0,
  floatingProfit: 0,
  leverage: 100,
  isLive: true,
  initialBalance: 10000,
  lastUpdated: "2026-11-23T15:00:00.000Z",
};

describe("trade-journal-time", () => {
  it("converts bare MT5 winter broker time (EET = UTC+2) to UTC+7 VN time", () => {
    // 17:24 broker (UTC+2) = 15:24 UTC = 22:24 VN (UTC+7)
    expect(formatJournalShortTime("2026-11-23T17:24:00")).toBe("22:24");
    expect(formatJournalShortTime("2026-11-23T17:24:00", 2)).toBe("22:24");
    expect(formatJournalShortTime("2026.11.23 17:24:00")).toBe("22:24");
    expect(parseDateMs("2026-11-23T17:24:00")).toBe(Date.UTC(2026, 10, 23, 15, 24, 0));
  });

  it("converts bare MT5 summer broker time (EEST = UTC+3) to UTC+7 VN time", () => {
    // 15:11:58 broker (UTC+3) = 12:11:58 UTC = 19:11:58 VN (UTC+7)
    expect(formatJournalShortTime("2026-10-28T15:11:58")).toBe("19:11");
    expect(formatJournalShortTime("2026-10-28T15:11:58", 3)).toBe("19:11");
  });

  it("respects explicit UTC ISO timestamps and custom serverOffsetHours", () => {
    // 14:10 UTC = 21:10 VN (UTC+7)
    expect(formatJournalShortTime("2026-10-15T14:10:00.000Z")).toBe("21:10");
    // Broker at UTC+0: 14:10 -> 21:10 VN
    expect(formatJournalShortTime("2026-11-23T14:10:00", 0)).toBe("21:10");
  });

  it("aligns day group key and calendar cell date key in UTC+7 across midnight boundary", () => {
    // Broker EET 19:30 on Nov 23 = 17:30 UTC on Nov 23 = 00:30 VN on Nov 24
    const trade: Mt5HistoryTrade = {
      ticket: 777001,
      symbol: "XAUUSD",
      type: "SELL",
      volume: 0.04,
      openPrice: 3660,
      closePrice: 3650,
      profit: 40,
      swap: 0,
      commission: 0,
      openTime: "2026-11-23T18:10:00",
      closeTime: "2026-11-23T19:30:00",
    };

    expect(formatJournalShortTime(trade.closeTime, 2)).toBe("00:30");
    const dateKey = getJournalTradeDateKey(trade, 2);
    expect(dateKey).toBe("2026-11-24");
    expect(formatJournalDayGroupLabel(dateKey, false)).toBe("Tue 24/11");
    expect(formatJournalDayGroupLabel(dateKey, true)).toBe("T3 24/11");

    const cal = calculateCalendarMonth(
      [trade],
      mockAccount,
      2026,
      10,
      new Date("2026-11-24T01:00:00.000Z"),
      { timeZoneOffsetHours: JOURNAL_DISPLAY_OFFSET_HOURS, serverOffsetHours: 2 }
    );
    const nov24Cell = cal.calendarGrid.find((c) => c?.dateKey === "2026-11-24");
    const nov23Cell = cal.calendarGrid.find((c) => c?.dateKey === "2026-11-23");
    expect(nov24Cell?.tradesCount).toBe(1);
    expect(nov24Cell?.netPnl).toBe(40);
    expect(nov24Cell?.isToday).toBe(true);
    expect(nov23Cell?.tradesCount).toBe(0);
  });
});
