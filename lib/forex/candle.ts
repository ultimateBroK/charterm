/**
 * Server-safe candle helpers (no "use client").
 * Must stay free of React client boundaries so tool execute can call these.
 */

export type CandleDatum = {
  t: string;
  /** Unix time in seconds (for interactive charts / lightweight-charts) */
  time?: number;
  open: number;
  high: number;
  low: number;
  close: number;
  isUp: boolean;
};

/** Normalize dukascopy / ms timestamps → unix seconds */
export function toUnixSeconds(timestamp: number): number {
  return timestamp > 1e12 ? Math.floor(timestamp / 1000) : Math.floor(timestamp);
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
  return bars.map((b) => ({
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
