import type { SuiteBar } from "../types";
import { getBarTime, getVnDayKey, getVnWeekKey } from "../types";

export type VwapResult = {
  vwap: Array<{ time: number; value: number }>;
  upperBand: Array<{ time: number; value: number }>;
  lowerBand: Array<{ time: number; value: number }>;
};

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

  const vwapOut: Array<{ time: number; value: number }> = [];
  const upperOut: Array<{ time: number; value: number }> = [];
  const lowerOut: Array<{ time: number; value: number }> = [];

  let cumVp = 0;
  let cumV = 0;
  let cumSq = 0;

  for (let i = 0; i < n; i++) {
    const c = candles[i]!;
    const t = getBarTime(c);
    const prevT = i > 0 ? getBarTime(candles[i - 1]!) : t;

    const curKey = anchor === "Weekly" ? getVnWeekKey(t) : getVnDayKey(t);
    const prevKey = anchor === "Weekly" ? getVnWeekKey(prevT) : getVnDayKey(prevT);
    const isReset = i === 0 || curKey !== prevKey;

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

    vwapOut.push({ time: t, value: Number(vwapVal.toFixed(5)) });
    upperOut.push({ time: t, value: Number((vwapVal + stdevMult * sd).toFixed(5)) });
    lowerOut.push({ time: t, value: Number((vwapVal - stdevMult * sd).toFixed(5)) });
  }

  return { vwap: vwapOut, upperBand: upperOut, lowerBand: lowerOut };
}

export type EmaPackResult = {
  ema89: Array<{ time: number; value: number }>;
};

function computeEmaSeries(
  values: number[],
  times: number[],
  period: number,
): Array<{ time: number; value: number }> {
  const n = values.length;
  if (n === 0) return [];
  const res: Array<{ time: number; value: number }> = [];
  const k = 2 / (period + 1);
  let prevEma = values[0]!;
  res.push({ time: times[0]!, value: Number(prevEma.toFixed(5)) });

  for (let i = 1; i < n; i++) {
    const curVal = values[i]!;
    const curEma = curVal * k + prevEma * (1 - k);
    prevEma = curEma;
    res.push({ time: times[i]!, value: Number(curEma.toFixed(5)) });
  }
  return res;
}

/**
 * Port of EMA 21 / 34 / 89 Engine (indicator.pine lines 452-462)
 */
export function computeEmaPack(candles: SuiteBar[]): EmaPackResult {
  const n = candles.length;
  if (n === 0) {
    return { ema89: [] };
  }
  const closes = new Array<number>(n);
  const times = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    closes[i] = candles[i]!.close;
    times[i] = getBarTime(candles[i]!);
  }

  return {
    ema89: computeEmaSeries(closes, times, 89),
  };
}
