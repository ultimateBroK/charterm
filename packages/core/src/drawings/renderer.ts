import { LABEL_FONT_FAMILY, LABEL_RADIUS } from "../label-layer";
import { colorToRgba } from "../primitives-renderer";
import {
  logicalToScreenX,
  priceToScreenY,
  safeRoundRect,
  snap,
  timeToLogical,
} from "../spatial-math";
import type { AuroraTheme, ViewportState } from "../types";
import {
  computeMeasureStats,
  computePointsFactor,
  createDefaultRiskRewardLevels,
  getDrawingHandlePositions,
  getDrawingLineDash,
  getTextNoteLayout,
  resolveChannelScreenGeometry,
  resolveSegmentScreenEndpoints,
} from "./geometry";
import {
  FIB_RETRACEMENT_RATIOS,
  resolveDefaultDrawingColor,
  resolveDrawingDisplayColor,
  type ChartDrawing,
  type DrawingDraftState,
  type DrawingFontSize,
  type DrawingHit,
  type DrawingLineStyle,
  type DrawingTextNote,
} from "./types";

function parseCssColorRgb(color: string): [number, number, number] | null {
  const c = color.trim();
  if (c.startsWith("#")) {
    let hex = c.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      hex = hex
        .split("")
        .map((ch) => ch + ch)
        .join("");
    }
    if (hex.length < 6) return null;
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    return [r, g, b].every(Number.isFinite) ? [r, g, b] : null;
  }
  const m = c.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const lin = (v: number) => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/**
 * Candle colors can match the canvas (e.g. Monochrome Paper: white bull on white). Overlay strokes
 * and fills derived from such a color vanish, so fall back to the theme text color when the
 * contrast ratio against the background is too low.
 */
export function resolveOverlayAccent(accent: string, background: string, fallback: string): string {
  const fg = parseCssColorRgb(accent);
  const bg = parseCssColorRgb(background);
  if (!fg || !bg) return accent;
  const a = relativeLuminance(fg);
  const b = relativeLuminance(bg);
  const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  return ratio < 2.2 ? fallback : accent;
}

export function renderMeasureOverlay(
  ctx: CanvasRenderingContext2D,
  draft: { t1: number; p1: number; t2: number; p2: number },
  viewport: ViewportState,
  times: Float64Array,
  plotHeight: number,
  decimals: number,
  theme: AuroraTheme,
): void {
  const { plotWidth } = viewport.dimensions;
  const x1 = logicalToScreenX(timeToLogical(draft.t1, times), viewport.logicalRange, plotWidth);
  const y1 = priceToScreenY(draft.p1, viewport.priceRange, plotHeight);
  const x2 = logicalToScreenX(timeToLogical(draft.t2, times), viewport.logicalRange, plotWidth);
  const y2 = priceToScreenY(draft.p2, viewport.priceRange, plotHeight);

  if (![x1, y1, x2, y2].every(Number.isFinite)) return;

  const stats = computeMeasureStats(draft.t1, draft.p1, draft.t2, draft.p2, times, decimals);
  const isUp = stats.priceDelta >= 0;
  const accent = resolveOverlayAccent(isUp ? theme.bull : theme.bear, theme.background, theme.text);
  const isDark = theme.isDark !== false;

  const minX = Math.min(x1, x2);
  const minY = Math.min(y1, y2);
  const w = Math.abs(x2 - x1);
  const h = Math.abs(y2 - y1);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, plotWidth, plotHeight);
  ctx.clip();

  // Translucent measurement box
  ctx.fillStyle = colorToRgba(accent, isDark ? 0.14 : 0.1);
  ctx.fillRect(minX, minY, w, h);

  ctx.strokeStyle = colorToRgba(accent, 0.72);
  ctx.lineWidth = 1;
  ctx.strokeRect(snap(minX), snap(minY), Math.max(1, Math.floor(w)), Math.max(1, Math.floor(h)));

  // Crosshair midpoint axes inside box
  const midX = snap((x1 + x2) / 2);
  const midY = snap((y1 + y2) / 2);
  ctx.setLineDash([3, 3]);
  ctx.strokeStyle = colorToRgba(accent, 0.55);
  ctx.beginPath();
  if (h >= 12) {
    ctx.moveTo(midX, minY);
    ctx.lineTo(midX, minY + h);
  }
  if (w >= 12) {
    ctx.moveTo(minX, midY);
    ctx.lineTo(minX + w, midY);
  }
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Endpoint dots
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(x1, y1, 3, 0, Math.PI * 2);
  ctx.arc(x2, y2, 3, 0, Math.PI * 2);
  ctx.fill();

  // Floating Obsidian Glass readout card
  const sign = stats.priceDelta >= 0 ? "+" : "";
  const line1 = `${sign}${stats.priceDelta.toFixed(decimals)} (${sign}${stats.percentDelta.toFixed(2)}%) · ${sign}${stats.pointsDelta.toFixed(0)} pts`;
  const line2 = `${stats.barsCount} bars · ${stats.durationStr}`;
  ctx.font = `600 11px ${LABEL_FONT_FAMILY}`;
  const tw1 = ctx.measureText(line1).width;
  ctx.font = `500 11px ${LABEL_FONT_FAMILY}`;
  const tw2 = ctx.measureText(line2).width;
  const pillW = Math.ceil(Math.max(tw1, tw2) + 18);
  const pillH = 36;
  const pillX = Math.round(Math.max(8, Math.min(plotWidth - pillW - 8, (x1 + x2) / 2 - pillW / 2)));
  const placeBelow = y2 >= y1;
  const rawPillY = placeBelow ? Math.max(y1, y2) + 8 : Math.min(y1, y2) - pillH - 8;
  const pillY = Math.round(Math.max(8, Math.min(plotHeight - pillH - 8, rawPillY)));

  ctx.fillStyle = isDark ? "rgba(8, 10, 14, 0.92)" : "rgba(255, 255, 255, 0.96)";
  ctx.strokeStyle = colorToRgba(accent, 0.65);
  ctx.lineWidth = 1;
  ctx.beginPath();
  safeRoundRect(ctx, pillX, pillY, pillW, pillH, LABEL_RADIUS + 2);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `600 11px ${LABEL_FONT_FAMILY}`;
  ctx.fillStyle = accent;
  ctx.fillText(line1, Math.round(pillX + pillW / 2), pillY + 12);

  ctx.font = `500 11px ${LABEL_FONT_FAMILY}`;
  ctx.fillStyle = theme.textMuted;
  ctx.fillText(line2, Math.round(pillX + pillW / 2), pillY + 25);

  ctx.restore();
}

function drawCompactHudPill(
  ctx: CanvasRenderingContext2D,
  text: string,
  anchorX: number,
  anchorY: number,
  plotWidth: number,
  plotHeight: number,
  accent: string,
  theme: AuroraTheme,
  alignRightEdge = false,
): void {
  const isDark = theme.isDark !== false;
  ctx.font = `600 11px ${LABEL_FONT_FAMILY}`;
  const textW = ctx.measureText(text).width;
  const pillW = Math.ceil(textW + 14);
  const pillH = 22;
  const rawX = alignRightEdge ? plotWidth - pillW - 6 : anchorX + 12;
  const rawY = alignRightEdge ? anchorY - pillH / 2 : anchorY - pillH - 8;
  const pillX = Math.round(Math.max(8, Math.min(plotWidth - pillW - 8, rawX)));
  const pillY = Math.round(Math.max(8, Math.min(plotHeight - pillH - 8, rawY)));

  ctx.fillStyle = isDark ? "rgba(8, 10, 14, 0.92)" : "rgba(255, 255, 255, 0.96)";
  ctx.strokeStyle = colorToRgba(accent, 0.7);
  ctx.lineWidth = 1;
  ctx.beginPath();
  safeRoundRect(ctx, pillX, pillY, pillW, pillH, LABEL_RADIUS + 2);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = theme.text;
  ctx.fillText(text, Math.round(pillX + pillW / 2), pillY + pillH / 2);
}

function renderTrendlineReadout(
  ctx: CanvasRenderingContext2D,
  t1: number,
  p1: number,
  t2: number,
  p2: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  plotWidth: number,
  plotHeight: number,
  times: Float64Array,
  decimals: number,
  theme: AuroraTheme,
  accent: string,
): void {
  const stats = computeMeasureStats(t1, p1, t2, p2, times, decimals);
  const sign = stats.priceDelta >= 0 ? "+" : "";
  const rawAngle = Math.round((Math.atan2(-(y2 - y1), x2 - x1) * 180) / Math.PI);
  const angleDeg = rawAngle === 0 ? 0 : rawAngle;
  const text = `${sign}${stats.priceDelta.toFixed(decimals)} (${sign}${stats.percentDelta.toFixed(2)}%) · ${stats.barsCount} bars · ${angleDeg}°`;
  drawCompactHudPill(ctx, text, x2, y2, plotWidth, plotHeight, accent, theme);
}

function renderFvgReadout(
  ctx: CanvasRenderingContext2D,
  p1: number,
  p2: number,
  x2: number,
  y2: number,
  plotWidth: number,
  plotHeight: number,
  decimals: number,
  theme: AuroraTheme,
  accent: string,
): void {
  const top = Math.max(p1, p2);
  const bottom = Math.min(p1, p2);
  const ce = (top + bottom) / 2;
  const delta = top - bottom;
  const text = `Δ ${delta.toFixed(decimals)} · CE ${ce.toFixed(decimals)}`;
  drawCompactHudPill(ctx, text, x2, y2, plotWidth, plotHeight, accent, theme);
}

function drawHudArrowhead(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  size = 8,
): void {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  if (!Number.isFinite(angle)) return;
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(
    x2 - size * Math.cos(angle - Math.PI / 6),
    y2 - size * Math.sin(angle - Math.PI / 6),
  );
  ctx.lineTo(
    x2 - size * Math.cos(angle + Math.PI / 6),
    y2 - size * Math.sin(angle + Math.PI / 6),
  );
  ctx.closePath();
  ctx.fill();
}

function renderFibPreview(
  ctx: CanvasRenderingContext2D,
  p1: number,
  p2: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  plotWidth: number,
  plotHeight: number,
  decimals: number,
  theme: AuroraTheme,
  accent: string,
  fillOpacity: number,
  lineWidth: number,
  lineStyle?: DrawingLineStyle,
  extendLeft?: boolean,
  extendRight?: boolean,
): void {
  const isDark = theme.isDark !== false;
  const minX = extendLeft ? 0 : Math.min(x1, x2);
  const maxX = extendRight ? plotWidth : Math.max(x1, x2);
  const minY = Math.min(y1, y2);
  const w = Math.max(2, maxX - minX);
  const h = Math.abs(y2 - y1);

  ctx.fillStyle = colorToRgba(accent, fillOpacity);
  ctx.fillRect(minX, minY, w, h);
  ctx.strokeStyle = accent;
  ctx.lineWidth = lineWidth;
  ctx.setLineDash(getDrawingLineDash(lineStyle ?? "dashed"));
  ctx.strokeRect(
    snap(minX),
    snap(minY),
    Math.max(1, Math.floor(w)),
    Math.max(1, Math.floor(h)),
  );
  ctx.setLineDash([]);

  const span = Math.abs(p1 - p2);
  if (h >= 8 && span > 0) {
    const bottom = Math.min(p1, p2);
    const maxY = minY + h;
    ctx.font = `500 10px ${LABEL_FONT_FAMILY}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    for (const lvlRatio of FIB_RETRACEMENT_RATIOS) {
      const price = p2 + lvlRatio * (p1 - p2);
      const ratioInBox = (price - bottom) / span;
      const lvlY = snap(maxY - h * ratioInBox);
      if (lvlY < minY || lvlY > maxY) continue;
      ctx.strokeStyle =
        lvlRatio === 0.5
          ? resolveDefaultDrawingColor("trendline", isDark)
          : accent;
      ctx.globalAlpha = isDark ? 0.55 : 0.72;
      ctx.setLineDash(
        lvlRatio !== 0 && lvlRatio !== 1 && lvlRatio !== 0.618 ? [2, 2] : [],
      );
      ctx.beginPath();
      ctx.moveTo(minX, lvlY);
      ctx.lineTo(minX + w, lvlY);
      ctx.stroke();
      ctx.globalAlpha = 1;
      if (w >= 48) {
        ctx.fillStyle =
          lvlRatio === 0.5
            ? resolveDefaultDrawingColor("trendline", isDark)
            : accent;
        ctx.fillText(
          `${lvlRatio} (${price.toFixed(decimals)})`,
          minX + 4,
          lvlY - 2,
        );
      }
    }
    ctx.setLineDash([]);
  }
  drawCompactHudPill(
    ctx,
    `Fib Δ ${span.toFixed(decimals)}`,
    x2,
    y2,
    plotWidth,
    plotHeight,
    accent,
    theme,
  );
}

function drawTextNoteBox(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  text: string,
  color: string,
  fontSize: DrawingFontSize,
  showBg: boolean,
  theme: AuroraTheme,
): void {
  const isDark = theme.isDark !== false;
  const layout = getTextNoteLayout(text, fontSize, ctx);
  const bx = Math.round(x1 - layout.w / 2);
  const by = Math.round(y1 - layout.h / 2);

  if (showBg) {
    ctx.fillStyle = isDark ? "rgba(8, 10, 14, 0.88)" : "rgba(255, 255, 255, 0.94)";
    ctx.strokeStyle = colorToRgba(color, 0.65);
    ctx.lineWidth = 1;
    ctx.beginPath();
    safeRoundRect(ctx, bx, by, layout.w, layout.h, LABEL_RADIUS + 1);
    ctx.fill();
    ctx.stroke();
  }

  ctx.font = layout.font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  const startY = by + layout.padY + layout.lineH / 2;
  for (let i = 0; i < layout.lines.length; i++) {
    ctx.fillText(layout.lines[i]!, Math.round(x1), Math.round(startY + i * layout.lineH));
  }
}

export function renderTextNotes(
  ctx: CanvasRenderingContext2D,
  notes: DrawingTextNote[],
  viewport: ViewportState,
  times: Float64Array,
  plotHeight: number,
  theme: AuroraTheme,
): void {
  if (!notes || notes.length === 0) return;
  const { plotWidth } = viewport.dimensions;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, plotWidth, plotHeight);
  ctx.clip();

  for (const n of notes) {
    const x1 = logicalToScreenX(timeToLogical(n.time, times), viewport.logicalRange, plotWidth);
    const y1 = priceToScreenY(n.price, viewport.priceRange, plotHeight);
    if (!Number.isFinite(x1) || !Number.isFinite(y1)) continue;
    if (x1 < -180 || x1 > plotWidth + 180 || y1 < -80 || y1 > plotHeight + 80) continue;
    drawTextNoteBox(ctx, x1, y1, n.text, n.color, n.fontSize, n.showBg, theme);
  }

  ctx.restore();
}

function renderChannelPreview(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  y3AtT1: number,
  plotWidth: number,
  plotHeight: number,
  accent: string,
  fillOpacity: number,
  lineWidth: number,
  lineStyle: DrawingLineStyle | undefined,
  extendLeft: boolean,
  extendRight: boolean,
  showMidline: boolean,
): void {
  const geom = resolveChannelScreenGeometry(
    x1,
    y1,
    x2,
    y2,
    y3AtT1,
    plotWidth,
    plotHeight,
    extendLeft,
    extendRight,
  );
  ctx.fillStyle = colorToRgba(accent, fillOpacity);
  ctx.beginPath();
  ctx.moveTo(geom.sx1, geom.sy1);
  ctx.lineTo(geom.sx2, geom.sy2);
  ctx.lineTo(geom.sx2, geom.sy2 + geom.dy);
  ctx.lineTo(geom.sx1, geom.sy1 + geom.dy);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = accent;
  ctx.lineWidth = lineWidth;
  ctx.setLineDash(getDrawingLineDash(lineStyle));
  ctx.beginPath();
  ctx.moveTo(geom.sx1, geom.sy1);
  ctx.lineTo(geom.sx2, geom.sy2);
  ctx.moveTo(geom.sx1, geom.sy1 + geom.dy);
  ctx.lineTo(geom.sx2, geom.sy2 + geom.dy);
  ctx.stroke();

  if (showMidline && Math.abs(geom.dy) >= 8) {
    ctx.setLineDash([4, 4]);
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.moveTo(geom.sx1, geom.sy1 + geom.dy / 2);
    ctx.lineTo(geom.sx2, geom.sy2 + geom.dy / 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.setLineDash([]);
}

function renderLiveDrawingGeometry(
  ctx: CanvasRenderingContext2D,
  drawing: ChartDrawing,
  viewport: ViewportState,
  times: Float64Array,
  plotHeight: number,
  decimals: number,
  theme: AuroraTheme,
): void {
  if (drawing.visible === false) return;
  const isDark = theme.isDark !== false;
  const { plotWidth } = viewport.dimensions;
  const y1 = priceToScreenY(drawing.p1, viewport.priceRange, plotHeight);
  if (!Number.isFinite(y1)) return;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, plotWidth, plotHeight);
  ctx.clip();

  if (drawing.type === "text") {
    const x1 = logicalToScreenX(timeToLogical(drawing.t1, times), viewport.logicalRange, plotWidth);
    if (Number.isFinite(x1)) {
      const accent = resolveDrawingDisplayColor(drawing.color, drawing.type, isDark);
      drawTextNoteBox(
        ctx,
        x1,
        y1,
        drawing.label?.trim() || "Note",
        accent,
        drawing.fontSize ?? "md",
        drawing.showBg !== false,
        theme,
      );
    }
    ctx.restore();
    return;
  }

  if ((drawing.type === "path" || drawing.type === "brush") && drawing.points && drawing.points.length >= 2) {
    const accent = resolveDrawingDisplayColor(drawing.color, drawing.type, isDark);
    const pts: Array<{ x: number; y: number }> = [];
    for (const pt of drawing.points) {
      const px = logicalToScreenX(timeToLogical(pt.time, times), viewport.logicalRange, plotWidth);
      const py = priceToScreenY(pt.price, viewport.priceRange, plotHeight);
      if (Number.isFinite(px) && Number.isFinite(py)) pts.push({ x: px, y: py });
    }
    if (pts.length >= 2) {
      ctx.strokeStyle = accent;
      ctx.lineWidth = drawing.lineWidth ?? (drawing.type === "brush" ? 2.25 : 1.75);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.setLineDash(getDrawingLineDash(drawing.lineStyle));
      ctx.beginPath();
      ctx.moveTo(pts[0]!.x, pts[0]!.y);
      if (drawing.type === "brush" && pts.length >= 3) {
        for (let i = 1; i < pts.length - 1; i++) {
          const midX = (pts[i]!.x + pts[i + 1]!.x) / 2;
          const midY = (pts[i]!.y + pts[i + 1]!.y) / 2;
          ctx.quadraticCurveTo(pts[i]!.x, pts[i]!.y, midX, midY);
        }
        const last = pts[pts.length - 1]!;
        ctx.lineTo(last.x, last.y);
      } else {
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i]!.x, pts[i]!.y);
        }
      }
      ctx.stroke();
      ctx.setLineDash([]);
      if (drawing.type === "path" && drawing.arrowEnd !== false) {
        const a = pts[pts.length - 2]!;
        const b = pts[pts.length - 1]!;
        ctx.fillStyle = accent;
        drawHudArrowhead(ctx, a.x, a.y, b.x, b.y, 8);
      }
    }
    ctx.restore();
    return;
  }

  if (drawing.type === "horizontal") {
    const accent = resolveDrawingDisplayColor(drawing.color, drawing.type, isDark);
    const snappedY = snap(y1);
    ctx.strokeStyle = accent;
    ctx.lineWidth = drawing.lineWidth ?? 1.5;
    ctx.setLineDash(getDrawingLineDash(drawing.lineStyle));
    ctx.beginPath();
    ctx.moveTo(0, snappedY);
    ctx.lineTo(plotWidth, snappedY);
    ctx.stroke();
    ctx.setLineDash([]);

    const labelText = drawing.label
      ? `${drawing.label} · ${drawing.p1.toFixed(decimals)}`
      : drawing.p1.toFixed(decimals);
    drawCompactHudPill(ctx, labelText, plotWidth, snappedY, plotWidth, plotHeight, accent, theme, true);
    ctx.restore();
    return;
  }

  if (drawing.type === "horizontal_ray") {
    const x1 = logicalToScreenX(timeToLogical(drawing.t1, times), viewport.logicalRange, plotWidth);
    if (!Number.isFinite(x1)) {
      ctx.restore();
      return;
    }
    const accent = resolveDrawingDisplayColor(drawing.color, drawing.type, isDark);
    const snappedY = snap(y1);
    ctx.strokeStyle = accent;
    ctx.lineWidth = drawing.lineWidth ?? 1.5;
    ctx.setLineDash(getDrawingLineDash(drawing.lineStyle));
    ctx.beginPath();
    ctx.moveTo(x1, snappedY);
    ctx.lineTo(plotWidth, snappedY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = theme.background;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x1, snappedY, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const labelText = drawing.label
      ? `${drawing.label} · ${drawing.p1.toFixed(decimals)}`
      : `Ray · ${drawing.p1.toFixed(decimals)}`;
    drawCompactHudPill(ctx, labelText, plotWidth, snappedY, plotWidth, plotHeight, accent, theme, true);
    ctx.restore();
    return;
  }

  if (drawing.type === "vertical") {
    const x1 = snap(logicalToScreenX(timeToLogical(drawing.t1, times), viewport.logicalRange, plotWidth));
    if (!Number.isFinite(x1)) {
      ctx.restore();
      return;
    }
    const accent = resolveDrawingDisplayColor(drawing.color, drawing.type, isDark);
    ctx.strokeStyle = accent;
    ctx.lineWidth = drawing.lineWidth ?? 1.5;
    ctx.setLineDash(getDrawingLineDash(drawing.lineStyle));
    ctx.beginPath();
    ctx.moveTo(x1, 0);
    ctx.lineTo(x1, plotHeight);
    ctx.stroke();
    ctx.setLineDash([]);
    if (drawing.label) {
      drawCompactHudPill(ctx, drawing.label, x1, 24, plotWidth, plotHeight, accent, theme);
    }
    ctx.restore();
    return;
  }

  if (drawing.type === "crossline") {
    const x1 = snap(logicalToScreenX(timeToLogical(drawing.t1, times), viewport.logicalRange, plotWidth));
    if (!Number.isFinite(x1)) {
      ctx.restore();
      return;
    }
    const accent = resolveDrawingDisplayColor(drawing.color, drawing.type, isDark);
    const snappedY = snap(y1);
    ctx.strokeStyle = accent;
    ctx.lineWidth = drawing.lineWidth ?? 1.5;
    ctx.setLineDash(getDrawingLineDash(drawing.lineStyle));
    ctx.beginPath();
    ctx.moveTo(0, snappedY);
    ctx.lineTo(plotWidth, snappedY);
    ctx.moveTo(x1, 0);
    ctx.lineTo(x1, plotHeight);
    ctx.stroke();
    ctx.setLineDash([]);

    const labelText = drawing.label
      ? `${drawing.label} · ${drawing.p1.toFixed(decimals)}`
      : drawing.p1.toFixed(decimals);
    drawCompactHudPill(ctx, labelText, plotWidth, snappedY, plotWidth, plotHeight, accent, theme, true);
    ctx.restore();
    return;
  }

  if (drawing.t2 == null) {
    ctx.restore();
    return;
  }

  const x1 = logicalToScreenX(timeToLogical(drawing.t1, times), viewport.logicalRange, plotWidth);
  const x2 = logicalToScreenX(timeToLogical(drawing.t2, times), viewport.logicalRange, plotWidth);

  if (drawing.type === "position_long" || drawing.type === "position_short") {
    const entry = drawing.p1;
    const fallbackStop = drawing.type === "position_long" ? entry * 0.995 : entry * 1.005;
    const fallbackTarget = drawing.type === "position_long" ? entry * 1.01 : entry * 0.99;
    const stop = drawing.stopPrice ?? fallbackStop;
    const target = drawing.targetPrice ?? drawing.p2 ?? fallbackTarget;
    const yStop = priceToScreenY(stop, viewport.priceRange, plotHeight);
    const yTarget = priceToScreenY(target, viewport.priceRange, plotHeight);
    const minX = Math.min(x1, x2);
    const rawW = drawing.extendRight ? Math.max(20, plotWidth - minX) : Math.max(20, Math.abs(x2 - x1));
    const w = rawW;
    const targetMinY = Math.min(y1, yTarget);
    const targetH = Math.abs(yTarget - y1);
    const stopMinY = Math.min(y1, yStop);
    const stopH = Math.abs(yStop - y1);
    const bullAccent = isDark ? "#10b981" : "#059669";
    const bearAccent = isDark ? "#f43f5e" : "#e11d48";

    ctx.fillStyle = colorToRgba(bullAccent, isDark ? 0.12 : 0.14);
    ctx.fillRect(minX, targetMinY, w, targetH);
    ctx.fillStyle = colorToRgba(bearAccent, isDark ? 0.12 : 0.14);
    ctx.fillRect(minX, stopMinY, w, stopH);

    ctx.lineWidth = 1;
    ctx.strokeStyle = colorToRgba(bullAccent, isDark ? 0.55 : 0.72);
    ctx.strokeRect(snap(minX), snap(targetMinY), Math.floor(w), Math.floor(targetH));
    ctx.strokeStyle = colorToRgba(bearAccent, isDark ? 0.55 : 0.72);
    ctx.strokeRect(snap(minX), snap(stopMinY), Math.floor(w), Math.floor(stopH));

    ctx.strokeStyle = isDark ? "rgba(248, 250, 252, 0.9)" : "rgba(15, 23, 42, 0.88)";
    ctx.beginPath();
    ctx.moveTo(minX, snap(y1));
    ctx.lineTo(minX + w, snap(y1));
    ctx.stroke();

    const riskDist = Math.abs(entry - stop);
    const rewardDist = Math.abs(target - entry);
    const ratio = riskDist > 0 ? rewardDist / riskDist : 0;
    const ptsFactor = computePointsFactor(decimals);
    const pipsGain = rewardDist * ptsFactor;
    const rrText = `R:R 1:${ratio.toFixed(2)} (+${pipsGain.toFixed(0)}p) · E ${entry.toFixed(decimals)} · SL ${stop.toFixed(decimals)} · TP ${target.toFixed(decimals)}`;
    drawCompactHudPill(ctx, rrText, Math.min(plotWidth - 16, minX + w), y1, plotWidth, plotHeight, bullAccent, theme);
    ctx.restore();
    return;
  }

  if (drawing.p2 == null) {
    ctx.restore();
    return;
  }

  const y2 = priceToScreenY(drawing.p2, viewport.priceRange, plotHeight);
  if (![x1, x2, y2].every(Number.isFinite)) {
    ctx.restore();
    return;
  }

  if (drawing.type === "channel" && drawing.p3 != null) {
    const accent = resolveDrawingDisplayColor(drawing.color, drawing.type, isDark);
    const y3AtT1 = priceToScreenY(drawing.p3, viewport.priceRange, plotHeight);
    renderChannelPreview(
      ctx,
      x1,
      y1,
      x2,
      y2,
      y3AtT1,
      plotWidth,
      plotHeight,
      accent,
      drawing.fillOpacity ?? (isDark ? 0.1 : 0.08),
      drawing.lineWidth ?? 1.5,
      drawing.lineStyle,
      Boolean(drawing.extendLeft),
      Boolean(drawing.extendRight),
      drawing.showMidline !== false,
    );
    const dp = Math.abs(drawing.p3 - drawing.p1);
    drawCompactHudPill(
      ctx,
      `Channel Δ ${dp.toFixed(decimals)}`,
      x2,
      y2,
      plotWidth,
      plotHeight,
      accent,
      theme,
    );
  } else if (
    drawing.type === "trendline" ||
    drawing.type === "ray" ||
    drawing.type === "extended_line" ||
    drawing.type === "arrow"
  ) {
    const accent = resolveDrawingDisplayColor(drawing.color, drawing.type, isDark);
    const { sx1, sy1, sx2, sy2 } = resolveSegmentScreenEndpoints(
      x1,
      y1,
      x2,
      y2,
      plotWidth,
      plotHeight,
      drawing.type === "extended_line" || Boolean(drawing.extendLeft),
      drawing.type === "ray" || drawing.type === "extended_line" || Boolean(drawing.extendRight),
    );
    ctx.strokeStyle = accent;
    ctx.lineWidth = drawing.lineWidth ?? 1.75;
    ctx.setLineDash(getDrawingLineDash(drawing.lineStyle));
    ctx.beginPath();
    ctx.moveTo(sx1, sy1);
    ctx.lineTo(sx2, sy2);
    ctx.stroke();
    ctx.setLineDash([]);
    if (drawing.type === "arrow") {
      ctx.fillStyle = accent;
      drawHudArrowhead(ctx, sx1, sy1, sx2, sy2, 8);
    }

    renderTrendlineReadout(
      ctx,
      drawing.t1,
      drawing.p1,
      drawing.t2,
      drawing.p2,
      x1,
      y1,
      x2,
      y2,
      plotWidth,
      plotHeight,
      times,
      decimals,
      theme,
      accent,
    );
  } else if (drawing.type === "fvg_box" || drawing.type === "rect") {
    const accent = resolveDrawingDisplayColor(drawing.color, drawing.type, isDark);
    const minX = drawing.extendLeft ? 0 : Math.min(x1, x2);
    const maxX = drawing.extendRight ? plotWidth : Math.max(x1, x2);
    const minY = Math.min(y1, y2);
    const w = Math.max(2, maxX - minX);
    const h = Math.abs(y2 - y1);
    const isFvg = drawing.type === "fvg_box";

    ctx.fillStyle = colorToRgba(accent, drawing.fillOpacity ?? (isDark ? (isFvg ? 0.14 : 0.12) : (isFvg ? 0.11 : 0.09)));
    ctx.fillRect(minX, minY, w, h);
    ctx.strokeStyle = accent;
    ctx.lineWidth = drawing.lineWidth ?? 1.25;
    ctx.setLineDash(getDrawingLineDash(drawing.lineStyle));
    ctx.strokeRect(snap(minX), snap(minY), Math.max(1, Math.floor(w)), Math.max(1, Math.floor(h)));
    ctx.setLineDash([]);
    const showMid = isFvg ? drawing.showMidline !== false : Boolean(drawing.showMidline);
    if (showMid && h >= 12) {
      const midY = snap(minY + h / 2);
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(minX, midY);
      ctx.lineTo(minX + w, midY);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (isFvg) {
      renderFvgReadout(ctx, drawing.p1, drawing.p2, x2, y2, plotWidth, plotHeight, decimals, theme, accent);
    }
  } else if (drawing.type === "fib_retracement") {
    const accent = resolveDrawingDisplayColor(drawing.color, drawing.type, isDark);
    renderFibPreview(
      ctx,
      drawing.p1,
      drawing.p2,
      x1,
      y1,
      x2,
      y2,
      plotWidth,
      plotHeight,
      decimals,
      theme,
      accent,
      drawing.fillOpacity ?? (isDark ? 0.08 : 0.06),
      drawing.lineWidth ?? 1,
      drawing.lineStyle,
      drawing.extendLeft,
      drawing.extendRight,
    );
  }

  ctx.restore();
}

export function renderDrawingHud(
  ctx: CanvasRenderingContext2D,
  options: {
    viewport: ViewportState;
    times: Float64Array;
    plotHeight: number;
    decimals: number;
    theme: AuroraTheme;
    drawings: ChartDrawing[];
    selectedDrawingId: string | null;
    selectedDrawingIds?: ReadonlyArray<string>;
    liveDragDrawing?: ChartDrawing | null;
    liveDragDrawings?: ReadonlyArray<ChartDrawing> | null;
    hoveredDrawing?: DrawingHit | null;
    draft: DrawingDraftState | null;
    measurePreview: { t1: number; p1: number; t2: number; p2: number } | null;
    snapIndicator: { x: number; y: number } | null;
    marqueeBox?: { x1: number; y1: number; x2: number; y2: number } | null;
    marqueeMatchedIds?: ReadonlyArray<string>;
  },
): void {
  const {
    viewport,
    times,
    plotHeight,
    decimals,
    theme,
    drawings,
    selectedDrawingId,
    selectedDrawingIds,
    liveDragDrawing = null,
    liveDragDrawings = null,
    hoveredDrawing = null,
    draft,
    measurePreview,
    snapIndicator,
    marqueeBox = null,
    marqueeMatchedIds,
  } = options;
  const { plotWidth } = viewport.dimensions;
  const isDark = theme.isDark !== false;

  const activeDrags: ChartDrawing[] =
    liveDragDrawings && liveDragDrawings.length > 0
      ? [...liveDragDrawings]
      : liveDragDrawing
        ? [liveDragDrawing]
        : [];
  const activeDragMap = new Map<string, ChartDrawing>();
  for (const d of activeDrags) {
    activeDragMap.set(d.id, d);
  }

  // 1. Live Dragged Drawing Geometry (120fps HUD-only drag preview)
  for (const d of activeDrags) {
    renderLiveDrawingGeometry(ctx, d, viewport, times, plotHeight, decimals, theme);
  }

  // 2. Selected / Live Dragged Drawing Anchor Handles (prefer active drag over stale drawings entry)
  const resolvedSelectedIds =
    selectedDrawingIds && selectedDrawingIds.length > 0
      ? selectedDrawingIds
      : selectedDrawingId != null
        ? [selectedDrawingId]
        : [];
  const handleTargetMap = new Map<string, ChartDrawing>();
  for (const id of resolvedSelectedIds) {
    const target = activeDragMap.get(id) ?? drawings.find((d) => d.id === id) ?? null;
    if (target) handleTargetMap.set(id, target);
  }
  for (const d of activeDrags) {
    if (!handleTargetMap.has(d.id)) {
      handleTargetMap.set(d.id, d);
    }
  }

  if (handleTargetMap.size > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, plotWidth, plotHeight);
    ctx.clip();
    for (const handleTarget of handleTargetMap.values()) {
      if (handleTarget.visible === false) continue;
      const handles = getDrawingHandlePositions(handleTarget, viewport, times, plotHeight, isDark);
      for (const h of handles) {
        ctx.fillStyle = isDark ? "#05070a" : "#ffffff";
        ctx.strokeStyle = h.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        if (handleTarget.locked) {
          ctx.rect(h.x - 3.5, h.y - 3.5, 7, 7);
        } else {
          ctx.arc(h.x, h.y, 4.5, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 3. Hover Pre-Highlight Rings (or live marquee-captured drawing pre-highlights)
  if (marqueeMatchedIds && marqueeMatchedIds.length > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, plotWidth, plotHeight);
    ctx.clip();
    for (const matchedId of marqueeMatchedIds) {
      if (handleTargetMap.has(matchedId)) continue;
      const matchedTarget = drawings.find((d) => d.id === matchedId);
      if (!matchedTarget || matchedTarget.visible === false) continue;
      const handles = getDrawingHandlePositions(matchedTarget, viewport, times, plotHeight, isDark);
      for (const h of handles) {
        ctx.fillStyle = colorToRgba(h.color, 0.24);
        ctx.strokeStyle = colorToRgba(h.color, 0.92);
        ctx.lineWidth = 1.75;
        ctx.beginPath();
        ctx.arc(h.x, h.y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  } else if (hoveredDrawing && activeDrags.length === 0) {
    const hoveredTarget = drawings.find((d) => d.id === hoveredDrawing.drawingId);
    if (hoveredTarget && hoveredTarget.visible !== false) {
      const handles = getDrawingHandlePositions(hoveredTarget, viewport, times, plotHeight, isDark);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, plotWidth, plotHeight);
      ctx.clip();
      for (const h of handles) {
        const isHoveredHandle = hoveredDrawing.handle === h.handle;
        const radius = isHoveredHandle ? 5.5 : 3.5;
        ctx.fillStyle = colorToRgba(h.color, isHoveredHandle ? 0.24 : 0.1);
        ctx.strokeStyle = colorToRgba(h.color, isHoveredHandle ? 0.9 : 0.5);
        ctx.lineWidth = isHoveredHandle ? 1.75 : 1.25;
        ctx.beginPath();
        ctx.arc(h.x, h.y, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // 4. Live Draft Preview (while placing second/third/multi anchor)
  if (draft) {
    if (draft.tool === "measure") {
      renderMeasureOverlay(ctx, draft, viewport, times, plotHeight, decimals, theme);
    } else if (draft.tool === "path" || draft.tool === "brush") {
      const draftAccent = resolveDrawingDisplayColor(draft.color, draft.tool, isDark);
      const rawPts =
        draft.tool === "path"
          ? [...(draft.points ?? [{ time: draft.t1, price: draft.p1 }]), { time: draft.t2, price: draft.p2 }]
          : (draft.points ?? [{ time: draft.t1, price: draft.p1 }, { time: draft.t2, price: draft.p2 }]);
      const pts: Array<{ x: number; y: number }> = [];
      for (const pt of rawPts) {
        const px = logicalToScreenX(timeToLogical(pt.time, times), viewport.logicalRange, plotWidth);
        const py = priceToScreenY(pt.price, viewport.priceRange, plotHeight);
        if (Number.isFinite(px) && Number.isFinite(py)) pts.push({ x: px, y: py });
      }
      if (pts.length >= 2) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, plotWidth, plotHeight);
        ctx.clip();
        ctx.strokeStyle = draftAccent;
        ctx.lineWidth = draft.tool === "brush" ? 2.25 : 1.75;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        if (draft.tool === "path") ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(pts[0]!.x, pts[0]!.y);
        if (draft.tool === "brush" && pts.length >= 3) {
          for (let i = 1; i < pts.length - 1; i++) {
            const midX = (pts[i]!.x + pts[i + 1]!.x) / 2;
            const midY = (pts[i]!.y + pts[i + 1]!.y) / 2;
            ctx.quadraticCurveTo(pts[i]!.x, pts[i]!.y, midX, midY);
          }
          const last = pts[pts.length - 1]!;
          ctx.lineTo(last.x, last.y);
        } else {
          for (let i = 1; i < pts.length; i++) {
            ctx.lineTo(pts[i]!.x, pts[i]!.y);
          }
        }
        ctx.stroke();
        ctx.setLineDash([]);
        if (draft.tool === "path") {
          const a = pts[pts.length - 2]!;
          const b = pts[pts.length - 1]!;
          ctx.fillStyle = draftAccent;
          drawHudArrowhead(ctx, a.x, a.y, b.x, b.y, 8);
          for (const p of pts) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
            ctx.fill();
          }
          const confirmedCount = draft.points?.length ?? 1;
          if (confirmedCount >= 2) {
            drawCompactHudPill(
              ctx,
              `${confirmedCount} pts · Enter / DblClick`,
              b.x,
              b.y,
              plotWidth,
              plotHeight,
              draftAccent,
              theme,
            );
          }
        }
        ctx.restore();
      }
    } else {
      const x1 = logicalToScreenX(timeToLogical(draft.t1, times), viewport.logicalRange, plotWidth);
      const y1 = priceToScreenY(draft.p1, viewport.priceRange, plotHeight);
      const x2 = logicalToScreenX(timeToLogical(draft.t2, times), viewport.logicalRange, plotWidth);
      const y2 = priceToScreenY(draft.p2, viewport.priceRange, plotHeight);

      if ([x1, y1, x2, y2].every(Number.isFinite)) {
        const draftAccent = resolveDrawingDisplayColor(draft.color, draft.tool, isDark);
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, plotWidth, plotHeight);
        ctx.clip();

        if (draft.tool === "channel") {
          if (draft.step === 2 && draft.p3 != null) {
            const y3AtT1 = priceToScreenY(draft.p3, viewport.priceRange, plotHeight);
            renderChannelPreview(
              ctx,
              x1,
              y1,
              x2,
              y2,
              y3AtT1,
              plotWidth,
              plotHeight,
              draftAccent,
              isDark ? 0.1 : 0.08,
              1.5,
              "solid",
              false,
              false,
              true,
            );
            const dp = Math.abs(draft.p3 - draft.p1);
            drawCompactHudPill(
              ctx,
              `Channel Δ ${dp.toFixed(decimals)}`,
              x2,
              y2,
              plotWidth,
              plotHeight,
              draftAccent,
              theme,
            );
          } else {
            ctx.strokeStyle = draftAccent;
            ctx.lineWidth = 1.5;
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
            ctx.setLineDash([]);
            renderTrendlineReadout(
              ctx,
              draft.t1,
              draft.p1,
              draft.t2,
              draft.p2,
              x1,
              y1,
              x2,
              y2,
              plotWidth,
              plotHeight,
              times,
              decimals,
              theme,
              draftAccent,
            );
          }
        } else if (
          draft.tool === "trendline" ||
          draft.tool === "ray" ||
          draft.tool === "extended_line" ||
          draft.tool === "arrow"
        ) {
          const { sx1, sy1, sx2, sy2 } = resolveSegmentScreenEndpoints(
            x1,
            y1,
            x2,
            y2,
            plotWidth,
            plotHeight,
            draft.tool === "extended_line",
            draft.tool === "ray" || draft.tool === "extended_line",
          );
          ctx.strokeStyle = draftAccent;
          ctx.lineWidth = 1.75;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(sx1, sy1);
          ctx.lineTo(sx2, sy2);
          ctx.stroke();
          ctx.setLineDash([]);
          if (draft.tool === "arrow") {
            ctx.fillStyle = draftAccent;
            drawHudArrowhead(ctx, sx1, sy1, sx2, sy2, 8);
          }
          renderTrendlineReadout(
            ctx,
            draft.t1,
            draft.p1,
            draft.t2,
            draft.p2,
            x1,
            y1,
            x2,
            y2,
            plotWidth,
            plotHeight,
            times,
            decimals,
            theme,
            draftAccent,
          );
        } else if (draft.tool === "fvg_box" || draft.tool === "rect") {
          const minX = Math.min(x1, x2);
          const minY = Math.min(y1, y2);
          const w = Math.abs(x2 - x1);
          const h = Math.abs(y2 - y1);
          const isFvg = draft.tool === "fvg_box";
          ctx.fillStyle = colorToRgba(draftAccent, isDark ? (isFvg ? 0.14 : 0.12) : (isFvg ? 0.11 : 0.09));
          ctx.fillRect(minX, minY, w, h);
          ctx.strokeStyle = draftAccent;
          ctx.lineWidth = 1.25;
          ctx.strokeRect(snap(minX), snap(minY), Math.max(1, Math.floor(w)), Math.max(1, Math.floor(h)));
          if (isFvg && h >= 12) {
            const midY = snap(minY + h / 2);
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            ctx.moveTo(minX, midY);
            ctx.lineTo(minX + w, midY);
            ctx.stroke();
          }
          ctx.setLineDash([]);
          if (isFvg) {
            renderFvgReadout(ctx, draft.p1, draft.p2, x2, y2, plotWidth, plotHeight, decimals, theme, draftAccent);
          }
        } else if (draft.tool === "fib_retracement") {
          renderFibPreview(
            ctx,
            draft.p1,
            draft.p2,
            x1,
            y1,
            x2,
            y2,
            plotWidth,
            plotHeight,
            decimals,
            theme,
            draftAccent,
            isDark ? 0.08 : 0.06,
            1,
            "dashed",
          );
        } else if (draft.tool === "position_long" || draft.tool === "position_short") {
          const span = Math.abs(viewport.priceRange.max - viewport.priceRange.min);
          const { stopPrice, targetPrice } = createDefaultRiskRewardLevels(
            draft.tool,
            draft.p1,
            draft.p2,
            span,
          );
          const yStop = priceToScreenY(stopPrice, viewport.priceRange, plotHeight);
          const yTarget = priceToScreenY(targetPrice, viewport.priceRange, plotHeight);
          const minX = Math.min(x1, x2);
          const w = Math.max(24, Math.abs(x2 - x1));
          const bullAccent = isDark ? "#10b981" : "#059669";
          const bearAccent = isDark ? "#f43f5e" : "#e11d48";
          ctx.fillStyle = colorToRgba(bullAccent, isDark ? 0.12 : 0.14);
          ctx.fillRect(minX, Math.min(y1, yTarget), w, Math.abs(yTarget - y1));
          ctx.fillStyle = colorToRgba(bearAccent, isDark ? 0.12 : 0.14);
          ctx.fillRect(minX, Math.min(y1, yStop), w, Math.abs(yStop - y1));
          ctx.strokeStyle = isDark ? "rgba(248, 250, 252, 0.8)" : "rgba(15, 23, 42, 0.82)";
          ctx.beginPath();
          ctx.moveTo(minX, snap(y1));
          ctx.lineTo(minX + w, snap(y1));
          ctx.stroke();
        }

        ctx.setLineDash([]);
        ctx.fillStyle = draftAccent;
        ctx.beginPath();
        ctx.arc(x1, y1, 3.5, 0, Math.PI * 2);
        ctx.arc(x2, y2, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // 5. Persistent or Shift+Drag Measure Overlay
  if (measurePreview) {
    renderMeasureOverlay(ctx, measurePreview, viewport, times, plotHeight, decimals, theme);
  }

  // 6. Magnet OHLC Snap Indicator
  if (snapIndicator && Number.isFinite(snapIndicator.x) && Number.isFinite(snapIndicator.y)) {
    ctx.save();
    ctx.strokeStyle = "#a855f7";
    ctx.fillStyle = "rgba(168, 85, 247, 0.25)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(snapIndicator.x, snapIndicator.y, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 7. Ctrl+Drag Marquee Multi-Selection Box
  if (marqueeBox) {
    const minX = Math.min(marqueeBox.x1, marqueeBox.x2);
    const minY = Math.min(marqueeBox.y1, marqueeBox.y2);
    const w = Math.abs(marqueeBox.x2 - marqueeBox.x1);
    const h = Math.abs(marqueeBox.y2 - marqueeBox.y1);
    if (w >= 2 || h >= 2) {
      const marqueeAccent = isDark ? "#38bdf8" : "#0284c7";
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, plotWidth, plotHeight);
      ctx.clip();
      ctx.fillStyle = colorToRgba(marqueeAccent, isDark ? 0.11 : 0.09);
      ctx.fillRect(minX, minY, w, h);
      ctx.strokeStyle = colorToRgba(marqueeAccent, isDark ? 0.85 : 0.9);
      ctx.lineWidth = 1.25;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(snap(minX), snap(minY), Math.max(1, Math.floor(w)), Math.max(1, Math.floor(h)));
      ctx.setLineDash([]);
      const matchCount = marqueeMatchedIds?.length ?? 0;
      if (matchCount > 0) {
        drawCompactHudPill(
          ctx,
          `${matchCount} selected`,
          marqueeBox.x2,
          marqueeBox.y2,
          plotWidth,
          plotHeight,
          marqueeAccent,
          theme,
        );
      }
      ctx.restore();
    }
  }
}
