/**
 * ICT Silver Bullet windows in America/New_York local time.
 * Common definitions:
 * - London SB: 03:00–04:00 ET
 * - NY AM SB: 10:00–11:00 ET
 * - NY PM SB: 14:00–15:00 ET
 */

export type SilverBulletWindow = {
  id: string;
  label: string;
  /** Minutes from 00:00 America/New_York */
  startMinEt: number;
  endMinEt: number;
};

function hm(h: number, m = 0): number {
  return h * 60 + m;
}

export const SILVER_BULLET_WINDOWS: SilverBulletWindow[] = [
  {
    id: "london_sb",
    label: "London Silver Bullet",
    startMinEt: hm(3),
    endMinEt: hm(4),
  },
  {
    id: "ny_am_sb",
    label: "NY AM Silver Bullet",
    startMinEt: hm(10),
    endMinEt: hm(11),
  },
  {
    id: "ny_pm_sb",
    label: "NY PM Silver Bullet",
    startMinEt: hm(14),
    endMinEt: hm(15),
  },
];

const nyTimeFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const usDstWindowCache = new Map<number, readonly [number, number]>();

function nthSundayDayOfMonth(year: number, monthZeroBased: number, nth: number): number {
  const firstDow = new Date(Date.UTC(year, monthZeroBased, 1)).getUTCDay();
  const firstSunday = 1 + ((7 - firstDow) % 7);
  return firstSunday + (nth - 1) * 7;
}

/**
 * Exact America/New_York UTC offset in minutes (`-240` EDT or `-300` EST)
 * under post-2007 US DST law (2nd Sunday March 07:00 UTC .. 1st Sunday Nov 06:00 UTC).
 * Returns `null` outside `2007..=2099` or on non-finite timestamps so callers fall back to `Intl`.
 */
export function nyDstUtcOffsetMinutes(ms: number): -240 | -300 | null {
  if (!Number.isFinite(ms) || Math.abs(ms) > 8.64e15) return null;
  const year = new Date(ms).getUTCFullYear();
  if (!(year >= 2007 && year <= 2099)) return null;
  let window = usDstWindowCache.get(year);
  if (!window) {
    const marStart = Date.UTC(year, 2, nthSundayDayOfMonth(year, 2, 2), 7, 0, 0, 0);
    const novEnd = Date.UTC(year, 10, nthSundayDayOfMonth(year, 10, 1), 6, 0, 0, 0);
    window = [marStart, novEnd] as const;
    usDstWindowCache.set(year, window);
  }
  return ms >= window[0] && ms < window[1] ? -240 : -300;
}

/** Minute-of-day in America/New_York for a UTC timestamp. */
export function nyMinuteOfDay(ts: number | Date): number {
  const ms = typeof ts === "number" ? ts : ts.getTime();
  if (!Number.isFinite(ms) || Math.abs(ms) > 8.64e15) return Number.NaN;
  const offsetMin = nyDstUtcOffsetMinutes(ms);
  if (offsetMin !== null) {
    const totalMin = Math.floor(ms / 60_000) + offsetMin;
    return ((totalMin % 1440) + 1440) % 1440;
  }
  const parts = nyTimeFormatter.formatToParts(typeof ts === "number" ? new Date(ms) : ts);
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  // Intl may return "24" for midnight in some engines
  const h = hour === 24 ? 0 : hour;
  return h * 60 + minute;
}

export function isInEtWindow(
  minuteEt: number,
  startMinEt: number,
  endMinEt: number,
): boolean {
  return minuteEt >= startMinEt && minuteEt < endMinEt;
}

export function activeSilverBullets(
  at: number | Date = Date.now(),
): SilverBulletWindow[] {
  const m = nyMinuteOfDay(at);
  return SILVER_BULLET_WINDOWS.filter((w) =>
    isInEtWindow(m, w.startMinEt, w.endMinEt),
  );
}

export type SilverBulletStats = {
  id: string;
  label: string;
  activeNow: boolean;
  high?: number;
  low?: number;
  range?: number;
  open?: number;
  close?: number;
  changePct?: number;
  bars: number;
  /** Today's window start/end as ISO if any bars */
  startIso?: string;
  endIso?: string;
};

function etDayKey(ts: number): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(ts));
}

/**
 * Stats for each Silver Bullet window on the latest NY calendar day present in bars.
 */
export function analyzeSilverBullets(
  bars: Array<{
    timestamp: number;
    open: number;
    high: number;
    low: number;
    close: number;
  }>,
  options?: { decimals?: number; now?: number },
): {
  nowNy: string;
  dayKeyNy: string;
  active: string[];
  windows: SilverBulletStats[];
} {
  const decimals = options?.decimals ?? 5;
  const now = options?.now ?? Date.now();
  const round = (n: number) => Number(n.toFixed(decimals));

  const dayKeyNy =
    bars.length > 0
      ? etDayKey(bars[bars.length - 1]!.timestamp)
      : etDayKey(now);

  const dayBars = bars.filter((b) => etDayKey(b.timestamp) === dayKeyNy);
  const work = dayBars.length > 0 ? dayBars : bars;

  const active = activeSilverBullets(now).map((w) => w.label);
  const windows: SilverBulletStats[] = SILVER_BULLET_WINDOWS.map((w) => {
    const filtered = work.filter((b) => {
      const m = nyMinuteOfDay(b.timestamp);
      return isInEtWindow(m, w.startMinEt, w.endMinEt);
    });
    if (filtered.length === 0) {
      return {
        id: w.id,
        label: w.label,
        activeNow: active.includes(w.label),
        bars: 0,
      };
    }
    const first = filtered[0]!;
    const last = filtered[filtered.length - 1]!;
    const high = Math.max(...filtered.map((b) => b.high));
    const low = Math.min(...filtered.map((b) => b.low));
    const open = first.open;
    const close = last.close;
    return {
      id: w.id,
      label: w.label,
      activeNow: active.includes(w.label),
      high: round(high),
      low: round(low),
      range: round(high - low),
      open: round(open),
      close: round(close),
      changePct:
        open !== 0
          ? Number((((close - open) / open) * 100).toFixed(3))
          : 0,
      bars: filtered.length,
      startIso: new Date(first.timestamp).toISOString(),
      endIso: new Date(last.timestamp).toISOString(),
    };
  });

  const nowNy = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(now));

  return { nowNy, dayKeyNy, active, windows };
}
