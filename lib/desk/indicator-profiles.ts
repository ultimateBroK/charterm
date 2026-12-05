/**
 * Terminal Indicator Suite Presets for /analyze (localStorage visibility only).
 * Strategy-Dedicated Clean Templates (Price Action · SMC · Support/Resistance):
 *
 * 1. pa_sr (Default): S/R · Price Action (ATR S/R Zones + Location-Gated PA Triggers)
 * 2. sr_pure: Support & Resistance (ATR S/R Zones + HTF PDH/PDL/PWH/PWL Levels)
 * 3. pa_pure: Price Action Thuần (BOS/CHoCH Structure + Location-Gated PA + MTF Bias)
 * 4. smc_core: SMC Core (BOS/CHoCH/MSS + EQ 50% + Fresh OB/FVG + Liquidity Sweeps + Killzone Ribbon)
 * 5. unified_a_plus: Hợp Lưu 4 Tầng A+ (S/R Zones + Structure + Fresh OB/FVG + Liquidity + PA Triggers)
 * 6. clean: Nến Trơn (100% Naked Candlesticks)
 */

export type IndicatorKey =
  | "sr"
  | "structure"
  | "pa"
  | "ob"
  | "liq"
  | "htf"
  | "kz"
  | "mtf_dash"
  | "ema"
  | "vwap"
  | "pp"
  | "breaks";

export type IndicatorVisibility = Record<IndicatorKey, boolean>;

export type IndicatorPresetId =
  | "pa_sr"
  | "sr_pure"
  | "pa_pure"
  | "smc_core"
  | "unified_a_plus"
  | "clean";

export const INDICATOR_PRESET_ORDER: readonly IndicatorPresetId[] = [
  "pa_sr",
  "sr_pure",
  "pa_pure",
  "smc_core",
  "unified_a_plus",
  "clean",
] as const;

export const INDICATOR_KEYS: IndicatorKey[] = [
  "sr",
  "structure",
  "pa",
  "ob",
  "liq",
  "htf",
  "kz",
  "mtf_dash",
  "ema",
  "vwap",
  "pp",
  "breaks",
];

function allOff(): IndicatorVisibility {
  return Object.fromEntries(
    INDICATOR_KEYS.map((k) => [k, false]),
  ) as IndicatorVisibility;
}

export const PRESETS: Record<IndicatorPresetId, IndicatorVisibility> = {
  /** 1. S/R · Price Action (Default: Zero clutter — ATR S/R zones + location-gated PA triggers) */
  pa_sr: {
    ...allOff(),
    sr: true,
    pa: true,
  },
  /** 2. Support & Resistance (Pure S/R Map: Local ATR S/R Zones + HTF PDH/PDL/PWH/PWL) */
  sr_pure: {
    ...allOff(),
    sr: true,
    htf: true,
  },
  /** 3. Price Action Thuần (Raw Market Structure BOS/CHoCH + PA Triggers + MTF Bias) */
  pa_pure: {
    ...allOff(),
    structure: true,
    pa: true,
    mtf_dash: true,
  },
  /** 4. SMC Core (BOS/CHoCH/MSS + EQ 50% + Fresh OB/FVG + Liquidity Sweeps + Killzone Ribbon) */
  smc_core: {
    ...allOff(),
    structure: true,
    ob: true,
    liq: true,
    kz: true,
  },
  /** 5. Hợp Lưu 4 Tầng A+ (S/R × SMC × Price Action Unified Funnel — no Pivot/VWAP/EMA noise) */
  unified_a_plus: {
    ...allOff(),
    sr: true,
    structure: true,
    ob: true,
    liq: true,
    pa: true,
  },
  /** 6. Nến Trơn (0/12 indicators) */
  clean: allOff(),
};

/** Default Preset: S/R · Price Action (clean 2-layer chart without indicator overload) */
export const DEFAULT_INDICATORS: IndicatorVisibility = {
  ...PRESETS.pa_sr,
};

/** Bump to v25-pa-smc-sr-presets to cleanly migrate browsers off old cluttered presets */
export const IND_PREF_KEY = "desk:analyze:indicators:v25-pa-smc-sr-presets";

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
  pa_sr: {
    label: "S/R · Price Action",
    shortLabel: "S/R · PA",
    icon: "Crosshair",
    desc: "Mặc định tinh gọn: mọi vùng S/R trong tầm giá chạm (ưu tiên ★ vùng phản ứng cao) + nến PA tại vùng",
    labelVi: "S/R · Price Action",
    labelEn: "S/R · Price Action",
    shortLabelVi: "S/R · PA",
    shortLabelEn: "S/R · PA",
    descVi: "Mặc định tinh gọn: mọi vùng S/R trong tầm giá chạm (ưu tiên ★ vùng phản ứng cao) + nến PA tại vùng",
    descEn: "Clean default: all reachable ATR S/R zones (★ highlights high-reaction zones) + gated PA triggers",
  },
  sr_pure: {
    label: "Support & Resistance",
    shortLabel: "S/R Thuần",
    icon: "Target",
    desc: "Bản đồ cản thuần túy: vùng Hỗ trợ/Kháng cự ATR + mức HTF (PDH/PDL, PWH/PWL) tự gộp trùng",
    labelVi: "Support & Resistance",
    labelEn: "Support & Resistance",
    shortLabelVi: "S/R Thuần",
    shortLabelEn: "Pure S/R",
    descVi: "Bản đồ cản thuần túy: vùng Hỗ trợ/Kháng cự ATR + mức HTF (PDH/PDL, PWH/PWL) tự gộp trùng",
    descEn: "Pure horizontal map: ATR S/R bands + merged HTF levels (PDH/PDL, PWH/PWL) for Breakout/Fade",
  },
  pa_pure: {
    label: "Price Action Thuần",
    shortLabel: "PA Thuần",
    icon: "TrendingUp",
    desc: "Đọc nến & cấu trúc: BOS/CHoCH + tín hiệu Pinbar/Engulfing/Inside Bar + đồng thuận MTF",
    labelVi: "Price Action Thuần",
    labelEn: "Pure Price Action",
    shortLabelVi: "PA Thuần",
    shortLabelEn: "Pure PA",
    descVi: "Đọc nến & cấu trúc: BOS/CHoCH + tín hiệu Pinbar/Engulfing/Inside Bar + đồng thuận MTF",
    descEn: "Naked structure & bars: BOS/CHoCH breaks + gated PA triggers + compact MTF trend matrix",
  },
  smc_core: {
    label: "SMC Core",
    shortLabel: "SMC Core",
    icon: "Boxes",
    desc: "Bộ lõi Smart Money: BOS/MSS + EQ 50% + OB/FVG tươi + Quét BSL/SSL + Killzone dạng dải",
    labelVi: "SMC Core",
    labelEn: "SMC Core",
    shortLabelVi: "SMC Core",
    shortLabelEn: "SMC Core",
    descVi: "Bộ lõi Smart Money: BOS/MSS + EQ 50% + OB/FVG tươi + Quét BSL/SSL + Killzone dạng dải",
    descEn: "Pure SMC suite: BOS/MSS + EQ 50% + fresh OB/FVG + BSL/SSL sweeps + top Killzone ribbon",
  },
  unified_a_plus: {
    label: "Hợp Lưu 4 Tầng A+",
    shortLabel: "Hợp Lưu A+",
    icon: "Compass",
    desc: "S/R × SMC × Price Action trong 1 phễu: Cản + BOS/MSS + OB/FVG + Sweep + Nến xác nhận",
    labelVi: "Hợp Lưu 4 Tầng A+",
    labelEn: "Unified 4-Layer A+",
    shortLabelVi: "Hợp Lưu A+",
    shortLabelEn: "Unified A+",
    descVi: "S/R × SMC × Price Action trong 1 phễu: Cản + BOS/MSS + OB/FVG + Sweep + Nến xác nhận",
    descEn: "4-Layer Funnel (S/R × SMC × PA): S/R zones + BOS/MSS + fresh OB/FVG + Sweeps + PA triggers",
  },
  clean: {
    label: "Nến Trơn",
    shortLabel: "Nến Trơn",
    icon: "Sparkles",
    desc: "Biểu đồ nến sạch 0/12 chỉ báo để tự vẽ cấu trúc và giữ kỷ luật Set & Forget",
    labelVi: "Nến Trơn",
    labelEn: "Clean Chart",
    shortLabelVi: "Nến Trơn",
    shortLabelEn: "Clean",
    descVi: "Biểu đồ nến sạch 0/12 chỉ báo để tự vẽ cấu trúc và giữ kỷ luật Set & Forget",
    descEn: "100% naked candlesticks (0/12) for manual structure reading and Set & Forget discipline",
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
