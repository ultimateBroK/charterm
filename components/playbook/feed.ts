import { normalizeTimeframe, TIMEFRAME_CONFIG } from "@/lib/forex/candle-aggregator";
import { isCandleIntervalHardClosed } from "@/lib/forex/market-schedule";

export type CandleSource = "gate" | "propr" | "mt5";

export function parseCanonicalFeed(raw: unknown): CandleSource | null {
  if (typeof raw !== "string") return null;
  switch (raw.trim().toLowerCase().replaceAll("_", "-")) {
    case "gate":
    case "gate-spot":
    case "gate-tradfi":
    case "gate-ws":
    case "gate-tradfi-ws":
      return "gate";
    case "propr":
    case "hyperliquid":
    case "propr-ws":
      return "propr";
    case "mt":
    case "mt5":
      return "mt5";
    default:
      return null;
  }
}

export function timeframeToMs(tf: string): number {
  return TIMEFRAME_CONFIG[normalizeTimeframe(tf)]?.ms ?? 0;
}

export function hasCandleGap(
  symbol: string, timeframe: string, source: string, prevSec: number, nextSec: number,
): boolean {
  const step = timeframeToMs(timeframe);
  if (!step || nextSec <= prevSec) return true;
  let probes = 0;
  for (let t = prevSec * 1000 + step; t <= nextSec * 1000 - step; t += step) {
    if (++probes > 5000 || !isCandleIntervalHardClosed(symbol, t, step, source)) return true;
  }
  return false;
}
