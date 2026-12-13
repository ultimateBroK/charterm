export type SuiteBar = {
  timestamp?: number;
  time?: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
};

export function getBarTime(b: SuiteBar): number {
  if (typeof b.time === "number" && Number.isFinite(b.time)) {
    return b.time > 1e11 ? Math.floor(b.time / 1000) : b.time;
  }
  if (typeof b.timestamp === "number" && Number.isFinite(b.timestamp)) {
    return b.timestamp > 1e11 ? Math.floor(b.timestamp / 1000) : b.timestamp;
  }
  return 0;
}

/**
 * Daily session boundary aligned to 05:00 AM Vietnam time (UTC+7).
 * 05:00 AM VN time = 22:00 UTC previous day.
 * Shifting by +2 hours (+7200s) aligns 22:00 UTC to 00:00 UTC of the new day.
 */
export function getVnDayKey(tsSec: number): string {
  const shiftedMs = (tsSec + 2 * 3600) * 1000;
  return new Date(shiftedMs).toISOString().slice(0, 10);
}

export function getVnWeekKey(tsSec: number): string {
  const shiftedMs = (tsSec + 2 * 3600) * 1000;
  const d = new Date(shiftedMs);
  const tmp = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${tmp.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

/**
 * Allocation-free integer day ID aligned to 05:00 AM Vietnam time (UTC+7).
 * Produces the exact same day-boundary transitions as `getVnDayKey`.
 */
export function getVnDayId(tsSec: number): number {
  return Math.floor((tsSec + 7200) / 86400);
}

/**
 * Allocation-free integer ISO week ID aligned to 05:00 AM Vietnam time (UTC+7).
 * Jan 1, 1970 was Thursday (ISO weekday 4 -> index 3), so `+ 3` aligns Monday = 0 mod 7.
 */
export function getVnWeekId(tsSec: number): number {
  return Math.floor((Math.floor((tsSec + 7200) / 86400) + 3) / 7);
}
