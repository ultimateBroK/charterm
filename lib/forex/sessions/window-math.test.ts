import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { SessionWindow } from "./definitions";
import {
  formatDuration,
  formatRangeDual,
  formatRemaining,
  minToHhMm,
  nyUtcOffsetMin,
  shiftMin,
  toUtcClockMin,
  toUtcClockWindow,
  windowDurationMin,
  windowProgress,
  windowRemainingMin,
  windowSegments,
  windowSegmentsOnUtcMap,
} from "./window-math";

const DAY = 24 * 60;
const JULY = new Date("2026-07-15T12:00:00.000Z"); // EDT → NY offset 240
const JANUARY = new Date("2026-01-15T12:00:00.000Z"); // EST → NY offset 300

function win(
  startMin: number,
  endMin: number,
  tz: SessionWindow["tz"] = "UTC",
): SessionWindow {
  return { id: "w", label: "W", startMin, endMin, kind: "session", tz };
}

describe("nyUtcOffsetMin", () => {
  it("is 240 during US daylight time (July)", () => {
    assert.equal(nyUtcOffsetMin(JULY), 240);
  });
  it("is 300 during US standard time (January)", () => {
    assert.equal(nyUtcOffsetMin(JANUARY), 300);
  });
});

describe("toUtcClockMin", () => {
  it("passes through non-NY windows (mod day)", () => {
    assert.equal(toUtcClockMin(500, win(0, 0), JULY), 500);
    assert.equal(toUtcClockMin(DAY + 30, win(0, 0), JULY), 30);
  });
  it("shifts NY-local minutes by the NY offset", () => {
    // 08:30 NY (510) + 240 = 750 UTC (12:30)
    assert.equal(toUtcClockMin(510, win(0, 0, "America/New_York"), JULY), 750);
  });
  it("caps localMin >= DAY to 0 before shifting", () => {
    assert.equal(toUtcClockMin(DAY, win(0, 0, "America/New_York"), JULY), 240);
  });
});

describe("toUtcClockWindow", () => {
  it("passes through UTC windows unchanged", () => {
    assert.deepEqual(toUtcClockWindow(win(420, 960), JULY), {
      startMin: 420,
      endMin: 960,
    });
  });
  it("shifts NY killzone into UTC", () => {
    const w = win(510, 660, "America/New_York");
    assert.deepEqual(toUtcClockWindow(w, JULY), { startMin: 750, endMin: 900 });
  });
  it("maps NY midnight-end (1440) via 0", () => {
    const w = win(1200, DAY, "America/New_York");
    const out = toUtcClockWindow(w, JULY);
    assert.equal(out.endMin, 240); // 0 NY + 240
  });
});

describe("minToHhMm / shiftMin", () => {
  it("formats minute-of-day", () => {
    assert.equal(minToHhMm(0), "00:00");
    assert.equal(minToHhMm(90), "01:30");
    assert.equal(minToHhMm(DAY + 5), "00:05"); // wraps
  });
  it("shifts by hours with wraparound", () => {
    assert.equal(shiftMin(0, 7), 420);
    assert.equal(shiftMin(1200, 7), (1200 + 420) % DAY);
    assert.equal(shiftMin(60, -2), DAY - 60);
  });
});

describe("windowDurationMin", () => {
  it("full day when start === end", () => {
    assert.equal(windowDurationMin({ startMin: 300, endMin: 300 }), DAY);
  });
  it("simple forward window", () => {
    assert.equal(windowDurationMin({ startMin: 420, endMin: 960 }), 540);
  });
  it("overnight wrap", () => {
    assert.equal(windowDurationMin({ startMin: 1260, endMin: 360 }), 540);
  });
});

describe("windowProgress / windowRemainingMin", () => {
  it("null when outside the window", () => {
    assert.equal(windowProgress(600, win(1260, 360)), null);
    assert.equal(windowRemainingMin(600, win(1260, 360)), null);
  });
  it("progress within a forward window", () => {
    const p = windowProgress(690, win(420, 960)); // 30m in of 540
    assert.ok(p != null);
    assert.ok(Math.abs(p! - 270 / 540) < 1e-9);
  });
  it("progress within an overnight window (after midnight)", () => {
    const p = windowProgress(60, win(1260, 360)); // 01:00, wraps
    assert.ok(p != null);
    assert.ok(Math.abs(p! - 240 / 540) < 1e-9);
  });
  it("remaining minutes rounds correctly", () => {
    const rem = windowRemainingMin(690, win(420, 960));
    assert.equal(rem, Math.round(540 * (1 - 270 / 540)));
  });
});

describe("formatDuration / formatRemaining", () => {
  it("minutes only under an hour", () => {
    assert.equal(formatDuration(45), "45m");
  });
  it("whole hours", () => {
    assert.equal(formatDuration(120), "2h");
  });
  it("hours and minutes", () => {
    assert.equal(formatDuration(365), "6h 5m");
  });
  it("formatRemaining adds suffix", () => {
    assert.equal(formatRemaining(90), "1h 30m left");
  });
});

describe("formatRangeDual", () => {
  it("returns UTC and UTC+7 label pair", () => {
    const r = formatRangeDual(420, 960); // 07:00-16:00 UTC
    assert.equal(r.utc, "07:00–16:00");
    assert.equal(r.utc7, "14:00–23:00");
  });
});

describe("windowSegments", () => {
  it("single full segment when start === end", () => {
    assert.deepEqual(windowSegments({ startMin: 0, endMin: 0 }), [
      { leftPct: 0, widthPct: 100 },
    ]);
  });
  it("single segment for a forward window", () => {
    const segs = windowSegments({ startMin: 360, endMin: 720 });
    assert.equal(segs.length, 1);
    assert.ok(Math.abs(segs[0]!.leftPct - 25) < 1e-9);
    assert.ok(Math.abs(segs[0]!.widthPct - 25) < 1e-9);
  });
  it("two segments for an overnight wrap", () => {
    const segs = windowSegments({ startMin: 1260, endMin: 360 });
    assert.equal(segs.length, 2);
    assert.equal(segs[1]!.leftPct, 0);
  });
});

describe("windowSegmentsOnUtcMap", () => {
  it("projects an NY killzone onto UTC segments", () => {
    const segs = windowSegmentsOnUtcMap(win(510, 660, "America/New_York"), JULY);
    // 12:30-15:00 UTC → single forward segment
    assert.equal(segs.length, 1);
    assert.ok(segs[0]!.widthPct > 0);
  });
});
