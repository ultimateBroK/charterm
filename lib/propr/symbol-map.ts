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
  aliases?: readonly string[];
  category: ProprAssetCategory;
  minQuantity: number;
  qtyStep: number;
  priceDecimals: number;
  /** False when currently blacklisted in propr.xyz/api/universe/config (kept for historical/symbol resolution). */
  proprListed?: boolean;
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
    asset: "xyz:EUR",
    base: "EUR",
    quote: "USDC",
    label: "Euro (EUR/USD)",
    chartermSymbol: "EURUSD",
    category: "fx",
    minQuantity: 10,
    qtyStep: 1,
    priceDecimals: 5,
    proprListed: false,
  },
  {
    asset: "xyz:GBP",
    base: "GBP",
    quote: "USDC",
    label: "British Pound (GBP/USD)",
    chartermSymbol: "GBPUSD",
    category: "fx",
    minQuantity: 10,
    qtyStep: 1,
    priceDecimals: 5,
    proprListed: false,
  },
  {
    asset: "xyz:JPY",
    base: "JPY",
    quote: "USDC",
    label: "USD / JPY",
    chartermSymbol: "USDJPY",
    category: "fx",
    minQuantity: 10,
    qtyStep: 1,
    priceDecimals: 3,
    proprListed: false,
  },
  {
    asset: "xyz:DXY",
    base: "DXY",
    quote: "USDC",
    label: "US Dollar Index (DXY)",
    chartermSymbol: "USIDX",
    aliases: ["DXY"],
    category: "index",
    minQuantity: 0.1,
    qtyStep: 0.01,
    priceDecimals: 3,
    proprListed: false,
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
    asset: "xyz:PLATINUM",
    base: "PLATINUM",
    quote: "USDC",
    label: "Platinum (XPT/USD)",
    chartermSymbol: "XPTUSD",
    category: "commodity",
    minQuantity: 0.01,
    qtyStep: 0.01,
    priceDecimals: 2,
    proprListed: false,
  },
  {
    asset: "xyz:PALLADIUM",
    base: "PALLADIUM",
    quote: "USDC",
    label: "Palladium (XPD/USD)",
    chartermSymbol: "XPDUSD",
    category: "commodity",
    minQuantity: 0.01,
    qtyStep: 0.01,
    priceDecimals: 2,
    proprListed: false,
  },
  {
    asset: "xyz:COPPER",
    base: "COPPER",
    quote: "USDC",
    label: "Copper (XCU/USD)",
    chartermSymbol: "XCU",
    category: "commodity",
    minQuantity: 1,
    qtyStep: 0.1,
    priceDecimals: 4,
  },
  {
    asset: "xyz:ALUMINIUM",
    base: "ALUMINIUM",
    quote: "USDC",
    label: "Aluminium (XAL/USD)",
    chartermSymbol: "XAL",
    category: "commodity",
    minQuantity: 1,
    qtyStep: 0.1,
    priceDecimals: 2,
    proprListed: false,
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
    label: "S&P 500 (US500)",
    chartermSymbol: "US500",
    aliases: ["SPX500"],
    category: "index",
    minQuantity: 0.01,
    qtyStep: 0.01,
    priceDecimals: 2,
  },
  {
    asset: "xyz:JP225",
    base: "JP225",
    quote: "USDC",
    label: "Nikkei 225 (JPN225)",
    chartermSymbol: "JPN225",
    aliases: ["JP225"],
    category: "index",
    minQuantity: 0.01,
    qtyStep: 0.01,
    priceDecimals: 2,
    proprListed: false,
  },
  {
    asset: "xyz:KR200",
    base: "KR200",
    quote: "USDC",
    label: "KOSPI 200 (KR200)",
    chartermSymbol: "KR200",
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
    asset: "xyz:NATGAS",
    base: "NATGAS",
    quote: "USDC",
    label: "Natural Gas (NG)",
    chartermSymbol: "NG",
    aliases: ["NATGAS"],
    category: "commodity",
    minQuantity: 1,
    qtyStep: 0.1,
    priceDecimals: 3,
    proprListed: false,
  },
  {
    asset: "xyz:WHEAT",
    base: "WHEAT",
    quote: "USDC",
    label: "Wheat",
    chartermSymbol: "WHEAT",
    category: "commodity",
    minQuantity: 1,
    qtyStep: 0.1,
    priceDecimals: 2,
    proprListed: false,
  },
  {
    asset: "xyz:NVDA",
    base: "NVDA",
    quote: "USDC",
    label: "NVIDIA (NVDA)",
    chartermSymbol: "NVDA",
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
    chartermSymbol: "TSLA",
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
    chartermSymbol: "AAPL",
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
    chartermSymbol: "DOGEUSD",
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
    chartermSymbol: "XRPUSD",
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
    chartermSymbol: "AVAXUSD",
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
    chartermSymbol: "LINKUSD",
    category: "crypto",
    minQuantity: 0.1,
    qtyStep: 0.01,
    priceDecimals: 3,
  },
];

const BY_ASSET = new Map<string, ProprAssetPreset>(
  PROPR_ASSET_PRESETS.map((p) => [p.asset.toUpperCase(), p]),
);

const BY_CHARTERM_SYMBOL = new Map<string, ProprAssetPreset>();
for (const p of PROPR_ASSET_PRESETS) {
  if (p.chartermSymbol) {
    BY_CHARTERM_SYMBOL.set(p.chartermSymbol.toUpperCase(), p);
  }
  if (p.aliases) {
    for (const alias of p.aliases) {
      BY_CHARTERM_SYMBOL.set(alias.toUpperCase(), p);
    }
  }
}

/** Dynamic runtime map populated by scanning Hyperliquid `meta` + `xyz` + Propr WS marks. */
const DYNAMIC_CHARTERM_TO_COIN = new Map<string, string>();
const DYNAMIC_COIN_TO_CHARTERM = new Map<string, string>();

export function registerDynamicProprCoin(chartermSymbol: string, hyperliquidCoin: string): void {
  const cleanSym = chartermSymbol.trim().toUpperCase();
  const cleanCoin = hyperliquidCoin.trim();
  if (!cleanSym || !cleanCoin) return;
  DYNAMIC_CHARTERM_TO_COIN.set(cleanSym, cleanCoin);
  DYNAMIC_CHARTERM_TO_COIN.set(cleanCoin.toUpperCase(), cleanCoin);
  DYNAMIC_COIN_TO_CHARTERM.set(cleanCoin.toUpperCase(), cleanSym);
}

export function clearDynamicProprCoins(): void {
  DYNAMIC_CHARTERM_TO_COIN.clear();
  DYNAMIC_COIN_TO_CHARTERM.clear();
}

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
 * Maps a Charterm symbol (e.g. `XAUUSD`, `EURUSD`, `GBPUSD`, `USDJPY`, `BTCUSD`, `NAS100`)
 * to its exact Hyperliquid/Propr coin name (e.g. `xyz:GOLD`, `xyz:EUR`, `BTC`, `xyz:XYZ100`),
 * or returns null when the symbol is not listed on Propr/Hyperliquid.
 */
export function resolveHyperliquidCoinForChartermSymbol(symbol: string): string | null {
  const trimmed = symbol.trim();
  const upper = trimmed.toUpperCase();
  if (!upper) return null;
  const exact = BY_ASSET.get(upper);
  if (exact) return exact.asset;
  const viaCharterm = BY_CHARTERM_SYMBOL.get(upper);
  if (viaCharterm) return viaCharterm.asset;
  const dynamicHit = DYNAMIC_CHARTERM_TO_COIN.get(upper);
  if (dynamicHit) return dynamicHit;
  const colonIdx = trimmed.indexOf(":");
  if (colonIdx > 0) {
    const prefix = trimmed.slice(0, colonIdx).toLowerCase();
    const ticker = trimmed.slice(colonIdx + 1).toUpperCase();
    if (/^[a-z0-9]{2,12}$/.test(prefix) && /^[A-Z0-9._-]{1,20}$/.test(ticker)) {
      return `${prefix}:${ticker}`;
    }
  }
  return null;
}

export function isProprSupportedSymbol(symbol: string): boolean {
  return resolveHyperliquidCoinForChartermSymbol(symbol) !== null;
}

export function resolveChartermSymbolForHyperliquidCoin(coin: string): string {
  const trimmed = coin.trim();
  const upper = trimmed.toUpperCase();
  const exact = BY_ASSET.get(upper);
  if (exact) return exact.chartermSymbol ?? exact.base;
  const dynamicHit = DYNAMIC_COIN_TO_CHARTERM.get(upper);
  if (dynamicHit) return dynamicHit;
  if (trimmed.includes(":")) {
    const [prefix, ticker] = trimmed.split(":", 2);
    if (prefix?.toLowerCase() === "xyz" && ticker) {
      return ticker.toUpperCase();
    }
    return `${prefix!.toLowerCase()}:${(ticker || "").toUpperCase()}`;
  }
  return `${upper}USD`;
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
