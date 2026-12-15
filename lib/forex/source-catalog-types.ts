import type { ForexDataSource } from "./data-source";
import {
  FOREX_PAIRS,
  classifySymbol,
  type AssetClass,
} from "./instruments";
import { PROPR_ASSET_PRESETS } from "@/lib/propr/symbol-map";

export const SOURCE_ASSET_CLASS_ORDER: readonly AssetClass[] = [
  "metal",
  "forex",
  "index",
  "commodity",
  "equity",
  "crypto",
];

export interface SourceSymbolItem {
  symbol: string;
  providerSymbol: string;
  label: string;
  assetClass: AssetClass;
  decimals: number;
  source: ForexDataSource;
  marketType?: "tradfi" | "spot" | "perp" | "hip3" | "mt5";
  hasLiveWs?: boolean;
  iconUrl?: string;
}

export interface SourceCatalogResponse {
  source: ForexDataSource;
  total: number;
  countsByClass: Record<AssetClass, number>;
  symbols: SourceSymbolItem[];
  scannedAt: string;
  cached: boolean;
  fallback?: boolean;
}

const METAL_XYZ_ASSETS = new Set([
  "xyz:GOLD",
  "xyz:SILVER",
  "xyz:PLATINUM",
  "xyz:PALLADIUM",
  "xyz:COPPER",
  "xyz:ALUMINIUM",
]);

const FALLBACK_PRIORITY: Record<string, number> = {
  XAUUSD: 1,
  XAGUSD: 2,
  XPTUSD: 3,
  XPDUSD: 4,
  XCU: 5,
  EURUSD: 1,
  GBPUSD: 2,
  USDJPY: 3,
  USDCHF: 4,
  AUDUSD: 5,
  USDCAD: 6,
  NZDUSD: 7,
  NAS100: 1,
  US500: 2,
  US30: 3,
  GER40: 4,
  UK100: 5,
  JPN225: 6,
  USIDX: 7,
  XTIUSD: 1,
  XBRUSD: 2,
  NG: 3,
  NVDA: 1,
  TSLA: 2,
  AAPL: 3,
  BTCUSD: 1,
  ETHUSD: 2,
  SOLUSD: 3,
  XRPUSD: 4,
  DOGEUSD: 5,
};

function sortFallback(items: SourceSymbolItem[]): SourceSymbolItem[] {
  const rank = new Map<AssetClass, number>(
    SOURCE_ASSET_CLASS_ORDER.map((c, i) => [c, i]),
  );
  return [...items].sort((a, b) => {
    const ra = rank.get(a.assetClass) ?? 99;
    const rb = rank.get(b.assetClass) ?? 99;
    if (ra !== rb) return ra - rb;
    const pa = FALLBACK_PRIORITY[a.symbol] ?? 9999;
    const pb = FALLBACK_PRIORITY[b.symbol] ?? 9999;
    if (pa !== pb) return pa - pb;
    return a.symbol.localeCompare(b.symbol);
  });
}

export function buildCountsByClass(
  items: readonly SourceSymbolItem[],
): Record<AssetClass, number> {
  const counts: Record<AssetClass, number> = {
    metal: 0,
    forex: 0,
    index: 0,
    commodity: 0,
    equity: 0,
    crypto: 0,
  };
  for (const item of items) {
    counts[item.assetClass] = (counts[item.assetClass] ?? 0) + 1;
  }
  return counts;
}

/**
 * Returns the asset ticker as named by the active market data source in continuous format
 * (no underscore separators, e.g. `SOL_USDT` -> `SOLUSDT`).
 * For example, Charterm's canonical `XAUUSD` displays as `GOLD` on Propr (Hyperliquid `xyz:GOLD`)
 * and `XAUUSD` on Gate/MT5; Gate Spot `SOL_USDT` displays as `SOLUSDT` on Gate and `SOL` on Propr.
 */
export function getSourceAssetDisplayName(
  item: Pick<SourceSymbolItem, "symbol" | "providerSymbol" | "source">,
): string {
  const raw = item.providerSymbol?.trim();
  if (!raw) return item.symbol.replace(/_/g, "");
  if (item.source === "propr") {
    if (raw.toLowerCase().startsWith("xyz:")) {
      return raw.slice(4).toUpperCase().replace(/_/g, "");
    }
    return raw.replace(/_/g, "");
  }
  return raw.replace(/_/g, "");
}

/**
 * Resolves the display name of a canonical Charterm symbol for a given data source.
 */
export function resolveDisplaySymbolForSource(
  canonicalSymbol: string,
  source: ForexDataSource,
  catalogSymbols?: readonly SourceSymbolItem[],
): string {
  const upper = canonicalSymbol.trim().toUpperCase();
  if (!upper) return canonicalSymbol;

  const hit = catalogSymbols?.find(
    (item) =>
      item.symbol.toUpperCase() === upper ||
      item.providerSymbol.toUpperCase() === upper,
  );
  if (hit) {
    return getSourceAssetDisplayName(hit);
  }

  if (source === "propr") {
    const preset = PROPR_ASSET_PRESETS.find(
      (p) =>
        p.chartermSymbol?.toUpperCase() === upper ||
        p.asset.toUpperCase() === upper ||
        p.base.toUpperCase() === upper ||
        p.aliases?.some((a) => a.toUpperCase() === upper),
    );
    if (preset) return preset.base;
  }

  return canonicalSymbol;
}

/**
 * Client-safe instant fallback catalog before `/api/desk/symbols` responds.
 */
export function getStaticFallbackSymbols(source: ForexDataSource): SourceSymbolItem[] {
  if (source === "propr") {
    const items: SourceSymbolItem[] = PROPR_ASSET_PRESETS.filter(
      (p) => p.proprListed !== false,
    ).map((p) => {
      const assetClass: AssetClass =
        p.category === "fx"
          ? "forex"
          : p.category === "index"
            ? "index"
            : p.category === "commodity"
              ? METAL_XYZ_ASSETS.has(p.asset)
                ? "metal"
                : "commodity"
              : p.category === "equity"
                ? "equity"
                : "crypto";
      return {
        symbol: p.chartermSymbol ?? p.base,
        providerSymbol: p.asset,
        label: p.label,
        assetClass,
        decimals: p.priceDecimals,
        source: "propr",
        marketType: p.asset.includes(":") ? "hip3" : "perp",
      };
    });
    return sortFallback(items);
  }

  const items: SourceSymbolItem[] = Object.values(FOREX_PAIRS).map((pair) => {
    const cls = classifySymbol(pair.symbol);
    return {
      symbol: pair.symbol,
      providerSymbol:
        source === "gate" && cls.isCrypto
          ? `${pair.symbol.replace(/USD$/, "")}_USDT`
          : pair.symbol,
      label: pair.label,
      assetClass: cls.assetClass,
      decimals: pair.decimals,
      source,
      marketType: source === "mt5" ? "mt5" : cls.isCrypto ? "spot" : "tradfi",
    };
  });
  return sortFallback(items);
}
