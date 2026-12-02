import type { OhlcBar } from "../analyze";
import type { FvgZone } from "./types";

function computeCausalAtrSeries(bars: OhlcBar[], period = 14): number[] {
  const n = bars.length;
  const out = new Array<number>(n).fill(0);
  if (n === 0) return out;
  let rolling = Math.max(0, bars[0]!.high - bars[0]!.low);
  out[0] = rolling;
  for (let i = 1; i < n; i++) {
    const c = bars[i]!;
    const prevClose = bars[i - 1]!.close;
    const tr = Math.max(
      c.high - c.low,
      Math.abs(c.high - prevClose),
      Math.abs(c.low - prevClose),
    );
    rolling = i < period ? (rolling * i + tr) / (i + 1) : (rolling * (period - 1) + tr) / period;
    out[i] = rolling;
  }
  return out;
}

/**
 * Fair Value Gap (FVG) detection (3-candle imbalance).
 * - Bullish (BISI): middle candle bullish displacement AND high[i-1] < low[i+1]. Unworked zone [H[i-1], L[i+1]].
 * - Bearish (SIBI): middle candle bearish displacement AND low[i-1] > high[i+1]. Unworked zone [H[i+1], L[i-1]].
 * - Consequent Encroachment (CE): The exact 50% midpoint of the FVG ((top + bottom) / 2).
 * - Inversion FVG (IFVG): When price closes through the FVG, it flips polarity (Bullish FVG becomes resistance, Bearish FVG becomes support).
 */
export function detectFvg(
  bars: OhlcBar[],
  options?: {
    decimals?: number;
    maxZones?: number;
    mitigationMethod?: "wick" | "close";
    includeInversions?: boolean;
    minGapAtr?: number;
    minImpulseAtr?: number;
    minBodyRatio?: number;
  },
): FvgZone[] {
  const decimals = options?.decimals ?? 5;
  const maxZones = options?.maxZones ?? 14;
  const method = options?.mitigationMethod ?? "wick";
  const minGapAtr = options?.minGapAtr ?? 0;
  const minImpulseAtr = options?.minImpulseAtr ?? 0;
  const minBodyRatio = options?.minBodyRatio ?? 0;
  const round = (n: number) => Number(n.toFixed(decimals));
  const zones: FvgZone[] = [];
  const atrSeries = computeCausalAtrSeries(bars, 14);

  for (let i = 1; i < bars.length - 1; i++) {
    const prev = bars[i - 1]!;
    const cur = bars[i]!;
    const next = bars[i + 1]!;
    const bullish = cur.close > cur.open;
    const bearish = cur.close < cur.open;
    const atr = atrSeries[i] ?? 0;
    const midRange = cur.high - cur.low;
    const midBodyRatio = midRange > 0 ? Math.abs(cur.close - cur.open) / midRange : 0;

    if (bullish && prev.high < next.low) {
      const top = next.low;
      const bottom = prev.high;
      const gap = top - bottom;
      if (atr > 0) {
        if (minGapAtr > 0 && gap < minGapAtr * atr) continue;
        if (minImpulseAtr > 0 && midRange < minImpulseAtr * atr) continue;
      }
      if (minBodyRatio > 0 && midBodyRatio < minBodyRatio) continue;

      const ce = (top + bottom) / 2;
      const qualified =
        bars.length >= 14 &&
        atr > 0 &&
        gap >= 0.25 * atr &&
        midRange >= 0.85 * atr &&
        midBodyRatio >= 0.5;
      let mitigated = false;
      let mitigatedIndex: number | undefined;
      let inversion = false;
      let inversionIndex: number | undefined;

      for (let j = i + 2; j < bars.length; j++) {
        const b = bars[j]!;
        // Mitigation check
        if (!mitigated) {
          if (method === "wick" ? b.low <= top : b.close <= top) {
            mitigated = true;
            mitigatedIndex = j;
          }
        }
        // Inversion check: decisive close below the bottom of bullish FVG
        if (b.close < bottom) {
          inversion = true;
          inversionIndex = j;
          break;
        }
      }

      zones.push({
        direction: "bull",
        type: "bisi",
        top: round(top),
        bottom: round(bottom),
        ce: round(ce),
        index: i,
        mitigated,
        mitigatedIndex,
        inversion,
        inversionIndex,
        qualified,
        gapAtr: atr > 0 ? Number((gap / atr).toFixed(2)) : undefined,
        impulseAtr: atr > 0 ? Number((midRange / atr).toFixed(2)) : undefined,
        time: new Date(cur.timestamp).toISOString(),
        timestamp: cur.timestamp,
        mitigatedTime:
          mitigatedIndex != null && bars[mitigatedIndex]
            ? new Date(bars[mitigatedIndex]!.timestamp).toISOString()
            : undefined,
        mitigatedTimestamp:
          mitigatedIndex != null && bars[mitigatedIndex]
            ? bars[mitigatedIndex]!.timestamp
            : undefined,
      });
    } else if (bearish && prev.low > next.high) {
      const top = prev.low;
      const bottom = next.high;
      const gap = top - bottom;
      if (atr > 0) {
        if (minGapAtr > 0 && gap < minGapAtr * atr) continue;
        if (minImpulseAtr > 0 && midRange < minImpulseAtr * atr) continue;
      }
      if (minBodyRatio > 0 && midBodyRatio < minBodyRatio) continue;

      const ce = (top + bottom) / 2;
      const qualified =
        bars.length >= 14 &&
        atr > 0 &&
        gap >= 0.25 * atr &&
        midRange >= 0.85 * atr &&
        midBodyRatio >= 0.5;
      let mitigated = false;
      let mitigatedIndex: number | undefined;
      let inversion = false;
      let inversionIndex: number | undefined;

      for (let j = i + 2; j < bars.length; j++) {
        const b = bars[j]!;
        // Mitigation check
        if (!mitigated) {
          if (method === "wick" ? b.high >= bottom : b.close >= bottom) {
            mitigated = true;
            mitigatedIndex = j;
          }
        }
        // Inversion check: decisive close above the top of bearish FVG
        if (b.close > top) {
          inversion = true;
          inversionIndex = j;
          break;
        }
      }

      zones.push({
        direction: "bear",
        type: "sibi",
        top: round(top),
        bottom: round(bottom),
        ce: round(ce),
        index: i,
        mitigated,
        mitigatedIndex,
        inversion,
        inversionIndex,
        qualified,
        gapAtr: atr > 0 ? Number((gap / atr).toFixed(2)) : undefined,
        impulseAtr: atr > 0 ? Number((midRange / atr).toFixed(2)) : undefined,
        time: new Date(cur.timestamp).toISOString(),
        timestamp: cur.timestamp,
        mitigatedTime:
          mitigatedIndex != null && bars[mitigatedIndex]
            ? new Date(bars[mitigatedIndex]!.timestamp).toISOString()
            : undefined,
        mitigatedTimestamp:
          mitigatedIndex != null && bars[mitigatedIndex]
            ? bars[mitigatedIndex]!.timestamp
            : undefined,
      });
    }
  }

  // Sort: prioritize unmitigated, then qualified institutional zones, then most recent
  return zones
    .sort((a, b) => {
      if (a.mitigated !== b.mitigated) return a.mitigated ? 1 : -1;
      const aQual = Boolean(a.qualified);
      const bQual = Boolean(b.qualified);
      if (!a.mitigated && aQual !== bQual) return bQual ? 1 : -1;
      return b.index - a.index;
    })
    .slice(0, maxZones);
}

