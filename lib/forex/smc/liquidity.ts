import type { OhlcBar } from "../analyze";
import type { DrawOnLiquidity, SwingPoint } from "./types";

export type LiquidityPool = {
  /** bull = liquidity defending long / below price (SSL); bear = liquidity defending short / above price (BSL) */
  direction: "bull" | "bear";
  /** BSL (Buy-side liquidity above highs) vs SSL (Sell-side liquidity below lows) */
  side: "buy_side" | "sell_side";
  pattern?: "eqh" | "eql" | "swing_high" | "swing_low";
  level: number;
  startIndex: number;
  endIndex: number;
  swept: boolean;
  sweptIndex?: number;
  time?: string;
  timestamp?: number;
  endTime?: string;
  endTimestamp?: number;
  sweptTime?: string;
  sweptTimestamp?: number;
  members: number;
};

/**
 * Liquidity pools: clustered swing highs (BSL) or swing lows (SSL) within range_percent of total range.
 * - Swing Highs / Equal Highs (EQH) = Buy-Side Liquidity (BSL) resting above market.
 * - Swing Lows / Equal Lows (EQL) = Sell-Side Liquidity (SSL) resting below market.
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
  const maxPools = options?.maxPools ?? 10;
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
        // Highs (BSL): swept when price trades above the level
        if (type === "high" && bars[k]!.high >= avg) {
          swept = true;
          sweptIndex = k;
          break;
        }
        // Lows (SSL): swept when price trades below the level
        if (type === "low" && bars[k]!.low <= avg) {
          swept = true;
          sweptIndex = k;
          break;
        }
      }

      pools.push({
        direction: type === "high" ? "bear" : "bull",
        side: type === "high" ? "buy_side" : "sell_side",
        pattern: type === "high" ? "eqh" : "eql",
        level: round(avg),
        startIndex,
        endIndex,
        swept,
        sweptIndex,
        time: new Date(bars[startIndex]!.timestamp).toISOString(),
        timestamp: bars[startIndex]!.timestamp,
        endTime: bars[endIndex] ? new Date(bars[endIndex]!.timestamp).toISOString() : undefined,
        endTimestamp: bars[endIndex] ? bars[endIndex]!.timestamp : undefined,
        sweptTime:
          sweptIndex != null && bars[sweptIndex]
            ? new Date(bars[sweptIndex]!.timestamp).toISOString()
            : undefined,
        sweptTimestamp:
          sweptIndex != null && bars[sweptIndex]
            ? bars[sweptIndex]!.timestamp
            : undefined,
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

/**
 * Identify Draw on Liquidity (DOL):
 * - Upside target: Nearest unswept BSL (Buy-Side Liquidity) above current price
 * - Downside target: Nearest unswept SSL (Sell-Side Liquidity) below current price
 */
export function identifyDrawOnLiquidity(
  lastPrice: number,
  pools: LiquidityPool[],
  decimals = 5,
): { bsl?: DrawOnLiquidity; ssl?: DrawOnLiquidity } {
  if (!(lastPrice > 0)) return {};

  const unswept = pools.filter((p) => !p.swept);

  // BSL: above current price
  const bslPools = unswept
    .filter((p) => p.side === "buy_side" && p.level > lastPrice)
    .sort((a, b) => a.level - b.level); // nearest first

  // SSL: below current price
  const sslPools = unswept
    .filter((p) => p.side === "sell_side" && p.level < lastPrice)
    .sort((a, b) => b.level - a.level); // nearest first

  const bsl = bslPools[0]
    ? {
        side: "buy_side" as const,
        level: bslPools[0].level,
        description: `BSL (${bslPools[0].pattern?.toUpperCase() ?? "Highs"} ×${bslPools[0].members}) @ ${bslPools[0].level.toFixed(decimals)}`,
        distancePct: Number((((bslPools[0].level - lastPrice) / lastPrice) * 100).toFixed(3)),
      }
    : undefined;

  const ssl = sslPools[0]
    ? {
        side: "sell_side" as const,
        level: sslPools[0].level,
        description: `SSL (${sslPools[0].pattern?.toUpperCase() ?? "Lows"} ×${sslPools[0].members}) @ ${sslPools[0].level.toFixed(decimals)}`,
        distancePct: Number((((lastPrice - sslPools[0].level) / lastPrice) * 100).toFixed(3)),
      }
    : undefined;

  return { bsl, ssl };
}

