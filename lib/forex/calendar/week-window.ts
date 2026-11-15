const FF_MONTHS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
] as const;

export const MIN_CALENDAR_WEEK_OFFSET = -52;
export const MAX_CALENDAR_WEEK_OFFSET = 52;

export type CalendarWeekWindow = {
  weekOffset: number;
  /** Forex Factory query param e.g. "nov15.2026" (Sunday-based week) */
  ffWeekParam: string;
  /** Reference date YYYY-MM-DD (Wednesday of target week for stable year inference) */
  refDate: string;
  /** UTC YYYY-MM-DD start (Sunday) */
  dateFrom: string;
  /** UTC YYYY-MM-DD end (Saturday) */
  dateTo: string;
  /** Monday of the target trading week in UTC+7 YYYY-MM-DD */
  mondayDate: string;
  /** Cache key fragment e.g. "2026-11-15_2026-11-21" */
  cacheSuffix: string;
  isCurrentWeek: boolean;
  isPastWeek: boolean;
};

export function clampWeekOffset(raw: number | undefined | null): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return 0;
  const rounded = Math.trunc(raw);
  return Math.max(
    MIN_CALENDAR_WEEK_OFFSET,
    Math.min(MAX_CALENDAR_WEEK_OFFSET, rounded),
  );
}

/**
 * Resolves the Sunday–Saturday Forex Factory / FXEmpire calendar window
 * for a given weekOffset (0 = current week, -1 = last week, +1 = next week).
 */
export function resolveCalendarWeekWindow(
  weekOffsetInput = 0,
  now = new Date(),
): CalendarWeekWindow {
  const weekOffset = clampWeekOffset(weekOffsetInput);
  const utcDay = now.getUTCDay(); // 0 = Sun .. 6 = Sat
  const sundayUtc = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() - utcDay + weekOffset * 7,
    ),
  );
  const wednesdayUtc = new Date(
    Date.UTC(
      sundayUtc.getUTCFullYear(),
      sundayUtc.getUTCMonth(),
      sundayUtc.getUTCDate() + 3,
    ),
  );
  const saturdayUtc = new Date(
    Date.UTC(
      sundayUtc.getUTCFullYear(),
      sundayUtc.getUTCMonth(),
      sundayUtc.getUTCDate() + 6,
    ),
  );
  const mondayUtc = new Date(
    Date.UTC(
      sundayUtc.getUTCFullYear(),
      sundayUtc.getUTCMonth(),
      sundayUtc.getUTCDate() + 1,
    ),
  );

  const m = FF_MONTHS[sundayUtc.getUTCMonth()] ?? "jan";
  const d = sundayUtc.getUTCDate();
  const y = sundayUtc.getUTCFullYear();
  const dateFrom = sundayUtc.toISOString().slice(0, 10);
  const dateTo = saturdayUtc.toISOString().slice(0, 10);

  return {
    weekOffset,
    ffWeekParam: `${m}${d}.${y}`,
    refDate: wednesdayUtc.toISOString().slice(0, 10),
    dateFrom,
    dateTo,
    mondayDate: mondayUtc.toISOString().slice(0, 10),
    cacheSuffix: `${dateFrom}_${dateTo}`,
    isCurrentWeek: weekOffset === 0,
    isPastWeek: weekOffset < 0,
  };
}
