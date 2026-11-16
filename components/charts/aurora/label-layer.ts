import { safeRoundRect } from "./spatial-math";

/**
 * Shared label style tokens and a frame-scoped collision pass.
 * Renderers submit labels instead of drawing them directly; `flushLabels`
 * then draws them by priority and drops any that would overlap a label
 * that was already placed.
 */

export const LABEL_FONT_FAMILY = "ui-monospace, SFMono-Regular, Menlo, monospace";
export const LABEL_FONT = `500 10px ${LABEL_FONT_FAMILY}`;
export const LABEL_HEIGHT = 16;
export const LABEL_RADIUS = 3;
export const LABEL_PAD_X = 6;
export const LABEL_DOT_SIZE = 3;

/** Dash patterns: the only two used on the chart. */
export const DASH_DASHED: number[] = [3, 3];
export const DASH_DOTTED: number[] = [1, 3];

/** Draw order priority. Higher wins when two labels overlap. */
export const LABEL_PRIORITY = {
  session: 10,
  fib: 20,
  swing: 30,
  box: 40,
  segment: 60,
  position: 80,
  riskReward: 90,
} as const;

export interface LabelRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface QueuedLabel extends LabelRect {
  priority: number;
  draw: (ctx: CanvasRenderingContext2D) => void;
}

let frameQueue: QueuedLabel[] | null = null;

/** Start collecting labels for the current frame. */
export function beginLabelFrame(): void {
  frameQueue = [];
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
): void {
  if (!frameQueue) {
    draw(ctx);
    return;
  }
  frameQueue.push({ ...rect, priority, draw });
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
  frameQueue = null;
  if (!queue || queue.length === 0) return 0;

  const ordered = queue
    .map((label, index) => ({ label, index }))
    .sort((a, b) => b.label.priority - a.label.priority || a.index - b.index);

  const placed: LabelRect[] = [];
  let dropped = 0;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, plotWidth, plotHeight);
  ctx.clip();
  for (const { label } of ordered) {
    if (placed.some((p) => overlaps(p, label, 2))) {
      dropped++;
      continue;
    }
    placed.push(label);
    ctx.save();
    ctx.beginPath();
    label.draw(ctx);
    ctx.restore();
  }
  ctx.restore();
  return dropped;
}

export interface FlatLabelStyle {
  /** Text color. */
  color: string;
  /** Small status dot drawn before the text. Omit for text only. */
  dot?: string;
  /** Background plate. Pass null for bare text. */
  background?: string | null;
  font?: string;
}

/** Measure the size a flat label will occupy. */
export function measureFlatLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  style: Pick<FlatLabelStyle, "dot" | "font" | "background">,
): { w: number; h: number; textW: number } {
  ctx.save();
  ctx.font = style.font ?? LABEL_FONT;
  const textW = ctx.measureText(text).width;
  ctx.restore();
  const dotW = style.dot ? LABEL_DOT_SIZE * 2 + 4 : 0;
  return { w: textW + dotW + LABEL_PAD_X * 2, h: LABEL_HEIGHT, textW };
}

/** Draw a borderless label: soft plate, optional status dot, medium-weight text. */
export function drawFlatLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  style: FlatLabelStyle,
): void {
  const { w, h } = measureFlatLabel(ctx, text, style);
  ctx.save();
  ctx.font = style.font ?? LABEL_FONT;
  ctx.setLineDash([]);
  if (style.background !== null) {
    ctx.fillStyle = style.background ?? "rgba(10, 10, 12, 0.62)";
    ctx.beginPath();
    safeRoundRect(ctx, x, y, w, h, LABEL_RADIUS);
    ctx.fill();
  }
  let tx = x + LABEL_PAD_X;
  if (style.dot) {
    ctx.fillStyle = style.dot;
    ctx.beginPath();
    ctx.arc(tx + LABEL_DOT_SIZE, y + h / 2, LABEL_DOT_SIZE, 0, Math.PI * 2);
    ctx.fill();
    tx += LABEL_DOT_SIZE * 2 + 4;
  }
  ctx.fillStyle = style.color;
  ctx.textBaseline = "middle";
  ctx.fillText(text, tx, y + h / 2 + 0.5);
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
): LabelRect {
  const { w, h } = measureFlatLabel(ctx, text, style);
  const rect = { x, y, w, h };
  submitLabel(ctx, rect, priority, (c) => drawFlatLabel(c, text, x, y, style));
  return rect;
}

