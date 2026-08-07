import type { OhlcBar } from "../analyze";
import type { OrderBlockZone, SwingPoint } from "./types";

/**
 * Order Blocks + Breaker status.
 * Classic ICT heuristic: last *opposing* candle before impulsive break of a swing.
 * - Bullish OB: last bearish candle (close < open) before close breaks above swing high
 * - Bearish OB: last bullish candle (close > open) before close breaks below swing low
 * Fallback: extreme low/high candle in the impulse leg if no opposing body found.
 * Breaker: zone mitigated (price trades through opposite side) but not fully invalidated.
 */
export function detectOrderBlocks(
  bars: OhlcBar[],
  swings: SwingPoint[],
  options?: { decimals?: number; maxBlocks?: number },
): OrderBlockZone[] {
  const decimals = options?.decimals ?? 5;
  const maxBlocks = options?.maxBlocks ?? 8;
  const round = (n: number) => Number(n.toFixed(decimals));
  const blocks: OrderBlockZone[] = [];

  const swingHighs = swings.filter((s) => s.type === "high");
  const swingLows = swings.filter((s) => s.type === "low");

  // Bullish OBs: close breaks above swing high
  for (const sh of swingHighs) {
    for (let i = sh.index + 1; i < bars.length; i++) {
      if (bars[i]!.close > sh.level) {
        const obIndex = findOpposingCandleIndex(bars, sh.index, i, "bear");
        if (obIndex < 0 || obIndex >= bars.length) break;
        const ob = bars[obIndex]!;
        const top = ob.high;
        const bottom = ob.low;
        const status = resolveStatus(bars, obIndex, "bull", top, bottom);
        if (status === "invalidated") break;
        blocks.push({
          direction: "bull",
          top: round(top),
          bottom: round(bottom),
          index: obIndex,
          status,
          strengthPct: volumeStrength(bars, i),
          time: new Date(ob.timestamp).toISOString(),
        });
        break; // one OB per swing high
      }
    }
  }

  // Bearish OBs
  for (const sl of swingLows) {
    for (let i = sl.index + 1; i < bars.length; i++) {
      if (bars[i]!.close < sl.level) {
        const obIndex = findOpposingCandleIndex(bars, sl.index, i, "bull");
        if (obIndex < 0 || obIndex >= bars.length) break;
        const ob = bars[obIndex]!;
        const top = ob.high;
        const bottom = ob.low;
        const status = resolveStatus(bars, obIndex, "bear", top, bottom);
        if (status === "invalidated") break;
        blocks.push({
          direction: "bear",
          top: round(top),
          bottom: round(bottom),
          index: obIndex,
          status,
          strengthPct: volumeStrength(bars, i),
          time: new Date(ob.timestamp).toISOString(),
        });
        break;
      }
    }
  }

  // Prefer active/breaker, recent first
  return blocks
    .sort((a, b) => {
      const rank = (s: OrderBlockZone["status"]) =>
        s === "active" ? 0 : s === "breaker" ? 1 : 2;
      const d = rank(a.status) - rank(b.status);
      if (d !== 0) return d;
      return b.index - a.index;
    })
    .slice(0, maxBlocks);
}

/**
 * Last opposing candle in (swingIndex, breakIndex).
 * bear = close < open; bull = close > open.
 * Fallback: extreme candle (lowest low for bull OB search of bear candle, etc.).
 */
function findOpposingCandleIndex(
  bars: OhlcBar[],
  swingIndex: number,
  breakIndex: number,
  opposing: "bull" | "bear",
): number {
  // Prefer last opposing body before break
  for (let j = breakIndex - 1; j > swingIndex; j--) {
    const c = bars[j]!;
    const isBear = c.close < c.open;
    const isBull = c.close > c.open;
    if (opposing === "bear" && isBear) return j;
    if (opposing === "bull" && isBull) return j;
  }

  // Fallback: extreme in leg (classic min/max candle)
  if (opposing === "bear") {
    let obIndex = breakIndex - 1;
    let minLow = Infinity;
    for (let j = swingIndex + 1; j < breakIndex; j++) {
      if (bars[j]!.low < minLow) {
        minLow = bars[j]!.low;
        obIndex = j;
      }
    }
    return obIndex;
  }

  let obIndex = breakIndex - 1;
  let maxHigh = -Infinity;
  for (let j = swingIndex + 1; j < breakIndex; j++) {
    if (bars[j]!.high > maxHigh) {
      maxHigh = bars[j]!.high;
      obIndex = j;
    }
  }
  return obIndex;
}

function resolveStatus(
  bars: OhlcBar[],
  from: number,
  direction: "bull" | "bear",
  top: number,
  bottom: number,
): OrderBlockZone["status"] {
  let mitigated = false;
  for (let i = from + 1; i < bars.length; i++) {
    const b = bars[i]!;
    if (direction === "bull") {
      // mitigated when price trades into zone (touch bottom half / through bottom)
      if (b.low <= bottom) mitigated = true;
      // invalidated if close deep below bottom after mitigation
      if (mitigated && b.close < bottom) return "invalidated";
    } else {
      if (b.high >= top) mitigated = true;
      if (mitigated && b.close > top) return "invalidated";
    }
  }
  return mitigated ? "breaker" : "active";
}

function volumeStrength(bars: OhlcBar[], breakIndex: number): number | undefined {
  const lookback = Math.min(10, breakIndex);
  if (lookback < 1) return undefined;
  const breakVol = bars[breakIndex]?.volume ?? 0;
  let sum = 0;
  let count = 0;
  for (let i = breakIndex - lookback; i < breakIndex; i++) {
    const v = bars[i]?.volume;
    if (v != null && v > 0) {
      sum += v;
      count++;
    }
  }
  if (count === 0 || breakVol <= 0) return undefined;
  const avg = sum / count;
  return Number(((breakVol / avg) * 100).toFixed(1));
}
