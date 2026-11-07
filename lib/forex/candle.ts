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

export function barsToCandleData(
  bars: Array<{
    timestamp: number;
    open: number;
    high: number;
    low: number;
    close: number;
  }>,
  labelFn: (ts: number) => string,
): CandleDatum[] {
  if (!Array.isArray(bars)) return [];
  return bars
    .filter(
      (b) =>
        b != null &&
        typeof b.timestamp === "number" &&
        Number.isFinite(b.timestamp) &&
        typeof b.open === "number" &&
        Number.isFinite(b.open) &&
        typeof b.high === "number" &&
        Number.isFinite(b.high) &&
        typeof b.low === "number" &&
        Number.isFinite(b.low) &&
        typeof b.close === "number" &&
        Number.isFinite(b.close),
    )
    .map((b) => ({
      t: labelFn(b.timestamp),
      time: toUnixSeconds(b.timestamp),
      open: b.open,
      high: b.high,
      low: b.low,
      close: b.close,
      isUp: b.close >= b.open,
    }));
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
