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
  | "DE";

export type AssetEmblemCode =
  | "XAU"
  | "XAG"
  | "XTI"
  | "XBR"
  | "BTC"
  | "ETH"
  | "SOL";

export type IndexEmblemCode =
  | "NAS100"
  | "US30"
  | "US500"
  | "GER40"
  | "UK100"
  | "JPN225"
  | "USIDX";

export type DiscToken = CurrencyFlagCode | AssetEmblemCode | IndexEmblemCode;

export type SymbolLogoSpec =
  | { kind: "pair"; base: DiscToken; quote: CurrencyFlagCode }
  | { kind: "index"; index: IndexEmblemCode; country: CurrencyFlagCode }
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
  XAGUSD: { base: "XAG", quote: "USD" },
  XTIUSD: { base: "XTI", quote: "USD" },
  XBRUSD: { base: "XBR", quote: "USD" },
  BTCUSD: { base: "BTC", quote: "USD" },
  ETHUSD: { base: "ETH", quote: "USD" },
  SOLUSD: { base: "SOL", quote: "USD" },
};

const INDEX_SYMBOL_MAP: Record<
  string,
  { index: IndexEmblemCode; country: CurrencyFlagCode }
> = {
  NAS100: { index: "NAS100", country: "USD" },
  US30: { index: "US30", country: "USD" },
  US500: { index: "US500", country: "USD" },
  GER40: { index: "GER40", country: "DE" },
  UK100: { index: "UK100", country: "GBP" },
  JPN225: { index: "JPN225", country: "JPY" },
  USIDX: { index: "USIDX", country: "USD" },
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
]);

const KNOWN_ASSETS = new Set<AssetEmblemCode>([
  "XAU",
  "XAG",
  "XTI",
  "XBR",
  "BTC",
  "ETH",
  "SOL",
]);

function normalizeSymbol(symbol: string): string {
  return symbol
    .trim()
    .toUpperCase()
    .replace(/[\s/_-]+/g, "")
    .replace(/\.[A-Z0-9]+$/, "");
}

/**
 * Resolves a trading symbol into its paired flag/asset/index artwork specification.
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

  if (clean.endsWith("USDT") && clean.length > 4) {
    const base = clean.slice(0, -4) as AssetEmblemCode;
    if (KNOWN_ASSETS.has(base)) {
      return { kind: "pair", base, quote: "USD" };
    }
  }

  if (clean.length === 6) {
    const base = clean.slice(0, 3);
    const quote = clean.slice(3, 6) as CurrencyFlagCode;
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
    case "XAU":
      return renderXauSvg();
    case "XAG":
      return renderXagSvg();
    case "XTI":
      return renderOilSvg("wti");
    case "XBR":
      return renderOilSvg("brent");
    case "BTC":
      return renderBtcSvg();
    case "ETH":
      return renderEthSvg();
    case "SOL":
      return renderSolSvg();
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
  className?: string;
}

/**
 * Crisp inline SVG pair, metal, commodity, crypto, and index logo badge.
 * Uses CSS circular clipping so repeated logos never collide on SVG clipPath IDs.
 */
export function SymbolLogo({
  symbol,
  size = "md",
  ringClassName = "ring-popover",
  className,
}: SymbolLogoProps) {
  const spec = resolveSymbolLogoSpec(symbol);
  const dims = SIZE_CONFIG[size];

  if (size === "xs") {
    const primaryToken =
      spec.kind === "pair"
        ? spec.base
        : spec.kind === "index"
          ? spec.index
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
          ) : (
            <span className="flex size-full items-center justify-center bg-muted font-mono text-[7px] font-bold text-foreground">
              {spec.kind === "fallback" ? spec.monogram.slice(0, 2) : "?"}
            </span>
          )}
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

  return (
    <span
      data-slot="symbol-logo"
      data-symbol={symbol}
      aria-hidden="true"
      className={cn("relative inline-flex items-center justify-center shrink-0", dims.container, className)}
    >
      <Disc className={dims.singleDisc}>
        <span className="flex size-full items-center justify-center bg-muted font-mono text-[8px] font-bold tracking-tight text-foreground">
          {spec.monogram}
        </span>
      </Disc>
    </span>
  );
}
