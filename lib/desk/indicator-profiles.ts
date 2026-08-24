/**
 * Lean SMC Indicator presets for /analyze (localStorage visibility only).
 * Core Focus: SMC (BOS/CHoCH, FVG, OB, Liquidity, Range) + Context (ATR, S/R, Pivot, Trend EMA).
 * Removed lagging/cluttered indicators: MACD, Bollinger Bands, ADX, multi-EMA noise.
 */

export type IndicatorKey =
  | "pa"
  | "fvg"
  | "ob"
  | "liq"
  | "range"
  | "atr"
  | "sr"
  | "pivot"
  | "ema21";

export type IndicatorVisibility = Record<IndicatorKey, boolean>;

export type IndicatorPresetId =
  | "smc"
  | "clean"
  | "levels"
  | "trend"
  | "full";

export const INDICATOR_KEYS: IndicatorKey[] = [
  "pa",
  "fvg",
  "ob",
  "liq",
  "range",
  "atr",
  "sr",
  "pivot",
  "ema21",
];

/** Lean SMC Default: Core SMC structure (pure naked chart focus) */
export const DEFAULT_INDICATORS: IndicatorVisibility = {
  pa: true,
  fvg: true,
  ob: true,
  liq: true,
  range: true,
  atr: false,
  sr: false,
  pivot: false,
  ema21: false,
};

function allOn(): IndicatorVisibility {
  return Object.fromEntries(
    INDICATOR_KEYS.map((k) => [k, true]),
  ) as IndicatorVisibility;
}

function allOff(): IndicatorVisibility {
  return Object.fromEntries(
    INDICATOR_KEYS.map((k) => [k, false]),
  ) as IndicatorVisibility;
}

export const PRESETS: Record<IndicatorPresetId, IndicatorVisibility> = {
  /** Pure Lean SMC: Price Action, FVG, Order Blocks, Liquidity, Dealing Range */
  smc: {
    ...DEFAULT_INDICATORS,
  },
  /** Clean: Pure naked candlesticks */
  clean: allOff(),
  /** Levels: Core SMC + Key Support/Resistance & Fibonacci Pivots */
  levels: {
    ...DEFAULT_INDICATORS,
    sr: true,
    pivot: true,
  },
  /** Trend: Core SMC + Higher Timeframe Trend EMA */
  trend: {
    ...DEFAULT_INDICATORS,
    ema21: true,
  },
  /** Full: All SMC & Context tools active (including ATR sub-pane) */
  full: allOn(),
};

/** Bump when IndicatorKey set changes so old prefs don't silently drop keys */
export const IND_PREF_KEY = "desk:analyze:indicators:v12";

export function sanitizeVisibility(raw: unknown): IndicatorVisibility {
  const base = { ...DEFAULT_INDICATORS };
  if (!raw || typeof raw !== "object") return base;
  const obj = raw as Record<string, unknown>;
  for (const k of INDICATOR_KEYS) {
    if (typeof obj[k] === "boolean") base[k] = obj[k];
  }
  return base;
}

export function detectPreset(
  value: IndicatorVisibility,
): IndicatorPresetId | "custom" {
  for (const id of [
    "smc",
    "clean",
    "levels",
    "trend",
    "full",
  ] as const) {
    const p = PRESETS[id];
    if (INDICATOR_KEYS.every((k) => p[k] === value[k])) return id;
  }
  return "custom";
}

export function loadIndicatorPrefs(): IndicatorVisibility {
  if (typeof window === "undefined") return { ...DEFAULT_INDICATORS };
  try {
    const raw = localStorage.getItem(IND_PREF_KEY);
    if (!raw) return { ...DEFAULT_INDICATORS };
    return sanitizeVisibility(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_INDICATORS };
  }
}

export function saveIndicatorPrefs(value: IndicatorVisibility) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(IND_PREF_KEY, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}
