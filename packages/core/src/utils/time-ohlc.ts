/**
 * Pure time & OHLC normalization helpers internal to Aurora engine.
 * Zero external or host dependencies.
 */

/** Normalize timestamps (microseconds, milliseconds, or seconds) -> unix seconds */
export function toUnixSeconds(timestamp: number): number {
  if (timestamp > 1e14) {
    return Math.floor(timestamp / 1_000_000);
  }
  if (timestamp > 1e11) {
    return Math.floor(timestamp / 1000);
  }
  return Math.floor(timestamp);
}

/** Validates that OHLC values are finite and positive (`low` allows 0 for synthetic fixtures). */
export function isValidOhlc(
  open: number,
  high: number,
  low: number,
  close: number,
): boolean {
  return (
    Number.isFinite(open) &&
    Number.isFinite(high) &&
    Number.isFinite(low) &&
    Number.isFinite(close) &&
    open > 0 &&
    high > 0 &&
    low >= 0 &&
    close > 0
  );
}

/**
 * Normalizes OHLC bounds so high >= max(open, close) and low <= min(open, close),
 * returning null if any required field is non-finite or non-positive.
 */
export function sanitizeOhlcValues(
  open: number,
  high: number,
  low: number,
  close: number,
): { open: number; high: number; low: number; close: number } | null {
  if (!isValidOhlc(open, high, low, close)) return null;
  const maxBody = open > close ? open : close;
  const minBody = open < close ? open : close;
  return {
    open,
    high: high >= maxBody ? high : maxBody,
    low: low <= minBody ? low : minBody,
    close,
  };
}

export type DateTimeParts = {
  date: string;
  time: string;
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

const dateTimeFormatterCache = new Map<string, Intl.DateTimeFormat>();

function getDateTimeFormatter(timeZone: string | undefined, withSeconds: boolean): Intl.DateTimeFormat {
  const key = `${timeZone ?? "local"}|${withSeconds ? 1 : 0}`;
  let fmt = dateTimeFormatterCache.get(key);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat("en-CA", {
      ...(timeZone ? { timeZone } : {}),
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      ...(withSeconds ? { second: "2-digit" as const } : {}),
      hourCycle: "h23",
    });
    dateTimeFormatterCache.set(key, fmt);
  }
  return fmt;
}

export function toChartDate(input: Date | string | number): Date {
  if (input instanceof Date) return input;
  if (typeof input === "number") {
    const ms = Math.abs(input) < 1e11 ? input * 1000 : input;
    return new Date(ms);
  }
  return new Date(input);
}

/** Extract separate YYYY-MM-DD date and HH:mm (or HH:mm:ss) time parts. */
export function formatDateTimeParts(
  input: Date | string | number | null | undefined,
  opts?: { timeZone?: string; withSeconds?: boolean },
): DateTimeParts | null {
  if (input == null || input === "") return null;
  if (typeof input === "number" && (!Number.isFinite(input) || input <= 0)) {
    return null;
  }
  const d = toChartDate(input);
  if (Number.isNaN(d.getTime())) return null;

  try {
    const parts = getDateTimeFormatter(opts?.timeZone, opts?.withSeconds === true).formatToParts(d);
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
      time: opts?.withSeconds === true && second ? `${hour}:${minute}:${second}` : `${hour}:${minute}`,
    };
  } catch {
    return null;
  }
}

/** Group items sequentially by YYYY-MM-DD date, and within each date by HH:mm time slot. */
export function groupItemsByDateAndTime<T>(
  items: readonly T[],
  getAt: (item: T) => Date | string | number | null | undefined,
  opts?: { timeZone?: string; withSeconds?: boolean },
): DateGroup<T>[] {
  const dateOrder: string[] = [];
  const dateBuckets = new Map<string, { slotOrder: string[]; slots: Map<string, T[]>; totalCount: number }>();

  for (const item of items) {
    const parts = formatDateTimeParts(getAt(item), opts);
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

export function normalizeTimeframe(tf: string): string {
  const clean = tf.trim().toLowerCase();
  // Handle inverted formats: 1m -> m1, 5m -> m5, 1h -> h1, 1d -> d1, 1w -> w1
  const invertedMatch = clean.match(/^(\d+)([mhdw])$/);
  if (invertedMatch) {
    const [, num, unit] = invertedMatch;
    return `${unit}${num}`;
  }
  return clean;
}

/** Fixed chart intervals. Monthly bars use the existing 30-day approximation. */
export function intervalSeconds(timeframe: string): number | undefined {
  const tf = normalizeTimeframe(timeframe);
  if (tf === "mn") return 30 * 86400;
  const unit = { m: 60, h: 3600, d: 86400, w: 604800 }[tf.charAt(0)];
  const count = Number(tf.slice(1));
  return unit && Number.isSafeInteger(count) && count > 0 ? unit * count : undefined;
}
