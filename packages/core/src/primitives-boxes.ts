import {
  logicalToScreenX,
  logicalToTime,
  priceToScreenY,
  safeRoundRect,
  snap,
  timeToLogical,
} from "./spatial-math";
import type { BoxOverlay, ViewportState } from "./types";
import {
  DASH_DASHED,
  DASH_DOTTED,
  getScaledFont,
  LABEL_HEIGHT,
  LABEL_PRIORITY,
  measureFlatLabel,
  submitFlatLabel,
  submitLabel,
} from "./label-layer";
import {
  colorToRgba,
  computeRightMarginBounds,
  POS_LANE_RESERVE_PX,
  RIGHT_RAIL_MIN_PX,
  shouldRenderZoomedOutLineChart,
} from "./primitives-utils";
import { resolveChannelScreenGeometry } from "./drawings";

export type SessionBoxRenderer = (
  ctx: CanvasRenderingContext2D,
  b: BoxOverlay,
  viewport: ViewportState,
  times: Float64Array,
  mainPlotHeight: number,
  plotWidth: number,
  pass: "all" | "fill" | "overlay",
  isDark: boolean,
  isZoomedOut: boolean,
  fastPass: boolean,
) => void;

function renderChannelBox(
  ctx: CanvasRenderingContext2D,
  b: BoxOverlay,
  viewport: ViewportState,
  times: Float64Array,
  mainPlotHeight: number,
  plotWidth: number,
  pass: "all" | "fill" | "overlay",
  isDark: boolean,
  textScale?: number,
): boolean {
  const ch = b.channel;
  if (!ch) return false;
  const x1 = logicalToScreenX(timeToLogical(ch.t1, times), viewport.logicalRange, plotWidth);
  const y1 = priceToScreenY(ch.p1, viewport.priceRange, mainPlotHeight);
  const x2 = logicalToScreenX(timeToLogical(ch.t2, times), viewport.logicalRange, plotWidth);
  const y2 = priceToScreenY(ch.p2, viewport.priceRange, mainPlotHeight);
  const y3AtT1 = priceToScreenY(ch.p3, viewport.priceRange, mainPlotHeight);
  if (![x1, y1, x2, y2, y3AtT1].every(Number.isFinite)) return true;

  const geom = resolveChannelScreenGeometry(
    x1,
    y1,
    x2,
    y2,
    y3AtT1,
    plotWidth,
    mainPlotHeight,
    Boolean(b.extendLeft),
    Boolean(b.extendRight),
  );
  const minX = Math.min(geom.sx1, geom.sx2);
  const maxX = Math.max(geom.sx1, geom.sx2);
  if (maxX < -10 || minX > plotWidth + 10) return true;

  ctx.save();
  if (pass !== "overlay") {
    ctx.fillStyle = ch.fillColor || b.color;
    ctx.beginPath();
    ctx.moveTo(geom.sx1, geom.sy1);
    ctx.lineTo(geom.sx2, geom.sy2);
    ctx.lineTo(geom.sx2, geom.sy2 + geom.dy);
    ctx.lineTo(geom.sx1, geom.sy1 + geom.dy);
    ctx.closePath();
    ctx.fill();
  }

  if (pass !== "fill") {
    const strokeColor = b.borderColor || b.color;
    const dash =
      b.borderStyle === "dotted"
        ? DASH_DOTTED
        : b.borderStyle === "dashed"
          ? DASH_DASHED
          : [];
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = b.borderWidth ?? 1.5;
    ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(geom.sx1, geom.sy1);
    ctx.lineTo(geom.sx2, geom.sy2);
    ctx.moveTo(geom.sx1, geom.sy1 + geom.dy);
    ctx.lineTo(geom.sx2, geom.sy2 + geom.dy);
    ctx.stroke();

    if (ch.showMidline !== false && Math.abs(geom.dy) >= 8) {
      ctx.setLineDash(DASH_DASHED);
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.moveTo(geom.sx1, geom.sy1 + geom.dy / 2);
      ctx.lineTo(geom.sx2, geom.sy2 + geom.dy / 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.setLineDash([]);

    if (b.label) {
      const chFont = textScale && textScale !== 1 ? getScaledFont(11, 500, textScale) : undefined;
      const anchorX = Math.max(6, Math.min(plotWidth - 40, (x1 + x2) / 2));
      const anchorY = Math.max(4, Math.min(mainPlotHeight - LABEL_HEIGHT - 4, Math.min(y1, y1 + geom.dy) - LABEL_HEIGHT - 2));
      submitFlatLabel(
        ctx,
        b.label,
        anchorX,
        anchorY,
        LABEL_PRIORITY.ote,
        {
          ...(chFont ? { font: chFont } : {}),
          color: isDark ? "#f8fafc" : "#0f172a",
          dot: strokeColor,
          background: isDark ? "rgba(10, 12, 16, 0.78)" : "rgba(255, 255, 255, 0.92)",
          border: isDark ? "rgba(148, 163, 184, 0.25)" : "rgba(148, 163, 184, 0.42)",
        },
        { nudge: true, maxNudgePx: 24 },
      );
    }
  }
  ctx.restore();
  return true;
}

function renderRiskRewardBox(
  ctx: CanvasRenderingContext2D,
  b: BoxOverlay,
  viewport: ViewportState,
  times: Float64Array,
  mainPlotHeight: number,
  plotWidth: number,
  pass: "all" | "fill" | "overlay",
  isDark: boolean,
  rightMarginPx: number,
  reservePositionLane?: boolean,
): boolean {
  if (!b.riskReward) return false;
  const options = { reservePositionLane };
  const rr = b.riskReward;
  const yEntry = priceToScreenY(rr.entry, viewport.priceRange, mainPlotHeight);
  const yTarget = priceToScreenY(rr.target, viewport.priceRange, mainPlotHeight);
  const yStop = priceToScreenY(rr.stop, viewport.priceRange, mainPlotHeight);

  if (Number.isFinite(yEntry) && Number.isFinite(yTarget) && Number.isFinite(yStop)) {
    let startLogical: number | null = null;
    if (typeof b.startBarIndex === "number") startLogical = b.startBarIndex;
    else if (b.startTime != null) startLogical = timeToLogical(b.startTime, times);
    const xLeft = startLogical != null ? logicalToScreenX(startLogical, viewport.logicalRange, plotWidth) : 0;

    let endLogical: number | null = null;
    if (typeof b.endBarIndex === "number") endLogical = b.endBarIndex;
    else if (b.endTime != null) endLogical = timeToLogical(b.endTime, times);
    const xRight = b.extendRight
      ? plotWidth
      : endLogical != null
        ? logicalToScreenX(endLogical, viewport.logicalRange, plotWidth)
        : plotWidth;

    const boxLeft = Math.max(-2, xLeft);
    const boxRight = Math.max(boxLeft + 20, xRight);
    const boxWidth = boxRight - boxLeft;

    ctx.save();
    // Target & stop vertical metrics
    const targetMinY = Math.min(yEntry, yTarget);
    const targetH = Math.abs(yTarget - yEntry);
    const stopMinY = Math.min(yEntry, yStop);
    const stopH = Math.abs(yStop - yEntry);

    if (pass !== "overlay") {
      // Target box fill (Green)
      ctx.fillStyle = isDark ? "rgba(16, 185, 129, 0.08)" : "rgba(5, 150, 105, 0.11)";
      ctx.fillRect(boxLeft, targetMinY, boxWidth, targetH);

      // Stop box fill (Red)
      ctx.fillStyle = isDark ? "rgba(239, 68, 68, 0.08)" : "rgba(220, 38, 38, 0.10)";
      ctx.fillRect(boxLeft, stopMinY, boxWidth, stopH);
    }

    if (pass !== "fill") {
      // Target / stop outlines
      ctx.lineWidth = 1;
      ctx.strokeStyle = isDark ? "rgba(16, 185, 129, 0.35)" : "rgba(5, 150, 105, 0.50)";
      ctx.strokeRect(snap(boxLeft), snap(targetMinY), Math.floor(boxWidth), Math.floor(targetH));
      ctx.strokeStyle = isDark ? "rgba(239, 68, 68, 0.35)" : "rgba(220, 38, 38, 0.48)";
      ctx.strokeRect(snap(boxLeft), snap(stopMinY), Math.floor(boxWidth), Math.floor(stopH));

      // Entry line
      ctx.strokeStyle = isDark ? "rgba(248, 250, 252, 0.85)" : "rgba(15, 23, 42, 0.72)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(boxLeft, snap(yEntry));
      ctx.lineTo(boxLeft + boxWidth, snap(yEntry));
      ctx.stroke();

      // R:R label (keep clear of far-right position rail when active)
      const rrText = `R:R 1:${rr.ratio.toFixed(2)}${rr.pipsGain != null ? ` (+${rr.pipsGain.toFixed(0)}p)` : ""}`;
      const rrDot = isDark ? "#10b981" : "#059669";
      const { w: rrW } = measureFlatLabel(ctx, rrText, { dot: rrDot });
      const rightEdgeLimit =
        options?.reservePositionLane && rightMarginPx >= RIGHT_RAIL_MIN_PX
          ? plotWidth - POS_LANE_RESERVE_PX - 6
          : plotWidth - 6;
      const badgeX = Math.max(6, Math.min(rightEdgeLimit - rrW, boxLeft + boxWidth - rrW - 6));
      const badgeY = Math.round(
        Math.max(4, Math.min(mainPlotHeight - LABEL_HEIGHT - 4, yEntry - LABEL_HEIGHT / 2)),
      );
      submitFlatLabel(
        ctx,
        rrText,
        badgeX,
        badgeY,
        LABEL_PRIORITY.riskReward,
        {
          color: isDark ? "#f8fafc" : "#0f172a",
          dot: rrDot,
          background: isDark ? "rgba(10, 12, 16, 0.82)" : "rgba(255, 255, 255, 0.94)",
          border: isDark ? "rgba(148, 163, 184, 0.30)" : "rgba(148, 163, 184, 0.48)",
        },
        { nudge: true, maxNudgePx: 32 },
      );
    }
    ctx.restore();
    return true;
  }

  return false;
}

/**
 * Renders SMC Primitives (FVG, Order Blocks, Dealing Ranges, Midline CE 50%, Glass).
 */
export function renderBoxes(
  ctx: CanvasRenderingContext2D,
  boxes: BoxOverlay[],
  viewport: ViewportState,
  times: Float64Array,
  mainPlotHeight: number,
  pass: "all" | "fill" | "overlay" = "all",
  options?: {
    reservePositionLane?: boolean;
    fastPass?: boolean;
    isDark?: boolean;
    textScale?: number;
    leftInset?: number;
    skipSessionBoxes?: boolean;
    sessionRenderer?: SessionBoxRenderer;
  },
): void {
  if (!boxes || boxes.length === 0) return;
  const { plotWidth } = viewport.dimensions;
  const fastPass = Boolean(options?.fastPass);
  const isDark = options?.isDark !== false;
  const textScale = options?.textScale;
  const minLeftX = 4 + Math.max(0, Math.round(options?.leftInset ?? 0));
  const barSpacing =
    plotWidth / Math.max(1, viewport.logicalRange.to - viewport.logicalRange.from);
  const isZoomedOut = shouldRenderZoomedOutLineChart(barSpacing);
  const { lastCandleX, marginLeftX, rightMarginPx } = computeRightMarginBounds(times, viewport);

  const hasTimes = times.length > 0;
  const minVisTime = hasTimes ? logicalToTime(viewport.logicalRange.from - 4, times) : -Infinity;
  const maxVisTime = hasTimes ? logicalToTime(viewport.logicalRange.to + 4, times) : Infinity;

  ctx.save();
  // Clip strictly to main plot area
  ctx.beginPath();
  ctx.rect(0, 0, plotWidth, mainPlotHeight);
  ctx.clip();

  for (const b of boxes) {
    if (
      hasTimes &&
      !b.channel &&
      !b.isLiveHalt &&
      b.startBarIndex == null &&
      b.endBarIndex == null &&
      b.startTime != null &&
      b.endTime != null
    ) {
      const tMin = Math.min(b.startTime, b.endTime);
      const tMax = Math.max(b.startTime, b.endTime);
      if (!b.extendLeft && !b.extendRight && (tMax < minVisTime || tMin > maxVisTime)) continue;
      if (!b.extendLeft && b.extendRight && tMin > maxVisTime) continue;
      if (b.extendLeft && !b.extendRight && tMax < minVisTime) continue;
    }

    if (b.kind === "session") {
      if (!options?.skipSessionBoxes && options?.sessionRenderer) {
        options.sessionRenderer(
          ctx,
          b,
          viewport,
          times,
          mainPlotHeight,
          plotWidth,
          pass,
          isDark,
          isZoomedOut,
          fastPass,
        );
      }
      continue;
    }

    if (b.channel) {
      if (renderChannelBox(ctx, b, viewport, times, mainPlotHeight, plotWidth, pass, isDark, textScale)) {
        continue;
      }
    }

    if (b.riskReward) {
      if (renderRiskRewardBox(ctx, b, viewport, times, mainPlotHeight, plotWidth, pass, isDark, rightMarginPx, options?.reservePositionLane)) {
        continue;
      }
    }

    const yTop = priceToScreenY(b.top, viewport.priceRange, mainPlotHeight);
    const yBottom = priceToScreenY(b.bottom, viewport.priceRange, mainPlotHeight);
    if (!Number.isFinite(yTop) || !Number.isFinite(yBottom)) continue;

    let minY = Math.min(yTop, yBottom);
    let maxY = Math.max(yTop, yBottom);

    // Minimum visible height enforcement (3px)
    if (maxY - minY < 3) {
      const mid = (minY + maxY) / 2;
      minY = mid - 1.5;
      maxY = mid + 1.5;
    }
    const boxHeight = maxY - minY;

    // Vertical culling
    if (maxY < 0 || minY > mainPlotHeight) continue;

    // Horizontal coordinates
    let startLogical: number | null = null;
    if (typeof b.startBarIndex === "number") {
      startLogical = b.startBarIndex;
    } else if (b.startTime != null) {
      startLogical = timeToLogical(b.startTime, times);
    }

    let endLogical: number | null = null;
    if (typeof b.endBarIndex === "number") {
      endLogical = b.endBarIndex;
    } else if (b.endTime != null) {
      endLogical = timeToLogical(b.endTime, times);
    }

    let xLeft = 0;
    if (!b.extendLeft && startLogical != null) {
      xLeft = logicalToScreenX(startLogical, viewport.logicalRange, plotWidth);
    }

    let xRight = plotWidth;
    if (!b.extendRight && endLogical != null) {
      xRight = logicalToScreenX(endLogical, viewport.logicalRange, plotWidth);
    }

    const boxWidth = Math.max(2, xRight - xLeft);

    // Horizontal culling
    if (xRight < 0 || xLeft > plotWidth) continue;

    const isMitigated =
      (Boolean(b.dashed) && b.kind !== "breaker") ||
      Boolean(b.label?.includes("Mitigated")) ||
      Boolean(b.label?.includes("FILL"));
    const isZoneBox = b.kind === "ob" || b.kind === "breaker" || b.kind === "fvg";
    const isObOrBb = b.kind === "ob" || b.kind === "breaker";

    if (isObOrBb) {
      const borderColor = b.borderColor || b.color;
      const prox = b.proximity ?? 1;
      const isHotZone = !isMitigated && prox >= 0.85;
      const isDimZone = !isMitigated && prox < 0.35;
      const fillAlphaScale = isMitigated ? 0.45 : 0.2 + 0.8 * prox;
      const isBullishZone =
        b.direction === "bull" ||
        (!b.direction &&
          (Boolean(b.id?.includes("bull")) ||
            Boolean(b.label?.startsWith("+")) ||
            Boolean(b.label?.toLowerCase().includes("bull"))));
      const isBreaker = b.kind === "breaker";
      const proximalY = isBullishZone ? minY : maxY;
      const distalY = isBullishZone ? maxY : minY;
      const zoneDash =
        b.borderStyle === "dotted"
          ? DASH_DOTTED
          : b.borderStyle === "dashed" || isBreaker
            ? DASH_DASHED
            : [];

      ctx.save();

      if (pass !== "overlay") {
        if (isBreaker) {
          // Breaker Block: airy translucent flip channel on both light & dark
          ctx.globalAlpha = isMitigated ? 0.35 : 0.25 + 0.75 * prox;
          if (
            !fastPass &&
            b.glassStyle &&
            typeof ctx.createLinearGradient === "function"
          ) {
            const grad = ctx.createLinearGradient(xLeft, minY, xLeft, maxY);
            if (grad && typeof grad.addColorStop === "function") {
              const outerA = isMitigated ? 0.025 : isDark ? 0.065 : 0.11;
              const innerA = isMitigated ? 0.01 : isDark ? 0.02 : 0.025;
              grad.addColorStop(0, colorToRgba(b.color, outerA));
              grad.addColorStop(0.5, colorToRgba(b.color, innerA));
              grad.addColorStop(1, colorToRgba(b.color, outerA));
              ctx.fillStyle = grad;
            } else {
              ctx.fillStyle = colorToRgba(b.color, isMitigated ? 0.025 : isDark ? 0.055 : 0.09);
            }
          } else {
            ctx.fillStyle = b.glassStyle
              ? colorToRgba(b.color, isMitigated ? 0.025 : isDark ? 0.055 : 0.09)
              : b.color;
          }
          ctx.fillRect(xLeft, minY, boxWidth, boxHeight);
        } else if (b.glassStyle) {
          ctx.globalAlpha = isDark ? fillAlphaScale : isMitigated ? 0.55 : 0.72 + 0.28 * prox;
          if (!fastPass && typeof ctx.createLinearGradient === "function") {
            const grad = ctx.createLinearGradient(xLeft, minY, xLeft, maxY);
            if (grad && typeof grad.addColorStop === "function") {
              const nearColor = isDark ? b.color : colorToRgba(b.color, 0.17);
              const fadeColor = colorToRgba(b.color, isDark ? 0.035 : 0.04);
              grad.addColorStop(0, isBullishZone ? fadeColor : nearColor);
              grad.addColorStop(1, isBullishZone ? nearColor : fadeColor);
              ctx.fillStyle = grad;
            } else {
              ctx.fillStyle = colorToRgba(b.color, isDark ? 0.12 : 0.14);
            }
          } else {
            ctx.fillStyle = colorToRgba(b.color, isDark ? 0.12 : 0.14);
          }
          ctx.fillRect(xLeft, minY, boxWidth, boxHeight);

          // Micro diagonal hatch texture inside unmitigated glass OB zones near price (skipped during fast drag/fling pass)
          if (
            !isMitigated &&
            !options?.fastPass &&
            prox >= 0.65 &&
            boxWidth >= 14 &&
            boxHeight >= 10
          ) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(xLeft, minY, boxWidth, boxHeight);
            ctx.clip();
            ctx.strokeStyle = borderColor;
            ctx.lineWidth = 1;
            ctx.globalAlpha = (isDark ? 0.028 : 0.04) * (0.4 + 0.6 * prox);
            ctx.setLineDash([]);
            const step = 9;
            const totalDiag = boxWidth + boxHeight;
            ctx.beginPath();
            for (let d = 0; d < totalDiag; d += step) {
              ctx.moveTo(xLeft + d, minY);
              ctx.lineTo(xLeft + d - boxHeight, maxY);
            }
            ctx.stroke();
            ctx.restore();
          }
        } else {
          // Non-glass OB: preserve flat fill
          ctx.globalAlpha = !isDark
            ? (isMitigated ? 0.55 : 0.72 + 0.28 * prox)
            : fillAlphaScale;
          ctx.fillStyle = b.color;
          ctx.fillRect(xLeft, minY, boxWidth, boxHeight);
        }
        ctx.globalAlpha = 1;
      }

      if (pass !== "fill") {
        if (!isDark && !b.glassStyle) {
          // Non-glass light canvas: preserve crisp 4-sided frame
          ctx.strokeStyle = borderColor;
          ctx.lineWidth = isHotZone ? 1.25 : 1;
          ctx.globalAlpha = isMitigated ? 0.45 : 0.75 + 0.25 * prox;
          ctx.setLineDash(zoneDash);
          ctx.strokeRect(snap(xLeft), snap(minY), Math.floor(boxWidth), Math.floor(boxHeight));
          ctx.setLineDash([]);
        } else if (isBreaker) {
          // Breaker Block: open-ended dashed top & bottom flip rails + split corner brackets (no OB wall bar)
          const bracketLen = Math.min(7, Math.max(3, boxWidth * 0.25));
          const bracketTick = Math.min(5, Math.max(2, boxHeight * 0.3));

          // Distal dashed rail
          ctx.strokeStyle = borderColor;
          ctx.lineWidth = 1;
          ctx.globalAlpha = isMitigated ? 0.28 : 0.22 + 0.38 * prox;
          ctx.setLineDash(DASH_DASHED);
          ctx.beginPath();
          ctx.moveTo(xLeft, snap(distalY));
          ctx.lineTo(xRight, snap(distalY));
          ctx.stroke();

          // Proximal active flip rail
          ctx.lineWidth = isHotZone ? (b.borderWidth ?? 1.4) + 0.35 : (b.borderWidth ?? 1.4);
          ctx.globalAlpha = isMitigated ? 0.42 : 0.35 + 0.62 * prox;
          ctx.beginPath();
          ctx.moveTo(xLeft, snap(proximalY));
          ctx.lineTo(xRight, snap(proximalY));
          ctx.stroke();
          ctx.setLineDash([]);

          // Left split corner flip brackets (⌜ top-left, ⌞ bottom-left)
          if (!isMitigated && boxWidth >= 6 && boxHeight >= 6) {
            ctx.strokeStyle = b.labelColor || borderColor;
            ctx.lineWidth = 1.5;
            ctx.globalAlpha = 0.35 + 0.6 * prox;
            ctx.beginPath();
            ctx.moveTo(snap(xLeft), snap(minY + bracketTick));
            ctx.lineTo(snap(xLeft), snap(minY));
            ctx.lineTo(snap(xLeft + bracketLen), snap(minY));
            ctx.moveTo(snap(xLeft), snap(maxY - bracketTick));
            ctx.lineTo(snap(xLeft), snap(maxY));
            ctx.lineTo(snap(xLeft + bracketLen), snap(maxY));
            ctx.stroke();
          }
        } else if (b.glassStyle) {
          // Glass Order Block: open-right framing on both light & dark (3px left anchor + crisp proximal edge + 1px specular sheen + quiet distal hairline)
          if (!isMitigated && boxWidth >= 4) {
            ctx.fillStyle = b.labelColor || borderColor;
            ctx.globalAlpha = 0.22 + 0.7 * prox;
            ctx.fillRect(xLeft, minY, Math.min(3, boxWidth), boxHeight);
          }

          ctx.strokeStyle = borderColor;
          ctx.lineWidth = 1;
          ctx.globalAlpha = isMitigated ? 0.16 : 0.10 + 0.18 * prox;
          ctx.setLineDash(zoneDash);
          ctx.beginPath();
          ctx.moveTo(xLeft, snap(distalY));
          ctx.lineTo(xRight, snap(distalY));
          ctx.stroke();

          const baseLineW = isHotZone ? (b.borderWidth ?? 1.5) + 0.4 : (b.borderWidth ?? 1.5);
          const primaryAlpha = isMitigated ? 0.45 : 0.22 + 0.75 * prox;
          ctx.strokeStyle = borderColor;
          ctx.setLineDash(zoneDash);
          if (isHotZone) {
            // Layered translucent underlay avoids CPU Canvas2D shadowBlur during pan/fling
            ctx.lineWidth = baseLineW + 3;
            ctx.globalAlpha = primaryAlpha * 0.22;
            ctx.beginPath();
            ctx.moveTo(xLeft, snap(proximalY));
            ctx.lineTo(xRight, snap(proximalY));
            ctx.stroke();
          }
          ctx.lineWidth = baseLineW;
          ctx.globalAlpha = primaryAlpha;
          ctx.beginPath();
          ctx.moveTo(xLeft, snap(proximalY));
          ctx.lineTo(xRight, snap(proximalY));
          ctx.stroke();

          // 1px specular satin highlight tucked inside the active proximal edge
          if (!fastPass && !isMitigated && boxHeight >= 8 && boxWidth >= 8) {
            const specY = isBullishZone ? snap(proximalY + 1) : snap(proximalY - 1);
            ctx.strokeStyle = isDark ? "rgba(255, 255, 255, 0.16)" : "rgba(255, 255, 255, 0.72)";
            ctx.lineWidth = 1;
            ctx.setLineDash([]);
            ctx.globalAlpha = 0.4 + 0.6 * prox;
            ctx.beginPath();
            ctx.moveTo(xLeft + 3, specY);
            ctx.lineTo(xRight, specY);
            ctx.stroke();
          }
          ctx.setLineDash([]);
        } else {
          // Order Block: closed 4-sided frame + solid 3px left origin anchor bar + solid proximal edge
          ctx.strokeStyle = borderColor;
          ctx.lineWidth = 1;
          ctx.globalAlpha = isMitigated ? 0.25 : 0.12 + 0.28 * prox;
          ctx.setLineDash(zoneDash);
          ctx.strokeRect(snap(xLeft), snap(minY), Math.floor(boxWidth), Math.floor(boxHeight));
          ctx.setLineDash([]);

          if (!isMitigated && boxWidth >= 4) {
            ctx.fillStyle = b.labelColor || borderColor;
            ctx.globalAlpha = 0.22 + 0.7 * prox;
            ctx.fillRect(xLeft, minY, Math.min(3, boxWidth), boxHeight);
          }

          const baseLineW = isHotZone ? (b.borderWidth ?? 1.5) + 0.4 : (b.borderWidth ?? 1.5);
          const primaryAlpha = isMitigated ? 0.45 : 0.22 + 0.75 * prox;
          ctx.strokeStyle = borderColor;
          ctx.setLineDash(zoneDash);
          if (isHotZone) {
            // Layered translucent underlay avoids CPU Canvas2D shadowBlur during pan/fling
            ctx.lineWidth = baseLineW + 3;
            ctx.globalAlpha = primaryAlpha * 0.22;
            ctx.beginPath();
            ctx.moveTo(xLeft, snap(proximalY));
            ctx.lineTo(xRight, snap(proximalY));
            ctx.stroke();
          }
          ctx.lineWidth = baseLineW;
          ctx.globalAlpha = primaryAlpha;
          ctx.beginPath();
          ctx.moveTo(xLeft, snap(proximalY));
          ctx.lineTo(xRight, snap(proximalY));
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Faint 50% MT hairline inside the box (gated by midlineVisibility)
        if (b.midline && b.midlineVisibility !== "hover" && boxHeight >= (isBreaker ? 10 : 14)) {
          const midY = snap((minY + maxY) / 2);
          ctx.strokeStyle = b.midlineColor || borderColor;
          ctx.lineWidth = 1;
          ctx.globalAlpha = isMitigated ? 0.2 : isBreaker ? 0.22 + 0.28 * prox : 0.12 + 0.24 * prox;
          ctx.setLineDash(isBreaker ? DASH_DASHED : DASH_DOTTED);
          ctx.beginPath();
          ctx.moveTo(xLeft, midY);
          ctx.lineTo(xRight, midY);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.globalAlpha = 1;

        // Right-aligned label: push live OB/BB tags into the right-margin analysis rail when space permits
        if (
          b.label &&
          boxHeight >= 14 &&
          boxWidth >= 40 &&
          xRight >= 35 &&
          !(fastPass && (isDimZone || isMitigated))
        ) {
          const useRailPlacement = xRight >= lastCandleX - 2 && rightMarginPx >= RIGHT_RAIL_MIN_PX;
          const displayLabel = useRailPlacement ? (b.compactLabel ?? b.label) : b.label;
          const labelDot = isBreaker || isMitigated || isDimZone ? undefined : borderColor;
          const { w: labelW } = measureFlatLabel(ctx, displayLabel, {
            dot: labelDot,
          });
          const labelStyle = {
            color: isMitigated
              ? isDark
                ? "rgba(248, 250, 252, 0.4)"
                : "rgba(15, 23, 42, 0.42)"
              : isDimZone
                ? colorToRgba(b.labelColor || borderColor, isDark ? 0.48 : 0.84)
                : b.labelColor || (isDark ? "rgba(248, 250, 252, 0.94)" : "#0f172a"),
            dot: labelDot,
            background:
              isMitigated || isDimZone
                ? null
                : (b.labelBgColor ??
                  (b.glassStyle
                    ? isDark
                      ? "rgba(10, 12, 16, 0.72)"
                      : "rgba(255, 255, 255, 0.76)"
                    : undefined)),
            border:
              !isMitigated && !isDimZone && b.glassStyle
                ? colorToRgba(borderColor, isBreaker ? 0.52 : 0.35)
                : undefined,
          };

          if (useRailPlacement) {
            const laneRightX =
              options?.reservePositionLane && rightMarginPx >= 215
                ? plotWidth - POS_LANE_RESERVE_PX
                : plotWidth - 6;
            const badgeX = Math.max(
              marginLeftX,
              Math.min(laneRightX - labelW, Math.max(marginLeftX, xRight - labelW - 4)),
            );
            const rawBadgeY = (minY + maxY) / 2 - LABEL_HEIGHT / 2;
            const badgeY = Math.max(4, Math.min(mainPlotHeight - LABEL_HEIGHT - 4, rawBadgeY));
            if (badgeX + labelW <= laneRightX + 2) {
              submitFlatLabel(ctx, displayLabel, badgeX, badgeY, LABEL_PRIORITY.box, labelStyle, {
                nudge: true,
                maxNudgePx: 44,
              });
            }
          } else {
            const visibleRight = Math.min(xRight, plotWidth);
            const badgeX =
              boxWidth >= labelW + 16
                ? Math.max(xLeft + 7, visibleRight - labelW - 6)
                : Math.max(xLeft + (isMitigated ? 4 : 7), 4);
            const useBottom = b.labelAlign === "bottom-left" && boxHeight >= LABEL_HEIGHT * 2 + 4;
            const badgeY = useBottom ? maxY - LABEL_HEIGHT - 2 : minY + 2;
            if (badgeX + labelW <= visibleRight) {
              submitFlatLabel(ctx, displayLabel, badgeX, badgeY, LABEL_PRIORITY.box, labelStyle, {
                nudge: true,
                maxNudgePx: 36,
              });
            }
          }
        }
      }

      ctx.restore();
      continue;
    }

    if (b.kind === "pivot_zone") {
      const strength = Math.max(0.35, Math.min(1, b.glowIntensity ?? 0.6));
      const prox = b.proximity ?? 1;
      const proxScale = 0.25 + 0.75 * prox;
      const borderColor = b.borderColor || "#FBBF24";
      const midY = snap((minY + maxY) / 2);

      ctx.save();

      if (pass !== "overlay") {
        // Feather-soft ambient glow behind candles (highlighted near current price, subtle when distant)
        if (!fastPass && !isZoomedOut && typeof ctx.createLinearGradient === "function" && boxHeight >= 3) {
          const grad = ctx.createLinearGradient(xLeft, minY, xLeft, maxY);
          grad.addColorStop(0, colorToRgba(borderColor, 0));
          grad.addColorStop(0.5, colorToRgba(borderColor, (0.045 + 0.045 * strength) * proxScale));
          grad.addColorStop(1, colorToRgba(borderColor, 0));
          ctx.fillStyle = grad;
        } else {
          ctx.fillStyle = colorToRgba(borderColor, (0.04 + 0.03 * strength) * proxScale);
        }
        ctx.fillRect(xLeft, minY, boxWidth, boxHeight);
      }

      if (pass !== "fill" && b.midline) {
        // Single delicate luminous centerline (avoids CPU shadowBlur and keeps single clean stroke)
        ctx.setLineDash(DASH_DOTTED);
        ctx.strokeStyle = colorToRgba(borderColor, (0.22 + 0.18 * strength) * proxScale);
        ctx.lineWidth = prox >= 0.6 ? 1.25 : 1;
        ctx.beginPath();
        ctx.moveTo(xLeft, midY);
        ctx.lineTo(xRight, midY);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.restore();
      continue;
    }

    ctx.save();

    if (pass !== "overlay") {
      // 1. Fill box: preserve full vibrancy for active OB/BB/FVG zones, dim mitigated zones
      ctx.globalAlpha = isMitigated ? 0.45 : isZoneBox ? 1 : 0.75;
      if (!fastPass && b.glassStyle && typeof ctx.createLinearGradient === "function") {
        const grad = ctx.createLinearGradient(xLeft, minY, xLeft, maxY);
        grad.addColorStop(0, b.color);
        grad.addColorStop(1, colorToRgba(b.color, 0.04));
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = b.color;
      }
      ctx.fillRect(xLeft, minY, boxWidth, boxHeight);
      ctx.globalAlpha = 1;
    }

    if (pass !== "fill") {
      // 2. Border: crisp for active OB/BB/FVG zones, softened for generic/mitigated boxes
      const borderColor = b.borderColor || b.color;
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = b.borderWidth ?? (isZoneBox && !isMitigated ? 1.25 : 1);
      ctx.globalAlpha = isMitigated ? 0.45 : isZoneBox ? 0.92 : 0.65;
      const dash =
        b.borderStyle === "dotted"
          ? DASH_DOTTED
          : b.borderStyle === "dashed" || (b.dashed && b.kind === "breaker")
            ? DASH_DASHED
            : b.dashed
              ? DASH_DOTTED
              : [];
      ctx.setLineDash(dash);
      ctx.strokeRect(snap(xLeft), snap(minY), Math.floor(boxWidth), Math.floor(boxHeight));
      ctx.setLineDash([]);

      // Left-edge luminous anchor bar so active OB & BB zones stand out cleanly on dark backgrounds
      if (isObOrBb && !isMitigated && boxWidth >= 4) {
        const accentW = Math.min(3, boxWidth);
        ctx.fillStyle = b.labelColor || borderColor;
        ctx.globalAlpha = 0.95;
        ctx.fillRect(xLeft, minY, accentW, boxHeight);
      }
      ctx.globalAlpha = 1;

      // Internal Fibonacci / OTE levels
      if (b.internalLevels && b.internalLevels.length > 0 && boxHeight >= 8) {
        ctx.save();
        for (const lvl of b.internalLevels) {
          const lvlY = snap(maxY - boxHeight * lvl.ratio);
          if (lvlY < minY || lvlY > maxY) continue;

          ctx.strokeStyle = lvl.color || borderColor;
          ctx.lineWidth = 1;
          ctx.globalAlpha = isDark ? 0.4 : 0.68;
          ctx.setLineDash(lvl.dashed !== false ? DASH_DOTTED : []);
          ctx.beginPath();
          ctx.moveTo(xLeft + 1, lvlY);
          ctx.lineTo(xRight - 1, lvlY);
          ctx.stroke();
          ctx.globalAlpha = 1;

          if (lvl.label && boxWidth >= 50) {
            const lvlFont = getScaledFont(10.5, 400, textScale);
            const lvlStyle = {
              color: lvl.color || borderColor,
              background: isDark ? null : "rgba(255, 255, 255, 0.88)",
              font: lvlFont,
            };
            const { w: lvlW } = measureFlatLabel(ctx, lvl.label, lvlStyle);
            const lvlX =
              b.kind === "dealing_range"
                ? Math.max(xLeft + 8, Math.min(xRight, plotWidth) - lvlW - 6)
                : Math.max(xLeft + 4, minLeftX);
            const lvlBadgeY = Math.max(
              4,
              Math.min(Math.max(4, mainPlotHeight - LABEL_HEIGHT - 14), lvlY - LABEL_HEIGHT - 1),
            );
            if (lvlX + lvlW <= xRight) {
              submitFlatLabel(
                ctx,
                lvl.label,
                lvlX,
                lvlBadgeY,
                b.kind === "dealing_range" ? LABEL_PRIORITY.dealingRange : LABEL_PRIORITY.fib,
                lvlStyle,
                { nudge: true, maxNudgePx: 18, gap: 4 },
              );
            }
          }
        }
        ctx.restore();
      }

      // 3. Consequent Encroachment (CE 50% / 50% MT Midline)
      if (b.midline) {
        const midY = snap((minY + maxY) / 2);
        ctx.save();
        ctx.strokeStyle = b.midlineColor || borderColor;
        ctx.lineWidth = 1;
        ctx.globalAlpha = isMitigated ? 0.35 : isZoneBox ? 0.78 : 0.45;
        ctx.setLineDash(isZoneBox && !isMitigated ? DASH_DASHED : DASH_DOTTED);
        ctx.beginPath();
        ctx.moveTo(xLeft, midY);
        ctx.lineTo(xRight, midY);
        ctx.stroke();
        ctx.globalAlpha = 1;

        if (
          b.midlineLabel &&
          boxWidth >= 65 &&
          boxHeight >= 28 &&
          midY >= 14 &&
          midY <= mainPlotHeight - 14
        ) {
          const midLabelY = Math.max(
            4,
            Math.min(Math.max(4, mainPlotHeight - LABEL_HEIGHT - 14), midY - LABEL_HEIGHT - 1),
          );
          const midLabelStyle = {
            color: isDark ? (b.midlineColor || borderColor) : (b.labelColor || borderColor),
            background: isDark ? null : "rgba(255, 255, 255, 0.88)",
            font: getScaledFont(10.5, 400, textScale),
          };
          const { w: midLabelW } = measureFlatLabel(ctx, b.midlineLabel, midLabelStyle);
          const midLabelX = Math.max(xLeft + (isObOrBb && !isMitigated ? 7 : 4), minLeftX);
          if (midLabelX + midLabelW <= xRight) {
            submitFlatLabel(ctx, b.midlineLabel, midLabelX, midLabelY, LABEL_PRIORITY.fib, midLabelStyle);
          }
        }
        ctx.restore();
      }

      // 4. Box label (suppressed on narrow boxes; mitigated zones are dimmed)
      if (b.label && boxHeight >= 14 && boxWidth >= 40 && xRight >= 35) {
        const boxLabelFont = textScale && textScale !== 1
          ? getScaledFont(11, 500, textScale)
          : undefined;
        const { w: labelW } = measureFlatLabel(ctx, b.label, boxLabelFont ? { font: boxLabelFont } : {});
        const visibleRight = Math.min(xRight, plotWidth);
        const badgeX =
          b.labelAlign === "top-right"
            ? Math.max(xLeft + 4, visibleRight - labelW - 6)
            : Math.max(xLeft + (isObOrBb && !isMitigated ? 7 : 4), minLeftX);
        const useBottom = b.labelAlign === "bottom-left" && boxHeight >= LABEL_HEIGHT * 2 + 4;
        const rawBadgeY = useBottom ? maxY - LABEL_HEIGHT - 2 : minY + 2;
        const badgeY = Math.max(4, Math.min(Math.max(4, mainPlotHeight - LABEL_HEIGHT - 14), rawBadgeY));
        const boxPriority =
          b.kind === "dealing_range"
            ? LABEL_PRIORITY.dealingRange
            : b.kind === "custom"
              ? LABEL_PRIORITY.ote
              : LABEL_PRIORITY.poi;
        if (badgeX + labelW <= xRight) {
          submitFlatLabel(
            ctx,
            b.label,
            badgeX,
            badgeY,
            boxPriority,
            {
              ...(boxLabelFont ? { font: boxLabelFont } : {}),
              color: isMitigated
                ? isDark
                  ? "rgba(248, 250, 252, 0.4)"
                  : "rgba(15, 23, 42, 0.42)"
                : b.labelColor || (isDark ? "rgba(248, 250, 252, 0.94)" : "#0f172a"),
              dot: isMitigated ? undefined : borderColor,
              background: isMitigated
                ? null
                : (b.labelBgColor ??
                  (isDark ? "rgba(10, 12, 16, 0.74)" : "rgba(255, 255, 255, 0.90)")),
              border: !isMitigated
                ? isDark
                  ? "rgba(255, 255, 255, 0.08)"
                  : "rgba(148, 163, 184, 0.36)"
                : undefined,
            },
            { nudge: true, maxNudgePx: 36, gap: 4 },
          );
        }
      }
    }

    ctx.restore();
  }

  ctx.restore();
}
