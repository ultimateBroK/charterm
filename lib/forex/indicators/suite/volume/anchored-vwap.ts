import type { SuiteBar } from "../types";
import { getBarTime } from "../types";

export type VwapResult = {
  vwap: Array<{ time: number; value: number }>;
  upperBand: Array<{ time: number; value: number }>;
  lowerBand: Array<{ time: number; value: number }>;
};

/**
 * Pure integer anchor bucket aligned to 05:00 AM Vietnam time (UTC+7 = 22:00 UTC prev day).
 * 1970-01-01 was a Thursday, so (+ 3) shifts Monday 05:00 VN cleanly to week boundaries.
 */
function getVnAnchorBucket(tSec: number, anchor: "Daily" | "Weekly" | "Session"): number {
  const vnDay = Math.floor((tSec + 7200) / 86400);
  return anchor === "Weekly" ? Math.floor((vnDay + 3) / 7) : vnDay;
}

/**
 * Port of Anchored VWAP & StdDev Bands (indicator.pine lines 420-450)
 */
export function computeAnchoredVwap(
  candles: SuiteBar[],
  options?: { anchor?: "Daily" | "Weekly" | "Session"; stdevMult?: number },
): VwapResult {
  const n = candles.length;
  if (n === 0) {
    return { vwap: [], upperBand: [], lowerBand: [] };
  }

  const anchor = options?.anchor ?? "Daily";
  const stdevMult = options?.stdevMult ?? 1.5;

  const vwapOut = new Array<{ time: number; value: number }>(n);
  const upperOut = new Array<{ time: number; value: number }>(n);
  const lowerOut = new Array<{ time: number; value: number }>(n);

  let cumVp = 0;
  let cumV = 0;
  let cumSq = 0;
  let prevKey = 0;

  for (let i = 0; i < n; i++) {
    const c = candles[i]!;
    const t = getBarTime(c);
    const curKey = getVnAnchorBucket(t, anchor);
    const isReset = i === 0 || curKey !== prevKey;
    prevKey = curKey;

    const price = (c.high + c.low + c.close) / 3;
    const vol = c.volume && Number.isFinite(c.volume) && c.volume > 0 ? c.volume : 1.0;

    if (isReset) {
      cumVp = price * vol;
      cumV = vol;
      cumSq = price * price * vol;
    } else {
      cumVp += price * vol;
      cumV += vol;
      cumSq += price * price * vol;
    }

    const vwapVal = cumV > 0 ? cumVp / cumV : price;
    const variance = cumV > 0 ? Math.max(cumSq / cumV - vwapVal * vwapVal, 0) : 0;
    const sd = Math.sqrt(variance);
    const upperVal = vwapVal + stdevMult * sd;
    const lowerVal = vwapVal - stdevMult * sd;

    vwapOut[i] = { time: t, value: Math.round(vwapVal * 1e5) / 1e5 };
    upperOut[i] = { time: t, value: Math.round(upperVal * 1e5) / 1e5 };
    lowerOut[i] = { time: t, value: Math.round(lowerVal * 1e5) / 1e5 };
  }

  return { vwap: vwapOut, upperBand: upperOut, lowerBand: lowerOut };
}

export type EmaPackResult = {
  ema89: Array<{ time: number; value: number }>;
};

export type EmaPriceSource = "close" | "hl2" | "hlc3" | "ohlc4";

function getSourcePrice(c: SuiteBar, source: EmaPriceSource): number {
  switch (source) {
    case "hl2":
      return (c.high + c.low) / 2;
    case "hlc3":
      return (c.high + c.low + c.close) / 3;
    case "ohlc4":
      return (c.open + c.high + c.low + c.close) / 4;
    case "close":
    default:
      return c.close;
  }
}

/**
 * Port of EMA 89 Engine (indicator.pine lines 452-462) with configurable period and price source
 */
export function computeEmaPack(
  candles: SuiteBar[],
  options?: { period?: number; source?: EmaPriceSource },
): EmaPackResult {
  const n = candles.length;
  if (n === 0) {
    return { ema89: [] };
  }

  const period =
    typeof options?.period === "number" && Number.isFinite(options.period)
      ? Math.max(2, Math.min(500, Math.round(options.period)))
      : 89;
  const source = options?.source ?? "close";

  const ema89 = new Array<{ time: number; value: number }>(n);
  const k = 2 / (period + 1);
  const oneMinusK = 1 - k;
  let prevEma = getSourcePrice(candles[0]!, source);
  ema89[0] = { time: getBarTime(candles[0]!), value: Math.round(prevEma * 1e5) / 1e5 };

  for (let i = 1; i < n; i++) {
    const c = candles[i]!;
    const curEma = getSourcePrice(c, source) * k + prevEma * oneMinusK;
    prevEma = curEma;
    ema89[i] = { time: getBarTime(c), value: Math.round(curEma * 1e5) / 1e5 };
  }

  return { ema89 };
}
