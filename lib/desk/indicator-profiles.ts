/**
 * Lean SMC Indicator presets for /analyze (localStorage visibility only).
 * Core Focus:
 * 1. SMC (FVG, OB, Liquidity, Range)
 * 2. Key Levels: ATR (SL/Volatility), Pivot Point (Fibonacci/Standard), Support & Resistance (S/R).
 */

export type IndicatorKey =
  | "fvg"
  | "ob"
  | "liq"
  | "range"
  | "atr"
  | "sr"
  | "pivot";

export type IndicatorVisibility = Record<IndicatorKey, boolean>;

export type IndicatorPresetId =
  | "smc"
  | "clean"
  | "levels"
  | "full";

export const INDICATOR_KEYS: IndicatorKey[] = [
  "fvg",
  "ob",
  "liq",
  "range",
  "atr",
  "sr",
  "pivot",
];

export const SMC_INDICATOR_KEYS: IndicatorKey[] = [
  "fvg",
  "ob",
  "liq",
  "range",
];

export const LEVELS_INDICATOR_KEYS: IndicatorKey[] = [
  "atr",
  "sr",
  "pivot",
];

/** Lean SMC Default: Core SMC structure */
export const DEFAULT_INDICATORS: IndicatorVisibility = {
  fvg: true,
  ob: true,
  liq: true,
  range: true,
  atr: false,
  sr: false,
  pivot: false,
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
  /** Pure Lean SMC: FVG, Order Blocks, Liquidity, Dealing Range */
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
  /** Full: All SMC & Context tools active (including ATR sub-pane) */
  full: allOn(),
};

/** Bump when IndicatorKey set changes so old prefs don't silently drop keys */
export const IND_PREF_KEY = "desk:analyze:indicators:v14";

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
