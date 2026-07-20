import type { SessionWindow } from "./definitions";
import { isInWindow, utcMinuteOfDay } from "./definitions";
import { nyMinuteOfDay } from "./silver-bullet";

const DAY = 24 * 60;

/**
 * NY→UTC minute offset for `at` (handles DST via Intl).
 * utcMin ≈ (nyMin + offset) mod 1440
 */
export function nyUtcOffsetMin(at: Date = new Date()): number {
  const utcMin = utcMinuteOfDay(at);
  const nyMin = nyMinuteOfDay(at);
  let offset = utcMin - nyMin;
  if (offset > 12 * 60) offset -= DAY;
  if (offset < -12 * 60) offset += DAY;
  return offset;
}

/** Map a local minute-of-day in the window's timezone onto the UTC day clock. */
export function toUtcClockMin(
  localMin: number,
  win: Pick<SessionWindow, "tz">,
  at: Date = new Date(),
): number {
  if (win.tz !== "America/New_York") {
    return ((localMin % DAY) + DAY) % DAY;
  }
  const capped = localMin >= DAY ? 0 : localMin;
  return (((capped + nyUtcOffsetMin(at)) % DAY) + DAY) % DAY;
}

/**
 * Project a session window onto the UTC 24h map for drawing.
 * Killzones defined in America/New_York are shifted by the current NY offset.
 */
export function toUtcClockWindow(
  win: SessionWindow,
  at: Date = new Date(),
): Pick<SessionWindow, "startMin" | "endMin"> {
  if (win.tz !== "America/New_York") {
    return { startMin: win.startMin, endMin: win.endMin };
  }
  const startMin = toUtcClockMin(win.startMin, win, at);
  // endMin 1440 or 0 → midnight NY → map 0 NY to UTC
  const endLocal = win.endMin >= DAY || win.endMin === 0 ? 0 : win.endMin;
  const endMin = toUtcClockMin(endLocal, win, at);
  return { startMin, endMin };
}

/** HH:MM from minute-of-day */
export function minToHhMm(min: number): string {
  const m = ((min % DAY) + DAY) % DAY;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(h).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

/** Shift minute-of-day by offset hours (e.g. +7 for UTC+7) */
export function shiftMin(min: number, hours: number): number {
  return (((min + hours * 60) % DAY) + DAY) % DAY;
}

export function windowDurationMin(win: Pick<SessionWindow, "startMin" | "endMin">): number {
  const { startMin, endMin } = win;
  if (startMin === endMin) return DAY;
  if (startMin < endMin) return endMin - startMin;
  return DAY - startMin + endMin;
}

/**
 * Progress 0–1 through window at `minuteOfDay` (UTC).
 * Outside window → null.
 */
export function windowProgress(
  minuteOfDay: number,
  win: Pick<SessionWindow, "startMin" | "endMin">,
): number | null {
  if (!isInWindow(minuteOfDay, win as SessionWindow)) return null;
  const { startMin, endMin } = win;
  let elapsed: number;
  if (startMin < endMin) {
    elapsed = minuteOfDay - startMin;
  } else {
    // wraps midnight
    elapsed =
      minuteOfDay >= startMin
        ? minuteOfDay - startMin
        : DAY - startMin + minuteOfDay;
  }
  const dur = windowDurationMin(win);
  return Math.min(1, Math.max(0, elapsed / dur));
}

/** Minutes remaining in window; null if inactive */
export function windowRemainingMin(
  minuteOfDay: number,
  win: Pick<SessionWindow, "startMin" | "endMin">,
): number | null {
  const p = windowProgress(minuteOfDay, win);
  if (p == null) return null;
  return Math.round(windowDurationMin(win) * (1 - p));
}

/** Human duration only (e.g. "6h 5m") — callers add "left" / localized suffix if needed. */
export function formatDuration(mins: number): string {
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

/** @deprecated Prefer formatDuration + UI label; kept for existing call sites */
export function formatRemaining(mins: number): string {
  return `${formatDuration(mins)} left`;
}

/** Dual label for a UTC clock range */
export function formatRangeDual(
  startMin: number,
  endMin: number,
): { utc: string; utc7: string } {
  return {
    utc: `${minToHhMm(startMin)}–${minToHhMm(endMin)}`,
    utc7: `${minToHhMm(shiftMin(startMin, 7))}–${minToHhMm(shiftMin(endMin, 7))}`,
  };
}

/** Segments for 24h timeline (handles overnight wrap as 1–2 segments) */
export function windowSegments(
  win: Pick<SessionWindow, "startMin" | "endMin">,
): Array<{ leftPct: number; widthPct: number }> {
  const { startMin, endMin } = win;
  if (startMin === endMin) {
    return [{ leftPct: 0, widthPct: 100 }];
  }
  if (startMin < endMin) {
    return [
      {
        leftPct: (startMin / DAY) * 100,
        widthPct: ((endMin - startMin) / DAY) * 100,
      },
    ];
  }
  // wraps: [start, 1440) + [0, end)
  return [
    {
      leftPct: (startMin / DAY) * 100,
      widthPct: ((DAY - startMin) / DAY) * 100,
    },
    {
      leftPct: 0,
      widthPct: (endMin / DAY) * 100,
    },
  ];
}

/** UTC-map segments for any window (projects NY killzones onto UTC). */
export function windowSegmentsOnUtcMap(
  win: SessionWindow,
  at: Date = new Date(),
): Array<{ leftPct: number; widthPct: number }> {
  return windowSegments(toUtcClockWindow(win, at));
}
