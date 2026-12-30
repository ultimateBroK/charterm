/**
 * Terminal Indicator Suite Presets for / (localStorage visibility only).
 * Existing indicators remain preserved (candle-pattern shape overlay removed);
 * templates are cleanly separated by analytical role:
 *
 * 1. pa_sr (Default): Vùng Giá Phản Ứng (ATR S/R Zones)
 * 2. pivot_range: Pivot & Biên Độ (Fibonacci Pivots + Anchored VWAP ±1.5σ)
 * 3. smc_core: Cấu Trúc & Vùng Giá (Break/Shift + EQ 50% + Supply/Demand & Imbalance + Session Windows)
 * 4. price_structure: Chuyên Cấu Trúc Giá (BOS/CHoCH + EQ 50% + HTF PDH/PDL/PWH/PWL + MTF Matrix)
 * 5. xau_session_edge: Chuyên Vàng XAUUSD (S/R Flip + HTF + Liquidity Sweeps + Asia Q25/Q75 KZ)
 * 6. orb_fvg: NY ORB(30m) + FVG Orderflow (pure ORB + FVG without S/R)
 * 7. clean: Nến Trơn (0/13 Naked Candlesticks)
 */

export type IndicatorKey =
  | "sr"
  | "structure"
  | "ob"
  | "liq"
  | "htf"
  | "kz"
  | "orb_fvg"
  | "mtf_dash"
  | "ema"
  | "vwap"
  | "pp"
  | "breaks"
  | "trend_signals";

export type IndicatorVisibility = Record<IndicatorKey, boolean>;

export type IndicatorPresetId =
  | "pa_sr"
  | "pivot_range"
  | "smc_core"
  | "price_structure"
  | "xau_session_edge"
  | "orb_fvg"
  | "clean";

export const INDICATOR_PRESET_ORDER: readonly IndicatorPresetId[] = [
  "pa_sr",
  "pivot_range",
  "smc_core",
  "price_structure",
  "xau_session_edge",
  "orb_fvg",
  "clean",
] as const;

export const INDICATOR_KEYS: IndicatorKey[] = [
  "sr",
  "structure",
  "ob",
  "liq",
  "htf",
  "kz",
  "orb_fvg",
  "mtf_dash",
  "ema",
  "vwap",
  "pp",
  "breaks",
  "trend_signals",
];

/** Curated indicator keys exposed in the Chart Settings & Legend UI.
 * Note: Market Breaks (`breaks`) moved to Chart Appearance settings (`showMarketBreaks`). */
export const ACTIVE_INDICATOR_KEYS: readonly IndicatorKey[] = [
  "htf",
  "ob",
  "kz",
  "pp",
  "ema",
  "mtf_dash",
  "trend_signals",
] as const;

/** Deprecated/hidden indicator keys excluded from the UI and forced off on sanitize. */
export const REMOVED_INDICATOR_KEYS: readonly IndicatorKey[] = [
  "sr",
  "structure",
  "liq",
  "orb_fvg",
  "vwap",
  "breaks",
] as const;

/** Keys compared when matching active preset (`breaks` is controlled independently from Market Status Badge). */
const PRESET_MATCH_KEYS: readonly IndicatorKey[] = INDICATOR_KEYS.filter(
  (k) => k !== "breaks",
);

function allOff(): IndicatorVisibility {
  return Object.fromEntries(
    INDICATOR_KEYS.map((k) => [k, false]),
  ) as IndicatorVisibility;
}

export const PRESETS: Record<IndicatorPresetId, IndicatorVisibility> = {
  /** 1. Vùng Giá Phản Ứng (Default: pure ATR S/R reaction zones) */
  pa_sr: {
    ...allOff(),
    sr: true,
  },
  /** 2. Pivot & Biên Độ (Fibonacci Pivots + Anchored VWAP ±1.5σ for mean-reversion days) */
  pivot_range: {
    ...allOff(),
    pp: true,
    vwap: true,
  },
  /** 3. Cấu Trúc & Vùng Giá (Break/Shift + EQ 50% + Supply/Demand & Imbalance + Session Windows) */
  smc_core: {
    ...allOff(),
    structure: true,
    ob: true,
    liq: true,
    kz: true,
  },
  /** 4. Chuyên Cấu Trúc Giá (Raw Dow Structure BOS/CHoCH + HTF Key Levels + MTF Matrix) */
  price_structure: {
    ...allOff(),
    structure: true,
    htf: true,
    mtf_dash: true,
  },
  /** 5. Chuyên Vàng XAUUSD (S/R Flip +0.45R + HTF PDH/PDL + Judas Liquidity Sweeps + Asia Q25/Q75 KZ) */
  xau_session_edge: {
    ...allOff(),
    sr: true,
    htf: true,
    liq: true,
    kz: true,
  },
  /** 6. NY ORB(30m) + FVG Orderflow (pure Opening Range + FVG without S/R clutter) */
  orb_fvg: {
    ...allOff(),
    orb_fvg: true,
  },
  /** 7. Nến Trơn (0/13 indicators) */
  clean: allOff(),
};

/** Default Indicators: clean 1-layer HTF Key Levels map */
export const DEFAULT_INDICATORS: IndicatorVisibility = {
  ...allOff(),
  htf: true,
};

/** Bump to v28-curated after moving Market Breaks to Chart Appearance settings */
export const IND_PREF_KEY = "desk:analyze:indicators:v28-curated";

export type IndicatorPresetMeta = {
  icon: string;
  labelVi: string;
  labelEn: string;
  shortLabelVi: string;
  shortLabelEn: string;
  descVi: string;
  descEn: string;
};

export const INDICATOR_PRESETS_META: Record<
  IndicatorPresetId,
  IndicatorPresetMeta
> = {
  pa_sr: {
    icon: "Crosshair",
    labelVi: "Vùng Giá Phản Ứng",
    labelEn: "Reaction Zones (S/R)",
    shortLabelVi: "Vùng Phản Ứng",
    shortLabelEn: "Reaction S/R",
    descVi: "Vùng Hỗ trợ/Kháng cự ATR (ưu tiên đa chạm phản ứng cao)",
    descEn: "ATR Support/Resistance reaction bands (high-reaction confluent zones)",
  },
  pivot_range: {
    icon: "Waves",
    labelVi: "Pivot & Biên Độ",
    labelEn: "Pivot & Mean-Reversion",
    shortLabelVi: "Pivot / VWAP",
    shortLabelEn: "Pivot / VWAP",
    descVi: "Điểm xoay Fibonacci (P, R1–R3, S1–S3) + VWAP ±1,5σ cho ngày đi ngang",
    descEn: "Fibonacci Pivots (P, R1–R3, S1–S3) + VWAP ±1.5σ for range mean-reversion",
  },
  smc_core: {
    icon: "Boxes",
    labelVi: "Cấu Trúc & Vùng Giá",
    labelEn: "Structure & Zones",
    shortLabelVi: "Cấu Trúc",
    shortLabelEn: "Structure",
    descVi: "Phá vỡ cấu trúc + EQ 50% + Vùng cung/cầu & mất cân bằng + Khung giờ phiên",
    descEn: "Market structure breaks + EQ 50% + fresh supply/demand & imbalance zones + session windows",
  },
  price_structure: {
    icon: "GitFork",
    labelVi: "Chuyên Cấu Trúc Giá",
    labelEn: "Price Structure",
    shortLabelVi: "Cấu Trúc Giá",
    shortLabelEn: "Structure",
    descVi: "Cấu trúc BOS/CHoCH + EQ 50% + mức HTF (PDH/PDL, PWH/PWL) + đồng thuận MTF",
    descEn: "Market structure (BOS/CHoCH + EQ 50%) + HTF levels (PDH/PDL, PWH/PWL) + MTF matrix",
  },
  xau_session_edge: {
    icon: "Clock",
    labelVi: "Chuyên Vàng (XAUUSD)",
    labelEn: "Gold Session & Flip",
    shortLabelVi: "Chuyên Vàng",
    shortLabelEn: "Gold Edge",
    descVi: "Tối ưu cho Vàng từ nghiên cứu định lượng: S/R Flip + HTF + Quét phiên Á (Q25/Q75)",
    descEn: "Research-backed Gold setup: S/R Flip + HTF + Failed-Break Sweeps + Asia Q25/Q75 Sessions",
  },
  orb_fvg: {
    icon: "Target",
    labelVi: "ORB + FVG",
    labelEn: "ORB + FVG",
    shortLabelVi: "ORB FVG",
    shortLabelEn: "ORB FVG",
    descVi: "Chiến thuật NY ORB(30m) + FVG Orderflow thuần túy & bảng thống kê kết quả",
    descEn: "Pure NY ORB(30m) + FVG Orderflow strategy & live causal stats HUD",
  },
  clean: {
    icon: "CircleSlash",
    labelVi: "Nến Trơn",
    labelEn: "Clean Chart",
    shortLabelVi: "Nến Trơn",
    shortLabelEn: "Clean",
    descVi: "Biểu đồ nến sạch 0/13 chỉ báo để tự đọc cấu trúc và giữ kỷ luật Set & Forget",
    descEn: "100% naked candlesticks (0/13) for manual structure reading and Set & Forget discipline",
  },
};

export type IndicatorMetaGroup =
  | "reaction_structure"
  | "smc_session"
  | "pivot_trend_ui"
  | "signal_engine";

export type IndicatorItemMeta = {
  key: IndicatorKey;
  group: IndicatorMetaGroup;
  labelVi: string;
  labelEn: string;
  descVi: string;
  descEn: string;
  color: string;
};

export const INDICATOR_META: Record<IndicatorKey, IndicatorItemMeta> = {
  sr: {
    key: "sr",
    group: "reaction_structure",
    labelVi: "Vùng Hỗ Trợ / Kháng Cự (ATR S/R)",
    labelEn: "Support & Resistance Zones (ATR)",
    descVi: "Mọi vùng Hỗ trợ/Kháng cự ATR trong tầm giá chạm; ưu tiên vùng đa chạm/hợp lưu phản ứng cao",
    descEn: "All reachable ATR Support/Resistance bands; prioritizes high-reaction confluent zones",
    color: "#14B8A6",
  },
  htf: {
    key: "htf",
    group: "reaction_structure",
    labelVi: "HTF Key Levels",
    labelEn: "HTF Key Levels",
    descVi: "PDH/PDL, 2D, PWH/PWL",
    descEn: "PDH/PDL, 2D, PWH/PWL",
    color: "#F59E0B",
  },
  structure: {
    key: "structure",
    group: "reaction_structure",
    labelVi: "Cấu Trúc BOS / CHoCH / MSS + EQ 50%",
    labelEn: "Market Structure (BOS/CHoCH/MSS & EQ)",
    descVi: "Các mốc phá cấu trúc BOS/CHoCH/MSS gần nhất kèm đường cân bằng Equilibrium 50%",
    descEn: "Recent structural breaks (BOS/CHoCH/MSS) and 50% Equilibrium",
    color: "#22D3EE",
  },
  ob: {
    key: "ob",
    group: "reaction_structure",
    labelVi: "Vùng Cung/Cầu",
    labelEn: "Supply/Demand Zones",
    descVi: "OB, Breaker, FVG tươi",
    descEn: "Order Blocks, Breakers & FVG",
    color: "#10B981",
  },
  liq: {
    key: "liq",
    group: "smc_session",
    labelVi: "Vùng Thanh Khoản & Quét SL (BSL/SSL)",
    labelEn: "Liquidity Pools & Stop-Hunt Sweeps",
    descVi: "Vùng thanh khoản EQH/EQL, Asia H/L, PDH/PDL và cảnh báo Sweep",
    descEn: "Resting BSL/SSL pools and live/confirmed sweep alerts",
    color: "#F59E0B",
  },
  kz: {
    key: "kz",
    group: "reaction_structure",
    labelVi: "Khung Giờ Phiên",
    labelEn: "Session Windows",
    descVi: "Á Q25/Q75, London, NY",
    descEn: "Asia Q25/Q75, London, NY",
    color: "#A855F7",
  },
  orb_fvg: {
    key: "orb_fvg",
    group: "smc_session",
    labelVi: "NY ORB(30m) + FVG Orderflow",
    labelEn: "NY ORB(30m) + FVG Orderflow",
    descVi: "Hộp Opening Range 30p (09:30–10:00 NY), vùng FVG phá biên, Entry/SL/TP 2R & bảng thống kê kết quả",
    descEn: "30m NY Opening Range box (09:30–10:00 NY), breakout FVG zone, Entry/SL/TP 2R & live stats HUD",
    color: "#F59E0B",
  },
  pp: {
    key: "pp",
    group: "reaction_structure",
    labelVi: "Điểm Xoay Pivot Fibonacci",
    labelEn: "Fibonacci Pivot Points",
    descVi: "P, R1–R3, S1–S3 theo phiên",
    descEn: "P, R1–R3, S1–S3 multi-TF levels",
    color: "#FB8C00",
  },
  vwap: {
    key: "vwap",
    group: "pivot_trend_ui",
    labelVi: "Anchored VWAP & Dải ±1,5σ",
    labelEn: "Anchored VWAP & ±1.5σ Bands",
    descVi: "VWAP neo ngày kèm 2 dải độ lệch chuẩn phục vụ đánh hồi quy biên độ",
    descEn: "Daily anchored VWAP with standard deviation bands for range mean-reversion",
    color: "#3B82F6",
  },
  ema: {
    key: "ema",
    group: "pivot_trend_ui",
    labelVi: "Đường EMA 89",
    labelEn: "EMA 89 Trend Filter",
    descVi: "Bộ lọc xu hướng trực quan",
    descEn: "Visual trend filter",
    color: "#EF4444",
  },
  mtf_dash: {
    key: "mtf_dash",
    group: "pivot_trend_ui",
    labelVi: "Bảng Đồng Thuận MTF",
    labelEn: "MTF Confluence Matrix",
    descVi: "Xu hướng m1–m15–h1–h4",
    descEn: "Alignment m1–m15–h1–h4",
    color: "#06B6D4",
  },
  breaks: {
    key: "breaks",
    group: "pivot_trend_ui",
    labelVi: "Vùng Nghỉ Thị Trường",
    labelEn: "Market Breaks & Closures",
    descVi: "Hết phiên, sang ngày, cuối tuần & nghỉ lễ",
    descEn: "Session/day breaks, weekends & holidays",
    color: "#F43F5E",
  },
  trend_signals: {
    key: "trend_signals",
    group: "signal_engine",
    labelVi: "Trend Signals Pro",
    labelEn: "Trend Signals Pro",
    descVi: "Tín hiệu Buy/Sell, Entry/SL/TP1–TP3, Độ uy tín & Win Rate",
    descEn: "Buy/Sell signals, Entry/SL/TP1–TP3, Credibility & Win Rate",
    color: "#00BCD4",
  },
};

export const INDICATOR_META_LIST: readonly IndicatorItemMeta[] = INDICATOR_KEYS.map(
  (k) => INDICATOR_META[k],
);

export const ACTIVE_INDICATOR_META_LIST: readonly IndicatorItemMeta[] =
  ACTIVE_INDICATOR_KEYS.map((k) => INDICATOR_META[k]);

export function sanitizeVisibility(raw: unknown): IndicatorVisibility {
  const base = { ...DEFAULT_INDICATORS };
  if (!raw || typeof raw !== "object") return base;
  const obj = raw as Record<string, unknown>;
  for (const k of ACTIVE_INDICATOR_KEYS) {
    if (typeof obj[k] === "boolean") base[k] = obj[k];
  }
  for (const k of REMOVED_INDICATOR_KEYS) {
    base[k] = false;
  }
  return base;
}

export function detectPreset(
  value: IndicatorVisibility,
): IndicatorPresetId | "custom" {
  for (const id of INDICATOR_PRESET_ORDER) {
    const p = PRESETS[id];
    if (PRESET_MATCH_KEYS.every((k) => p[k] === value[k])) return id;
  }
  return "custom";
}

export function loadIndicatorPrefs(): IndicatorVisibility {
  return loadIndicatorPrefsForKey(IND_PREF_KEY, DEFAULT_INDICATORS);
}

export function saveIndicatorPrefs(value: IndicatorVisibility) {
  saveIndicatorPrefsForKey(IND_PREF_KEY, value);
}

/** All indicators disabled (clean naked candles — default for newly opened secondary chart pane). */
export const EMPTY_INDICATORS: IndicatorVisibility = allOff();

export function sanitizeVisibilityWithFallback(
  raw: unknown,
  fallback: IndicatorVisibility,
): IndicatorVisibility {
  const base = { ...fallback };
  if (!raw || typeof raw !== "object") return base;
  const obj = raw as Record<string, unknown>;
  for (const k of ACTIVE_INDICATOR_KEYS) {
    if (typeof obj[k] === "boolean") base[k] = obj[k];
  }
  for (const k of REMOVED_INDICATOR_KEYS) {
    base[k] = false;
  }
  return base;
}

export function loadIndicatorPrefsForKey(
  storageKey: string,
  fallback: IndicatorVisibility = DEFAULT_INDICATORS,
): IndicatorVisibility {
  if (typeof window === "undefined") return { ...fallback };
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return { ...fallback };
    return sanitizeVisibilityWithFallback(JSON.parse(raw), fallback);
  } catch {
    return { ...fallback };
  }
}

export function saveIndicatorPrefsForKey(
  storageKey: string,
  value: IndicatorVisibility,
): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(storageKey, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}
