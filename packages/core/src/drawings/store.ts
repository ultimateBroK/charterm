import { defaultBrowserStorage, type StorageAdapter } from "../adapters";
import { toUnixSeconds } from "../utils/time-ohlc";
import {
  type ChartDrawing,
  type DrawingFontSize,
  type DrawingLineStyle,
  type DrawingPoint,
  type MagnetMode,
} from "./types";


const STORAGE_PREFIX = "aurora:drawings:v1:";
const HIDE_ALL_STORAGE_PREFIX = "aurora:drawings-hidden:v1:";
const MAGNET_MODE_STORAGE_PREFIX = "aurora:drawing-magnet:v1:";
const STAY_MODE_STORAGE_PREFIX = "aurora:drawing-stay:v1:";

export function getDrawingStorageKey(scope: string): string {
  return `${STORAGE_PREFIX}${scope}`;
}

export function getHideAllDrawingsStorageKey(scope: string): string {
  return `${HIDE_ALL_STORAGE_PREFIX}${scope}`;
}

export function getMagnetModeStorageKey(scope: string): string {
  return `${MAGNET_MODE_STORAGE_PREFIX}${scope}`;
}

export function getStayInDrawingModeStorageKey(scope: string): string {
  return `${STAY_MODE_STORAGE_PREFIX}${scope}`;
}

export function loadHideAllDrawings(
  storageKey: string,
  storage: StorageAdapter = defaultBrowserStorage,
): boolean {
  return storage.getItem(storageKey) === "1";
}

export function saveHideAllDrawings(
  storageKey: string,
  hidden: boolean,
  storage: StorageAdapter = defaultBrowserStorage,
): void {
  if (hidden) {
    storage.setItem(storageKey, "1");
  } else {
    storage.removeItem(storageKey);
  }
}

export function loadMagnetMode(
  storageKey: string,
  storage: StorageAdapter = defaultBrowserStorage,
): MagnetMode {
  const raw = storage.getItem(storageKey);
  if (raw === "weak" || raw === "strong" || raw === "off") return raw;
  return "off";
}

export function saveMagnetMode(
  storageKey: string,
  mode: MagnetMode,
  storage: StorageAdapter = defaultBrowserStorage,
): void {
  if (mode === "off") {
    storage.removeItem(storageKey);
  } else {
    storage.setItem(storageKey, mode);
  }
}

export function loadStayInDrawingMode(
  storageKey: string,
  storage: StorageAdapter = defaultBrowserStorage,
): boolean {
  return storage.getItem(storageKey) === "1";
}

export function saveStayInDrawingMode(
  storageKey: string,
  stay: boolean,
  storage: StorageAdapter = defaultBrowserStorage,
): void {
  if (stay) {
    storage.setItem(storageKey, "1");
  } else {
    storage.removeItem(storageKey);
  }
}

const VALID_LINE_STYLES = new Set<DrawingLineStyle>(["solid", "dashed", "dotted"]);
const VALID_FONT_SIZES = new Set<DrawingFontSize>(["sm", "md", "lg"]);
const VALID_DRAWING_TYPES = new Set<ChartDrawing["type"]>([
  "trendline",
  "ray",
  "extended_line",
  "arrow",
  "horizontal",
  "horizontal_ray",
  "vertical",
  "crossline",
  "channel",
  "fvg_box",
  "rect",
  "fib_retracement",
  "path",
  "brush",
  "text",
  "position_long",
  "position_short",
]);

function sanitizePoints(raw: unknown): DrawingPoint[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: DrawingPoint[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const pt = item as Record<string, unknown>;
    if (
      typeof pt.time === "number" &&
      Number.isFinite(pt.time) &&
      typeof pt.price === "number" &&
      Number.isFinite(pt.price)
    ) {
      out.push({ time: pt.time, price: pt.price });
    }
  }
  return out.length >= 2 ? out : undefined;
}

export function sanitizeDrawing(raw: unknown): ChartDrawing | null {
  if (!raw || typeof raw !== "object") return null;
  const d = raw as Record<string, unknown>;
  if (
    typeof d.id !== "string" ||
    !d.id.trim() ||
    typeof d.type !== "string" ||
    !VALID_DRAWING_TYPES.has(d.type as ChartDrawing["type"]) ||
    typeof d.t1 !== "number" ||
    !Number.isFinite(d.t1) ||
    typeof d.p1 !== "number" ||
    !Number.isFinite(d.p1)
  ) {
    return null;
  }
  const normalized: ChartDrawing = {
    id: d.id,
    type: d.type as ChartDrawing["type"],
    t1: d.t1,
    p1: d.p1,
  };
  if (typeof d.t2 === "number" && Number.isFinite(d.t2)) normalized.t2 = d.t2;
  if (typeof d.p2 === "number" && Number.isFinite(d.p2)) normalized.p2 = d.p2;
  if (typeof d.t3 === "number" && Number.isFinite(d.t3)) normalized.t3 = d.t3;
  if (typeof d.p3 === "number" && Number.isFinite(d.p3)) normalized.p3 = d.p3;
  const pts = sanitizePoints(d.points);
  if (pts) normalized.points = pts;
  if (typeof d.stopPrice === "number" && Number.isFinite(d.stopPrice)) normalized.stopPrice = d.stopPrice;
  if (typeof d.targetPrice === "number" && Number.isFinite(d.targetPrice)) normalized.targetPrice = d.targetPrice;
  if (typeof d.color === "string" && d.color.trim()) normalized.color = d.color;
  if (typeof d.fillOpacity === "number" && Number.isFinite(d.fillOpacity)) {
    normalized.fillOpacity = Math.max(0.02, Math.min(0.85, d.fillOpacity));
  }
  if (typeof d.lineWidth === "number" && Number.isFinite(d.lineWidth)) {
    normalized.lineWidth = Math.max(1, Math.min(4, d.lineWidth));
  }
  if (typeof d.lineStyle === "string" && VALID_LINE_STYLES.has(d.lineStyle as DrawingLineStyle)) {
    normalized.lineStyle = d.lineStyle as DrawingLineStyle;
  }
  if (typeof d.extendLeft === "boolean") normalized.extendLeft = d.extendLeft;
  if (typeof d.extendRight === "boolean") normalized.extendRight = d.extendRight;
  if (typeof d.showMidline === "boolean") normalized.showMidline = d.showMidline;
  if (typeof d.arrowEnd === "boolean") normalized.arrowEnd = d.arrowEnd;
  if (typeof d.fontSize === "string" && VALID_FONT_SIZES.has(d.fontSize as DrawingFontSize)) {
    normalized.fontSize = d.fontSize as DrawingFontSize;
  }
  if (typeof d.showBg === "boolean") normalized.showBg = d.showBg;
  if (typeof d.label === "string") normalized.label = d.label;
  if (typeof d.locked === "boolean") normalized.locked = d.locked;
  if (typeof d.visible === "boolean") normalized.visible = d.visible;
  return normalized;
}

export function loadChartDrawings(
  storageKey: string,
  storage: StorageAdapter = defaultBrowserStorage,
): ChartDrawing[] {
  try {
    const raw = storage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: ChartDrawing[] = [];
    for (const item of parsed) {
      const sanitized = sanitizeDrawing(item);
      if (sanitized) out.push(sanitized);
    }
    return out;
  } catch {
    return [];
  }
}

export function cloneChartDrawing(
  drawing: ChartDrawing,
  offsetTimeSec = 0,
  offsetPrice = 0,
): ChartDrawing {
  return {
    ...drawing,
    id: `${drawing.type}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    t1: drawing.t1 + offsetTimeSec,
    p1: drawing.p1 + offsetPrice,
    t2: drawing.t2 != null ? drawing.t2 + offsetTimeSec : undefined,
    p2: drawing.p2 != null ? drawing.p2 + offsetPrice : undefined,
    t3: drawing.t3 != null ? drawing.t3 + offsetTimeSec : undefined,
    p3: drawing.p3 != null ? drawing.p3 + offsetPrice : undefined,
    points: drawing.points
      ? drawing.points.map((pt) => ({
          time: pt.time + offsetTimeSec,
          price: pt.price + offsetPrice,
        }))
      : undefined,
    stopPrice: drawing.stopPrice != null ? drawing.stopPrice + offsetPrice : undefined,
    targetPrice: drawing.targetPrice != null ? drawing.targetPrice + offsetPrice : undefined,
    locked: false,
    visible: true,
  };
}

export function saveChartDrawings(
  storageKey: string,
  drawings: ChartDrawing[],
  storage: StorageAdapter = defaultBrowserStorage,
): void {
  try {
    if (drawings.length === 0) {
      storage.removeItem(storageKey);
    } else {
      storage.setItem(storageKey, JSON.stringify(drawings.slice(-200)));
    }
  } catch {
    /* ignore quota errors */
  }
}
