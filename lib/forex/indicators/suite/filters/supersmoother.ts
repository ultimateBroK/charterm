import type { SuiteBar } from "../types";

/**
 * John Ehlers 2-Pole SuperSmoother Filter (indicator.pine lines 212-226)
 */
export function f_supersmoother(src: number[], length: number): number[] {
  const len = Math.max(length, 1);
  const a1 = Math.exp((-Math.SQRT2 * Math.PI) / len);
  const b1 = 2.0 * a1 * Math.cos((Math.SQRT2 * Math.PI) / len);
  const c2 = b1;
  const c3 = -a1 * a1;
  const c1 = 1.0 - c2 - c3;

  const n = src.length;
  const res = new Array<number>(n);
  let filt1 = 0;
  let filt2 = 0;

  for (let i = 0; i < n; i++) {
    const s = src[i] ?? 0;
    const s1 = i > 0 ? (src[i - 1] ?? s) : s;
    const f1 = i > 0 ? filt1 : s;
    const f2 = i > 1 ? filt2 : f1;
    const filt = c1 * (s + s1) * 0.5 + c2 * f1 + c3 * f2;
    filt2 = filt1;
    filt1 = filt;
    res[i] = Number.isFinite(filt) ? filt : s;
  }
  return res;
}

/**
 * Wilder's RMA-based Average True Range (matches Pine ta.atr)
 */
export function computeAtr(candles: SuiteBar[], length: number): number[] {
  const n = candles.length;
  if (n === 0) return [];
  const len = Math.max(1, length);

  const tr = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    const c = candles[i]!;
    if (i === 0) {
      tr[i] = c.high - c.low;
    } else {
      const prevC = candles[i - 1]!.close;
      tr[i] = Math.max(
        c.high - c.low,
        Math.abs(c.high - prevC),
        Math.abs(c.low - prevC),
      );
    }
  }

  const atr = new Array<number>(n);
  let prevAtr = tr[0]!;
  atr[0] = prevAtr;
  for (let i = 1; i < n; i++) {
    const curAtr = (tr[i]! + (len - 1) * prevAtr) / len;
    atr[i] = curAtr;
    prevAtr = curAtr;
  }
  return atr;
}

export function computeHighest(values: number[], len: number): number[] {
  const n = values.length;
  const res = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    let maxV = values[i]!;
    const start = Math.max(0, i - len + 1);
    for (let j = start; j <= i; j++) {
      if (values[j]! > maxV) maxV = values[j]!;
    }
    res[i] = maxV;
  }
  return res;
}

export function computeLowest(values: number[], len: number): number[] {
  const n = values.length;
  const res = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    let minV = values[i]!;
    const start = Math.max(0, i - len + 1);
    for (let j = start; j <= i; j++) {
      if (values[j]! < minV) minV = values[j]!;
    }
    res[i] = minV;
  }
  return res;
}
