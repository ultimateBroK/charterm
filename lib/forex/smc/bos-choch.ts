import type { OhlcBar } from "../analyze";
import type { StructureEvent, SwingPoint } from "./types";

/**
 * BoS / CHoCH / MSS from swing sequence and price action.
 * - BOS (Break of Structure): Trend continuation break (HH/HL in uptrend, LL/LH in downtrend).
 * - CHoCH (Change of Character): First close beyond prior counter-trend swing.
 * - MSS (Market Structure Shift): CHoCH accompanied by Displacement (energetic candle) + FVG left behind.
 */
export function detectBosChoch(
  bars: OhlcBar[],
  swings: SwingPoint[],
  options?: { closeBreak?: boolean; decimals?: number; maxEvents?: number },
): StructureEvent[] {
  const closeBreak = options?.closeBreak ?? true;
  const decimals = options?.decimals ?? 5;
  const maxEvents = options?.maxEvents ?? 12;
  const round = (n: number) => Number(n.toFixed(decimals));
  const events: StructureEvent[] = [];

  if (swings.length < 4 || bars.length < 4) return events;

  // Precompute average candle range for displacement estimation
  const ranges = bars.map((b) => b.high - b.low);

  for (let i = 3; i < swings.length; i++) {
    const s0 = swings[i - 3]!;
    const s1 = swings[i - 2]!;
    const s2 = swings[i - 1]!;
    const s3 = swings[i]!;
    const types = [s0.type, s1.type, s2.type, s3.type];
    const levels = [s0.level, s1.level, s2.level, s3.level];

    // L-H-L-H pattern
    if (types[0] === "low" && types[1] === "high" && types[2] === "low" && types[3] === "high") {
      // Bullish BOS: rising lows and highs (continuation)
      if (levels[0]! < levels[2]! && levels[1]! < levels[3]!) {
        const level = levels[1]!; // prior high broken
        const broken = findBreak(bars, s2.index, level, "up", closeBreak);
        if (broken != null) {
          const { displacement, hasFvg } = checkDisplacementAndFvg(bars, broken, ranges, "bull");
          events.push({
            type: "bos",
            direction: "bull",
            level: round(level),
            swingIndex: s1.index,
            brokenIndex: broken,
            displacement,
            hasFvg,
            time: s1.time,
            brokenTime: new Date(bars[broken]!.timestamp).toISOString(),
          });
        }
      }
      // Bullish CHOCH / MSS: higher high after lower low structure break of prior high in down context
      if (levels[3]! > levels[1]! && levels[2]! < levels[0]!) {
        const level = levels[1]!;
        const broken = findBreak(bars, s2.index, level, "up", closeBreak);
        if (broken != null) {
          const { displacement, hasFvg } = checkDisplacementAndFvg(bars, broken, ranges, "bull");
          // If displacement + FVG are present, classify as high-conviction MSS
          const structType = displacement && hasFvg ? "mss" : "choch";
          events.push({
            type: structType,
            direction: "bull",
            level: round(level),
            swingIndex: s1.index,
            brokenIndex: broken,
            displacement,
            hasFvg,
            time: s1.time,
            brokenTime: new Date(bars[broken]!.timestamp).toISOString(),
          });
        }
      }
    }

    // H-L-H-L pattern
    if (types[0] === "high" && types[1] === "low" && types[2] === "high" && types[3] === "low") {
      // Bearish BOS: falling highs and lows (continuation)
      if (levels[0]! > levels[2]! && levels[1]! > levels[3]!) {
        const level = levels[1]!;
        const broken = findBreak(bars, s2.index, level, "down", closeBreak);
        if (broken != null) {
          const { displacement, hasFvg } = checkDisplacementAndFvg(bars, broken, ranges, "bear");
          events.push({
            type: "bos",
            direction: "bear",
            level: round(level),
            swingIndex: s1.index,
            brokenIndex: broken,
            displacement,
            hasFvg,
            time: s1.time,
            brokenTime: new Date(bars[broken]!.timestamp).toISOString(),
          });
        }
      }
      // Bearish CHOCH / MSS: lower low after higher high structure break of prior low in up context
      if (levels[3]! < levels[1]! && levels[2]! > levels[0]!) {
        const level = levels[1]!;
        const broken = findBreak(bars, s2.index, level, "down", closeBreak);
        if (broken != null) {
          const { displacement, hasFvg } = checkDisplacementAndFvg(bars, broken, ranges, "bear");
          const structType = displacement && hasFvg ? "mss" : "choch";
          events.push({
            type: structType,
            direction: "bear",
            level: round(level),
            swingIndex: s1.index,
            brokenIndex: broken,
            displacement,
            hasFvg,
            time: s1.time,
            brokenTime: new Date(bars[broken]!.timestamp).toISOString(),
          });
        }
      }
    }
  }

  // Dedupe by type+direction+level, keep latest break
  const map = new Map<string, StructureEvent>();
  for (const e of events) {
    const key = `${e.type}:${e.direction}:${e.level}`;
    const prev = map.get(key);
    if (!prev || e.brokenIndex > prev.brokenIndex) map.set(key, e);
  }

  return [...map.values()]
    .sort((a, b) => b.brokenIndex - a.brokenIndex)
    .slice(0, maxEvents);
}

function findBreak(
  bars: OhlcBar[],
  fromIndex: number,
  level: number,
  dir: "up" | "down",
  closeBreak: boolean,
): number | null {
  for (let i = fromIndex + 1; i < bars.length; i++) {
    const b = bars[i]!;
    if (dir === "up") {
      const v = closeBreak ? b.close : b.high;
      if (v > level) return i;
    } else {
      const v = closeBreak ? b.close : b.low;
      if (v < level) return i;
    }
  }
  return null;
}

function checkDisplacementAndFvg(
  bars: OhlcBar[],
  breakIndex: number,
  ranges: number[],
  direction: "bull" | "bear",
): { displacement: boolean; hasFvg: boolean } {
  const b = bars[breakIndex];
  if (!b) return { displacement: false, hasFvg: false };

  // Calculate local average range
  const lookbackStart = Math.max(0, breakIndex - 10);
  const lookbackRanges = ranges.slice(lookbackStart, breakIndex);
  const avgRange =
    lookbackRanges.length > 0
      ? lookbackRanges.reduce((s, r) => s + r, 0) / lookbackRanges.length
      : ranges[breakIndex] ?? 0;

  const barRange = b.high - b.low;
  const barBody = Math.abs(b.close - b.open);
  const bodyRatio = barRange > 0 ? barBody / barRange : 0;

  // Displacement: wide-range candle (>= 1.25x avg) with strong body (>= 50% of bar range)
  const isDisplacement =
    avgRange > 0 ? barRange >= avgRange * 1.25 && bodyRatio >= 0.5 : bodyRatio >= 0.6;

  // Check if FVG was created around the break bar
  let hasFvg = false;
  const checkIdx = breakIndex;
  if (checkIdx >= 1 && checkIdx < bars.length - 1) {
    const prev = bars[checkIdx - 1]!;
    const next = bars[checkIdx + 1]!;
    if (direction === "bull" && prev.high < next.low) hasFvg = true;
    if (direction === "bear" && prev.low > next.high) hasFvg = true;
  }
  if (!hasFvg && checkIdx >= 2) {
    const prev = bars[checkIdx - 2]!;
    const next = bars[checkIdx]!;
    if (direction === "bull" && prev.high < next.low) hasFvg = true;
    if (direction === "bear" && prev.low > next.high) hasFvg = true;
  }

  return { displacement: isDisplacement, hasFvg };
}

