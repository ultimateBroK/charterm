/**
 * Lab-focused symbols → dukascopy-node instrument ids.
 * @see https://www.dukascopy-node.app
 */
export const FOREX_PAIRS = {
  XAUUSD: {
    symbol: "XAUUSD",
    instrument: "xauusd",
    label: "Gold / USD",
    decimals: 2,
  },
  DXY: {
    symbol: "DXY",
    instrument: "dollaridxusd",
    label: "US Dollar Index",
    decimals: 3,
  },
  GBPUSD: {
    symbol: "GBPUSD",
    instrument: "gbpusd",
    label: "GBP / USD",
    decimals: 5,
  },
  EURUSD: {
    symbol: "EURUSD",
    instrument: "eurusd",
    label: "EUR / USD",
    decimals: 5,
  },
} as const;

export type ForexSymbol = keyof typeof FOREX_PAIRS;
export type DukascopyInstrument =
  (typeof FOREX_PAIRS)[ForexSymbol]["instrument"];

const ALIASES: Record<string, ForexSymbol> = {
  xauusd: "XAUUSD",
  gold: "XAUUSD",
  xau: "XAUUSD",
  "xau/usd": "XAUUSD",
  dxy: "DXY",
  usdx: "DXY",
  dollar: "DXY",
  "dollar index": "DXY",
  dollaridxusd: "DXY",
  gbpusd: "GBPUSD",
  "gbp/usd": "GBPUSD",
  cable: "GBPUSD",
  eurusd: "EURUSD",
  "eur/usd": "EURUSD",
  fiber: "EURUSD",
};

export function resolveForexSymbol(input: string): ForexSymbol | null {
  const raw = input.trim();
  if (!raw) return null;
  const upper = raw.toUpperCase().replace(/[\s/_-]+/g, "");
  if (upper in FOREX_PAIRS) return upper as ForexSymbol;
  // XAUUSD style without slash
  for (const key of Object.keys(FOREX_PAIRS) as ForexSymbol[]) {
    if (key.replace("/", "") === upper) return key;
  }
  const alias = ALIASES[raw.toLowerCase().trim()];
  return alias ?? null;
}

export function listForexSymbols(): ForexSymbol[] {
  return Object.keys(FOREX_PAIRS) as ForexSymbol[];
}
