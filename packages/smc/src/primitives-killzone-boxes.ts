import {
  logicalToScreenX,
  priceToScreenY,
  safeRoundRect,
  snap,
  timeToLogical,
} from "@auroragl/core/spatial-math";
import type { BoxOverlay, ViewportState } from "@auroragl/core/types";
import {
  DASH_DASHED,
  DASH_DOTTED,
  LABEL_FONT_FAMILY,
  LABEL_HEIGHT,
  LABEL_PRIORITY,
  LABEL_RADIUS,
  measureFlatLabel,
  reserveLabelRect,
  submitFlatLabel,
} from "@auroragl/core/label-layer";
import { colorToRgba } from "@auroragl/core/primitives";

export function renderSessionBox(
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
): void {
  const topInset = Math.max(0, Math.round(viewport.priceScale?.topInsetPx ?? 0));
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
      if (xSep < -50 || xSep > plotWidth + 50) return;

      ctx.save();
      if (pass !== "fill") {
        // Đường phân cách thẳng đứng thanh nhã
        ctx.strokeStyle = b.borderColor || "rgba(244, 63, 94, 0.28)";
        ctx.lineWidth = b.borderWidth ?? 1;
        ctx.setLineDash(b.borderStyle === "dashed" ? DASH_DASHED : DASH_DOTTED);
        ctx.beginPath();
        ctx.moveTo(xSep, 0);
        ctx.lineTo(xSep, mainPlotHeight);
        ctx.stroke();
        ctx.setLineDash([]);

        const sessionLabel = b.label !== undefined ? b.label : b.sessionTag;
        if (sessionLabel) {
          const { w: chipW } = measureFlatLabel(ctx, sessionLabel, {});
          const chipX = Math.max(6, Math.min(plotWidth - chipW - 6, xSep - chipW / 2));
          submitFlatLabel(ctx, sessionLabel, chipX, topInset + 6, LABEL_PRIORITY.session, {
            color: b.labelColor || "#F43F5E",
            background: b.labelBgColor ?? null,
          });
        }
      }
      ctx.restore();
      return;
    } else {
      // Chế độ 2: Live Weekend Active Halt Projection
      const barSpacing = plotWidth / Math.max(1, viewport.logicalRange.to - viewport.logicalRange.from);
      const halfBar = barSpacing / 2;
      const xLiveStart = Math.max(0, xLeft + halfBar);
      if (xLiveStart >= plotWidth) return;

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
          ? "MARKET CLOSED · WEEKEND BREAK"
          : "THỊ TRƯỜNG ĐÓNG CỬA · NGHỈ CUỐI TUẦN";
        const title = (b.label || defaultTitle).replace(/^[🔴\s]+/u, "");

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
        const subTitle = reopenStr;

        const isHolidayHalt = Boolean(b.sessionTag?.includes("Holiday"));
        const isDailyHalt = Boolean(b.sessionTag?.includes("Daily"));
        const hudBg = isDark
          ? "rgba(10, 12, 16, 0.88)"
          : "rgba(255, 255, 255, 0.95)";
        const hudBorder = isDark
          ? isHolidayHalt
            ? "rgba(148, 163, 184, 0.42)"
            : isDailyHalt
              ? "rgba(251, 191, 36, 0.42)"
              : "rgba(251, 113, 133, 0.42)"
          : isHolidayHalt
            ? "rgba(100, 116, 139, 0.35)"
            : isDailyHalt
              ? "rgba(180, 83, 9, 0.38)"
              : "rgba(190, 18, 60, 0.35)";
        const hudTitleColor = isDark
          ? isHolidayHalt
            ? "#CBD5E1"
            : isDailyHalt
              ? "#FBBF24"
              : "#FB7185"
          : isHolidayHalt
            ? "#475569"
            : isDailyHalt
              ? "#B45309"
              : "#BE123C";
        const hudSubTitleColor = isDark
          ? "rgba(226, 232, 240, 0.90)"
          : "#334155";

        const isNarrowPlot = plotWidth < 460;
        const titleFont = `600 11px ${LABEL_FONT_FAMILY}`;
        const subTitleFont = `500 ${isNarrowPlot ? 10 : 11}px ${LABEL_FONT_FAMILY}`;

        if (isNarrowPlot) {
          ctx.font = subTitleFont;
          const chipTextW = Math.ceil(ctx.measureText(subTitle).width);
          const chipW = chipTextW + 16;
          const chipH = 22;
          const availW = plotWidth - xLiveStart - 16;
          if (availW >= chipW) {
            const chipX = Math.round(
              Math.max(xLiveStart + 8, Math.min(plotWidth - chipW - 8, xLiveStart + 8)),
            );
            const preferredChipY = topInset > 0 ? topInset + 72 : 16;
            const chipY = Math.round(
              Math.min(Math.max(16, mainPlotHeight - chipH - 8), preferredChipY),
            );
            reserveLabelRect({ x: chipX, y: chipY, w: chipW, h: chipH });
            ctx.fillStyle = hudBg;
            ctx.beginPath();
            safeRoundRect(ctx, chipX, chipY, chipW, chipH, LABEL_RADIUS);
            ctx.fill();
            ctx.strokeStyle = hudBorder;
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.fillStyle = hudSubTitleColor;
            ctx.fillText(subTitle, chipX + 8, chipY + 15);
          }
          ctx.restore();
          return;
        }

        ctx.font = titleFont;
        const tw1 = Math.ceil(ctx.measureText(title).width);
        ctx.font = subTitleFont;
        const tw2 = Math.ceil(ctx.measureText(subTitle).width);
        const hudW = Math.max(220, Math.max(tw1, tw2) + 24);
        const hudH = 46;

        const minHudX = topInset > 0 ? 54 : 12;
        const hudX = Math.round(
          Math.max(
            minHudX,
            Math.min(
              plotWidth - hudW - 16,
              Math.max(xLiveStart + 16, minHudX),
            ),
          ),
        );
        const preferredHudY = topInset > 0 ? topInset + 36 : 16;
        const hudY = Math.round(
          Math.min(Math.max(16, mainPlotHeight - hudH - 8), preferredHudY),
        );
        reserveLabelRect({ x: hudX, y: hudY, w: hudW, h: hudH });

        ctx.fillStyle = hudBg;
        ctx.beginPath();
        safeRoundRect(ctx, hudX, hudY, hudW, hudH, LABEL_RADIUS);
        ctx.fill();
        ctx.strokeStyle = hudBorder;
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.font = titleFont;
        ctx.fillStyle = hudTitleColor;
        ctx.fillText(title, hudX + 12, hudY + 18);

        ctx.font = subTitleFont;
        ctx.fillStyle = hudSubTitleColor;
        ctx.fillText(subTitle, hudX + 12, hudY + 35);
      }
      ctx.restore();
      return;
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
  if (boxWidth <= 0 || xRight < 0 || xLeft > plotWidth) return;
  if (isKillzone && isZoomedOut && boxWidth < 8) return;

  const hasPriceBounds =
    Number.isFinite(b.top) &&
    Number.isFinite(b.bottom) &&
    (isKillzone ? b.top >= b.bottom : b.top > b.bottom);

  let minY = 0;
  let maxY = mainPlotHeight;
  if (hasPriceBounds) {
    const yTop = priceToScreenY(b.top, viewport.priceRange, mainPlotHeight);
    const yBottom = priceToScreenY(b.bottom, viewport.priceRange, mainPlotHeight);
    if (!Number.isFinite(yTop) || !Number.isFinite(yBottom)) return;
    minY = Math.min(yTop, yBottom);
    maxY = Math.max(yTop, yBottom);
    if (maxY - minY < 3) {
      const mid = (minY + maxY) / 2;
      minY = mid - 1.5;
      maxY = mid + 1.5;
    }
    if (maxY < 0 || minY > mainPlotHeight) return;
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
        const ribbonY = topInset > 0 ? topInset + 1 : 2;
        const strokeColor = b.borderColor || "rgba(148, 163, 184, 0.42)";
        const borderScale = 0.25 + 0.75 * sessionProx;
        ctx.fillStyle = colorToRgba(strokeColor, 0.35 + 0.50 * sessionProx);
        ctx.fillRect(visLeft, ribbonY, visW, 3);

        if (xLeft >= 0 && xLeft <= plotWidth) {
          ctx.strokeStyle = colorToRgba(strokeColor, 0.30 * borderScale);
          ctx.lineWidth = 1;
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.moveTo(snap(xLeft), ribbonY);
          ctx.lineTo(snap(xLeft), ribbonY + 9);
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
          submitFlatLabel(ctx, baseLabel, labelX, topInset + 7, LABEL_PRIORITY.session, ribbonStyle);
        }
      }
    }
    ctx.restore();
    return;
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
          const pillBg = isDark
            ? "rgba(10, 12, 16, 0.78)"
            : "rgba(255, 255, 255, 0.90)";
          const labelStyle = {
            color: isSessionDimmed
              ? colorToRgba(b.labelColor || "#94a3b8", 0.48)
              : b.labelColor || (isDark ? "rgba(226, 232, 240, 0.92)" : "#1e293b"),
            background: pillBg,
            font: kzFont,
          };
          const { w: labelW } = measureFlatLabel(ctx, baseLabel, labelStyle);
          const visibleMidX = (visibleLeft + visibleRight) / 2;
          const labelX = Math.max(
            visibleLeft + 2,
            Math.min(visibleRight - labelW - 2, visibleMidX - labelW / 2),
          );
          const aboveY = minY - LABEL_HEIGHT - 2;
          const labelY =
            aboveY >= 2
              ? aboveY
              : Math.max(minY + 2, Math.min(maxY - LABEL_HEIGHT - 2, minY + 2));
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
          submitFlatLabel(ctx, baseLabel, visibleLeft + 6, topInset + 6, LABEL_PRIORITY.session, {
            color: isDark ? "rgba(226, 232, 240, 0.72)" : "rgba(51, 65, 85, 0.85)",
            dot: b.borderColor || b.labelColor || "rgba(148, 163, 184, 0.8)",
            background: b.labelBgColor ?? null,
          });
        }
      }
    }
  }
  ctx.restore();
  return;
}
