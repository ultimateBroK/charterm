/**
 * Terminal Indicator Suite Presets for / (localStorage visibility only).
 * Existing indicators remain preserved (candle-pattern shape overlay removed);
 * templates are cleanly separated by analytical role:
 *
 * 1. pa_sr (Default): Vùng Giá Phản Ứng (ATR S/R Zones)
 * 2. pivot_range: Pivot & Biên Độ (Fibonacci Pivots + Anchored VWAP ±1.5σ)
 * 3. smc_core: Chuyên SMC (BOS/CHoCH/MSS + EQ 50% + Fresh OB/BB/FVG + BSL/SSL Sweeps + Killzones)
 * 4. price_structure: Chuyên Cấu Trúc Giá (BOS/CHoCH + EQ 50% + HTF PDH/PDL/PWH/PWL + MTF Matrix)
 * 5. xau_session_edge: Chuyên Vàng XAUUSD (S/R Flip + HTF + Liquidity Sweeps + Asia Q25/Q75 KZ)
 * 6. orb_fvg: NY ORB(30m) + FVG Orderflow (pure ORB + FVG without S/R)
 * 7. clean: Nến Trơn (0/15 Naked Candlesticks)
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
  | "trend_signals"
  | "xau_wave"
  | "asian_sweep";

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
  "xau_wave",
  "asian_sweep",
];

/** Curated indicator keys exposed in the Chart Settings & Legend UI. */
export const ACTIVE_INDICATOR_KEYS: readonly IndicatorKey[] = [
  "htf",
  "ob",
  "kz",
  "pp",
  "ema",
  "mtf_dash",
  "breaks",
  "trend_signals",
  "xau_wave",
  "asian_sweep",
] as const;

/** Deprecated/hidden indicator keys excluded from the UI and forced off on sanitize. */
export const REMOVED_INDICATOR_KEYS: readonly IndicatorKey[] = [
  "sr",
  "structure",
  "liq",
  "orb_fvg",
  "vwap",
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
  /** 3. Chuyên SMC (BOS/CHoCH/MSS + EQ 50% + Fresh OB/BB/FVG + BSL/SSL Sweeps + Killzones) */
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
  /** 7. Nến Trơn (0/15 indicators) */
  clean: allOff(),
};

/** Default Indicators: clean 1-layer HTF Key Levels map */
export const DEFAULT_INDICATORS: IndicatorVisibility = {
  ...allOff(),
  htf: true,
};

/** Bump to v27-curated to clear deprecated indicator toggles from browser storage */
export const IND_PREF_KEY = "desk:analyze:indicators:v27-curated";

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
    descVi: "Vùng Hỗ trợ/Kháng cự ATR (★ ưu tiên đa chạm phản ứng cao)",
    descEn: "ATR Support/Resistance reaction bands (★ high-reaction confluent zones)",
  },
  pivot_range: {
    icon: "Waves",
    labelVi: "Pivot & Biên Độ",
    labelEn: "Pivot & Mean-Reversion",
    shortLabelVi: "Pivot · VWAP",
    shortLabelEn: "Pivot · VWAP",
    descVi: "Điểm xoay Fibonacci (P, R1–R3, S1–S3) + VWAP ±1,5σ cho ngày đi ngang",
    descEn: "Fibonacci Pivots (P, R1–R3, S1–S3) + VWAP ±1.5σ for range mean-reversion",
  },
  smc_core: {
    icon: "Boxes",
    labelVi: "Chuyên SMC",
    labelEn: "SMC Core",
    shortLabelVi: "Chuyên SMC",
    shortLabelEn: "SMC Core",
    descVi: "Bộ lõi Smart Money: BOS/MSS + EQ 50% + OB/FVG tươi + Quét BSL/SSL + Killzones",
    descEn: "Pure SMC suite: BOS/MSS + EQ 50% + fresh OB/FVG + BSL/SSL sweeps + Killzone boxes",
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
    descEn: "Research-backed Gold setup: S/R Flip + HTF + Judas Sweeps + Asia Q25/Q75 Killzones",
  },
  orb_fvg: {
    icon: "Target",
    labelVi: "ORB + FVG",
    labelEn: "ORB + FVG",
    shortLabelVi: "ORB · FVG",
    shortLabelEn: "ORB · FVG",
    descVi: "Chiến thuật NY ORB(30m) + FVG Orderflow thuần túy & bảng thống kê kết quả",
    descEn: "Pure NY ORB(30m) + FVG Orderflow strategy & live causal stats HUD",
  },
  clean: {
    icon: "Sparkles",
    labelVi: "Nến Trơn",
    labelEn: "Clean Chart",
    shortLabelVi: "Nến Trơn",
    shortLabelEn: "Clean",
    descVi: "Biểu đồ nến sạch 0/15 chỉ báo để tự đọc cấu trúc và giữ kỷ luật Set & Forget",
    descEn: "100% naked candlesticks (0/15) for manual structure reading and Set & Forget discipline",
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
    descVi: "Mọi vùng Hỗ trợ/Kháng cự ATR trong tầm giá chạm; gắn ★ cho vùng đa chạm/hợp lưu phản ứng cao",
    descEn: "All reachable ATR Support/Resistance bands; ★ highlights high-reaction confluent zones",
    color: "#14B8A6",
  },
  htf: {
    key: "htf",
    group: "reaction_structure",
    labelVi: "HTF Key Levels",
    labelEn: "HTF Key Levels",
    descVi: "PDH/PDL · 2D · PWH/PWL",
    descEn: "PDH/PDL · 2D · PWH/PWL",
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
    labelVi: "Khối Lệnh SMC",
    labelEn: "SMC Order Blocks",
    descVi: "OB · Breaker · FVG tươi",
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
    labelVi: "Phiên ICT Killzones",
    labelEn: "ICT Killzone Sessions",
    descVi: "Á Q25/Q75 · London · NY",
    descEn: "Asia Q25/Q75 · London · NY",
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
    descVi: "P · R1–R3 · S1–S3 theo phiên",
    descEn: "P · R1–R3 · S1–S3 multi-TF levels",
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
  asian_sweep: {
    key: "asian_sweep",
    group: "signal_engine",
    labelVi: "Quét biên Á XAUUSD",
    labelEn: "XAUUSD Asian Range Sweep",
    descVi: "M1/M5 · London 14:30–16:00 giờ Việt Nam · Xác nhận bằng RVOL trên M5",
    descEn: "M1/M5 · London 07:30–09:00 UTC · M5 return close with RVOL confirmation",
    color: "#0891B2",
  },
  xau_wave: {
    key: "xau_wave",
    group: "signal_engine",
    labelVi: "Sóng phiên XAUUSD",
    labelEn: "XAUUSD Session Wave",
    descVi: "Thử nghiệm · M1, M5, M15 · 09:30 New York · Tối đa 1 lệnh/ngày",
    descEn: "Experimental · M1, M5, M15 · 09:30 New York · One signal per day",
    color: "#D97706",
  },
  trend_signals: {
    key: "trend_signals",
    group: "signal_engine",
    labelVi: "Trend Signals Pro",
    labelEn: "Trend Signals Pro",
    descVi: "Tín hiệu Buy/Sell · Entry/SL/TP1–TP3 · Độ uy tín & Win Rate",
    descEn: "Buy/Sell signals · Entry/SL/TP1–TP3 · Credibility & Win Rate",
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
