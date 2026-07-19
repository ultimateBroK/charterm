import type { OhlcBar } from "../analyze";
import type { SwingPoint } from "./types";

/**
 * Swing highs/lows — fractal style with length L on each side.
 * Port-inspired by smartmoneyconcepts.swing_highs_lows (simplified).
 */
export function detectSwings(
  bars: OhlcBar[],
  swingLength: number,
): SwingPoint[] {
  const L = Math.max(1, swingLength);
  const n = bars.length;
  const raw: Array<SwingPoint | null> = Array.from({ length: n }, () => null);

  for (let i = L; i < n - L; i++) {
    const bar = bars[i]!;
    let isHigh = true;
    let isLow = true;
    for (let j = i - L; j <= i + L; j++) {
      if (j === i) continue;
      if (bars[j]!.high > bar.high) isHigh = false;
      if (bars[j]!.low < bar.low) isLow = false;
    }
    if (isHigh) {
      raw[i] = {
        index: i,
        type: "high",
        level: bar.high,
        time: new Date(bar.timestamp).toISOString(),
      };
    } else if (isLow) {
      raw[i] = {
        index: i,
        type: "low",
        level: bar.low,
        time: new Date(bar.timestamp).toISOString(),
      };
    }
  }

  // Collapse consecutive same-type swings (keep extreme)
  const points: SwingPoint[] = [];
  for (const p of raw) {
    if (!p) continue;
    const last = points[points.length - 1];
    if (last && last.type === p.type) {
      if (p.type === "high" && p.level >= last.level) {
        points[points.length - 1] = p;
      } else if (p.type === "low" && p.level <= last.level) {
        points[points.length - 1] = p;
      }
    } else {
      points.push(p);
    }
  }

  return points;
}
