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

function toDate(input: Date | string | number): Date {
  if (input instanceof Date) return input;
  if (typeof input === "number") {
    const ms = Math.abs(input) < 1e11 ? input * 1000 : input;
    return new Date(ms);
  }
  return new Date(input);
}

const fullDateTimeFormatterCache = new Map<string, Intl.DateTimeFormat>();

function getFullDateTimeFormatter(timeZone: string, withSeconds: boolean): Intl.DateTimeFormat {
  const key = `${timeZone}|${withSeconds ? 1 : 0}`;
  let fmt = fullDateTimeFormatterCache.get(key);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      ...(withSeconds ? { second: "2-digit" as const } : {}),
      hourCycle: "h23",
    });
    fullDateTimeFormatterCache.set(key, fmt);
  }
  return fmt;
}

export type DateTimeParts = {
  date: string;
  time: string;
};

export type DualZoneDateTimeParts = {
  sharedDate: string | null;
  utc7Date: string;
  utc7Time: string;
  utcDate: string;
  utcTime: string;
};

export type DateTimeSlotGroup<T> = {
  time: string;
  items: T[];
};

export type DateGroup<T> = {
  date: string;
  slots: DateTimeSlotGroup<T>[];
  totalCount: number;
};

/** Extract separate YYYY-MM-DD date and HH:mm (or HH:mm:ss) time parts */
export function formatFullDateTimeParts(
  input: Date | string | number | null | undefined,
  opts?: { timeZone?: string; withSeconds?: boolean },
): DateTimeParts | null {
  if (input == null || input === "") return null;
  if (typeof input === "number" && (!Number.isFinite(input) || input <= 0)) {
    return null;
  }

  const d = toDate(input);
  if (Number.isNaN(d.getTime())) return null;

  const timeZone = opts?.timeZone ?? TZ_UTC7;
  const withSeconds = opts?.withSeconds === true;

  try {
    const parts = getFullDateTimeFormatter(timeZone, withSeconds).formatToParts(d);
    let year = "";
    let month = "";
    let day = "";
    let hour = "";
    let minute = "";
    let second = "";
    for (const part of parts) {
      if (part.type === "year") year = part.value;
      else if (part.type === "month") month = part.value;
      else if (part.type === "day") day = part.value;
      else if (part.type === "hour") hour = part.value;
      else if (part.type === "minute") minute = part.value;
      else if (part.type === "second") second = part.value;
    }
    if (!year || !month || !day || !hour || !minute) return null;
    return {
      date: `${year}-${month}-${day}`,
      time: withSeconds && second ? `${hour}:${minute}:${second}` : `${hour}:${minute}`,
    };
  } catch {
    return null;
  }
}

/** Canonical full 24-hour date-time: YYYY-MM-DD HH:mm (or YYYY-MM-DD HH:mm:ss) */
export function formatFullDateTime(
  input: Date | string | number | null | undefined,
  opts?: { timeZone?: string; withSeconds?: boolean; fallback?: string },
): string {
  const fallback = opts?.fallback ?? "—";
  const parts = formatFullDateTimeParts(input, opts);
  return parts ? `${parts.date} ${parts.time}` : fallback;
}

/** Separated 24-hour date & time: "YYYY-MM-DD · HH:mm" */
export function formatDateTimeSeparated(
  input: Date | string | number | null | undefined,
  opts?: { timeZone?: string; withSeconds?: boolean; separator?: string; fallback?: string },
): string {
  const fallback = opts?.fallback ?? "—";
  const separator = opts?.separator ?? " · ";
  const parts = formatFullDateTimeParts(input, opts);
  return parts ? `${parts.date}${separator}${parts.time}` : fallback;
}

/** Compact date-time range merging shared dates/times: "YYYY-MM-DD · HH:mm → HH:mm" */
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
      return `${s.date} · ${s.time}${tail}`;
    }
    if (s.date === e.date) {
      return `${s.date} · ${s.time} → ${e.time}${tail}`;
    }
    return `${s.date} · ${s.time} → ${e.date} · ${e.time}${tail}`;
  }
  const single = s ?? e;
  return single ? `${single.date} · ${single.time}${tail}` : fallback;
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
  const dateOrder: string[] = [];
  const dateBuckets = new Map<string, { slotOrder: string[]; slots: Map<string, T[]>; totalCount: number }>();

  for (const item of items) {
    const parts = formatFullDateTimeParts(getAt(item), opts);
    const dateKey = parts?.date ?? "—";
    const timeKey = parts?.time ?? "—";

    let bucket = dateBuckets.get(dateKey);
    if (!bucket) {
      bucket = { slotOrder: [], slots: new Map<string, T[]>(), totalCount: 0 };
      dateBuckets.set(dateKey, bucket);
      dateOrder.push(dateKey);
    }

    let slotItems = bucket.slots.get(timeKey);
    if (!slotItems) {
      slotItems = [];
      bucket.slots.set(timeKey, slotItems);
      bucket.slotOrder.push(timeKey);
    }

    slotItems.push(item);
    bucket.totalCount += 1;
  }

  return dateOrder.map((date) => {
    const bucket = dateBuckets.get(date)!;
    return {
      date,
      totalCount: bucket.totalCount,
      slots: bucket.slotOrder.map((time) => ({
        time,
        items: bucket.slots.get(time)!,
      })),
    };
  });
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
    return toDate(input).toLocaleString(locale, { ...opts, timeZone });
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

/** Single line: "18:36:15 UTC · 01:36:15 UTC+7" */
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
  return `${utc} ${LABEL_UTC} · ${utc7} ${LABEL_UTC7}`;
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
