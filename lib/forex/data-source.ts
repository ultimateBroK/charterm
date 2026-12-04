/**
 * Market data providers:
 * - `mt5`: Local MetaTrader 5 MCP bridge
 * - `gate`: Gate TradFi CFDs / Spot WebSocket (662 symbols)
 * - `propr`: Propr.xyz Live (Hyperliquid candleSnapshot + Propr WS ~4Hz mark.updated)
 */
export const FOREX_DATA_SOURCES = ["mt5", "gate", "propr"] as const;

export type ForexDataSource = (typeof FOREX_DATA_SOURCES)[number];

export const DEFAULT_FOREX_DATA_SOURCE: ForexDataSource = "gate";

export function isForexDataSource(value: unknown): value is ForexDataSource {
  return value === "gate" || value === "mt5" || value === "propr";
}

export function parseForexDataSource(
  raw?: string | null,
  fallback: ForexDataSource = DEFAULT_FOREX_DATA_SOURCE,
): ForexDataSource {
  if (raw === "mt5") return "mt5";
  if (raw === "propr") return "propr";
  if (raw === "gate") return "gate";
  return fallback;
}

export function dataSourceLabel(source?: ForexDataSource): string {
  if (source === "mt5") return "MetaTrader 5";
  if (source === "propr") return "Propr (Hyperliquid)";
  return "Gate";
}
