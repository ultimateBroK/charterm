import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { OhlcBar } from "../analyze";
import {
  FOREX_SESSIONS,
  ICT_KILLZONES,
  activeWindows,
  convertNyWindowToVn,
  getNyDstInfo,
  isInSessionWindow,
  isInWindow,
  utcMinuteOfDay,
} from "./definitions";
import { analyzeSessions } from "./session-stats";
import { nyMinuteOfDay } from "./silver-bullet";
import { nyUtcOffsetMin, shiftMin, toUtcClockWindow } from "./window-math";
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

describe("DST transition: Summer (EDT) vs Winter (EST)", () => {
  it("verifies New York UTC offset changes from 240m (EDT) to 300m (EST)", () => {
    const summerDate = new Date(Date.UTC(2026, 6, 15, 12, 0, 0)); // July (EDT)
    const winterDate = new Date(Date.UTC(2026, 0, 15, 12, 0, 0)); // January (EST)
    assert.equal(nyUtcOffsetMin(summerDate), 240); // UTC-4
    assert.equal(nyUtcOffsetMin(winterDate), 300); // UTC-5
  });

  it("shifts London Open Killzone on UTC and UTC+7 clock by 1 hour", () => {
    const summerDate = new Date(Date.UTC(2026, 6, 15, 12, 0, 0));
    const winterDate = new Date(Date.UTC(2026, 0, 15, 12, 0, 0));
    const londonKz = ICT_KILLZONES.find((w) => w.id === "london_kz")!;

    const summerUtc = toUtcClockWindow(londonKz, summerDate);
    const winterUtc = toUtcClockWindow(londonKz, winterDate);

    // Summer: 02:00-05:00 ET = 06:00-09:00 UTC = 13:00-16:00 UTC+7
    assert.equal(summerUtc.startMin, 6 * 60);
    assert.equal(summerUtc.endMin, 9 * 60);
    assert.equal(shiftMin(summerUtc.startMin, 7), 13 * 60);
    assert.equal(shiftMin(summerUtc.endMin, 7), 16 * 60);

    // Winter: 02:00-05:00 ET = 07:00-10:00 UTC = 14:00-17:00 UTC+7
    assert.equal(winterUtc.startMin, 7 * 60);
    assert.equal(winterUtc.endMin, 10 * 60);
    assert.equal(shiftMin(winterUtc.startMin, 7), 14 * 60);
    assert.equal(shiftMin(winterUtc.endMin, 7), 17 * 60);
  });

  it("shifts NY AM Killzone on UTC and UTC+7 clock by 1 hour", () => {
    const summerDate = new Date(Date.UTC(2026, 6, 15, 12, 0, 0));
    const winterDate = new Date(Date.UTC(2026, 0, 15, 12, 0, 0));
    const nyAmKz = ICT_KILLZONES.find((w) => w.id === "ny_am")!;

    const summerUtc = toUtcClockWindow(nyAmKz, summerDate);
    const winterUtc = toUtcClockWindow(nyAmKz, winterDate);

    // Summer: 08:30-11:00 ET = 12:30-15:00 UTC = 19:30-22:00 UTC+7
    assert.equal(summerUtc.startMin, 8 * 60 + 30 + 4 * 60); // 12:30 UTC
    assert.equal(summerUtc.endMin, 11 * 60 + 4 * 60); // 15:00 UTC
    assert.equal(shiftMin(summerUtc.startMin, 7), 19 * 60 + 30);
    assert.equal(shiftMin(summerUtc.endMin, 7), 22 * 60);

    // Winter: 08:30-11:00 ET = 13:30-16:00 UTC = 20:30-23:00 UTC+7
    assert.equal(winterUtc.startMin, 8 * 60 + 30 + 5 * 60); // 13:30 UTC
    assert.equal(winterUtc.endMin, 11 * 60 + 5 * 60); // 16:00 UTC
    assert.equal(shiftMin(winterUtc.startMin, 7), 20 * 60 + 30);
    assert.equal(shiftMin(winterUtc.endMin, 7), 23 * 60);
  });

  it("detects active killzones correctly at winter timestamps", () => {
    // Winter (EST): 06:30 UTC is 01:30 ET -> NOT london_kz yet
    const winterPreLondon = Date.UTC(2026, 0, 15, 6, 30, 0);
    assert.ok(!activeWindows(winterPreLondon, ICT_KILLZONES).some((w) => w.id === "london_kz"));

    // Winter (EST): 07:30 UTC is 02:30 ET -> active london_kz
    const winterLondon = Date.UTC(2026, 0, 15, 7, 30, 0);
    assert.ok(activeWindows(winterLondon, ICT_KILLZONES).some((w) => w.id === "london_kz"));
    assert.equal(nyMinuteOfDay(winterLondon), 2 * 60 + 30);

    // Winter (EST): 13:00 UTC is 08:00 ET -> NOT ny_am yet
    const winterPreNyAm = Date.UTC(2026, 0, 15, 13, 0, 0);
    assert.ok(!activeWindows(winterPreNyAm, ICT_KILLZONES).some((w) => w.id === "ny_am"));

    // Winter (EST): 14:00 UTC is 09:00 ET -> active ny_am
    const winterNyAm = Date.UTC(2026, 0, 15, 14, 0, 0);
    assert.ok(activeWindows(winterNyAm, ICT_KILLZONES).some((w) => w.id === "ny_am"));
    assert.equal(nyMinuteOfDay(winterNyAm), 9 * 60);
  });

  it("computes getNyDstInfo and convertNyWindowToVn accurately for Summer EDT (+11h) and Winter EST (+12h)", () => {
    const summer = Date.UTC(2026, 6, 15, 12, 0, 0);
    const winter = Date.UTC(2026, 10, 26, 6, 42, 0);

    const sDst = getNyDstInfo(summer);
    assert.equal(sDst.isDst, true);
    assert.equal(sDst.abbr, "EDT");
    assert.equal(sDst.offsetHoursFromVn, 11);

    const wDst = getNyDstInfo(winter);
    assert.equal(wDst.isDst, false);
    assert.equal(wDst.abbr, "EST");
    assert.equal(wDst.offsetHoursFromVn, 12);

    // London Open 02:00-05:00 NY
    assert.equal(convertNyWindowToVn(2 * 60, 5 * 60, summer).label, "13:00-16:00");
    assert.equal(convertNyWindowToVn(2 * 60, 5 * 60, winter).label, "14:00-17:00");
    // NY AM 08:30-11:00 NY
    assert.equal(convertNyWindowToVn(8 * 60 + 30, 11 * 60, summer).label, "19:30-22:00");
    assert.equal(convertNyWindowToVn(8 * 60 + 30, 11 * 60, winter).label, "20:30-23:00");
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
