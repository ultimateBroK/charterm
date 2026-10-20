/**
 * Pure Price Action presets for /analyze (localStorage visibility only).
 * Core Focus according to price-action-playbook-2026:
 * 1. Price Action Core: Support/Resistance (S/R), Swings (Range/High/Low), Liquidity Sweeps (Rejections)
 * 2. Levels & Risk: Pivot & Round Numbers, ATR Volatility & SL Buffer
 */

export type IndicatorKey =
  | "structure"
  | "sr"
  | "range"
  | "liq"
  | "pivot"
  | "atr"
  | "fvg"
  | "ob";

export type IndicatorVisibility = Record<IndicatorKey, boolean>;

export type IndicatorPresetId =
  | "pa"
  | "clean"
  | "smc"
  | "levels"
  | "full";

export const INDICATOR_KEYS: IndicatorKey[] = [
  "structure",
  "sr",
  "range",
  "liq",
  "pivot",
  "atr",
  "fvg",
  "ob",
];

export const PA_INDICATOR_KEYS: IndicatorKey[] = [
  "structure",
  "sr",
  "range",
  "liq",
];

export const LEVELS_INDICATOR_KEYS: IndicatorKey[] = [
  "pivot",
  "atr",
  "fvg",
  "ob",
];

/** Pure Price Action Default: Market Structure (BOS/MSS) + Horizontal S/R + Swings Range + Liquidity Sweeps */
export const DEFAULT_INDICATORS: IndicatorVisibility = {
  structure: true,
  sr: true,
  range: true,
  liq: true,
  pivot: false,
  atr: false,
  fvg: false,
  ob: false,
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
  /** Pure Price Action: Structure, S/R, Swings, Liquidity Sweeps */
  pa: {
    ...DEFAULT_INDICATORS,
  },
  /** Clean: Pure naked candlesticks */
  clean: allOff(),
  /** SMC Setup: Pure PA core + max 2 active FVG and 2 active OB */
  smc: {
    ...DEFAULT_INDICATORS,
    fvg: true,
    ob: true,
  },
  /** Levels: Core PA + Key Pivot & Round Numbers */
  levels: {
    ...DEFAULT_INDICATORS,
    pivot: true,
  },
  /** Full: All indicators & overlays active (including ATR sub-pane) */
  full: allOn(),
};

/** Bump to v16 to migrate all browsers to Pure Price Action default preset */
export const IND_PREF_KEY = "desk:analyze:indicators:v16";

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
    "pa",
    "clean",
    "smc",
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
