import type { OhlcBar } from "../analyze";
import type { SwingPoint } from "./types";

export type LiquidityPool = {
  direction: "bull" | "bear";
  /** Equal highs = sell-side liquidity above; equal lows = buy-side below */
  side: "buy_side" | "sell_side";
  level: number;
  startIndex: number;
  endIndex: number;
  swept: boolean;
  sweptIndex?: number;
  time?: string;
  members: number;
};

/**
 * Liquidity pools: clustered swing highs/lows within range_percent of total range.
 * Port-inspired by smartmoneyconcepts.liquidity.
 */
export function detectLiquidity(
  bars: OhlcBar[],
  swings: SwingPoint[],
  options?: {
    rangePercent?: number;
    decimals?: number;
    maxPools?: number;
  },
): LiquidityPool[] {
  const rangePercent = options?.rangePercent ?? 0.01;
  const decimals = options?.decimals ?? 5;
  const maxPools = options?.maxPools ?? 8;
  const round = (n: number) => Number(n.toFixed(decimals));

  if (bars.length < 2 || swings.length < 2) return [];

  const totalRange =
    Math.max(...bars.map((b) => b.high)) - Math.min(...bars.map((b) => b.low));
  const pipRange = totalRange * rangePercent;
  if (pipRange <= 0) return [];

  const pools: LiquidityPool[] = [];
  const used = new Set<number>();

  const process = (type: "high" | "low") => {
    const candidates = swings.filter((s) => s.type === type);
    for (let i = 0; i < candidates.length; i++) {
      const a = candidates[i]!;
      if (used.has(a.index)) continue;
      const group = [a];
      for (let j = i + 1; j < candidates.length; j++) {
        const b = candidates[j]!;
        if (used.has(b.index)) continue;
        if (Math.abs(b.level - a.level) <= pipRange) {
          group.push(b);
        }
      }
      if (group.length < 2) continue;
      for (const g of group) used.add(g.index);

      const avg = group.reduce((s, g) => s + g.level, 0) / group.length;
      const startIndex = Math.min(...group.map((g) => g.index));
      const endIndex = Math.max(...group.map((g) => g.index));
      let swept = false;
      let sweptIndex: number | undefined;
      for (let k = endIndex + 1; k < bars.length; k++) {
        if (type === "high" && bars[k]!.high >= avg + pipRange * 0.25) {
          swept = true;
          sweptIndex = k;
          break;
        }
        if (type === "low" && bars[k]!.low <= avg - pipRange * 0.25) {
          swept = true;
          sweptIndex = k;
          break;
        }
      }

      pools.push({
        direction: type === "high" ? "bear" : "bull",
        side: type === "high" ? "sell_side" : "buy_side",
        level: round(avg),
        startIndex,
        endIndex,
        swept,
        sweptIndex,
        time: new Date(bars[startIndex]!.timestamp).toISOString(),
        members: group.length,
      });
    }
  };

  process("high");
  process("low");

  return pools
    .sort((a, b) => {
      // prefer unswept, then recent
      if (a.swept !== b.swept) return a.swept ? 1 : -1;
      return b.endIndex - a.endIndex;
    })
    .slice(0, maxPools);
}
