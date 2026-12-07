import { resolveProprAsset } from "./symbol-map";

/**
 * Returns true when the active account or provider originates from Propr (Hyperliquid).
 */
export function isProprAccount(
  account?: { broker?: string | null; comment?: string | null } | null,
  providerOrSource?: string | null,
): boolean {
  if (providerOrSource && providerOrSource.toLowerCase().includes("propr")) {
    return true;
  }
  if (account?.broker && account.broker.toLowerCase().includes("propr")) {
    return true;
  }
  if (account?.comment && account.comment.toLowerCase().startsWith("propr ")) {
    return true;
  }
  return false;
}

/**
 * Formats a Propr base-asset quantity without padding unnecessary trailing zeroes
 * (e.g. `1` -> `"1"`, `1.2` -> `"1.2"`, `10.614` -> `"10.614"`).
 */
export function formatProprQuantity(qty: number, maxDecimals = 4): string {
  if (!Number.isFinite(qty) || qty === 0) return "0";
  const safeMax = Math.min(8, Math.max(0, Math.round(maxDecimals)));
  const fixed = qty.toFixed(safeMax);
  return fixed.replace(/\.?0+$/, "") || "0";
}

/**
 * Resolves the underlying Propr base unit (e.g. `XAUUSD` -> `GOLD`, `BTCUSD` -> `BTC`).
 */
export function getProprBaseUnit(symbol: string): string {
  return resolveProprAsset(symbol).base;
}

/**
 * Formats a single trade or position volume according to the active venue:
 * - Propr: base asset quantity + base ticker (e.g. `1 GOLD`, `0.05 BTC`)
 * - MT5 / generic FX: fixed-decimal lots (`1.00L` / `1.00 Lot` / `1.00 lots`)
 */
export function formatTradeVolume(
  volume: number,
  symbol: string,
  isPropr: boolean,
  nonProprUnit: "L" | "Lot" | "lot" | "lots" | "none" = "L",
): string {
  const safeVol = Number.isFinite(volume) ? volume : 0;
  if (isPropr) {
    const unit = getProprBaseUnit(symbol);
    return `${formatProprQuantity(safeVol)} ${unit}`.trim();
  }
  const numStr = safeVol.toFixed(2);
  if (nonProprUnit === "none") return numStr;
  if (nonProprUnit === "L") return `${numStr}L`;
  return `${numStr} ${nonProprUnit}`;
}

/**
 * Summarizes an aggregate volume across a collection of positions or trades.
 * For Propr accounts, uses the shared base unit when all items trade the same asset
 * (e.g. `2.5 GOLD`) or `"units"` when heterogeneous, avoiding `"L"` / `"lots"`.
 */
export function summarizeVenueVolume(
  items: ReadonlyArray<{ symbol: string; volume: number }>,
  isPropr: boolean,
  fallbackUnit: "L" | "Lot" | "lots" = "L",
): { valueText: string; unitLabel: string; formatted: string } {
  const total = items.reduce(
    (sum, item) => sum + (Number.isFinite(item.volume) ? item.volume : 0),
    0,
  );
  if (!isPropr) {
    const valueText = total.toFixed(2);
    const formatted = fallbackUnit === "L" ? `${valueText}L` : `${valueText} ${fallbackUnit}`;
    return { valueText, unitLabel: fallbackUnit, formatted };
  }

  const valueText = formatProprQuantity(total);
  if (items.length === 0) {
    return { valueText: "0", unitLabel: "", formatted: "0" };
  }
  const units = new Set(items.map((item) => getProprBaseUnit(item.symbol)));
  if (units.size === 1) {
    const [onlyUnit] = Array.from(units);
    return { valueText, unitLabel: onlyUnit!, formatted: `${valueText} ${onlyUnit}` };
  }
  return { valueText, unitLabel: "units", formatted: `${valueText} units` };
}
