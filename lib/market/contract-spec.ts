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

  if (sym.includes("XAU") || sym.includes("GOLD")) {
    return {
      category: "gold",
      lotMultiplier: 100,
      lotUnitLabel: "lots (100 oz)",
      defaultPrice: 2650,
      defaultSpread: 0.25,
    };
  }

  if (sym.includes("BTC")) {
    return {
      category: "crypto",
      lotMultiplier: 1,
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

  const fxCurrencies = ["EUR", "GBP", "AUD", "NZD", "USD", "CAD", "CHF", "JPY"];
  const isFx =
    fxCurrencies.some((c) => sym.startsWith(c)) &&
    fxCurrencies.some((c) => sym.endsWith(c)) &&
    sym.length === 6;

  if (isFx) {
    const isJpy = sym.endsWith("JPY");
    return {
      category: "forex",
      lotMultiplier: 100_000,
      lotUnitLabel: "lots (100k)",
      defaultPrice: isJpy ? 155.0 : 1.085,
      defaultSpread: isJpy ? 0.015 : 0.00015,
    };
  }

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
