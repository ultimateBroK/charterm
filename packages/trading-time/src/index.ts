import { formatDateTimeParts, groupItemsByDateAndTime, toChartDate,
  type DateTimeParts, type DateGroup } from "@auroragl/core/utils/time-ohlc";
export type { DateTimeParts, DateTimeSlotGroup, DateGroup } from "@auroragl/core/utils/time-ohlc";

/**
 * Parallel display: UTC + UTC+7 (Vietnam / ICT, no DST).
 * Prefer IANA zone Asia/Ho_Chi_Minh over fixed offset for correctness.
 */

export const TZ_UTC = "UTC";
export const TZ_UTC7 = "Asia/Ho_Chi_Minh";
export const LABEL_UTC = "UTC";
export const LABEL_UTC7 = "UTC+7";

const TIME_OPTS: Intl.DateTimeFormatOptions = {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
};

const DATE_TIME_OPTS: Intl.DateTimeFormatOptions = {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
};

const EVENT_OPTS: Intl.DateTimeFormatOptions = {
  weekday: "short",
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
};

const SHORT_OPTS: Intl.DateTimeFormatOptions = {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
};

export type DualZoneDateTimeParts = {
  sharedDate: string | null;
  utc7Date: string;
  utc7Time: string;
  utcDate: string;
  utcTime: string;
};

/** Extract separate YYYY-MM-DD date and HH:mm (or HH:mm:ss) time parts */
export function formatFullDateTimeParts(
  input: Date | string | number | null | undefined,
  opts?: { timeZone?: string; withSeconds?: boolean },
): DateTimeParts | null {
  return formatDateTimeParts(input, { ...opts, timeZone: opts?.timeZone ?? TZ_UTC7 });
}

export function formatFullDateTime(
  input: Date | string | number | null | undefined,
  opts?: { timeZone?: string; withSeconds?: boolean; fallback?: string },
): string {
  const fallback = opts?.fallback ?? "—";
  const parts = formatFullDateTimeParts(input, opts);
  return parts ? `${parts.date} ${parts.time}` : fallback;
}

/** Separated 24-hour date and time: "YYYY-MM-DD HH:mm" */
export function formatDateTimeSeparated(
  input: Date | string | number | null | undefined,
  opts?: { timeZone?: string; withSeconds?: boolean; separator?: string; fallback?: string },
): string {
  const fallback = opts?.fallback ?? "—";
  const separator = opts?.separator ?? " ";
  const parts = formatFullDateTimeParts(input, opts);
  return parts ? `${parts.date}${separator}${parts.time}` : fallback;
}

/** Compact date-time range merging shared dates/times: "YYYY-MM-DD HH:mm - HH:mm" */
export function formatDateTimeRange(
  start: Date | string | number | null | undefined,
  end: Date | string | number | null | undefined,
  opts?: { timeZone?: string; withSeconds?: boolean; suffix?: string; fallback?: string },
): string {
  const fallback = opts?.fallback ?? "—";
  const tail = opts?.suffix ? ` ${opts.suffix}` : "";
  const s = formatFullDateTimeParts(start, opts);
  const e = formatFullDateTimeParts(end, opts);
  if (s && e) {
    if (s.date === e.date && s.time === e.time) {
      return `${s.date} ${s.time}${tail}`;
    }
    if (s.date === e.date) {
      return `${s.date} ${s.time} - ${e.time}${tail}`;
    }
    return `${s.date} ${s.time} - ${e.date} ${e.time}${tail}`;
  }
  const single = s ?? e;
  return single ? `${single.date} ${single.time}${tail}` : fallback;
}

/** Dual-zone parts with sharedDate when UTC and UTC+7 fall on the same calendar day */
export function formatDualZoneDateTime(
  input: Date | string | number | null | undefined,
  opts?: { withSeconds?: boolean },
): DualZoneDateTimeParts | null {
  const utc7 = formatFullDateTimeParts(input, { ...opts, timeZone: TZ_UTC7 });
  const utc = formatFullDateTimeParts(input, { ...opts, timeZone: TZ_UTC });
  if (!utc7 || !utc) return null;
  return {
    sharedDate: utc7.date === utc.date ? utc7.date : null,
    utc7Date: utc7.date,
    utc7Time: utc7.time,
    utcDate: utc.date,
    utcTime: utc.time,
  };
}

/** Group items sequentially by YYYY-MM-DD date, and within each date by HH:mm time slot */
export function groupByDateAndTime<T>(
  items: readonly T[],
  getAt: (item: T) => Date | string | number | null | undefined,
  opts?: { timeZone?: string; withSeconds?: boolean },
): DateGroup<T>[] {
  return groupItemsByDateAndTime(items, getAt, { ...opts, timeZone: opts?.timeZone ?? TZ_UTC7 });
}

/** Dual-zone full 24-hour date-time pair: YYYY-MM-DD HH:mm */
export function formatFullDateTimePair(
  input: Date | string | number | null | undefined,
  opts?: { withSeconds?: boolean; fallback?: string },
): { utc: string; utc7: string } {
  return {
    utc: formatFullDateTime(input, { ...opts, timeZone: TZ_UTC }),
    utc7: formatFullDateTime(input, { ...opts, timeZone: TZ_UTC7 }),
  };
}

export function formatInZone(
  input: Date | string | number,
  timeZone: string,
  opts: Intl.DateTimeFormatOptions,
  locale = "en-GB",
): string {
  try {
    return toChartDate(input).toLocaleString(locale, { ...opts, timeZone });
  } catch {
    return "—";
  }
}

/** Clock pair: HH:MM:SS */
export function formatTimePair(input: Date | string | number = Date.now()): {
  utc: string;
  utc7: string;
} {
  return {
    utc: formatInZone(input, TZ_UTC, TIME_OPTS),
    utc7: formatInZone(input, TZ_UTC7, TIME_OPTS),
  };
}

/** Topbar: day + time */
export function formatDateTimePair(input: Date | string | number = Date.now()): {
  utc: string;
  utc7: string;
} {
  return {
    utc: formatInZone(input, TZ_UTC, DATE_TIME_OPTS),
    utc7: formatInZone(input, TZ_UTC7, DATE_TIME_OPTS),
  };
}

/** Calendar event rows */
export function formatEventTimePair(input: Date | string | number): {
  utc: string;
  utc7: string;
} {
  return {
    utc: formatInZone(input, TZ_UTC, EVENT_OPTS),
    utc7: formatInZone(input, TZ_UTC7, EVENT_OPTS),
  };
}

export function formatEventTimeShortPair(input: Date | string | number): {
  utc: string;
  utc7: string;
} {
  return {
    utc: formatInZone(input, TZ_UTC, SHORT_OPTS),
    utc7: formatInZone(input, TZ_UTC7, SHORT_OPTS),
  };
}

/** Single line: "18:36:15 UTC, 01:36:15 UTC+7" */
export function formatTimePairLine(
  input: Date | string | number = Date.now(),
  opts?: { withSeconds?: boolean },
): string {
  const withSeconds = opts?.withSeconds !== false;
  const base: Intl.DateTimeFormatOptions = {
    hour: "2-digit",
    minute: "2-digit",
    ...(withSeconds ? { second: "2-digit" as const } : {}),
    hour12: false,
  };
  const utc = formatInZone(input, TZ_UTC, base);
  const utc7 = formatInZone(input, TZ_UTC7, base);
  return `${utc} ${LABEL_UTC}, ${utc7} ${LABEL_UTC7}`;
}

/** Canonical ISO date (YYYY-MM-DD), defaulting to UTC+7. */
export function formatUiDate(
  input: Date | string | number | null | undefined,
  opts?: { timeZone?: string },
): string {
  const parts = formatFullDateTimeParts(input, { timeZone: opts?.timeZone ?? TZ_UTC7 });
  return parts ? parts.date : "—";
}

/** Canonical ISO date+time (YYYY-MM-DD HH:mm[:ss]), defaulting to UTC+7. */
export function formatUiDateTime(
  input: Date | string | number | null | undefined,
  opts?: { timeZone?: string; withSeconds?: boolean },
): string {
  const parts = formatFullDateTimeParts(input, {
    timeZone: opts?.timeZone ?? TZ_UTC7,
    withSeconds: opts?.withSeconds,
  });
  return parts ? `${parts.date} ${parts.time}` : "—";
}
