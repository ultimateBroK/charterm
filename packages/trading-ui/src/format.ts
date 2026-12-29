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
  return formatUsd(val, { decimals: Math.abs(val) >= 100 ? 0 : precision,
    locale: "en-US", useGrouping: false, sign: "exceptZero" });
}

export function formatPrice(val: number, decimals: number): string {
  if (!Number.isFinite(val) || val <= 0) return "—";
  return val.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}
