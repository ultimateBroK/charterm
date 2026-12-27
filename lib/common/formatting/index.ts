import {
  getPipSize,
  getPipMultiplier,
  calculatePipDifference,
  FOREX_PAIRS,
  resolveForexSymbol,
  getInstrumentMeta,
} from "@/lib/forex/instruments";

export type FormatCurrencyOptions = {
  showSign?: boolean;
  decimals?: number;
  roundWhole?: boolean;
  currencySymbol?: string;
  useGrouping?: boolean;
};

/**
 * Universal Currency Formatter for MT5 PnL, Balances, and Risk Calculations.
 */
export function formatCurrency(
  val: number | null | undefined,
  options?: FormatCurrencyOptions,
): string {
  if (val == null || isNaN(val) || !isFinite(val)) return "$0.00";
  const absVal = Math.abs(val);
  const symbol = options?.currencySymbol ?? "$";
  const useGrouping = options?.useGrouping ?? true;

  if (options?.roundWhole) {
    const rounded = Math.round(absVal);
    const formatted = useGrouping
      ? rounded.toLocaleString("en-US")
      : String(rounded);
    const isZero = rounded === 0;
    const isNegative = val < 0 && !isZero;
    if (isNegative) return `-${symbol}${formatted}`;
    if (options?.showSign && val > 0 && !isZero) return `+${symbol}${formatted}`;
    return `${symbol}${formatted}`;
  }

  const decimals = options?.decimals ?? 2;
  const formatted = useGrouping
    ? absVal.toLocaleString("en-US", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })
    : absVal.toFixed(decimals);

  const isZero = Number(formatted.replace(/,/g, "")) === 0;
  const isNegative = val < 0 && !isZero;

  if (isNegative) return `-${symbol}${formatted}`;
  if (options?.showSign && val > 0 && !isZero) return `+${symbol}${formatted}`;
  return `${symbol}${formatted}`;
}

export interface PipMetrics {
  pipSize: number;
  pipMultiplier: number;
  isGold: boolean;
  unit: "pts" | "pips";
}

/**
 * Extract pip metrics for any symbol (Gold, JPY, Indices, FX).
 */
export function getPipMetrics(symbol: string): PipMetrics {
  const clean = symbol.toUpperCase().replace(/[\s/_-]+/g, "");
  const isGold = clean.includes("XAU") || clean.includes("GOLD");
  const pipSize = getPipSize(symbol);
  const pipMultiplier = getPipMultiplier(symbol);
  const unit = isGold ? "pts" : "pips";
  return { pipSize, pipMultiplier, isGold, unit };
}

/**
 * Format pip or price difference with appropriate unit label.
 */
export function formatPip(
  delta: number,
  symbol: string,
  options?: { decimals?: number; includeUnit?: boolean; showSign?: boolean },
): string {
  const metrics = getPipMetrics(symbol);
  const rawPips = delta * metrics.pipMultiplier;
  const decimals = options?.decimals ?? 1;
  const absVal = Math.abs(rawPips);
  const formattedVal = absVal.toFixed(decimals);
  const sign = rawPips < 0 ? "-" : options?.showSign && rawPips > 0 ? "+" : "";
  const unitSuffix = options?.includeUnit ? ` ${metrics.unit}` : "";
  return `${sign}${formattedVal}${unitSuffix}`;
}

/**
 * Format symbol price with exact forex/commodity decimals (pipette-aware).
 * E.g. EURUSD -> 5 decimals, USDJPY -> 3 decimals, XAUUSD -> 2 decimals.
 */
export function formatSymbolPrice(
  price: number | null | undefined,
  symbol: string,
  fallbackDecimals?: number,
): string {
  if (price == null || isNaN(price) || !isFinite(price)) return "--";

  const resolved = resolveForexSymbol(symbol);
  let decimals: number;

  if (resolved && FOREX_PAIRS[resolved]?.decimals != null) {
    decimals = FOREX_PAIRS[resolved].decimals;
  } else if (fallbackDecimals != null) {
    decimals = fallbackDecimals;
  } else {
    const clean = (symbol || "").toUpperCase().replace(/[\s/_-]+/g, "");
    if (price > 500) {
      decimals = 2;
    } else if (clean.includes("JPY")) {
      decimals = 3;
    } else {
      decimals = 5;
    }
  }

  return price.toFixed(decimals);
}

/**
 * Format trade execution price (open/close/SL/TP) using the instrument's canonical decimals.
 */
export function formatTradePrice(
  price: number | null | undefined,
  symbol: string,
): string {
  if (price == null || !Number.isFinite(price) || price <= 0) return "—";
  return formatSymbolPrice(price, symbol, getInstrumentMeta(symbol).decimals);
}

/**
 * Format duration in minutes or milliseconds to human string like "2h 15m" or "45m".
 */
export function formatDuration(
  duration: number,
  unit: "m" | "ms" = "m",
): string {
  if (duration == null || isNaN(duration) || duration <= 0) return "0m";
  const totalMins = unit === "ms" ? Math.round(duration / 60000) : Math.round(duration);
  if (totalMins < 60) return `${totalMins}m`;
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

/**
 * Format percentage value.
 */
export function formatPercentage(
  val: number | null | undefined,
  options?: { decimals?: number; showSign?: boolean; includePercent?: boolean },
): string {
  if (val == null || isNaN(val) || !isFinite(val)) return "0.00%";
  const decimals = options?.decimals ?? 2;
  const isNegative = val < 0;
  const absVal = Math.abs(val);
  const formatted = absVal.toFixed(decimals);
  const percentSign = options?.includePercent !== false ? "%" : "";
  if (isNegative) return `-${formatted}${percentSign}`;
  if (options?.showSign && val > 0) return `+${formatted}${percentSign}`;
  return `${formatted}${percentSign}`;
}

/** Canonical finite number formatter with en-US grouping and fixed decimals. */
export function formatUiNumber(
  value: number | null | undefined,
  decimals?: number,
): string {
  if (value == null || !Number.isFinite(value)) return "—";
  if (decimals == null) {
    return value.toLocaleString("en-US");
  }
  return value.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/** Canonical percent formatter with optional leading plus sign on positive values. */
export function formatUiPercent(
  value: number | null | undefined,
  decimals = 2,
  showSign = false,
): string {
  if (value == null || !Number.isFinite(value)) return "—";
  const rounded = Number(value.toFixed(decimals));
  const formatted = Math.abs(rounded).toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  if (rounded < 0) return `-${formatted}%`;
  if (showSign && rounded > 0) return `+${formatted}%`;
  return `${formatted}%`;
}

// Re-export time formatters for centralized formatting import
export {
  formatTimePair,
  formatDateTimePair,
  formatEventTimePair,
  formatEventTimeShortPair,
  formatFullDateTime,
  formatFullDateTimePair,
  formatFullDateTimeParts,
  formatDateTimeSeparated,
  formatDateTimeRange,
  formatDualZoneDateTime,
  formatUiDate,
  formatUiDateTime,
  groupByDateAndTime,
  formatTimePairLine,
  formatInZone,
  TZ_UTC,
  TZ_UTC7,
  LABEL_UTC,
  LABEL_UTC7,
  type DateTimeParts,
  type DualZoneDateTimeParts,
  type DateTimeSlotGroup,
  type DateGroup,
} from "@/lib/time/display";
