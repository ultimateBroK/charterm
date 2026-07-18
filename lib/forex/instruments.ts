/**
 * Typical forex / metals / index symbols → dukascopy-node instrument ids.
 * @see https://www.dukascopy-node.app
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
  // Metals & dollar index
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
  DXY: {
    symbol: "DXY",
    instrument: "dollaridxusd",
    label: "US Dollar Index",
    decimals: 3,
  },
} as const;

export type ForexSymbol = keyof typeof FOREX_PAIRS;
export type DukascopyInstrument =
  (typeof FOREX_PAIRS)[ForexSymbol]["instrument"];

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
  dxy: "DXY",
  usdx: "DXY",
  dollar: "DXY",
  "dollar index": "DXY",
  dollaridxusd: "DXY",
};

export function resolveForexSymbol(input: string): ForexSymbol | null {
  const raw = input.trim();
  if (!raw) return null;
  const upper = raw.toUpperCase().replace(/[\s/_-]+/g, "");
  if (upper in FOREX_PAIRS) return upper as ForexSymbol;
  for (const key of Object.keys(FOREX_PAIRS) as ForexSymbol[]) {
    if (key.replace("/", "") === upper) return key;
  }
  return ALIASES[raw.toLowerCase().trim()] ?? null;
}

export function listForexSymbols(): ForexSymbol[] {
  return Object.keys(FOREX_PAIRS) as ForexSymbol[];
}

export function supportedPairsHelp(): string {
  return listForexSymbols().join(", ");
}
