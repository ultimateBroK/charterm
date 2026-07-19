import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { OhlcBar } from "../analyze";
import {
  FOREX_SESSIONS,
  ICT_KILLZONES,
  activeWindows,
  isInWindow,
  utcMinuteOfDay,
} from "./definitions";
import { analyzeSessions } from "./session-stats";

describe("session definitions", () => {
  it("detects London open killzone around 07:00 UTC", () => {
    const at = Date.UTC(2026, 6, 15, 7, 30, 0);
    const active = activeWindows(at, ICT_KILLZONES);
    assert.ok(active.some((w) => w.id === "london_open_kz"));
  });

  it("handles overnight Sydney window", () => {
    const sydney = FOREX_SESSIONS.find((s) => s.id === "sydney")!;
    assert.equal(isInWindow(utcMinuteOfDay(Date.UTC(2026, 6, 15, 22, 0)), sydney), true);
    assert.equal(isInWindow(utcMinuteOfDay(Date.UTC(2026, 6, 15, 3, 0)), sydney), true);
    assert.equal(isInWindow(utcMinuteOfDay(Date.UTC(2026, 6, 15, 12, 0)), sydney), false);
  });
});

describe("analyzeSessions", () => {
  it("aggregates London session stats", () => {
    const bars: OhlcBar[] = [];
    // One London session day: 07–16 UTC
    for (let h = 0; h < 24; h++) {
      bars.push({
        timestamp: Date.UTC(2026, 6, 15, h, 0, 0),
        open: 1.1 + h * 0.001,
        high: 1.105 + h * 0.001,
        low: 1.095 + h * 0.001,
        close: 1.1 + h * 0.001,
      });
    }
    const a = analyzeSessions(bars, {
      decimals: 5,
      now: Date.UTC(2026, 6, 15, 12, 0, 0),
      lastDayOnly: true,
    });
    const london = a.sessionStats.find((s) => s.id === "london");
    assert.ok(london);
    assert.ok(london!.bars > 0);
    assert.ok(london!.high >= london!.low);
  });

  it("includes previous-day bars for overnight Sydney (21–06 UTC)", () => {
    const bars: OhlcBar[] = [];
    // Jul 14 21–23 UTC (prev day wrap portion) + Jul 15 00–08 UTC
    for (let h = 21; h < 24; h++) {
      bars.push({
        timestamp: Date.UTC(2026, 6, 14, h, 0, 0),
        open: 1.1,
        high: 1.12, // distinctive high only on prev evening
        low: 1.1,
        close: 1.11,
      });
    }
    for (let h = 0; h < 9; h++) {
      bars.push({
        timestamp: Date.UTC(2026, 6, 15, h, 0, 0),
        open: 1.1,
        high: 1.11,
        low: 1.09,
        close: 1.1,
      });
    }
    // also later London bars same day so lastDayOnly anchors on Jul 15
    for (let h = 10; h < 16; h++) {
      bars.push({
        timestamp: Date.UTC(2026, 6, 15, h, 0, 0),
        open: 1.1,
        high: 1.105,
        low: 1.095,
        close: 1.1,
      });
    }

    const a = analyzeSessions(bars, {
      decimals: 5,
      now: Date.UTC(2026, 6, 15, 12, 0, 0),
      lastDayOnly: true,
    });
    assert.equal(a.dayKey, "2026-07-15");
    const sydney = a.sessionStats.find((s) => s.id === "sydney");
    assert.ok(sydney, "Sydney stats should exist");
    // High from prev-day evening must be included
    assert.ok(sydney!.high >= 1.12);
    assert.ok(sydney!.bars >= 4);
  });
});
