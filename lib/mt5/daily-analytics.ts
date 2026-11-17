import type { DailyPnlPoint } from "./analytics-types";

export type XAxisDaysMode = "trading" | "weekdays" | "calendar";

export interface EnrichedDailyPnlPoint {
  axisKey: string;
  date: string;
  fullDate?: string;
  ts?: number;
  pnl: number;
  pnlPos: number;
  pnlNeg: number;
  ma7: number;
  ma30: number;
  linReg: number;
  isQuietDay: boolean;
  [key: string]: unknown;
}

export interface DailyMonthDivider {
  key: string;
  axisKey: string;
  date: string;
  monthLabel: string;
}

export interface DailyPnlAnalyticsResult {
  points: EnrichedDailyPnlPoint[];
  monthDividers: DailyMonthDivider[];
  bestDayKey: string | null;
  bestDayDate: string | null;
  bestDayVal: number;
  worstDayKey: string | null;
  worstDayDate: string | null;
  worstDayVal: number;
}

const MS_PER_DAY = 86_400_000;
const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/**
 * Formats a UTC midnight timestamp as `"MMM DD"` (e.g. `"Oct 16"`).
 */
export function formatShortUtcDate(utcMidnightMs: number): string {
  const d = new Date(utcMidnightMs);
  const month = SHORT_MONTHS[d.getUTCMonth()];
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${month} ${day}`;
}

/**
 * Formats a UTC midnight timestamp as ISO calendar date `"YYYY-MM-DD"`.
 */
export function formatIsoUtcDate(utcMidnightMs: number): string {
  const d = new Date(utcMidnightMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Parses a calendar point to UTC midnight milliseconds.
 * Prioritizes `fullDate` (`YYYY-MM-DD`) so trade time-of-day and server offsets
 * never truncate boundary days or shift weekday boundaries.
 */
export function parseCalendarDateMs(point: {
  fullDate?: string;
  ts?: number;
  date?: string;
}): number | null {
  if (point.fullDate) {
    const match = point.fullDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
      return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    }
    const parsed = Date.parse(point.fullDate);
    if (!Number.isNaN(parsed)) {
      const d = new Date(parsed);
      return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    }
  }

  if (typeof point.ts === "number" && point.ts > 0 && Number.isFinite(point.ts)) {
    const d = new Date(point.ts);
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  }

  if (point.date) {
    const isoMatch = point.date.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) {
      return Date.UTC(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    }
    const shortMatch = point.date.match(/^([A-Za-z]{3})\s+(\d{1,2})$/);
    if (shortMatch) {
      const monthIdx = SHORT_MONTHS.findIndex(
        (m) => m.toLowerCase() === shortMatch[1].toLowerCase()
      );
      if (monthIdx >= 0) {
        return Date.UTC(new Date().getUTCFullYear(), monthIdx, Number(shortMatch[2]));
      }
    }
  }

  return null;
}

/**
 * Computes Net Daily P&L series, moving averages, linear regression,
 * monthly dividers, and best/worst markers for the selected X-Axis Days mode.
 */
export function calculateDailyPnlAnalytics(
  rawPoints: DailyPnlPoint[] = [],
  xAxisMode: XAxisDaysMode = "trading"
): DailyPnlAnalyticsResult {
  if (!rawPoints || rawPoints.length === 0) {
    return {
      points: [],
      monthDividers: [],
      bestDayKey: null,
      bestDayDate: null,
      bestDayVal: 0,
      worstDayKey: null,
      worstDayDate: null,
      worstDayVal: 0,
    };
  }

  let points: Array<DailyPnlPoint & { isQuietDay?: boolean }> = rawPoints.map((p) => ({
    ...p,
    isQuietDay: false,
  }));

  if (xAxisMode === "weekdays" || xAxisMode === "calendar") {
    const dateMap = new Map<string, DailyPnlPoint>();
    let firstMidnightMs: number | null = null;
    let lastMidnightMs: number | null = null;

    for (const p of rawPoints) {
      const dayMs = parseCalendarDateMs(p);
      if (dayMs === null) continue;
      const iso = formatIsoUtcDate(dayMs);
      dateMap.set(iso, p);
      if (firstMidnightMs === null || dayMs < firstMidnightMs) firstMidnightMs = dayMs;
      if (lastMidnightMs === null || dayMs > lastMidnightMs) lastMidnightMs = dayMs;
    }

    if (firstMidnightMs !== null && lastMidnightMs !== null) {
      const filled: Array<DailyPnlPoint & { isQuietDay?: boolean }> = [];
      for (let curMs = firstMidnightMs; curMs <= lastMidnightMs; curMs += MS_PER_DAY) {
        const dayOfWeek = new Date(curMs).getUTCDay();
        const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

        if (xAxisMode === "calendar" || (xAxisMode === "weekdays" && !isWeekend)) {
          const iso = formatIsoUtcDate(curMs);
          const existing = dateMap.get(iso);
          if (existing) {
            filled.push({
              ...existing,
              fullDate: existing.fullDate || iso,
              date: existing.date || formatShortUtcDate(curMs),
              isQuietDay: false,
            });
          } else {
            filled.push({
              date: formatShortUtcDate(curMs),
              pnl: 0,
              fullDate: iso,
              ts: curMs,
              isQuietDay: true,
            });
          }
        }
      }
      if (filled.length > 0) {
        points = filled;
      }
    }
  }

  const n = points.length;
  const pnlVals = points.map((p) => p.pnl);

  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;
  pnlVals.forEach((y, x) => {
    sumX += x;
    sumY += y;
    sumXY += x * y;
    sumXX += x * x;
  });
  const denom = n * sumXX - sumX * sumX;
  const slope = n > 1 && denom !== 0 ? (n * sumXY - sumX * sumY) / denom : 0;
  const intercept = n > 1 ? (sumY - slope * sumX) / n : pnlVals[0] || 0;

  let maxVal = -Infinity;
  let minVal = Infinity;
  let bestDayKey: string | null = null;
  let bestDayDate: string | null = null;
  let worstDayKey: string | null = null;
  let worstDayDate: string | null = null;

  const enriched: EnrichedDailyPnlPoint[] = points.map((p, i) => {
    const window7 = pnlVals.slice(Math.max(0, i - 6), i + 1);
    const ma7 = window7.reduce((a, b) => a + b, 0) / window7.length;

    const window30 = pnlVals.slice(Math.max(0, i - 29), i + 1);
    const ma30 = window30.reduce((a, b) => a + b, 0) / window30.length;

    const linReg = slope * i + intercept;
    const axisKey = p.fullDate || p.date || `day-${i}`;

    if (p.pnl > maxVal) {
      maxVal = p.pnl;
      bestDayKey = axisKey;
      bestDayDate = p.date;
    }
    if (p.pnl < minVal) {
      minVal = p.pnl;
      worstDayKey = axisKey;
      worstDayDate = p.date;
    }

    return {
      axisKey,
      date: p.date,
      fullDate: p.fullDate,
      ts: p.ts,
      pnl: p.pnl,
      pnlPos: p.pnl > 0 ? p.pnl : 0,
      pnlNeg: p.pnl < 0 ? p.pnl : 0,
      ma7: parseFloat(ma7.toFixed(2)),
      ma30: parseFloat(ma30.toFixed(2)),
      linReg: parseFloat(linReg.toFixed(2)),
      isQuietDay: !!p.isQuietDay,
    };
  });

  const monthDividers: DailyMonthDivider[] = [];
  let lastMonthKey = "";
  enriched.forEach((p) => {
    const monthKey = p.fullDate ? p.fullDate.slice(0, 7) : p.date.split(" ")[0];
    const monthLabel = p.fullDate
      ? SHORT_MONTHS[Math.max(0, Math.min(11, Number(p.fullDate.slice(5, 7)) - 1))] ?? p.date.split(" ")[0]
      : p.date.split(" ")[0];

    if (lastMonthKey && monthKey !== lastMonthKey) {
      monthDividers.push({
        key: p.axisKey,
        axisKey: p.axisKey,
        date: p.date,
        monthLabel,
      });
    }
    lastMonthKey = monthKey;
  });

  return {
    points: enriched,
    monthDividers,
    bestDayKey: maxVal > 0 ? bestDayKey : null,
    bestDayDate: maxVal > 0 ? bestDayDate : null,
    bestDayVal: maxVal > 0 ? maxVal : 0,
    worstDayKey: minVal < 0 ? worstDayKey : null,
    worstDayDate: minVal < 0 ? worstDayDate : null,
    worstDayVal: minVal < 0 ? minVal : 0,
  };
}
