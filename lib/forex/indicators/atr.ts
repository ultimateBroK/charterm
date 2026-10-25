/**
 * ATR(14) — the only volatility measure Pure Price Action keeps. It classifies
 * compression (<0.5) vs displacement (>1.2) and sizes the stop-loss buffer;
 * it is never a direction signal.
 */
class WilderAtrCalculator {
  private readonly period: number;
  private prevClose: number | null = null;
  private prevAtr: number | null = null;
  private count = 0;
  private initialTrSum = 0;

  constructor(period: number) {
    this.period = period;
  }

  add(bar: { high: number; low: number; close: number }): number | null {
    let tr: number;
    if (this.prevClose == null) {
      tr = bar.high - bar.low;
    } else {
      tr = Math.max(
        bar.high - bar.low,
        Math.abs(bar.high - this.prevClose),
        Math.abs(bar.low - this.prevClose),
      );
    }
    this.prevClose = bar.close;
    this.count++;

    if (this.count < this.period) {
      this.initialTrSum += tr;
      return null;
    }

    if (this.count === this.period) {
      this.initialTrSum += tr;
      this.prevAtr = this.initialTrSum / this.period;
      return this.prevAtr;
    }

    this.prevAtr = (this.prevAtr! * (this.period - 1) + tr) / this.period;
    return this.prevAtr;
  }
}

import type { OhlcBar } from "../analyze";

export type AtrPoint = {
  index: number;
  value: number;
};

export type AtrPack = {
  period: number;
  value: number | null;
  pct: number | null;
  /** Aligned to analysis-bar indices, thinned by `seriesStep`. */
  series: AtrPoint[];
};

function round(n: number | null | undefined, decimals: number): number | null {
  if (n == null || !Number.isFinite(n)) return null;
  return Number(n.toFixed(decimals));
}

export function computeAtrPack(
  bars: OhlcBar[],
  options?: { period?: number; decimals?: number; seriesStep?: number },
): AtrPack {
  const period = options?.period ?? 14;
  const decimals = options?.decimals ?? 5;
  const seriesStep = options?.seriesStep ?? 1;

  const n = bars.length;
  const ind = new WilderAtrCalculator(period);
  const raw: Array<number | null> = [];
  for (const b of bars) {
    const r = ind.add({ high: b.high, low: b.low, close: b.close });
    raw.push(r != null && Number.isFinite(r) ? r : null);
  }

  const value = round(
    [...raw].reverse().find((v) => v != null) ?? null,
    decimals,
  );
  const lastClose = n ? bars[n - 1]!.close : null;
  const pct =
    value != null && lastClose != null && lastClose !== 0
      ? Number(((value / lastClose) * 100).toFixed(3))
      : null;

  const series: AtrPoint[] = [];
  for (let i = 0; i < n; i++) {
    if (i % seriesStep !== 0 && i !== n - 1) continue;
    const v = raw[i];
    if (v != null && Number.isFinite(v)) {
      series.push({ index: i, value: Number(v.toFixed(decimals)) });
    }
  }

  return { period, value, pct, series };
}
