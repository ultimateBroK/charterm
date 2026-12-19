import { safeRoundRect } from "./spatial-math";

/**
 * Shared label style tokens and a frame-scoped collision pass.
 * Renderers submit labels instead of drawing them directly; `flushLabels`
 * then draws them by priority and drops any that would overlap a label
 * that was already placed.
 */

export const LABEL_FONT_FAMILY =
  '"JetBrains Mono Variable", "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
export const LABEL_FONT = `500 11px ${LABEL_FONT_FAMILY}`;
export const LABEL_HEIGHT = 18;

export function getScaledFont(
  basePx: number,
  weight: number | string = 500,
  textScale?: number,
): string {
  const s = textScale && textScale > 0 ? textScale : 1;
  const px = s === 1 ? basePx : Math.round(basePx * s * 2) / 2;
  return `${weight} ${px}px ${LABEL_FONT_FAMILY}`;
}
export const LABEL_RADIUS = 5;
export const LABEL_PAD_X = 6;
export const LABEL_DOT_SIZE = 3;

/** Dash patterns: the only two used on the chart. */
export const DASH_DASHED: number[] = [3, 3];
export const DASH_DOTTED: number[] = [1, 3];

/**
 * Standard 9-tier display hierarchy draw order priority. Higher wins when two labels overlap.
 * Tier 1 (session: 10) -> Tier 2 (dealingRange/fib: 20) -> Tier 3 (ote/swing: 30) ->
 * Tier 4 (ghost: 35) -> Tier 5 (poi/box: 45) -> Tier 6 (Candles WebGL2 anchor) ->
 * Tier 7 (structure/segment: 60, liquidity: 70) -> Tier 8 (execution/position: 85) ->
 * Tier 9 (riskReward: 90, hud: 95).
 */
export const LABEL_PRIORITY = {
  session: 10,
  fib: 20,
  dealingRange: 20,
  swing: 30,
  ote: 30,
  ghost: 35,
  box: 45,
  poi: 45,
  segment: 60,
  structure: 60,
  liquidity: 70,
  position: 85,
  execution: 85,
  riskReward: 90,
  hud: 95,
} as const;

export interface LabelRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LabelPlacementOptions {
  /** Allow vertical nudging to resolve rail collisions instead of dropping immediately. */
  nudge?: boolean;
  /** Maximum vertical shift in pixels when nudging. Defaults to 42. */
  maxNudgePx?: number;
  /** Minimum collision gap in pixels around this label. Defaults to 2 (4 for rail lanes). */
  gap?: number;
}

interface QueuedLabel extends LabelRect {
  priority: number;
  draw: (ctx: CanvasRenderingContext2D) => void;
  nudge?: boolean;
  maxNudgePx?: number;
  gap?: number;
}

let frameQueue: QueuedLabel[] | null = null;
let reservedRects: LabelRect[] = [];
let lastPlacedLabelRects: LabelRect[] = [];
let frameFastPass = false;

/** Start collecting labels for the current frame. */
export function beginLabelFrame(fastPass = false): void {
  frameQueue = [];
  reservedRects = [];
  frameFastPass = fastPass;
}

/** Snapshot of placed label rectangles from the most recent flushed frame. */
export function getLastPlacedLabelRects(): LabelRect[] {
  return lastPlacedLabelRects.map((r) => ({ ...r }));
}

/**
 * Reserve a screen-space rectangle (e.g. DOM OHLC / Position HUD) so canvas
 * labels queued in this frame will not collide with it.
 */
export function reserveLabelRect(rect: LabelRect): void {
  if (!frameQueue) return;
  if (rect.w > 0 && rect.h > 0) {
    reservedRects.push(rect);
  }
}

/**
 * Computes screen-space rectangles occupied by the floating chart header,
 * OHLC telemetry strip, and indicator legend pill so canvas labels drop or nudge clear.
 */
export function computeTopHudReservedRects(
  plotWidth: number,
  leftInset: number,
  topInset: number,
): LabelRect[] {
  const rects: LabelRect[] = [];
  if (topInset > 0) {
    rects.push({ x: 0, y: 0, w: plotWidth, h: topInset + 2 });
  }
  const isNarrow = plotWidth < 480;
  rects.push({
    x: isNarrow ? 0 : 4 + leftInset,
    y: topInset + 4,
    w: isNarrow ? plotWidth : Math.min(Math.round(plotWidth * 0.72), 620),
    h: 28,
  });
  if (topInset > 0) {
    rects.push({
      x: 4 + leftInset,
      y: topInset + 36,
      w: Math.min(Math.round(plotWidth * 0.48), 320),
      h: 28,
    });
  }
  return rects;
}

/**
 * Queue a label while a frame is open, otherwise draw it immediately
 * (keeps standalone renderer calls and unit tests working unchanged).
 */
export function submitLabel(
  ctx: CanvasRenderingContext2D,
  rect: LabelRect,
  priority: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
  options?: LabelPlacementOptions,
): void {
  if (!frameQueue) {
    draw(ctx);
    return;
  }
  frameQueue.push({
    ...rect,
    priority,
    draw,
    ...(options?.nudge ? { nudge: true } : {}),
    ...(options?.maxNudgePx !== undefined ? { maxNudgePx: options.maxNudgePx } : {}),
    ...(options?.gap !== undefined ? { gap: options.gap } : {}),
  });
}

function overlaps(a: LabelRect, b: LabelRect, gap: number): boolean {
  return a.x < b.x + b.w + gap && a.x + a.w + gap > b.x && a.y < b.y + b.h + gap && a.y + a.h + gap > b.y;
}

/**
 * Resolve collisions and draw the surviving labels, clipped to the plot area.
 * Returns the number of labels dropped.
 */
export function flushLabels(ctx: CanvasRenderingContext2D, plotWidth: number, plotHeight: number): number {
  const queue = frameQueue;
  const reserved = reservedRects;
  const fastPass = frameFastPass;
  frameQueue = null;
  reservedRects = [];
  frameFastPass = false;
  if (!queue || queue.length === 0) {
    lastPlacedLabelRects = [];
    return 0;
  }

  const ordered = queue
    .map((label, index) => ({ label, index }))
    .sort((a, b) => b.label.priority - a.label.priority || a.index - b.index);

  const placed: LabelRect[] = [...reserved];
  const placedLabelsOnly: LabelRect[] = [];
  let dropped = 0;
  const skipNudgeSearch = fastPass && queue.length > 24;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, plotWidth, plotHeight);
  ctx.clip();
  for (const { label } of ordered) {
    let resolvedRect: LabelRect = { x: label.x, y: label.y, w: label.w, h: label.h };
    let appliedDy = 0;
    const gap = Math.max(2, label.gap ?? 2);

    if (placed.some((p) => overlaps(p, resolvedRect, gap))) {
      if (!label.nudge || skipNudgeSearch) {
        dropped++;
        continue;
      }
      const maxNudge = Math.max(4, label.maxNudgePx ?? 42);
      const minY = 4;
      const maxY = Math.max(minY, plotHeight - label.h - 4);
      let foundSlot = false;
      for (let dist = 4; dist <= maxNudge; dist += 4) {
        for (const sign of [1, -1]) {
          const candY = Math.max(minY, Math.min(maxY, label.y + sign * dist));
          const candRect: LabelRect = { x: label.x, y: candY, w: label.w, h: label.h };
          if (!placed.some((p) => overlaps(p, candRect, gap))) {
            resolvedRect = candRect;
            appliedDy = candY - label.y;
            foundSlot = true;
            break;
          }
        }
        if (foundSlot) break;
      }
      if (!foundSlot) {
        dropped++;
        continue;
      }
    }

    placed.push(resolvedRect);
    placedLabelsOnly.push(resolvedRect);
    ctx.save();
    if (appliedDy !== 0 && typeof ctx.translate === "function") {
      ctx.translate(0, appliedDy);
    }
    ctx.beginPath();
    label.draw(ctx);
    ctx.restore();
  }
  ctx.restore();
  lastPlacedLabelRects = placedLabelsOnly;
  return dropped;
}

export interface FlatLabelStyle {
  /** Text color. */
  color: string;
  /** Small status dot drawn before the text. Omit for text only. */
  dot?: string;
  /** Background plate. Pass null for bare text. */
  background?: string | null;
  /** Optional subtle 1px hairline border color for glass pills. */
  border?: string | null;
  font?: string;
}

const TEXT_WIDTH_CACHE_MAX = 512;
const textWidthCache = new WeakMap<CanvasRenderingContext2D, Map<string, number>>();

/**
 * Cached text width lookup scoped per CanvasRenderingContext2D so hot render loops
 * avoid repeated `ctx.save()` / `ctx.measureText()` / `ctx.restore()` calls.
 */
export function measureTextWidthCached(
  ctx: CanvasRenderingContext2D,
  text: string,
  font: string = LABEL_FONT,
): number {
  let ctxCache = textWidthCache.get(ctx);
  const key = `${font}\0${text}`;
  if (ctxCache) {
    const hit = ctxCache.get(key);
    if (hit !== undefined) return hit;
  } else {
    ctxCache = new Map();
    textWidthCache.set(ctx, ctxCache);
  }

  let width: number;
  if (ctx.font === font) {
    width = ctx.measureText(text).width;
  } else {
    ctx.save();
    ctx.font = font;
    width = ctx.measureText(text).width;
    ctx.restore();
  }

  if (ctxCache.size >= TEXT_WIDTH_CACHE_MAX) {
    ctxCache.clear();
  }
  ctxCache.set(key, width);
  return width;
}

/** Measure the size a flat label will occupy. */
export function measureFlatLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  style: Pick<FlatLabelStyle, "dot" | "font" | "background">,
): { w: number; h: number; textW: number } {
  const font = style.font ?? LABEL_FONT;
  const textW = Math.ceil(measureTextWidthCached(ctx, text, font));
  const dotW = style.dot ? LABEL_DOT_SIZE * 2 + 4 : 0;
  return { w: Math.round(textW + dotW + LABEL_PAD_X * 2), h: LABEL_HEIGHT, textW };
}

/** Draw a borderless label: soft plate, optional status dot, medium-weight text. */
export function drawFlatLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  style: FlatLabelStyle,
  premeasured?: { w: number; h: number },
): void {
  const { w, h } = premeasured ?? measureFlatLabel(ctx, text, style);
  const ix = Math.round(x);
  const iy = Math.round(y);
  ctx.save();
  ctx.font = style.font ?? LABEL_FONT;
  ctx.setLineDash([]);
  if (style.background !== null) {
    ctx.fillStyle = style.background ?? "rgba(10, 12, 16, 0.74)";
    ctx.beginPath();
    safeRoundRect(ctx, ix, iy, w, h, LABEL_RADIUS);
    ctx.fill();
    if (!frameFastPass && typeof ctx.createLinearGradient === "function") {
      const sheenGrad = ctx.createLinearGradient(ix, iy, ix, iy + h);
      if (sheenGrad && typeof sheenGrad.addColorStop === "function") {
        const bgStr = typeof style.background === "string" ? style.background : "";
        const isLightPlate =
          bgStr.includes("255") ||
          bgStr.includes("248") ||
          bgStr.includes("241") ||
          bgStr.includes("240");
        sheenGrad.addColorStop(
          0,
          isLightPlate ? "rgba(255, 255, 255, 0.22)" : "rgba(255, 255, 255, 0.09)",
        );
        sheenGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = sheenGrad;
        ctx.fill();
      }
    }
    if (style.border) {
      ctx.strokeStyle = style.border;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  let tx = ix + LABEL_PAD_X;
  if (style.dot) {
    if (typeof ctx.arc === "function") {
      ctx.save();
      ctx.fillStyle = style.dot;
      ctx.globalAlpha = 0.22;
      ctx.beginPath();
      ctx.arc(tx + LABEL_DOT_SIZE, iy + h / 2, LABEL_DOT_SIZE + 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = style.dot;
    ctx.beginPath();
    ctx.arc(tx + LABEL_DOT_SIZE, iy + h / 2, LABEL_DOT_SIZE, 0, Math.PI * 2);
    ctx.fill();
    tx += LABEL_DOT_SIZE * 2 + 4;
  }
  ctx.fillStyle = style.color;
  ctx.textBaseline = "middle";
  ctx.fillText(text, Math.round(tx), Math.round(iy + h / 2));
  ctx.restore();
}

/**
 * Submit a flat label. Returns its rect so callers can position relative to it.
 */
export function submitFlatLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  priority: number,
  style: FlatLabelStyle,
  options?: LabelPlacementOptions,
): LabelRect {
  const { w, h } = measureFlatLabel(ctx, text, style);
  const rect = { x, y, w, h };
  submitLabel(ctx, rect, priority, (c) => drawFlatLabel(c, text, x, y, style, rect), options);
  return rect;
}

