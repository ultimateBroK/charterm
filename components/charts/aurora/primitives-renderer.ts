import {
  calculateBarSpacing,
  logicalToScreenX,
  logicalToTime,
  priceToScreenY,
  safeRoundRect,
  snap,
  snapCandleHorizontalGeometry,
  timeToLogical,
} from "./spatial-math";
import { toUnixSeconds } from "@/lib/forex/candle";
import { getSourcePriority, stripTrailingPrice } from "@/lib/desk/level-confluence";
import type { CandleDataBuffer } from "./data-buffer";
import type {
  AuroraTheme,
  LogicalRange,
  PaneLayout,
  PriceRange,
  TradingBand,
  TradingBox,
  TradingLevel,
  TradingLine,
  TradingMarker,
  TradingPane,
  TradingPolyline,
  TradingSegment,
  TimelineMark,
  ViewportState,
  CandlePulseState,
} from "./types";
import {
  DASH_DASHED,
  DASH_DOTTED,
  getScaledFont,
  LABEL_FONT,
  LABEL_FONT_FAMILY,
  LABEL_HEIGHT,
  LABEL_PRIORITY,
  LABEL_RADIUS,
  measureFlatLabel,
  measureTextWidthCached,
  submitFlatLabel,
  submitLabel,
} from "./label-layer";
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
  segments?: TradingSegment[];
  polylines?: TradingPolyline[];
  bands?: TradingBand[];
  marks?: TimelineMark[];
  decimals?: number;
  priceTicks?: number[];
  timeTicks?: Array<{ logical: number; text: string }>;
}


const COLOR_RGBA_CACHE_MAX = 512;
const colorRgbaCache = new Map<string, string>();

/**
 * Normalizes any color format (hex, rgb, rgba) to rgba(r, g, b, alpha) string.
 * Ensures gradients and glass transparency work consistently across all color representations.
 */
export function colorToRgba(color: string, alpha: number): string {
  if (!color) return `rgba(255, 255, 255, ${alpha})`;
  const cacheKey = `${color}\0${alpha}`;
  const cached = colorRgbaCache.get(cacheKey);
  if (cached !== undefined) return cached;

  const trimmed = color.trim();
  let result = trimmed;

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
      result = `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
  } else {
    // rgb / rgba format
    const rgbMatch = trimmed.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (rgbMatch) {
      const r = parseInt(rgbMatch[1]!, 10);
      const g = parseInt(rgbMatch[2]!, 10);
      const b = parseInt(rgbMatch[3]!, 10);
      result = `rgba(${r}, ${g}, ${b}, ${alpha})`;
    } else if (/rgba?\([^\)]+\)/i.test(trimmed)) {
      // Fallback for rgba replacement if already ending with digits/dots and closing paren
      result = trimmed.replace(/,\s*[\d.]+\)$/g, `, ${alpha})`);
    }
  }

  if (colorRgbaCache.size >= COLOR_RGBA_CACHE_MAX) {
    colorRgbaCache.clear();
  }
  colorRgbaCache.set(cacheKey, result);
  return result;
}

function isDarkSurfaceColor(color: string, fallback: boolean): boolean {
  const trimmed = color.trim();
  let r: number | null = null;
  let g: number | null = null;
  let b: number | null = null;
  let a = 1;

  if (trimmed.startsWith("#")) {
    let hex = trimmed.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      hex = hex
        .split("")
        .map((c) => c + c)
        .join("");
    }
    if (hex.length >= 6) {
      r = parseInt(hex.slice(0, 2), 16);
      g = parseInt(hex.slice(2, 4), 16);
      b = parseInt(hex.slice(4, 6), 16);
      if (hex.length >= 8) {
        a = parseInt(hex.slice(6, 8), 16) / 255;
      }
    }
  } else {
    const m = trimmed.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)$/i);
    if (m) {
      r = parseInt(m[1]!, 10);
      g = parseInt(m[2]!, 10);
      b = parseInt(m[3]!, 10);
      if (m[4] !== undefined) a = Number(m[4]);
    }
  }

  if (r == null || g == null || b == null || !Number.isFinite(a) || a < 0.35) {
    return fallback;
  }
  return 0.299 * r + 0.587 * g + 0.114 * b < 140;
}
/**
 * Draws an arrowhead pointing from (fromX, fromY) to (toX, toY).
 */
export function drawArrowhead(
  ctx: CanvasRenderingContext2D,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  size = 8,
): void {
  const angle = Math.atan2(toY - fromY, toX - fromX);
  ctx.save();
  ctx.translate(toX, toY);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-size, -size * 0.45);
  ctx.lineTo(-size * 0.7, 0);
  ctx.lineTo(-size, size * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
/**
 * Renders grid lines on Canvas 2D with sub-pixel snapping.
 */
export function renderGrid(
  ctx: CanvasRenderingContext2D,
  viewport: ViewportState,
  theme: AuroraTheme,
  priceTicks: number[],
  timeTicks: Array<{ logical: number; text: string; isDayBoundary?: boolean }>,
  mainPlotHeight: number,
): void {
  if (theme.showGrid === false) return;
  const { plotWidth } = viewport.dimensions;
  ctx.save();
  ctx.strokeStyle = theme.grid;
  ctx.lineWidth = 1;
  ctx.setLineDash([]);

  const visibleYs: number[] = [];
  const visibleXs: number[] = [];
  const dayBoundaryXs: number[] = [];

  // Horizontal price grid lines in main plot
  ctx.beginPath();
  for (const price of priceTicks) {
    const y = priceToScreenY(price, viewport.priceRange, mainPlotHeight);
    if (y >= 0 && y <= mainPlotHeight) {
      const snappedY = snap(y);
      visibleYs.push(snappedY);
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
      visibleXs.push(snappedX);
      if (tick.isDayBoundary) {
        dayBoundaryXs.push(snappedX);
      } else {
        ctx.moveTo(snappedX, 0);
        ctx.lineTo(snappedX, totalHeight);
      }
    }
  }
  ctx.stroke();

  // TradingView-style subtle vertical day separators on intraday timeframes
  if (dayBoundaryXs.length > 0) {
    ctx.strokeStyle =
      theme.isDark !== false
        ? "rgba(255, 255, 255, 0.085)"
        : "rgba(100, 116, 139, 0.28)";
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    for (const sx of dayBoundaryXs) {
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, totalHeight);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Telemetry intersection cross-ticks (+) at major grid nodes
  if (visibleXs.length > 0 && visibleYs.length > 0) {
    ctx.strokeStyle = theme.gridCross ?? (theme.isDark !== false ? "rgba(255, 255, 255, 0.085)" : "rgba(100, 116, 139, 0.22)");
    ctx.beginPath();
    const arm = 2.5;
    for (const sx of visibleXs) {
      for (const sy of visibleYs) {
        ctx.moveTo(sx - arm, sy);
        ctx.lineTo(sx + arm, sy);
        ctx.moveTo(sx, sy - arm);
        ctx.lineTo(sx, sy + arm);
      }
    }
    ctx.stroke();
  }

  ctx.restore();
}

const RIGHT_RAIL_MIN_PX = 180;
const POS_LANE_RESERVE_PX = 138;

function computeRightMarginBounds(times: Float64Array, viewport: ViewportState) {
  const { plotWidth } = viewport.dimensions;
  const lastCandleX =
    times.length > 0
      ? logicalToScreenX(times.length - 1, viewport.logicalRange, plotWidth)
      : plotWidth;
  const marginLeftX = lastCandleX + 10;
  const rightMarginPx = plotWidth - marginLeftX;
  return { lastCandleX, marginLeftX, rightMarginPx };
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
  pass: "all" | "fill" | "overlay" = "all",
  options?: { reservePositionLane?: boolean; fastPass?: boolean; isDark?: boolean; textScale?: number },
): void {
  if (!boxes || boxes.length === 0) return;
  const { plotWidth } = viewport.dimensions;
  const fastPass = Boolean(options?.fastPass);
  const isDark = options?.isDark !== false;
  const textScale = options?.textScale;
  const barSpacing =
    plotWidth / Math.max(1, viewport.logicalRange.to - viewport.logicalRange.from);
  const isZoomedOut = shouldRenderZoomedOutLineChart(barSpacing);
  const { lastCandleX, marginLeftX, rightMarginPx } = computeRightMarginBounds(times, viewport);

  ctx.save();
  // Clip strictly to main plot area
  ctx.beginPath();
  ctx.rect(0, 0, plotWidth, mainPlotHeight);
  ctx.clip();

  for (const b of boxes) {
    // Session killzone boxes (full plot height)
    if (b.kind === "session") {
      let startLogical: number | null = null;
      if (typeof b.startBarIndex === "number") startLogical = b.startBarIndex;
      else if (b.startTime != null) startLogical = timeToLogical(b.startTime, times);

      let endLogical: number | null = null;
      if (typeof b.endBarIndex === "number") endLogical = b.endBarIndex;
      else if (b.endTime != null) endLogical = timeToLogical(b.endTime, times);

      let xLeft = startLogical != null ? logicalToScreenX(startLogical, viewport.logicalRange, plotWidth) : 0;
      let xRight = endLogical != null ? logicalToScreenX(endLogical, viewport.logicalRange, plotWidth) : plotWidth;

      if (b.extendRight) {
        xRight = plotWidth;
      }

      if (xRight < xLeft) {
        const temp = xLeft;
        xLeft = xRight;
        xRight = temp;
      }

      const isBreak = Boolean(
        b.isSeparator ||
        b.isLiveHalt ||
        b.subKind === "weekend_separator" ||
        b.subKind === "live_halt" ||
        b.subKind === "holiday_separator" ||
        b.subKind === "daily_break" ||
        b.sessionTag?.includes("Break") ||
        b.sessionTag?.includes("Nghỉ") ||
        b.sessionTag?.includes("Halt") ||
        b.id?.startsWith("market-break"),
      );

      if (isBreak) {
        if (!b.extendRight) {
          // Chế độ 1: Historical Weekly Separator
          const xSep = snap((xLeft + xRight) / 2);
          if (xSep < -50 || xSep > plotWidth + 50) continue;

          ctx.save();
          if (pass !== "fill") {
            // Đường phân cách thẳng đứng thanh nhã
            ctx.strokeStyle = b.borderColor || "rgba(244, 63, 94, 0.28)";
            ctx.lineWidth = 1;
            ctx.setLineDash(DASH_DOTTED);
            ctx.beginPath();
            ctx.moveTo(xSep, 0);
            ctx.lineTo(xSep, mainPlotHeight);
            ctx.stroke();
            ctx.setLineDash([]);

            const sessionLabel = b.label || b.sessionTag;
            if (sessionLabel) {
              const { w: chipW } = measureFlatLabel(ctx, sessionLabel, {});
              const chipX = Math.max(6, Math.min(plotWidth - chipW - 6, xSep - chipW / 2));
              submitFlatLabel(ctx, sessionLabel, chipX, 6, LABEL_PRIORITY.session, {
                color: b.labelColor || "#F43F5E",
                background: b.labelBgColor ?? null,
              });
            }
          }
          ctx.restore();
          continue;
        } else {
          // Chế độ 2: Live Weekend Active Halt Projection
          const barSpacing = plotWidth / Math.max(1, viewport.logicalRange.to - viewport.logicalRange.from);
          const halfBar = barSpacing / 2;
          const xLiveStart = Math.max(0, xLeft + halfBar);
          if (xLiveStart >= plotWidth) continue;

          ctx.save();
          if (pass !== "overlay") {
            if (!fastPass && typeof ctx.createLinearGradient === "function") {
              // Gradient tương lai mờ dần sang phải
              const grad = ctx.createLinearGradient(xLiveStart, 0, plotWidth, 0);
              grad.addColorStop(0, "rgba(244, 63, 94, 0.04)");
              grad.addColorStop(1, "rgba(244, 63, 94, 0)");
              ctx.fillStyle = grad;
            } else {
              ctx.fillStyle = "rgba(244, 63, 94, 0.03)";
            }
            ctx.fillRect(xLiveStart, 0, plotWidth - xLiveStart, mainPlotHeight);
          }

          if (pass !== "fill") {
            // Đường ranh giới đóng cửa tại xLiveStart
            ctx.strokeStyle = b.borderColor || "rgba(244, 63, 94, 0.4)";
            ctx.lineWidth = 1;
            ctx.setLineDash(DASH_DASHED);
            ctx.beginPath();
            ctx.moveTo(snap(xLiveStart), 0);
            ctx.lineTo(snap(xLiveStart), mainPlotHeight);
            ctx.stroke();
            ctx.setLineDash([]);

            // Floating HUD Card tại vùng tương lai
            const isEn =
              b.locale === "en" ||
              (typeof b.label === "string" &&
                (b.label.includes("Market Closed") ||
                  b.label.includes("Holiday Halt") ||
                  b.label.includes("Daily Maintenance") ||
                  b.label.includes("Weekend Break")));
            const defaultTitle = isEn
              ? "🔴 MARKET CLOSED · WEEKEND BREAK"
              : "🔴 THỊ TRƯỜNG ĐÓNG CỬA · NGHỈ CUỐI TUẦN";
            const title = b.label || defaultTitle;

            const reopenPrefix = isEn ? "Reopens" : "Mở lại";
            const defaultReopenStr = isEn
              ? "Reopens: 05:00 Monday (UTC+7)"
              : "Mở lại: 05:00 Thứ Hai (VN · UTC+7)";

            let reopenStr = defaultReopenStr;
            if (b.reopenTimeStr) {
              if (
                b.reopenTimeStr.startsWith("Mở lại") ||
                b.reopenTimeStr.startsWith("Reopens") ||
                b.reopenTimeStr.startsWith("Reopen")
              ) {
                if (isEn && b.reopenTimeStr.startsWith("Mở lại")) {
                  reopenStr = b.reopenTimeStr.replace(/^Mở lại:\s*/, "Reopens: ");
                } else if (!isEn && (b.reopenTimeStr.startsWith("Reopens") || b.reopenTimeStr.startsWith("Reopen"))) {
                  reopenStr = b.reopenTimeStr.replace(/^Reopens?:\s*/, "Mở lại: ");
                } else {
                  reopenStr = b.reopenTimeStr;
                }
              } else {
                reopenStr = `${reopenPrefix}: ${b.reopenTimeStr}`;
              }
            }
            const subTitle = `⏳ ${reopenStr}`;

            const titleFont = `600 11px ${LABEL_FONT_FAMILY}`;
            const subTitleFont = `500 11px ${LABEL_FONT_FAMILY}`;
            ctx.font = titleFont;
            const tw1 = Math.ceil(ctx.measureText(title).width);
            ctx.font = subTitleFont;
            const tw2 = Math.ceil(ctx.measureText(subTitle).width);
            const hudW = Math.max(220, Math.max(tw1, tw2) + 24);
            const hudH = 46;

            const hudX = Math.round(
              Math.max(
                12,
                Math.min(
                  plotWidth - hudW - 16,
                  Math.max(xLiveStart + 16, 16),
                ),
              ),
            );
            const hudY = 16;

            const isHolidayHalt = Boolean(b.sessionTag?.includes("Holiday"));
            const isDailyHalt = Boolean(b.sessionTag?.includes("Daily"));
            const hudBg = isDark
              ? "rgba(10, 12, 16, 0.88)"
              : "rgba(255, 255, 255, 0.95)";
            const hudBorder = isDark
              ? isHolidayHalt
                ? "rgba(192, 132, 252, 0.42)"
                : isDailyHalt
                  ? "rgba(251, 191, 36, 0.42)"
                  : "rgba(251, 113, 133, 0.42)"
              : isHolidayHalt
                ? "rgba(126, 34, 206, 0.35)"
                : isDailyHalt
                  ? "rgba(180, 83, 9, 0.38)"
                  : "rgba(190, 18, 60, 0.35)";
            const hudTitleColor = isDark
              ? isHolidayHalt
                ? "#C084FC"
                : isDailyHalt
                  ? "#FBBF24"
                  : "#FB7185"
              : isHolidayHalt
                ? "#7E22CE"
                : isDailyHalt
                  ? "#B45309"
                  : "#BE123C";
            const hudSubTitleColor = isDark
              ? "rgba(226, 232, 240, 0.90)"
              : "#334155";

            ctx.fillStyle = hudBg;
            ctx.beginPath();
            safeRoundRect(ctx, hudX, hudY, hudW, hudH, LABEL_RADIUS);
            ctx.fill();
            ctx.strokeStyle = hudBorder;
            ctx.lineWidth = 1;
            ctx.stroke();

            // Line 1: Tiêu đề trạng thái
            ctx.font = titleFont;
            ctx.fillStyle = hudTitleColor;
            ctx.fillText(title, hudX + 12, hudY + 18);

            // Line 2: Đếm ngược / thời gian mở lại
            ctx.font = subTitleFont;
            ctx.fillStyle = hudSubTitleColor;
            ctx.fillText(subTitle, hudX + 12, hudY + 35);
          }
          ctx.restore();
          continue;
        }
      }

      const isKillzone = b.subKind === "killzone";
      if (isKillzone) {
        const barSpacing =
          plotWidth / Math.max(1, viewport.logicalRange.to - viewport.logicalRange.from);
        const halfBar = barSpacing * 0.45;
        if (startLogical != null) xLeft -= halfBar;
        if (!b.extendRight && endLogical != null) xRight += halfBar;
      }

      const boxWidth = Math.max(2, xRight - xLeft);
      if (boxWidth <= 0 || xRight < 0 || xLeft > plotWidth) continue;
      if (isKillzone && isZoomedOut && boxWidth < 8) continue;

      const hasPriceBounds =
        Number.isFinite(b.top) &&
        Number.isFinite(b.bottom) &&
        (isKillzone ? b.top >= b.bottom : b.top > b.bottom);

      let minY = 0;
      let maxY = mainPlotHeight;
      if (hasPriceBounds) {
        const yTop = priceToScreenY(b.top, viewport.priceRange, mainPlotHeight);
        const yBottom = priceToScreenY(b.bottom, viewport.priceRange, mainPlotHeight);
        if (!Number.isFinite(yTop) || !Number.isFinite(yBottom)) continue;
        minY = Math.min(yTop, yBottom);
        maxY = Math.max(yTop, yBottom);
        if (maxY - minY < 3) {
          const mid = (minY + maxY) / 2;
          minY = mid - 1.5;
          maxY = mid + 1.5;
        }
        if (maxY < 0 || minY > mainPlotHeight) continue;
      }
      const boxHeight = maxY - minY;

      const sessionProx = b.proximity ?? 1;
      const isRibbonKz = isKillzone && b.displayMode === "ribbon";
      ctx.save();
      if (isRibbonKz) {
        if (pass !== "fill") {
          const visLeft = Math.max(0, xLeft);
          const visRight = Math.min(plotWidth, xRight);
          const visW = visRight - visLeft;
          if (visW >= 2) {
            const strokeColor = b.borderColor || "rgba(148, 163, 184, 0.42)";
            const borderScale = 0.25 + 0.75 * sessionProx;
            ctx.fillStyle = colorToRgba(strokeColor, 0.35 + 0.50 * sessionProx);
            ctx.fillRect(visLeft, 2, visW, 3);

            if (xLeft >= 0 && xLeft <= plotWidth) {
              ctx.strokeStyle = colorToRgba(strokeColor, 0.30 * borderScale);
              ctx.lineWidth = 1;
              ctx.setLineDash([]);
              ctx.beginPath();
              ctx.moveTo(snap(xLeft), 2);
              ctx.lineTo(snap(xLeft), 11);
              ctx.stroke();
            }

            const baseLabel = b.sessionTag || b.label;
            if (baseLabel && visW >= 34 && !(fastPass && boxWidth < 64)) {
              const ribbonFont = `500 10px ${LABEL_FONT_FAMILY}`;
              const isSessionDimmed = sessionProx < 0.35;
              const ribbonStyle = {
                color: isSessionDimmed
                  ? colorToRgba(b.labelColor || "#94a3b8", 0.55)
                  : b.labelColor || (isDark ? "rgba(226, 232, 240, 0.9)" : "#1e293b"),
                dot: isSessionDimmed
                  ? undefined
                  : b.borderColor || b.labelColor || "rgba(148, 163, 184, 0.72)",
                background: isSessionDimmed
                  ? null
                  : (b.labelBgColor ??
                    (isDark ? "rgba(8, 10, 14, 0.56)" : "rgba(255, 255, 255, 0.84)")),
                font: ribbonFont,
              };
              const { w: labelW } = measureFlatLabel(ctx, baseLabel, ribbonStyle);
              const labelX = Math.max(4, Math.min(plotWidth - labelW - 4, visLeft + 4));
              submitFlatLabel(ctx, baseLabel, labelX, 7, LABEL_PRIORITY.session, ribbonStyle);
            }
          }
        }
        ctx.restore();
        continue;
      }

      if (pass !== "overlay") {
        ctx.globalAlpha = 0.28 + 0.72 * sessionProx;
        // Backdrop: atmospheric top/bottom curtain gradient for glassStyle on both light & dark
        if (
          !fastPass &&
          !isZoomedOut &&
          b.glassStyle &&
          hasPriceBounds &&
          typeof ctx.createLinearGradient === "function"
        ) {
          const grad = ctx.createLinearGradient(xLeft, minY, xLeft, maxY);
          if (grad && typeof grad.addColorStop === "function") {
            grad.addColorStop(0, b.color || "rgba(56, 189, 248, 0.12)");
            grad.addColorStop(
              0.5,
              colorToRgba(b.color || "rgba(56, 189, 248, 0.12)", isDark ? 0.015 : 0.02),
            );
            grad.addColorStop(1, b.color || "rgba(56, 189, 248, 0.12)");
            ctx.fillStyle = grad;
          } else {
            ctx.fillStyle = b.color || "rgba(56, 189, 248, 0.12)";
          }
        } else if (!isDark && hasPriceBounds) {
          ctx.fillStyle = b.color || "rgba(59, 130, 246, 0.12)";
        } else {
          ctx.fillStyle = b.glassStyle
            ? colorToRgba(b.color || "rgba(56, 189, 248, 0.12)", 0.08)
            : b.color || "rgba(56, 189, 248, 0.04)";
        }
        ctx.fillRect(xLeft, minY, boxWidth, boxHeight);
        ctx.globalAlpha = 1;
      }

      if (pass !== "fill") {
        const strokeColor = b.borderColor || "rgba(148, 163, 184, 0.14)";
        const borderScale = 0.25 + 0.75 * sessionProx;
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = b.borderWidth ?? (hasPriceBounds ? 1.1 : 1);

        let kzMidY: number | null = null;
        if (hasPriceBounds) {
          if (isKillzone) {
            ctx.strokeStyle = colorToRgba(strokeColor, (isDark ? 0.38 : 0.48) * borderScale);
            ctx.lineWidth = 1;
            ctx.globalAlpha = 1;
            ctx.setLineDash([]);
            ctx.strokeRect(snap(xLeft), snap(minY), Math.floor(boxWidth), Math.floor(boxHeight));
            if (
              b.midline &&
              b.midlineVisibility !== "hover" &&
              b.top > b.bottom &&
              boxWidth >= 16 &&
              boxHeight >= 12
            ) {
              const midPrice = (b.top + b.bottom) / 2;
              const rawMidY = snap(priceToScreenY(midPrice, viewport.priceRange, mainPlotHeight));
              if (Number.isFinite(rawMidY) && rawMidY > minY + 2 && rawMidY < maxY - 2) {
                kzMidY = rawMidY;
                ctx.strokeStyle = colorToRgba(
                  b.midlineColor || strokeColor,
                  (isDark ? 0.55 : 0.62) * borderScale,
                );
                ctx.lineWidth = 1;
                ctx.globalAlpha = 1;
                ctx.setLineDash(DASH_DASHED);
                ctx.beginPath();
                ctx.moveTo(snap(xLeft), kzMidY);
                ctx.lineTo(snap(xRight), kzMidY);
                ctx.stroke();
                ctx.setLineDash([]);
              }
            }
          } else {
            // Top & bottom High/Low rails
            const hDash = b.borderStyle === "dashed" ? DASH_DASHED : [];
            ctx.globalAlpha = (b.glassStyle ? 0.65 : 1) * borderScale;
            ctx.setLineDash(hDash);
            ctx.beginPath();
            ctx.moveTo(xLeft, snap(minY));
            ctx.lineTo(xRight, snap(minY));
            ctx.moveTo(xLeft, snap(maxY));
            ctx.lineTo(xRight, snap(maxY));
            ctx.stroke();

            if (b.glassStyle && boxWidth >= 16 && boxHeight >= 16) {
              // Precision corner bracket ticks instead of full dotted side cages
              const armY = Math.min(10, boxHeight * 0.28);
              const sxL = snap(xLeft);
              const sxR = snap(xRight);
              ctx.globalAlpha = 0.85 * borderScale;
              ctx.lineWidth = 1.25;
              ctx.setLineDash([]);
              ctx.beginPath();
              ctx.moveTo(sxL, minY);
              ctx.lineTo(sxL, minY + armY);
              ctx.moveTo(sxR, minY);
              ctx.lineTo(sxR, minY + armY);
              ctx.moveTo(sxL, maxY);
              ctx.lineTo(sxL, maxY - armY);
              ctx.moveTo(sxR, maxY);
              ctx.lineTo(sxR, maxY - armY);
              ctx.stroke();
            } else {
              // Subtle vertical time window bounds between High and Low
              ctx.globalAlpha = 0.65 * borderScale;
              ctx.lineWidth = 1;
              ctx.setLineDash(DASH_DOTTED);
              ctx.beginPath();
              ctx.moveTo(snap(xLeft), minY);
              ctx.lineTo(snap(xLeft), maxY);
              ctx.moveTo(snap(xRight), minY);
              ctx.lineTo(snap(xRight), maxY);
              ctx.stroke();
            }
            ctx.globalAlpha = 1;
            ctx.setLineDash([]);
          }
        } else {
          // Full-height vertical session boundaries
          ctx.globalAlpha = borderScale;
          const dash = b.borderStyle === "dashed" ? DASH_DASHED : DASH_DOTTED;
          ctx.setLineDash(dash);
          ctx.beginPath();
          ctx.moveTo(snap(xLeft), 0);
          ctx.lineTo(snap(xLeft), mainPlotHeight);
          ctx.moveTo(snap(xRight), 0);
          ctx.lineTo(snap(xRight), mainPlotHeight);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.globalAlpha = 1;
        }

        // Session/Killzone label: anchor to Killzone High when price-bounded
        const baseLabel = b.sessionTag || b.label;
        if (
          baseLabel &&
          !(fastPass && boxWidth < 64) &&
          !(isZoomedOut && boxWidth < 36)
        ) {
          const visibleLeft = Math.max(0, xLeft);
          const visibleRight = Math.min(plotWidth, xRight);
          const isSessionDimmed = sessionProx < 0.35;
          if (visibleRight - visibleLeft > 36) {
            if (isKillzone && hasPriceBounds) {
              const kzFont = `600 10px ${LABEL_FONT_FAMILY}`;
              const labelStyle = {
                color: isSessionDimmed
                  ? colorToRgba(b.labelColor || "#94a3b8", 0.48)
                  : b.labelColor || (isDark ? "rgba(226, 232, 240, 0.88)" : "#1e293b"),
                background: null,
                font: kzFont,
              };
              const { w: labelW } = measureFlatLabel(ctx, baseLabel, labelStyle);
              const visibleMidX = (visibleLeft + visibleRight) / 2;
              const labelX = Math.max(
                visibleLeft + 2,
                Math.min(visibleRight - labelW - 2, visibleMidX - labelW / 2),
              );
              const preferredY =
                kzMidY != null
                  ? kzMidY - LABEL_HEIGHT - 1
                  : (minY + maxY) / 2 - LABEL_HEIGHT / 2;
              const labelY = Math.max(
                minY + 2,
                Math.min(maxY - LABEL_HEIGHT - 2, preferredY),
              );
              if (boxHeight >= LABEL_HEIGHT + 4 && visibleRight - visibleLeft >= labelW + 4) {
                submitFlatLabel(ctx, baseLabel, labelX, labelY, LABEL_PRIORITY.session, labelStyle);
                if (
                  kzMidY != null &&
                  !fastPass &&
                  !isZoomedOut &&
                  b.midlineLabel &&
                  boxHeight >= 32 &&
                  !isSessionDimmed
                ) {
                  const midFont = `500 9.5px ${LABEL_FONT_FAMILY}`;
                  const midStyle = {
                    color: colorToRgba(
                      b.midlineColor || b.labelColor || strokeColor,
                      isDark ? 0.78 : 0.85,
                    ),
                    background: null,
                    font: midFont,
                  };
                  const { w: midW } = measureFlatLabel(ctx, b.midlineLabel, midStyle);
                  const midX = Math.max(visibleLeft + 4, visibleRight - midW - 2);
                  const midLabelY = Math.max(
                    minY + 2,
                    Math.min(maxY - LABEL_HEIGHT - 2, kzMidY - LABEL_HEIGHT + 1),
                  );
                  if (
                    visibleRight - visibleLeft >= labelW + midW * 2 + 12 &&
                    midX > labelX + labelW + 4
                  ) {
                    submitFlatLabel(
                      ctx,
                      b.midlineLabel,
                      midX,
                      midLabelY,
                      LABEL_PRIORITY.session,
                      midStyle,
                    );
                  }
                }
              }
            } else {
              submitFlatLabel(ctx, baseLabel, visibleLeft + 6, 6, LABEL_PRIORITY.session, {
                color: isDark ? "rgba(226, 232, 240, 0.72)" : "rgba(51, 65, 85, 0.85)",
                dot: b.borderColor || b.labelColor || "rgba(148, 163, 184, 0.8)",
                background: b.labelBgColor ?? null,
              });
            }
          }
        }
      }
      ctx.restore();
      continue;
    }

    // Risk / Reward tool overlay
    if (b.riskReward) {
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
                : Math.max(xLeft + 4, 4);
            const lvlBadgeY = Math.max(
              4,
              Math.min(Math.max(4, mainPlotHeight - LABEL_HEIGHT - 14), lvlY - LABEL_HEIGHT - 1),
            );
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
          submitFlatLabel(ctx, b.midlineLabel, Math.max(xLeft + (isObOrBb && !isMitigated ? 7 : 4), 4), midLabelY, LABEL_PRIORITY.fib, {
            color: isDark ? (b.midlineColor || borderColor) : (b.labelColor || borderColor),
            background: isDark ? null : "rgba(255, 255, 255, 0.88)",
            font: getScaledFont(10.5, 400, textScale),
          });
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
            : Math.max(xLeft + (isObOrBb && !isMitigated ? 7 : 4), 4);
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
/**
 * Binary search index bounds in sorted time-series data for visible viewport frustum culling.
 */
function findTimeBounds(
  data: Array<{ time: number; value: number }>,
  fromTime: number,
  toTime: number,
): [number, number] {
  const n = data.length;
  if (n === 0 || data[n - 1]!.time < fromTime || data[0]!.time > toTime) return [1, 0];

  let low = 0;
  let high = n - 1;
  let startIdx = 0;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (data[mid]!.time < fromTime) {
      low = mid + 1;
    } else {
      startIdx = mid;
      high = mid - 1;
    }
  }

  low = 0;
  high = n - 1;
  let endIdx = n - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (data[mid]!.time <= toTime) {
      endIdx = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  return [Math.max(0, startIdx - 2), Math.min(n - 1, endIdx + 2)];
}

/**
 * Renders Bands / Cloud fills between two data series (e.g. Bollinger Bands).
 */
export function renderBands(
  ctx: CanvasRenderingContext2D,
  bands: TradingBand[] | undefined,
  viewport: ViewportState,
  times: Float64Array,
  mainPlotHeight: number,
  options?: { fastPass?: boolean; isDark?: boolean },
): void {
  if (!bands || bands.length === 0) return;
  const { plotWidth } = viewport.dimensions;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, plotWidth, mainPlotHeight);
  ctx.clip();

  const fromTime = logicalToTime(viewport.logicalRange.from - 2, times);
  const toTime = logicalToTime(viewport.logicalRange.to + 2, times);

  for (const band of bands) {
    if (!band.upperData?.length || !band.lowerData?.length) continue;

    const [upperStart, upperEnd] = findTimeBounds(band.upperData, fromTime, toTime);
    const [lowerStart, lowerEnd] = findTimeBounds(band.lowerData, fromTime, toTime);

    const upperPts: Array<{ x: number; y: number }> = [];
    for (let i = upperStart; i <= upperEnd; i++) {
      const pt = band.upperData[i];
      if (!pt) continue;
      const logical = timeToLogical(pt.time, times);
      const x = logicalToScreenX(logical, viewport.logicalRange, plotWidth);
      const y = priceToScreenY(pt.value, viewport.priceRange, mainPlotHeight);
      if (Number.isFinite(x) && Number.isFinite(y)) upperPts.push({ x, y });
    }

    const lowerPts: Array<{ x: number; y: number }> = [];
    for (let i = lowerStart; i <= lowerEnd; i++) {
      const pt = band.lowerData[i];
      if (!pt) continue;
      const logical = timeToLogical(pt.time, times);
      const x = logicalToScreenX(logical, viewport.logicalRange, plotWidth);
      const y = priceToScreenY(pt.value, viewport.priceRange, mainPlotHeight);
      if (Number.isFinite(x) && Number.isFinite(y)) lowerPts.push({ x, y });
    }
    if (upperPts.length >= 2 && lowerPts.length >= 2) {
      ctx.save();
      let fillStyle: string | CanvasGradient = band.color;
      if (!options?.fastPass && typeof ctx.createLinearGradient === "function") {
        let bandMinY = Infinity;
        let bandMaxY = -Infinity;
        for (const p of upperPts) {
          if (p.y < bandMinY) bandMinY = p.y;
          if (p.y > bandMaxY) bandMaxY = p.y;
        }
        for (const p of lowerPts) {
          if (p.y < bandMinY) bandMinY = p.y;
          if (p.y > bandMaxY) bandMaxY = p.y;
        }
        if (Number.isFinite(bandMinY) && Number.isFinite(bandMaxY) && bandMaxY - bandMinY > 2) {
          const grad = ctx.createLinearGradient(0, bandMinY, 0, bandMaxY);
          if (grad && typeof grad.addColorStop === "function") {
            const outerA = options?.isDark === false ? 0.095 : 0.085;
            const innerA = options?.isDark === false ? 0.018 : 0.015;
            grad.addColorStop(0, colorToRgba(band.color, outerA));
            grad.addColorStop(0.5, colorToRgba(band.color, innerA));
            grad.addColorStop(1, colorToRgba(band.color, outerA));
            fillStyle = grad;
          }
        }
      }
      ctx.fillStyle = fillStyle;
      ctx.beginPath();
      ctx.moveTo(upperPts[0]!.x, upperPts[0]!.y);
      for (let i = 1; i < upperPts.length; i++) {
        ctx.lineTo(upperPts[i]!.x, upperPts[i]!.y);
      }
      for (let i = lowerPts.length - 1; i >= 0; i--) {
        ctx.lineTo(lowerPts[i]!.x, lowerPts[i]!.y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  ctx.restore();
}

/**
 * Renders Polylines (Zigzag swings, Market Structure steps).
 */
export function renderPolylines(
  ctx: CanvasRenderingContext2D,
  polylines: TradingPolyline[] | undefined,
  viewport: ViewportState,
  times: Float64Array,
  mainPlotHeight: number,
): void {
  if (!polylines || polylines.length === 0) return;
  const { plotWidth } = viewport.dimensions;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, plotWidth, mainPlotHeight);
  ctx.clip();

  for (const poly of polylines) {
    if (!poly.points || poly.points.length < 2) continue;

    const screenPts: Array<{
      x: number;
      y: number;
      label?: string;
      labelPosition?: "above" | "below";
    }> = [];

    for (const pt of poly.points) {
      let logical: number | null = null;
      if (pt.x != null) logical = pt.x;
      else if (pt.time != null) logical = timeToLogical(pt.time, times);

      if (logical == null) continue;
      const x = logicalToScreenX(logical, viewport.logicalRange, plotWidth);
      const y = priceToScreenY(pt.price, viewport.priceRange, mainPlotHeight);
      if (Number.isFinite(x) && Number.isFinite(y)) {
        screenPts.push({
          x,
          y,
          label: pt.label,
          labelPosition: pt.labelPosition,
        });
      }
    }

    if (screenPts.length < 2) continue;

    ctx.save();
    if (poly.fillColor) {
      ctx.fillStyle = poly.fillColor;
      ctx.beginPath();
      ctx.moveTo(screenPts[0]!.x, screenPts[0]!.y);
      for (let i = 1; i < screenPts.length; i++) {
        ctx.lineTo(screenPts[i]!.x, screenPts[i]!.y);
      }
      ctx.closePath();
      ctx.fill();
    }

    ctx.strokeStyle = poly.color;
    ctx.lineWidth = poly.lineWidth || 1.5;
    const dash = poly.lineStyle === "dashed" ? [4, 3] : poly.lineStyle === "dotted" ? [2, 2] : [];
    ctx.setLineDash(dash);

    ctx.beginPath();
    ctx.moveTo(screenPts[0]!.x, screenPts[0]!.y);
    for (let i = 1; i < screenPts.length; i++) {
      ctx.lineTo(screenPts[i]!.x, screenPts[i]!.y);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw swing labels ("HH", "HL", "LH", "LL")
    for (const sp of screenPts) {
      if (!sp.label) continue;
      if (sp.x < -20 || sp.x > plotWidth + 20) continue;
      if (sp.y < 0 || sp.y > mainPlotHeight) continue;

      const { w: bw } = measureFlatLabel(ctx, sp.label, {});
      const bh = LABEL_HEIGHT;
      const bx = sp.x - bw / 2;
      const by = sp.labelPosition === "below" ? sp.y + 4 : sp.y - bh - 4;
      submitFlatLabel(ctx, sp.label, bx, by, LABEL_PRIORITY.swing, {
        color: poly.color,
        background: null,
      });
    }
    ctx.restore();
  }

  ctx.restore();
}

export interface RailClusterCandidate {
  index: number;
  y: number;
  seg: TradingSegment;
}

export interface RailClusterResolution {
  labelOverrides: Map<number, string>;
  suppressedIndices: Set<number>;
}

/**
 * Clusters right-extended analysis rail segments that sit within `minGapPx`
 * vertically on screen so overlapping pills collapse into one combined badge.
 */
export function clusterRightRailAnalysisSegments(
  candidates: RailClusterCandidate[],
  minGapPx = 24,
): RailClusterResolution {
  const labelOverrides = new Map<number, string>();
  const suppressedIndices = new Set<number>();
  if (candidates.length <= 1) return { labelOverrides, suppressedIndices };

  const sorted = [...candidates].sort((a, b) => a.y - b.y);
  const maxSpan = Math.round(minGapPx * 1.45);
  const clusters: RailClusterCandidate[][] = [];
  let current: RailClusterCandidate[] = [sorted[0]!];

  for (let i = 1; i < sorted.length; i++) {
    const item = sorted[i]!;
    const prev = current[current.length - 1]!;
    if (item.y - prev.y < minGapPx && item.y - current[0]!.y <= maxSpan) {
      current.push(item);
    } else {
      clusters.push(current);
      current = [item];
    }
  }
  clusters.push(current);

  for (const cluster of clusters) {
    if (cluster.length < 2) continue;

    const ranked = [...cluster].sort((a, b) => {
      const priDiff = getSourcePriority(b.seg) - getSourcePriority(a.seg);
      if (priDiff !== 0) return priDiff;
      const proxDiff = (b.seg.proximity ?? 0) - (a.seg.proximity ?? 0);
      if (Math.abs(proxDiff) > 1e-6) return proxDiff;
      const confDiff = (b.seg.confluenceCount ?? 1) - (a.seg.confluenceCount ?? 1);
      if (confDiff !== 0) return confDiff;
      return a.index - b.index;
    });

    const primary = ranked[0]!;
    const tags: string[] = [];
    const tagTokenSets: Array<Set<string>> = [];
    for (const entry of ranked) {
      const rawTag = entry.seg.compactLabel || stripTrailingPrice(entry.seg.label ?? "");
      const tag = rawTag.trim();
      if (!tag) continue;
      const candidateTokens = new Set(tag.toUpperCase().split(/\s+/).filter(Boolean));
      const alreadyCovered = tagTokenSets.some((exTokens) => {
        const candidateInExisting = [...candidateTokens].every((tok) => exTokens.has(tok));
        const existingInCandidate = [...exTokens].every((tok) => candidateTokens.has(tok));
        return candidateInExisting || existingInCandidate;
      });
      if (!alreadyCovered) {
        tags.push(tag);
        tagTokenSets.push(candidateTokens);
      }
    }

    const visibleTags = tags.slice(0, 2);
    const hasExtraOverflow = tags.length > 2 || (visibleTags.length === 2 && cluster.length > 2);
    const suffixCount = hasExtraOverflow ? ` +${cluster.length - 2}` : "";
    const combinedTag = visibleTags.join(" · ") + suffixCount;
    if (combinedTag) {
      labelOverrides.set(primary.index, combinedTag);
    }

    for (let i = 1; i < ranked.length; i++) {
      suppressedIndices.add(ranked[i]!.index);
    }
  }

  return { labelOverrides, suppressedIndices };
}

function isAnalysisRailSegment(seg: TradingSegment): boolean {
  if (seg.labelLane === "inline") return false;
  const isPosSeg = seg.labelLane === "position" || Boolean(seg.id?.startsWith("pos-"));
  if (isPosSeg) return false;
  return (
    seg.labelLane === "analysis" ||
    seg.kind === "liquidity" ||
    Boolean(seg.id?.startsWith("htf-")) ||
    Boolean(seg.id?.startsWith("pp-"))
  );
}

/**
 * Renders Segments, Rays, and Arrows (BOS, CHoCH, MSS, Liquidity Pools).
 */
export function renderSegments(
  ctx: CanvasRenderingContext2D,
  segments: TradingSegment[] | undefined,
  viewport: ViewportState,
  times: Float64Array,
  mainPlotHeight: number,
  theme?: AuroraTheme,
  options?: { fastPass?: boolean },
): void {
  if (!segments || segments.length === 0) return;
  const segLabelFont =
    theme?.textScale && theme.textScale !== 1
      ? getScaledFont(11, 500, theme.textScale)
      : LABEL_FONT;
  const { plotWidth } = viewport.dimensions;
  const fastPass = Boolean(options?.fastPass);
  const barSpacing =
    plotWidth / Math.max(1, viewport.logicalRange.to - viewport.logicalRange.from);
  const isZoomedOut = shouldRenderZoomedOutLineChart(barSpacing);
  const { lastCandleX, marginLeftX, rightMarginPx } = computeRightMarginBounds(times, viewport);
  const useTwoColRail = rightMarginPx >= RIGHT_RAIL_MIN_PX;
  const hasPosLane = segments.some(
    (s) => s.labelLane === "position" || Boolean(s.id?.startsWith("pos-")),
  );

  // Pixel-space confluence clustering for right-extended analysis rays
  const railCandidates: RailClusterCandidate[] = [];
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i]!;
    if (
      isAnalysisRailSegment(seg) &&
      seg.extend === "right" &&
      Math.abs(seg.y2 - seg.y1) < 1e-9 &&
      seg.label &&
      seg.labelVisibility !== "hover" &&
      !seg.id?.endsWith("-live")
    ) {
      const y = priceToScreenY(seg.y1, viewport.priceRange, mainPlotHeight);
      if (Number.isFinite(y) && y >= 0 && y <= mainPlotHeight) {
        railCandidates.push({ index: i, y, seg });
      }
    }
  }
  const { labelOverrides, suppressedIndices } = clusterRightRailAnalysisSegments(railCandidates, 24);

  type SegmentBatch = {
    strokeStyle: string;
    lineWidth: number;
    dash: number[];
    alpha: number;
    coords: number[];
  };
  const batchedStrokes = new Map<string, SegmentBatch>();

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, plotWidth, mainPlotHeight);
  ctx.clip();

  for (let segIdx = 0; segIdx < segments.length; segIdx++) {
    const seg = segments[segIdx]!;
    let l1: number | null = null;
    if (seg.x1 != null) l1 = seg.x1;
    else if (seg.t1 != null) l1 = timeToLogical(seg.t1, times);

    let l2: number | null = null;
    if (seg.x2 != null) l2 = seg.x2;
    else if (seg.t2 != null) l2 = timeToLogical(seg.t2, times);

    if (l1 == null || l2 == null) continue;

    const isVerticalSeg = seg.kind === "vertical";
    let x1 = logicalToScreenX(l1, viewport.logicalRange, plotWidth);
    let y1 = isVerticalSeg ? 0 : priceToScreenY(seg.y1, viewport.priceRange, mainPlotHeight);
    let x2 = isVerticalSeg ? x1 : logicalToScreenX(l2, viewport.logicalRange, plotWidth);
    let y2 = isVerticalSeg ? mainPlotHeight : priceToScreenY(seg.y2, viewport.priceRange, mainPlotHeight);
    if (isVerticalSeg) {
      x1 = snap(x1);
      x2 = x1;
    }
    const origX2 = x2;

    if (!Number.isFinite(x1) || !Number.isFinite(y1) || !Number.isFinite(x2) || !Number.isFinite(y2)) continue;

    const isPosSeg = seg.labelLane === "position" || Boolean(seg.id?.startsWith("pos-"));
    const isAnalysisRail = isAnalysisRailSegment(seg);
    const isClusterSuppressed = suppressedIndices.has(segIdx);

    // Handle extensions
    if (seg.extend === "right" || seg.extend === "both") {
      if (Math.abs(y2 - y1) < 0.001) {
        x2 = plotWidth + 20;
        if (useTwoColRail && isAnalysisRail && hasPosLane && rightMarginPx >= 215) {
          x2 = Math.min(x2, plotWidth - POS_LANE_RESERVE_PX + 2);
        }
      } else {
        const slope = (y2 - y1) / (x2 - x1 || 1);
        const targetX = plotWidth + 20;
        y2 = y1 + slope * (targetX - x1);
        x2 = targetX;
      }
    }
    if (seg.extend === "left" || seg.extend === "both") {
      if (Math.abs(y2 - y1) < 0.001) {
        x1 = -20;
      } else {
        const slope = (y2 - y1) / (x2 - x1 || 1);
        const targetX = -20;
        y1 = y2 + slope * (targetX - x2);
        x1 = targetX;
      }
    }

    // Frustum culling: skip segments entirely outside horizontal viewport
    if (seg.extend !== "left" && seg.extend !== "both" && Math.max(x1, x2) < -30) continue;
    if (seg.extend !== "right" && seg.extend !== "both" && Math.min(x1, x2) > plotWidth + 30) continue;

    // Vertical frustum culling: never render or clamp horizontal segments/rays off-screen
    const isHorizontalSeg = Math.abs(y2 - y1) < 0.5;
    if (isHorizontalSeg && (y1 < -16 || y1 > mainPlotHeight + 16)) continue;

    // Zoomed-out LOD: skip tiny bounded historical segments that collapse below 6px
    if (
      isZoomedOut &&
      !isPosSeg &&
      seg.extend !== "right" &&
      seg.extend !== "left" &&
      seg.extend !== "both" &&
      Math.abs(x2 - x1) < 6 &&
      Math.abs(y2 - y1) < 6
    ) {
      continue;
    }

    // Distant right-extended analysis rays stay quietly inside the right margin instead of cutting across candles
    const segProx = seg.proximity ?? 1;
    if (
      isAnalysisRail &&
      isHorizontalSeg &&
      seg.extend === "right" &&
      segProx < 0.38 &&
      rightMarginPx >= 60
    ) {
      x1 = Math.max(x1, lastCandleX + 6);
    }

    const rawBaseOpacity = seg.opacity != null ? Math.max(0.05, Math.min(1, seg.opacity)) : 1;
    const baseOpacity = isClusterSuppressed ? Math.min(rawBaseOpacity, 0.14) : rawBaseOpacity;
    const allowGlow = Boolean(seg.glow) && !isClusterSuppressed;
    const mainLineW = seg.lineWidth || 1.5;
    const dash = seg.lineStyle === "dashed" ? [4, 3] : seg.lineStyle === "dotted" ? [2, 2] : [];
    const usesGradient = Boolean(
      seg.fadeStart &&
      !fastPass &&
      typeof ctx.createLinearGradient === "function" &&
      Math.abs(x2 - x1) > 6,
    );
    const hasEndpoints =
      seg.endpointStart === "hollow_circle" ||
      seg.endpoint === "arrow_right" ||
      seg.endpoint === "arrow_left" ||
      seg.endpoint === "arrow_both" ||
      seg.endpoint === "circle";

    if (!usesGradient && !allowGlow) {
      const strokeStyle = seg.fadeStart ? colorToRgba(seg.color, 0.72) : seg.color;
      const dashKey = seg.lineStyle === "dashed" ? "d" : seg.lineStyle === "dotted" ? "t" : "s";
      const batchKey = `${strokeStyle}\0${mainLineW}\0${dashKey}\0${baseOpacity}`;
      let batch = batchedStrokes.get(batchKey);
      if (!batch) {
        batch = {
          strokeStyle,
          lineWidth: mainLineW,
          dash,
          alpha: baseOpacity,
          coords: [],
        };
        batchedStrokes.set(batchKey, batch);
      }
      batch.coords.push(x1, y1, x2, y2);

      if (hasEndpoints) {
        ctx.save();
        ctx.globalAlpha = baseOpacity;
        if (seg.endpointStart === "hollow_circle" && typeof ctx.arc === "function") {
          ctx.save();
          if (x1 >= -4 && x1 <= plotWidth + 4) {
            ctx.fillStyle = theme?.background ?? "#000000";
            ctx.strokeStyle = seg.color;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(x1, y1, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          if (x2 >= -4 && x2 <= plotWidth + 4) {
            ctx.fillStyle = seg.color;
            ctx.beginPath();
            ctx.arc(x2, y2, 2.5, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
        ctx.fillStyle = seg.color;
        if (seg.endpoint === "arrow_right" || seg.endpoint === "arrow_both") {
          drawArrowhead(ctx, x1, y1, x2, y2, 8);
        }
        if (seg.endpoint === "arrow_left" || seg.endpoint === "arrow_both") {
          drawArrowhead(ctx, x2, y2, x1, y1, 8);
        }
        if (seg.endpoint === "circle") {
          const circleX =
            (seg.id?.startsWith("pos-ray-") || (isPosSeg && seg.kind === "ray")) &&
            (seg.extend === "right" || seg.extend === "both")
              ? origX2
              : x2;
          ctx.beginPath();
          ctx.arc(circleX, y2, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    } else {
      ctx.save();
      ctx.globalAlpha = baseOpacity;
      if (usesGradient) {
        const grad = ctx.createLinearGradient(x1, y1, x2, y2);
        if (Math.abs(y2 - y1) < 0.5 && x1 < lastCandleX && x2 > lastCandleX + 8) {
          const tLast = Math.max(0.05, Math.min(0.92, (lastCandleX - x1) / (x2 - x1)));
          grad.addColorStop(0, colorToRgba(seg.color, 0.08));
          grad.addColorStop(tLast, colorToRgba(seg.color, 0.18));
          grad.addColorStop(Math.min(1, tLast + 0.08), colorToRgba(seg.color, 0.78));
          grad.addColorStop(1, colorToRgba(seg.color, 0.92));
        } else {
          grad.addColorStop(0, colorToRgba(seg.color, 0.14));
          grad.addColorStop(0.55, colorToRgba(seg.color, 0.45));
          grad.addColorStop(1, colorToRgba(seg.color, 0.92));
        }
        ctx.strokeStyle = grad;
      } else {
        ctx.strokeStyle = seg.fadeStart ? colorToRgba(seg.color, 0.72) : seg.color;
      }
      ctx.setLineDash(dash);
      if (allowGlow) {
        // Soft wide underlay avoids CPU shadowBlur per segment on every frame
        ctx.lineWidth = mainLineW + 2.5;
        ctx.globalAlpha = baseOpacity * 0.22;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.globalAlpha = baseOpacity;
      }

      ctx.lineWidth = mainLineW;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Start/end connector glyphs for entry-to-exit history trades
      if (seg.endpointStart === "hollow_circle" && typeof ctx.arc === "function") {
        ctx.save();
        if (x1 >= -4 && x1 <= plotWidth + 4) {
          ctx.fillStyle = theme?.background ?? "#000000";
          ctx.strokeStyle = seg.color;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(x1, y1, 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        if (x2 >= -4 && x2 <= plotWidth + 4) {
          ctx.fillStyle = seg.color;
          ctx.beginPath();
          ctx.arc(x2, y2, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Endpoints
      if (hasEndpoints) {
        ctx.fillStyle = seg.color;
        if (seg.endpoint === "arrow_right" || seg.endpoint === "arrow_both") {
          drawArrowhead(ctx, x1, y1, x2, y2, 8);
        }
        if (seg.endpoint === "arrow_left" || seg.endpoint === "arrow_both") {
          drawArrowhead(ctx, x2, y2, x1, y1, 8);
        }
        if (seg.endpoint === "circle") {
          const circleX =
            (seg.id?.startsWith("pos-ray-") || (isPosSeg && seg.kind === "ray")) &&
            (seg.extend === "right" || seg.extend === "both")
              ? origX2
              : x2;
          ctx.beginPath();
          ctx.arc(circleX, y2, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Overflow right-edge price-scale tick for demoted hover-only rays
    if (
      seg.priceScaleTick &&
      seg.labelVisibility === "hover" &&
      isHorizontalSeg &&
      seg.extend === "right" &&
      y2 >= 4 &&
      y2 <= mainPlotHeight - 4
    ) {
      ctx.save();
      ctx.strokeStyle = seg.labelColor || seg.color;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(plotWidth - 6, snap(y2));
      ctx.lineTo(plotWidth, snap(y2));
      ctx.stroke();
      ctx.restore();
    }

    // Label badge (skip cluster-suppressed & non-extended historical labels mid-zoom; restored on hover/settle)
    const isInlineRightTip =
      seg.labelLane === "inline" &&
      seg.labelPosition === "right" &&
      seg.extend !== "right" &&
      seg.extend !== "both";
    let displayLabel =
      labelOverrides.get(segIdx) ??
      (isAnalysisRail && seg.compactLabel ? seg.compactLabel : seg.label);
    if (
      isInlineRightTip &&
      displayLabel &&
      seg.compactLabel &&
      displayLabel !== seg.compactLabel
    ) {
      const fullBw = measureTextWidthCached(ctx, displayLabel, segLabelFont) + 10;
      if (x2 + 6 + fullBw > plotWidth - 4) {
        displayLabel = seg.compactLabel;
      }
    }
    if (
      displayLabel &&
      !isClusterSuppressed &&
      seg.labelVisibility !== "hover" &&
      !(fastPass && !isPosSeg && !isInlineRightTip && seg.extend !== "right" && seg.extend !== "both")
    ) {
      let prefix = "";
      let sep = "";
      let suffix = "";
      const bulletIdx = displayLabel.indexOf(" • ");
      const parenMatch = bulletIdx === -1 ? displayLabel.match(/^(.*)\s(\([+-]?\$\d+(?:\.\d+)?\))$/) : null;

      if (bulletIdx !== -1) {
        prefix = displayLabel.slice(0, bulletIdx);
        sep = " • ";
        suffix = displayLabel.slice(bulletIdx + 3);
      } else if (parenMatch && parenMatch[1] && parenMatch[2]) {
        prefix = parenMatch[1];
        sep = " ";
        suffix = parenMatch[2];
      }

      let tw = 0;
      let wPrefix = 0;
      let wSep = 0;
      let wSuffix = 0;

      if (prefix && suffix) {
        wPrefix = measureTextWidthCached(ctx, prefix, segLabelFont);
        wSep = measureTextWidthCached(ctx, sep, segLabelFont);
        wSuffix = measureTextWidthCached(ctx, suffix, segLabelFont);
        tw = wPrefix + wSep + wSuffix;
      } else {
        tw = measureTextWidthCached(ctx, displayLabel, segLabelFont);
      }

      const bw = tw + 10;
      const bh = 16;

      let lx = (x1 + x2) / 2;
      let ly = isVerticalSeg
        ? seg.labelPosition === "right"
          ? mainPlotHeight - 18
          : seg.labelPosition === "center"
            ? mainPlotHeight / 2
            : 18
        : (y1 + y2) / 2;
      if (!isVerticalSeg) {
        if (seg.labelPosition === "left") {
          lx = x1 + bw / 2 + 4;
          ly = y1;
        } else if (seg.labelPosition === "right") {
          lx = isInlineRightTip ? x2 + bw / 2 + 6 : x2 - bw / 2 - 4;
          ly = y2;
        }
      }

      // Frustum culling & boundary checks for segment badges
      let shouldDrawLabel = true;
      if (ly < -bh || ly > mainPlotHeight + bh) {
        shouldDrawLabel = false;
      } else if (seg.kind !== "ray") {
        if (seg.labelPosition === "right" && (x2 < 0 || x2 > plotWidth + 20)) {
          shouldDrawLabel = false;
        } else if (seg.labelPosition === "left" && (x1 < -20 || x1 > plotWidth)) {
          shouldDrawLabel = false;
        } else if ((seg.labelPosition === "center" || !seg.labelPosition) && (lx < -bw / 2 || lx > plotWidth + bw / 2)) {
          shouldDrawLabel = false;
        }
      } else {
        // Open position / HTF ray: keep badge pinned at right edge if ray crosses viewport
        if (x1 >= plotWidth || x2 < 0) {
          shouldDrawLabel = false;
        }
      }

      if (shouldDrawLabel) {
        let bx = Math.round(Math.min(plotWidth - bw - 4, Math.max(4, lx - bw / 2)));
        let placementOpts: { nudge?: boolean; maxNudgePx?: number; gap?: number } | undefined;
        if (isInlineRightTip) {
          bx =
            x2 + 6 + bw <= plotWidth - 4
              ? Math.round(Math.max(4, x2 + 6))
              : Math.round(Math.max(4, Math.min(plotWidth - bw - 4, x2 - bw - 4)));
          placementOpts = { nudge: true, maxNudgePx: 14, gap: 4 };
        } else if (useTwoColRail && isAnalysisRail) {
          if (hasPosLane && rightMarginPx >= 215) {
            bx = Math.round(Math.max(marginLeftX, plotWidth - POS_LANE_RESERVE_PX - bw));
          } else {
            bx = Math.round(Math.max(marginLeftX, plotWidth - bw - 6));
          }
          placementOpts = { nudge: true, maxNudgePx: 18, gap: 4 };
        } else if (
          useTwoColRail &&
          isPosSeg &&
          (seg.extend === "right" || seg.extend === "both" || x2 >= marginLeftX)
        ) {
          bx = Math.round(Math.min(plotWidth - bw - 4, Math.max(marginLeftX, lx - bw / 2)));
          placementOpts = { nudge: true, maxNudgePx: 44, gap: 4 };
        } else if (isPosSeg && seg.labelPosition === "right") {
          placementOpts = { nudge: true, maxNudgePx: 36, gap: 4 };
        }
        const by = Math.round(Math.min(mainPlotHeight - bh - 4, Math.max(4, ly - bh / 2)));
        const isDark = theme ? theme.isDark !== false : true;
        const accent = seg.labelColor || seg.color;
        const labelRect = { x: bx, y: by, w: Math.ceil(bw), h: bh };
        const segPrefix = prefix;
        const segSep = sep;
        const segSuffix = suffix;
        const segText = displayLabel;
        const mutedColor = theme?.textMuted ?? "#64748b";
        const borderColor = seg.glassBorderColor;
        const bg =
          isDark && borderColor
            ? "rgba(10, 12, 16, 0.76)"
            : seg.labelBgColor ||
              (isDark ? "rgba(10, 12, 16, 0.74)" : "rgba(255, 255, 255, 0.78)");
        const pillIsDark = isDarkSurfaceColor(bg, isDark);
        const prefixFill = pillIsDark ? "#e2e8f0" : "#1e293b";
        const sepFill = pillIsDark
          ? isDark
            ? mutedColor
            : "#94a3b8"
          : isDark
            ? "#64748b"
            : mutedColor;
        const confluenceBoost = (seg.confluenceCount ?? 1) > 1 ? 4 : 0;
        const baseSegPriority =
          seg.kind === "liquidity" ? LABEL_PRIORITY.liquidity : LABEL_PRIORITY.structure;
        const labelPriority = isPosSeg
          ? LABEL_PRIORITY.execution
          : isAnalysisRail
            ? Math.round(baseSegPriority - 8 + segProx * 8 + confluenceBoost)
            : baseSegPriority;
        const isDimAnalysisLabel = isAnalysisRail && segProx < 0.45;
        const badgeAlpha = segProx < 0.7
          ? (isDark ? 0.35 + 0.65 * (segProx / 0.7) : 0.82 + 0.18 * (segProx / 0.7))
          : 1;
        submitLabel(ctx, labelRect, labelPriority, (c) => {
          c.save();
          if (badgeAlpha < 0.99) {
            c.globalAlpha = badgeAlpha;
          }
          if (!isDimAnalysisLabel || !isDark) {
            c.fillStyle = bg;
            c.beginPath();
            safeRoundRect(c, bx, by, Math.ceil(bw), bh, LABEL_RADIUS);
            c.fill();
            if (typeof c.createLinearGradient === "function") {
              const sheenGrad = c.createLinearGradient(bx, by, bx, by + bh);
              if (sheenGrad && typeof sheenGrad.addColorStop === "function") {
                sheenGrad.addColorStop(
                  0,
                  pillIsDark ? "rgba(255, 255, 255, 0.08)" : "rgba(255, 255, 255, 0.24)",
                );
                sheenGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
                c.fillStyle = sheenGrad;
                c.fill();
              }
            }
            if (borderColor) {
              c.strokeStyle = borderColor;
              c.lineWidth = 1;
              c.stroke();
            }
          }
          c.font = segLabelFont;
          c.textBaseline = "middle";
          const textY = Math.round(by + bh / 2);
          if (segPrefix && segSuffix) {
            c.fillStyle = prefixFill;
            c.fillText(segPrefix, bx + 5, textY);
            c.fillStyle = sepFill;
            c.fillText(segSep, Math.round(bx + 5 + wPrefix), textY);
            c.fillStyle = accent;
            c.fillText(segSuffix, Math.round(bx + 5 + wPrefix + wSep), textY);
          } else {
            c.fillStyle = accent;
            c.fillText(segText, bx + 5, textY);
          }
          c.restore();
        }, placementOpts);
      }
    } else if (
      seg.inlineTag &&
      !isClusterSuppressed &&
      !fastPass &&
      isHorizontalSeg &&
      x2 - x1 >= 36 &&
      x1 < plotWidth - 28 &&
      x2 > 28 &&
      y1 >= 10 &&
      y1 <= mainPlotHeight - 10
    ) {
      const tagText = seg.inlineTag;
      const tagW = Math.ceil(measureTextWidthCached(ctx, tagText, segLabelFont)) + 6;
      const tagH = 13;
      const visLeft = Math.max(0, x1);
      const visRight = Math.min(plotWidth, x2);
      if (visRight - visLeft >= Math.max(36, tagW + 8)) {
        const tagX = Math.round(Math.min(plotWidth - tagW - 4, visLeft + 4));
        const tagY = y1 - tagH - 1 >= 2 ? Math.round(y1 - tagH - 1) : Math.round(y1 + 2);
        const isDark = theme ? theme.isDark !== false : true;
        const tagColor = seg.labelColor || seg.color;
        const tagBg = isDark ? "rgba(10, 12, 16, 0.72)" : "rgba(255, 255, 255, 0.78)";
        const tagAlpha = Math.max(0.75, Math.min(0.96, baseOpacity + 0.35));

        submitLabel(
          ctx,
          { x: tagX, y: tagY, w: tagW, h: tagH },
          LABEL_PRIORITY.session,
          (c) => {
            c.save();
            c.globalAlpha = tagAlpha;
            c.fillStyle = tagBg;
            c.beginPath();
            safeRoundRect(c, tagX, tagY, tagW, tagH, 3);
            c.fill();
            c.font = segLabelFont;
            c.textBaseline = "middle";
            c.fillStyle = tagColor;
            c.fillText(tagText, tagX + 3, Math.round(tagY + tagH / 2));
            c.restore();
          },
        );
      }
    }
  }

  for (const batch of batchedStrokes.values()) {
    ctx.save();
    ctx.globalAlpha = batch.alpha;
    ctx.strokeStyle = batch.strokeStyle;
    ctx.lineWidth = batch.lineWidth;
    ctx.setLineDash(batch.dash);
    ctx.beginPath();
    const coords = batch.coords;
    for (let i = 0; i < coords.length; i += 4) {
      ctx.moveTo(coords[i]!, coords[i + 1]!);
      ctx.lineTo(coords[i + 2]!, coords[i + 3]!);
    }
    ctx.stroke();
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

    for (let i = startIdx; i <= endIdx; i++) {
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
        ctx.fillRect(4, shiftedY - 14, Math.ceil(textWidth + 6), 13);
        ctx.fillStyle = item.color;
        ctx.fillText(item.title, 7, shiftedY - 4);
        lastLabelY = shiftedY;
      } else {
        // Ẩn nhãn chỉ báo phụ bị va chạm
        continue;
      }
    } else {
      const iy = Math.round(item.y);
      const textWidth = measureTextWidthCached(ctx, item.title, lvlLabelFont);
      ctx.fillStyle = labelPillBg;
      ctx.fillRect(4, iy - 14, Math.ceil(textWidth + 6), 13);
      ctx.fillStyle = item.color;
      ctx.fillText(item.title, 7, iy - 4);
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
  if (m.kind === "playbook") return 75;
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

  for (let i = 0; i < markers.length; i++) {
    const m = markers[i]!;
    if (isZoomedOut && m.kind === "history" && !m.text) continue;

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
    const isHistory = m.kind === "history";
    const scale = isHistory ? 0.82 : 1;

    ctx.save();
    if (isHistory) {
      ctx.globalAlpha = 0.65;
    }
    ctx.fillStyle = m.color;
    ctx.strokeStyle = isDark ? "rgba(0, 0, 0, 0.85)" : "rgba(255, 255, 255, 0.95)";
    ctx.lineWidth = 1;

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
      const markerFont = getScaledFont(10, 600, theme?.textScale);
      ctx.font = markerFont;
      const textWidth = Math.ceil(measureTextWidthCached(ctx, m.text, markerFont));
      const textHeight = Math.round(13 * (theme?.textScale && theme.textScale > 1 ? theme.textScale : 1));
      const ix = Math.round(x);
      const textY = Math.round(m.position === "aboveBar" ? y - 13 : y + 13);
      const boxX = ix - Math.floor(textWidth / 2) - 4;
      const boxY = textY - textHeight / 2;
      const boxW = textWidth + 8;
      const labelText = m.text;
      const labelColor = m.color;
      const bgFill = isDark ? "rgba(8, 10, 14, 0.72)" : "rgba(255, 255, 255, 0.90)";
      const isLiveSweep = labelText.includes("...");
      const borderStroke = isLiveSweep ? colorToRgba(m.color, isDark ? 0.45 : 0.7) : null;

      submitLabel(
        ctx,
        { x: boxX, y: boxY, w: boxW, h: textHeight },
        LABEL_PRIORITY.swing,
        (c) => {
          c.save();
          c.font = markerFont;
          c.textAlign = "center";
          c.textBaseline = "middle";
          c.fillStyle = bgFill;
          c.beginPath();
          safeRoundRect(c, boxX, boxY, boxW, textHeight, 3);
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

        for (let i = startIdx; i <= endIdx; i++) {
          const pt = s.data[i];
          if (!pt || !Number.isFinite(pt.value) || !Number.isFinite(pt.time)) {
            started = false;
            continue;
          }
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
      ctx.font = `700 11px ${LABEL_FONT_FAMILY}`;
      ctx.fillStyle = theme.textMuted;
      ctx.fillText(pane.label, 6, Math.round(top + 14));
    }

    ctx.restore();
  }
}

export const LINE_CHART_LOD_SPACING_PX = 2.6;

export function shouldRenderZoomedOutLineChart(candleSpacing: number): boolean {
  return Number.isFinite(candleSpacing) && candleSpacing > 0 && candleSpacing < LINE_CHART_LOD_SPACING_PX;
}

/**
 * Zoomed-out LOD price line + subtle area gradient when candlesticks become < 2.6px wide.
 * Preserves local close extrema per pixel column when thousands of bars are in view.
 */
export function renderZoomedOutLineChart(
  ctx: CanvasRenderingContext2D,
  candleData: Float32Array,
  candleCount: number,
  viewport: ViewportState,
  theme: AuroraTheme,
  mainPlotHeight: number,
  options?: { fastPass?: boolean },
): void {
  if (candleCount === 0) return;
  const { plotWidth } = viewport.dimensions;
  const { logicalRange, priceRange } = viewport;
  const startIdx = Math.max(0, Math.floor(logicalRange.from) - 2);
  const endIdx = Math.min(candleCount - 1, Math.ceil(logicalRange.to) + 2);
  if (startIdx > endIdx) return;

  const visibleCount = endIdx - startIdx + 1;
  const maxVertices = Math.max(200, Math.ceil(plotWidth * 2));
  const points: Array<{ x: number; y: number; close: number; open: number }> = [];

  if (visibleCount <= maxVertices) {
    for (let i = startIdx; i <= endIdx; i++) {
      const offset = i * 8;
      const open = candleData[offset + 2]!;
      const close = candleData[offset + 5]!;
      if (!Number.isFinite(close) || close <= 0) continue;
      const x = logicalToScreenX(i, logicalRange, plotWidth);
      const y = priceToScreenY(close, priceRange, mainPlotHeight);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      points.push({ x, y, close, open });
    }
  } else {
    // Downsample per half-pixel column keeping min & max y to preserve price spikes
    const bucketPx = 0.5;
    let curBucket = -Infinity;
    let minPt: { x: number; y: number; close: number; open: number; i: number } | null = null;
    let maxPt: { x: number; y: number; close: number; open: number; i: number } | null = null;

    const flushBucket = () => {
      if (!minPt || !maxPt) return;
      if (minPt === maxPt) {
        points.push(minPt);
      } else if (minPt.i <= maxPt.i) {
        points.push(minPt, maxPt);
      } else {
        points.push(maxPt, minPt);
      }
      minPt = null;
      maxPt = null;
    };

    for (let i = startIdx; i <= endIdx; i++) {
      const offset = i * 8;
      const open = candleData[offset + 2]!;
      const close = candleData[offset + 5]!;
      if (!Number.isFinite(close) || close <= 0) continue;
      const x = logicalToScreenX(i, logicalRange, plotWidth);
      const y = priceToScreenY(close, priceRange, mainPlotHeight);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;

      const bucket = Math.floor(x / bucketPx);
      if (bucket !== curBucket) {
        flushBucket();
        curBucket = bucket;
      }
      const pt = { x, y, close, open, i };
      if (!minPt || y < minPt.y) minPt = pt;
      if (!maxPt || y > maxPt.y) maxPt = pt;
    }
    flushBucket();
  }

  if (points.length === 0) return;

  const isDark = theme ? theme.isDark !== false : true;
  const strokeColor = theme?.text || (isDark ? "#f8fafc" : "#0f172a");

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, plotWidth, mainPlotHeight);
  ctx.clip();

  // Subtle area gradient beneath the price line
  if (!options?.fastPass && points.length >= 2 && typeof ctx.createLinearGradient === "function") {
    let minY = Infinity;
    for (const p of points) {
      if (p.y < minY) minY = p.y;
    }
    const topY = Math.max(0, minY);
    const areaGrad = ctx.createLinearGradient(0, topY, 0, mainPlotHeight);
    areaGrad.addColorStop(0, colorToRgba(strokeColor, isDark ? 0.1 : 0.08));
    areaGrad.addColorStop(1, colorToRgba(strokeColor, 0));

    ctx.beginPath();
    ctx.moveTo(points[0]!.x, mainPlotHeight);
    for (const p of points) {
      ctx.lineTo(p.x, p.y);
    }
    ctx.lineTo(points[points.length - 1]!.x, mainPlotHeight);
    ctx.closePath();
    ctx.fillStyle = areaGrad;
    ctx.fill();
  }

  // Crisp 1.5px price line
  ctx.beginPath();
  ctx.moveTo(points[0]!.x, points[0]!.y);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i]!.x, points[i]!.y);
  }
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 1.5;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.stroke();

  // Subtle endpoint dot on the final visible bar
  const lastPt = points[points.length - 1]!;
  if (lastPt.x >= 0 && lastPt.x <= plotWidth) {
    const dotColor = lastPt.close >= lastPt.open ? (theme?.bull || "#00d67d") : (theme?.bear || "#ff4660");
    ctx.fillStyle = dotColor;
    ctx.beginPath();
    ctx.arc(lastPt.x, lastPt.y, 2.75, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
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
  const effDpr = Math.max(1, viewport.dimensions.dpr || 1);
  const barSpacing = calculateBarSpacing(logicalRange, plotWidth);
  const minBodyPx = Math.max(1, Math.round(effDpr));

  for (let i = startIdx; i <= endIdx; i++) {
    const offset = i * 8;
    const open = candleData[offset + 2]!;
    const high = candleData[offset + 3]!;
    const low = candleData[offset + 4]!;
    const close = candleData[offset + 5]!;
    if (
      !Number.isFinite(open) ||
      !Number.isFinite(high) ||
      !Number.isFinite(low) ||
      !Number.isFinite(close) ||
      open <= 0 ||
      high <= 0 ||
      low <= 0 ||
      close <= 0
    ) {
      continue;
    }
    const isUp = close >= open;

    const x = logicalToScreenX(i, logicalRange, plotWidth);
    const { centerPx, bodyPx, wickPx } = snapCandleHorizontalGeometry(
      x,
      candleWidth,
      1.0,
      barSpacing,
      effDpr,
    );

    const rawYHigh = priceToScreenY(high, priceRange, mainPlotHeight) * effDpr;
    const rawYLow = priceToScreenY(low, priceRange, mainPlotHeight) * effDpr;
    const rawYOpen = priceToScreenY(open, priceRange, mainPlotHeight) * effDpr;
    const rawYClose = priceToScreenY(close, priceRange, mainPlotHeight) * effDpr;

    const rawBodyTop = Math.min(rawYOpen, rawYClose);
    const rawBodyBottom = Math.max(rawYOpen, rawYClose);
    let bodyTopPx = Math.floor(rawBodyTop + 0.5);
    let bodyBottomPx = Math.floor(rawBodyBottom + 0.5);

    if (bodyBottomPx - bodyTopPx < minBodyPx) {
      const midPx = (rawBodyTop + rawBodyBottom) * 0.5;
      if (minBodyPx % 2 === 1) {
        bodyTopPx = Math.floor(midPx);
        bodyBottomPx = bodyTopPx + minBodyPx;
      } else {
        const edgePx = Math.floor(midPx + 0.5);
        bodyTopPx = edgePx - minBodyPx * 0.5;
        bodyBottomPx = edgePx + minBodyPx * 0.5;
      }
    }

    const topWickRaw = Math.min(rawYHigh, rawYLow);
    const botWickRaw = Math.max(rawYHigh, rawYLow);
    let yHighPx = topWickRaw >= rawBodyTop - 1e-3 ? bodyTopPx : Math.floor(topWickRaw + 0.5);
    let yLowPx = botWickRaw <= rawBodyBottom + 1e-3 ? bodyBottomPx : Math.floor(botWickRaw + 0.5);
    if (yLowPx - yHighPx < 1) {
      yLowPx = yHighPx + 1;
    }

    const color = isUp ? theme.bull : theme.bear;
    const wickColor = isUp ? theme.bullWick : theme.bearWick;

    // Wick (fillRect at exact snapped physical pixels so it is always dead-center inside body)
    ctx.fillStyle = wickColor;
    ctx.fillRect(
      (centerPx - wickPx * 0.5) / effDpr,
      yHighPx / effDpr,
      wickPx / effDpr,
      (yLowPx - yHighPx) / effDpr,
    );

    // Body
    const bodyX = (centerPx - bodyPx * 0.5) / effDpr;
    const bodyY = bodyTopPx / effDpr;
    const bodyW = bodyPx / effDpr;
    const bodyH = (bodyBottomPx - bodyTopPx) / effDpr;
    ctx.fillStyle = color;
    ctx.fillRect(bodyX, bodyY, bodyW, bodyH);

    // Optional outline border (e.g. hollow white bull candle with crisp dark outline)
    if ((theme.borderWidth ?? 0) > 0) {
      const borderColor = isUp ? theme.bullBorder : theme.bearBorder;
      if (borderColor) {
        const strokeW = Math.max(1 / effDpr, theme.borderWidth ?? 1);
        const inset = strokeW * 0.5;
        ctx.strokeStyle = borderColor;
        ctx.lineWidth = strokeW;
        ctx.strokeRect(
          bodyX + inset,
          bodyY + inset,
          Math.max(0.5 / effDpr, bodyW - strokeW),
          Math.max(0.5 / effDpr, bodyH - strokeW),
        );
      }
    }
  }

  ctx.restore();
}

export interface RenderedTimelineMarkHit {
  x: number;
  y: number;
  radius: number;
  marks: TimelineMark[];
}

const TIMELINE_GROUP_ORDER: Record<string, number> = {
  news: 0,
  trade: 1,
  prop_reset: 2,
  killzone: 3,
  custom: 4,
};

function resolveTimelineMarkColor(mark: TimelineMark, theme: AuroraTheme): string {
  const isDark = theme ? theme.isDark !== false : true;
  if (mark.group === "news") {
    const impact = String(mark.data?.impact ?? "").toLowerCase();
    if (impact === "high") return theme?.bear || (isDark ? "#ff4660" : "#dc2626");
    if (impact === "medium") return isDark ? "#f59e0b" : "#d97706";
    if (impact === "low") return isDark ? "#38bdf8" : "#0284c7";
    return mark.glyph?.color || theme?.bear || (isDark ? "#ff4660" : "#dc2626");
  }
  if (mark.group === "trade") {
    const profitStr = String(mark.data?.profit ?? "");
    if (profitStr.startsWith("-")) return theme?.bear || (isDark ? "#ff4660" : "#dc2626");
    if (profitStr.startsWith("+")) return theme?.bull || (isDark ? "#00d67d" : "#16a34a");
    return mark.glyph?.color || theme?.bull || (isDark ? "#00d67d" : "#16a34a");
  }
  if (mark.group === "prop_reset") {
    return isDark ? "#a855f7" : "#7c3aed";
  }
  return mark.glyph?.color || (isDark ? "#38bdf8" : "#0284c7");
}

/**
 * Vela-style Obsidian Glass Timeline Marks Rail renderer.
 * Draws pinned glyphs (Economic News first, then MT5 executions, then prop resets)
 * on a dedicated telemetry rail above the time axis, with smart auto-clustering.
 */
export function renderTimelineMarks(
  ctx: CanvasRenderingContext2D,
  marks: TimelineMark[],
  viewport: ViewportState,
  times: Float64Array,
  mainPlotHeight: number,
  theme: AuroraTheme,
  options?: { fastPass?: boolean },
): RenderedTimelineMarkHit[] {
  if (!marks || marks.length === 0) return [];
  const fastPass = Boolean(options?.fastPass);
  const { plotWidth } = viewport.dimensions;
  const isDark = theme ? theme.isDark !== false : true;
  const railBg = theme?.background
    ? colorToRgba(theme.background, isDark ? 0.88 : 0.94)
    : isDark
      ? "rgba(0, 0, 0, 0.88)"
      : "rgba(255, 255, 255, 0.94)";
  const pillSurface = theme?.surface
    ? colorToRgba(theme.surface, isDark ? 0.94 : 0.96)
    : isDark
      ? "rgba(10, 10, 12, 0.94)"
      : "rgba(248, 250, 252, 0.96)";
  const railBorder = theme?.border || (isDark ? "rgba(255, 255, 255, 0.08)" : "rgba(203, 213, 225, 0.8)");

  const laneH = 24;
  const laneY = mainPlotHeight - laneH;
  const markY = laneY + laneH / 2;

  ctx.save();
  // 1. Theme-synced telemetry rail backdrop
  ctx.fillStyle = railBg;
  ctx.fillRect(0, laneY, plotWidth, laneH);

  ctx.strokeStyle = railBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, snap(laneY));
  ctx.lineTo(plotWidth, snap(laneY));
  ctx.stroke();

  // 2. Map marks to screen X and filter visible
  type PositionedMark = { mark: TimelineMark; x: number };
  const visible: PositionedMark[] = [];
  for (const m of marks) {
    const timeSec = toUnixSeconds(m.time);
    const logical = timeToLogical(timeSec, times);
    const x = logicalToScreenX(logical, viewport.logicalRange, plotWidth);
    if (x >= -24 && x <= plotWidth + 24) {
      visible.push({ mark: m, x });
    }
  }

  if (visible.length === 0) {
    ctx.restore();
    return [];
  }

  visible.sort((a, b) => {
    if (Math.abs(a.x - b.x) > 0.5) return a.x - b.x;
    const ga = TIMELINE_GROUP_ORDER[a.mark.group ?? "custom"] ?? 4;
    const gb = TIMELINE_GROUP_ORDER[b.mark.group ?? "custom"] ?? 4;
    return ga - gb;
  });

  // 3. Cluster marks that are within 20px
  type Cluster = { x: number; marks: TimelineMark[] };
  const clusters: Cluster[] = [];
  let curCluster: Cluster | null = null;
  const clusterDist = 20;

  for (const item of visible) {
    if (!curCluster) {
      curCluster = { x: item.x, marks: [item.mark] };
    } else if (Math.abs(item.x - curCluster.x) < clusterDist) {
      curCluster.marks.push(item.mark);
      curCluster.x = (curCluster.x + item.x) / 2;
    } else {
      clusters.push(curCluster);
      curCluster = { x: item.x, marks: [item.mark] };
    }
  }
  if (curCluster) clusters.push(curCluster);

  const hitAreas: RenderedTimelineMarkHit[] = [];

  // 4. Render glyphs / badges (News ordered before Trades inside each cluster)
  for (const cl of clusters) {
    cl.marks.sort((a, b) => {
      const ga = TIMELINE_GROUP_ORDER[a.group ?? "custom"] ?? 4;
      const gb = TIMELINE_GROUP_ORDER[b.group ?? "custom"] ?? 4;
      return ga - gb;
    });

    const x = snap(cl.x);
    const count = cl.marks.length;
    const hasNews = cl.marks.some((m) => m.group === "news");
    const leadColor = resolveTimelineMarkColor(cl.marks[0]!, theme);

    // Subtle upward hairline ray from the rail into the candle plot
    ctx.strokeStyle = colorToRgba(leadColor, hasNews ? 0.32 : 0.2);
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 3]);
    ctx.beginPath();
    ctx.moveTo(x, laneY);
    ctx.lineTo(x, Math.max(0, laneY - 14));
    ctx.stroke();
    ctx.setLineDash([]);

    if (count > 1) {
      const hasTrade = cl.marks.some((m) => m.group === "trade");
      const firstTrade = cl.marks.find((m) => m.group === "trade");
      const tradeColor = firstTrade ? resolveTimelineMarkColor(firstTrade, theme) : (theme?.bull || "#00d67d");
      const pillW = 24;
      const pillH = 16;
      const radius = 10;

      if (!fastPass && hasNews && typeof ctx.createRadialGradient === "function") {
        const halo = ctx.createRadialGradient(x, markY, 2, x, markY, 13);
        halo.addColorStop(0, colorToRgba(leadColor, isDark ? 0.24 : 0.18));
        halo.addColorStop(1, colorToRgba(leadColor, 0));
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(x, markY, 13, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = pillSurface;
      ctx.strokeStyle = colorToRgba(hasNews ? leadColor : hasTrade ? tradeColor : (isDark ? "#38bdf8" : "#0284c7"), 0.78);
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      safeRoundRect(ctx, x - pillW / 2, markY - pillH / 2, pillW, pillH, 5);
      ctx.fill();
      ctx.stroke();

      // Micro indicator dots inside cluster pill if both news & trade exist
      if (hasNews && hasTrade) {
        ctx.fillStyle = leadColor;
        ctx.beginPath();
        ctx.arc(x - 6, markY, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = tradeColor;
        ctx.beginPath();
        ctx.arc(x + 6, markY, 2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = theme?.text || (isDark ? "#f8fafc" : "#0f172a");
      ctx.font = `700 11px ${LABEL_FONT_FAMILY}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(count), Math.round(x), Math.round(markY));

      hitAreas.push({ x, y: markY, radius, marks: cl.marks });
    } else {
      const m = cl.marks[0]!;
      const glyph = m.glyph || { shape: "circle", color: "#3b82f6" };
      const color = resolveTimelineMarkColor(m, theme);
      const shape = glyph.shape || "circle";
      const label = glyph.label || (
        m.group === "news" ? "N" :
        m.group === "trade" ? "T" :
        m.group === "prop_reset" ? "R" :
        m.group === "killzone" ? "K" : "•"
      );

      const radius = 8.5;

      // Subtle glow halo for Economic News markers
      if (!fastPass && m.group === "news" && typeof ctx.createRadialGradient === "function") {
        const halo = ctx.createRadialGradient(x, markY, 2, x, markY, 13);
        halo.addColorStop(0, colorToRgba(color, isDark ? 0.28 : 0.18));
        halo.addColorStop(1, colorToRgba(color, 0));
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(x, markY, 13, 0, Math.PI * 2);
        ctx.fill();
      }

      // Unified theme-synced capsule style for Trades, News, and Prop Resets
      const pw = 16;
      const ph = 15;
      ctx.fillStyle = pillSurface;
      ctx.strokeStyle = colorToRgba(color, isDark ? 0.88 : 0.85);
      ctx.lineWidth = 1.25;

      ctx.beginPath();
      if (m.group === "trade" || shape === "square" || shape === "pin") {
        safeRoundRect(ctx, x - pw / 2, markY - ph / 2, pw, ph, 4);
      } else if (shape === "diamond" || m.group === "prop_reset") {
        ctx.moveTo(x, markY - radius);
        ctx.lineTo(x + radius, markY);
        ctx.lineTo(x, markY + radius);
        ctx.lineTo(x - radius, markY);
        ctx.closePath();
      } else {
        ctx.arc(x, markY, radius - 0.5, 0, Math.PI * 2);
      }
      ctx.fill();

      // Subtle semantic inner tint so News & Trades share unified glass depth
      ctx.save();
      ctx.fillStyle = colorToRgba(color, isDark ? 0.14 : 0.1);
      ctx.fill();
      ctx.restore();

      ctx.stroke();

      ctx.fillStyle = color;
      ctx.font = `700 10.5px ${LABEL_FONT_FAMILY}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, Math.round(x), Math.round(markY));

      hitAreas.push({ x, y: markY, radius, marks: [m] });
    }
  }

  ctx.restore();
  return hitAreas;
}
