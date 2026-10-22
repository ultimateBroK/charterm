/**
 * Market data provider — Gate TradFi CFDs only.
 * 662 symbols: metals, forex, commodities, indices.
 * ~5 req/s, no auth required.
 */
export const FOREX_DATA_SOURCES = ["mt5", "gate"] as const;

export type ForexDataSource = (typeof FOREX_DATA_SOURCES)[number];

export const DEFAULT_FOREX_DATA_SOURCE: ForexDataSource = "gate";

export function isForexDataSource(value: unknown): value is ForexDataSource {
  return value === "gate" || value === "mt5";
}

export function parseForexDataSource(
  raw?: string | null,
  fallback: ForexDataSource = DEFAULT_FOREX_DATA_SOURCE,
): ForexDataSource {
  if (raw === "mt5") return "mt5";
  if (raw === "gate") return "gate";
  return fallback;
}

export function dataSourceLabel(source?: ForexDataSource): string {
  if (source === "mt5") return "MetaTrader 5";
  return "Gate";
}
