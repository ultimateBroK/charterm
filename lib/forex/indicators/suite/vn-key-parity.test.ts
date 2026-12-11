import { describe, it, expect } from "../../../test-compat";
import { getVnDayId, getVnDayKey, getVnWeekId, getVnWeekKey } from "./types";

describe("VN Day/Week integer ID parity", () => {
  it("matches getVnDayKey and getVnWeekKey transitions across leap years and ISO year rollovers", () => {
    const startSec = Math.floor(Date.UTC(2024, 1, 27, 0, 0, 0) / 1000);
    const endSec = Math.floor(Date.UTC(2026, 0, 6, 0, 0, 0) / 1000);
    // Sample every 1 hour around leap day and year-end rollovers
    const windows = [
      [startSec, startSec + 6 * 86400],
      [Math.floor(Date.UTC(2024, 11, 28) / 1000), Math.floor(Date.UTC(2025, 0, 6) / 1000)],
      [Math.floor(Date.UTC(2025, 11, 27) / 1000), endSec],
    ] as const;

    for (const [from, to] of windows) {
      let prevDayKey = getVnDayKey(from);
      let prevDayId = getVnDayId(from);
      let prevWeekKey = getVnWeekKey(from);
      let prevWeekId = getVnWeekId(from);

      for (let t = from + 3600; t <= to; t += 3600) {
        const dayKey = getVnDayKey(t);
        const dayId = getVnDayId(t);
        expect(dayId === prevDayId).toBe(dayKey === prevDayKey);

        const weekKey = getVnWeekKey(t);
        const weekId = getVnWeekId(t);
        expect(weekId === prevWeekId).toBe(weekKey === prevWeekKey);

        prevDayKey = dayKey;
        prevDayId = dayId;
        prevWeekKey = weekKey;
        prevWeekId = weekId;
      }
    }
  });

  it("matches exact 21:59:59 vs 22:00:00 UTC transitions, negative pre-1970 timestamps, and 53-week ISO years", () => {
    // 2020 had 53 ISO weeks (2020-W53 runs Mon Dec 28 -> Sun Jan 3, 2021)
    const probes = [
      Math.floor(Date.UTC(2026, 6, 1, 21, 59, 59) / 1000),
      Math.floor(Date.UTC(2026, 6, 1, 22, 0, 0) / 1000),
      Math.floor(Date.UTC(2026, 6, 1, 22, 0, 1) / 1000),
      // Pre-1970 negative epochs across 22:00 UTC boundary
      Math.floor(Date.UTC(1969, 11, 31, 21, 59, 59) / 1000),
      Math.floor(Date.UTC(1969, 11, 31, 22, 0, 0) / 1000),
      // 53-week ISO year boundary (2020-W53 -> 2021-W01)
      Math.floor(Date.UTC(2020, 11, 27, 22, 0, 0) / 1000),
      Math.floor(Date.UTC(2021, 0, 3, 21, 59, 59) / 1000),
      Math.floor(Date.UTC(2021, 0, 3, 22, 0, 0) / 1000),
    ];
    for (let i = 1; i < probes.length; i++) {
      const a = probes[i - 1]!;
      const b = probes[i]!;
      expect(getVnDayId(a) === getVnDayId(b)).toBe(getVnDayKey(a) === getVnDayKey(b));
      expect(getVnWeekId(a) === getVnWeekId(b)).toBe(getVnWeekKey(a) === getVnWeekKey(b));
    }
  });
});
