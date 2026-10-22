export type FormatCurrencyOptions = {
  showSign?: boolean;
  decimals?: number;
  roundWhole?: boolean;
  currencySymbol?: string;
};

/**
 * Universal Currency Formatter for MT5 PnL, Balances, and Risk Calculations.
 */
export function formatCurrency(val: number, options?: FormatCurrencyOptions): string {
  if (isNaN(val) || !isFinite(val)) return "$0.00";
  const isNegative = val < 0;
  const absVal = Math.abs(val);
  const symbol = options?.currencySymbol ?? "$";

  if (options?.roundWhole) {
    const formatted = Math.round(absVal).toLocaleString("en-US");
    if (isNegative) return `-${symbol}${formatted}`;
    if (options?.showSign && val > 0) return `+${symbol}${formatted}`;
    return `${symbol}${formatted}`;
  }

  const decimals = options?.decimals ?? 2;
  const formatted = absVal.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  if (isNegative) return `-${symbol}${formatted}`;
  if (options?.showSign && val > 0) return `+${symbol}${formatted}`;
  return `${symbol}${formatted}`;
}
