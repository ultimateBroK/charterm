import type { ProprLeverageLimits } from "./types";

export type ProprAssetCategory =
  | "crypto"
  | "commodity"
  | "index"
  | "equity"
  | "fx";

export interface ProprAssetPreset {
  asset: string;
  base: string;
  quote: string;
  label: string;
  chartermSymbol?: string;
  category: ProprAssetCategory;
  minQuantity: number;
  qtyStep: number;
  priceDecimals: number;
}

export const PROPR_ASSET_PRESETS: readonly ProprAssetPreset[] = [
  {
    asset: "xyz:GOLD",
    base: "GOLD",
    quote: "USDC",
    label: "Gold (XAU/USDC)",
    chartermSymbol: "XAUUSD",
    category: "commodity",
    minQuantity: 0.01,
    qtyStep: 0.001,
    priceDecimals: 2,
  },
  {
    asset: "xyz:SILVER",
    base: "SILVER",
    quote: "USDC",
    label: "Silver (XAG/USDC)",
    chartermSymbol: "XAGUSD",
    category: "commodity",
    minQuantity: 0.1,
    qtyStep: 0.01,
    priceDecimals: 3,
  },
  {
    asset: "BTC",
    base: "BTC",
    quote: "USDC",
    label: "Bitcoin (BTC/USDC)",
    chartermSymbol: "BTCUSD",
    category: "crypto",
    minQuantity: 0.001,
    qtyStep: 0.001,
    priceDecimals: 1,
  },
  {
    asset: "ETH",
    base: "ETH",
    quote: "USDC",
    label: "Ethereum (ETH/USDC)",
    chartermSymbol: "ETHUSD",
    category: "crypto",
    minQuantity: 0.01,
    qtyStep: 0.001,
    priceDecimals: 2,
  },
  {
    asset: "SOL",
    base: "SOL",
    quote: "USDC",
    label: "Solana (SOL/USDC)",
    chartermSymbol: "SOLUSD",
    category: "crypto",
    minQuantity: 0.1,
    qtyStep: 0.01,
    priceDecimals: 2,
  },
  {
    asset: "xyz:XYZ100",
    base: "XYZ100",
    quote: "USDC",
    label: "Nasdaq 100 (NAS100)",
    chartermSymbol: "NAS100",
    category: "index",
    minQuantity: 0.01,
    qtyStep: 0.01,
    priceDecimals: 2,
  },
  {
    asset: "xyz:SP500",
    base: "SP500",
    quote: "USDC",
    label: "S&P 500 (SPX500)",
    chartermSymbol: "SPX500",
    category: "index",
    minQuantity: 0.01,
    qtyStep: 0.01,
    priceDecimals: 2,
  },
  {
    asset: "xyz:CL",
    base: "CL",
    quote: "USDC",
    label: "WTI Crude Oil (XTIUSD)",
    chartermSymbol: "XTIUSD",
    category: "commodity",
    minQuantity: 0.1,
    qtyStep: 0.01,
    priceDecimals: 2,
  },
  {
    asset: "xyz:BRENTOIL",
    base: "BRENTOIL",
    quote: "USDC",
    label: "Brent Crude Oil (XBRUSD)",
    chartermSymbol: "XBRUSD",
    category: "commodity",
    minQuantity: 0.1,
    qtyStep: 0.01,
    priceDecimals: 2,
  },
  {
    asset: "xyz:NVDA",
    base: "NVDA",
    quote: "USDC",
    label: "NVIDIA (NVDA)",
    category: "equity",
    minQuantity: 0.1,
    qtyStep: 0.01,
    priceDecimals: 2,
  },
  {
    asset: "xyz:TSLA",
    base: "TSLA",
    quote: "USDC",
    label: "Tesla (TSLA)",
    category: "equity",
    minQuantity: 0.1,
    qtyStep: 0.01,
    priceDecimals: 2,
  },
  {
    asset: "xyz:AAPL",
    base: "AAPL",
    quote: "USDC",
    label: "Apple (AAPL)",
    category: "equity",
    minQuantity: 0.1,
    qtyStep: 0.01,
    priceDecimals: 2,
  },
  {
    asset: "DOGE",
    base: "DOGE",
    quote: "USDC",
    label: "Dogecoin (DOGE/USDC)",
    category: "crypto",
    minQuantity: 1,
    qtyStep: 1,
    priceDecimals: 5,
  },
  {
    asset: "XRP",
    base: "XRP",
    quote: "USDC",
    label: "XRP (XRP/USDC)",
    category: "crypto",
    minQuantity: 1,
    qtyStep: 1,
    priceDecimals: 4,
  },
  {
    asset: "AVAX",
    base: "AVAX",
    quote: "USDC",
    label: "Avalanche (AVAX/USDC)",
    category: "crypto",
    minQuantity: 0.1,
    qtyStep: 0.01,
    priceDecimals: 2,
  },
  {
    asset: "LINK",
    base: "LINK",
    quote: "USDC",
    label: "Chainlink (LINK/USDC)",
    category: "crypto",
    minQuantity: 0.1,
    qtyStep: 0.01,
    priceDecimals: 3,
  },
];

const BY_ASSET = new Map<string, ProprAssetPreset>(
  PROPR_ASSET_PRESETS.map((p) => [p.asset.toUpperCase(), p]),
);

const BY_CHARTERM_SYMBOL = new Map<string, ProprAssetPreset>(
  PROPR_ASSET_PRESETS.filter((p) => Boolean(p.chartermSymbol)).map((p) => [
    p.chartermSymbol!.toUpperCase(),
    p,
  ]),
);

/**
 * Resolves either a Propr/Hyperliquid asset identifier (e.g. `xyz:GOLD`, `BTC`)
 * or a Charterm symbol (e.g. `XAUUSD`, `BTCUSD`, `NAS100`) to normalized Propr order fields.
 */
export function resolveProprAsset(rawInput: string): ProprAssetPreset {
  const trimmed = rawInput.trim();
  const upper = trimmed.toUpperCase();

  const exact = BY_ASSET.get(upper);
  if (exact) return exact;

  const viaCharterm = BY_CHARTERM_SYMBOL.get(upper);
  if (viaCharterm) return viaCharterm;

  // Handle custom HIP-3 syntax `xyz:FOO` or standard crypto symbol
  if (trimmed.includes(":")) {
    const [prefix, ticker] = trimmed.split(":", 2);
    const cleanTicker = (ticker || trimmed).toUpperCase();
    return {
      asset: `${prefix!.toLowerCase()}:${cleanTicker}`,
      base: cleanTicker,
      quote: "USDC",
      label: `${cleanTicker} (${prefix!.toLowerCase()})`,
      category: "equity",
      minQuantity: 0.01,
      qtyStep: 0.01,
      priceDecimals: 2,
    };
  }

  const cleanBase = upper.replace(/(USD|USDC|USDT)$/, "") || upper;
  return {
    asset: cleanBase,
    base: cleanBase,
    quote: "USDC",
    label: `${cleanBase}/USDC`,
    category: "crypto",
    minQuantity: 0.001,
    qtyStep: 0.001,
    priceDecimals: 2,
  };
}

/**
 * Resolves the effective max leverage for a Propr asset using `/leverage-limits/effective`.
 */
export function resolveMaxLeverage(
  asset: string,
  limits: ProprLeverageLimits | null | undefined,
): number {
  const meta = resolveProprAsset(asset);
  if (!limits) return 2;

  const override =
    limits.overrides?.[meta.asset] ??
    limits.overrides?.[asset] ??
    limits.overrides?.[meta.base];
  if (typeof override === "number" && Number.isFinite(override) && override > 0) {
    return override;
  }

  const categoryDefault = limits.defaults?.[meta.category];
  if (
    typeof categoryDefault === "number" &&
    Number.isFinite(categoryDefault) &&
    categoryDefault > 0
  ) {
    return categoryDefault;
  }

  return typeof limits.defaultMax === "number" && limits.defaultMax > 0
    ? limits.defaultMax
    : 2;
}
