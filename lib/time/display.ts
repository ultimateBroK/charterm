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
  return input instanceof Date ? input : new Date(input);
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
