export interface UsdOptions {
  decimals?: number;
  locale?: string;
  useGrouping?: boolean;
  sign?: "absolute" | "auto" | "always" | "exceptZero";
}

export function formatUsd(val: number, options: number | UsdOptions = 2): string {
  const { decimals = 2, locale, useGrouping = true, sign = "absolute" } =
    typeof options === "number" ? { decimals: options } : options;
  const safe = Number.isFinite(val) ? val : 0;
  const magnitude = Math.abs(safe);
  const roundedZero = magnitude < 0.5 * 10 ** -decimals;
  const prefix = sign === "absolute" || (roundedZero && sign !== "always")
    ? "" : safe < 0 && !roundedZero ? "-" : sign === "auto" ? "" : "+";
  return prefix + "$" + magnitude.toLocaleString(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping,
  });
}

export function formatSignedUsd(val: number, decimals = 2): string {
  return formatUsd(val, { decimals, sign: "exceptZero" });
}

export function formatCompactSignedUsd(val: number, precision = 1): string {
  const safe = Number.isFinite(val) ? val : 0;
  const abs = Math.abs(safe);
  const sign = Math.abs(safe) < 0.005 ? "" : safe > 0 ? "+" : "-";
  if (abs >= 1e12) return `${sign}$${(abs / 1e12).toFixed(abs >= 1e13 ? 1 : 2)}T`;
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(abs >= 1e10 ? 1 : 2)}B`;
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(abs >= 1e7 ? 1 : 2)}M`;
  return formatUsd(safe, {
    decimals: abs >= 100 ? 0 : precision,
    locale: "en-US",
    useGrouping: true,
    sign: "exceptZero",
  });
}

export function formatCompactUsdCell(val: number, currencySymbol = "$"): string {
  const safe = Number.isFinite(val) ? val : 0;
  const abs = Math.abs(safe);
  const sign = safe > 0.005 ? "+" : safe < -0.005 ? "-" : "";
  if (abs >= 1e12) return `${sign}${currencySymbol}${(abs / 1e12).toFixed(abs >= 1e13 ? 1 : 2)}T`;
  if (abs >= 1e9) return `${sign}${currencySymbol}${(abs / 1e9).toFixed(abs >= 1e10 ? 1 : 2)}B`;
  if (abs >= 1e6) return `${sign}${currencySymbol}${(abs / 1e6).toFixed(abs >= 1e7 ? 1 : 2)}M`;
  if (abs >= 1e3) return `${sign}${currencySymbol}${(abs / 1e3).toFixed(abs >= 1e5 ? 0 : 1)}k`;
  if (abs >= 100) return `${sign}${currencySymbol}${Math.round(abs)}`;
  if (abs >= 10) return `${sign}${currencySymbol}${Math.round(abs)}`;
  return `${sign}${currencySymbol}${abs.toFixed(1)}`;
}

export interface UsdAxisTickOptions {
  /** Data span (max - min) used to pick enough decimals so adjacent ticks stay distinct. */
  span?: number;
  /** Target tick count used with span to estimate step size. */
  ticks?: number;
  /** Include "+" on positive ticks. */
  showPlus?: boolean;
  /** Currency symbol prefix. */
  currencySymbol?: string;
}

/**
 * Formats USD chart Y-axis ticks across any magnitude ($0 to $T+) without
 * producing awkward "$10122.98k" labels or duplicated "$10.1M" ticks.
 */
export function formatUsdAxisTick(
  val: number,
  options: UsdAxisTickOptions = {},
): string {
  const { span, ticks = 4, showPlus = false, currencySymbol = "$" } = options;
  const safe = Number.isFinite(val) ? val : 0;
  if (Math.abs(safe) < 0.005) return `${currencySymbol}0`;

  const abs = Math.abs(safe);
  const sign = safe < 0 ? "-" : showPlus ? "+" : "";

  let unit = 1;
  let suffix = "";
  if (abs >= 1e12) {
    unit = 1e12;
    suffix = "T";
  } else if (abs >= 1e9) {
    unit = 1e9;
    suffix = "B";
  } else if (abs >= 1e6) {
    unit = 1e6;
    suffix = "M";
  } else if (abs >= 1e3) {
    unit = 1e3;
    suffix = "k";
  }

  if (suffix === "") {
    if (span !== undefined && span > 0 && span / Math.max(1, ticks) < 1) {
      return `${sign}${currencySymbol}${abs.toFixed(2)}`;
    }
    return `${sign}${currencySymbol}${Math.round(abs).toLocaleString("en-US")}`;
  }

  const scaled = abs / unit;
  const estimatedStep =
    span !== undefined && Number.isFinite(span) && span > 0
      ? span / Math.max(1, ticks)
      : 0;
  const stepInUnit = estimatedStep / unit;

  // If the delta is too small relative to the unit (e.g. $500 swing on a $10M balance),
  // show the full grouped integer so ticks remain distinct.
  if (estimatedStep > 0 && stepInUnit < 0.005) {
    return `${sign}${currencySymbol}${Math.round(abs).toLocaleString("en-US")}`;
  }

  let decimals = 1;
  if (estimatedStep > 0) {
    if (stepInUnit >= 1) decimals = 0;
    else if (stepInUnit >= 0.1) decimals = 1;
    else decimals = 2;
  } else {
    const rounded1 = Math.round(scaled * 10) / 10;
    decimals = Math.abs(scaled - rounded1) > 0.005 ? 2 : Number.isInteger(rounded1) ? 0 : 1;
  }

  const formatted = scaled.toFixed(decimals);
  // Strip trailing ".0" / ".00" only when no fixed step precision is needed.
  const clean = estimatedStep > 0 ? formatted : formatted.replace(/\.0+$/, "");
  return `${sign}${currencySymbol}${clean}${suffix}`;
}

export function formatPrice(val: number, decimals: number): string {
  if (!Number.isFinite(val) || val <= 0) return "—";
  return val.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatProfitFactor(
  pf: number | undefined,
  trades: number,
  wins: number,
  losses: number,
): string {
  if (trades <= 0) return "—";
  if ((losses === 0 && wins > 0) || (pf ?? 0) >= 99) return "∞";
  return (pf ?? 0).toFixed(2);
}
