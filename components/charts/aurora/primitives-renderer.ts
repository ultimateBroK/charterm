import {
  logicalToScreenX,
  priceToScreenY,
  safeRoundRect,
  snap,
  timeToLogical,
} from "./spatial-math";
import type {
  AuroraTheme,
  LogicalRange,
  PaneLayout,
  PriceRange,
  TradingBox,
  TradingLevel,
  TradingLine,
  TradingMarker,
  TradingPane,
  ViewportState,
} from "./types";

export interface PrimitiveRenderOptions {
  ctx: CanvasRenderingContext2D;
  viewport: ViewportState;
  theme: AuroraTheme;
  times: Float64Array;
  boxes?: TradingBox[];
  lines?: TradingLine[];
  levels?: TradingLevel[];
  markers?: TradingMarker[];
  panes?: TradingPane[];
  decimals?: number;
  priceTicks?: number[];
  timeTicks?: Array<{ logical: number; text: string }>;
}


/**
 * Normalizes any color format (hex, rgb, rgba) to rgba(r, g, b, alpha) string.
 * Ensures gradients and glass transparency work consistently across all color representations.
 */
export function colorToRgba(color: string, alpha: number): string {
  if (!color) return `rgba(255, 255, 255, ${alpha})`;
  const trimmed = color.trim();

  // Hex format: #RGB, #RGBA, #RRGGBB, #RRGGBBAA
  if (trimmed.startsWith("#")) {
    let hex = trimmed.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      hex = hex
        .split("")
        .map((c) => c + c)
        .join("");
    }
    if (hex.length >= 6) {
      const r = parseInt(hex.slice(0, 2), 16) || 0;
      const g = parseInt(hex.slice(2, 4), 16) || 0;
      const b = parseInt(hex.slice(4, 6), 16) || 0;
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
  }

  // rgb / rgba format
  const rgbMatch = trimmed.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgbMatch) {
    const r = parseInt(rgbMatch[1]!, 10);
    const g = parseInt(rgbMatch[2]!, 10);
    const b = parseInt(rgbMatch[3]!, 10);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  // Fallback for rgba replacement if already ending with digits/dots and closing paren
  if (/rgba?\([^\)]+\)/i.test(trimmed)) {
    return trimmed.replace(/,\s*[\d.]+\)$/g, `, ${alpha})`);
  }

  return trimmed;
}
/**
 * Renders grid lines on Canvas 2D with sub-pixel snapping.
 */
export function renderGrid(
  ctx: CanvasRenderingContext2D,
  viewport: ViewportState,
  theme: AuroraTheme,
  priceTicks: number[],
  timeTicks: Array<{ logical: number; text: string }>,
  mainPlotHeight: number,
): void {
  const { plotWidth } = viewport.dimensions;
  ctx.save();
  ctx.strokeStyle = theme.grid;
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 4]);

  // Horizontal price grid lines in main plot
  ctx.beginPath();
  for (const price of priceTicks) {
    const y = priceToScreenY(price, viewport.priceRange, mainPlotHeight);
    if (y >= 0 && y <= mainPlotHeight) {
      const snappedY = snap(y);
      ctx.moveTo(0, snappedY);
      ctx.lineTo(plotWidth, snappedY);
    }
  }

  // Vertical time grid lines across full height
  const totalHeight = viewport.dimensions.plotHeight;
  for (const tick of timeTicks) {
    const x = logicalToScreenX(tick.logical, viewport.logicalRange, plotWidth);
    if (x >= 0 && x <= plotWidth) {
      const snappedX = snap(x);
      ctx.moveTo(snappedX, 0);
      ctx.lineTo(snappedX, totalHeight);
    }
  }
  ctx.stroke();
  ctx.restore();
}

/**
 * Renders SMC Primitives (FVG, Order Blocks, Dealing Ranges, Midline CE 50%, Glass).
 */
export function renderBoxes(
  ctx: CanvasRenderingContext2D,
  boxes: TradingBox[],
  viewport: ViewportState,
  times: Float64Array,
  mainPlotHeight: number,
): void {
  if (!boxes || boxes.length === 0) return;
  const { plotWidth } = viewport.dimensions;

  ctx.save();
  // Clip strictly to main plot area
  ctx.beginPath();
  ctx.rect(0, 0, plotWidth, mainPlotHeight);
  ctx.clip();

  for (const b of boxes) {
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
    if (startLogical != null) {
      xLeft = logicalToScreenX(startLogical, viewport.logicalRange, plotWidth);
    }

    let xRight = plotWidth;
    if (!b.extendRight && endLogical != null) {
      xRight = logicalToScreenX(endLogical, viewport.logicalRange, plotWidth);
    }

    const boxWidth = Math.max(2, xRight - xLeft);

    // Horizontal culling
    if (xRight < 0 || xLeft > plotWidth) continue;

    ctx.save();

    // 1. Fill Box (Solid or Glass style)
    if (b.glassStyle) {
      // Optical glass rendering: subtle linear gradient with top specular highlight
      const grad = ctx.createLinearGradient(xLeft, minY, xLeft, maxY);
      grad.addColorStop(0, b.color);
      grad.addColorStop(1, colorToRgba(b.color, 0.04));
      ctx.fillStyle = grad;
      ctx.fillRect(xLeft, minY, boxWidth, boxHeight);

      // Top specular highlight line
      ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
      ctx.fillRect(xLeft, minY, boxWidth, 1);
    } else {
      ctx.fillStyle = b.color;
      ctx.fillRect(xLeft, minY, boxWidth, boxHeight);
    }

    // 2. Border
    const borderColor = b.borderColor || b.color;
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1;
    if (b.dashed) {
      ctx.setLineDash([4, 3]);
    } else {
      ctx.setLineDash([]);
    }
    ctx.strokeRect(snap(xLeft), snap(minY), Math.floor(boxWidth), Math.floor(boxHeight));

    // 3. Consequent Encroachment (CE 50% Midline)
    if (b.midline) {
      const midY = snap((minY + maxY) / 2);
      ctx.save();
      ctx.strokeStyle = b.midlineColor || borderColor;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(xLeft, midY);
      ctx.lineTo(xRight, midY);
      ctx.stroke();

      if (b.midlineLabel && boxWidth >= 65 && boxHeight >= 16) {
        ctx.font = "9px sans-serif";
        ctx.fillStyle = b.midlineColor || borderColor;
        ctx.fillText(b.midlineLabel, Math.max(xLeft + 4, 4), midY - 2);
      }
      ctx.restore();
    }

    // 4. Box Label Badge (with narrow-box overflow suppression & mitigated styling)
    if (b.label && boxHeight >= 14 && boxWidth >= 40 && xRight >= 35) {
      ctx.font = "bold 10px sans-serif";
      const metrics = ctx.measureText(b.label);
      const textW = metrics.width;
      const badgeH = 14;
      const badgeX = Math.max(xLeft + 4, 4);
      const badgeY = minY + 2;

      // Chống tràn ra ngoài mép phải của hộp
      if (badgeX + textW + 8 <= xRight) {
        const isMitigated = b.dashed || b.label.includes("Mitigated") || b.label.includes("FILL");
        if (isMitigated) {
          ctx.save();
          ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
          ctx.lineWidth = 1;
          ctx.setLineDash([2, 2]);
          ctx.strokeRect(badgeX, badgeY, textW + 8, badgeH);
          ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
          ctx.fillText(b.label, badgeX + 4, badgeY + 10);
          ctx.restore();
        } else {
          ctx.fillStyle = "rgba(15, 23, 42, 0.75)";
          ctx.beginPath();
          safeRoundRect(ctx, badgeX, badgeY, textW + 8, badgeH, 3);
          ctx.fill();

          ctx.fillStyle = "#f8fafc";
          ctx.fillText(b.label, badgeX + 4, badgeY + 10);
        }
      }
    }

    ctx.restore();
  }

  ctx.restore();
}

/**
 * Renders technical indicator lines (MA, EMA, etc.).
 */
export function renderLines(
  ctx: CanvasRenderingContext2D,
  lines: TradingLine[],
  viewport: ViewportState,
  times: Float64Array,
  mainPlotHeight: number,
): void {
  if (!lines || lines.length === 0) return;
  const { plotWidth } = viewport.dimensions;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, plotWidth, mainPlotHeight);
  ctx.clip();

  for (const line of lines) {
    if (!line.data || line.data.length < 2) continue;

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

    for (let i = 0; i < line.data.length; i++) {
      const pt = line.data[i];
      if (!pt || !Number.isFinite(pt.value) || !Number.isFinite(pt.time)) {
        started = false;
        continue;
      }
      const logical = timeToLogical(pt.time, times);
      const x = logicalToScreenX(logical, viewport.logicalRange, plotWidth);
      const y = priceToScreenY(pt.value, viewport.priceRange, mainPlotHeight);

      if (!started) {
        ctx.moveTo(x, y);
        started = true;
      } else {
        ctx.lineTo(x, y);
      }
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
): void {
  if (!levels || levels.length === 0) return;
  const { plotWidth } = viewport.dimensions;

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
    ctx.lineWidth = 1;
    if (lvl.dashed) {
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
      const isPosition = /^(BUY|SELL|SL|TP)/i.test(lvl.title) || !lvl.dashed;
      visibleLabels.push({
        title: lvl.title,
        color: lvl.color,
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
  ctx.font = "10px sans-serif";
  for (const item of visibleLabels) {
    const diff = item.y - lastLabelY;
    if (diff < 16) {
      if (item.isPosition) {
        const shiftedY = Math.min(mainPlotHeight - 2, lastLabelY + 16);
        const metrics = ctx.measureText(item.title);
        ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
        ctx.fillRect(4, shiftedY - 14, metrics.width + 6, 13);
        ctx.fillStyle = item.color;
        ctx.fillText(item.title, 7, shiftedY - 4);
        lastLabelY = shiftedY;
      } else {
        // Ẩn nhãn chỉ báo phụ bị va chạm
        continue;
      }
    } else {
      const metrics = ctx.measureText(item.title);
      ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
      ctx.fillRect(4, item.y - 14, metrics.width + 6, 13);
      ctx.fillStyle = item.color;
      ctx.fillText(item.title, 7, item.y - 4);
      lastLabelY = item.y;
    }
  }
  ctx.restore();
}

/**
 * Renders markers (aboveBar, belowBar, inBar signals).
 */
export function renderMarkers(
  ctx: CanvasRenderingContext2D,
  markers: TradingMarker[],
  viewport: ViewportState,
  times: Float64Array,
  mainPlotHeight: number,
): void {
  if (!markers || markers.length === 0) return;
  const { plotWidth } = viewport.dimensions;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, plotWidth, mainPlotHeight);
  ctx.clip();

  for (const m of markers) {
    const logical = timeToLogical(m.time, times);
    const x = logicalToScreenX(logical, viewport.logicalRange, plotWidth);
    if (x < -20 || x > plotWidth + 20) continue;

    // Approximate bar Y position or center
    let y = mainPlotHeight / 2;
    if (m.position === "aboveBar") y = 20;
    else if (m.position === "belowBar") y = mainPlotHeight - 20;

    ctx.save();
    ctx.fillStyle = m.color;

    if (m.shape === "arrowUp") {
      ctx.beginPath();
      ctx.moveTo(x, y - 6);
      ctx.lineTo(x - 5, y + 4);
      ctx.lineTo(x + 5, y + 4);
      ctx.closePath();
      ctx.fill();
    } else if (m.shape === "arrowDown") {
      ctx.beginPath();
      ctx.moveTo(x, y + 6);
      ctx.lineTo(x - 5, y - 4);
      ctx.lineTo(x + 5, y - 4);
      ctx.closePath();
      ctx.fill();
    } else if (m.shape === "circle") {
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(x - 4, y - 4, 8, 8);
    }

    if (m.text) {
      ctx.font = "9px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(m.text, x, m.position === "aboveBar" ? y - 9 : y + 15);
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
          ctx.font = "9px sans-serif";
          ctx.fillStyle = r.color;
          ctx.fillText(r.title, 4, y - 2);
        }
      }
      ctx.restore();
    }

    // Series lines / histograms
    for (const s of pane.series) {
      if (!s.data || s.data.length === 0) continue;
      ctx.save();

      if (s.kind === "histogram") {
        const zeroY = priceToScreenY(0, subRange, height, top);
        for (const pt of s.data) {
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

        for (const pt of s.data) {
          const logical = timeToLogical(pt.time, times);
          const x = logicalToScreenX(logical, viewport.logicalRange, plotWidth);
          const y = priceToScreenY(pt.value, subRange, height, top);

          if (!started) {
            ctx.moveTo(x, y);
            started = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // Pane label tag
    if (pane.label) {
      ctx.font = "bold 9px sans-serif";
      ctx.fillStyle = theme.textMuted;
      ctx.fillText(pane.label, 6, top + 14);
    }

    ctx.restore();
  }
}

/**
 * Canvas 2D fallback renderer for candles when WebGL2 context is unavailable.
 */
export function renderFallbackCandles(
  ctx: CanvasRenderingContext2D,
  candleData: Float32Array,
  candleCount: number,
  viewport: ViewportState,
  theme: AuroraTheme,
  candleWidth: number,
  mainPlotHeight: number,
): void {
  if (candleCount === 0) return;
  const { plotWidth } = viewport.dimensions;
  const { logicalRange, priceRange } = viewport;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, plotWidth, mainPlotHeight);
  ctx.clip();

  const startIdx = Math.max(0, Math.floor(logicalRange.from) - 2);
  const endIdx = Math.min(candleCount - 1, Math.ceil(logicalRange.to) + 2);
  const halfW = Math.max(1, candleWidth * 0.5);

  for (let i = startIdx; i <= endIdx; i++) {
    const offset = i * 8;
    const open = candleData[offset + 2]!;
    const high = candleData[offset + 3]!;
    const low = candleData[offset + 4]!;
    const close = candleData[offset + 5]!;
    const isUp = close >= open;

    const x = logicalToScreenX(i, logicalRange, plotWidth);
    const yHigh = priceToScreenY(high, priceRange, mainPlotHeight);
    const yLow = priceToScreenY(low, priceRange, mainPlotHeight);
    const yOpen = priceToScreenY(open, priceRange, mainPlotHeight);
    const yClose = priceToScreenY(close, priceRange, mainPlotHeight);

    const color = isUp ? theme.bull : theme.bear;
    const wickColor = isUp ? theme.bullWick : theme.bearWick;

    // Wick
    ctx.strokeStyle = wickColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(snap(x), Math.round(yHigh));
    ctx.lineTo(snap(x), Math.round(yLow));
    ctx.stroke();

    // Body
    let bodyTop = Math.min(yOpen, yClose);
    let bodyBottom = Math.max(yOpen, yClose);
    if (bodyBottom - bodyTop < 1) {
      bodyBottom = bodyTop + 1;
    }

    ctx.fillStyle = color;
    ctx.fillRect(
      Math.round(x - halfW),
      Math.round(bodyTop),
      Math.max(1, Math.round(halfW * 2)),
      Math.max(1, Math.round(bodyBottom - bodyTop)),
    );
  }

  ctx.restore();
}
