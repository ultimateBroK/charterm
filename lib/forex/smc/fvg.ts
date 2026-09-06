import type { OhlcBar } from "../analyze";
import type { FvgZone } from "./types";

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
  },
): FvgZone[] {
  const decimals = options?.decimals ?? 5;
  const maxZones = options?.maxZones ?? 14;
  const method = options?.mitigationMethod ?? "wick";
  const round = (n: number) => Number(n.toFixed(decimals));
  const zones: FvgZone[] = [];

  for (let i = 1; i < bars.length - 1; i++) {
    const prev = bars[i - 1]!;
    const cur = bars[i]!;
    const next = bars[i + 1]!;
    const bullish = cur.close > cur.open;
    const bearish = cur.close < cur.open;

    if (bullish && prev.high < next.low) {
      const top = next.low;
      const bottom = prev.high;
      const ce = (top + bottom) / 2;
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
      const ce = (top + bottom) / 2;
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

  // Sort: prioritize unmitigated, then inversions, then most recent
  return zones
    .sort((a, b) => {
      if (a.mitigated !== b.mitigated) return a.mitigated ? 1 : -1;
      return b.index - a.index;
    })
    .slice(0, maxZones);
}

