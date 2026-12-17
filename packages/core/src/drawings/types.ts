// Drawing tool types, color presets, and visual data structures.


export type ChartDrawingTool =
  | "cursor"
  | "measure"
  | "trendline"
  | "ray"
  | "extended_line"
  | "arrow"
  | "horizontal"
  | "horizontal_ray"
  | "vertical"
  | "crossline"
  | "channel"
  | "fvg_box"
  | "rect"
  | "fib_retracement"
  | "path"
  | "brush"
  | "text"
  | "position_long"
  | "position_short";

export type MagnetMode = "off" | "weak" | "strong";

export type DrawingLineStyle = "solid" | "dashed" | "dotted";

export type DrawingFontSize = "sm" | "md" | "lg";

export type DrawingHandleKind =
  | "p1"
  | "p2"
  | "p3"
  | "p1x_p2y"
  | "p2x_p1y"
  | "top"
  | "bottom"
  | "left"
  | "right"
  | "stop"
  | "target"
  | "body"
  | `pt:${number}`;

export const DRAWING_COLOR_PRESETS_DARK = [
  "#38bdf8",
  "#fbbf24",
  "#10b981",
  "#f43f5e",
  "#a855f7",
  "#f8fafc",
] as const;

export const DRAWING_COLOR_PRESETS_LIGHT = [
  "#0284c7",
  "#d97706",
  "#059669",
  "#e11d48",
  "#7c3aed",
  "#0f172a",
] as const;

export const DRAWING_COLOR_PRESETS = DRAWING_COLOR_PRESETS_DARK;

export const FIB_RETRACEMENT_RATIOS = [
  0, 0.236, 0.382, 0.5, 0.618, 0.705, 0.786, 1,
] as const;

export function getDrawingColorPresets(isDark: boolean): readonly string[] {
  return isDark ? DRAWING_COLOR_PRESETS_DARK : DRAWING_COLOR_PRESETS_LIGHT;
}

export function resolveDefaultDrawingColor(
  type: ChartDrawingTool,
  isDark = true,
): string {
  switch (type) {
    case "horizontal":
    case "horizontal_ray":
      return isDark ? "#fbbf24" : "#d97706";
    case "vertical":
    case "crossline":
      return isDark ? "#a855f7" : "#7c3aed";
    case "channel":
      return isDark ? "#38bdf8" : "#0284c7";
    case "fib_retracement":
      return isDark ? "#f59e0b" : "#b45309";
    case "path":
      return isDark ? "#a855f7" : "#7c3aed";
    case "brush":
      return isDark ? "#fbbf24" : "#d97706";
    case "text":
      return isDark ? "#f8fafc" : "#0f172a";
    case "position_long":
      return isDark ? "#10b981" : "#059669";
    case "position_short":
      return isDark ? "#f43f5e" : "#e11d48";
    default:
      return isDark ? "#38bdf8" : "#0284c7";
  }
}

export function resolveDrawingDisplayColor(
  color: string | undefined,
  type: ChartDrawingTool,
  isDark = true,
): string {
  if (!color || !color.trim()) {
    return resolveDefaultDrawingColor(type, isDark);
  }
  const normalized = color.trim().toLowerCase();
  if (isDark) {
    const lightIdx = DRAWING_COLOR_PRESETS_LIGHT.findIndex(
      (c) => c.toLowerCase() === normalized,
    );
    if (lightIdx !== -1) return DRAWING_COLOR_PRESETS_DARK[lightIdx]!;
  } else {
    const darkIdx = DRAWING_COLOR_PRESETS_DARK.findIndex(
      (c) => c.toLowerCase() === normalized,
    );
    if (darkIdx !== -1) return DRAWING_COLOR_PRESETS_LIGHT[darkIdx]!;
  }
  return color;
}

export interface DrawingPoint {
  time: number;
  price: number;
}

export interface ChartDrawing {
  id: string;
  type: Exclude<ChartDrawingTool, "cursor" | "measure">;
  t1: number; // Unix seconds
  p1: number;
  t2?: number;
  p2?: number;
  t3?: number;
  p3?: number;
  points?: DrawingPoint[];
  stopPrice?: number;
  targetPrice?: number;
  color?: string;
  fillOpacity?: number;
  lineWidth?: number;
  lineStyle?: DrawingLineStyle;
  extendLeft?: boolean;
  extendRight?: boolean;
  showMidline?: boolean;
  arrowEnd?: boolean;
  fontSize?: DrawingFontSize;
  showBg?: boolean;
  label?: string;
  locked?: boolean;
  visible?: boolean;
}

export interface DrawingTextNote {
  id: string;
  time: number;
  price: number;
  text: string;
  color: string;
  fontSize: DrawingFontSize;
  showBg: boolean;
}

export interface SnapResult {
  time: number;
  price: number;
  snapped: boolean;
  snapX?: number;
  snapY?: number;
}

export interface MeasureStats {
  p1: number;
  p2: number;
  priceDelta: number;
  percentDelta: number;
  pointsDelta: number;
  barsCount: number;
  timeDeltaSec: number;
  durationStr: string;
}

export interface DrawingHit {
  drawingId: string;
  handle: DrawingHandleKind;
}

export interface DrawingDraftState {
  tool: Exclude<
    ChartDrawingTool,
    "cursor" | "horizontal" | "horizontal_ray" | "vertical" | "crossline" | "text"
  >;
  t1: number;
  p1: number;
  t2: number;
  p2: number;
  t3?: number;
  p3?: number;
  step?: 1 | 2;
  points?: DrawingPoint[];
  color?: string;
}
