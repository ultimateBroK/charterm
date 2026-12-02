/**
 * Terminal Indicator Suite Presets for /analyze (localStorage visibility only).
 * Orthogonal 4-Layer Confluence Templates (Bias × Location × Execution × Timing):
 *
 * 1. trend_mtf: Quét Xu Hướng (EMA 89 + MTF Confluence Dashboard + Breaks)
 * 2. trend_pullback: Combo 1 · Thuận Sóng (Default: MTF + EMA 89 + VWAP + OB + Killzones + Breaks)
 * 3. sweep_reversal: Combo 2 · Săn Sweep (HTF Levels + OB/BB + Liquidity Sweeps + Killzones + Breaks)
 * 4. range_reversion: Combo 3 · Biên VWAP (MTF + VWAP ±1.5σ + Fib Pivots + Liquidity Sweeps + Breaks)
 * 5. smc_pro: Cổng A+ Hợp Lưu (MTF + EMA 89 + HTF + Pivots + OB/BB + Sweeps + Killzones + Breaks)
 * 6. clean: Nến Trơn (100% Naked Candlesticks)
 */

export type IndicatorKey =
  | "mtf_dash"
  | "ema"
  | "vwap"
  | "ob"
  | "liq"
  | "htf"
  | "kz"
  | "breaks"
  | "pp";

export type IndicatorVisibility = Record<IndicatorKey, boolean>;

export type IndicatorClarityMode = "focus" | "full";
export const DEFAULT_INDICATOR_CLARITY_MODE: IndicatorClarityMode = "focus";
export const IND_CLARITY_KEY = "desk:analyze:clarity:v1";

export type IndicatorPresetId =
  | "trend_mtf"
  | "trend_pullback"
  | "sweep_reversal"
  | "range_reversion"
  | "smc_pro"
  | "clean";

export const INDICATOR_PRESET_ORDER: readonly IndicatorPresetId[] = [
  "trend_mtf",
  "trend_pullback",
  "sweep_reversal",
  "range_reversion",
  "smc_pro",
  "clean",
] as const;

export const INDICATOR_KEYS: IndicatorKey[] = [
  "mtf_dash",
  "ema",
  "vwap",
  "ob",
  "liq",
  "htf",
  "kz",
  "breaks",
  "pp",
];

function allOff(): IndicatorVisibility {
  return Object.fromEntries(
    INDICATOR_KEYS.map((k) => [k, false]),
  ) as IndicatorVisibility;
}

export const PRESETS: Record<IndicatorPresetId, IndicatorVisibility> = {
  /** 1. Quét Xu Hướng (H4/H1 Bias Filter) */
  trend_mtf: {
    mtf_dash: true,
    ema: true,
    vwap: false,
    ob: false,
    liq: false,
    htf: false,
    kz: false,
    breaks: true,
    pp: false,
  },
  /** 2. Combo 1 · Thuận Sóng (Default 4-Layer Pullback Sniper) */
  trend_pullback: {
    mtf_dash: true,
    ema: true,
    vwap: true,
    ob: true,
    liq: false,
    htf: false,
    kz: true,
    breaks: true,
    pp: false,
  },
  /** 3. Combo 2 · Săn Sweep (Liquidity Sweep + Breaker Reversal) */
  sweep_reversal: {
    mtf_dash: false,
    ema: false,
    vwap: false,
    ob: true,
    liq: true,
    htf: true,
    kz: true,
    breaks: true,
    pp: false,
  },
  /** 4. Combo 3 · Biên VWAP (Mean-Reversion when MTF conflicts) */
  range_reversion: {
    mtf_dash: true,
    ema: false,
    vwap: true,
    ob: false,
    liq: true,
    htf: false,
    kz: false,
    breaks: true,
    pp: true,
  },
  /** 5. Cổng A+ Hợp Lưu (Pre-Trade Scorecard Gate) */
  smc_pro: {
    mtf_dash: true,
    ema: true,
    vwap: false,
    ob: true,
    liq: true,
    htf: true,
    kz: true,
    breaks: true,
    pp: true,
  },
  /** 6. Nến Trơn (0/9 indicators) */
  clean: allOff(),
};

/** Default Preset: Combo 1 · Thuận Sóng (4-layer trend pullback confluence) */
export const DEFAULT_INDICATORS: IndicatorVisibility = {
  ...PRESETS.trend_pullback,
};

/** Bump to v24-confluence-presets to cleanly migrate all browsers */
export const IND_PREF_KEY = "desk:analyze:indicators:v24-confluence-presets";
export const INDICATOR_PRESETS_META: Record<
  IndicatorPresetId,
  {
    label: string;
    shortLabel: string;
    icon: string;
    desc: string;
    labelVi: string;
    labelEn: string;
    shortLabelVi: string;
    shortLabelEn: string;
    descVi: string;
    descEn: string;
  }
> = {
  trend_mtf: {
    label: "Quét Xu Hướng",
    shortLabel: "Xu Hướng",
    icon: "TrendingUp",
    desc: "Bước 1 (H4/H1): EMA 89 & Bảng đồng thuận MTF lọc nhanh mã ≥ 75% hoặc xung đột",
    labelVi: "Quét Xu Hướng",
    labelEn: "Trend Bias",
    shortLabelVi: "Xu Hướng",
    shortLabelEn: "Trend",
    descVi: "Bước 1 (H4/H1): EMA 89 & Bảng đồng thuận MTF lọc nhanh mã ≥ 75% hoặc xung đột",
    descEn: "Step 1 (H4/H1): EMA 89 & MTF Confluence Matrix to filter >= 75% trend alignment",
  },
  trend_pullback: {
    label: "Combo 1 · Thuận Sóng",
    shortLabel: "Thuận Sóng",
    icon: "Crosshair",
    desc: "Đủ 4 lớp: MTF + EMA 89 + VWAP + OB 50% MT + Killzone để bắt nhịp hồi thuận sóng",
    labelVi: "Combo 1 · Thuận Sóng",
    labelEn: "Combo 1 · Trend Sniper",
    shortLabelVi: "Thuận Sóng",
    shortLabelEn: "Trend Sniper",
    descVi: "Đủ 4 lớp: MTF + EMA 89 + VWAP + OB 50% MT + Killzone để bắt nhịp hồi thuận sóng",
    descEn: "4-layer confluence: MTF + EMA 89 + VWAP + OB 50% MT + Killzones for trend pullbacks",
  },
  sweep_reversal: {
    label: "Combo 2 · Săn Sweep",
    shortLabel: "Săn Sweep",
    icon: "Magnet",
    desc: "HTF (PDH/PDL, Asia) + Quét thanh khoản + Breaker Block trong 60p đầu London/NY",
    labelVi: "Combo 2 · Săn Sweep",
    labelEn: "Combo 2 · Sweep Reversal",
    shortLabelVi: "Săn Sweep",
    shortLabelEn: "Sweep",
    descVi: "HTF (PDH/PDL, Asia) + Quét thanh khoản + Breaker Block trong 60p đầu London/NY",
    descEn: "HTF levels + Liquidity Sweeps + Breaker Blocks during London & NY Killzones",
  },
  range_reversion: {
    label: "Combo 3 · Biên VWAP",
    shortLabel: "Biên VWAP",
    icon: "Waves",
    desc: "Trị thị trường đi ngang: MTF xung đột + VWAP ±1.5σ + Pivot R2/S2 + Sweep EQH/EQL",
    labelVi: "Combo 3 · Biên VWAP",
    labelEn: "Combo 3 · Range Mean-Rev",
    shortLabelVi: "Biên VWAP",
    shortLabelEn: "Range",
    descVi: "Trị thị trường đi ngang: MTF xung đột + VWAP ±1.5σ + Pivot R2/S2 + Sweep EQH/EQL",
    descEn: "Sideways regime: MTF conflict + VWAP ±1.5σ + Fib Pivots R2/S2 + Liquidity Sweeps",
  },
  smc_pro: {
    label: "Cổng A+ Hợp Lưu",
    shortLabel: "Cổng A+",
    icon: "Compass",
    desc: "Kiểm tra nhanh 30s đủ 9 điểm A+: MTF, EMA 89, HTF, Pivot, OB/BB, Sweep & Killzones",
    labelVi: "Cổng A+ Hợp Lưu",
    labelEn: "A+ Pre-Trade Gate",
    shortLabelVi: "Cổng A+",
    shortLabelEn: "A+ Gate",
    descVi: "Kiểm tra nhanh 30s đủ 9 điểm A+: MTF, EMA 89, HTF, Pivot, OB/BB, Sweep & Killzones",
    descEn: "30-second A+ Scorecard check: MTF, EMA 89, HTF, Pivots, OB/BB, Sweeps & Killzones",
  },
  clean: {
    label: "Nến Trơn",
    shortLabel: "Nến Trơn",
    icon: "Sparkles",
    desc: "Biểu đồ nến sạch 0/9 chỉ báo để đọc cấu trúc thô và giữ kỷ luật Set & Forget",
    labelVi: "Nến Trơn",
    labelEn: "Clean Chart",
    shortLabelVi: "Nến Trơn",
    shortLabelEn: "Clean",
    descVi: "Biểu đồ nến sạch 0/9 chỉ báo để đọc cấu trúc thô và giữ kỷ luật Set & Forget",
    descEn: "100% naked candlesticks (0/9) for raw structure reading and Set & Forget discipline",
  },
};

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
  for (const id of INDICATOR_PRESET_ORDER) {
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

export function loadIndicatorClarityMode(): IndicatorClarityMode {
  if (typeof window === "undefined") return DEFAULT_INDICATOR_CLARITY_MODE;
  try {
    const raw = localStorage.getItem(IND_CLARITY_KEY);
    if (raw === "focus" || raw === "full") return raw;
    return DEFAULT_INDICATOR_CLARITY_MODE;
  } catch {
    return DEFAULT_INDICATOR_CLARITY_MODE;
  }
}

export function saveIndicatorClarityMode(mode: IndicatorClarityMode) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(IND_CLARITY_KEY, mode);
  } catch {
    /* ignore */
  }
}
