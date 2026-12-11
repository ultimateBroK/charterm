import { describe, it, expect } from "../../test-compat";
import { nyDstUtcOffsetMinutes, nyMinuteOfDay } from "./silver-bullet";

const referenceIntl = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

function intlNyMinuteOfDay(tsMs: number): number {
  const parts = referenceIntl.formatToParts(new Date(tsMs));
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  const h = hour === 24 ? 0 : hour;
  return h * 60 + minute;
}

describe("nyMinuteOfDay US-DST integer fast-path parity", () => {
  it("matches Intl exactly across spring-forward and fall-back transition seconds", () => {
    const transitions = [
      // Spring forward (2nd Sunday March): 06:59:59 UTC (EST) -> 07:00:00 UTC (EDT)
      Date.UTC(2024, 2, 10, 6, 59, 59),
      Date.UTC(2024, 2, 10, 7, 0, 0),
      Date.UTC(2024, 2, 10, 7, 0, 1),
      Date.UTC(2025, 2, 9, 6, 59, 59),
      Date.UTC(2025, 2, 9, 7, 0, 0),
      Date.UTC(2026, 2, 8, 6, 59, 59),
      Date.UTC(2026, 2, 8, 7, 0, 0),
      Date.UTC(2029, 2, 11, 6, 59, 59),
      Date.UTC(2029, 2, 11, 7, 0, 0),
      // Fall back (1st Sunday November): 05:59:59 UTC (EDT) -> 06:00:00 UTC (EST)
      Date.UTC(2024, 10, 3, 5, 59, 59),
      Date.UTC(2024, 10, 3, 6, 0, 0),
      Date.UTC(2024, 10, 3, 6, 0, 1),
      Date.UTC(2025, 10, 2, 5, 59, 59),
      Date.UTC(2025, 10, 2, 6, 0, 0),
      Date.UTC(2026, 10, 1, 5, 59, 59),
      Date.UTC(2026, 10, 1, 6, 0, 0),
      Date.UTC(2030, 10, 3, 5, 59, 59),
      Date.UTC(2030, 10, 3, 6, 0, 0),
    ];

    for (const ms of transitions) {
      expect(nyMinuteOfDay(ms)).toBe(intlNyMinuteOfDay(ms));
      expect(nyMinuteOfDay(new Date(ms))).toBe(intlNyMinuteOfDay(ms));
    }

    expect(nyDstUtcOffsetMinutes(Date.UTC(2026, 2, 8, 6, 59, 59))).toBe(-300);
    expect(nyDstUtcOffsetMinutes(Date.UTC(2026, 2, 8, 7, 0, 0))).toBe(-240);
    expect(nyDstUtcOffsetMinutes(Date.UTC(2026, 10, 1, 5, 59, 59))).toBe(-240);
    expect(nyDstUtcOffsetMinutes(Date.UTC(2026, 10, 1, 6, 0, 0))).toBe(-300);
  });

  it("matches Intl across hourly multi-year sweeps (2007..2035), leap years, and pre-2007 fallback", () => {
    for (const year of [2007, 2016, 2024, 2026, 2035]) {
      const start = Date.UTC(year, 0, 1, 0, 0, 0);
      const end = Date.UTC(year + 1, 0, 1, 0, 0, 0);
      // Step 3h across full year (2,920 samples/year)
      for (let ms = start; ms < end; ms += 3 * 3600_000) {
        expect(nyMinuteOfDay(ms)).toBe(intlNyMinuteOfDay(ms));
      }
    }

    // Outside 2007..=2099 (pre-2007 and post-2099) fall back cleanly to cached Intl
    const outsideWindow = [
      Date.UTC(1995, 3, 2, 7, 0, 0),
      Date.UTC(2006, 9, 29, 5, 59, 59),
      Date.UTC(2006, 9, 29, 6, 0, 0),
      Date.UTC(2105, 6, 1, 14, 0, 0),
    ];
    for (const ms of outsideWindow) {
      expect(nyDstUtcOffsetMinutes(ms)).toBeNull();
      expect(nyMinuteOfDay(ms)).toBe(intlNyMinuteOfDay(ms));
    }

    // Non-finite and > ECMAScript Date range (±8.64e15 ms) guards
    expect(nyDstUtcOffsetMinutes(Number.NaN)).toBeNull();
    expect(Number.isNaN(nyMinuteOfDay(Number.NaN))).toBe(true);
    expect(nyDstUtcOffsetMinutes(1e20)).toBeNull();
    expect(nyDstUtcOffsetMinutes(-1e20)).toBeNull();
    expect(Number.isNaN(nyMinuteOfDay(1e20))).toBe(true);
    expect(Number.isNaN(nyMinuteOfDay(-1e20))).toBe(true);
  });
});
