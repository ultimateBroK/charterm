/**
 * Forex sessions & ICT killzones in fixed UTC (smartmoneyconcepts defaults).
 * Times are half-open windows on clock minutes of the day [start, end).
 * Windows that wrap midnight (start > end) span across UTC day boundary.
 */

export type SessionWindow = {
  id: string;
  label: string;
  /** Minutes from 00:00 UTC */
  startMin: number;
  endMin: number;
  kind: "session" | "killzone";
};

function hm(h: number, m = 0): number {
  return h * 60 + m;
}

export const FOREX_SESSIONS: SessionWindow[] = [
  { id: "sydney", label: "Sydney", startMin: hm(21), endMin: hm(6), kind: "session" },
  { id: "tokyo", label: "Tokyo", startMin: hm(0), endMin: hm(9), kind: "session" },
  { id: "london", label: "London", startMin: hm(7), endMin: hm(16), kind: "session" },
  { id: "new_york", label: "New York", startMin: hm(13), endMin: hm(22), kind: "session" },
];

export const ICT_KILLZONES: SessionWindow[] = [
  {
    id: "asian_kz",
    label: "Asian Killzone",
    startMin: hm(0),
    endMin: hm(4),
    kind: "killzone",
  },
  {
    id: "london_open_kz",
    label: "London Open Killzone",
    startMin: hm(6),
    endMin: hm(9),
    kind: "killzone",
  },
  {
    id: "new_york_kz",
    label: "New York Killzone",
    startMin: hm(11),
    endMin: hm(14),
    kind: "killzone",
  },
  {
    id: "london_close_kz",
    label: "London Close Killzone",
    startMin: hm(14),
    endMin: hm(16),
    kind: "killzone",
  },
];

export const ALL_WINDOWS: SessionWindow[] = [
  ...FOREX_SESSIONS,
  ...ICT_KILLZONES,
];

/** True if minute-of-day is inside window (handles overnight wrap). */
export function isInWindow(minuteOfDay: number, win: SessionWindow): boolean {
  const { startMin, endMin } = win;
  if (startMin === endMin) return true;
  if (startMin < endMin) {
    return minuteOfDay >= startMin && minuteOfDay < endMin;
  }
  // wraps midnight
  return minuteOfDay >= startMin || minuteOfDay < endMin;
}

export function utcMinuteOfDay(ts: number | Date): number {
  const d = typeof ts === "number" ? new Date(ts) : ts;
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

export function activeWindows(
  at: number | Date = Date.now(),
  pool: SessionWindow[] = ALL_WINDOWS,
): SessionWindow[] {
  const m = utcMinuteOfDay(at);
  return pool.filter((w) => isInWindow(m, w));
}

export function formatWindowLabel(win: SessionWindow): string {
  const fmt = (min: number) => {
    const h = Math.floor(min / 60);
    const m = min % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  };
  return `${win.label} ${fmt(win.startMin)}–${fmt(win.endMin)} UTC`;
}
