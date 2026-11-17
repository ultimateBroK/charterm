import { describe, it, expect } from "bun:test";
import { calculateDailyPnlAnalytics } from "./daily-analytics";
import type { DailyPnlPoint } from "./analytics-types";

describe("calculateDailyPnlAnalytics", () => {
  it("handles empty points", () => {
    const res = calculateDailyPnlAnalytics([], "trading");
    expect(res.points).toHaveLength(0);
    expect(res.monthDividers).toHaveLength(0);
    expect(res.bestDayKey).toBeNull();
    expect(res.worstDayKey).toBeNull();
  });

  it("preserves the first and last trading days across trading, weekdays, and calendar modes even when first.ts time-of-day is later than last.ts", () => {
    // Reproduces live MT5 data where first trade closed at 19:43Z and last closed at 13:35Z.
    const raw: DailyPnlPoint[] = [
      {
        date: "Oct 15",
        fullDate: "2026-10-15",
        ts: Date.UTC(2026, 9, 15, 19, 43, 12),
        pnl: -40.64,
      },
      {
        date: "Oct 16",
        fullDate: "2026-10-16",
        ts: Date.UTC(2026, 9, 16, 14, 10, 0),
        pnl: 15.0,
      },
      {
        date: "Oct 19",
        fullDate: "2026-10-19",
        ts: Date.UTC(2026, 9, 19, 10, 0, 0),
        pnl: 275.0,
      },
      {
        date: "Nov 16",
        fullDate: "2026-11-16",
        ts: Date.UTC(2026, 10, 16, 13, 35, 30),
        pnl: -120.32,
      },
    ];

    const trading = calculateDailyPnlAnalytics(raw, "trading");
    expect(trading.points).toHaveLength(4);
    expect(trading.points[0].fullDate).toBe("2026-10-15");
    expect(trading.points[3].fullDate).toBe("2026-11-16");
    expect(trading.points[3].pnl).toBe(-120.32);

    // Oct 15 (Thu) .. Nov 16 (Mon) has 23 weekdays total
    const weekdays = calculateDailyPnlAnalytics(raw, "weekdays");
    expect(weekdays.points).toHaveLength(23);
    expect(weekdays.points[0].fullDate).toBe("2026-10-15");
    expect(weekdays.points[0].pnl).toBe(-40.64);
    expect(weekdays.points[weekdays.points.length - 1].fullDate).toBe("2026-11-16");
    expect(weekdays.points[weekdays.points.length - 1].pnl).toBe(-120.32);
    expect(weekdays.points.some((p) => p.fullDate === "2026-10-17" || p.fullDate === "2026-10-18")).toBe(false);
    expect(weekdays.points.find((p) => p.fullDate === "2026-10-20")?.isQuietDay).toBe(true);
    expect(weekdays.points.find((p) => p.fullDate === "2026-10-20")?.pnl).toBe(0);

    // Oct 15 .. Nov 16 inclusive has 33 calendar days
    const calendar = calculateDailyPnlAnalytics(raw, "calendar");
    expect(calendar.points).toHaveLength(33);
    expect(calendar.points[0].fullDate).toBe("2026-10-15");
    expect(calendar.points[calendar.points.length - 1].fullDate).toBe("2026-11-16");
    expect(calendar.points[calendar.points.length - 1].pnl).toBe(-120.32);
    expect(calendar.points.find((p) => p.fullDate === "2026-10-17")?.isQuietDay).toBe(true);
    expect(calendar.points.find((p) => p.fullDate === "2026-10-17")?.pnl).toBe(0);

    // Month divider placed on Nov 01 in calendar mode, Nov 02 in weekdays mode
    expect(calendar.monthDividers).toEqual([
      { key: "2026-11-01", axisKey: "2026-11-01", date: "Nov 01", monthLabel: "Nov" },
    ]);
    expect(weekdays.monthDividers).toEqual([
      { key: "2026-11-02", axisKey: "2026-11-02", date: "Nov 02", monthLabel: "Nov" },
    ]);

    expect(calendar.bestDayKey).toBe("2026-10-19");
    expect(calendar.worstDayKey).toBe("2026-11-16");
  });

  it("disambiguates multi-year points using fullDate axisKey", () => {
    const raw: DailyPnlPoint[] = [
      { date: "Oct 16", fullDate: "2025-10-16", ts: Date.UTC(2025, 9, 16), pnl: 100 },
      { date: "Oct 16", fullDate: "2026-10-16", ts: Date.UTC(2026, 9, 16), pnl: -50 },
    ];
    const res = calculateDailyPnlAnalytics(raw, "trading");
    expect(res.points[0].axisKey).toBe("2025-10-16");
    expect(res.points[1].axisKey).toBe("2026-10-16");
    expect(res.bestDayKey).toBe("2025-10-16");
    expect(res.worstDayKey).toBe("2026-10-16");
    expect(res.monthDividers).toHaveLength(1);
    expect(res.monthDividers[0].key).toBe("2026-10-16");
  });
});
