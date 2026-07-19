import { EMA } from "trading-signals";

import type { OhlcBar } from "../analyze";

export type EmaPack = {
  ema21: number | null;
  ema34: number | null;
  ema89: number | null;
  alignment: "bullish_stack" | "bearish_stack" | "mixed" | "insufficient";
  priceVsEma: {
    above21: boolean | null;
    above34: boolean | null;
    above89: boolean | null;
  };
  /** Subsampled series for chart overlay (aligned to bar indices) */
  series: Array<{
    index: number;
    ema21?: number;
    ema34?: number;
    ema89?: number;
  }>;
  bars: number;
  warnings: string[];
};

function computeEmaSeries(closes: number[], period: number): Array<number | null> {
  const ema = new EMA(period);
  const out: Array<number | null> = [];
  for (const c of closes) {
    ema.add(c);
    if (ema.isStable) {
      try {
        out.push(Number(ema.getResult()));
      } catch {
        out.push(null);
      }
    } else {
      out.push(null);
    }
  }
  return out;
}

function lastFinite(values: Array<number | null>): number | null {
  for (let i = values.length - 1; i >= 0; i--) {
    const v = values[i];
    if (typeof v === "number" && Number.isFinite(v)) return v;
  }
  return null;
}

/**
 * EMA 21 / 34 / 89 on closes + stack alignment vs last price.
 */
export function computeEmaPack(
  bars: OhlcBar[],
  options?: { decimals?: number; seriesStep?: number },
): EmaPack {
  const decimals = options?.decimals ?? 5;
  const seriesStep = options?.seriesStep ?? 1;
  const warnings: string[] = [];
  const closes = bars.map((b) => b.close);

  if (closes.length < 21) {
    warnings.push(`Cần ≥21 nến cho EMA21 (có ${closes.length}).`);
  }
  if (closes.length < 34) {
    warnings.push(`Cần ≥34 nến cho EMA34 (có ${closes.length}).`);
  }
  if (closes.length < 89) {
    warnings.push(`Cần ≥89 nến cho EMA89 (có ${closes.length}).`);
  }

  const s21 = computeEmaSeries(closes, 21);
  const s34 = computeEmaSeries(closes, 34);
  const s89 = computeEmaSeries(closes, 89);

  const round = (n: number | null) =>
    n == null ? null : Number(n.toFixed(decimals));

  const ema21 = round(lastFinite(s21));
  const ema34 = round(lastFinite(s34));
  const ema89 = round(lastFinite(s89));
  const last = closes.length ? closes[closes.length - 1]! : null;

  let alignment: EmaPack["alignment"] = "insufficient";
  if (ema21 != null && ema34 != null && ema89 != null) {
    if (ema21 > ema34 && ema34 > ema89) alignment = "bullish_stack";
    else if (ema21 < ema34 && ema34 < ema89) alignment = "bearish_stack";
    else alignment = "mixed";
  }

  const series: EmaPack["series"] = [];
  for (let i = 0; i < bars.length; i++) {
    if (i % seriesStep !== 0 && i !== bars.length - 1) continue;
    const row: EmaPack["series"][number] = { index: i };
    if (s21[i] != null) row.ema21 = round(s21[i]) ?? undefined;
    if (s34[i] != null) row.ema34 = round(s34[i]) ?? undefined;
    if (s89[i] != null) row.ema89 = round(s89[i]) ?? undefined;
    if (row.ema21 != null || row.ema34 != null || row.ema89 != null) {
      series.push(row);
    }
  }

  return {
    ema21,
    ema34,
    ema89,
    alignment,
    priceVsEma: {
      above21: last != null && ema21 != null ? last > ema21 : null,
      above34: last != null && ema34 != null ? last > ema34 : null,
      above89: last != null && ema89 != null ? last > ema89 : null,
    },
    series,
    bars: closes.length,
    warnings,
  };
}
