import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { OhlcBar } from "../analyze";
import {
  FOREX_SESSIONS,
  ICT_KILLZONES,
  activeWindows,
  isInSessionWindow,
  isInWindow,
  utcMinuteOfDay,
} from "./definitions";
import { analyzeSessions } from "./session-stats";
import { nyMinuteOfDay } from "./silver-bullet";

describe("session definitions", () => {
  it("detects London killzone in America/New_York (02:00–05:00 ET)", () => {
    // 2026-07-15 is EDT (UTC-4) → 06:30 UTC = 02:30 ET
    const at = Date.UTC(2026, 6, 15, 6, 30, 0);
    const active = activeWindows(at, ICT_KILLZONES);
    assert.ok(active.some((w) => w.id === "london_kz"), `got ${active.map((w) => w.id)}`);
    assert.equal(nyMinuteOfDay(at), 2 * 60 + 30);
  });

  it("detects NY AM killzone 08:30–11:00 ET", () => {
    // 13:00 UTC in July = 09:00 ET
    const at = Date.UTC(2026, 6, 15, 13, 0, 0);
    const active = activeWindows(at, ICT_KILLZONES);
    assert.ok(active.some((w) => w.id === "ny_am"));
  });

  it("handles overnight Sydney window (UTC sessions)", () => {
    const sydney = FOREX_SESSIONS.find((s) => s.id === "sydney")!;
    assert.equal(isInWindow(utcMinuteOfDay(Date.UTC(2026, 6, 15, 22, 0)), sydney), true);
    assert.equal(isInWindow(utcMinuteOfDay(Date.UTC(2026, 6, 15, 3, 0)), sydney), true);
    assert.equal(isInWindow(utcMinuteOfDay(Date.UTC(2026, 6, 15, 12, 0)), sydney), false);
  });

  it("Asia killzone 20:00–00:00 NY uses isInSessionWindow", () => {
    // 2026-07-15 00:30 UTC = 20:30 ET previous calendar day in summer
    const at = Date.UTC(2026, 6, 15, 0, 30, 0);
    const asia = ICT_KILLZONES.find((w) => w.id === "asia")!;
    assert.equal(isInSessionWindow(at, asia), true);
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
    for (let h = 21; h < 24; h++) {
      bars.push({
        timestamp: Date.UTC(2026, 6, 14, h, 0, 0),
        open: 1.1,
        high: 1.12,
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
      windows: FOREX_SESSIONS,
    });
    const sydney = a.sessionStats.find((s) => s.id === "sydney");
    assert.ok(sydney);
    // prev-day high 1.12 should be included in ~48h window
    assert.ok(sydney!.high >= 1.12);
  });
});
