import type { ForexDataSource } from "./data-source";
import {
  FOREX_PAIRS,
  classifySymbol,
  fromGateSpotPair,
  inferDecimalsForSymbol,
  isExplicitCryptoSymbol,
  registerDynamicInstruments,
  type AssetClass,
  type DynamicInstrumentMeta,
} from "./instruments";
import {
  PROPR_ASSET_PRESETS,
  registerDynamicProprCoin,
} from "@/lib/propr/symbol-map";
import { getProprWsHub } from "@/lib/propr/ws-hub";
import { isMt5Connected } from "@/lib/mt5/runtime-config";
import { getMt5MarketWatchSymbols } from "@/lib/mt5/market-stream";

import {
  SOURCE_ASSET_CLASS_ORDER,
  buildCountsByClass,
  getStaticFallbackSymbols,
  type SourceCatalogResponse,
  type SourceSymbolItem,
} from "./source-catalog-types";
export {
  SOURCE_ASSET_CLASS_ORDER,
  buildCountsByClass,
  getStaticFallbackSymbols,
  type SourceCatalogResponse,
  type SourceSymbolItem,
};

const GATE_TRADFI_SYMBOLS_URL = "https://api.gateio.ws/api/v4/tradfi/symbols";
const GATE_SPOT_TICKERS_URL = "https://api.gateio.ws/api/v4/spot/tickers";
const HYPERLIQUID_INFO_URL = "https://api.hyperliquid.xyz/info";
export const PROPR_UNIVERSE_CONFIG_URL = "https://www.propr.xyz/api/universe/config";
const CATALOG_TTL_MS = 15 * 60_000;
const FETCH_TIMEOUT_MS = 8_000;

export interface GateTradFiSymbolRaw {
  symbol?: string;
  symbol_desc?: string;
  category_id?: number;
  price_precision?: number;
  is_base?: boolean;
  status?: string;
  icon_link?: string;
}

export interface GateSpotTickerRaw {
  currency_pair?: string;
  last?: string | number;
  quote_volume?: string | number;
}

export interface HyperliquidUniverseItemRaw {
  name?: string;
  szDecimals?: number;
  maxLeverage?: number;
  isDelisted?: boolean;
}

export interface ProprUniverseConfigEntryRaw {
  asset?: string;
  status?: string;
}

/**
 * Extracts uppercase asset IDs (e.g. `XYZ:GOLD`, `BTC`, `PARA:DRV`) that are explicitly
 * whitelisted on `https://www.propr.xyz/universe`.
 */
export function parseProprUniverseConfigPayload(
  rawData: readonly ProprUniverseConfigEntryRaw[],
): Set<string> {
  const whitelisted = new Set<string>();
  for (const entry of rawData) {
    if (!entry?.asset) continue;
    if (String(entry.status).toLowerCase() !== "whitelisted") continue;
    whitelisted.add(entry.asset.trim().toUpperCase());
  }
  return whitelisted;
}

const EXCLUDED_STABLECOIN_BASES = new Set([
  "USDC",
  "USDT",
  "FDUSD",
  "USDE",
  "DAI",
  "TUSD",
  "USDD",
  "PYUSD",
  "USD1",
  "USDP",
  "BUSD",
  "EURT",
  "EURC",
  "USDG",
  "RLUSD",
  "GUSD",
  "SUSD",
  "FRAX",
  "CRVUSD",
  "USDS",
]);

const GATE_CATEGORY_TO_ASSET_CLASS: Record<number, AssetClass> = {
  1: "metal",
  2: "equity",
  3: "index",
  4: "forex",
  5: "commodity",
  13: "crypto",
};

const FEATURED_PRIORITY: Record<string, number> = {
  // Metals
  XAUUSD: 1,
  XAGUSD: 2,
  XPTUSD: 3,
  XPDUSD: 4,
  XCU: 5,
  // Forex majors & crosses
  EURUSD: 1,
  GBPUSD: 2,
  USDJPY: 3,
  USDCHF: 4,
  AUDUSD: 5,
  USDCAD: 6,
  NZDUSD: 7,
  EURJPY: 8,
  GBPJPY: 9,
  EURGBP: 10,
  // Indices
  NAS100: 1,
  US500: 2,
  US30: 3,
  GER40: 4,
  UK100: 5,
  JPN225: 6,
  HK50: 7,
  USIDX: 8,
  US2000: 9,
  KR200: 10,
  // Commodities
  XTIUSD: 1,
  XBRUSD: 2,
  NG: 3,
  WHEAT: 4,
  SOYBEAN: 5,
  // Equities
  NVDA: 1,
  TSLA: 2,
  AAPL: 3,
  MSFT: 4,
  AMZN: 5,
  META: 6,
  GOOGL: 7,
  AMD: 8,
  PLTR: 9,
  COIN: 10,
  MSTR: 11,
  AVGO: 12,
  NFLX: 13,
  ORCL: 14,
  MU: 15,
  TSM: 16,
  // Crypto
  BTCUSD: 1,
  ETHUSD: 2,
  SOLUSD: 3,
  XRPUSD: 4,
  HYPEUSD: 5,
  BNBUSD: 6,
  DOGEUSD: 7,
  SUIUSD: 8,
  ADAUSD: 9,
  LINKUSD: 10,
  AVAXUSD: 11,
  LTCUSD: 12,
  NEARUSD: 13,
  UNIUSD: 14,
  AAVEUSD: 15,
};

const XYZ_CANONICAL_OVERRIDES: Record<
  string,
  { symbol: string; label: string; assetClass: AssetClass; decimals: number }
> = {
  "xyz:GOLD": { symbol: "XAUUSD", label: "Gold (XAU/USDC)", assetClass: "metal", decimals: 2 },
  "xyz:SILVER": { symbol: "XAGUSD", label: "Silver (XAG/USDC)", assetClass: "metal", decimals: 3 },
  "xyz:PLATINUM": { symbol: "XPTUSD", label: "Platinum (XPT/USDC)", assetClass: "metal", decimals: 2 },
  "xyz:PALLADIUM": { symbol: "XPDUSD", label: "Palladium (XPD/USDC)", assetClass: "metal", decimals: 2 },
  "xyz:COPPER": { symbol: "XCU", label: "Copper (XCU/USDC)", assetClass: "metal", decimals: 4 },
  "xyz:ALUMINIUM": { symbol: "XAL", label: "Aluminium (XAL/USDC)", assetClass: "metal", decimals: 2 },
  "xyz:EUR": { symbol: "EURUSD", label: "EUR / USD", assetClass: "forex", decimals: 5 },
  "xyz:GBP": { symbol: "GBPUSD", label: "GBP / USD", assetClass: "forex", decimals: 5 },
  "xyz:JPY": { symbol: "USDJPY", label: "USD / JPY", assetClass: "forex", decimals: 3 },
  "xyz:KRW": { symbol: "USDKRW", label: "USD / KRW", assetClass: "forex", decimals: 2 },
  "xyz:DXY": { symbol: "USIDX", label: "US Dollar Index (DXY)", assetClass: "index", decimals: 3 },
  "xyz:XYZ100": { symbol: "NAS100", label: "Nasdaq 100", assetClass: "index", decimals: 2 },
  "xyz:SP500": { symbol: "US500", label: "S&P 500", assetClass: "index", decimals: 2 },
  "xyz:JP225": { symbol: "JPN225", label: "Nikkei 225", assetClass: "index", decimals: 2 },
  "xyz:KR200": { symbol: "KR200", label: "KOSPI 200", assetClass: "index", decimals: 2 },
  "xyz:NIFTY": { symbol: "NIFTY", label: "Nifty 50 Index", assetClass: "index", decimals: 2 },
  "xyz:IBOV": { symbol: "IBOV", label: "Ibovespa Index", assetClass: "index", decimals: 2 },
  "xyz:VIX": { symbol: "VIX", label: "Volatility Index (VIX)", assetClass: "index", decimals: 2 },
  "xyz:CL": { symbol: "XTIUSD", label: "WTI Crude Oil", assetClass: "commodity", decimals: 2 },
  "xyz:BRENTOIL": { symbol: "XBRUSD", label: "Brent Crude Oil", assetClass: "commodity", decimals: 2 },
  "xyz:NATGAS": { symbol: "NG", label: "Natural Gas", assetClass: "commodity", decimals: 3 },
  "xyz:WHEAT": { symbol: "WHEAT", label: "Wheat", assetClass: "commodity", decimals: 2 },
  "xyz:CORN": { symbol: "CORN", label: "Corn", assetClass: "commodity", decimals: 2 },
  "xyz:URANIUM": { symbol: "URANIUM", label: "Uranium", assetClass: "commodity", decimals: 2 },
  "xyz:TTF": { symbol: "TTF", label: "Dutch TTF Natural Gas", assetClass: "commodity", decimals: 2 },
};

const KNOWN_EQUITY_LABELS: Record<string, string> = {
  NVDA: "NVIDIA Corp.",
  TSLA: "Tesla Inc.",
  AAPL: "Apple Inc.",
  MSFT: "Microsoft Corp.",
  AMZN: "Amazon.com Inc.",
  META: "Meta Platforms Inc.",
  GOOGL: "Alphabet Inc.",
  AMD: "AMD Inc.",
  INTC: "Intel Corp.",
  PLTR: "Palantir Technologies",
  COIN: "Coinbase Global",
  MSTR: "MicroStrategy Inc.",
  HOOD: "Robinhood Markets",
  ORCL: "Oracle Corp.",
  NFLX: "Netflix Inc.",
  COST: "Costco Wholesale",
  LLY: "Eli Lilly & Co.",
  TSM: "TSMC (ADR)",
  BABA: "Alibaba Group",
  AVGO: "Broadcom Inc.",
  ASML: "ASML Holding",
  ARM: "Arm Holdings",
  MU: "Micron Technology",
  DELL: "Dell Technologies",
  IBM: "IBM Corp.",
  QCOM: "Qualcomm Inc.",
  MRVL: "Marvell Technology",
  CRWD: "CrowdStrike Holdings",
  PANW: "Palo Alto Networks",
  RKLB: "Rocket Lab",
  SMH: "VanEck Semiconductor ETF",
  XLE: "Energy Select Sector ETF",
  SOXL: "Semiconductor Bull 3x ETF",
  EWY: "iShares MSCI South Korea ETF",
  EWJ: "iShares MSCI Japan ETF",
  EWZ: "iShares MSCI Brazil ETF",
  EWT: "iShares MSCI Taiwan ETF",
  ANT: "Anthropic (Pre-IPO)",
  SPCX: "SpaceX (Pre-IPO)",
};

function inferDecimalsFromPrice(price: number | undefined, fallback = 2): number {
  if (!price || !Number.isFinite(price) || price <= 0) return fallback;
  if (price >= 1000) return 2;
  if (price >= 10) return 2;
  if (price >= 1) return 3;
  if (price >= 0.05) return 4;
  if (price >= 0.001) return 5;
  return 6;
}

function sortCatalogItems(items: SourceSymbolItem[]): SourceSymbolItem[] {
  const classRank = new Map<AssetClass, number>(
    SOURCE_ASSET_CLASS_ORDER.map((c, i) => [c, i]),
  );

  return [...items].sort((a, b) => {
    const ca = classRank.get(a.assetClass) ?? 99;
    const cb = classRank.get(b.assetClass) ?? 99;
    if (ca !== cb) return ca - cb;

    const pa = FEATURED_PRIORITY[a.symbol] ?? 9999;
    const pb = FEATURED_PRIORITY[b.symbol] ?? 9999;
    if (pa !== pb) return pa - pb;

    // On Propr, prioritize instruments with live ~4Hz WS mark stream
    if (Boolean(a.hasLiveWs) !== Boolean(b.hasLiveWs)) {
      return a.hasLiveWs ? -1 : 1;
    }

    return a.symbol.localeCompare(b.symbol);
  });
}

/**
 * Parses Gate TradFi `/api/v4/tradfi/symbols` payload into clean base instruments.
 * Filters out leverage-variant clones (`is_base === false`, e.g. XAUUSD1000, NAS100200).
 */
export function parseGateTradFiSymbolsPayload(
  rawList: readonly GateTradFiSymbolRaw[],
): SourceSymbolItem[] {
  const seen = new Set<string>();
  const out: SourceSymbolItem[] = [];

  for (const row of rawList) {
    if (!row || !row.symbol) continue;
    if (row.is_base === false) continue;

    const sym = String(row.symbol).trim().toUpperCase();
    if (!sym || seen.has(sym)) continue;
    seen.add(sym);

    const explicitCrypto = isExplicitCryptoSymbol(sym);
    const inferred = classifySymbol(sym);
    const catClass =
      typeof row.category_id === "number"
        ? GATE_CATEGORY_TO_ASSET_CLASS[row.category_id]
        : undefined;
    const assetClass: AssetClass =
      catClass && catClass !== "forex"
        ? catClass
        : explicitCrypto
          ? "crypto"
          : inferred.assetClass === "metal" ||
              inferred.assetClass === "commodity" ||
              inferred.assetClass === "index"
            ? inferred.assetClass
            : (catClass ?? inferred.assetClass);
    const precision =
      typeof row.price_precision === "number" &&
      Number.isFinite(row.price_precision) &&
      row.price_precision >= 0 &&
      row.price_precision <= 8
        ? row.price_precision
        : inferDecimalsForSymbol(sym, assetClass);

    const desc = typeof row.symbol_desc === "string" ? row.symbol_desc.trim() : "";
    const pairMeta = sym in FOREX_PAIRS ? FOREX_PAIRS[sym as keyof typeof FOREX_PAIRS] : null;
    const label = pairMeta?.label || desc || sym;
    const iconUrl = typeof row.icon_link === "string" && row.icon_link.startsWith("http")
      ? row.icon_link.trim()
      : undefined;

    out.push({
      symbol: sym,
      providerSymbol: sym,
      label,
      assetClass,
      decimals: precision,
      source: "gate",
      marketType: "tradfi",
      ...(iconUrl ? { iconUrl } : {}),
    });
  }

  return out;
}

/**
 * Parses Gate Spot `/api/v4/spot/tickers` payload into top liquid `*_USDT` crypto pairs.
 */
export function parseGateSpotTickersPayload(
  rawTickers: readonly GateSpotTickerRaw[],
  limit = 100,
): SourceSymbolItem[] {
  const candidates: Array<{
    pair: string;
    base: string;
    symbol: string;
    vol: number;
    last: number;
  }> = [];

  for (const row of rawTickers) {
    const pair = typeof row?.currency_pair === "string" ? row.currency_pair.trim().toUpperCase() : "";
    if (!pair.endsWith("_USDT")) continue;
    const base = pair.slice(0, -5);
    if (!base || EXCLUDED_STABLECOIN_BASES.has(base)) continue;
    // Skip leveraged ETF tokens like BTC3L, ETH5S
    if (/[235][LS]$/.test(base)) continue;
    if (!/^[A-Z0-9]{2,12}$/.test(base)) continue;

    const vol = Number(row.quote_volume ?? 0);
    const last = Number(row.last ?? 0);
    if (!Number.isFinite(vol) || vol <= 0 || !Number.isFinite(last) || last <= 0) continue;

    candidates.push({
      pair,
      base,
      symbol: fromGateSpotPair(pair),
      vol,
      last,
    });
  }

  candidates.sort((a, b) => b.vol - a.vol);
  const top = candidates.slice(0, Math.max(10, limit));

  return top.map((c) => {
    const pairMeta =
      c.symbol in FOREX_PAIRS ? FOREX_PAIRS[c.symbol as keyof typeof FOREX_PAIRS] : null;
    return {
      symbol: c.symbol,
      providerSymbol: c.pair,
      label: pairMeta?.label ?? `${c.base} / USDT`,
      assetClass: "crypto" as const,
      decimals: pairMeta?.decimals ?? inferDecimalsFromPrice(c.last, 2),
      source: "gate" as const,
      marketType: "spot" as const,
      iconUrl: `https://icon.gateimg.com/images/coin_icon/64/${c.base.toLowerCase()}.png`,
    };
  });
}

/**
 * Parses Hyperliquid `meta` + `xyz` HIP-3 universe + optional live Propr WS marks
 * into the full Propr catalog.
 */
export function parseProprHyperliquidCatalog(input: {
  xyzUniverse?: readonly HyperliquidUniverseItemRaw[];
  mainUniverse?: readonly HyperliquidUniverseItemRaw[];
  liveWsMarks?: Record<string, number>;
  /** Optional uppercase asset whitelist from propr.xyz/api/universe/config (`status === "whitelisted"`). */
  whitelistedAssets?: ReadonlySet<string>;
  /** Original casing map from universe config for whitelisted assets not in HL meta (e.g. `para:DRV`). */
  whitelistedRawNames?: ReadonlyMap<string, string>;
}): SourceSymbolItem[] {
  const wsMarks = input.liveWsMarks ?? {};
  const whitelist = input.whitelistedAssets;
  const hasWhitelist = Boolean(whitelist && whitelist.size > 0);
  const seenSymbols = new Set<string>();
  const seenAssetsUpper = new Set<string>();
  const out: SourceSymbolItem[] = [];

  const presetByAsset = new Map(
    PROPR_ASSET_PRESETS.map((p) => [p.asset.toUpperCase(), p]),
  );

  const addItem = (item: SourceSymbolItem) => {
    const key = item.symbol.toUpperCase();
    if (seenSymbols.has(key)) return;
    seenSymbols.add(key);
    seenAssetsUpper.add(item.providerSymbol.toUpperCase());
    out.push({
      ...item,
      iconUrl:
        item.iconUrl ??
        `https://www.propr.xyz/api/asset-icon?asset=${encodeURIComponent(item.providerSymbol)}`,
    });
  };

  // 1. HIP-3 `xyz:*` TradFi & Equity perps
  for (const row of input.xyzUniverse ?? []) {
    if (!row?.name || row.isDelisted) continue;
    const coin = row.name.trim();
    const upperCoin = coin.toUpperCase();
    if (hasWhitelist && !whitelist!.has(upperCoin)) continue;
    const override = XYZ_CANONICAL_OVERRIDES[coin] ?? XYZ_CANONICAL_OVERRIDES[upperCoin];
    const preset = presetByAsset.get(upperCoin);
    const liveMark = wsMarks[coin];
    const hasLiveWs = typeof liveMark === "number" && liveMark > 0;

    if (override) {
      addItem({
        symbol: override.symbol,
        providerSymbol: coin,
        label: override.label,
        assetClass: override.assetClass,
        decimals: override.decimals,
        source: "propr",
        marketType: "hip3",
        hasLiveWs,
      });
      continue;
    }

    const ticker = coin.includes(":") ? coin.split(":", 2)[1]!.toUpperCase() : upperCoin;
    const label = preset?.label ?? KNOWN_EQUITY_LABELS[ticker] ?? `${ticker} (HIP-3)`;
    const decimals =
      preset?.priceDecimals ??
      (hasLiveWs ? inferDecimalsFromPrice(liveMark, 2) : 2);
    const assetClass: AssetClass =
      preset?.category === "fx"
        ? "forex"
        : preset?.category === "index"
          ? "index"
          : preset?.category === "commodity"
            ? "commodity"
            : preset?.category === "crypto"
              ? "crypto"
              : "equity";

    addItem({
      symbol: preset?.chartermSymbol ?? ticker,
      providerSymbol: coin,
      label,
      assetClass,
      decimals,
      source: "propr",
      marketType: "hip3",
      hasLiveWs,
    });
  }

  // 2. Main Hyperliquid Crypto perps
  for (const row of input.mainUniverse ?? []) {
    if (!row?.name || row.isDelisted) continue;
    const coin = row.name.trim();
    const upperCoin = coin.toUpperCase();
    if (hasWhitelist && !whitelist!.has(upperCoin)) continue;
    const preset = presetByAsset.get(upperCoin);
    const liveMark = wsMarks[coin];
    const hasLiveWs = typeof liveMark === "number" && liveMark > 0;
    const chartermSym = preset?.chartermSymbol ?? `${upperCoin}USD`;
    const pairMeta =
      chartermSym in FOREX_PAIRS ? FOREX_PAIRS[chartermSym as keyof typeof FOREX_PAIRS] : null;

    addItem({
      symbol: chartermSym,
      providerSymbol: coin,
      label: preset?.label ?? pairMeta?.label ?? `${coin} / USDC`,
      assetClass: "crypto",
      decimals:
        preset?.priceDecimals ??
        pairMeta?.decimals ??
        (hasLiveWs ? inferDecimalsFromPrice(liveMark, 2) : 2),
      source: "propr",
      marketType: "perp",
      hasLiveWs,
    });
  }

  // 3. Any extra live Propr WS assets from other HIP-3 dexes (e.g. para:DRV)
  for (const [coin, px] of Object.entries(wsMarks)) {
    if (!Number.isFinite(px) || px <= 0) continue;
    if (hasWhitelist && !whitelist!.has(coin.toUpperCase())) continue;
    const colonIdx = coin.indexOf(":");
    if (colonIdx > 0) {
      const prefix = coin.slice(0, colonIdx).toLowerCase();
      const ticker = coin.slice(colonIdx + 1).toUpperCase();
      if (prefix === "xyz") continue; // already handled above
      addItem({
        symbol: `${prefix.toUpperCase()}:${ticker}`,
        providerSymbol: coin,
        label: `${ticker} (${prefix})`,
        assetClass: "equity",
        decimals: inferDecimalsFromPrice(px, 2),
        source: "propr",
        marketType: "hip3",
        hasLiveWs: true,
      });
    } else {
      const sym = `${coin.toUpperCase()}USD`;
      addItem({
        symbol: sym,
        providerSymbol: coin,
        label: `${coin} / USDC`,
        assetClass: "crypto",
        decimals: inferDecimalsFromPrice(px, 2),
        source: "propr",
        marketType: "perp",
        hasLiveWs: true,
      });
    }
  }

  // 4. Any whitelisted Propr assets from other dexes not yet seen via HL meta or WS marks (e.g. para:DRV on cold start)
  if (hasWhitelist) {
    for (const upperAsset of whitelist!) {
      if (seenAssetsUpper.has(upperAsset)) continue;
      const rawCoin = input.whitelistedRawNames?.get(upperAsset) ?? upperAsset;
      const colonIdx = rawCoin.indexOf(":");
      if (colonIdx > 0) {
        const prefix = rawCoin.slice(0, colonIdx).toLowerCase();
        const ticker = rawCoin.slice(colonIdx + 1).toUpperCase();
        if (prefix === "xyz") continue;
        addItem({
          symbol: `${prefix.toUpperCase()}:${ticker}`,
          providerSymbol: rawCoin,
          label: `${ticker} (${prefix})`,
          assetClass: "crypto",
          decimals: 3,
          source: "propr",
          marketType: "hip3",
          hasLiveWs: false,
        });
      }
    }
  }

  return out;
}

function registerCatalogIntoRuntime(items: readonly SourceSymbolItem[]): void {
  const dynList: DynamicInstrumentMeta[] = [];
  for (const item of items) {
    if (item.source === "gate") {
      dynList.push({
        symbol: item.symbol,
        label: item.label,
        decimals: item.decimals,
        assetClass: item.assetClass,
        gateType: item.marketType === "spot" ? "spot" : "tradfi",
        gateSymbol: item.providerSymbol,
      });
    } else if (item.source === "propr") {
      registerDynamicProprCoin(item.symbol, item.providerSymbol);
      dynList.push({
        symbol: item.symbol,
        label: item.label,
        decimals: item.decimals,
        assetClass: item.assetClass,
        proprCoin: item.providerSymbol,
      });
    } else {
      dynList.push({
        symbol: item.symbol,
        label: item.label,
        decimals: item.decimals,
        assetClass: item.assetClass,
      });
    }
  }
  registerDynamicInstruments(dynList);
}

interface CatalogCacheEntry {
  data: SourceCatalogResponse;
  expiresAt: number;
}

const catalogCache = new Map<ForexDataSource, CatalogCacheEntry>();
const inFlightScans = new Map<ForexDataSource, Promise<SourceCatalogResponse>>();

export function clearSourceCatalogCache(source?: ForexDataSource): void {
  if (source) {
    catalogCache.delete(source);
  } else {
    catalogCache.clear();
  }
}

export async function scanGateSymbols(opts?: {
  fetchImpl?: typeof fetch;
  spotLimit?: number;
  timeoutMs?: number;
}): Promise<SourceCatalogResponse> {
  const fetchFn = opts?.fetchImpl ?? fetch;
  const timeoutMs = opts?.timeoutMs ?? FETCH_TIMEOUT_MS;
  const spotLimit = opts?.spotLimit ?? 100;

  const [tradfiRes, spotRes] = await Promise.all([
    fetchFn(GATE_TRADFI_SYMBOLS_URL, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(timeoutMs),
    }).catch(() => null),
    fetchFn(GATE_SPOT_TICKERS_URL, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(timeoutMs),
    }).catch(() => null),
  ]);

  let tradfiItems: SourceSymbolItem[] = [];
  if (tradfiRes?.ok) {
    const json = (await tradfiRes.json().catch(() => null)) as {
      data?: { list?: GateTradFiSymbolRaw[] };
    } | null;
    if (Array.isArray(json?.data?.list)) {
      tradfiItems = parseGateTradFiSymbolsPayload(json.data.list);
    }
  }

  let spotItems: SourceSymbolItem[] = [];
  if (spotRes?.ok) {
    const json = (await spotRes.json().catch(() => null)) as GateSpotTickerRaw[] | null;
    if (Array.isArray(json)) {
      spotItems = parseGateSpotTickersPayload(json, spotLimit);
    }
  }

  const spotMissing = spotItems.length === 0;
  const tradfiMissing = tradfiItems.length === 0;
  if (spotMissing && !tradfiMissing) {
    spotItems = getStaticFallbackSymbols("gate").filter((i) => i.assetClass === "crypto");
  }

  const combined = [...tradfiItems];
  const seen = new Set(combined.map((i) => i.symbol));
  for (const s of spotItems) {
    if (!seen.has(s.symbol)) {
      seen.add(s.symbol);
      combined.push(s);
    }
  }

  const isFallback = combined.length === 0 || spotMissing || tradfiMissing;
  const symbols = sortCatalogItems(
    combined.length === 0 ? getStaticFallbackSymbols("gate") : combined,
  );
  registerCatalogIntoRuntime(symbols);

  return {
    source: "gate",
    total: symbols.length,
    countsByClass: buildCountsByClass(symbols),
    symbols,
    scannedAt: new Date().toISOString(),
    cached: false,
    fallback: isFallback || undefined,
  };
}

export async function scanProprSymbols(opts?: {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  liveWsMarks?: Record<string, number>;
}): Promise<SourceCatalogResponse> {
  const fetchFn = opts?.fetchImpl ?? fetch;
  const timeoutMs = opts?.timeoutMs ?? FETCH_TIMEOUT_MS;

  const [xyzRes, mainRes, proprConfigRes] = await Promise.all([
    fetchFn(HYPERLIQUID_INFO_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ type: "meta", dex: "xyz" }),
      signal: AbortSignal.timeout(timeoutMs),
    }).catch(() => null),
    fetchFn(HYPERLIQUID_INFO_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ type: "meta" }),
      signal: AbortSignal.timeout(timeoutMs),
    }).catch(() => null),
    fetchFn(PROPR_UNIVERSE_CONFIG_URL, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(timeoutMs),
    }).catch(() => null),
  ]);

  let xyzUniverse: HyperliquidUniverseItemRaw[] = [];
  if (xyzRes?.ok) {
    const json = (await xyzRes.json().catch(() => null)) as {
      universe?: HyperliquidUniverseItemRaw[];
    } | null;
    if (Array.isArray(json?.universe)) {
      xyzUniverse = json.universe;
    }
  }

  let mainUniverse: HyperliquidUniverseItemRaw[] = [];
  if (mainRes?.ok) {
    const json = (await mainRes.json().catch(() => null)) as {
      universe?: HyperliquidUniverseItemRaw[];
    } | null;
    if (Array.isArray(json?.universe)) {
      mainUniverse = json.universe;
    }
  }

  let whitelistedAssets: Set<string> | undefined;
  let whitelistedRawNames: Map<string, string> | undefined;
  if (proprConfigRes?.ok) {
    const json = (await proprConfigRes.json().catch(() => null)) as {
      data?: ProprUniverseConfigEntryRaw[];
    } | null;
    if (Array.isArray(json?.data)) {
      whitelistedAssets = parseProprUniverseConfigPayload(json.data);
      whitelistedRawNames = new Map<string, string>();
      for (const entry of json.data) {
        if (entry?.asset && String(entry.status).toLowerCase() === "whitelisted") {
          whitelistedRawNames.set(entry.asset.trim().toUpperCase(), entry.asset.trim());
        }
      }
    }
  }

  const liveWsMarks = opts?.liveWsMarks ?? getProprWsHub().getLatestMarks();
  const parsed = parseProprHyperliquidCatalog({
    xyzUniverse,
    mainUniverse,
    liveWsMarks,
    whitelistedAssets,
    whitelistedRawNames,
  });

  const isFallback = parsed.length === 0;
  const symbols = sortCatalogItems(isFallback ? getStaticFallbackSymbols("propr") : parsed);
  registerCatalogIntoRuntime(symbols);

  return {
    source: "propr",
    total: symbols.length,
    countsByClass: buildCountsByClass(symbols),
    symbols,
    scannedAt: new Date().toISOString(),
    cached: false,
    fallback: isFallback || undefined,
  };
}

export async function scanMt5Symbols(): Promise<SourceCatalogResponse> {
  const base = getStaticFallbackSymbols("mt5");
  const seen = new Set(base.map((i) => i.symbol.toUpperCase()));
  const items = [...base];

  if (isMt5Connected()) {
    try {
      const mwSymbols = await getMt5MarketWatchSymbols({ timeoutMs: 2500 });
      for (const raw of mwSymbols) {
        const clean = raw.trim().toUpperCase();
        if (!clean) continue;
        const stripped = clean.split(".")[0]?.replace(/(RAW|PRO|M|ECN|#)$/i, "") || clean;
        if (seen.has(stripped) || seen.has(clean)) continue;
        seen.add(clean);
        const cls = classifySymbol(stripped);
        items.push({
          symbol: clean,
          providerSymbol: raw.trim(),
          label: clean,
          assetClass: cls.assetClass,
          decimals: inferDecimalsForSymbol(stripped, cls.assetClass),
          source: "mt5",
          marketType: "mt5",
        });
      }
    } catch {
      // Keep static fallback list if MT5 MCP is unreachable
    }
  }

  const sorted = sortCatalogItems(items);
  registerCatalogIntoRuntime(sorted);

  return {
    source: "mt5",
    total: sorted.length,
    countsByClass: buildCountsByClass(sorted),
    symbols: sorted,
    scannedAt: new Date().toISOString(),
    cached: false,
  };
}

export async function getSourceSymbolCatalog(
  source: ForexDataSource,
  opts?: { forceRefresh?: boolean; fetchImpl?: typeof fetch },
): Promise<SourceCatalogResponse> {
  if (!opts?.forceRefresh) {
    const cached = catalogCache.get(source);
    if (cached && cached.expiresAt > Date.now()) {
      return { ...cached.data, cached: true };
    }
    const existing = inFlightScans.get(source);
    if (existing) return existing;
  }

  const scanPromise = (async () => {
    try {
      const result =
        source === "gate"
          ? await scanGateSymbols({ fetchImpl: opts?.fetchImpl })
          : source === "propr"
            ? await scanProprSymbols({ fetchImpl: opts?.fetchImpl })
            : await scanMt5Symbols();

      const ttl = result.fallback ? 30_000 : CATALOG_TTL_MS;
      catalogCache.set(source, { data: result, expiresAt: Date.now() + ttl });
      return result;
    } finally {
      inFlightScans.delete(source);
    }
  })();

  inFlightScans.set(source, scanPromise);
  return scanPromise;
}

/**
 * Ensures the runtime symbol registry for `source` has been scanned at least once
 * before resolving an unfamiliar dynamic symbol on cold server start.
 */
export async function ensureSourceCatalogLoaded(source: ForexDataSource): Promise<void> {
  const cached = catalogCache.get(source);
  if (cached && cached.expiresAt > Date.now()) return;
  await getSourceSymbolCatalog(source).catch(() => {});
}
