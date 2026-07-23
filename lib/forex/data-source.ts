/**
 * Market data providers available to the desk / chat tools.
 * - dukascopy: free bank historical OHLC
 */
export const FOREX_DATA_SOURCES = ["dukascopy"] as const;

export type ForexDataSource = (typeof FOREX_DATA_SOURCES)[number];

export const DEFAULT_FOREX_DATA_SOURCE: ForexDataSource = "dukascopy";

export function isForexDataSource(value: unknown): value is ForexDataSource {
  return value === "dukascopy";
}

export function parseForexDataSource(
  _raw?: string | null,
  fallback: ForexDataSource = DEFAULT_FOREX_DATA_SOURCE,
): ForexDataSource {
  return fallback;
}

export function dataSourceLabel(_source?: ForexDataSource): string {
  return "Dukascopy";
}
