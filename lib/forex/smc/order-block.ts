import type { OhlcBar } from "../analyze";
import type { OrderBlockZone, SwingPoint } from "./types";

/**
 * Order Blocks (OB), Mean Threshold (MT) & Breaker Blocks.
 * - Bullish OB: last bearish candle (close < open) before close breaks above swing high
 * - Bearish OB: last bullish candle (close > open) before close breaks below swing low
 * - Mean Threshold (MT): (open + close) / 2 (50% midpoint of the OB candle body)
 * - Breaker Block: OB whose Mean Threshold was violated by close with displacement, flipping polarity.
 */
export function detectOrderBlocks(
  bars: OhlcBar[],
  swings: SwingPoint[],
  options?: { decimals?: number; maxBlocks?: number },
): OrderBlockZone[] {
  const decimals = options?.decimals ?? 5;
  const maxBlocks = options?.maxBlocks ?? 10;
  const round = (n: number) => Number(n.toFixed(decimals));
  const blocks: OrderBlockZone[] = [];

  const swingHighs = swings.filter((s) => s.type === "high");
  const swingLows = swings.filter((s) => s.type === "low");
  // One candle can be the origin block for several swings — keep a single zone
  const seenObIndex = new Set<number>();

  const pushBlock = (block: OrderBlockZone) => {
    if (seenObIndex.has(block.index)) return;
    seenObIndex.add(block.index);
    blocks.push(block);
  };

  // Bullish OBs: close breaks above swing high
  for (const sh of swingHighs) {
    for (let i = sh.index + 1; i < bars.length; i++) {
      if (bars[i]!.close > sh.level) {
        const obIndex = findOpposingCandleIndex(bars, sh.index, i, "bear");
        if (obIndex < 0 || obIndex >= bars.length) break;
        const ob = bars[obIndex]!;
        const top = ob.high;
        const bottom = ob.low;
        const bodyTop = Math.max(ob.open, ob.close);
        const bodyBottom = Math.min(ob.open, ob.close);
        const meanThreshold = (ob.open + ob.close) / 2;

        const { status, isBreaker, mitigatedIndex } = resolveObStatus(
          bars,
          i,
          "bull",
          top,
          bottom,
          meanThreshold,
        );

        if (status === "invalidated") break;

        pushBlock({
          direction: "bull",
          top: round(top),
          bottom: round(bottom),
          meanThreshold: round(meanThreshold),
          bodyTop: round(bodyTop),
          bodyBottom: round(bodyBottom),
          index: obIndex,
          status,
          isBreaker,
          mitigatedIndex,
          strengthPct: volumeStrength(bars, i),
          time: new Date(ob.timestamp).toISOString(),
          timestamp: ob.timestamp,
          mitigatedTime:
            mitigatedIndex != null && bars[mitigatedIndex]
              ? new Date(bars[mitigatedIndex]!.timestamp).toISOString()
              : undefined,
          mitigatedTimestamp:
            mitigatedIndex != null && bars[mitigatedIndex]
              ? bars[mitigatedIndex]!.timestamp
              : undefined,
        });
        break; // one OB per swing high
      }
    }
  }

  // Bearish OBs: close breaks below swing low
  for (const sl of swingLows) {
    for (let i = sl.index + 1; i < bars.length; i++) {
      if (bars[i]!.close < sl.level) {
        const obIndex = findOpposingCandleIndex(bars, sl.index, i, "bull");
        if (obIndex < 0 || obIndex >= bars.length) break;
        const ob = bars[obIndex]!;
        const top = ob.high;
        const bottom = ob.low;
        const bodyTop = Math.max(ob.open, ob.close);
        const bodyBottom = Math.min(ob.open, ob.close);
        const meanThreshold = (ob.open + ob.close) / 2;

        const { status, isBreaker, mitigatedIndex } = resolveObStatus(
          bars,
          i,
          "bear",
          top,
          bottom,
          meanThreshold,
        );

        if (status === "invalidated") break;

        pushBlock({
          direction: "bear",
          top: round(top),
          bottom: round(bottom),
          meanThreshold: round(meanThreshold),
          bodyTop: round(bodyTop),
          bodyBottom: round(bodyBottom),
          index: obIndex,
          status,
          isBreaker,
          mitigatedIndex,
          strengthPct: volumeStrength(bars, i),
          time: new Date(ob.timestamp).toISOString(),
          timestamp: ob.timestamp,
          mitigatedTime:
            mitigatedIndex != null && bars[mitigatedIndex]
              ? new Date(bars[mitigatedIndex]!.timestamp).toISOString()
              : undefined,
          mitigatedTimestamp:
            mitigatedIndex != null && bars[mitigatedIndex]
              ? bars[mitigatedIndex]!.timestamp
              : undefined,
        });
        break;
      }
    }
  }

  // Sort: active first, then breakers, then mitigated, recent first
  return blocks
    .sort((a, b) => {
      const rank = (s: OrderBlockZone["status"]) =>
        s === "active" ? 0 : s === "breaker" ? 1 : s === "mitigated" ? 2 : 3;
      const d = rank(a.status) - rank(b.status);
      if (d !== 0) return d;
      return b.index - a.index;
    })
    .slice(0, maxBlocks);
}

/**
 * Last opposing candle in (swingIndex, breakIndex).
 * bear = close < open; bull = close > open.
 */
function findOpposingCandleIndex(
  bars: OhlcBar[],
  swingIndex: number,
  breakIndex: number,
  opposing: "bull" | "bear",
): number {
  for (let j = breakIndex - 1; j > swingIndex; j--) {
    const c = bars[j]!;
    const isBear = c.close < c.open;
    const isBull = c.close > c.open;
    if (opposing === "bear" && isBear) return j;
    if (opposing === "bull" && isBull) return j;
  }

  // Fallback: extreme candle in leg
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

/**
 * Resolves OB lifecycle status starting strictly after breakIndex (`from`):
 * - "active": price hasn't retraced to the OB
 * - "mitigated": price touched the OB/MT but respected it (closed on valid side)
 * - "breaker": price closed beyond Mean Threshold (MT) after the break, converting it into a Breaker Block
 * - "invalidated": price blew completely through the entire range
 */
function resolveObStatus(
  bars: OhlcBar[],
  from: number,
  direction: "bull" | "bear",
  top: number,
  bottom: number,
  meanThreshold: number,
): {
  status: OrderBlockZone["status"];
  isBreaker: boolean;
  mitigatedIndex?: number;
} {
  let touched = false;
  let mitigatedIndex: number | undefined;

  for (let i = from + 1; i < bars.length; i++) {
    const b = bars[i]!;
    if (direction === "bull") {
      if (b.low <= top) {
        touched = true;
        if (mitigatedIndex == null) mitigatedIndex = i;
      }
      // Violated if candle body closes below Mean Threshold -> flips to Breaker;
      // the block's validity ends at this violating candle
      if (b.close < meanThreshold) {
        return { status: "breaker", isBreaker: true, mitigatedIndex: i };
      }
    } else {
      if (b.high >= bottom) {
        touched = true;
        if (mitigatedIndex == null) mitigatedIndex = i;
      }
      // Violated if candle body closes above Mean Threshold
      if (b.close > meanThreshold) {
        return { status: "breaker", isBreaker: true, mitigatedIndex: i };
      }
    }
  }

  return {
    status: touched ? "mitigated" : "active",
    isBreaker: false,
    mitigatedIndex,
  };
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

