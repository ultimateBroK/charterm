/**
 * Built-in indicator presets for /analyze (localStorage visibility only).
 * Custom add/delete profiles removed — keep Clean / Trend / SMC.
 */

export type IndicatorKey =
  | "ema21"
  | "ema34"
  | "ema89"
  | "pivot"
  | "sr"
  | "fvg"
  | "ob"
  | "liq"
  | "range";

export type IndicatorVisibility = Record<IndicatorKey, boolean>;

export type IndicatorPresetId = "clean" | "trend" | "smc";

export const INDICATOR_KEYS: IndicatorKey[] = [
  "ema21",
  "ema34",
  "ema89",
  "pivot",
  "sr",
  "fvg",
  "ob",
  "liq",
  "range",
];

/** Trend: EMA 21 + S/R only (user preference) */
export const DEFAULT_INDICATORS: IndicatorVisibility = {
  ema21: true,
  ema34: false,
  ema89: false,
  pivot: false,
  sr: true,
  fvg: false,
  ob: false,
  liq: false,
  range: false,
};

export const PRESETS: Record<IndicatorPresetId, IndicatorVisibility> = {
  clean: {
    ema21: false,
    ema34: false,
    ema89: false,
    pivot: false,
    sr: false,
    fvg: false,
    ob: false,
    liq: false,
    range: false,
  },
  trend: {
    ema21: true,
    ema34: false,
    ema89: false,
    pivot: false,
    sr: true,
    fvg: false,
    ob: false,
    liq: false,
    range: false,
  },
  smc: {
    ema21: false,
    ema34: false,
    ema89: false,
    pivot: false,
    sr: false,
    fvg: true,
    ob: true,
    liq: true,
    range: true,
  },
};

export const IND_PREF_KEY = "desk:analyze:indicators:v5";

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
  for (const id of ["clean", "trend", "smc"] as const) {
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
