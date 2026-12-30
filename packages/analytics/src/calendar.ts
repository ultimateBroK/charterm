export const MS_PER_DAY = 86_400_000;
export const SHORT_MONTHS = [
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

export function* calendarDays(first: number, last: number) {
  for (let curMs = first; curMs <= last; curMs += MS_PER_DAY) {
    const day = new Date(curMs).getUTCDay();
    yield { curMs, iso: formatIsoUtcDate(curMs), isWeekend: day === 0 || day === 6 };
  }
}
