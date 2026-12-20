/**
 * Server-safe candle helpers (no "use client").
 * Must stay free of React client boundaries so tool execute can call these.
 */

export type CandleDatum = {
  t: string;
  /** Unix time in seconds (for interactive chart engine) */
  time?: number;
  /** Raw timestamp in ms */
  timestamp?: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
  isUp: boolean;
};

/** Normalize timestamps (microseconds, milliseconds, or seconds) → unix seconds */
export function toUnixSeconds(timestamp: number): number {
  if (timestamp > 1e14) {
    return Math.floor(timestamp / 1_000_000);
  }
  if (timestamp > 1e11) {
    return Math.floor(timestamp / 1000);
  }
  return Math.floor(timestamp);
}

/** Normalize timestamps (seconds, microseconds, or milliseconds) → unix milliseconds */
export function toUnixMillis(timestamp: number): number {
  if (timestamp > 1e14) {
    return Math.floor(timestamp / 1_000);
  }
  if (timestamp > 1e11) {
    return Math.floor(timestamp);
  }
  return Math.floor(timestamp * 1000);
}

/**
 * Validates that OHLC values are finite and positive (`low` allows 0 for synthetic fixtures).
 */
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

export function barsToCandleData(
  bars: Array<{
    timestamp: number;
    open: number;
    high: number;
    low: number;
    close: number;
    volume?: number;
  }>,
  labelFn: (ts: number) => string,
): CandleDatum[] {
  if (!Array.isArray(bars)) return [];
  const out: CandleDatum[] = [];
  for (const b of bars) {
    if (!b || typeof b.timestamp !== "number" || !Number.isFinite(b.timestamp) || b.timestamp < 0) {
      continue;
    }
    const clean = sanitizeOhlcValues(b.open, b.high, b.low, b.close);
    if (!clean) continue;
    out.push({
      t: labelFn(b.timestamp),
      time: toUnixSeconds(b.timestamp),
      open: clean.open,
      high: clean.high,
      low: clean.low,
      close: clean.close,
      ...(b.volume != null && Number.isFinite(b.volume) && b.volume >= 0 ? { volume: b.volume } : {}),
      isUp: clean.close >= clean.open,
    });
  }
  return out;
}

export function candleYDomain(
  data: CandleDatum[],
  paddingRatio = 0.1,
): [number, number] {
  if (data.length === 0) return [0, 1];
  let min = Infinity;
  let max = -Infinity;
  for (const d of data) {
    min = Math.min(min, d.low);
    max = Math.max(max, d.high);
  }
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0, 1];
  if (min === max) {
    const pad = Math.abs(min) * 0.01 || 1;
    return [min - pad, max + pad];
  }
  const pad = (max - min) * paddingRatio;
  return [min - pad, max + pad];
}
