/**
 * Server-safe candle helpers (no "use client").
 * Must stay free of React client boundaries so tool execute can call these.
 */

import { sanitizeOhlcValues, toUnixSeconds } from "@auroragl/core/utils/time-ohlc";
export { isValidOhlc, sanitizeOhlcValues, toUnixSeconds } from "@auroragl/core/utils/time-ohlc";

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
