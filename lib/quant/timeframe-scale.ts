/**
 * Quantitative Timeframe & Asset Contract Scaling
 *
 * Provides institutional normalization factors for:
 * 1. Annualizing volatility and Sharpe ratio across multiple timeframes (M5 to D1).
 * 2. Contract sizing (100,000 for standard FX lots, 100 oz for Gold, 1 unit for Crypto).
 */

const BARS_PER_YEAR_MAP: Record<string, number> = {
  m1: 252 * 1440, // 362,880
  m5: 252 * 288,  // 72,576
  m15: 252 * 96,  // 24,192
  m30: 252 * 48,  // 12,096
  h1: 252 * 24,   // 6,048
  h4: 252 * 6,    // 1,512
  d1: 252,
  w1: 52,
  mn1: 12,
};

export function getBarsPerYear(timeframe?: string): number {
  if (!timeframe) return 252;
  const tf = timeframe.toLowerCase().trim();
  return BARS_PER_YEAR_MAP[tf] ?? 252;
}

export type AssetCategory = "forex" | "gold" | "crypto" | "index" | "other";

export interface AssetContractSpec {
  category: AssetCategory;
  lotMultiplier: number;
  lotUnitLabel: string;
  defaultPrice: number;
  defaultSpread: number;
}

export function getAssetContractSpec(symbol?: string): AssetContractSpec {
  if (!symbol) {
    return {
      category: "other",
      lotMultiplier: 100,
      lotUnitLabel: "lots",
      defaultPrice: 2000,
      defaultSpread: 0.2,
    };
  }

  const sym = symbol.toUpperCase().trim();

  // Gold & Precious Metals
  if (sym.includes("XAU") || sym.includes("GOLD")) {
    return {
      category: "gold",
      lotMultiplier: 100, // 100 troy oz per lot
      lotUnitLabel: "lots (100 oz)",
      defaultPrice: 2650,
      defaultSpread: 0.25,
    };
  }

  // Crypto Assets
  if (sym.includes("BTC")) {
    return {
      category: "crypto",
      lotMultiplier: 1, // 1 BTC per contract
      lotUnitLabel: "BTC",
      defaultPrice: 90000,
      defaultSpread: 5.0,
    };
  }
  if (sym.includes("ETH")) {
    return {
      category: "crypto",
      lotMultiplier: 1,
      lotUnitLabel: "ETH",
      defaultPrice: 3200,
      defaultSpread: 0.5,
    };
  }
  if (sym.includes("SOL")) {
    return {
      category: "crypto",
      lotMultiplier: 1,
      lotUnitLabel: "SOL",
      defaultPrice: 180,
      defaultSpread: 0.05,
    };
  }

  // Standard Forex Pairs (EURUSD, GBPUSD, USDJPY, AUDUSD, etc.)
  const fxCurrencies = ["EUR", "GBP", "AUD", "NZD", "USD", "CAD", "CHF", "JPY"];
  const isFx =
    fxCurrencies.some((c) => sym.startsWith(c)) &&
    fxCurrencies.some((c) => sym.endsWith(c)) &&
    sym.length === 6;

  if (isFx) {
    const isJpy = sym.endsWith("JPY");
    return {
      category: "forex",
      lotMultiplier: 100_000, // 100,000 base currency per standard lot
      lotUnitLabel: "lots (100k)",
      defaultPrice: isJpy ? 155.0 : 1.085,
      defaultSpread: isJpy ? 0.015 : 0.00015,
    };
  }

  // Stock Indices (US30, NAS100, SPX500, etc.)
  if (sym.includes("30") || sym.includes("100") || sym.includes("500") || sym.includes("GER40")) {
    return {
      category: "index",
      lotMultiplier: 1,
      lotUnitLabel: "contracts",
      defaultPrice: 5000,
      defaultSpread: 0.5,
    };
  }

  return {
    category: "other",
    lotMultiplier: 100,
    lotUnitLabel: "lots",
    defaultPrice: 2000,
    defaultSpread: 0.2,
  };
}
