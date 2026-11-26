/**
 * Forex sessions (standard UTC market hours) + ICT killzones from AIO Pine
 * (indi-pine/1.pine) — America/New_York session windows with DST awareness.
 *
 * Pine defaults (timezone America/New_York):
 *   Asia     20:00–00:00
 *   London   02:00–05:00
 *   NY AM    08:30–11:00
 *   NY Lunch 12:00–13:00
 *   NY PM    13:30–16:00
 */

import { nyMinuteOfDay } from "./silver-bullet";

export type SessionTimezone = "UTC" | "America/New_York";

export type SessionWindow = {
  id: string;
  label: string;
  /** Minutes from 00:00 in `tz` (half-open [start, end); end=1440 = midnight) */
  startMin: number;
  endMin: number;
  kind: "session" | "killzone";
  /** Clock used for start/end. Default UTC. Killzones use America/New_York. */
  tz?: SessionTimezone;
};

function hm(h: number, m = 0): number {
  return h * 60 + m;
}

/** Classic FX market sessions — fixed UTC (not from the AIO indicator). */
export const FOREX_SESSIONS: SessionWindow[] = [
  { id: "sydney", label: "Sydney", startMin: hm(21), endMin: hm(6), kind: "session", tz: "UTC" },
  { id: "tokyo", label: "Tokyo", startMin: hm(0), endMin: hm(9), kind: "session", tz: "UTC" },
  { id: "london", label: "London", startMin: hm(7), endMin: hm(16), kind: "session", tz: "UTC" },
  { id: "new_york", label: "New York", startMin: hm(13), endMin: hm(22), kind: "session", tz: "UTC" },
];

/**
 * ICT killzones from canonical ICT & AIO Pine (`show_kz` defaults).
 * Times are America/New_York local (DST-aware via Intl).
 * 5 Canonical Killzones: Asia, London Open, NY AM, London Close, NY PM.
 */
export const ICT_KILLZONES: SessionWindow[] = [
  {
    id: "asia",
    label: "Asia",
    startMin: hm(20),
    endMin: hm(24), // Pine session 2000-0000 → through midnight
    kind: "killzone",
    tz: "America/New_York",
  },
  {
    id: "london_kz",
    label: "London Open",
    startMin: hm(2),
    endMin: hm(5),
    kind: "killzone",
    tz: "America/New_York",
  },
  {
    id: "ny_am",
    label: "NY AM",
    startMin: hm(8, 30),
    endMin: hm(11),
    kind: "killzone",
    tz: "America/New_York",
  },
  {
    id: "london_close",
    label: "London Close",
    startMin: hm(10),
    endMin: hm(12),
    kind: "killzone",
    tz: "America/New_York",
  },
  {
    id: "ny_lunch",
    label: "NY Lunch",
    startMin: hm(12),
    endMin: hm(13),
    kind: "killzone",
    tz: "America/New_York",
  },
  {
    id: "ny_pm",
    label: "NY PM",
    startMin: hm(13, 30),
    endMin: hm(16),
    kind: "killzone",
    tz: "America/New_York",
  },
];

/**
 * ICT Precision Macros (sub-windows inside killzones, NY time).
 */
export const ICT_MACROS: SessionWindow[] = [
  {
    id: "macro_london_early",
    label: "London Early Macro (00:50-01:10)",
    startMin: hm(0, 50),
    endMin: hm(1, 10),
    kind: "killzone",
    tz: "America/New_York",
  },
  {
    id: "macro_london_open",
    label: "London Open Macro (02:50-03:10)",
    startMin: hm(2, 50),
    endMin: hm(3, 10),
    kind: "killzone",
    tz: "America/New_York",
  },
  {
    id: "macro_ny_pre_open",
    label: "NY Pre-Open Macro (09:50-10:10)",
    startMin: hm(9, 50),
    endMin: hm(10, 10),
    kind: "killzone",
    tz: "America/New_York",
  },
  {
    id: "macro_ny_first_pm",
    label: "NY First PM Macro (13:50-14:10)",
    startMin: hm(13, 50),
    endMin: hm(14, 10),
    kind: "killzone",
    tz: "America/New_York",
  },
  {
    id: "macro_ny_mid_pm",
    label: "NY Mid-PM Macro (14:50-15:10)",
    startMin: hm(14, 50),
    endMin: hm(15, 10),
    kind: "killzone",
    tz: "America/New_York",
  },
];

export const ALL_WINDOWS: SessionWindow[] = [
  ...FOREX_SESSIONS,
  ...ICT_KILLZONES,
];

export function utcMinuteOfDay(ts: number | Date): number {
  const d = typeof ts === "number" ? new Date(ts) : ts;
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

/** Minute-of-day in the window's timezone. */
export function windowMinuteOfDay(
  ts: number | Date,
  win: Pick<SessionWindow, "tz">,
): number {
  return win.tz === "America/New_York" ? nyMinuteOfDay(ts) : utcMinuteOfDay(ts);
}

/**
 * True if minute-of-day is inside window (handles overnight wrap).
 * endMin === 1440 means end of day (24:00).
 */
export function isInWindow(minuteOfDay: number, win: SessionWindow): boolean {
  const startMin = win.startMin;
  let endMin = win.endMin;
  // Normalize midnight-end encodings
  if (endMin === 0 && startMin > 0) endMin = 24 * 60;
  if (startMin === endMin) return true;
  if (startMin < endMin) {
    return minuteOfDay >= startMin && minuteOfDay < endMin;
  }
  // wraps midnight (e.g. Sydney 21–06)
  return minuteOfDay >= startMin || minuteOfDay < endMin;
}

/** True if timestamp falls inside the session window (timezone-aware). */
export function isInSessionWindow(
  ts: number | Date,
  win: SessionWindow,
): boolean {
  return isInWindow(windowMinuteOfDay(ts, win), win);
}

import { isMarketClosed } from "../holiday-utils";

export function activeWindows(
  at: number | Date = Date.now(),
  pool: SessionWindow[] = ALL_WINDOWS,
): SessionWindow[] {
  const d = typeof at === "number" ? new Date(at) : at;
  if (isMarketClosed(d)) return [];
  return pool.filter((w) => isInSessionWindow(at, w));
}

export function formatWindowLabel(win: SessionWindow): string {
  const fmt = (min: number) => {
    const capped = min >= 24 * 60 ? 0 : min;
    const h = Math.floor(capped / 60) % 24;
    const m = capped % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  };
  const tzTag = win.tz === "America/New_York" ? "NY" : "UTC";
  const endLabel =
    win.endMin === 24 * 60 || win.endMin === 0 ? "00:00" : fmt(win.endMin);
  return `${win.label} ${fmt(win.startMin)}–${endLabel} ${tzTag}`;
}

function vnMinuteOfDay(ts: number | Date): number {
  const d = typeof ts === "number" ? new Date(ts) : ts;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  const h = hour === 24 ? 0 : hour;
  return h * 60 + minute;
}

/** Exact NY-to-Vietnam (UTC+7) offset in minutes at timestamp `ts` (660 = EDT +11h, 720 = EST +12h). */
export function getNyToVnOffsetMinutes(ts: number | Date = Date.now()): number {
  const d = typeof ts === "number" ? new Date(ts) : ts;
  const nyMin = nyMinuteOfDay(d);
  const vnMin = vnMinuteOfDay(d);
  return (((vnMin - nyMin) % 1440) + 1440) % 1440;
}

/** DST status for America/New_York relative to Vietnam (UTC+7). */
export function getNyDstInfo(ts: number | Date = Date.now()): {
  isDst: boolean;
  abbr: "EDT" | "EST";
  offsetHoursFromVn: number;
  offsetMinutesFromVn: number;
} {
  const offsetMinutesFromVn = getNyToVnOffsetMinutes(ts);
  const isDst = offsetMinutesFromVn < 690; // 660 (11h) in EDT vs 720 (12h) in EST
  return {
    isDst,
    abbr: isDst ? "EDT" : "EST",
    offsetHoursFromVn: Number((offsetMinutesFromVn / 60).toFixed(2)),
    offsetMinutesFromVn,
  };
}

/** Converts an America/New_York [startMinNy, endMinNy) window to Vietnam (UTC+7) clock minutes & HH:MM-HH:MM label. */
export function convertNyWindowToVn(
  startMinNy: number,
  endMinNy: number,
  ts: number | Date = Date.now(),
): { startMinVn: number; endMinVn: number; label: string } {
  const offsetMin = getNyToVnOffsetMinutes(ts);
  const startMinVn = (((startMinNy + offsetMin) % 1440) + 1440) % 1440;
  const endMinVn = (((endMinNy + offsetMin) % 1440) + 1440) % 1440;
  const fmtHm = (m: number) => {
    const h = Math.floor(m / 60) % 24;
    const min = m % 60;
    return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
  };
  return {
    startMinVn,
    endMinVn,
    label: `${fmtHm(startMinVn)}-${fmtHm(endMinVn)}`,
  };
}
