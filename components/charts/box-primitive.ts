import type { CanvasRenderingTarget2D } from "fancy-canvas";
import type {
  IChartApi,
  IPrimitivePaneRenderer,
  IPrimitivePaneView,
  ISeriesApi,
  ISeriesPrimitive,
  Logical,
  PrimitivePaneViewZOrder,
  SeriesAttachedParameter,
  SeriesType,
  Time,
  UTCTimestamp,
} from "lightweight-charts";

import type {
  TradingBand,
  TradingBox,
  TradingCandle,
  TradingPolyline,
  TradingSegment,
} from "./trading-chart";

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
) {
  const r = Math.min(radius, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

function drawArrowhead(
  ctx: CanvasRenderingContext2D,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  size = 8,
) {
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

class BoxPaneRenderer implements IPrimitivePaneRenderer {
  private _source: BoxPrimitive;

  constructor(source: BoxPrimitive) {
    this._source = source;
  }

  public draw(target: CanvasRenderingTarget2D): void {
    target.useMediaCoordinateSpace((scope) => {
      this._drawImpl(scope.context, scope.mediaSize.width, scope.mediaSize.height);
    });
  }

  private _drawImpl(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const chart = this._source.chart;
    const series = this._source.series;
    const boxes = this._source.boxes;
    const segments = this._source.segments;
    const polylines = this._source.polylines;
    const bands = this._source.bands;
    const candles = this._source.candles;

    if (!chart || !series) return;
    if (!boxes.length && !segments.length && !polylines.length && !bands.length) return;

    const maxPlotX = width;
    const mainPaneHeight = height;
    const timeScale = chart.timeScale();
    const n = candles.length;
    if (n === 0) return;

    // Estimate bar spacing & half-bar offset for candle boundary alignment
    let barSpacing = 6;
    if (n >= 2) {
      const c0 = timeScale.logicalToCoordinate(0 as Logical);
      const c1 = timeScale.logicalToCoordinate(1 as Logical);
      if (c0 != null && c1 != null) {
        barSpacing = Math.abs(c1 - c0);
      }
    }
    const halfBar = barSpacing > 0 ? barSpacing / 2 : 3;

    // Time-to-candle-logical mapper with historical/future step extrapolation
    const candleStep =
      n >= 2 ? (candles[n - 1]!.time - candles[0]!.time) / (n - 1) : 60;

    const findLogicalForTime = (sec?: number): number | null => {
      if (sec == null || n === 0) return null;
      if (sec < candles[0]!.time && candleStep > 0) {
        return Math.round((sec - candles[0]!.time) / candleStep);
      }
      if (sec > candles[n - 1]!.time && candleStep > 0) {
        return (n - 1) + Math.round((sec - candles[n - 1]!.time) / candleStep);
      }

      let low = 0;
      let high = n - 1;
      while (low <= high) {
        const mid = (low + high) >> 1;
        const t = candles[mid]!.time;
        if (t === sec) return mid;
        if (t < sec) low = mid + 1;
        else high = mid - 1;
      }
      return Math.max(0, high);
    };

    const getX = (barIdx?: number, time?: number): number | null => {
      if (typeof barIdx === "number") {
        const coord = timeScale.logicalToCoordinate(barIdx as Logical);
        if (coord != null) return coord as number;
      }
      if (time != null) {
        const logical = findLogicalForTime(time);
        if (logical != null) {
          const coord = timeScale.logicalToCoordinate(logical as Logical);
          if (coord != null) return coord as number;
        }
        const coord = timeScale.timeToCoordinate(time as UTCTimestamp);
        if (coord != null) return coord as number;
      }
      return null;
    };

    const getY = (price: number): number | null => {
      const coord = series.priceToCoordinate(price);
      return coord != null ? (coord as number) : null;
    };

    ctx.save();
    // Clip strictly to main candle pane area (never bleeds into right price scale or sub-panes)
    ctx.beginPath();
    ctx.rect(0, 0, maxPlotX, mainPaneHeight);
    ctx.clip();

    // ==========================================
    // Lớp 1: Bands / Clouds (linefill)
    // ==========================================
    for (const band of bands) {
      if (!band.upperData?.length || !band.lowerData?.length) continue;

      const upperPts: Array<{ x: number; y: number }> = [];
      for (const pt of band.upperData) {
        const x = getX(undefined, pt.time);
        const y = getY(pt.value);
        if (x != null && y != null) upperPts.push({ x, y });
      }

      const lowerPts: Array<{ x: number; y: number }> = [];
      for (const pt of band.lowerData) {
        const x = getX(undefined, pt.time);
        const y = getY(pt.value);
        if (x != null && y != null) lowerPts.push({ x, y });
      }

      if (upperPts.length >= 2 && lowerPts.length >= 2) {
        ctx.save();
        ctx.fillStyle = band.color;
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

    // ==========================================
    // Lớp 2: Session Killzone Boxes
    // ==========================================
    for (const b of boxes) {
      if (b.kind !== "session") continue;

      let startLogical: number | null = null;
      if (typeof b.startBarIndex === "number") startLogical = b.startBarIndex;
      else if (b.startTime != null) startLogical = findLogicalForTime(b.startTime);

      let x: number | null = null;
      if (startLogical != null) {
        const coord = timeScale.logicalToCoordinate(startLogical as Logical);
        if (coord != null) x = (coord as number) - halfBar;
      }
      if (x == null && b.startTime != null) {
        const coord = timeScale.timeToCoordinate(b.startTime as UTCTimestamp);
        if (coord != null) x = (coord as number) - halfBar;
      }
      if (x == null) x = 0;

      let endLogical: number | null = null;
      if (typeof b.endBarIndex === "number") endLogical = b.endBarIndex;
      else if (b.endTime != null) endLogical = findLogicalForTime(b.endTime);

      let xEnd: number | null = null;
      if (endLogical != null) {
        const coord = timeScale.logicalToCoordinate(endLogical as Logical);
        if (coord != null) xEnd = (coord as number) + halfBar;
      }
      if (xEnd == null && b.endTime != null) {
        const coord = timeScale.timeToCoordinate(b.endTime as UTCTimestamp);
        if (coord != null) xEnd = (coord as number) + halfBar;
      }
      if (b.extendRight || xEnd == null) xEnd = maxPlotX;

      if (xEnd < x) {
        const temp = x;
        x = xEnd;
        xEnd = temp;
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
          // ==========================================
          // Chế độ 1: Historical Weekly Separator (1 đường đứng nét đứt, không che nến)
          // ==========================================
          const xSep = (x + xEnd) / 2;
          if (xSep < -50 || xSep > maxPlotX + 50) continue;

          ctx.save();
          // Vertical boundary line
          ctx.strokeStyle = b.borderColor || "rgba(244, 63, 94, 0.4)";
          ctx.lineWidth = b.borderWidth || 1;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(xSep + 0.5, 0);
          ctx.lineTo(xSep + 0.5, mainPaneHeight);
          ctx.stroke();
          ctx.setLineDash([]);

          // Top session chip
          const sessionLabel = b.label || b.sessionTag;
          if (sessionLabel) {
            ctx.font = "600 9px ui-monospace, SFMono-Regular, Menlo, monospace";
            const tw = ctx.measureText(sessionLabel).width;
            const chipW = tw + 14;
            const chipH = 18;
            const chipX = Math.max(6, Math.min(maxPlotX - chipW - 6, xSep - chipW / 2));
            const chipY = 6;

            ctx.fillStyle = b.labelBgColor || "rgba(15, 23, 42, 0.9)";
            drawRoundedRect(ctx, chipX, chipY, chipW, chipH, 4);
            ctx.fill();

            ctx.strokeStyle = b.borderColor || "rgba(244, 63, 94, 0.5)";
            ctx.lineWidth = 1;
            ctx.stroke();

            ctx.fillStyle = b.labelColor || "#F43F5E";
            ctx.fillText(sessionLabel, chipX + 7, chipY + 12.5);
          }
          ctx.restore();
          continue;
        } else {
          // ==========================================
          // Chế độ 2: Live Weekend Active Halt Projection (Bắt đầu sau nến cuối cùng)
          // ==========================================
          let coordStart: number | null = null;
          if (startLogical != null) {
            const c = timeScale.logicalToCoordinate(startLogical as Logical);
            if (c != null) coordStart = c as number;
          }
          const xLiveStart = coordStart != null ? coordStart + halfBar : Math.max(0, x + 2 * halfBar);
          if (xLiveStart >= maxPlotX) continue;

          ctx.save();
          // Gradient tương lai mờ dần sang phải
          const grad = ctx.createLinearGradient(xLiveStart, 0, maxPlotX, 0);
          grad.addColorStop(0, "rgba(244, 63, 94, 0.08)");
          grad.addColorStop(1, "rgba(244, 63, 94, 0.015)");
          ctx.fillStyle = grad;
          ctx.fillRect(xLiveStart, 0, maxPlotX - xLiveStart, mainPaneHeight);

          // Đường ranh giới đóng cửa tại xLiveStart
          ctx.strokeStyle = b.borderColor || "rgba(244, 63, 94, 0.6)";
          ctx.lineWidth = b.borderWidth || 1.5;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(xLiveStart + 0.5, 0);
          ctx.lineTo(xLiveStart + 0.5, mainPaneHeight);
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

          ctx.font = "bold 10px ui-monospace, SFMono-Regular, Menlo, monospace";
          const tw1 = ctx.measureText(title).width;
          ctx.font = "9px ui-monospace, SFMono-Regular, Menlo, monospace";
          const tw2 = ctx.measureText(subTitle).width;
          const hudW = Math.max(220, Math.max(tw1, tw2) + 24);
          const hudH = 46;

          const hudX = Math.min(
            maxPlotX - hudW - 16,
            Math.max(xLiveStart + 16, 16),
          );
          const hudY = 16;

          ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
          drawRoundedRect(ctx, hudX, hudY, hudW, hudH, 6);
          ctx.fill();

          ctx.strokeStyle = b.borderColor || "rgba(244, 63, 94, 0.45)";
          ctx.lineWidth = 1;
          ctx.stroke();

          // Line 1: Tiêu đề trạng thái
          ctx.font = "bold 10px ui-monospace, SFMono-Regular, Menlo, monospace";
          ctx.fillStyle = b.labelColor || "#F43F5E";
          ctx.fillText(title, hudX + 12, hudY + 19);

          // Line 2: Đếm ngược / thời gian mở lại
          ctx.font = "9px ui-monospace, SFMono-Regular, Menlo, monospace";
          ctx.fillStyle = "rgba(226, 232, 240, 0.85)";
          ctx.fillText(subTitle, hudX + 12, hudY + 36);

          ctx.restore();
          continue;
        }
      }

      const boxW = Math.max(2, xEnd - x);
      if (boxW <= 0 || xEnd < 0 || x > maxPlotX) continue;

      ctx.save();
      // Translucent session backdrop
      ctx.fillStyle = b.color || "rgba(56, 189, 248, 0.04)";
      ctx.fillRect(x, 0, boxW, mainPaneHeight);

      // Vertical session boundary dividers
      ctx.strokeStyle = b.borderColor || "rgba(148, 163, 184, 0.25)";
      ctx.lineWidth = b.borderWidth || 1;
      const dash = b.borderStyle === "dashed" ? [4, 3] : b.borderStyle === "dotted" ? [2, 2] : [];
      ctx.setLineDash(dash);

      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, mainPaneHeight);
      ctx.moveTo(xEnd - 0.5, 0);
      ctx.lineTo(xEnd - 0.5, mainPaneHeight);
      ctx.stroke();
      ctx.setLineDash([]);

      // Top session chip
      const sessionLabel = b.sessionTag || b.label;
      if (sessionLabel) {
        const visibleLeft = Math.max(0, x);
        const visibleRight = Math.min(maxPlotX, xEnd);
        if (visibleRight - visibleLeft > 36) {
          ctx.font = "600 9px ui-monospace, SFMono-Regular, Menlo, monospace";
          const tw = ctx.measureText(sessionLabel).width;
          const chipW = tw + 12;
          const chipX = visibleLeft + 6;
          const chipY = 6;
          const chipH = 16;

          ctx.fillStyle = b.labelBgColor || "rgba(15, 23, 42, 0.85)";
          drawRoundedRect(ctx, chipX, chipY, chipW, chipH, 3);
          ctx.fill();

          ctx.strokeStyle = b.borderColor || "rgba(148, 163, 184, 0.45)";
          ctx.lineWidth = 1;
          ctx.stroke();

          ctx.fillStyle = b.labelColor || "#ffffff";
          ctx.fillText(sessionLabel, chipX + 6, chipY + 11.5);
        }
      }
      ctx.restore();
    }
    // ==========================================
    // Lớp 3: Price Action Boxes & Fibonacci Bands
    // ==========================================
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i]!;
      if (b.kind === "session") continue;

      // Handle Risk/Reward Long/Short overlay tool
      if (b.riskReward) {
        const rr = b.riskReward;
        const yEntry = getY(rr.entry);
        const yTarget = getY(rr.target);
        const yStop = getY(rr.stop);

        if (yEntry != null && yTarget != null && yStop != null) {
          let startLogical: number | null = null;
          if (typeof b.startBarIndex === "number") startLogical = b.startBarIndex;
          else if (b.startTime != null) startLogical = findLogicalForTime(b.startTime);
          let x: number | null = null;
          if (startLogical != null) {
            const coord = timeScale.logicalToCoordinate(startLogical as Logical);
            if (coord != null) x = coord as number;
          }
          if (x == null && b.startTime != null) {
            const coord = timeScale.timeToCoordinate(b.startTime as UTCTimestamp);
            if (coord != null) x = coord as number;
          }
          if (x == null) x = 0;

          let endLogical: number | null = null;
          if (typeof b.endBarIndex === "number") endLogical = b.endBarIndex;
          else if (b.endTime != null) endLogical = findLogicalForTime(b.endTime);
          let xEnd: number | null = null;
          if (endLogical != null) {
            const coord = timeScale.logicalToCoordinate(endLogical as Logical);
            if (coord != null) xEnd = coord as number;
          }
          if (xEnd == null && b.endTime != null) {
            const coord = timeScale.timeToCoordinate(b.endTime as UTCTimestamp);
            if (coord != null) xEnd = coord as number;
          }
          if (xEnd == null) xEnd = maxPlotX;
          const boxW = Math.max(20, xEnd - x);

          ctx.save();
          // Target box (Green)
          const targetMinY = Math.min(yEntry, yTarget);
          const targetH = Math.abs(yTarget - yEntry);
          ctx.fillStyle = "rgba(16, 185, 129, 0.15)";
          ctx.fillRect(x, targetMinY, boxW, targetH);
          ctx.strokeStyle = "rgba(16, 185, 129, 0.6)";
          ctx.strokeRect(x, targetMinY, boxW, targetH);

          // Stop box (Red)
          const stopMinY = Math.min(yEntry, yStop);
          const stopH = Math.abs(yStop - yEntry);
          ctx.fillStyle = "rgba(239, 68, 68, 0.15)";
          ctx.fillRect(x, stopMinY, boxW, stopH);
          ctx.strokeStyle = "rgba(239, 68, 68, 0.6)";
          ctx.strokeRect(x, stopMinY, boxW, stopH);

          // Entry line
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(x, yEntry);
          ctx.lineTo(x + boxW, yEntry);
          ctx.stroke();

          // R:R Pill badge
          const rrText = `R:R 1:${rr.ratio.toFixed(2)}${rr.pipsGain != null ? ` (+${rr.pipsGain.toFixed(0)}p)` : ""}`;
          ctx.font = "bold 9px ui-monospace, SFMono-Regular, monospace";
          const tw = ctx.measureText(rrText).width;
          const badgeX = Math.min(maxPlotX - tw - 12, x + boxW - tw - 8);
          const badgeY = yEntry - 8;
          ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
          drawRoundedRect(ctx, badgeX, badgeY, tw + 8, 16, 3);
          ctx.fill();
          ctx.strokeStyle = "#10b981";
          ctx.stroke();
          ctx.fillStyle = "#ffffff";
          ctx.fillText(rrText, badgeX + 4, badgeY + 11.5);
          ctx.restore();
          continue;
        }
      }

      const yTop = series.priceToCoordinate(b.top);
      const yBottom = series.priceToCoordinate(b.bottom);
      if (yTop == null || yBottom == null) continue;

      let rawMinY = Math.min(yTop, yBottom);
      let rawMaxY = Math.max(yTop, yBottom);
      const MIN_BOX_H = 3;
      if (rawMaxY - rawMinY < MIN_BOX_H) {
        const mid = (rawMinY + rawMaxY) / 2;
        rawMinY = mid - MIN_BOX_H / 2;
        rawMaxY = mid + MIN_BOX_H / 2;
      }
      const boxH = rawMaxY - rawMinY;

      if (rawMaxY < 0 || rawMinY > mainPaneHeight) continue;

      // 1. Resolve start X coordinate
      let startLogical: number | null = null;
      if (typeof b.startBarIndex === "number") {
        startLogical = b.startBarIndex;
      } else if (b.startTime != null) {
        startLogical = findLogicalForTime(b.startTime);
      }

      let x: number | null = null;
      if (startLogical != null) {
        const coord = timeScale.logicalToCoordinate(startLogical as Logical);
        if (coord != null) x = (coord as number) - halfBar;
      }
      if (x == null && b.startTime != null) {
        const coord = timeScale.timeToCoordinate(b.startTime as UTCTimestamp);
        if (coord != null) x = (coord as number) - halfBar;
      }
      if (x == null) x = 0;
      if (b.extendLeft) x = 0;

      // 2. Resolve end X coordinate
      let endLogical: number | null = null;
      if (typeof b.endBarIndex === "number") {
        endLogical = b.endBarIndex;
      } else if (b.endTime != null) {
        endLogical = findLogicalForTime(b.endTime);
      }

      let xEnd: number | null = null;
      if (endLogical != null) {
        const coord = timeScale.logicalToCoordinate(endLogical as Logical);
        if (coord != null) xEnd = (coord as number) + halfBar;
      }
      if (xEnd == null && b.endTime != null) {
        const coord = timeScale.timeToCoordinate(b.endTime as UTCTimestamp);
        if (coord != null) xEnd = (coord as number) + halfBar;
      }

      const isOpenEnded = b.extendRight !== false && b.endBarIndex == null && b.endTime == null;

      if (xEnd == null) {
        if (b.extendRight === false) {
          const endLogicalFallback = n - 1 + (this._source.extraRightBars || 0);
          const coord = timeScale.logicalToCoordinate(endLogicalFallback as Logical);
          xEnd = coord != null ? (coord as number) + halfBar : maxPlotX;
        } else {
          xEnd = maxPlotX + 30;
        }
      }

      if (xEnd < x) {
        const temp = x;
        x = xEnd;
        xEnd = temp;
      }

      const boxW = xEnd - x;
      if (boxW <= 0) continue;
      if (xEnd < 0 || x > maxPlotX) continue;

      // Draw box fill with subtle vertical glass gradient
      if (b.glassStyle !== false && boxH > 4) {
        const alphaMatch = b.color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
        if (alphaMatch) {
          const r = alphaMatch[1], g = alphaMatch[2], bl = alphaMatch[3];
          const a = parseFloat(alphaMatch[4] ?? "1");
          const aTop    = Math.min(1, a * 2.2);
          const aMid    = a;
          const aBottom = Math.max(0, a * 0.5);
          const grad = ctx.createLinearGradient(0, rawMinY, 0, rawMaxY);
          grad.addColorStop(0,   `rgba(${r},${g},${bl},${aTop})`);
          grad.addColorStop(0.5, `rgba(${r},${g},${bl},${aMid})`);
          grad.addColorStop(1,   `rgba(${r},${g},${bl},${aBottom})`);
          ctx.fillStyle = grad;
        } else {
          ctx.fillStyle = b.color;
        }
        ctx.fillRect(x, rawMinY, boxW, boxH);
      } else {
        ctx.fillStyle = b.color;
        ctx.fillRect(x, rawMinY, boxW, boxH);
      }

      // Draw box border — snapped to half-pixels for crisp lines
      if (b.borderColor) {
        const bx = Math.round(x) + 0.5;
        const by = Math.round(rawMinY) + 0.5;
        const bxEnd = Math.round(xEnd) - 0.5;
        const byEnd = Math.round(rawMaxY) - 0.5;
        ctx.strokeStyle = b.borderColor;
        ctx.lineWidth = b.borderWidth || 1;
        const dash = b.borderStyle === "dashed"
          ? [4, 3]
          : b.borderStyle === "dotted"
            ? [2, 2]
            : b.dashed
              ? [4, 3]
              : [];
        ctx.setLineDash(dash);

        if (isOpenEnded) {
          ctx.beginPath();
          ctx.moveTo(bxEnd, by);
          ctx.lineTo(bx, by);
          ctx.lineTo(bx, byEnd);
          ctx.lineTo(bxEnd, byEnd);
          ctx.stroke();
        } else {
          ctx.strokeRect(bx, by, bxEnd - bx, byEnd - by);
        }
        ctx.setLineDash([]);

        // Specular highlight on top edge
        if (b.glassStyle !== false && boxW > 8) {
          ctx.save();
          ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(bxEnd, by);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Internal Fibonacci / OTE / dealing range levels
      if (b.internalLevels && b.internalLevels.length > 0 && boxH >= 8) {
        ctx.save();
        for (const lvl of b.internalLevels) {
          // ratio: 0 is bottom, 1 is top
          const lvlY = Math.round(rawMaxY - boxH * lvl.ratio) + 0.5;
          if (lvlY < rawMinY || lvlY > rawMaxY) continue;

          ctx.strokeStyle = lvl.color || b.borderColor || "rgba(255, 255, 255, 0.5)";
          ctx.lineWidth = 1;
          ctx.setLineDash(lvl.dashed !== false ? [3, 2] : []);
          ctx.beginPath();
          ctx.moveTo(x + 1, lvlY);
          ctx.lineTo(isOpenEnded ? xEnd : xEnd - 1, lvlY);
          ctx.stroke();

          if (lvl.label) {
            const visibleLeft = Math.max(0, x);
            const visibleRight = Math.min(maxPlotX, xEnd);
            if (visibleRight - visibleLeft > 36 && lvlY >= 14 && lvlY <= mainPaneHeight - 6) {
              ctx.font = "500 8.5px ui-monospace, SFMono-Regular, Menlo, monospace";
              ctx.fillStyle = lvl.color || b.borderColor || "rgba(255, 255, 255, 0.75)";
              ctx.fillText(lvl.label, visibleLeft + 4, lvlY - 3);
            }
          }
        }
        ctx.restore();
      } else if (b.midline && boxH >= 8) {
        // Fallback legacy midline
        const midY = Math.round((rawMinY + rawMaxY) / 2) + 0.5;
        const mColor = b.midlineColor || b.borderColor || "rgba(255, 255, 255, 0.65)";
        ctx.save();
        ctx.strokeStyle = mColor;
        ctx.globalAlpha = 0.75;
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(x + 1, midY);
        ctx.lineTo(isOpenEnded ? xEnd : xEnd - 1, midY);
        ctx.stroke();
        ctx.restore();

        if (b.midlineLabel) {
          const visibleLeft = Math.max(0, x);
          const visibleRight = Math.min(maxPlotX, xEnd);
          if (visibleRight - visibleLeft > 36 && midY >= 14 && midY <= mainPaneHeight - 6) {
            ctx.save();
            ctx.font = "500 8.5px ui-monospace, SFMono-Regular, Menlo, monospace";
            ctx.fillStyle = mColor;
            ctx.fillText(b.midlineLabel, visibleLeft + 4, midY - 3);
            ctx.restore();
          }
        }
      }

      // Draw box label - dynamically positioned with labelAlign
      if (b.label) {
        const visibleLeft = Math.max(0, x);
        const visibleRight = Math.min(maxPlotX, xEnd);
        const visibleWidth = visibleRight - visibleLeft;

        if (visibleWidth > 35 && rawMinY + 12 <= mainPaneHeight && rawMaxY >= 10) {
          ctx.save();
          ctx.font = "600 8.5px ui-monospace, SFMono-Regular, Menlo, monospace";
          const tw = ctx.measureText(b.label).width;

          let lx = visibleLeft + 4;
          let ly = Math.min(
            mainPaneHeight - 4,
            Math.max(13, rawMinY + Math.min(13, Math.max(10, boxH / 2 + 3))),
          );

          if (b.labelAlign === "top-left") {
            lx = visibleLeft + 4;
            ly = Math.max(12, rawMinY + 11);
          } else if (b.labelAlign === "top-center") {
            lx = Math.max(visibleLeft + 4, (visibleLeft + visibleRight - tw) / 2);
            ly = Math.max(12, rawMinY + 11);
          } else if (b.labelAlign === "top-right") {
            lx = Math.max(visibleLeft + 4, visibleRight - tw - 4);
            ly = Math.max(12, rawMinY + 11);
          } else if (b.labelAlign === "bottom-left") {
            lx = visibleLeft + 4;
            ly = Math.min(mainPaneHeight - 4, rawMaxY - 4);
          } else if (b.labelAlign === "bottom-center") {
            lx = Math.max(visibleLeft + 4, (visibleLeft + visibleRight - tw) / 2);
            ly = Math.min(mainPaneHeight - 4, rawMaxY - 4);
          } else if (b.labelAlign === "bottom-right") {
            lx = Math.max(visibleLeft + 4, visibleRight - tw - 4);
            ly = Math.min(mainPaneHeight - 4, rawMaxY - 4);
          } else if (b.labelAlign === "center") {
            lx = Math.max(visibleLeft + 4, (visibleLeft + visibleRight - tw) / 2);
            ly = Math.max(12, (rawMinY + rawMaxY) / 2 + 3);
          }

          if (b.labelBgColor) {
            ctx.fillStyle = b.labelBgColor;
            drawRoundedRect(ctx, lx - 2, ly - 9, tw + 4, 12, 2);
            ctx.fill();
          }

          ctx.fillStyle = b.labelColor || b.borderColor || "#f59e0b";
          ctx.fillText(b.label, lx, ly);
          ctx.restore();
        }
      }
    }

    // ==========================================
    // Lớp 4: Polylines (Zigzag Market Swings)
    // ==========================================
    for (const poly of polylines) {
      if (!poly.points || poly.points.length < 2) continue;

      const screenPts: Array<{
        x: number;
        y: number;
        label?: string;
        labelPosition?: "above" | "below";
      }> = [];

      for (const pt of poly.points) {
        const x = getX(pt.x, pt.time);
        const y = getY(pt.price);
        if (x != null && y != null) {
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
      // Optional polyline fill (for channels or patterns)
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

      // Stroke polyline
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
        if (sp.x < -20 || sp.x > maxPlotX + 20) continue;
        if (sp.y < 0 || sp.y > mainPaneHeight) continue;

        ctx.font = "bold 9px ui-monospace, SFMono-Regular, monospace";
        const tw = ctx.measureText(sp.label).width;
        const bw = tw + 8;
        const bh = 14;
        const bx = sp.x - bw / 2;
        const by = sp.labelPosition === "below" ? sp.y + 6 : sp.y - bh - 6;

        ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
        drawRoundedRect(ctx, bx, by, bw, bh, 3);
        ctx.fill();

        ctx.strokeStyle = poly.color;
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = poly.color;
        ctx.fillText(sp.label, bx + 4, by + 10.5);
      }
      ctx.restore();
    }

    // ==========================================
    // Lớp 5: Segments & Rays & Arrows (BOS / CHoCH / MSS / Liquidity)
    // ==========================================
    for (const seg of segments) {
      let x1 = getX(seg.x1, seg.t1);
      const y1 = getY(seg.y1);
      let x2 = getX(seg.x2, seg.t2);
      const y2 = getY(seg.y2);

      if (x1 == null || y1 == null || x2 == null || y2 == null) continue;

      // Extensions
      if (seg.extend === "right" || seg.extend === "both") {
        if (Math.abs(y2 - y1) < 0.001) {
          x2 = maxPlotX + 20;
        } else {
          const slope = (y2 - y1) / (x2 - x1 || 1);
          const targetX = maxPlotX + 20;
          x2 = targetX;
        }
      }
      if (seg.extend === "left" || seg.extend === "both") {
        if (Math.abs(y2 - y1) < 0.001) {
          x1 = -20;
        } else {
          const slope = (y2 - y1) / (x2 - x1 || 1);
          const targetX = -20;
          x1 = targetX;
        }
      }

      ctx.save();
      ctx.strokeStyle = seg.color;
      ctx.lineWidth = seg.lineWidth || 1.5;
      const dash = seg.lineStyle === "dashed" ? [4, 3] : seg.lineStyle === "dotted" ? [2, 2] : [];
      ctx.setLineDash(dash);

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Endpoint markers
      ctx.fillStyle = seg.color;
      if (seg.endpoint === "arrow_right" || seg.endpoint === "arrow_both") {
        drawArrowhead(ctx, x1, y1, x2, y2, 8);
      }
      if (seg.endpoint === "arrow_left" || seg.endpoint === "arrow_both") {
        drawArrowhead(ctx, x2, y2, x1, y1, 8);
      }
      if (seg.endpoint === "circle") {
        ctx.beginPath();
        ctx.arc(x2, y2, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Label badge
      if (seg.label) {
        ctx.font = "bold 9px ui-monospace, SFMono-Regular, monospace";
        const tw = ctx.measureText(seg.label).width;
        const bw = tw + 10;
        const bh = 16;

        let lx = (x1 + x2) / 2;
        let ly = (y1 + y2) / 2;
        if (seg.labelPosition === "left") {
          lx = x1 + bw / 2 + 4;
          ly = y1;
        } else if (seg.labelPosition === "right") {
          lx = x2 - bw / 2 - 4;
          ly = y2;
        }

        const bx = Math.min(maxPlotX - bw - 4, Math.max(4, lx - bw / 2));
        const by = Math.min(mainPaneHeight - bh - 4, Math.max(4, ly - bh / 2));

        ctx.fillStyle = seg.labelBgColor || "rgba(15, 23, 42, 0.9)";
        drawRoundedRect(ctx, bx, by, bw, bh, 4);
        ctx.fill();

        ctx.strokeStyle = seg.color;
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = seg.labelColor || seg.color;
        ctx.textBaseline = "middle";
        ctx.fillText(seg.label, bx + 5, by + bh / 2 + 0.5);
      }
      ctx.restore();
    }

    ctx.restore();
  }
}

class BoxPaneView implements IPrimitivePaneView {
  private _primitive: BoxPrimitive;
  private _renderer: BoxPaneRenderer;

  constructor(primitive: BoxPrimitive) {
    this._primitive = primitive;
    this._renderer = new BoxPaneRenderer(primitive);
  }

  public zOrder(): PrimitivePaneViewZOrder {
    return "bottom";
  }

  public renderer(): IPrimitivePaneRenderer {
    return this._renderer;
  }
}

export class BoxPrimitive implements ISeriesPrimitive<Time> {
  private _chart: IChartApi | null = null;
  private _series: ISeriesApi<SeriesType> | null = null;
  private _requestUpdate: (() => void) | null = null;
  private _boxes: TradingBox[] = [];
  private _segments: TradingSegment[] = [];
  private _polylines: TradingPolyline[] = [];
  private _bands: TradingBand[] = [];
  private _candles: TradingCandle[] = [];
  private _mainPaneHeight: number = 460;
  private _extraRightBars: number = 0;
  private _paneView: BoxPaneView;

  constructor() {
    this._paneView = new BoxPaneView(this);
  }

  public get chart(): IChartApi | null {
    return this._chart;
  }

  public get series(): ISeriesApi<SeriesType> | null {
    return this._series;
  }

  public get boxes(): TradingBox[] {
    return this._boxes;
  }

  public get segments(): TradingSegment[] {
    return this._segments;
  }

  public get polylines(): TradingPolyline[] {
    return this._polylines;
  }

  public get bands(): TradingBand[] {
    return this._bands;
  }

  public get candles(): TradingCandle[] {
    return this._candles;
  }

  public get mainPaneHeight(): number {
    return this._mainPaneHeight;
  }

  public get extraRightBars(): number {
    return this._extraRightBars;
  }

  public attached(param: SeriesAttachedParameter<Time>): void {
    this._chart = param.chart as unknown as IChartApi;
    this._series = param.series;
    this._requestUpdate = param.requestUpdate;
  }

  public detached(): void {
    this._chart = null;
    this._series = null;
    this._requestUpdate = null;
  }

  public updateData(
    boxes: TradingBox[],
    segments: TradingSegment[] = [],
    polylines: TradingPolyline[] = [],
    bands: TradingBand[] = [],
    candles: TradingCandle[] = [],
    mainPaneHeight: number = 460,
    extraRightBars: number = 0,
  ): void {
    this._boxes = boxes;
    this._segments = segments;
    this._polylines = polylines;
    this._bands = bands;
    this._candles = candles;
    this._mainPaneHeight = mainPaneHeight;
    this._extraRightBars = extraRightBars;
    this._requestUpdate?.();
  }

  public updateAllViews(): void {
    // Called by lightweight-charts when scale/viewport changes
  }

  public paneViews(): readonly IPrimitivePaneView[] {
    return [this._paneView];
  }
}
