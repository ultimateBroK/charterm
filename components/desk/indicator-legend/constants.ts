import { INDICATOR_META, type IndicatorKey } from "@/lib/desk/indicator-profiles";
import type {
  EmaSource,
  IndicatorLineStyle,
  IndicatorParams,
} from "@/lib/desk/indicator-params";
import type { PivotAnchor, PivotMethod } from "@/lib/forex/indicators/pivot-points";

export const formatMultiplier = (v: number) => `${v.toFixed(1)}×`;

export const EMA_PERIOD_PRESETS = [21, 34, 50, 89, 200] as const;
export const LINE_WIDTH_OPTIONS = [0, 1, 1.5, 2, 2.5] as const;
export const PIVOT_WIDTH_OPTIONS = [1, 1.5, 2] as const;
export const COLOR_SWATCHES = [
  "",
  "#EF4444",
  "#F59E0B",
  "#10B981",
  "#06B6D4",
  "#3B82F6",
  "#A855F7",
] as const;

export const PIVOT_METHODS: Array<{ value: PivotMethod; labelVi: string; labelEn: string }> = [
  { value: "fibonacci", labelVi: "Fibonacci (Chuẩn TV)", labelEn: "Fibonacci (TV)" },
  { value: "traditional", labelVi: "Traditional", labelEn: "Traditional" },
  { value: "classic", labelVi: "Classic", labelEn: "Classic" },
  { value: "woodie", labelVi: "Woodie", labelEn: "Woodie" },
  { value: "camarilla", labelVi: "Camarilla", labelEn: "Camarilla" },
  { value: "dm", labelVi: "DeMark (DM)", labelEn: "DeMark (DM)" },
];

export const PIVOT_ANCHORS: Array<{ value: PivotAnchor; labelVi: string; labelEn: string }> = [
  { value: "auto", labelVi: "Tự động", labelEn: "Auto" },
  { value: "daily", labelVi: "Ngày", labelEn: "Daily" },
  { value: "weekly", labelVi: "Tuần", labelEn: "Weekly" },
  { value: "monthly", labelVi: "Tháng", labelEn: "Monthly" },
];

export const LINE_STYLE_OPTIONS: Array<{ value: IndicatorLineStyle; labelVi: string; labelEn: string }> = [
  { value: "solid", labelVi: "Liền", labelEn: "Solid" },
  { value: "dashed", labelVi: "Đứt", labelEn: "Dashed" },
  { value: "dotted", labelVi: "Chấm", labelEn: "Dotted" },
];

export const EMA_SOURCE_OPTIONS: Array<{ value: EmaSource; label: string }> = [
  { value: "close", label: "Close" },
  { value: "hl2", label: "HL2" },
  { value: "hlc3", label: "HLC3" },
  { value: "ohlc4", label: "OHLC4" },
];

export function getLegendRowLabel(
  key: IndicatorKey,
  params: IndicatorParams,
  isVi: boolean,
): string {
  if (key === "ema") {
    return isVi ? `Đường EMA ${params.ema.period}` : `EMA ${params.ema.period} Trend`;
  }
  if (key === "vwap") {
    return "Anchored VWAP";
  }
  if (key === "sr") {
    return isVi ? "Vùng Hỗ Trợ / Kháng Cự" : "Support & Resistance";
  }
  if (key === "pp") {
    return isVi ? "Điểm Xoay Pivot" : "Pivot Points";
  }
  if (key === "ob") {
    return isVi ? "Khối Lệnh SMC (OB/FVG)" : "SMC Order Blocks & FVG";
  }
  if (key === "liq") {
    return isVi ? "Thanh Khoản BSL/SSL" : "Liquidity & Sweeps";
  }
  if (key === "kz") {
    return "ICT Killzones";
  }
  if (key === "structure") {
    return isVi ? "Cấu Trúc BOS / CHoCH" : "Structure BOS / CHoCH";
  }
  if (key === "htf") {
    return "HTF Key Levels";
  }
  if (key === "orb_fvg") {
    return "NY ORB(30m) + FVG";
  }
  if (key === "mtf_dash") {
    return isVi ? "Bảng Đồng Thuận MTF" : "MTF Matrix";
  }
  if (key === "trend_signals") {
    return "Trend Signals Pro";
  }
  return isVi ? "Vùng Nghỉ Thị Trường" : "Market Breaks";
}

export function getEffectiveAccentColor(key: IndicatorKey, params: IndicatorParams): string {
  if (key === "ema" && params.ema.color) return params.ema.color;
  if (key === "vwap" && params.vwap.color) return params.vwap.color;
  return INDICATOR_META[key].color;
}
