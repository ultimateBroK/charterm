import type { OhlcBar } from "../analyze";
import type { StructureEvent, SwingPoint } from "./types";

/**
 * BoS / ChoCH from swing sequence.
 * Simplified port of smartmoneyconcepts.bos_choch patterns on last 4 swings.
 */
export function detectBosChoch(
  bars: OhlcBar[],
  swings: SwingPoint[],
  options?: { closeBreak?: boolean; decimals?: number; maxEvents?: number },
): StructureEvent[] {
  const closeBreak = options?.closeBreak ?? true;
  const decimals = options?.decimals ?? 5;
  const maxEvents = options?.maxEvents ?? 10;
  const round = (n: number) => Number(n.toFixed(decimals));
  const events: StructureEvent[] = [];

  if (swings.length < 4) return events;

  for (let i = 3; i < swings.length; i++) {
    const s0 = swings[i - 3]!;
    const s1 = swings[i - 2]!;
    const s2 = swings[i - 1]!;
    const s3 = swings[i]!;
    const types = [s0.type, s1.type, s2.type, s3.type];
    const levels = [s0.level, s1.level, s2.level, s3.level];

    // L-H-L-H pattern
    if (types[0] === "low" && types[1] === "high" && types[2] === "low" && types[3] === "high") {
      // Bullish BOS: rising lows and highs
      if (levels[0]! < levels[2]! && levels[1]! < levels[3]!) {
        const level = levels[1]!; // prior high broken
        const broken = findBreak(bars, s2.index, level, "up", closeBreak);
        if (broken != null) {
          events.push({
            type: "bos",
            direction: "bull",
            level: round(level),
            swingIndex: s1.index,
            brokenIndex: broken,
            time: s1.time,
            brokenTime: new Date(bars[broken]!.timestamp).toISOString(),
          });
        }
      }
      // Bullish CHOCH: higher high after lower low structure break of prior high in down context
      if (levels[3]! > levels[1]! && levels[2]! < levels[0]!) {
        const level = levels[1]!;
        const broken = findBreak(bars, s2.index, level, "up", closeBreak);
        if (broken != null) {
          events.push({
            type: "choch",
            direction: "bull",
            level: round(level),
            swingIndex: s1.index,
            brokenIndex: broken,
            time: s1.time,
            brokenTime: new Date(bars[broken]!.timestamp).toISOString(),
          });
        }
      }
    }

    // H-L-H-L pattern
    if (types[0] === "high" && types[1] === "low" && types[2] === "high" && types[3] === "low") {
      if (levels[0]! > levels[2]! && levels[1]! > levels[3]!) {
        const level = levels[1]!;
        const broken = findBreak(bars, s2.index, level, "down", closeBreak);
        if (broken != null) {
          events.push({
            type: "bos",
            direction: "bear",
            level: round(level),
            swingIndex: s1.index,
            brokenIndex: broken,
            time: s1.time,
            brokenTime: new Date(bars[broken]!.timestamp).toISOString(),
          });
        }
      }
      if (levels[3]! < levels[1]! && levels[2]! > levels[0]!) {
        const level = levels[1]!;
        const broken = findBreak(bars, s2.index, level, "down", closeBreak);
        if (broken != null) {
          events.push({
            type: "choch",
            direction: "bear",
            level: round(level),
            swingIndex: s1.index,
            brokenIndex: broken,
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
