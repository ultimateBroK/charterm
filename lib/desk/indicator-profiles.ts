/**
 * Built-in indicator presets for /analyze (localStorage visibility only).
 * Presets: Clean / Trend / SMC / Full (all tools).
 */

export type IndicatorKey =
  | "ema21"
  | "ema34"
  | "ema89"
  | "bb"
  | "rsi"
  | "macd"
  | "adx"
  | "atr"
  | "pivot"
  | "sr"
  | "pa"
  | "elliott"
  | "fvg"
  | "ob"
  | "liq"
  | "range";

export type IndicatorVisibility = Record<IndicatorKey, boolean>;

export type IndicatorPresetId =
  | "clean"
  | "trend"
  | "wave"
  | "levels"
  | "smc"
  | "full";

export const INDICATOR_KEYS: IndicatorKey[] = [
  "ema21",
  "ema34",
  "ema89",
  "bb",
  "rsi",
  "macd",
  "adx",
  "atr",
  "pivot",
  "sr",
  "pa",
  "elliott",
  "fvg",
  "ob",
  "liq",
  "range",
];

/** Trend: EMA 21 + S/R + Price Action patterns */
export const DEFAULT_INDICATORS: IndicatorVisibility = {
  ema21: true,
  ema34: false,
  ema89: false,
  bb: false,
  rsi: false,
  macd: false,
  adx: false,
  atr: false,
  pivot: false,
  sr: true,
  pa: true,
  elliott: false,
  fvg: false,
  ob: false,
  liq: false,
  range: false,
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
  clean: allOff(),
  /** Trend: EMA 21 + S/R + Price Action */
  trend: {
    ...allOff(),
    ema21: true,
    sr: true,
    pa: true,
  },
  /** Profile 1: EMA 34, 89 + MACD + Elliott Wave */
  wave: {
    ...allOff(),
    ema34: true,
    ema89: true,
    macd: true,
    elliott: true,
  },
  /** Profile 2: Levels (Fib Pivot + S/R) + EMA 21 */
  levels: {
    ...allOff(),
    ema21: true,
    pivot: true,
    sr: true,
    elliott: true,
  },
  smc: {
    ...allOff(),
    fvg: true,
    ob: true,
    liq: true,
    range: true,
  },
  /** Everything available: EMA stack, BB, oscillators, levels, Elliott Wave, SMC */
  full: allOn(),
};

/** Bump when IndicatorKey set changes so old prefs don't silently drop keys */
export const IND_PREF_KEY = "desk:analyze:indicators:v8";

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
    "clean",
    "trend",
    "wave",
    "levels",
    "smc",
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
