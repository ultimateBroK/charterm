import type { OhlcBar } from "../analyze";
import type { FvgZone } from "./types";

/**
 * Fair Value Gap detection (3-candle imbalance).
 * Bullish: middle candle bullish AND high[i-1] < low[i+1]
 * Bearish: middle candle bearish AND low[i-1] > high[i+1]
 *
 * mitigationMethod:
 *  - "wick"  (default): wick entering the gap zone marks mitigation
 *  - "close": body close inside the gap zone marks mitigation (stricter)
 */
export function detectFvg(
  bars: OhlcBar[],
  options?: { decimals?: number; maxZones?: number; mitigationMethod?: "wick" | "close" },
): FvgZone[] {
  const decimals = options?.decimals ?? 5;
  const maxZones = options?.maxZones ?? 12;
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
      let mitigated = false;
      let mitigatedIndex: number | undefined;
      for (let j = i + 2; j < bars.length; j++) {
        if (method === "wick" ? bars[j]!.low <= top : bars[j]!.close <= top) {
          mitigated = true;
          mitigatedIndex = j;
          break;
        }
      }
      zones.push({
        direction: "bull",
        top: round(top),
        bottom: round(bottom),
        index: i,
        mitigated,
        mitigatedIndex,
        time: new Date(cur.timestamp).toISOString(),
      });
    } else if (bearish && prev.low > next.high) {
      const top = prev.low;
      const bottom = next.high;
      let mitigated = false;
      let mitigatedIndex: number | undefined;
      for (let j = i + 2; j < bars.length; j++) {
        if (method === "wick" ? bars[j]!.high >= bottom : bars[j]!.close >= bottom) {
          mitigated = true;
          mitigatedIndex = j;
          break;
        }
      }
      zones.push({
        direction: "bear",
        top: round(top),
        bottom: round(bottom),
        index: i,
        mitigated,
        mitigatedIndex,
        time: new Date(cur.timestamp).toISOString(),
      });
    }
  }

  // Prefer unmitigated recent
  return zones
    .sort((a, b) => {
      if (a.mitigated !== b.mitigated) return a.mitigated ? 1 : -1;
      return b.index - a.index;
    })
    .slice(0, maxZones);
}
