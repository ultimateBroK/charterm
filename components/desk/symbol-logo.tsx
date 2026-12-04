"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type CurrencyFlagCode =
  | "USD"
  | "EUR"
  | "GBP"
  | "JPY"
  | "CHF"
  | "AUD"
  | "CAD"
  | "NZD"
  | "DE"
  | "KR"
  | "HK"
  | "IN"
  | "BR"
  | "CNH"
  | "SGD"
  | "ZAR"
  | "CZK"
  | "DKK"
  | "HUF"
  | "NOK"
  | "PLN"
  | "SEK"
  | "TRY"
  | "CLP"
  | "COP"
  | "ILS"
  | "MXN"
  | "THB"
  | "TWD"
  | "ES"
  | "FR"
  | "NL";

export type AssetEmblemCode =
  | "XAU"
  | "XAG"
  | "XPT"
  | "XPD"
  | "XCU"
  | "XAL"
  | "XNI"
  | "XPB"
  | "XTI"
  | "XBR"
  | "NG"
  | "WHEAT"
  | "CORN"
  | "SOYBEAN"
  | "URANIUM"
  | "TTF"
  | "BTC"
  | "ETH"
  | "SOL"
  | "XRP"
  | "DOGE"
  | "BNB"
  | "HYPE"
  | "ADA"
  | "SUI"
  | "AVAX"
  | "LINK"
  | "LTC"
  | "BCH"
  | "DOT"
  | "UNI"
  | "AAVE"
  | "NEAR"
  | "ATOM"
  | "OP"
  | "ARB"
  | "TRX"
  | "XLM"
  | "XMR"
  | "TON"
  | "TAO"
  | "APT"
  | "TIA"
  | "INJ"
  | "SEI"
  | "ENA"
  | "ONDO"
  | "PAXG"
  | "PEPE"
  | "SHIB"
  | "BONK"
  | "WIF"
  | "PENGU"
  | "TRUMP"
  | "FIL"
  | "PYTH"
  | "JUP"
  | "RENDER"
  | "FET"
  | "WLD"
  | "STRK"
  | "POL"
  | "ALGO"
  | "HBAR"
  | "ZEC"
  | "CRV"
  | "LDO"
  | "DASH"
  | "PUMP"
  | "ASTER"
  | "MEGA"
  | "AERO"
  | "MORPHO"
  | "EIGEN"
  | "VIRTUAL"
  | "FARTCOIN"
  | "GRASS"
  | "APE"
  | "ICP"
  | "PENDLE"
  | "JTO"
  | "ZRO"
  | "ETHFI"
  | "MEME"
  | "MON"
  | "WLFI"
  | "XPL"
  | "SPX"
  | "OKB"
  | "GT"
  | "BSV"
  | "KAS"
  | "AKT"
  | "PI"
  | "XDC";

export type EquityEmblemCode =
  | "NVDA"
  | "TSLA"
  | "AAPL"
  | "MSFT"
  | "AMZN"
  | "META"
  | "GOOGL"
  | "AMD"
  | "PLTR"
  | "COIN"
  | "MSTR"
  | "HOOD"
  | "ORCL"
  | "NFLX"
  | "INTC"
  | "MU"
  | "AVGO"
  | "TSM"
  | "BABA"
  | "COST"
  | "CRWD"
  | "PANW"
  | "RKLB"
  | "DELL"
  | "ARM"
  | "ASML"
  | "IBM"
  | "LLY"
  | "SMH"
  | "SOXL"
  | "EWY"
  | "EWZ"
  | "EWJ"
  | "EWT"
  | "XLE"
  | "SPCX"
  | "ANT"
  | "MRVL"
  | "MRNA"
  | "SNDK"
  | "CRCL"
  | "CRWV"
  | "NBIS"
  | "IREN"
  | "NET"
  | "GLW"
  | "SOFTBANK"
  | "SKHX"
  | "SMSN";

export type IndexEmblemCode =
  | "NAS100"
  | "US30"
  | "US500"
  | "GER40"
  | "UK100"
  | "JPN225"
  | "USIDX"
  | "KR200"
  | "HK50"
  | "US2000"
  | "VIX"
  | "NIFTY"
  | "IBOV"
  | "AUS200"
  | "CHCUSD"
  | "ES35"
  | "EUSTX50"
  | "FRA40"
  | "HSCHKD"
  | "NETH25"
  | "SA40"
  | "SGCSGD"
  | "SWI20"
  | "TW88";

export type DiscToken = CurrencyFlagCode | AssetEmblemCode | EquityEmblemCode | IndexEmblemCode;

export type SymbolLogoSpec =
  | { kind: "pair"; base: DiscToken; quote: CurrencyFlagCode }
  | { kind: "index"; index: IndexEmblemCode; country: CurrencyFlagCode }
  | { kind: "single"; token: AssetEmblemCode | EquityEmblemCode }
  | { kind: "fallback"; monogram: string };

const PAIR_SYMBOL_MAP: Record<string, { base: DiscToken; quote: CurrencyFlagCode }> = {
  EURUSD: { base: "EUR", quote: "USD" },
  GBPUSD: { base: "GBP", quote: "USD" },
  USDJPY: { base: "USD", quote: "JPY" },
  USDCHF: { base: "USD", quote: "CHF" },
  AUDUSD: { base: "AUD", quote: "USD" },
  USDCAD: { base: "USD", quote: "CAD" },
  NZDUSD: { base: "NZD", quote: "USD" },
  EURGBP: { base: "EUR", quote: "GBP" },
  EURJPY: { base: "EUR", quote: "JPY" },
  GBPJPY: { base: "GBP", quote: "JPY" },
  EURCHF: { base: "EUR", quote: "CHF" },
  GBPCHF: { base: "GBP", quote: "CHF" },
  AUDJPY: { base: "AUD", quote: "JPY" },
  CADJPY: { base: "CAD", quote: "JPY" },
  CADCHF: { base: "CAD", quote: "CHF" },
  GBPAUD: { base: "GBP", quote: "AUD" },
  GBPNZD: { base: "GBP", quote: "NZD" },
  XAUUSD: { base: "XAU", quote: "USD" },
  GOLD: { base: "XAU", quote: "USD" },
  XAGUSD: { base: "XAG", quote: "USD" },
  SILVER: { base: "XAG", quote: "USD" },
  XPTUSD: { base: "XPT", quote: "USD" },
  PLATINUM: { base: "XPT", quote: "USD" },
  XPDUSD: { base: "XPD", quote: "USD" },
  PALLADIUM: { base: "XPD", quote: "USD" },
  XCU: { base: "XCU", quote: "USD" },
  XCUUSD: { base: "XCU", quote: "USD" },
  COPPER: { base: "XCU", quote: "USD" },
  XAL: { base: "XAL", quote: "USD" },
  XALUSD: { base: "XAL", quote: "USD" },
  ALUMINIUM: { base: "XAL", quote: "USD" },
  XNI: { base: "XNI", quote: "USD" },
  XNIUSD: { base: "XNI", quote: "USD" },
  XPB: { base: "XPB", quote: "USD" },
  XPBUSD: { base: "XPB", quote: "USD" },
  XTIUSD: { base: "XTI", quote: "USD" },
  CL: { base: "XTI", quote: "USD" },
  XBRUSD: { base: "XBR", quote: "USD" },
  BRENTOIL: { base: "XBR", quote: "USD" },
  BTCUSD: { base: "BTC", quote: "USD" },
  ETHUSD: { base: "ETH", quote: "USD" },
  SOLUSD: { base: "SOL", quote: "USD" },
};

const INDEX_SYMBOL_MAP: Record<
  string,
  { index: IndexEmblemCode; country: CurrencyFlagCode }
> = {
  NAS100: { index: "NAS100", country: "USD" },
  XYZ100: { index: "NAS100", country: "USD" },
  US30: { index: "US30", country: "USD" },
  US500: { index: "US500", country: "USD" },
  SP500: { index: "US500", country: "USD" },
  SPX500: { index: "US500", country: "USD" },
  GER40: { index: "GER40", country: "DE" },
  UK100: { index: "UK100", country: "GBP" },
  JPN225: { index: "JPN225", country: "JPY" },
  JP225: { index: "JPN225", country: "JPY" },
  USIDX: { index: "USIDX", country: "USD" },
  DXY: { index: "USIDX", country: "USD" },
  KR200: { index: "KR200", country: "KR" },
  HK50: { index: "HK50", country: "HK" },
  US2000: { index: "US2000", country: "USD" },
  VIX: { index: "VIX", country: "USD" },
  VOLX: { index: "VIX", country: "USD" },
  NIFTY: { index: "NIFTY", country: "IN" },
  IBOV: { index: "IBOV", country: "BR" },
  AUS200: { index: "AUS200", country: "AUD" },
  CHCUSD: { index: "CHCUSD", country: "CNH" },
  ES35: { index: "ES35", country: "ES" },
  EUSTX50: { index: "EUSTX50", country: "EUR" },
  FRA40: { index: "FRA40", country: "FR" },
  HSCHKD: { index: "HSCHKD", country: "HK" },
  NETH25: { index: "NETH25", country: "NL" },
  SA40: { index: "SA40", country: "ZAR" },
  SGCSGD: { index: "SGCSGD", country: "SGD" },
  SWI20: { index: "SWI20", country: "CHF" },
  TW88: { index: "TW88", country: "TWD" },
};

const KNOWN_CURRENCIES = new Set<CurrencyFlagCode>([
  "USD",
  "EUR",
  "GBP",
  "JPY",
  "CHF",
  "AUD",
  "CAD",
  "NZD",
  "DE",
  "KR",
  "HK",
  "IN",
  "BR",
  "CNH",
  "SGD",
  "ZAR",
  "CZK",
  "DKK",
  "HUF",
  "NOK",
  "PLN",
  "SEK",
  "TRY",
  "CLP",
  "COP",
  "ILS",
  "MXN",
  "THB",
  "TWD",
  "ES",
  "FR",
  "NL",
]);

const CURRENCY_ALIASES: Record<string, CurrencyFlagCode> = {
  HKD: "HK",
  BRL: "BR",
  INR: "IN",
  KRW: "KR",
  CNY: "CNH",
  RMB: "CNH",
};

const KNOWN_ASSETS = new Set<AssetEmblemCode>([
  "XAU",
  "XAG",
  "XPT",
  "XPD",
  "XCU",
  "XAL",
  "XNI",
  "XPB",
  "XTI",
  "XBR",
  "NG",
  "WHEAT",
  "CORN",
  "SOYBEAN",
  "URANIUM",
  "TTF",
  "BTC",
  "ETH",
  "SOL",
  "XRP",
  "DOGE",
  "BNB",
  "HYPE",
  "ADA",
  "SUI",
  "AVAX",
  "LINK",
  "LTC",
  "BCH",
  "DOT",
  "UNI",
  "AAVE",
  "NEAR",
  "ATOM",
  "OP",
  "ARB",
  "TRX",
  "XLM",
  "XMR",
  "TON",
  "TAO",
  "APT",
  "TIA",
  "INJ",
  "SEI",
  "ENA",
  "ONDO",
  "PAXG",
  "PEPE",
  "SHIB",
  "BONK",
  "WIF",
  "PENGU",
  "TRUMP",
  "FIL",
  "PYTH",
  "JUP",
  "RENDER",
  "FET",
  "WLD",
  "STRK",
  "POL",
  "ALGO",
  "HBAR",
  "ZEC",
  "CRV",
  "LDO",
  "DASH",
  "PUMP",
  "ASTER",
  "MEGA",
  "AERO",
  "MORPHO",
  "EIGEN",
  "VIRTUAL",
  "FARTCOIN",
  "GRASS",
  "APE",
  "ICP",
  "PENDLE",
  "JTO",
  "ZRO",
  "ETHFI",
  "MEME",
  "MON",
  "WLFI",
  "XPL",
  "SPX",
  "OKB",
  "GT",
  "BSV",
  "KAS",
  "AKT",
  "PI",
  "XDC",
]);

const KNOWN_EQUITIES = new Set<EquityEmblemCode>([
  "NVDA",
  "TSLA",
  "AAPL",
  "MSFT",
  "AMZN",
  "META",
  "GOOGL",
  "AMD",
  "PLTR",
  "COIN",
  "MSTR",
  "HOOD",
  "ORCL",
  "NFLX",
  "INTC",
  "MU",
  "AVGO",
  "TSM",
  "BABA",
  "COST",
  "CRWD",
  "PANW",
  "RKLB",
  "DELL",
  "ARM",
  "ASML",
  "IBM",
  "LLY",
  "SMH",
  "SOXL",
  "EWY",
  "EWZ",
  "EWJ",
  "EWT",
  "XLE",
  "SPCX",
  "ANT",
  "MRVL",
  "MRNA",
  "SNDK",
  "CRCL",
  "CRWV",
  "NBIS",
  "IREN",
  "NET",
  "GLW",
  "SOFTBANK",
  "SKHX",
  "SMSN",
]);

const ASSET_ALIASES: Record<string, AssetEmblemCode> = {
  NATGAS: "NG",
  KPEPE: "PEPE",
  KSHIB: "SHIB",
  KBONK: "BONK",
  MATIC: "POL",
  XAUT: "XAU",
};

const EQUITY_ALIASES: Record<string, EquityEmblemCode> = {
  NVDAG: "NVDA",
  AMDG: "AMD",
  MSTRG: "MSTR",
  ORCLG: "ORCL",
  MRVLG: "MRVL",
  SNDKG: "SNDK",
  SOXLG: "SOXL",
  SPCXG: "SPCX",
  CRWVG: "CRWV",
  ANTG: "ANT",
  MUG: "MU",
};

const INDEX_ALIASES: Record<string, IndexEmblemCode> = {
  QQQG: "NAS100",
};

function normalizeSymbol(symbol: string): string {
  const trimmed = symbol.trim();
  const withoutDex = trimmed.includes(":") ? trimmed.split(":", 2)[1] ?? trimmed : trimmed;
  return withoutDex
    .toUpperCase()
    .replace(/[\s/_-]+/g, "")
    .replace(/\.[A-Z0-9]+$/, "");
}

/**
 * Resolves a trading symbol into its paired flag/asset/index/equity artwork specification.
 */
export function resolveSymbolLogoSpec(symbol: string): SymbolLogoSpec {
  const clean = normalizeSymbol(symbol);
  if (!clean) return { kind: "fallback", monogram: "?" };

  const exactPair = PAIR_SYMBOL_MAP[clean];
  if (exactPair) {
    return { kind: "pair", base: exactPair.base, quote: exactPair.quote };
  }

  const exactIndex = INDEX_SYMBOL_MAP[clean];
  if (exactIndex) {
    return { kind: "index", index: exactIndex.index, country: exactIndex.country };
  }

  const aliasedAsset = ASSET_ALIASES[clean];
  if (aliasedAsset) {
    return { kind: "single", token: aliasedAsset };
  }

  const aliasedEquity = EQUITY_ALIASES[clean];
  if (aliasedEquity) {
    return { kind: "single", token: aliasedEquity };
  }

  const aliasedIndex = INDEX_ALIASES[clean];
  if (aliasedIndex) {
    return { kind: "index", index: aliasedIndex, country: "USD" };
  }

  if (KNOWN_EQUITIES.has(clean as EquityEmblemCode)) {
    return { kind: "single", token: clean as EquityEmblemCode };
  }

  if (KNOWN_ASSETS.has(clean as AssetEmblemCode)) {
    return { kind: "single", token: clean as AssetEmblemCode };
  }

  for (const suffix of ["USDT", "USDC", "USD"] as const) {
    if (clean.endsWith(suffix) && clean.length > suffix.length) {
      const rawBase = clean.slice(0, -suffix.length);
      if (INDEX_ALIASES[rawBase]) {
        return { kind: "index", index: INDEX_ALIASES[rawBase]!, country: "USD" };
      }
      if (EQUITY_ALIASES[rawBase]) {
        return { kind: "single", token: EQUITY_ALIASES[rawBase]! };
      }
      const base = ASSET_ALIASES[rawBase] ?? (rawBase as AssetEmblemCode);
      if (KNOWN_ASSETS.has(base)) {
        return { kind: "pair", base, quote: "USD" };
      }
    }
  }

  if (clean.length === 6) {
    const rawBase = clean.slice(0, 3);
    const rawQuote = clean.slice(3, 6);
    const base = CURRENCY_ALIASES[rawBase] ?? rawBase;
    const quote = (CURRENCY_ALIASES[rawQuote] ?? rawQuote) as CurrencyFlagCode;
    if (
      KNOWN_CURRENCIES.has(quote) &&
      (KNOWN_CURRENCIES.has(base as CurrencyFlagCode) ||
        KNOWN_ASSETS.has(base as AssetEmblemCode))
    ) {
      return { kind: "pair", base: base as DiscToken, quote };
    }
  }

  return { kind: "fallback", monogram: clean.slice(0, 3) };
}

function renderUsdSvg() {
  const stripes = [0, 3.43, 6.86, 10.29, 13.72, 17.15, 20.58];
  const starCoords = [
    [2.3, 2.5],
    [5.4, 2.5],
    [8.5, 2.5],
    [3.85, 5.2],
    [6.95, 5.2],
    [2.3, 7.9],
    [5.4, 7.9],
    [8.5, 7.9],
    [3.85, 10.6],
    [6.95, 10.6],
  ];
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#FFFFFF" />
      {stripes.map((y, idx) =>
        idx % 2 === 0 ? (
          <rect key={y} x="0" y={y} width="24" height="3.43" fill="#B22234" />
        ) : null,
      )}
      <rect x="0" y="0" width="11.2" height="13.72" fill="#3C3B6E" />
      {starCoords.map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r="0.72" fill="#FFFFFF" />
      ))}
    </svg>
  );
}

function renderEurSvg() {
  const stars = Array.from({ length: 12 }, (_, idx) => {
    const angle = (idx * Math.PI * 2) / 12 - Math.PI / 2;
    return [12 + Math.cos(angle) * 7.2, 12 + Math.sin(angle) * 7.2] as const;
  });
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#003399" />
      {stars.map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r="1.15" fill="#FFCC00" />
      ))}
    </svg>
  );
}

function renderGbpSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#012169" />
      <path d="M-2 -2 L26 26 M26 -2 L-2 26" stroke="#FFFFFF" strokeWidth="4.6" />
      <path d="M-2 -2 L26 26 M26 -2 L-2 26" stroke="#C8102E" strokeWidth="2.1" />
      <path d="M12 -2 V26 M-2 12 H26" stroke="#FFFFFF" strokeWidth="6.4" />
      <path d="M12 -2 V26 M-2 12 H26" stroke="#C8102E" strokeWidth="3.6" />
    </svg>
  );
}

function renderJpySvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#F8FAFC" />
      <circle cx="12" cy="12" r="5.4" fill="#BC002D" />
    </svg>
  );
}

function renderChfSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#D52B1E" />
      <rect x="9.8" y="5.2" width="4.4" height="13.6" rx="0.4" fill="#FFFFFF" />
      <rect x="5.2" y="9.8" width="13.6" height="4.4" rx="0.4" fill="#FFFFFF" />
    </svg>
  );
}

function renderUnionCanton() {
  return (
    <g>
      <rect x="0" y="0" width="12.5" height="12.5" fill="#012169" />
      <path d="M0 0 L12.5 12.5 M12.5 0 L0 12.5" stroke="#FFFFFF" strokeWidth="2.4" />
      <path d="M0 0 L12.5 12.5 M12.5 0 L0 12.5" stroke="#C8102E" strokeWidth="1.1" />
      <path d="M6.25 0 V12.5 M0 6.25 H12.5" stroke="#FFFFFF" strokeWidth="3.2" />
      <path d="M6.25 0 V12.5 M0 6.25 H12.5" stroke="#C8102E" strokeWidth="1.8" />
    </g>
  );
}

function renderAudSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#00008B" />
      {renderUnionCanton()}
      <circle cx="6.25" cy="17.8" r="1.95" fill="#FFFFFF" />
      <circle cx="17.8" cy="5.8" r="1.15" fill="#FFFFFF" />
      <circle cx="20.4" cy="10.4" r="1.05" fill="#FFFFFF" />
      <circle cx="15.2" cy="11.6" r="1.05" fill="#FFFFFF" />
      <circle cx="17.8" cy="16.8" r="1.25" fill="#FFFFFF" />
    </svg>
  );
}

function renderCadSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#FFFFFF" />
      <rect x="0" y="0" width="6.2" height="24" fill="#D80621" />
      <rect x="17.8" y="0" width="6.2" height="24" fill="#D80621" />
      <path
        d="M12 5.4 L13.1 8.5 L15.5 7.9 L14.6 10.6 L16.8 11.4 L15.6 12.7 L16.2 14.3 L12.7 13.7 L12.7 18.2 H11.3 V13.7 L7.8 14.3 L8.4 12.7 L7.2 11.4 L9.4 10.6 L8.5 7.9 L10.9 8.5 Z"
        fill="#D80621"
      />
    </svg>
  );
}

function renderNzdSvg() {
  const stars = [
    [17.6, 5.8],
    [20.4, 10.4],
    [15.2, 11.4],
    [17.6, 17.0],
  ];
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#00247D" />
      {renderUnionCanton()}
      {stars.map(([cx, cy], i) => (
        <circle
          key={i}
          cx={cx}
          cy={cy}
          r="1.35"
          fill="#CC142B"
          stroke="#FFFFFF"
          strokeWidth="0.7"
        />
      ))}
    </svg>
  );
}

function renderDeSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect x="0" y="0" width="24" height="8" fill="#111111" />
      <rect x="0" y="8" width="24" height="8" fill="#DD0000" />
      <rect x="0" y="16" width="24" height="8" fill="#FFCE00" />
    </svg>
  );
}

function renderKrSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#FFFFFF" />
      <circle cx="12" cy="12" r="5.6" fill="#CD2E3A" />
      <path d="M6.4 12 A5.6 5.6 0 0 0 17.6 12 A2.8 2.8 0 0 1 12 12 A2.8 2.8 0 0 0 6.4 12 Z" fill="#0047A0" />
      <path d="M4.2 6.8 L6.8 4.2 M17.2 4.2 L19.8 6.8 M4.2 17.2 L6.8 19.8 M17.2 19.8 L19.8 17.2" stroke="#111827" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function renderHkSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#DE2910" />
      <circle cx="12" cy="8.5" r="2.1" fill="#FFFFFF" />
      <circle cx="15.3" cy="10.9" r="2.1" fill="#FFFFFF" />
      <circle cx="14" cy="14.7" r="2.1" fill="#FFFFFF" />
      <circle cx="10" cy="14.7" r="2.1" fill="#FFFFFF" />
      <circle cx="8.7" cy="10.9" r="2.1" fill="#FFFFFF" />
      <circle cx="12" cy="12" r="1.4" fill="#DE2910" />
    </svg>
  );
}

function renderInSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect x="0" y="0" width="24" height="8" fill="#FF9933" />
      <rect x="0" y="8" width="24" height="8" fill="#FFFFFF" />
      <rect x="0" y="16" width="24" height="8" fill="#138808" />
      <circle cx="12" cy="12" r="2.6" fill="none" stroke="#000080" strokeWidth="1.2" />
    </svg>
  );
}

function renderBrSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#009B3A" />
      <polygon points="12,3.5 21,12 12,20.5 3,12" fill="#FEDF00" />
      <circle cx="12" cy="12" r="4.1" fill="#002776" />
    </svg>
  );
}

function renderMetalIngotSvg(bg: string, rim: string, top: string, body: string, hi: string) {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill={bg} />
      <circle cx="12" cy="12" r="10" fill={rim} />
      <path d="M3 10 A10 10 0 0 1 19 5.5" fill="none" stroke={hi} strokeWidth="1.4" strokeOpacity="0.65" />
      <polygon points="7.5,8.2 16.5,8.2 18.8,15.8 5.2,15.8" fill={top} />
      <polygon points="8.6,9.5 15.4,9.5 16.8,14.5 7.2,14.5" fill={body} />
      <polygon points="8.6,9.5 15.4,9.5 14.3,11.3 9.7,11.3" fill={hi} />
    </svg>
  );
}

function renderGasFlameSvg(bg: string, outer: string, inner: string) {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill={bg} />
      <path
        d="M12.4 4.2 C12.4 4.2 17.5 9.2 17.5 13.7 A5.5 5.5 0 1 1 6.5 13.7 C6.5 10.6 8.8 7.8 10.2 6.6 C10.0 8.5 11.2 9.4 12.1 9.0 C12.6 7.4 12.4 4.2 12.4 4.2 Z"
        fill={outer}
      />
      <path
        d="M12 11.2 C12 11.2 14.6 13.5 14.6 15.6 A2.6 2.6 0 1 1 9.4 15.6 C9.4 13.5 12 11.2 12 11.2 Z"
        fill={inner}
      />
    </svg>
  );
}

function renderGrainSvg(bg: string, fill: string, hi: string) {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill={bg} />
      <path d="M12 5 V19" stroke={hi} strokeWidth="1.5" strokeLinecap="round" />
      <ellipse cx="9.2" cy="8.4" rx="2.3" ry="1.3" transform="rotate(-35 9.2 8.4)" fill={fill} />
      <ellipse cx="14.8" cy="8.4" rx="2.3" ry="1.3" transform="rotate(35 14.8 8.4)" fill={fill} />
      <ellipse cx="9.2" cy="12" rx="2.5" ry="1.35" transform="rotate(-35 9.2 12)" fill={fill} />
      <ellipse cx="14.8" cy="12" rx="2.5" ry="1.35" transform="rotate(35 14.8 12)" fill={fill} />
      <ellipse cx="9.2" cy="15.6" rx="2.3" ry="1.3" transform="rotate(-35 9.2 15.6)" fill={fill} />
      <ellipse cx="14.8" cy="15.6" rx="2.3" ry="1.3" transform="rotate(35 14.8 15.6)" fill={fill} />
    </svg>
  );
}

function renderUraniumSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#052E16" />
      <circle cx="12" cy="12" r="2.1" fill="#4ADE80" />
      <ellipse cx="12" cy="12" rx="7.6" ry="3.1" fill="none" stroke="#4ADE80" strokeWidth="1.25" />
      <ellipse cx="12" cy="12" rx="7.6" ry="3.1" transform="rotate(60 12 12)" fill="none" stroke="#4ADE80" strokeWidth="1.25" />
      <ellipse cx="12" cy="12" rx="7.6" ry="3.1" transform="rotate(120 12 12)" fill="none" stroke="#4ADE80" strokeWidth="1.25" />
    </svg>
  );
}

function renderXrpSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#181C24" />
      <path d="M6.2 6.5 L10.7 10.6 C11.4 11.2 12.6 11.2 13.3 10.6 L17.8 6.5" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
      <path d="M6.2 17.5 L10.7 13.4 C11.4 12.8 12.6 12.8 13.3 13.4 L17.8 17.5" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function renderBnbSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#F0B90B" />
      <polygon points="12,5.6 15.1,8.7 13.7,10.1 12,8.4 10.3,10.1 8.9,8.7" fill="#FFFFFF" />
      <polygon points="6.6,11 8,12.4 6.6,13.8 5.2,12.4" fill="#FFFFFF" />
      <polygon points="17.4,11 18.8,12.4 17.4,13.8 16,12.4" fill="#FFFFFF" />
      <polygon points="12,10.6 13.8,12.4 12,14.2 10.2,12.4" fill="#FFFFFF" />
      <polygon points="12,18.4 15.1,15.3 13.7,13.9 12,15.6 10.3,13.9 8.9,15.3" fill="#FFFFFF" />
    </svg>
  );
}

function renderHypeSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#07221D" />
      <path d="M6.2 12 C6.2 8.7 8.4 7.2 10.4 9.5 C11.6 10.9 12.4 13.1 13.6 14.5 C15.6 16.8 17.8 15.3 17.8 12 C17.8 8.7 15.6 7.2 13.6 9.5 C12.4 10.9 11.6 13.1 10.4 14.5 C8.4 16.8 6.2 15.3 6.2 12 Z" fill="#50E3C2" />
    </svg>
  );
}

function renderSuiSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#1A6BFF" />
      <path d="M12 5.2 C12 5.2 16.8 10.8 16.8 14.1 A4.8 4.8 0 1 1 7.2 14.1 C7.2 10.8 12 5.2 12 5.2 Z" fill="none" stroke="#FFFFFF" strokeWidth="1.9" />
      <path d="M8.8 14.5 C10.4 13.2 13.6 15.8 15.2 14.2" fill="none" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function renderAvaxSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#E84142" />
      <polygon points="12,5.6 17.6,16.8 14.3,16.8 12,12 9.7,16.8 6.4,16.8" fill="#FFFFFF" />
      <polygon points="15.8,13.6 18.1,16.8 14.9,16.8" fill="#FFFFFF" fillOpacity="0.85" />
    </svg>
  );
}

function renderLinkSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#2A5ADA" />
      <polygon points="12,5.2 17.8,8.6 17.8,15.4 12,18.8 6.2,15.4 6.2,8.6" fill="none" stroke="#FFFFFF" strokeWidth="2.3" strokeLinejoin="round" />
    </svg>
  );
}

function renderDotSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#E6007A" />
      <ellipse cx="12" cy="6.6" rx="2.8" ry="1.8" fill="#FFFFFF" />
      <ellipse cx="12" cy="17.4" rx="2.8" ry="1.8" fill="#FFFFFF" />
      <ellipse cx="7.3" cy="9.3" rx="1.8" ry="2.6" transform="rotate(-30 7.3 9.3)" fill="#FFFFFF" />
      <ellipse cx="16.7" cy="14.7" rx="1.8" ry="2.6" transform="rotate(-30 16.7 14.7)" fill="#FFFFFF" />
      <ellipse cx="16.7" cy="9.3" rx="1.8" ry="2.6" transform="rotate(30 16.7 9.3)" fill="#FFFFFF" />
      <ellipse cx="7.3" cy="14.7" rx="1.8" ry="2.6" transform="rotate(30 7.3 14.7)" fill="#FFFFFF" />
    </svg>
  );
}

function renderTonSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#0098EA" />
      <polygon points="6.6,7.8 17.4,7.8 12,17.8" fill="none" stroke="#FFFFFF" strokeWidth="1.9" strokeLinejoin="round" />
      <path d="M12 7.8 V17.2" stroke="#FFFFFF" strokeWidth="1.7" />
    </svg>
  );
}

function renderAdaSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#0033AD" />
      <circle cx="12" cy="12" r="1.5" fill="#FFFFFF" />
      <circle cx="12" cy="7.2" r="1.15" fill="#FFFFFF" />
      <circle cx="12" cy="16.8" r="1.15" fill="#FFFFFF" />
      <circle cx="7.8" cy="9.6" r="1.15" fill="#FFFFFF" />
      <circle cx="16.2" cy="9.6" r="1.15" fill="#FFFFFF" />
      <circle cx="7.8" cy="14.4" r="1.15" fill="#FFFFFF" />
      <circle cx="16.2" cy="14.4" r="1.15" fill="#FFFFFF" />
    </svg>
  );
}

function renderNvdaSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#76B900" />
      <path d="M5.5 12.2 C7.8 8.3 13.6 7.8 17.4 10.6 C14.6 10.2 12.1 11.1 11 12.8 C12.4 13.8 14.5 13.7 16.5 12.4 C15.2 15.1 10.2 16.2 6.8 13.6" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function renderTslaSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#CC0000" />
      <path d="M6.2 8.2 Q12 6.5 17.8 8.2 L16.7 9.9 Q12 8.7 7.3 9.9 Z" fill="#FFFFFF" />
      <path d="M10.8 9.6 H13.2 L12 18.2 Z" fill="#FFFFFF" />
    </svg>
  );
}

function renderAaplSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#18181B" />
      <path d="M12.4 7.7 C13.1 6.8 14.3 6.2 14.3 6.2 C14.3 6.2 14.5 7.4 13.7 8.2 C13.0 9.0 12.0 8.9 12.0 8.9 C12.0 8.9 11.8 8.4 12.4 7.7 Z" fill="#F4F4F5" />
      <path d="M12 9.4 C10.6 9.4 9.7 8.9 8.7 9.0 C7.3 9.1 6.2 10.3 6.2 12.5 C6.2 15.3 8.1 18.0 9.6 18.0 C10.4 18.0 10.9 17.5 12.0 17.5 C13.1 17.5 13.5 18.0 14.4 18.0 C15.9 18.0 17.5 15.6 17.8 14.4 C16.0 13.6 15.8 11.3 17.4 10.4 C16.6 9.3 15.4 8.9 14.4 9.0 C13.4 9.0 12.8 9.4 12 9.4 Z" fill="#F4F4F5" />
    </svg>
  );
}

function renderMsftSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#18181B" />
      <rect x="5.5" y="5.5" width="5.8" height="5.8" fill="#F25022" />
      <rect x="12.7" y="5.5" width="5.8" height="5.8" fill="#7FBA00" />
      <rect x="5.5" y="12.7" width="5.8" height="5.8" fill="#00A4EF" />
      <rect x="12.7" y="12.7" width="5.8" height="5.8" fill="#FFB900" />
    </svg>
  );
}

function renderMetaSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#0668E1" />
      <path d="M5.5 14.5 C5.5 10.2 8.2 8.2 10.2 10.4 C11.4 11.7 12.6 14.3 13.8 15.6 C15.8 17.8 18.5 15.8 18.5 11.5 C18.5 8.8 16.4 7.7 14.5 9.8 C13.3 11.1 12.0 13.7 10.8 15.0 C8.8 17.2 5.5 16.5 5.5 14.5 Z" fill="none" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" />
    </svg>
  );
}

function renderGooglSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#FFFFFF" />
      <path d="M17.5 12.2 H12 V14.6 H15.3 C14.9 16.1 13.6 17.0 12 17.0 A5.0 5.0 0 1 1 15.3 8.2 L17.1 6.4 A7.5 7.5 0 1 0 12 19.5 C16.3 19.5 19.3 16.4 19.3 12.2 Z" fill="#4285F4" />
      <path d="M5.6 8.4 L7.7 9.9 A4.9 4.9 0 0 1 15.3 8.2 L17.1 6.4 A7.5 7.5 0 0 0 5.6 8.4 Z" fill="#EA4335" />
      <path d="M5.6 15.6 L7.7 14.1 A4.9 4.9 0 0 1 7.7 9.9 L5.6 8.4 A7.5 7.5 0 0 0 5.6 15.6 Z" fill="#FBBC05" />
      <path d="M12 19.5 C14.1 19.5 15.9 18.8 17.2 17.5 L15.0 15.8 C14.2 16.5 13.2 17.0 12 17.0 A5.0 5.0 0 0 1 7.7 14.1 L5.6 15.6 A7.5 7.5 0 0 0 12 19.5 Z" fill="#34A853" />
    </svg>
  );
}

function renderAmznSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#131921" />
      <text x="12" y="13.8" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="800" fontFamily="ui-sans-serif, system-ui, sans-serif">a</text>
      <path d="M6.8 16.2 Q12 19.0 17.2 16.2" fill="none" stroke="#FF9900" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M15.8 15.4 L17.5 16.1 L16.6 17.6" fill="none" stroke="#FF9900" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function renderAmdSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#18181B" />
      <polygon points="6.2,6.2 17.8,6.2 17.8,17.8 14.5,14.5 14.5,9.5 9.5,9.5" fill="#ED1C24" />
      <polygon points="6.2,12.2 9.8,12.2 9.8,14.2 11.8,14.2 11.8,17.8 6.2,17.8" fill="#FFFFFF" />
    </svg>
  );
}

function renderBadgeEmblemSvg(
  bg: string,
  text: string,
  options?: { fg?: string; fontSize?: number; accentBar?: string },
) {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill={bg} />
      {options?.accentBar ? (
        <rect x="4.5" y="18.2" width="15" height="2.1" rx="1.05" fill={options.accentBar} />
      ) : null}
      <text
        x="12"
        y={options?.accentBar ? "14.3" : "15.1"}
        textAnchor="middle"
        fill={options?.fg ?? "#FFFFFF"}
        fontSize={options?.fontSize ?? (text.length >= 4 ? 7.2 : text.length === 3 ? 8.4 : 10.4)}
        fontWeight="800"
        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        letterSpacing="-0.4"
      >
        {text}
      </text>
    </svg>
  );
}

const BADGE_EMBLEMS: Partial<
  Record<AssetEmblemCode | EquityEmblemCode, { bg: string; label: string; fg?: string; accent?: string }>
> = {
  // Crypto
  DOGE: { bg: "#C2A633", label: "Ð", accent: "#FEF08A" },
  LTC: { bg: "#345D9D", label: "Ł" },
  BCH: { bg: "#0AC18E", label: "BCH" },
  UNI: { bg: "#FF007A", label: "UNI" },
  AAVE: { bg: "#6B4E9B", label: "AAVE", accent: "#2EBAC6" },
  NEAR: { bg: "#18181B", label: "N", accent: "#22C55E" },
  ATOM: { bg: "#2E3148", label: "ATM", accent: "#818CF8" },
  OP: { bg: "#FF0420", label: "OP" },
  ARB: { bg: "#1E293B", label: "ARB", accent: "#28A0F0" },
  TRX: { bg: "#D90429", label: "TRX" },
  XLM: { bg: "#141820", label: "XLM", accent: "#38BDF8" },
  XMR: { bg: "#FF6600", label: "M" },
  TAO: { bg: "#111827", label: "τ", accent: "#E5E7EB" },
  APT: { bg: "#111827", label: "APT", accent: "#2DD4BF" },
  TIA: { bg: "#7B2BF9", label: "TIA" },
  INJ: { bg: "#0F172A", label: "INJ", accent: "#00F2FE" },
  SEI: { bg: "#9E1F29", label: "SEI" },
  ENA: { bg: "#18181B", label: "ENA", accent: "#A3E635" },
  ONDO: { bg: "#0F172A", label: "OND", accent: "#38BDF8" },
  PAXG: { bg: "#CA8A04", label: "PAX", accent: "#FEF08A" },
  PEPE: { bg: "#3E9B4F", label: "PEP" },
  SHIB: { bg: "#DC2626", label: "SHB", accent: "#FACC15" },
  BONK: { bg: "#EA580C", label: "BNK", accent: "#FEF08A" },
  WIF: { bg: "#78350F", label: "WIF" },
  PENGU: { bg: "#0284C7", label: "PNG" },
  TRUMP: { bg: "#1E3A8A", label: "TRM", accent: "#FACC15" },
  FIL: { bg: "#0090FF", label: "FIL" },
  PYTH: { bg: "#5B21B6", label: "PYT" },
  JUP: { bg: "#064E3B", label: "JUP", accent: "#19FB9B" },
  RENDER: { bg: "#18181B", label: "RND", accent: "#EF4444" },
  FET: { bg: "#1D2951", label: "FET", accent: "#38BDF8" },
  WLD: { bg: "#18181B", label: "WLD" },
  STRK: { bg: "#1E1B4B", label: "STRK", accent: "#EC4899" },
  POL: { bg: "#8247E5", label: "POL" },
  ALGO: { bg: "#18181B", label: "ALG" },
  HBAR: { bg: "#18181B", label: "ℏ" },
  ZEC: { bg: "#B45309", label: "Z", accent: "#FDE047" },
  CRV: { bg: "#1E3A8A", label: "CRV", accent: "#F97316" },
  LDO: { bg: "#0284C7", label: "LDO" },
  DASH: { bg: "#008CE7", label: "DSH" },
  PUMP: { bg: "#15803D", label: "PMP", accent: "#86EFAC" },
  ASTER: { bg: "#0F172A", label: "AST", accent: "#F59E0B" },
  MEGA: { bg: "#4C1D95", label: "MGA" },
  AERO: { bg: "#0052FF", label: "AER" },
  MORPHO: { bg: "#1D4ED8", label: "MRP" },
  EIGEN: { bg: "#1E1B4B", label: "EIG", accent: "#A78BFA" },
  VIRTUAL: { bg: "#0F766E", label: "VRT" },
  FARTCOIN: { bg: "#3F6212", label: "FRT" },
  GRASS: { bg: "#166534", label: "GRS", accent: "#86EFAC" },
  APE: { bg: "#0054F9", label: "APE" },
  ICP: { bg: "#3B00B9", label: "ICP", accent: "#F15A24" },
  PENDLE: { bg: "#0F172A", label: "PND", accent: "#15B8A6" },
  JTO: { bg: "#111827", label: "JTO", accent: "#10B981" },
  ZRO: { bg: "#18181B", label: "ZRO" },
  ETHFI: { bg: "#311B92", label: "EFI", accent: "#38BDF8" },
  MEME: { bg: "#18181B", label: "MEME" },
  MON: { bg: "#4C1D95", label: "MON", accent: "#C084FC" },
  WLFI: { bg: "#1E293B", label: "WLFI", accent: "#F59E0B" },
  XPL: { bg: "#0F766E", label: "XPL" },
  SPX: { bg: "#1D4ED8", label: "SPX" },
  OKB: { bg: "#111827", label: "OKB" },
  GT: { bg: "#0F766E", label: "GT", accent: "#34D399" },
  BSV: { bg: "#CA8A04", label: "BSV" },
  KAS: { bg: "#0F766E", label: "KAS", accent: "#6EE7B7" },
  AKT: { bg: "#BE123C", label: "AKT" },
  PI: { bg: "#581C87", label: "π", accent: "#FACC15" },
  XDC: { bg: "#0369A1", label: "XDC" },
  SOYBEAN: { bg: "#713F12", label: "SOY", accent: "#FACC15" },
  // Equities
  PLTR: { bg: "#111827", label: "PLTR", accent: "#94A3B8" },
  COIN: { bg: "#0052FF", label: "COIN" },
  MSTR: { bg: "#D97706", label: "MSTR" },
  HOOD: { bg: "#14532D", label: "HOOD", accent: "#4ADE80" },
  ORCL: { bg: "#C74634", label: "ORCL" },
  NFLX: { bg: "#B91C1C", label: "N", accent: "#FCA5A5" },
  INTC: { bg: "#0068B5", label: "INTC" },
  MU: { bg: "#0054A6", label: "MU" },
  AVGO: { bg: "#CC092F", label: "AVGO" },
  TSM: { bg: "#991B1B", label: "TSM", accent: "#FDE68A" },
  BABA: { bg: "#EA580C", label: "BABA" },
  COST: { bg: "#E31837", label: "COST", accent: "#3B82F6" },
  CRWD: { bg: "#BE123C", label: "CRWD" },
  PANW: { bg: "#EA580C", label: "PANW" },
  RKLB: { bg: "#0F172A", label: "RKLB", accent: "#EF4444" },
  DELL: { bg: "#007DB8", label: "DELL" },
  ARM: { bg: "#0091BD", label: "ARM" },
  ASML: { bg: "#0F238C", label: "ASML" },
  IBM: { bg: "#054ADA", label: "IBM" },
  LLY: { bg: "#D52B1E", label: "LLY" },
  SMH: { bg: "#1E3A8A", label: "SMH" },
  SOXL: { bg: "#15803D", label: "SOXL" },
  EWY: { bg: "#0047A0", label: "EWY" },
  EWZ: { bg: "#009B3A", label: "EWZ" },
  EWJ: { bg: "#BC002D", label: "EWJ" },
  EWT: { bg: "#1D4ED8", label: "EWT" },
  XLE: { bg: "#B45309", label: "XLE" },
  SPCX: { bg: "#0F172A", label: "SPX", accent: "#38BDF8" },
  ANT: { bg: "#78350F", label: "ANT", accent: "#FDBA74" },
  MRVL: { bg: "#991B1B", label: "MRVL" },
  MRNA: { bg: "#0369A1", label: "MRNA" },
  SNDK: { bg: "#B91C1C", label: "SNDK" },
  CRCL: { bg: "#0369A1", label: "CRCL" },
  CRWV: { bg: "#1E293B", label: "CRWV" },
  NBIS: { bg: "#1E1B4B", label: "NBIS" },
  IREN: { bg: "#065F46", label: "IREN" },
  NET: { bg: "#EA580C", label: "NET" },
  GLW: { bg: "#005596", label: "GLW" },
  SOFTBANK: { bg: "#52525B", label: "SFTB" },
  SKHX: { bg: "#991B1B", label: "SKHX" },
  SMSN: { bg: "#1428A0", label: "SMSN" },
};

const FALLBACK_PALETTE = [
  "#0F766E",
  "#1D4ED8",
  "#6D28D9",
  "#B45309",
  "#BE123C",
  "#0369A1",
  "#4338CA",
  "#15803D",
];

function fallbackColorForMonogram(monogram: string): string {
  let sum = 0;
  for (let i = 0; i < monogram.length; i++) sum += monogram.charCodeAt(i);
  return FALLBACK_PALETTE[sum % FALLBACK_PALETTE.length]!;
}

function renderTriBandSvg(c1: string, c2: string, c3: string, vertical = false) {
  return vertical ? (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect x="0" y="0" width="8" height="24" fill={c1} />
      <rect x="8" y="0" width="8" height="24" fill={c2} />
      <rect x="16" y="0" width="8" height="24" fill={c3} />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect x="0" y="0" width="24" height="8" fill={c1} />
      <rect x="0" y="8" width="24" height="8" fill={c2} />
      <rect x="0" y="16" width="24" height="8" fill={c3} />
    </svg>
  );
}

function renderNordicCrossSvg(bg: string, crossOuter: string, crossInner?: string) {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill={bg} />
      <rect x="7" y="0" width="4.4" height="24" fill={crossOuter} />
      <rect x="0" y="9.8" width="24" height="4.4" fill={crossOuter} />
      {crossInner ? (
        <>
          <rect x="8.1" y="0" width="2.2" height="24" fill={crossInner} />
          <rect x="0" y="10.9" width="24" height="2.2" fill={crossInner} />
        </>
      ) : null}
    </svg>
  );
}

function renderCnhSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#DE2910" />
      <polygon points="6.2,3.4 7.0,5.7 9.4,5.7 7.5,7.1 8.2,9.4 6.2,8.0 4.2,9.4 4.9,7.1 3.0,5.7 5.4,5.7" fill="#FFDE00" />
      <circle cx="11.2" cy="4.2" r="0.85" fill="#FFDE00" />
      <circle cx="12.6" cy="6.2" r="0.85" fill="#FFDE00" />
      <circle cx="12.4" cy="8.7" r="0.85" fill="#FFDE00" />
      <circle cx="10.8" cy="10.4" r="0.85" fill="#FFDE00" />
    </svg>
  );
}

function renderSgdSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect x="0" y="0" width="24" height="12" fill="#EF3340" />
      <rect x="0" y="12" width="24" height="12" fill="#FFFFFF" />
      <circle cx="7.2" cy="6.2" r="3.4" fill="#FFFFFF" />
      <circle cx="8.6" cy="6.2" r="2.9" fill="#EF3340" />
    </svg>
  );
}

function renderTrySvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#E30A17" />
      <circle cx="10.8" cy="12" r="4.8" fill="#FFFFFF" />
      <circle cx="12.2" cy="12" r="3.8" fill="#E30A17" />
      <polygon points="15.8,10.2 16.4,11.6 17.9,11.6 16.7,12.5 17.1,13.9 15.8,13.1 14.5,13.9 14.9,12.5 13.7,11.6 15.2,11.6" fill="#FFFFFF" />
    </svg>
  );
}

function renderZarSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect x="0" y="0" width="24" height="8" fill="#E03C31" />
      <rect x="0" y="8" width="24" height="8" fill="#FFFFFF" />
      <rect x="0" y="16" width="24" height="8" fill="#001489" />
      <polygon points="0,3.5 11,12 0,20.5" fill="#111827" />
      <path d="M0 1.8 L11.5 10.6 H24 V13.4 H11.5 L0 22.2" fill="none" stroke="#007749" strokeWidth="3.2" />
    </svg>
  );
}

function renderTwdSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#FE0000" />
      <rect x="0" y="0" width="12.5" height="12.5" fill="#000095" />
      <circle cx="6.25" cy="6.25" r="3.1" fill="#FFFFFF" />
    </svg>
  );
}

function renderIlsSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#FFFFFF" />
      <rect x="0" y="3.2" width="24" height="3.2" fill="#0038B8" />
      <rect x="0" y="17.6" width="24" height="3.2" fill="#0038B8" />
      <polygon points="12,7.6 15.6,14 8.4,14" fill="none" stroke="#0038B8" strokeWidth="1.2" />
      <polygon points="12,16.4 15.6,10 8.4,10" fill="none" stroke="#0038B8" strokeWidth="1.2" />
    </svg>
  );
}

function renderXauSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#B45309" />
      <circle cx="12" cy="12" r="10" fill="#D97706" />
      <path d="M3 10 A10 10 0 0 1 19 5.5" fill="none" stroke="#FDE68A" strokeWidth="1.5" strokeOpacity="0.65" />
      <polygon points="7.5,8.2 16.5,8.2 18.8,15.8 5.2,15.8" fill="#FDE68A" />
      <polygon points="8.6,9.5 15.4,9.5 16.8,14.5 7.2,14.5" fill="#F59E0B" />
      <polygon points="8.6,9.5 15.4,9.5 14.3,11.3 9.7,11.3" fill="#FEF3C7" />
    </svg>
  );
}

function renderXagSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#475569" />
      <circle cx="12" cy="12" r="10" fill="#64748B" />
      <path d="M3 10 A10 10 0 0 1 19 5.5" fill="none" stroke="#F1F5F9" strokeWidth="1.5" strokeOpacity="0.7" />
      <polygon points="7.5,8.2 16.5,8.2 18.8,15.8 5.2,15.8" fill="#F1F5F9" />
      <polygon points="8.6,9.5 15.4,9.5 16.8,14.5 7.2,14.5" fill="#94A3B8" />
      <polygon points="8.6,9.5 15.4,9.5 14.3,11.3 9.7,11.3" fill="#FFFFFF" />
    </svg>
  );
}

function renderOilSvg(variant: "wti" | "brent") {
  const bg = variant === "wti" ? "#1C1917" : "#0F172A";
  const ring = variant === "wti" ? "#F59E0B" : "#0EA5E9";
  const sheen = variant === "wti" ? "#FDE68A" : "#7DD3FC";
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill={bg} />
      <circle cx="12" cy="12" r="9.5" fill="none" stroke={ring} strokeWidth="1.2" strokeOpacity="0.45" />
      <path
        d="M12 4.5 C12 4.5 17.2 10.6 17.2 14.1 A5.2 5.2 0 1 1 6.8 14.1 C6.8 10.6 12 4.5 12 4.5 Z"
        fill={ring}
      />
      <path
        d="M9.8 13.6 C9.8 15.2 10.7 16.4 11.9 16.8"
        fill="none"
        stroke={sheen}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function renderBtcSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#F7931A" />
      <path
        d="M10.4 5.2 V7.2 M13.4 5.2 V7.2 M10.4 16.8 V18.8 M13.4 16.8 V18.8"
        stroke="#FFFFFF"
        strokeWidth="1.65"
        strokeLinecap="round"
      />
      <path
        d="M8.6 7.5 H13.2 C15.0 7.5 16.1 8.4 16.1 9.8 C16.1 10.9 15.3 11.7 14.2 11.9 C15.6 12.1 16.5 13.0 16.5 14.3 C16.5 15.9 15.2 16.8 13.3 16.8 H8.6 Z"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="1.85"
        strokeLinejoin="round"
      />
      <path d="M9.1 12.0 H13.8" stroke="#FFFFFF" strokeWidth="1.65" />
    </svg>
  );
}

function renderEthSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#627EEA" />
      <polygon points="12,4.2 16.9,12.2 12,14.9" fill="#FFFFFF" fillOpacity="0.96" />
      <polygon points="12,4.2 7.1,12.2 12,14.9" fill="#FFFFFF" fillOpacity="0.72" />
      <polygon points="12,16.1 16.9,13.4 12,19.8" fill="#FFFFFF" fillOpacity="0.96" />
      <polygon points="12,16.1 7.1,13.4 12,19.8" fill="#FFFFFF" fillOpacity="0.72" />
    </svg>
  );
}

function renderSolSvg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#18181B" />
      <polygon points="6.5,7.2 16.2,7.2 17.8,9.0 8.1,9.0" fill="#14F195" />
      <polygon points="8.1,11.1 17.8,11.1 16.2,12.9 6.5,12.9" fill="#00C2FF" />
      <polygon points="6.5,15.0 16.2,15.0 17.8,16.8 8.1,16.8" fill="#9945FF" />
    </svg>
  );
}

function renderNas100Svg() {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill="#0090BA" />
      <path
        d="M6.4 16.8 V7.2 H9.2 L14.8 14.2 V7.2 H17.6 V16.8 H14.8 L9.2 9.8 V16.8 Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

function renderIndexTextSvg(
  bg: string,
  text: string,
  options?: { fontSize?: number; accentBar?: string },
) {
  return (
    <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
      <rect width="24" height="24" fill={bg} />
      {options?.accentBar ? (
        <rect x="4" y="18.2" width="16" height="2.2" rx="1.1" fill={options.accentBar} />
      ) : null}
      <text
        x="12"
        y={options?.accentBar ? "14.4" : "15.2"}
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize={options?.fontSize ?? 9.5}
        fontWeight="800"
        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        letterSpacing="-0.5"
      >
        {text}
      </text>
    </svg>
  );
}

function renderTokenArtwork(token: DiscToken): ReactNode {
  switch (token) {
    case "USD":
      return renderUsdSvg();
    case "EUR":
      return renderEurSvg();
    case "GBP":
      return renderGbpSvg();
    case "JPY":
      return renderJpySvg();
    case "CHF":
      return renderChfSvg();
    case "AUD":
      return renderAudSvg();
    case "CAD":
      return renderCadSvg();
    case "NZD":
      return renderNzdSvg();
    case "DE":
      return renderDeSvg();
    case "KR":
      return renderKrSvg();
    case "HK":
      return renderHkSvg();
    case "IN":
      return renderInSvg();
    case "BR":
      return renderBrSvg();
    case "CNH":
      return renderCnhSvg();
    case "SGD":
      return renderSgdSvg();
    case "ZAR":
      return renderZarSvg();
    case "CZK":
      return (
        <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
          <rect x="0" y="0" width="24" height="12" fill="#FFFFFF" />
          <rect x="0" y="12" width="24" height="12" fill="#D7141A" />
          <polygon points="0,0 12,12 0,24" fill="#11457E" />
        </svg>
      );
    case "DKK":
      return renderNordicCrossSvg("#C8102E", "#FFFFFF");
    case "HUF":
      return renderTriBandSvg("#CE2939", "#FFFFFF", "#477050");
    case "NOK":
      return renderNordicCrossSvg("#BA0C2F", "#FFFFFF", "#00205B");
    case "PLN":
      return (
        <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
          <rect x="0" y="0" width="24" height="12" fill="#FFFFFF" />
          <rect x="0" y="12" width="24" height="12" fill="#DC143C" />
        </svg>
      );
    case "SEK":
      return renderNordicCrossSvg("#006AA7", "#FECC02");
    case "TRY":
      return renderTrySvg();
    case "CLP":
      return (
        <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
          <rect x="0" y="0" width="24" height="12" fill="#FFFFFF" />
          <rect x="0" y="12" width="24" height="12" fill="#D52B1E" />
          <rect x="0" y="0" width="11" height="12" fill="#0039A6" />
          <circle cx="5.5" cy="6" r="2.1" fill="#FFFFFF" />
        </svg>
      );
    case "COP":
      return (
        <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
          <rect x="0" y="0" width="24" height="12" fill="#FCD116" />
          <rect x="0" y="12" width="24" height="6" fill="#003893" />
          <rect x="0" y="18" width="24" height="6" fill="#CE1126" />
        </svg>
      );
    case "ILS":
      return renderIlsSvg();
    case "MXN":
      return renderTriBandSvg("#006847", "#FFFFFF", "#CE1126", true);
    case "THB":
      return (
        <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
          <rect x="0" y="0" width="24" height="24" fill="#A51931" />
          <rect x="0" y="4" width="24" height="16" fill="#F4F5F8" />
          <rect x="0" y="8" width="24" height="8" fill="#2D2A4A" />
        </svg>
      );
    case "TWD":
      return renderTwdSvg();
    case "ES":
      return (
        <svg viewBox="0 0 24 24" className="size-full block" aria-hidden="true">
          <rect x="0" y="0" width="24" height="6" fill="#AA151B" />
          <rect x="0" y="6" width="24" height="12" fill="#F1BF00" />
          <rect x="0" y="18" width="24" height="6" fill="#AA151B" />
        </svg>
      );
    case "FR":
      return renderTriBandSvg("#0055A4", "#FFFFFF", "#EF4135", true);
    case "NL":
      return renderTriBandSvg("#AE1C28", "#FFFFFF", "#21468B");
    case "XAU":
      return renderXauSvg();
    case "XAG":
      return renderXagSvg();
    case "XPT":
      return renderMetalIngotSvg("#475569", "#64748B", "#E2E8F0", "#94A3B8", "#BAE6FD");
    case "XPD":
      return renderMetalIngotSvg("#312E81", "#4338CA", "#E0E7FF", "#818CF8", "#F5F3FF");
    case "XCU":
      return renderMetalIngotSvg("#7C2D12", "#9A3412", "#FED7AA", "#EA580C", "#FFEDD5");
    case "XAL":
      return renderMetalIngotSvg("#334155", "#475569", "#CBD5E1", "#94A3B8", "#F1F5F9");
    case "XNI":
      return renderMetalIngotSvg("#3F3F46", "#52525B", "#E4E4E7", "#A1A1AA", "#FDE68A");
    case "XPB":
      return renderMetalIngotSvg("#1E293B", "#334155", "#94A3B8", "#64748B", "#CBD5E1");
    case "XTI":
      return renderOilSvg("wti");
    case "XBR":
      return renderOilSvg("brent");
    case "NG":
      return renderGasFlameSvg("#082F49", "#0EA5E9", "#BAE6FD");
    case "TTF":
      return renderGasFlameSvg("#042F2E", "#14B8A6", "#CCFBF1");
    case "WHEAT":
      return renderGrainSvg("#451A03", "#F59E0B", "#FEF3C7");
    case "CORN":
      return renderGrainSvg("#422006", "#EAB308", "#FEF9C3");
    case "SOYBEAN":
      return renderBadgeEmblemSvg("#713F12", "SOY", { accentBar: "#FACC15" });
    case "URANIUM":
      return renderUraniumSvg();
    case "BTC":
      return renderBtcSvg();
    case "ETH":
      return renderEthSvg();
    case "SOL":
      return renderSolSvg();
    case "XRP":
      return renderXrpSvg();
    case "BNB":
      return renderBnbSvg();
    case "HYPE":
      return renderHypeSvg();
    case "ADA":
      return renderAdaSvg();
    case "SUI":
      return renderSuiSvg();
    case "AVAX":
      return renderAvaxSvg();
    case "LINK":
      return renderLinkSvg();
    case "DOT":
      return renderDotSvg();
    case "TON":
      return renderTonSvg();
    case "NVDA":
      return renderNvdaSvg();
    case "TSLA":
      return renderTslaSvg();
    case "AAPL":
      return renderAaplSvg();
    case "MSFT":
      return renderMsftSvg();
    case "META":
      return renderMetaSvg();
    case "GOOGL":
      return renderGooglSvg();
    case "AMZN":
      return renderAmznSvg();
    case "AMD":
      return renderAmdSvg();
    case "NAS100":
      return renderNas100Svg();
    case "US30":
      return renderIndexTextSvg("#1D4ED8", "30", { fontSize: 11 });
    case "US500":
      return renderIndexTextSvg("#DC2626", "500", { fontSize: 9.2 });
    case "GER40":
      return renderIndexTextSvg("#18181B", "40", {
        fontSize: 10.2,
        accentBar: "#FFCE00",
      });
    case "UK100":
      return renderIndexTextSvg("#1E3A5F", "100", { fontSize: 9.2 });
    case "JPN225":
      return renderIndexTextSvg("#1F172A", "225", { fontSize: 9.2 });
    case "USIDX":
      return renderIndexTextSvg("#047857", "$", { fontSize: 12.5 });
    case "KR200":
      return renderIndexTextSvg("#0047A0", "200", { fontSize: 9.2, accentBar: "#CD2E3A" });
    case "HK50":
      return renderIndexTextSvg("#B91C1C", "50", { fontSize: 10.5 });
    case "US2000":
      return renderIndexTextSvg("#3730A3", "2K", { fontSize: 10.5 });
    case "VIX":
      return renderIndexTextSvg("#4C1D95", "VIX", { fontSize: 8.8, accentBar: "#F43F5E" });
    case "NIFTY":
      return renderIndexTextSvg("#1E3A8A", "50", { fontSize: 10.5, accentBar: "#FF9933" });
    case "IBOV":
      return renderIndexTextSvg("#009B3A", "IBV", { fontSize: 8.6, accentBar: "#FEDF00" });
    case "AUS200":
      return renderIndexTextSvg("#00008B", "200", { fontSize: 9.2, accentBar: "#FFFFFF" });
    case "CHCUSD":
      return renderIndexTextSvg("#B91C1C", "A50", { fontSize: 9.2, accentBar: "#FACC15" });
    case "ES35":
      return renderIndexTextSvg("#991B1B", "35", { fontSize: 10.5, accentBar: "#F1BF00" });
    case "EUSTX50":
      return renderIndexTextSvg("#003399", "50", { fontSize: 10.5, accentBar: "#FFCC00" });
    case "FRA40":
      return renderIndexTextSvg("#0055A4", "40", { fontSize: 10.5, accentBar: "#EF4135" });
    case "HSCHKD":
      return renderIndexTextSvg("#BE123C", "HS", { fontSize: 10.0 });
    case "NETH25":
      return renderIndexTextSvg("#AE1C28", "25", { fontSize: 10.5, accentBar: "#21468B" });
    case "SA40":
      return renderIndexTextSvg("#007749", "40", { fontSize: 10.5, accentBar: "#FEDF00" });
    case "SGCSGD":
      return renderIndexTextSvg("#EF3340", "STI", { fontSize: 9.2 });
    case "SWI20":
      return renderIndexTextSvg("#D52B1E", "20", { fontSize: 10.5 });
    case "TW88":
      return renderIndexTextSvg("#000095", "88", { fontSize: 10.5, accentBar: "#FE0000" });
    default: {
      const badge = BADGE_EMBLEMS[token as AssetEmblemCode | EquityEmblemCode];
      if (badge) {
        return renderBadgeEmblemSvg(badge.bg, badge.label, {
          fg: badge.fg,
          accentBar: badge.accent,
        });
      }
      return renderBadgeEmblemSvg("#334155", String(token).slice(0, 3));
    }
  }
}

export type SymbolLogoSize = "xs" | "sm" | "md" | "lg";

const SIZE_CONFIG: Record<
  SymbolLogoSize,
  {
    container: string;
    pairDisc: string;
    indexMain: string;
    indexBadge: string;
    singleDisc: string;
    cutoutRing: string;
  }
> = {
  xs: {
    container: "size-3.5",
    pairDisc: "size-3.5",
    indexMain: "size-3.5",
    indexBadge: "size-2",
    singleDisc: "size-3.5",
    cutoutRing: "ring-1",
  },
  sm: {
    container: "w-6 h-[18px]",
    pairDisc: "size-[14px]",
    indexMain: "size-[17px]",
    indexBadge: "size-[10px]",
    singleDisc: "size-[17px]",
    cutoutRing: "ring-[1.5px]",
  },
  md: {
    container: "w-7 h-6",
    pairDisc: "size-[17px]",
    indexMain: "size-[21px]",
    indexBadge: "size-[12px]",
    singleDisc: "size-[21px]",
    cutoutRing: "ring-[1.5px]",
  },
  lg: {
    container: "w-8 h-7",
    pairDisc: "size-[20px]",
    indexMain: "size-[24px]",
    indexBadge: "size-[13px]",
    singleDisc: "size-[24px]",
    cutoutRing: "ring-[1.5px]",
  },
};

function Disc({
  children,
  className,
  cutoutRingClass,
}: {
  children: ReactNode;
  className: string;
  cutoutRingClass?: string;
}) {
  return (
    <span
      className={cn(
        "block rounded-full shrink-0",
        cutoutRingClass,
        className,
      )}
    >
      <span className="block size-full rounded-full overflow-hidden ring-1 ring-inset ring-foreground/15">
        {children}
      </span>
    </span>
  );
}

export interface SymbolLogoProps {
  symbol: string;
  size?: SymbolLogoSize;
  /** Ring color class used for the die-cut cutout separating overlapping discs. */
  ringClassName?: string;
  /** Optional official remote icon URL (from Gate `icon_link` / `coin_icon` or Propr `asset-icon`). */
  iconUrl?: string;
  /** Optional Propr/Hyperliquid asset key (e.g. `xyz:PURRDAT`) to load official icon for long-tail fallback symbols. */
  iconAsset?: string;
  className?: string;
}

/**
 * Crisp inline SVG pair, metal, commodity, crypto, equity, and index logo badge.
 * Uses CSS circular clipping so repeated logos never collide on SVG clipPath IDs.
 */
export function SymbolLogo({
  symbol,
  size = "md",
  ringClassName = "ring-popover",
  iconUrl,
  iconAsset,
  className,
}: SymbolLogoProps) {
  const spec = resolveSymbolLogoSpec(symbol);
  const dims = SIZE_CONFIG[size];
  const resolvedIconUrl =
    iconUrl ||
    (iconAsset
      ? `https://www.propr.xyz/api/asset-icon?asset=${encodeURIComponent(iconAsset)}`
      : undefined);

  if (size === "xs") {
    const primaryToken =
      spec.kind === "pair"
        ? spec.base
        : spec.kind === "index"
          ? spec.index
          : spec.kind === "single"
            ? spec.token
            : null;
    return (
      <span
        data-slot="symbol-logo"
        data-symbol={symbol}
        aria-hidden="true"
        className={cn("relative inline-flex items-center justify-center shrink-0", dims.container, className)}
      >
        <Disc className={dims.singleDisc}>
          {primaryToken ? (
            renderTokenArtwork(primaryToken)
          ) : spec.kind === "fallback" ? (
            renderBadgeEmblemSvg(
              fallbackColorForMonogram(spec.monogram),
              spec.monogram.slice(0, 2),
              { fontSize: 10 },
            )
          ) : null}
        </Disc>
      </span>
    );
  }

  if (spec.kind === "pair") {
    return (
      <span
        data-slot="symbol-logo"
        data-symbol={symbol}
        aria-hidden="true"
        className={cn("relative inline-block shrink-0", dims.container, className)}
      >
        <Disc className={cn("absolute bottom-0 right-0 z-0", dims.pairDisc)}>
          {renderTokenArtwork(spec.quote)}
        </Disc>
        <Disc
          cutoutRingClass={cn(dims.cutoutRing, ringClassName)}
          className={cn("absolute top-0 left-0 z-10", dims.pairDisc)}
        >
          {renderTokenArtwork(spec.base)}
        </Disc>
      </span>
    );
  }

  if (spec.kind === "index") {
    return (
      <span
        data-slot="symbol-logo"
        data-symbol={symbol}
        aria-hidden="true"
        className={cn("relative inline-block shrink-0", dims.container, className)}
      >
        <Disc className={cn("absolute top-0.5 left-0 z-0", dims.indexMain)}>
          {renderTokenArtwork(spec.index)}
        </Disc>
        <Disc
          cutoutRingClass={cn(dims.cutoutRing, ringClassName)}
          className={cn("absolute bottom-0 right-0 z-10", dims.indexBadge)}
        >
          {renderTokenArtwork(spec.country)}
        </Disc>
      </span>
    );
  }

  if (spec.kind === "single") {
    return (
      <span
        data-slot="symbol-logo"
        data-symbol={symbol}
        aria-hidden="true"
        className={cn("relative inline-flex items-center justify-center shrink-0", dims.container, className)}
      >
        <Disc className={cn("relative", dims.singleDisc)}>
          {renderTokenArtwork(spec.token)}
          {resolvedIconUrl ? (
            <img
              src={resolvedIconUrl}
              alt=""
              loading="lazy"
              decoding="async"
              className="absolute inset-0 size-full object-cover"
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />
          ) : null}
        </Disc>
      </span>
    );
  }

  return (
    <span
      data-slot="symbol-logo"
      data-symbol={symbol}
      aria-hidden="true"
      className={cn("relative inline-flex items-center justify-center shrink-0", dims.container, className)}
    >
      <Disc className={cn("relative", dims.singleDisc)}>
        {renderBadgeEmblemSvg(fallbackColorForMonogram(spec.monogram), spec.monogram)}
        {resolvedIconUrl ? (
          <img
            src={resolvedIconUrl}
            alt=""
            loading="lazy"
            decoding="async"
            className="absolute inset-0 size-full object-cover"
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
          />
        ) : null}
      </Disc>
    </span>
  );
}
