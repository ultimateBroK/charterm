/**
 * Terminal Indicator Suite Presets for /analyze (localStorage visibility only).
 * Key Levels & Trend Pro
 *
 * Focus Templates (Presets):
 * 1. trend_mtf: EMA 89 + MTF Trend Dashboard (Clean primary - uncluttered)
 * 2. vwap: Anchored VWAP + StdDev Bands
 * 3. key_levels: HTF Levels (PDH/PDL, 2D H/L, PWH/PWL) + ICT Killzones
 * 4. smc_blocks: Order Blocks (+OB/-OB) + Breaker Blocks (+BB/-BB)
 * 5. smc_pro: OB & BB + HTF Levels + Killzones + EMA 89 + Pivots + Breaks
 * 6. pivots: Pivot Points MTF (Fibonacci) + Breaks
 * 7. clean: 100% Naked Candlesticks
 * 8. full: All indicators active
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
  | "vwap"
  | "key_levels"
  | "smc_blocks"
  | "smc_pro"
  | "pivots"
  | "clean"
  | "full";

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
  /** 1. Xu Hướng & Đồng Thuận MTF (Mặc định sạch, không nhiễu) */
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
  /** 2. VWAP & Bands */
  vwap: {
    mtf_dash: false,
    ema: false,
    vwap: true,
    ob: false,
    liq: false,
    htf: false,
    kz: false,
    breaks: true,
    pp: false,
  },
  /** 3. Key Levels & Phiên */
  key_levels: {
    mtf_dash: false,
    ema: false,
    vwap: false,
    ob: false,
    liq: true,
    htf: true,
    kz: true,
    breaks: true,
    pp: false,
  },
  /** 4. SMC Cấu Trúc Khối Lệnh */
  smc_blocks: {
    mtf_dash: false,
    ema: false,
    vwap: false,
    ob: true,
    liq: true,
    htf: false,
    kz: false,
    breaks: true,
    pp: false,
  },
  /** 5. SMC Pro (OB & BB, Liquidity Sweeps, HTF, Killzones, EMA 89, Breaks, Pivot MTF) */
  smc_pro: {
    mtf_dash: false,
    ema: true,
    vwap: false,
    ob: true,
    liq: true,
    htf: true,
    kz: true,
    breaks: true,
    pp: true,
  },
  /** 6. Điểm Xoay Pivot MTF */
  pivots: {
    mtf_dash: false,
    ema: false,
    vwap: false,
    ob: false,
    liq: false,
    htf: false,
    kz: false,
    breaks: true,
    pp: true,
  },
  /** 5. Nến Trơn */
  clean: allOff(),
  /** 6. Tất Cả Chỉ Báo */
  full: allOn(),
};

/** Default Preset: SMC Khối Lệnh (Order Blocks & Breaker Blocks) */
export const DEFAULT_INDICATORS: IndicatorVisibility = {
  ...PRESETS.smc_blocks,
};

/** Bump to v23-pivot-points to cleanly migrate all browsers */
export const IND_PREF_KEY = "desk:analyze:indicators:v23-pivot-points";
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
    label: "Xu Hướng & MTF",
    shortLabel: "Xu Hướng",
    icon: "TrendingUp",
    desc: "Khuyên dùng cho góc nhìn sạch: Đường EMA 89 & Bảng Đồng Thuận Đa Khung MTF (Không nhiễu)",
    labelVi: "Xu Hướng & MTF",
    labelEn: "Trend & MTF",
    shortLabelVi: "Xu Hướng",
    shortLabelEn: "Trend",
    descVi: "Khuyên dùng cho góc nhìn sạch: Đường EMA 89 & Bảng Đồng Thuận Đa Khung MTF (Không nhiễu)",
    descEn: "Clean view: EMA 89 & Multi-Timeframe (MTF) Confluence Dashboard (Uncluttered)",
  },
  vwap: {
    label: "VWAP & Dải Biên",
    shortLabel: "VWAP",
    icon: "Waves",
    desc: "Anchored VWAP theo phiên ngày và 2 dải biên độ lệch chuẩn",
    labelVi: "VWAP & Dải Biên",
    labelEn: "VWAP & Bands",
    shortLabelVi: "VWAP",
    shortLabelEn: "VWAP",
    descVi: "Anchored VWAP theo phiên ngày và 2 dải biên độ lệch chuẩn",
    descEn: "Session Anchored VWAP with standard deviation bands",
  },
  key_levels: {
    label: "Key Levels & Phiên",
    shortLabel: "Key Levels",
    icon: "Target",
    desc: "HTF Levels (PDH/PDL, PWH/PWL) & Phiên ICT Killzones (Á, London, NY)",
    labelVi: "Key Levels & Phiên",
    labelEn: "Key Levels & Sessions",
    shortLabelVi: "Key Levels",
    shortLabelEn: "Key Levels",
    descVi: "HTF Levels (PDH/PDL, PWH/PWL) & Phiên ICT Killzones (Á, London, NY)",
    descEn: "HTF Levels (PDH/PDL, PWH/PWL) & ICT Killzones (Asian, London, NY)",
  },
  smc_blocks: {
    label: "SMC Khối Lệnh",
    shortLabel: "SMC Blocks",
    icon: "Boxes",
    desc: "Order Blocks (+OB/-OB) & Breaker Blocks (+BB/-BB) kèm 50% Mean Threshold",
    labelVi: "SMC Khối Lệnh",
    labelEn: "SMC Blocks",
    shortLabelVi: "SMC Blocks",
    shortLabelEn: "SMC Blocks",
    descVi: "Order Blocks (+OB/-OB) & Breaker Blocks (+BB/-BB) kèm 50% Mean Threshold",
    descEn: "Order Blocks (+OB/-OB) & Breaker Blocks (+BB/-BB) with 50% Mean Threshold",
  },
  smc_pro: {
    label: "SMC Pro Tổng Hợp",
    shortLabel: "SMC Pro",
    icon: "Compass",
    desc: "OB & BB, HTF Key Levels, Killzones, EMA 89, Vùng nghỉ & Pivot MTF",
    labelVi: "SMC Pro Tổng Hợp",
    labelEn: "SMC Pro Confluence",
    shortLabelVi: "SMC Pro",
    shortLabelEn: "SMC Pro",
    descVi: "OB & BB, HTF Key Levels, Killzones, EMA 89, Vùng nghỉ & Pivot MTF",
    descEn: "OB & BB, HTF Levels, Killzones, EMA 89, Market Breaks & Fibonacci Pivots",
  },
  pivots: {
    label: "Điểm Xoay Pivot MTF",
    shortLabel: "Pivot Points",
    icon: "Target",
    desc: "Điểm xoay Fibonacci đa khung thời gian (P, R1-R5, S1-S5) theo phiên D1/W1/M1",
    labelVi: "Điểm Xoay Pivot MTF",
    labelEn: "Pivot Points MTF",
    shortLabelVi: "Pivot Points",
    shortLabelEn: "Pivots",
    descVi: "Điểm xoay Fibonacci đa khung thời gian (P, R1-R5, S1-S5) theo phiên D1/W1/M1",
    descEn: "Multi-timeframe Fibonacci Pivot Points (P, R1-R5, S1-S5) across D1/W1/M1 sessions",
  },
  clean: {
    label: "Nến Trơn",
    shortLabel: "Nến Trơn",
    icon: "Sparkles",
    desc: "Biểu đồ nến sạch 100%, không chỉ báo nào gây nhiễu nhận thức",
    labelVi: "Nến Trơn",
    labelEn: "Clean Chart",
    shortLabelVi: "Nến Trơn",
    shortLabelEn: "Clean",
    descVi: "Biểu đồ nến sạch 100%, không chỉ báo nào gây nhiễu nhận thức",
    descEn: "100% naked candlestick chart, zero cognitive noise",
  },
  full: {
    label: "Tất Cả Chỉ Báo",
    shortLabel: "Tất Cả",
    icon: "Layers",
    desc: "Bật toàn bộ hệ thống chỉ báo còn lại",
    labelVi: "Tất Cả Chỉ Báo",
    labelEn: "All Indicators",
    shortLabelVi: "Tất Cả",
    shortLabelEn: "All",
    descVi: "Bật toàn bộ hệ thống chỉ báo còn lại",
    descEn: "Enable all available indicators",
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
  for (const id of [
    "trend_mtf",
    "vwap",
    "key_levels",
    "smc_blocks",
    "smc_pro",
    "pivots",
    "clean",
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
