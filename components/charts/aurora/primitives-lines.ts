import {
  logicalToScreenX,
  logicalToTime,
  priceToScreenY,
  safeRoundRect,
  snap,
  timeToLogical,
} from "./spatial-math";
import type {
  AuroraTheme,
  CandlePulseState,
  TradingLevel,
  TradingLine,
  ViewportState,
} from "./types";
import {
  DASH_DASHED,
  DASH_DOTTED,
  getScaledFont,
  LABEL_FONT,
  LABEL_HEIGHT,
  LABEL_PRIORITY,
  LABEL_RADIUS,
  measureTextWidthCached,
  submitFlatLabel,
  submitLabel,
} from "./label-layer";
import { colorToRgba, findTimeBounds } from "./primitives-utils";

/**
 * Renders technical indicator lines (MA, EMA, etc.).
 */
export function renderLines(
  ctx: CanvasRenderingContext2D,
  lines: TradingLine[],
  viewport: ViewportState,
  times: Float64Array,
  mainPlotHeight: number,
  options?: { fastPass?: boolean; isDark?: boolean },
): void {
  if (!lines || lines.length === 0) return;
  const { plotWidth } = viewport.dimensions;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, plotWidth, mainPlotHeight);
  ctx.clip();

  const fromTime = logicalToTime(viewport.logicalRange.from - 2, times);
  const toTime = logicalToTime(viewport.logicalRange.to + 2, times);

  for (const line of lines) {
    if (!line.data || line.data.length < 2) continue;

    const [startIdx, endIdx] = findTimeBounds(line.data, fromTime, toTime);
    if (startIdx > endIdx) continue;

    // O(1) index-alignment offset hint when line timestamps align with the candle buffer
    let idxOffset = 0;
    const firstPt = line.data[startIdx];
    if (firstPt && Number.isFinite(firstPt.time)) {
      idxOffset = Math.round(timeToLogical(firstPt.time, times)) - startIdx;
    }

    ctx.save();
    ctx.strokeStyle = line.color;
    ctx.lineWidth = line.lineWidth ?? 1.5;
    if (line.lineStyle === 1) {
      ctx.setLineDash([4, 4]); // dashed
    } else if (line.lineStyle === 2) {
      ctx.setLineDash([1, 2]); // dotted
    } else {
      ctx.setLineDash([]);
    }

    ctx.beginPath();
    let started = false;
    const visiblePts = endIdx - startIdx + 1;
    const maxVertices = Math.max(200, Math.ceil(plotWidth * (options?.fastPass ? 1 : 2)));

    if (visiblePts <= maxVertices) {
      for (let i = startIdx; i <= endIdx; i++) {
        const pt = line.data[i];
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
        const y = priceToScreenY(pt.value, viewport.priceRange, mainPlotHeight);

        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
    } else {
      // Column min/max downsampling keeps zoomed-out indicator lines crisp & sub-millisecond
      const bucketPx = options?.fastPass ? 1.0 : 0.5;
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
        const pt = line.data[i];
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
        const y = priceToScreenY(pt.value, viewport.priceRange, mainPlotHeight);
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

    if (!options?.fastPass && (!line.lineStyle || line.lineStyle === 0)) {
      ctx.save();
      ctx.strokeStyle = colorToRgba(line.color, options?.isDark === false ? 0.11 : 0.16);
      ctx.lineWidth = (line.lineWidth ?? 1.5) + 3.5;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();
      ctx.restore();
    }

    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Renders horizontal reference price levels (Support/Resistance, Key Levels).
 */
export function renderLevels(
  ctx: CanvasRenderingContext2D,
  levels: TradingLevel[],
  viewport: ViewportState,
  theme: AuroraTheme,
  mainPlotHeight: number,
  leftInset = 0,
): void {
  if (!levels || levels.length === 0) return;
  const { plotWidth } = viewport.dimensions;
  const labelBoxX = 4 + Math.max(0, Math.round(leftInset));

  ctx.save();
  interface VisibleLevelLabel {
    title: string;
    color: string;
    y: number;
    isPosition: boolean;
  }
  const visibleLabels: VisibleLevelLabel[] = [];

  for (const lvl of levels) {
    const y = priceToScreenY(lvl.price, viewport.priceRange, mainPlotHeight);
    if (y < 0 || y > mainPlotHeight) continue;

    const snappedY = snap(y);

    ctx.save();
    ctx.strokeStyle = lvl.color;
    ctx.lineWidth = lvl.lineWidth ?? 1;
    if (lvl.lineStyle === "dotted") {
      ctx.setLineDash([2, 3]);
    } else if (lvl.lineStyle === "dashed" || (lvl.lineStyle == null && lvl.dashed)) {
      ctx.setLineDash([4, 4]);
    } else {
      ctx.setLineDash([]);
    }

    ctx.beginPath();
    ctx.moveTo(0, snappedY);
    ctx.lineTo(plotWidth, snappedY);
    ctx.stroke();
    ctx.restore();

    if (lvl.title) {
      const isPosition = /^(BUY|SELL|SL|TP|LIMIT)/i.test(lvl.title) || !lvl.dashed;
      visibleLabels.push({
        title: lvl.title,
        color: lvl.textColor || lvl.color,
        y: snappedY,
        isPosition,
      });
    }
  }

  // Sắp xếp nhãn theo Y màn hình từ trên xuống dưới
  visibleLabels.sort((a, b) => {
    if (Math.abs(a.y - b.y) < 1) {
      if (a.isPosition && !b.isPosition) return -1;
      if (!a.isPosition && b.isPosition) return 1;
    }
    return a.y - b.y;
  });

  // Cơ chế giãn nhãn bên trái chống đè chữ (ưu tiên vị thế MT5)
  let lastLabelY = -999;
  const isDark = theme.isDark !== false;
  const labelPillBg = isDark ? "rgba(15, 23, 42, 0.85)" : "rgba(255, 255, 255, 0.94)";
  const lvlLabelFont =
    theme.textScale && theme.textScale !== 1
      ? getScaledFont(11, 500, theme.textScale)
      : LABEL_FONT;
  ctx.font = lvlLabelFont;
  for (const item of visibleLabels) {
    const diff = item.y - lastLabelY;
    if (diff < 16) {
      if (item.isPosition) {
        const shiftedY = Math.round(Math.min(mainPlotHeight - 2, lastLabelY + 16));
        const textWidth = measureTextWidthCached(ctx, item.title, lvlLabelFont);
        ctx.fillStyle = labelPillBg;
        ctx.fillRect(labelBoxX, shiftedY - 14, Math.ceil(textWidth + 6), 13);
        ctx.fillStyle = item.color;
        ctx.fillText(item.title, labelBoxX + 3, shiftedY - 4);
        lastLabelY = shiftedY;
      } else {
        // Ẩn nhãn chỉ báo phụ bị va chạm
        continue;
      }
    } else {
      const iy = Math.round(item.y);
      const textWidth = measureTextWidthCached(ctx, item.title, lvlLabelFont);
      ctx.fillStyle = labelPillBg;
      ctx.fillRect(labelBoxX, iy - 14, Math.ceil(textWidth + 6), 13);
      ctx.fillStyle = item.color;
      ctx.fillText(item.title, labelBoxX + 3, iy - 4);
      lastLabelY = iy;
    }
  }
  ctx.restore();
}

/**
 * Renders live price dashed line connecting the current candle to the price scale.
 * Eliminates visual severance between the active bar and the right price axis badge.
 */
export function renderLivePriceLine(
  ctx: CanvasRenderingContext2D,
  viewport: ViewportState,
  theme: AuroraTheme,
  lastPrice: number | null,
  isLastBull: boolean,
  lastCandleLogicalIndex: number,
  mainPlotHeight: number,
  pulse?: CandlePulseState,
  fastPass = false,
): void {
  if (lastPrice === null || !Number.isFinite(lastPrice)) return;
  const { plotWidth } = viewport.dimensions;
  const y = priceToScreenY(lastPrice, viewport.priceRange, mainPlotHeight);
  if (y < 0 || y > mainPlotHeight) return;

  const xStart = Math.max(
    0,
    Math.min(
      plotWidth,
      logicalToScreenX(lastCandleLogicalIndex, viewport.logicalRange, plotWidth),
    ),
  );

  const snappedY = snap(y);
  const snappedXStart = snap(xStart);
  ctx.save();
  const hasPulse = pulse !== undefined && pulse.intensity > 0;
  const bullRay = theme.livePriceBull ?? theme.bull;
  const bearRay = theme.livePriceBear ?? theme.bear;
  const lineColor =
    hasPulse && pulse.direction !== "neutral"
      ? pulse.direction === "up"
        ? bullRay
        : bearRay
      : isLastBull
        ? bullRay
        : bearRay;

  // Subtle horizontal laser glow band underneath the dashed ray
  if (!fastPass && typeof ctx.createLinearGradient === "function" && plotWidth - snappedXStart > 4) {
    const glowGrad = ctx.createLinearGradient(snappedXStart, snappedY, plotWidth, snappedY);
    glowGrad.addColorStop(0, colorToRgba(lineColor, hasPulse ? 0.28 : 0.14));
    glowGrad.addColorStop(0.6, colorToRgba(lineColor, hasPulse ? 0.18 : 0.08));
    glowGrad.addColorStop(1, colorToRgba(lineColor, hasPulse ? 0.34 : 0.22));
    ctx.fillStyle = glowGrad;
    ctx.fillRect(snappedXStart, snappedY - 1, plotWidth - snappedXStart, 2);
  }

  ctx.strokeStyle = lineColor;
  ctx.lineWidth = hasPulse ? 1 + pulse.intensity * 0.75 : 1;
  ctx.setLineDash([3, 3]);

  if (!fastPass && hasPulse) {
    ctx.shadowColor = lineColor;
    ctx.shadowBlur = Math.round(4 * pulse.intensity);
  }

  ctx.beginPath();
  ctx.moveTo(snappedXStart, snappedY);
  ctx.lineTo(plotWidth, snappedY);
  ctx.stroke();

  // Compact live beacon dot at active candle close (replaces bulky directional arrow)
  if (
    xStart > 2 &&
    xStart < plotWidth - 2 &&
    typeof ctx.arc === "function" &&
    typeof ctx.fill === "function"
  ) {
    const tickDirection: "up" | "down" =
      pulse && pulse.direction !== "neutral"
        ? pulse.direction
        : isLastBull
          ? "up"
          : "down";
    const isUp = tickDirection === "up";
    const dotColor = isUp
      ? theme.isDark
        ? "#00d67d"
        : "#16a34a"
      : theme.isDark
        ? "#ff4660"
        : "#dc2626";
    const pulseIntensity = hasPulse ? Math.min(1, Math.max(0, pulse.intensity)) : 0;
    const dotRadius = 2.0 + pulseIntensity * 0.55;

    ctx.save();
    ctx.shadowBlur = 0;
    if (typeof ctx.setLineDash === "function") {
      ctx.setLineDash([]);
    }

    if (!fastPass && pulseIntensity > 0.02) {
      ctx.beginPath();
      ctx.arc(snappedXStart, snappedY, dotRadius + 1.5 + pulseIntensity * 2.5, 0, Math.PI * 2);
      ctx.strokeStyle = colorToRgba(dotColor, 0.45 * pulseIntensity);
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(snappedXStart, snappedY, dotRadius, 0, Math.PI * 2);
    ctx.strokeStyle = theme.background || (theme.isDark ? "#000000" : "#ffffff");
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.fillStyle = dotColor;
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}
