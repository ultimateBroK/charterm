import type { OhlcBar } from "../analyze";
import type { SwingPoint } from "./types";

export type PremiumDiscountResult = {
  dealingRangeHigh: number;
  dealingRangeLow: number;
  equilibrium: number;
  /** 0 = at low (deep discount), 1 = at high (deep premium) */
  position: number;
  zone: "premium" | "discount" | "equilibrium";
  /**
   * Impulse that formed the dealing range:
   * - up: last major low then high (bullish leg) → OTE measured as retracement from high
   * - down: last major high then low (bearish leg) → OTE measured as retracement from low
   */
  impulse: "up" | "down";
  /** OTE / common ICT fibs of dealing range (direction-aware) */
  levels: {
    ote618: number;
    ote705: number;
    ote79: number;
    fib382: number;
    fib50: number;
    fib618: number;
  };
  /** Swing indices used for range */
  highSwingIndex?: number;
  lowSwingIndex?: number;
  method: "recent_swings" | "lookback_hl";
};

/**
 * Premium / Discount array relative to current dealing range
 * (last major swing high ↔ swing low, or lookback H/L fallback).
 *
 * OTE is the 0.618–0.79 *retracement* of the impulse leg (ICT), not a one-way
 * fib always from low.
 */
export function computePremiumDiscount(
  bars: OhlcBar[],
  swings: SwingPoint[],
  options?: { decimals?: number },
): PremiumDiscountResult | null {
  if (bars.length === 0) return null;
  const decimals = options?.decimals ?? 5;
  const round = (n: number) => Number(n.toFixed(decimals));
  const last = bars[bars.length - 1]!.close;

  let high: number;
  let low: number;
  let highSwingIndex: number | undefined;
  let lowSwingIndex: number | undefined;
  let method: PremiumDiscountResult["method"] = "lookback_hl";
  let impulse: "up" | "down" = "up";

  const highs = swings.filter((s) => s.type === "high");
  const lows = swings.filter((s) => s.type === "low");
  const lastHigh = highs[highs.length - 1];
  const lastLow = lows[lows.length - 1];

  if (lastHigh && lastLow) {
    high = lastHigh.level;
    low = lastLow.level;
    highSwingIndex = lastHigh.index;
    lowSwingIndex = lastLow.index;
    // Impulse direction = chronological order of the two swings
    if (lastHigh.index > lastLow.index) {
      // low then high → bullish impulse; retracement OTE from high
      impulse = "up";
    } else {
      // high then low → bearish impulse; retracement OTE from low
      impulse = "down";
    }
    // Ensure high > low numerically
    if (high < low) {
      const tmp = high;
      high = low;
      low = tmp;
      const ti = highSwingIndex;
      highSwingIndex = lowSwingIndex;
      lowSwingIndex = ti;
    }
    if (high > low) method = "recent_swings";
  } else {
    high = Math.max(...bars.map((b) => b.high));
    low = Math.min(...bars.map((b) => b.low));
    // Fallback: infer from price path of lookback
    const mid = bars[Math.floor(bars.length / 2)]!.close;
    impulse = last >= mid ? "up" : "down";
  }

  if (!(high > low)) return null;

  const range = high - low;
  const eq = low + range * 0.5;
  // Raw position can exceed [0,1] when price breaks beyond dealing-range swings
  const position = (last - low) / range;
  let zone: PremiumDiscountResult["zone"] = "equilibrium";
  // Zone from last vs range (extended premium/discount still tags correctly)
  if (last > eq + range * 0.02) zone = "premium";
  else if (last < eq - range * 0.02) zone = "discount";

  /**
   * Direction-aware fibs:
   * - impulse up: OTE = retracement from high (high - pct*range)
   * - impulse down: OTE = retracement from low (low + pct*range)
   * fib382/50/618 always absolute positions in range from low (for PD array).
   */
  const fromLow = (pct: number) => low + range * pct;
  const ote =
    impulse === "up"
      ? (pct: number) => high - range * pct
      : (pct: number) => low + range * pct;

  return {
    dealingRangeHigh: round(high),
    dealingRangeLow: round(low),
    equilibrium: round(eq),
    position: Number(position.toFixed(4)),
    zone,
    impulse,
    levels: {
      ote618: round(ote(0.618)),
      ote705: round(ote(0.705)),
      ote79: round(ote(0.79)),
      fib382: round(fromLow(0.382)),
      fib50: round(eq),
      fib618: round(fromLow(0.618)),
    },
    highSwingIndex,
    lowSwingIndex,
    method,
  };
}
