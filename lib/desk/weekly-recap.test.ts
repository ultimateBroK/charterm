import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  getTradingWeekMeta,
  isoWeekKey,
  buildSymbolRecap,
  buildWeeklyRecapSummary,
  type TradingWeekMeta,
} from "./weekly-recap";

const MS_DAY = 24 * 3600_000;

describe("isoWeekKey", () => {
  it("returns ISO week keys", () => {
    assert.equal(isoWeekKey(new Date("2026-08-03T12:00:00Z")), "2026-W32"); // Monday
    assert.equal(isoWeekKey(new Date("2026-08-07T12:00:00Z")), "2026-W32"); // Friday
    assert.equal(isoWeekKey(new Date("2026-08-01T12:00:00Z")), "2026-W31"); // Saturday
    assert.equal(isoWeekKey(new Date("2026-01-01T12:00:00Z")), "2026-W01");
  });
});

describe("getTradingWeekMeta", () => {
  it("week starts Monday 00:00 UTC and ends Friday 17:00 NY", () => {
    // 2026-08-05 is a Wednesday; Friday of that week is 2026-08-07.
    const meta = getTradingWeekMeta(new Date("2026-08-05T12:00:00Z"));
    assert.equal(meta.weekStart, "2026-08-03T00:00:00.000Z");
    assert.equal(meta.weekEnd, "2026-08-07T21:00:00.000Z"); // summer (EDT, UTC-4) → 21:00 UTC
    assert.equal(meta.marketClosed, false);
  });

  it("market is closed after Friday 17:00 NY (summer)", () => {
    const meta = getTradingWeekMeta(new Date("2026-08-07T22:30:00Z")); // Fri 18:30 NY
    assert.equal(meta.marketClosed, true);
  });

  it("market is closed on Saturday/Sunday", () => {
    assert.equal(getTradingWeekMeta(new Date("2026-08-08T12:00:00Z")).marketClosed, true);
    assert.equal(getTradingWeekMeta(new Date("2026-08-09T12:00:00Z")).marketClosed, true);
  });

  it("winter close is Friday 22:00 UTC (EST, UTC-5)", () => {
    // 2026-01-07 is a Wednesday; Friday is 2026-01-09.
    const meta = getTradingWeekMeta(new Date("2026-01-07T12:00:00Z"));
    assert.equal(meta.weekStart, "2026-01-05T00:00:00.000Z");
    assert.equal(meta.weekEnd, "2026-01-09T22:00:00.000Z");
    assert.equal(meta.marketClosed, false);
    assert.equal(getTradingWeekMeta(new Date("2026-01-09T23:00:00Z")).marketClosed, true);
  });

  it("weekEnd is always on a Friday in NY", () => {
    for (const iso of [
      "2026-03-11T12:00:00Z",
      "2026-06-17T12:00:00Z",
      "2026-09-23T12:00:00Z",
      "2026-12-16T12:00:00Z",
    ]) {
      const meta = getTradingWeekMeta(new Date(iso));
      const d = new Date(meta.weekEnd);
      const nyDay = new Intl.DateTimeFormat("en-US", {
        timeZone: "America/New_York",
        weekday: "short",
      }).format(d);
      assert.equal(nyDay, "Fri", `${iso} → ${meta.weekEnd} is ${nyDay}`);
    }
  });
});

describe("buildSymbolRecap", () => {
  const meta: TradingWeekMeta = {
    weekKey: "2026-W32",
    weekLabel: "Tuần 32",
    weekStart: "2026-08-03T00:00:00.000Z",
    weekEnd: "2026-08-07T21:00:00.000Z",
    marketClosed: true,
    nextClose: "2026-08-07T21:00:00.000Z",
  };

  function bar(dayOffset: number, o: number, c: number, h: number, l: number) {
    const t = new Date("2026-08-03T00:00:00.000Z").getTime() + dayOffset * MS_DAY;
    return { timestamp: t, open: o, high: h, low: l, close: c };
  }

  it("computes weekly change, extremes and up/down days", () => {
    const bars = [
      { timestamp: new Date("2026-07-31T12:00:00Z").getTime(), open: 100, high: 101, low: 99, close: 100 }, // prev week
      bar(0, 100, 101, 102, 99), // Mon
      bar(1, 101, 100, 103, 99), // Tue (down)
      bar(2, 100, 102, 103, 100), // Wed
      bar(3, 102, 104, 105, 101), // Thu
      bar(4, 104, 105, 106, 103), // Fri
    ];
    const recap = buildSymbolRecap("XAUUSD", bars, meta);
    assert.ok(recap);
    assert.equal(recap.weekChangePct, 5); // 105 vs prev close 100
    assert.equal(recap.weekHigh, 106);
    assert.equal(recap.weekLow, 99);
    assert.equal(recap.upDays, 4);
    assert.equal(recap.downDays, 1);
    assert.equal(recap.trendLabel, "bullish");
    assert.equal(recap.openPrice, 100);
    assert.equal(recap.closePrice, 105);
  });

  it("ignores bars outside the week window", () => {
    const bars = [
      bar(-1, 90, 91, 92, 89), // Sunday before — outside
      bar(6, 91, 92, 93, 90), // Saturday after — outside
      bar(0, 100, 102, 103, 99), // Mon
    ];
    const recap = buildSymbolRecap("EURUSD", bars, meta);
    assert.ok(recap);
    assert.equal(recap.weekHigh, 103);
    assert.equal(recap.weekLow, 99);
  });

  it("returns null when no bars fall inside the week", () => {
    const bars = [{ timestamp: new Date("2026-06-01T12:00:00Z").getTime(), open: 1, high: 2, low: 0.5, close: 1.5 }];
    assert.equal(buildSymbolRecap("GBPUSD", bars, meta), null);
  });

  it("handles second-based timestamps", () => {
    const bars = [{ timestamp: new Date("2026-08-03T00:00:00Z").getTime() / 1000, open: 1, high: 2, low: 0.5, close: 1.5 }];
    const recap = buildSymbolRecap("GBPUSD", bars, meta);
    assert.ok(recap);
    assert.equal(recap.closePrice, 1.5);
  });
});

describe("buildWeeklyRecapSummary", () => {
  it("renders headline, technical, events and news sections", () => {
    const summary = buildWeeklyRecapSummary({
      weekKey: "2026-W32",
      weekLabel: "Tuần 32",
      weekStart: "2026-08-03T00:00:00.000Z",
      weekEnd: "2026-08-07T21:00:00.000Z",
      marketClosed: true,
      generatedAt: "2026-08-07T22:00:00.000Z",
      cached: false,
      symbols: [
        {
          symbol: "XAUUSD",
          label: "XAUUSD",
          openPrice: 100,
          closePrice: 105,
          weekHigh: 106,
          weekLow: 99,
          weekChangePct: 5,
          upDays: 4,
          downDays: 1,
          days: [],
          trendLabel: "bullish",
        },
      ],
      events: [
        {
          title: "Non-Farm Payrolls",
          currency: "USD",
          at: "2026-08-07T12:30:00.000Z",
          impact: "high",
          forecast: "180K",
          previous: "160K",
          actual: "220K",
        },
      ],
      news: [
        {
          title: "Gold rallies on soft dollar",
          source: "Kitco",
          url: "https://example.com/1",
          symbol: "XAUUSD",
          category: "technical",
          fetchedAt: "2026-08-07T15:00:00.000Z",
          snippet: "Gold extended gains...",
        },
      ],
      errors: [],
    });
    assert.match(summary, /THỊ TRƯỜNG ĐÃ ĐÓNG CỬA/);
    assert.match(summary, /XAUUSD: ▲ 5\.00%/);
    assert.match(summary, /Non-Farm Payrolls/);
    assert.match(summary, /a=220K/);
    assert.match(summary, /Gold rallies/);
  });
});
