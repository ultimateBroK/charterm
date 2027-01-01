/**
 * Forex / metals / commodity / index symbols.
 */
export const FOREX_PAIRS = {
  // Majors
  EURUSD: {
    symbol: "EURUSD",
    instrument: "eurusd",
    label: "EUR / USD",
    decimals: 5,
  },
  GBPUSD: {
    symbol: "GBPUSD",
    instrument: "gbpusd",
    label: "GBP / USD",
    decimals: 5,
  },
  USDJPY: {
    symbol: "USDJPY",
    instrument: "usdjpy",
    label: "USD / JPY",
    decimals: 3,
  },
  USDCHF: {
    symbol: "USDCHF",
    instrument: "usdchf",
    label: "USD / CHF",
    decimals: 5,
  },
  AUDUSD: {
    symbol: "AUDUSD",
    instrument: "audusd",
    label: "AUD / USD",
    decimals: 5,
  },
  USDCAD: {
    symbol: "USDCAD",
    instrument: "usdcad",
    label: "USD / CAD",
    decimals: 5,
  },
  NZDUSD: {
    symbol: "NZDUSD",
    instrument: "nzdusd",
    label: "NZD / USD",
    decimals: 5,
  },
  // Crosses
  EURGBP: {
    symbol: "EURGBP",
    instrument: "eurgbp",
    label: "EUR / GBP",
    decimals: 5,
  },
  EURJPY: {
    symbol: "EURJPY",
    instrument: "eurjpy",
    label: "EUR / JPY",
    decimals: 3,
  },
  GBPJPY: {
    symbol: "GBPJPY",
    instrument: "gbpjpy",
    label: "GBP / JPY",
    decimals: 3,
  },
  // Metals
  XAUUSD: {
    symbol: "XAUUSD",
    instrument: "xauusd",
    label: "Gold / USD",
    decimals: 2,
  },
  XAGUSD: {
    symbol: "XAGUSD",
    instrument: "xagusd",
    label: "Silver / USD",
    decimals: 3,
  },
  // Gate TradFi CFDs
  EURCHF: {
    symbol: "EURCHF",
    instrument: "eurchf",
    label: "EUR / CHF",
    decimals: 5,
  },
  GBPCHF: {
    symbol: "GBPCHF",
    instrument: "gbpchf",
    label: "GBP / CHF",
    decimals: 5,
  },
  AUDJPY: {
    symbol: "AUDJPY",
    instrument: "audjpy",
    label: "AUD / JPY",
    decimals: 3,
  },
  CADJPY: {
    symbol: "CADJPY",
    instrument: "cadjpy",
    label: "CAD / JPY",
    decimals: 3,
  },
  CADCHF: {
    symbol: "CADCHF",
    instrument: "cadchf",
    label: "CAD / CHF",
    decimals: 5,
  },
  GBPAUD: {
    symbol: "GBPAUD",
    instrument: "gbpaud",
    label: "GBP / AUD",
    decimals: 5,
  },
  GBPNZD: {
    symbol: "GBPNZD",
    instrument: "gbpnzd",
    label: "GBP / NZD",
    decimals: 5,
  },
  // Commodities
  XTIUSD: {
    symbol: "XTIUSD",
    instrument: "xtiusd",
    label: "WTI Crude Oil",
    decimals: 2,
  },
  XBRUSD: {
    symbol: "XBRUSD",
    instrument: "xbrusd",
    label: "Brent Crude Oil",
    decimals: 2,
  },
  // Crypto
  BTCUSD: {
    symbol: "BTCUSD",
    instrument: "btcusd",
    label: "Bitcoin / USD",
    decimals: 2,
  },
  ETHUSD: {
    symbol: "ETHUSD",
    instrument: "ethusd",
    label: "Ethereum / USD",
    decimals: 2,
  },
  // Indices
  NAS100: {
    symbol: "NAS100",
    instrument: "nas100",
    label: "Nasdaq 100",
    decimals: 2,
  },
  US30: {
    symbol: "US30",
    instrument: "us30",
    label: "Dow Jones 30",
    decimals: 2,
  },
  US500: {
    symbol: "US500",
    instrument: "us500",
    label: "S&P 500",
    decimals: 2,
  },
  GER40: {
    symbol: "GER40",
    instrument: "ger40",
    label: "DAX 40",
    decimals: 2,
  },
  UK100: {
    symbol: "UK100",
    instrument: "uk100",
    label: "FTSE 100",
    decimals: 2,
  },
  JPN225: {
    symbol: "JPN225",
    instrument: "jpn225",
    label: "Nikkei 225",
    decimals: 2,
  },
  // US Dollar Index
  USIDX: {
    symbol: "USIDX",
    instrument: "usidx",
    label: "US Dollar Index (DXY)",
    decimals: 3,
  },
} as const;

export type ForexSymbol = keyof typeof FOREX_PAIRS;

const ALIASES: Record<string, ForexSymbol> = {
  eurusd: "EURUSD",
  "eur/usd": "EURUSD",
  fiber: "EURUSD",
  gbpusd: "GBPUSD",
  "gbp/usd": "GBPUSD",
  cable: "GBPUSD",
  usdjpy: "USDJPY",
  "usd/jpy": "USDJPY",
  gopher: "USDJPY",
  usdchf: "USDCHF",
  "usd/chf": "USDCHF",
  swissie: "USDCHF",
  audusd: "AUDUSD",
  "aud/usd": "AUDUSD",
  aussie: "AUDUSD",
  usdcad: "USDCAD",
  "usd/cad": "USDCAD",
  loonie: "USDCAD",
  nzdusd: "NZDUSD",
  "nzd/usd": "NZDUSD",
  kiwi: "NZDUSD",
  eurgbp: "EURGBP",
  "eur/gbp": "EURGBP",
  eurjpy: "EURJPY",
  "eur/jpy": "EURJPY",
  gbpjpy: "GBPJPY",
  "gbp/jpy": "GBPJPY",
  xauusd: "XAUUSD",
  gold: "XAUUSD",
  xau: "XAUUSD",
  "xau/usd": "XAUUSD",
  xagusd: "XAGUSD",
  silver: "XAGUSD",
  xag: "XAGUSD",
  btcusd: "BTCUSD",
  bitcoin: "BTCUSD",
  btc: "BTCUSD",
  "btc/usd": "BTCUSD",
  ethusd: "ETHUSD",
  ethereum: "ETHUSD",
  eth: "ETHUSD",
  "eth/usd": "ETHUSD",
  usidx: "USIDX",
  dxy: "USIDX",
  usdx: "USIDX",
  dollarindex: "USIDX",
  "usd/index": "USIDX",
  // Vietnamese keywords & colloquial trading names
  vàng: "XAUUSD",
  vang: "XAUUSD",
  "giá vàng": "XAUUSD",
  "gia vang": "XAUUSD",
  bạc: "XAGUSD",
  bac: "XAGUSD",
  "giá bạc": "XAGUSD",
  "gia bac": "XAGUSD",
  dầu: "XTIUSD",
  dau: "XTIUSD",
  "dầu thô": "XTIUSD",
  "dau tho": "XTIUSD",
  oil: "XTIUSD",
  wti: "XTIUSD",
  brent: "XBRUSD",
  đô: "USIDX",
  do: "USIDX",
  "đồng đô": "USIDX",
  "dong do": "USIDX",
};

export function resolveForexSymbol(input: string): ForexSymbol | null {
  const raw = input.trim();
  if (!raw) return null;
  const upper = raw.toUpperCase().replace(/[\s/_-]+/g, "");

  if (upper in FOREX_PAIRS) return upper as ForexSymbol;
  for (const key of Object.keys(FOREX_PAIRS) as ForexSymbol[]) {
    if (key.replace("/", "") === upper) return key;
  }

  const aliasHit = ALIASES[raw.toLowerCase().trim()];
  if (aliasHit) return aliasHit;

  // Handle broker suffixes (e.g. XAUUSD.x, EURUSD.pro, XAUUSDm, BTCUSD.i)
  if (upper.startsWith("GOLD") || upper.startsWith("XAU")) return "XAUUSD";
  if (upper.startsWith("SILVER") || upper.startsWith("XAG")) return "XAGUSD";
  if (upper.startsWith("BITCOIN") || upper.startsWith("BTC")) return "BTCUSD";
  if (upper.startsWith("ETHEREUM") || upper.startsWith("ETH")) return "ETHUSD";

  const knownSymbols = Object.keys(FOREX_PAIRS) as ForexSymbol[];
  for (const sym of knownSymbols) {
    if (upper.startsWith(sym)) {
      return sym;
    }
  }

  const baseName = upper.split(".")[0] || upper;
  if (baseName in FOREX_PAIRS) return baseName as ForexSymbol;

  return null;
}

export function listForexSymbols(): ForexSymbol[] {
  return Object.keys(FOREX_PAIRS) as ForexSymbol[];
}

/** Active symbols shown to users (keep lean to avoid wasting API calls) */
export const ACTIVE_SYMBOLS: ForexSymbol[] = ["XAUUSD"];

export function isActiveSymbol(sym: string): boolean {
  return ACTIVE_SYMBOLS.includes(resolveForexSymbol(sym) ?? ("" as ForexSymbol));
}

export function supportedPairsHelp(): string {
  return listForexSymbols().join(", ");
}

export function getPipSize(symbol: string): number {
  const s = symbol.toUpperCase().replace(/[\s/_-]+/g, "");
  if (
    s.includes("BTC") ||
    s.includes("ETH") ||
    s.includes("SOL") ||
    s.includes("BNB") ||
    s.includes("CRYPTO") ||
    s.includes("US30") ||
    s.includes("SPX") ||
    s.includes("NAS")
  ) {
    return 1.0;
  }
  if (s.includes("XAU") || s.includes("GOLD")) return 0.1;
  if (s.includes("JPY")) return 0.01;
  return 0.0001;
}

export function getPipMultiplier(symbol: string): number {
  return 1 / getPipSize(symbol);
}

export function calculatePipDifference(diff: number, symbol: string): number {
  return parseFloat((diff * getPipMultiplier(symbol)).toFixed(1));
}

/**
 * Calculate loss in USD per 1.0 standard lot.
 */
export function calculateLossPerLot(
  symbol: string,
  entryPrice: number,
  slPrice: number,
): { lossPerLot: number; distancePips: number; unitLabel: string } {
  const priceDiff = Math.abs(entryPrice - slPrice);
  const cleanSymbol = symbol.toUpperCase().replace(/[^A-Z0-9]/g, "");

  let lossPerLot = 0;
  let distancePips = 0;
  let unitLabel = "pips";

  distancePips = calculatePipDifference(priceDiff, symbol);

  if (cleanSymbol.includes("XAU") || cleanSymbol.includes("GOLD")) {
    // Gold: 1 Lot = 100 Troy Oz. $1 movement = $100 per lot.
    lossPerLot = priceDiff * 100;
    unitLabel = "$" + priceDiff.toFixed(2) + " / " + distancePips + " pips";
  } else if (cleanSymbol.includes("BTC") || cleanSymbol.includes("ETH")) {
    lossPerLot = priceDiff;
    unitLabel = "$" + priceDiff.toFixed(1) + " USD";
  } else if (cleanSymbol.includes("JPY")) {
    // JPY pairs: 1 Lot = 100,000 units. 1 pip = 0.01 JPY.
    lossPerLot = (priceDiff / Math.max(entryPrice, 0.001)) * 100000;
    unitLabel = distancePips + " pips";
  } else {
    // Standard Forex: 1 Lot = 100,000 units.
    lossPerLot = priceDiff * 100000;
    unitLabel = distancePips + " pips";
  }
  lossPerLot = parseFloat(lossPerLot.toFixed(2));

  return { lossPerLot, distancePips, unitLabel };
}

/**
 * Standard CFD / Crypto Contract Size multiplier:
 * - Crypto (BTC, ETH, SOL...): 1 unit per lot
 * - Indices (US30, SPX, NAS...): 1 unit per lot
 * - Gold (XAUUSD): 100 oz per lot
 * - Silver (XAGUSD): 5,000 oz per lot
 * - Forex: 100,000 base units per lot
 */
export function getContractSize(symbol: string): number {
  const sym = symbol.toUpperCase().replace(/[\s/_-]+/g, "");

  if (
    sym.includes("BTC") ||
    sym.includes("ETH") ||
    sym.includes("SOL") ||
    sym.includes("BNB") ||
    sym.includes("XRP") ||
    sym.includes("ADA") ||
    sym.includes("DOGE") ||
    sym.includes("AVAX") ||
    sym.includes("DOT") ||
    sym.includes("LINK") ||
    sym.includes("MATIC") ||
    sym.includes("NEAR")
  ) {
    return 1;
  }

  if (
    sym.includes("US30") ||
    sym.includes("SPX") ||
    sym.includes("NAS") ||
    sym.includes("NDX") ||
    sym.includes("GER30") ||
    sym.includes("DAX") ||
    sym.includes("FTSE") ||
    sym.includes("NIKKEI") ||
    sym.includes("JP225")
  ) {
    return 1;
  }

  if (sym.includes("XAU") || sym.includes("GOLD")) return 100;
  if (sym.includes("XAG") || sym.includes("SILVER")) return 5000;
  if (sym.includes("OIL") || sym.includes("WTI") || sym.includes("BRENT")) return 1000;

  return 100000;
}

/**
 * Calculate USD Profit / Loss for a trade based on CFD contract size.
 */
export function calculateCfdPnlUsd(
  symbol: string,
  entryPrice: number,
  exitPrice: number,
  lotSize: number,
  signal: "buy" | "sell",
): number {
  if (!entryPrice || !exitPrice || !lotSize) return 0;
  const contract = getContractSize(symbol);
  const diff = signal === "buy" ? exitPrice - entryPrice : entryPrice - exitPrice;
  const cleanSym = symbol.toUpperCase().replace(/[\s/_-]+/g, "");

  let pnl: number;
  if (cleanSym.endsWith("JPY") || cleanSym.includes("JPY")) {
    const rate = Math.max(exitPrice, 0.001);
    pnl = (diff * contract * lotSize) / rate;
  } else {
    pnl = diff * contract * lotSize;
  }
  return Math.round(pnl * 100) / 100;
}

/**
 * Calculate recommended CFD lot size based on fixed Risk USD ($100 = 1% of $10k).
 */
export function calculateCfdLotSize(
  symbol: string,
  entryPrice: number,
  stopLossPrice: number,
  riskUsd: number = 100,
): number {
  if (!entryPrice || !stopLossPrice || entryPrice === stopLossPrice || isNaN(entryPrice) || isNaN(stopLossPrice)) {
    return 0.1;
  }
  const { lossPerLot } = calculateLossPerLot(symbol, entryPrice, stopLossPrice);
  if (lossPerLot <= 0 || !isFinite(lossPerLot)) return 0.1;
  const lot = riskUsd / lossPerLot;
  if (!isFinite(lot) || isNaN(lot) || lot <= 0) return 0.1;
  return Math.max(0.01, Math.min(50, Math.round(lot * 100) / 100));
}

export type AssetClass = "forex" | "metal" | "commodity" | "index" | "equity" | "crypto";

export interface DynamicInstrumentMeta {
  symbol: string;
  label: string;
  decimals: number;
  assetClass: AssetClass;
  gateType?: "tradfi" | "spot";
  gateSymbol?: string;
  proprCoin?: string;
}

const dynamicInstrumentRegistry = new Map<string, DynamicInstrumentMeta>();

export function registerDynamicInstrument(meta: DynamicInstrumentMeta): void {
  const key = meta.symbol.trim().toUpperCase();
  if (!key) return;
  const existing = dynamicInstrumentRegistry.get(key);
  dynamicInstrumentRegistry.set(key, {
    ...existing,
    ...meta,
    symbol: key,
  });
}

export function registerDynamicInstruments(list: readonly DynamicInstrumentMeta[]): void {
  for (const item of list) {
    registerDynamicInstrument(item);
  }
}

export function getDynamicInstrumentMeta(symbol: string): DynamicInstrumentMeta | null {
  const key = symbol.trim().toUpperCase();
  if (!key) return null;
  return dynamicInstrumentRegistry.get(key) ?? null;
}

export function inferDecimalsForSymbol(symbol: string, assetClass?: AssetClass): number {
  const upper = symbol.trim().toUpperCase();
  if (upper in FOREX_PAIRS) {
    return FOREX_PAIRS[upper as ForexSymbol].decimals;
  }
  const dyn = dynamicInstrumentRegistry.get(upper);
  if (dyn) return dyn.decimals;
  if (assetClass === "forex" || (!assetClass && /^[A-Z]{6}$/.test(upper) && !upper.startsWith("X"))) {
    if (upper.endsWith("JPY") || upper.endsWith("HUF") || upper.endsWith("INR") || upper.endsWith("TWD") || upper.endsWith("THB")) {
      return 3;
    }
    if (upper.endsWith("COP") || upper.endsWith("CLP")) return 2;
    return 5;
  }
  if (upper.startsWith("XAG") || upper.endsWith("USD") && upper.startsWith("XAG")) return 3;
  return 2;
}

export function getInstrumentMeta(symbol: string): {
  symbol: string;
  instrument: string;
  label: string;
  decimals: number;
  assetClass: AssetClass;
} {
  const clean = symbol.trim().toUpperCase();
  if (clean in FOREX_PAIRS) {
    const pair = FOREX_PAIRS[clean as ForexSymbol];
    return {
      symbol: pair.symbol,
      instrument: pair.instrument,
      label: pair.label,
      decimals: pair.decimals,
      assetClass: classifySymbol(pair.symbol).assetClass,
    };
  }
  const dyn = dynamicInstrumentRegistry.get(clean);
  if (dyn) {
    return {
      symbol: dyn.symbol,
      instrument: dyn.symbol.toLowerCase(),
      label: dyn.label,
      decimals: dyn.decimals,
      assetClass: dyn.assetClass,
    };
  }
  const resolved = resolveForexSymbol(clean);
  if (resolved && resolved in FOREX_PAIRS) {
    const pair = FOREX_PAIRS[resolved];
    return {
      symbol: pair.symbol,
      instrument: pair.instrument,
      label: pair.label,
      decimals: pair.decimals,
      assetClass: classifySymbol(pair.symbol).assetClass,
    };
  }
  const assetClass = classifySymbol(clean).assetClass;
  return {
    symbol: clean || "XAUUSD",
    instrument: (clean || "xauusd").toLowerCase(),
    label: clean || "XAUUSD",
    decimals: inferDecimalsForSymbol(clean, assetClass),
    assetClass,
  };
}

/**
 * Resolves either a classic FOREX_PAIRS symbol/alias OR a dynamically cataloged
 * Gate/Propr symbol (e.g. NVDA, AAPL, HK50, EURNZD, HYPEUSD, para:DRV) without
 * letting prefix heuristics clobber exact tickers like ETHFIUSD.
 */
export function resolveDeskSymbol(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;
  const upper = raw.toUpperCase();

  // 1. Exact match in FOREX_PAIRS
  if (upper in FOREX_PAIRS) return upper;

  // 2. Exact match in dynamic catalog (preserves tickers like ETHFIUSD, NVDA, para:DRV)
  const dyn = dynamicInstrumentRegistry.get(upper);
  if (dyn) return dyn.symbol;

  // 3. Explicit HIP-3 syntax (e.g. xyz:NVDA, para:DRV)
  if (/^[A-Za-z0-9]{2,12}:[A-Za-z0-9._-]{1,20}$/.test(raw)) {
    return upper;
  }

  // 4. Classic alias / broker-suffix resolution
  const classic = resolveForexSymbol(raw);
  if (classic) return classic;

  // 5. Clean alphanumeric ticker (equities, exotics, crypto pairs like HYPEUSD, HK50, NG)
  const stripped = upper.replace(/[\s/]+/g, "");
  if (/^[A-Z0-9][A-Z0-9._-]{0,19}$/.test(stripped)) {
    return stripped;
  }

  return null;
}

const NON_CRYPTO_USD_BASES = new Set([
  "EUR", "GBP", "AUD", "NZD", "CAD", "CHF", "JPY", "SGD", "HKD",
  "CNH", "CNY", "MXN", "ZAR", "TRY", "SEK", "NOK", "DKK", "PLN",
  "CZK", "HUF", "INR", "KRW", "TWD", "THB", "BRL", "ILS",
  "COP", "CLP", "RON", "PHP", "IDR", "MYR", "RUB", "AED", "SAR", "BGN", "ISK",
  "XAU", "XAG", "XPT", "XPD", "XTI", "XBR", "XCU", "XAL", "XNI", "XPB", "XZN", "XNG",
]);

const KNOWN_CRYPTO_TICKER_RE =
  /^(BTC|ETH|SOL|BNB|XRP|DOGE|SUI|ADA|AVAX|LINK|HYPE|DOT|LTC|BCH|TON|TRX|NEAR|UNI|AAVE|APT|ARB|OP|SHIB|PEPE|XLM|ATOM|FIL|ICP|ETC|INJ|SEI|TIA|WIF|BONK)(USD|USDT|USDC|_USDT|_USDC)?$/;

const CRYPTO_FOREX_PAIRS = new Set(["BTCUSD", "ETHUSD", "SOLUSD", "XRPUSD", "DOGEUSD"]);

const KNOWN_NON_CRYPTO_INDEX_CODES = new Set([
  "CHCUSD",
  "HSCHKD",
  "SGCSGD",
  "TW88",
  "SWI20",
  "NETH25",
  "ES35",
  "SA40",
  "VOLX",
  "AUS200",
  "EUSTX50",
  "FR40",
  "FRA40",
  "GER40",
  "HK50",
  "JPN225",
  "KR200",
  "NAS100",
  "STOXX50",
  "UK100",
  "US2000",
  "US30",
  "US500",
  "USIDX",
  "VIX",
]);

function isFiatOrMetalPairCode(upper: string): boolean {
  if (upper.length !== 6) return false;
  const base = upper.slice(0, 3);
  const quote = upper.slice(3, 6);
  const baseIsNonCrypto = base === "USD" || NON_CRYPTO_USD_BASES.has(base);
  const quoteIsNonCrypto = quote === "USD" || NON_CRYPTO_USD_BASES.has(quote);
  return baseIsNonCrypto && quoteIsNonCrypto;
}

/** Known fiat pairs and indices take priority over stale crypto metadata. */
export function isKnownNonCryptoPair(symbol: string): boolean {
  const upper = symbol.trim().toUpperCase().replace(/[^A-Z0-9_]/g, "");
  return (
    isFiatOrMetalPairCode(upper) ||
    KNOWN_NON_CRYPTO_INDEX_CODES.has(upper) ||
    (upper in FOREX_PAIRS && !CRYPTO_FOREX_PAIRS.has(upper))
  );
}

export function isExplicitCryptoSymbol(symbol: string): boolean {
  const rawUpper = symbol.trim().toUpperCase();
  const upper = rawUpper.replace(/[^A-Z0-9_]/g, "");
  if (isKnownNonCryptoPair(upper)) return false;
  const hasCryptoQuoteSuffix =
    upper.endsWith("USDT") ||
    upper.endsWith("_USDT") ||
    upper.endsWith("USDC") ||
    upper.endsWith("_USDC") ||
    /^USD[CT](_|$)/.test(upper);
  return KNOWN_CRYPTO_TICKER_RE.test(upper) || hasCryptoQuoteSuffix;
}

export function classifySymbol(symbol: string): {
  assetClass: AssetClass;
  isCrypto: boolean;
  isTradFi: boolean;
} {
  const rawUpper = symbol.trim().toUpperCase();
  const upper = rawUpper.replace(/[^A-Z0-9_]/g, "");
  const knownNonCrypto = isKnownNonCryptoPair(upper);

  const dyn = dynamicInstrumentRegistry.get(rawUpper);
  if (dyn && !(knownNonCrypto && dyn.assetClass === "crypto")) {
    const isCrypto = dyn.assetClass === "crypto";
    return {
      assetClass: dyn.assetClass,
      isCrypto,
      isTradFi: !isCrypto,
    };
  }

  const usdBase = upper.endsWith("USD") && upper.length >= 6 ? upper.slice(0, -3) : null;
  const hasCryptoQuoteSuffix =
    upper.endsWith("USDT") ||
    upper.endsWith("_USDT") ||
    upper.endsWith("USDC") ||
    upper.endsWith("_USDC") ||
    /^USD[CT](_|$)/.test(upper);
  const isCrypto =
    !knownNonCrypto &&
    (KNOWN_CRYPTO_TICKER_RE.test(upper) ||
      hasCryptoQuoteSuffix ||
      (usdBase !== null && !NON_CRYPTO_USD_BASES.has(usdBase)));

  if (isCrypto) {
    return { assetClass: "crypto", isCrypto: true, isTradFi: false };
  }

  let assetClass: AssetClass = "forex";
  if (
    upper.startsWith("XAU") ||
    upper.startsWith("XAG") ||
    upper.startsWith("XPT") ||
    upper.startsWith("XPD") ||
    upper.startsWith("XNI") ||
    upper.startsWith("XPB") ||
    upper.startsWith("XAL") ||
    upper.startsWith("XCU") ||
    upper.startsWith("XZN") ||
    upper === "XNI" ||
    upper === "XPB" ||
    upper === "XAL" ||
    upper === "XCU" ||
    upper === "XZN" ||
    upper.includes("GOLD") ||
    upper.includes("SILVER")
  ) {
    assetClass = "metal";
  } else if (
    upper.startsWith("XTI") ||
    upper.startsWith("XBR") ||
    upper.startsWith("XNG") ||
    upper === "NG" ||
    upper === "SOYBEAN" ||
    upper === "WHEAT" ||
    upper === "CORN" ||
    upper.includes("OIL")
  ) {
    assetClass = "commodity";
  } else if (
    KNOWN_NON_CRYPTO_INDEX_CODES.has(upper) ||
    upper.includes("NAS") ||
    upper.includes("USTEC") ||
    upper.includes("US30") ||
    upper.includes("US500") ||
    upper.includes("US2000") ||
    upper.includes("SPX") ||
    upper.includes("GER") ||
    upper.includes("UK100") ||
    upper.includes("JPN") ||
    upper.includes("JP225") ||
    upper.includes("HK50") ||
    upper.includes("AUS200") ||
    upper.includes("FRA40") ||
    upper.includes("FR40") ||
    upper.includes("STOXX") ||
    upper.includes("EUSTX") ||
    upper.includes("KR200") ||
    upper.includes("TW88") ||
    upper.includes("SWI20") ||
    upper.includes("NETH25") ||
    upper.includes("ES35") ||
    upper.includes("SA40") ||
    upper.includes("VOLX") ||
    upper.includes("USIDX") ||
    upper.includes("DXY")
  ) {
    assetClass = "index";
  }

  return { assetClass, isCrypto: false, isTradFi: true };
}

export function isCryptoSymbol(symbol: string): boolean {
  return classifySymbol(symbol).isCrypto;
}

export function isTradFiSymbol(symbol: string): boolean {
  return classifySymbol(symbol).isTradFi;
}

export function toGateSpotPair(symbol: string): string {
  const dyn = dynamicInstrumentRegistry.get(symbol.trim().toUpperCase());
  if (dyn?.gateType === "spot" && dyn.gateSymbol) {
    return dyn.gateSymbol;
  }
  const clean = symbol.trim().toUpperCase().replace(/[^A-Z0-9_]/g, "");
  if (clean.includes("_")) return clean;
  if (clean.endsWith("USDT")) {
    const base = clean.slice(0, -4);
    return `${base}_USDT`;
  }
  if (clean.endsWith("USD")) {
    const base = clean.slice(0, -3);
    return `${base}_USDT`;
  }
  return `${clean}_USDT`;
}

export function fromGateSpotPair(pair: string): string {
  const [base, quote] = pair.toUpperCase().split("_");
  if (quote === "USDT" || quote === "USD") {
    return `${base}USD`;
  }
  return `${base}${quote || ""}`;
}

export function toGateTradFiSymbol(symbol: string): string {
  const dyn = dynamicInstrumentRegistry.get(symbol.trim().toUpperCase());
  if (dyn?.gateType === "tradfi" && dyn.gateSymbol) {
    return dyn.gateSymbol;
  }
  const clean = symbol
    .trim()
    .toUpperCase()
    .replace(/[._\-\/]/g, "")
    .replace(/(RAW|PRO|M|ECN)$/, "");
  return clean;
}

const fromGateTradFiSymbolCache = new Map<string, string>();

export function fromGateTradFiSymbol(nameOrPair: string): string {
  const cached = fromGateTradFiSymbolCache.get(nameOrPair);
  if (cached !== undefined) return cached;

  const parts = nameOrPair.trim().toUpperCase().split("_");
  let result = nameOrPair.trim().toUpperCase();
  if (parts.length >= 2 && /^\d+[mhd]$/i.test(parts[0]!)) {
    result = parts[1]!;
  }
  if (fromGateTradFiSymbolCache.size < 500) {
    fromGateTradFiSymbolCache.set(nameOrPair, result);
  }
  return result;
}

export function canonicalizeGateSymbol(symbol: string): {
  type: "tradfi" | "spot";
  gateSymbol: string;
} | null {
  const upper = symbol.trim().toUpperCase();
  const dyn = dynamicInstrumentRegistry.get(upper);
  if (dyn?.gateType && dyn.gateSymbol) {
    return { type: dyn.gateType, gateSymbol: dyn.gateSymbol };
  }

  const resolved = resolveForexSymbol(symbol);
  if (resolved) {
    if (isCryptoSymbol(resolved)) {
      return { type: "spot", gateSymbol: toGateSpotPair(resolved) };
    }
    return { type: "tradfi", gateSymbol: toGateTradFiSymbol(resolved) };
  }
  const clean = upper.replace(/[^A-Z0-9_]/g, "");
  if (isCryptoSymbol(clean)) {
    return { type: "spot", gateSymbol: toGateSpotPair(clean) };
  }
  return null;
}
