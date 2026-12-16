import {
  logicalToScreenX,
  logicalToTime,
  priceToScreenY,
  safeRoundRect,
  snap,
  timeToLogical,
} from "./spatial-math";
import type { CandleDataBuffer } from "./data-buffer";
import type {
  AuroraTheme,
  PaneLayout,
  PriceRange,
  TradingMarker,
  TradingPane,
  ViewportState,
} from "./types";
import {
  getScaledFont,
  LABEL_FONT_FAMILY,
  LABEL_PRIORITY,
  measureTextWidthCached,
  submitFlatLabel,
  submitLabel,
} from "./label-layer";
import {
  colorToRgba,
  findTimeBounds,
  shouldRenderZoomedOutLineChart,
} from "./primitives-utils";

export interface VisibleMarkerSlot {
  marker: TradingMarker;
  x: number;
  y: number;
  clusterCount: number;
}

function defaultMarkerPriority(m: TradingMarker): number {
  if (typeof m.priority === "number") return m.priority;
  if (m.kind === "position") return 90;
  if (m.kind === "sweep") return 80;
  if (m.kind === "signal") return 75;
  if (m.kind === "history") return 25;
  return m.text ? 60 : 40;
}

/**
 * Frustum-culls, applies zoom-out LOD, and spatially deduplicates candle markers
 * so dense trade histories never turn the chart into overlapping confetti.
 */
export function selectVisibleMarkers(
  markers: TradingMarker[],
  viewport: ViewportState,
  times: Float64Array,
  mainPlotHeight: number,
  buffer?: CandleDataBuffer | null,
): VisibleMarkerSlot[] {
  if (!markers || markers.length === 0) return [];
  const { plotWidth } = viewport.dimensions;
  const candleSpacing =
    plotWidth / Math.max(1, viewport.logicalRange.to - viewport.logicalRange.from);
  const isZoomedOut = shouldRenderZoomedOutLineChart(candleSpacing);

  const candidates: Array<{
    marker: TradingMarker;
    x: number;
    y: number;
    priority: number;
    order: number;
  }> = [];

  const hasTimes = times.length > 0;
  const minVisTime = hasTimes ? logicalToTime(viewport.logicalRange.from - 4, times) : -Infinity;
  const maxVisTime = hasTimes ? logicalToTime(viewport.logicalRange.to + 4, times) : Infinity;

  for (let i = 0; i < markers.length; i++) {
    const m = markers[i]!;
    if (isZoomedOut && m.kind === "history" && !m.text) continue;
    if (hasTimes && (m.time < minVisTime || m.time > maxVisTime)) continue;

    const logical = timeToLogical(m.time, times);
    const x = logicalToScreenX(logical, viewport.logicalRange, plotWidth);
    if (!Number.isFinite(x) || x < -20 || x > plotWidth + 20) continue;

    const idx = Math.round(logical);
    const candle = buffer ? buffer.getCandle(idx) : null;
    let y = mainPlotHeight / 2;
    if (candle) {
      if (m.position === "aboveBar") {
        y = Math.max(14, priceToScreenY(candle.high, viewport.priceRange, mainPlotHeight) - 8);
      } else if (m.position === "belowBar") {
        y = Math.min(mainPlotHeight - 14, priceToScreenY(candle.low, viewport.priceRange, mainPlotHeight) + 8);
      } else {
        y = priceToScreenY(candle.close, viewport.priceRange, mainPlotHeight);
      }
    } else if (m.price != null) {
      y = priceToScreenY(m.price, viewport.priceRange, mainPlotHeight);
    } else {
      if (m.position === "aboveBar") y = 20;
      else if (m.position === "belowBar") y = mainPlotHeight - 20;
    }

    if (!Number.isFinite(y)) continue;
    candidates.push({
      marker: m,
      x,
      y,
      priority: defaultMarkerPriority(m),
      order: i,
    });
  }

  candidates.sort((a, b) => b.priority - a.priority || b.marker.time - a.marker.time || b.order - a.order);

  const placed: VisibleMarkerSlot[] = [];
  for (const cand of candidates) {
    const minDx = cand.marker.kind === "history" ? 12 : 8;
    const minDy = 10;
    const collision = placed.find(
      (slot) =>
        slot.marker.position === cand.marker.position &&
        Math.abs(slot.x - cand.x) < minDx &&
        Math.abs(slot.y - cand.y) < minDy,
    );
    if (collision) {
      if (cand.marker.kind === "history") {
        collision.clusterCount += 1;
        continue;
      }
      // Always keep labeled or high-priority markers (sweep / position) even near other markers
      if (defaultMarkerPriority(collision.marker) > cand.priority && !cand.marker.text) {
        collision.clusterCount += 1;
        continue;
      }
    }
    placed.push({
      marker: cand.marker,
      x: cand.x,
      y: cand.y,
      clusterCount: 1,
    });
  }

  return placed;
}

/**
 * Renders markers (aboveBar, belowBar, inBar signals) with spatial decluttering & visual weight hierarchy.
 */
export function renderMarkers(
  ctx: CanvasRenderingContext2D,
  markers: TradingMarker[],
  viewport: ViewportState,
  times: Float64Array,
  mainPlotHeight: number,
  buffer?: CandleDataBuffer | null,
  theme?: AuroraTheme,
): void {
  const slots = selectVisibleMarkers(markers, viewport, times, mainPlotHeight, buffer);
  if (slots.length === 0) return;
  const { plotWidth } = viewport.dimensions;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, plotWidth, mainPlotHeight);
  ctx.clip();

  for (const { marker: m, x, y, clusterCount } of slots) {
    const isDark = theme ? theme.isDark : true;
    const isSolid = m.variant === "solid";
    const isSubtle = m.variant === "subtle";
    const isHistory = m.kind === "history";
    const scale = isSolid ? 1.25 : isSubtle ? 0.72 : isHistory ? 0.82 : 1;

    ctx.save();
    if (isSubtle) {
      ctx.globalAlpha = 0.75;
    } else if (isHistory) {
      ctx.globalAlpha = 0.65;
    }
    ctx.fillStyle = m.color;
    ctx.strokeStyle = isDark ? "rgba(0, 0, 0, 0.85)" : "rgba(255, 255, 255, 0.95)";
    ctx.lineWidth = isSolid ? 1.2 : 1;

    if (m.shape === "arrowUp") {
      ctx.beginPath();
      ctx.moveTo(x, y - 5 * scale);
      ctx.lineTo(x - 4 * scale, y + 3 * scale);
      ctx.lineTo(x + 4 * scale, y + 3 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (m.shape === "arrowDown") {
      ctx.beginPath();
      ctx.moveTo(x, y + 5 * scale);
      ctx.lineTo(x - 4 * scale, y - 3 * scale);
      ctx.lineTo(x + 4 * scale, y - 3 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (m.shape === "circle") {
      ctx.beginPath();
      ctx.arc(x, y, 3.2 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      const half = 3 * scale;
      ctx.fillRect(x - half, y - half, half * 2, half * 2);
      ctx.strokeRect(x - half, y - half, half * 2, half * 2);
    }

    // Subtle outer halo ring when multiple history executions collapsed onto this bar
    if (isHistory && clusterCount > 1 && typeof ctx.arc === "function") {
      ctx.strokeStyle = colorToRgba(m.color, 0.55);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, y, 5.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (m.text) {
      ctx.globalAlpha = 1;
      const baseFontPx = isSolid ? 10 : isSubtle ? 8.5 : 10;
      const baseWeight = isSolid ? 700 : 600;
      const markerFont = getScaledFont(baseFontPx, baseWeight, theme?.textScale);
      ctx.font = markerFont;
      const textWidth = Math.ceil(measureTextWidthCached(ctx, m.text, markerFont));
      const padX = isSolid ? 5 : isSubtle ? 3 : 4;
      const textHeight = Math.round(
        (isSolid ? 15 : isSubtle ? 11 : 13) *
          (theme?.textScale && theme.textScale > 1 ? theme.textScale : 1),
      );
      const ix = Math.round(x);
      const offsetY = isSolid ? 15 : isSubtle ? 11 : 13;
      const textY = Math.round(m.position === "aboveBar" ? y - offsetY : y + offsetY);
      const boxX = ix - Math.floor(textWidth / 2) - padX;
      const boxY = textY - textHeight / 2;
      const boxW = textWidth + padX * 2;
      const labelText = m.text;
      const labelColor = isSolid ? "#FFFFFF" : m.color;
      const bgFill = isSolid
        ? m.color
        : isSubtle
          ? colorToRgba(m.color, isDark ? 0.14 : 0.10)
          : isDark
            ? "rgba(8, 10, 14, 0.72)"
            : "rgba(255, 255, 255, 0.90)";
      const isLiveSweep = labelText.includes("...");
      const borderStroke = isSolid
        ? isDark
          ? "rgba(255, 255, 255, 0.22)"
          : "rgba(0, 0, 0, 0.14)"
        : isSubtle
          ? colorToRgba(m.color, isDark ? 0.30 : 0.26)
          : isLiveSweep
            ? colorToRgba(m.color, isDark ? 0.45 : 0.7)
            : null;
      const submitPriority = isSolid ? LABEL_PRIORITY.liquidity : LABEL_PRIORITY.swing;

      submitLabel(
        ctx,
        { x: boxX, y: boxY, w: boxW, h: textHeight },
        submitPriority,
        (c) => {
          c.save();
          c.font = markerFont;
          c.textAlign = "center";
          c.textBaseline = "middle";
          c.fillStyle = bgFill;
          c.beginPath();
          safeRoundRect(c, boxX, boxY, boxW, textHeight, isSolid ? 4 : 3);
          c.fill();
          if (borderStroke) {
            c.strokeStyle = borderStroke;
            c.lineWidth = 1;
            c.stroke();
          }
          c.fillStyle = labelColor;
          c.fillText(labelText, ix, textY);
          c.restore();
        },
      );
    }

    ctx.restore();
  }
  ctx.restore();
}

/**
 * Renders oscillator sub-panes (RSI, ATR, Histograms).
 */
export function renderSubPanes(
  ctx: CanvasRenderingContext2D,
  panes: TradingPane[],
  paneLayouts: PaneLayout[],
  viewport: ViewportState,
  times: Float64Array,
  theme: AuroraTheme,
): void {
  if (!panes || panes.length === 0) return;
  const { plotWidth } = viewport.dimensions;

  for (let idx = 0; idx < panes.length; idx++) {
    const pane = panes[idx]!;
    const layout = paneLayouts[idx];
    if (!layout) continue;

    const { top, height } = layout;

    ctx.save();
    // Separator line
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, snap(top));
    ctx.lineTo(plotWidth, snap(top));
    ctx.stroke();

    // Clip to pane
    ctx.beginPath();
    ctx.rect(0, top, plotWidth, height);
    ctx.clip();

    // Compute min/max for sub-pane
    let minVal = Infinity;
    let maxVal = -Infinity;

    for (const s of pane.series) {
      for (const pt of s.data) {
        if (pt.value < minVal) minVal = pt.value;
        if (pt.value > maxVal) maxVal = pt.value;
      }
    }
    if (pane.refs) {
      for (const r of pane.refs) {
        if (r.value < minVal) minVal = r.value;
        if (r.value > maxVal) maxVal = r.value;
      }
    }

    if (!Number.isFinite(minVal) || !Number.isFinite(maxVal) || minVal === maxVal) {
      minVal = 0;
      maxVal = 100;
    }
    const valDiff = maxVal - minVal;
    minVal -= valDiff * 0.05;
    maxVal += valDiff * 0.05;
    const subRange: PriceRange = { min: minVal, max: maxVal };

    // Reference lines (e.g. RSI 70/30)
    if (pane.refs) {
      ctx.save();
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      for (const r of pane.refs) {
        const y = priceToScreenY(r.value, subRange, height, top);
        ctx.strokeStyle = r.color;
        ctx.beginPath();
        ctx.moveTo(0, snap(y));
        ctx.lineTo(plotWidth, snap(y));
        ctx.stroke();

        if (r.title) {
          ctx.font = `500 11px ${LABEL_FONT_FAMILY}`;
          ctx.fillStyle = r.color;
          ctx.fillText(r.title, 4, Math.round(y - 2));
        }
      }
      ctx.restore();
    }

    // Series lines / histograms (frustum-culled to visible viewport time range)
    const fromTime = logicalToTime(viewport.logicalRange.from - 2, times);
    const toTime = logicalToTime(viewport.logicalRange.to + 2, times);
    for (const s of pane.series) {
      if (!s.data || s.data.length === 0) continue;
      const [startIdx, endIdx] = findTimeBounds(s.data, fromTime, toTime);
      if (startIdx > endIdx) continue;
      ctx.save();

      if (s.kind === "histogram") {
        const zeroY = priceToScreenY(0, subRange, height, top);
        for (let i = startIdx; i <= endIdx; i++) {
          const pt = s.data[i];
          if (!pt || !Number.isFinite(pt.value) || !Number.isFinite(pt.time)) continue;
          const logical = timeToLogical(pt.time, times);
          const x = logicalToScreenX(logical, viewport.logicalRange, plotWidth);
          const y = priceToScreenY(pt.value, subRange, height, top);
          const barH = zeroY - y;
          ctx.fillStyle = pt.color || s.color;
          ctx.fillRect(x - 2, Math.min(y, zeroY), 4, Math.abs(barH));
        }
      } else {
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.lineWidth ?? 1.5;
        ctx.beginPath();
        let started = false;

        let idxOffset = 0;
        const firstPt = s.data[startIdx];
        if (firstPt && Number.isFinite(firstPt.time)) {
          idxOffset = Math.round(timeToLogical(firstPt.time, times)) - startIdx;
        }

        const visiblePts = endIdx - startIdx + 1;
        const maxVertices = Math.max(200, Math.ceil(plotWidth * 2));

        if (visiblePts <= maxVertices) {
          for (let i = startIdx; i <= endIdx; i++) {
            const pt = s.data[i];
            if (!pt || !Number.isFinite(pt.value) || !Number.isFinite(pt.time)) {
              started = false;
              continue;
            }
            const hintIdx = i + idxOffset;
            const logical =
              hintIdx >= 0 && hintIdx < times.length && times[hintIdx] === pt.time
                ? hintIdx
                : timeToLogical(pt.time, times);
            const x = logicalToScreenX(logical, viewport.logicalRange, plotWidth);
            const y = priceToScreenY(pt.value, subRange, height, top);

            if (!started) {
              ctx.moveTo(x, y);
              started = true;
            } else {
              ctx.lineTo(x, y);
            }
          }
        } else {
          const bucketPx = 0.5;
          let curBucket = -Infinity;
          let minX = 0;
          let minY = 0;
          let minI = -1;
          let maxX = 0;
          let maxY = 0;
          let maxI = -1;

          const emit = (x: number, y: number) => {
            if (!started) {
              ctx.moveTo(x, y);
              started = true;
            } else {
              ctx.lineTo(x, y);
            }
          };

          const flushBucket = () => {
            if (minI === -1) return;
            if (minI === maxI) {
              emit(minX, minY);
            } else if (minI < maxI) {
              emit(minX, minY);
              emit(maxX, maxY);
            } else {
              emit(maxX, maxY);
              emit(minX, minY);
            }
            minI = -1;
            maxI = -1;
          };

          for (let i = startIdx; i <= endIdx; i++) {
            const pt = s.data[i];
            if (!pt || !Number.isFinite(pt.value) || !Number.isFinite(pt.time)) {
              flushBucket();
              curBucket = -Infinity;
              started = false;
              continue;
            }
            const hintIdx = i + idxOffset;
            const logical =
              hintIdx >= 0 && hintIdx < times.length && times[hintIdx] === pt.time
                ? hintIdx
                : timeToLogical(pt.time, times);
            const x = logicalToScreenX(logical, viewport.logicalRange, plotWidth);
            const y = priceToScreenY(pt.value, subRange, height, top);
            const bucket = Math.floor(x / bucketPx);
            if (bucket !== curBucket) {
              flushBucket();
              curBucket = bucket;
            }
            if (minI === -1 || y < minY) {
              minX = x;
              minY = y;
              minI = i;
            }
            if (maxI === -1 || y > maxY) {
              maxX = x;
              maxY = y;
              maxI = i;
            }
          }
          flushBucket();
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // Pane label tag
    if (pane.label) {
      ctx.font = `700 11px ${LABEL_FONT_FAMILY}`;
      ctx.fillStyle = theme.textMuted;
      ctx.fillText(pane.label, 6, Math.round(top + 14));
    }

    ctx.restore();
  }
}
