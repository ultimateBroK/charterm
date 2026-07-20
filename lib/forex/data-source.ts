/**
 * Market data providers available to the desk / chat tools.
 * - dukascopy: free bank historical OHLC (default)
 * - gate: Gate.com TradFi CFD public market data
 */
export const FOREX_DATA_SOURCES = ["dukascopy", "gate"] as const;

export type ForexDataSource = (typeof FOREX_DATA_SOURCES)[number];

export const DEFAULT_FOREX_DATA_SOURCE: ForexDataSource = "dukascopy";

export function isForexDataSource(value: unknown): value is ForexDataSource {
  return (
    typeof value === "string" &&
    (FOREX_DATA_SOURCES as readonly string[]).includes(value)
  );
}

export function parseForexDataSource(
  raw?: string | null,
  fallback: ForexDataSource = DEFAULT_FOREX_DATA_SOURCE,
): ForexDataSource {
  if (!raw?.trim()) return fallback;
  const v = raw.trim().toLowerCase();
  if (v === "gate" || v === "gate-tradfi" || v === "tradfi") return "gate";
  if (v === "dukascopy" || v === "duka") return "dukascopy";
  return fallback;
}

export function dataSourceLabel(source: ForexDataSource): string {
  switch (source) {
    case "gate":
      return "Gate TradFi";
    case "dukascopy":
    default:
      return "Dukascopy";
  }
}
