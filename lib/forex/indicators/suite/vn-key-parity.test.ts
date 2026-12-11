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
});
