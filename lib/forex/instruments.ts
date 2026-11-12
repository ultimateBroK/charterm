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
  // ── Gate TradFi CFDs ──────────────────────────────────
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

export type AssetClass = "forex" | "metal" | "commodity" | "index" | "crypto";

export function classifySymbol(symbol: string): {
  assetClass: AssetClass;
  isCrypto: boolean;
  isTradFi: boolean;
} {
  const upper = symbol.trim().toUpperCase().replace(/[^A-Z0-9_]/g, "");
  const isCrypto =
    upper.startsWith("BTC") ||
    upper.startsWith("ETH") ||
    upper.startsWith("SOL") ||
    upper.startsWith("BNB") ||
    upper.startsWith("XRP") ||
    upper.startsWith("DOGE") ||
    upper.includes("_USDT") ||
    upper.includes("USDT");

  if (isCrypto) {
    return { assetClass: "crypto", isCrypto: true, isTradFi: false };
  }

  let assetClass: AssetClass = "forex";
  if (upper.startsWith("XAU") || upper.startsWith("XAG") || upper.includes("GOLD") || upper.includes("SILVER")) {
    assetClass = "metal";
  } else if (upper.startsWith("XTI") || upper.startsWith("XBR") || upper.startsWith("XCU") || upper.includes("OIL")) {
    assetClass = "commodity";
  } else if (
    upper.includes("NAS") ||
    upper.includes("US30") ||
    upper.includes("US500") ||
    upper.includes("SPX") ||
    upper.includes("GER") ||
    upper.includes("UK100") ||
    upper.includes("JPN") ||
    upper.includes("HK50") ||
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
  const resolved = resolveForexSymbol(symbol);
  if (resolved) {
    if (isCryptoSymbol(resolved)) {
      return { type: "spot", gateSymbol: toGateSpotPair(resolved) };
    }
    return { type: "tradfi", gateSymbol: toGateTradFiSymbol(resolved) };
  }
  const clean = symbol.trim().toUpperCase().replace(/[^A-Z0-9_]/g, "");
  if (isCryptoSymbol(clean)) {
    return { type: "spot", gateSymbol: toGateSpotPair(clean) };
  }
  return null;
}
