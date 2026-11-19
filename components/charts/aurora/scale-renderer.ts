import {
  getNiceTickStep,
  logicalToScreenX,
  logicalToTime,
  priceToScreenY,
  safeRoundRect,
  snap,
} from "./spatial-math";
import { toUnixSeconds } from "@/lib/forex/candle";
import { LABEL_FONT_FAMILY } from "./label-layer";

const SCALE_FONT = `500 10px ${LABEL_FONT_FAMILY}`;
const SCALE_FONT_BOLD = `700 10px ${LABEL_FONT_FAMILY}`;
const SCALE_FONT_SM = `500 10px ${LABEL_FONT_FAMILY}`;

export { snap };
import type {
  AuroraTheme,
  LogicalRange,
  PaneLayout,
  PriceRange,
  TradingLevel,
  TradingPane,
  TradingPriceScaleMode,
  ViewportState,
  CandlePulseState,
} from "./types";

export function formatPrice(price: number, decimals: number): string {
  if (typeof price !== "number" || !Number.isFinite(price)) return "—";
  return price.toFixed(decimals);
}

export function formatScaledPrice(
  price: number,
  decimals: number,
  mode?: TradingPriceScaleMode,
  basePrice?: number,
): string {
  if (typeof price !== "number" || !Number.isFinite(price)) return "—";
  if (mode === "percentage" && basePrice && basePrice > 0) {
    const pct = ((price - basePrice) / basePrice) * 100;
    return `${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%`;
  }
  if (mode === "indexedTo100" && basePrice && basePrice > 0) {
    return ((price / basePrice) * 100).toFixed(2);
  }
  return price.toFixed(decimals);
}

export function formatTime(timestampSec: number, spanSeconds: number): string {
  if (!Number.isFinite(timestampSec) || timestampSec <= 0) return "";
  const sec = toUnixSeconds(timestampSec);
  const d = new Date(sec * 1000);

  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");

  if (spanSeconds < 300 && ss !== "00") {
    return `${hh}:${mi}:${ss}`;
  }
  if (spanSeconds < 86400 * 2) {
    // Within 2 days: show HH:mm
    return `${hh}:${mi}`;
  }
  if (spanSeconds < 86400 * 90) {
    // Within 3 months: show MM-DD HH:mm
    return `${mm}-${dd} ${hh}:${mi}`;
  }
  return `${yyyy}-${mm}-${dd}`;
}

export interface PriceTick {
  price: number;
  y: number;
  text: string;
}

export function generatePriceTicks(
  priceRange: PriceRange,
  plotHeight: number,
  decimals: number,
  targetTicks = 6,
): PriceTick[] {
  const span = priceRange.max - priceRange.min;
  if (span <= 0 || !Number.isFinite(span)) return [];

  const step = getNiceTickStep(span, targetTicks);
  const firstTick = Math.ceil(priceRange.min / step) * step;
  const ticks: PriceTick[] = [];

  for (let p = firstTick; p <= priceRange.max; p += step) {
    const y = priceToScreenY(p, priceRange, plotHeight);
    if (y >= 8 && y <= plotHeight - 8) {
      ticks.push({
        price: p,
        y: Math.floor(y) + 0.5,
        text: formatPrice(p, decimals),
      });
    }
  }

  return ticks;
}

export interface TimeTick {
  logical: number;
  time: number;
  text: string;
}

export function generateTimeTicks(
  logicalRange: LogicalRange,
  times: Float64Array,
  plotWidth: number,
  targetSpacingPx = 80,
): TimeTick[] {
  const spanBars = logicalRange.to - logicalRange.from;
  if (spanBars <= 0 || plotWidth <= 0 || times.length === 0) return [];

  const maxTicks = Math.max(2, Math.floor(plotWidth / targetSpacingPx));
  const rawStep = Math.max(1, Math.round(spanBars / maxTicks));

  const tStart = logicalToTime(logicalRange.from, times);
  const tEnd = logicalToTime(logicalRange.to, times);
  const spanSeconds = Math.abs(tEnd - tStart);

  const startIdx = Math.floor(logicalRange.from / rawStep) * rawStep;
  const ticks: TimeTick[] = [];

  for (let i = startIdx; i <= logicalRange.to; i += rawStep) {
    const time = logicalToTime(i, times);
    ticks.push({
      logical: i,
      time,
      text: formatTime(time, spanSeconds),
    });
  }

  return ticks;
}

export interface PriceScaleRenderOptions {
  skipLivePriceBadge?: boolean;
  skipCrosshairBadge?: boolean;
}

export class ScaleRenderer {
  public renderPriceScale(
    ctx: CanvasRenderingContext2D,
    viewport: ViewportState,
    theme: AuroraTheme,
    decimals: number,
    lastPrice: number | null,
    isLastBull: boolean,
    crosshairPrice: number | null,
    levels?: TradingLevel[],
    countdown?: string,
    pulse?: CandlePulseState,
    options?: PriceScaleRenderOptions,
  ): void {
    const { width, height, priceScaleWidth, plotWidth, plotHeight } =
      viewport.dimensions;
    const isDark = theme.isDark !== false;
    const scaleMode = viewport.priceScale?.mode;
    const basePrice = viewport.basePrice;
    const borderVisible = viewport.priceScale?.borderVisible !== false;

    ctx.save();
    // Background for price scale column
    ctx.fillStyle = theme.scaleBackground;
    ctx.fillRect(plotWidth, 0, priceScaleWidth, height);

    // Left border line
    if (borderVisible) {
      ctx.strokeStyle = viewport.priceScale?.borderColor ?? theme.border;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(Math.floor(plotWidth) + 0.5, 0);
      ctx.lineTo(Math.floor(plotWidth) + 0.5, height);
      ctx.stroke();
    }

    // Price ticks
    const ticks = generatePriceTicks(viewport.priceRange, plotHeight, decimals);
    ctx.font = SCALE_FONT;
    ctx.fillStyle = theme.scaleText;
    ctx.textAlign = "left";
    ctx.strokeStyle = theme.border;

    for (const tick of ticks) {
      // Tick mark
      ctx.beginPath();
      ctx.moveTo(plotWidth, tick.y);
      ctx.lineTo(plotWidth + 4, tick.y);
      ctx.stroke();

      // Text label (percentage / indexed / normal)
      const label =
        scaleMode && scaleMode !== "normal" && scaleMode !== "logarithmic"
          ? formatScaledPrice(tick.price, decimals, scaleMode, basePrice)
          : tick.text;
      ctx.fillText(label, Math.round(plotWidth + 7), Math.floor(tick.y) + 3);
    }

    // Horizontal Level badges (with collision de-clutter and MT5 position priority)
    if (levels && levels.length > 0) {
      interface VisibleScaleLevel {
        lvl: TradingLevel;
        y: number;
        isPosition: boolean;
        distToLast: number;
        showBadge: boolean;
      }
      const visibleScaleLevels: VisibleScaleLevel[] = [];
      const lastPriceY =
        lastPrice != null && Number.isFinite(lastPrice)
          ? priceToScreenY(lastPrice, viewport.priceRange, plotHeight)
          : null;

      for (const lvl of levels) {
        const y = priceToScreenY(lvl.price, viewport.priceRange, plotHeight);
        if (y >= 0 && y <= plotHeight) {
          const isPosition = lvl.title
            ? /^(BUY|SELL|SL|TP)/i.test(lvl.title) || !lvl.dashed
            : false;
          const distToLast =
            lastPrice != null ? Math.abs(lvl.price - lastPrice) : 0;
          visibleScaleLevels.push({
            lvl,
            y,
            isPosition,
            distToLast,
            showBadge: true,
          });
        }
      }

      // Sắp xếp theo Y tăng dần (từ đỉnh xuống đáy màn hình)
      visibleScaleLevels.sort((a, b) => a.y - b.y);

      // De-clutter: Xử lý các mức va chạm (khoảng cách Y < 17px)
      for (let i = 0; i < visibleScaleLevels.length; i++) {
        const curr = visibleScaleLevels[i]!;

        // Nếu va chạm với huy hiệu giá hiện tại (lastPrice) và không phải là vị thế mở
        if (
          !curr.isPosition &&
          lastPriceY != null &&
          Math.abs(curr.y - lastPriceY) < 17
        ) {
          curr.showBadge = false;
        }

        // Kiểm tra va chạm với các mức phía trước trong vòng 17px
        for (let j = 0; j < i; j++) {
          const prev = visibleScaleLevels[j]!;
          if (!prev.showBadge && !prev.isPosition) continue;
          if (Math.abs(curr.y - prev.y) < 17) {
            if (prev.isPosition && !curr.isPosition) {
              curr.showBadge = false;
            } else if (!prev.isPosition && curr.isPosition) {
              prev.showBadge = false;
            } else if (!prev.isPosition && !curr.isPosition) {
              // Cả 2 đều là SMC: giữ mức gần giá hiện tại hơn
              if (curr.distToLast < prev.distToLast) {
                prev.showBadge = false;
              } else {
                curr.showBadge = false;
              }
            }
          }
        }
      }

      // Vẽ các mức cản đã qua lọc chống va chạm
      const ipw = Math.round(plotWidth);
      for (const item of visibleScaleLevels) {
        if (item.showBadge) {
          const iy = Math.round(item.y);
          ctx.font = SCALE_FONT;
          if (item.isPosition) {
            ctx.fillStyle = item.lvl.color;
            ctx.beginPath();
            safeRoundRect(ctx, ipw + 2, iy - 8, priceScaleWidth - 4, 16, 3);
            ctx.fill();

            ctx.fillStyle = "#ffffff";
            ctx.fillText(
              formatScaledPrice(item.lvl.price, decimals, scaleMode, basePrice),
              ipw + 5,
              iy + 4,
            );
          } else {
            // Nền bán trong suốt viền màu chỉ báo (thích ứng Light/Dark theme)
            ctx.fillStyle = isDark ? "rgba(8, 10, 14, 0.88)" : "rgba(255, 255, 255, 0.94)";
            ctx.beginPath();
            safeRoundRect(ctx, ipw + 2, iy - 8, priceScaleWidth - 4, 16, 3);
            ctx.fill();

            ctx.strokeStyle = item.lvl.color;
            ctx.lineWidth = 1;
            ctx.beginPath();
            safeRoundRect(ctx, ipw + 2, iy - 8, priceScaleWidth - 4, 16, 3);
            ctx.stroke();

            ctx.fillStyle = item.lvl.color;
            ctx.fillText(
              formatScaledPrice(item.lvl.price, decimals, scaleMode, basePrice),
              ipw + 5,
              iy + 4,
            );
          }
        } else {
          // Vạch tick nhỏ cạnh trục cho mức bị tinh giản
          ctx.strokeStyle = item.lvl.color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(plotWidth, snap(item.y));
          ctx.lineTo(plotWidth + 6, snap(item.y));
          ctx.stroke();
        }
      }
    }
    // Last Price Badge Pill
    if (!options?.skipLivePriceBadge && lastPrice != null && Number.isFinite(lastPrice)) {
      const y = priceToScreenY(lastPrice, viewport.priceRange, plotHeight);
      if (y >= 0 && y <= plotHeight) {
        const iy = Math.round(y);
        const ipw = Math.round(plotWidth);
        const badgeColor = isLastBull ? theme.bull : theme.bear;
        const text = formatScaledPrice(lastPrice, decimals, scaleMode, basePrice);

        if (pulse && pulse.intensity > 0) {
          ctx.save();
          const haloColor =
            pulse.direction === "up"
              ? theme.bull
              : pulse.direction === "down"
                ? theme.bear
                : badgeColor;
          ctx.shadowColor = haloColor;
          ctx.shadowBlur = Math.round(8 * pulse.intensity);
          ctx.fillStyle = badgeColor;
          ctx.beginPath();
          safeRoundRect(ctx, ipw + 2, iy - 9, priceScaleWidth - 4, 18, 3);
          ctx.fill();
          ctx.restore();
        } else {
          ctx.fillStyle = badgeColor;
          ctx.beginPath();
          safeRoundRect(ctx, ipw + 2, iy - 9, priceScaleWidth - 4, 18, 3);
          ctx.fill();
        }
        ctx.fillStyle = "#ffffff";
        ctx.font = SCALE_FONT_BOLD;
        ctx.fillText(text, ipw + 6, iy + 4);

        // Candle Close Countdown Timer Pill directly below price badge
        if (countdown && y + 26 <= plotHeight) {
          ctx.fillStyle = isDark ? "rgba(8, 10, 14, 0.92)" : theme.badgeBg;
          ctx.beginPath();
          safeRoundRect(ctx, ipw + 3, iy + 10, priceScaleWidth - 6, 15, 3);
          ctx.fill();

          ctx.strokeStyle = badgeColor;
          ctx.lineWidth = 1;
          ctx.beginPath();
          safeRoundRect(ctx, ipw + 3, iy + 10, priceScaleWidth - 6, 15, 3);
          ctx.stroke();

          ctx.fillStyle = isDark ? "#e2e8f0" : theme.badgeText;
          ctx.font = SCALE_FONT_SM;
          ctx.textAlign = "center";
          ctx.fillText(countdown, Math.round(ipw + priceScaleWidth / 2), iy + 21);
          ctx.textAlign = "left";
        }
      }
    }

    // Crosshair Price Badge
    if (!options?.skipCrosshairBadge && crosshairPrice != null && Number.isFinite(crosshairPrice)) {
      const y = priceToScreenY(crosshairPrice, viewport.priceRange, plotHeight);
      if (y >= 0 && y <= plotHeight) {
        const iy = Math.round(y);
        const ipw = Math.round(plotWidth);
        const text = formatScaledPrice(crosshairPrice, decimals, scaleMode, basePrice);

        ctx.fillStyle = theme.badgeBg;
        ctx.beginPath();
        safeRoundRect(ctx, ipw + 2, iy - 9, priceScaleWidth - 4, 18, 3);
        ctx.fill();

        ctx.strokeStyle = theme.border;
        ctx.lineWidth = 1;
        ctx.beginPath();
        safeRoundRect(ctx, ipw + 2, iy - 9, priceScaleWidth - 4, 18, 3);
        ctx.stroke();

        ctx.fillStyle = theme.badgeText;
        ctx.font = SCALE_FONT;
        ctx.fillText(text, ipw + 6, iy + 4);
      }
    }

    ctx.restore();
  }

  public renderSubPanePriceScales(
    ctx: CanvasRenderingContext2D,
    viewport: ViewportState,
    panes: TradingPane[],
    paneLayouts: PaneLayout[],
    theme: AuroraTheme,
  ): void {
    if (!panes || panes.length === 0 || paneLayouts.length === 0) return;
    const { width, priceScaleWidth, plotWidth } = viewport.dimensions;

    ctx.save();
    for (let idx = 0; idx < panes.length; idx++) {
      const pane = panes[idx]!;
      const layout = paneLayouts[idx];
      if (!layout || layout.height < 16) continue;

      const { top, height } = layout;
      // Top divider across full width including price scale column
      ctx.strokeStyle = theme.border;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(plotWidth, snap(top));
      ctx.lineTo(width, snap(top));
      ctx.stroke();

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
      const subRange: PriceRange = {
        min: minVal - valDiff * 0.05,
        max: maxVal + valDiff * 0.05,
      };
      const ticks = generatePriceTicks(subRange, height, Math.abs(valDiff) < 5 ? 2 : 1, 3);
      ctx.font = SCALE_FONT_SM;
      ctx.fillStyle = theme.scaleText;
      ctx.textAlign = "left";
      for (const tick of ticks) {
        const y = top + tick.y;
        if (y < top + 8 || y > top + height - 6) continue;
        ctx.beginPath();
        ctx.moveTo(plotWidth, snap(y));
        ctx.lineTo(plotWidth + 3, snap(y));
        ctx.stroke();
        ctx.fillText(tick.text, Math.round(plotWidth + 6), Math.floor(y) + 3);
      }
    }
    ctx.restore();
  }

  public renderTimeScale(
    ctx: CanvasRenderingContext2D,
    viewport: ViewportState,
    times: Float64Array,
    theme: AuroraTheme,
    crosshairLogical: number | null,
    crosshairX?: number | null,
  ): void {
    const { width, height, timeScaleHeight, plotWidth, plotHeight } =
      viewport.dimensions;
    const timeScaleTop = Math.max(plotHeight, height - timeScaleHeight);

    ctx.save();
    // Background for time scale row
    ctx.fillStyle = theme.scaleBackground;
    ctx.fillRect(0, timeScaleTop, width, timeScaleHeight);

    // Top border line
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, Math.floor(timeScaleTop) + 0.5);
    ctx.lineTo(width, Math.floor(timeScaleTop) + 0.5);
    ctx.stroke();

    // Time ticks
    const ticks = generateTimeTicks(viewport.logicalRange, times, plotWidth);
    ctx.font = SCALE_FONT;
    ctx.fillStyle = theme.scaleText;
    ctx.textAlign = "center";

    for (const tick of ticks) {
      const x = logicalToScreenX(tick.logical, viewport.logicalRange, plotWidth);
      if (x >= 20 && x <= plotWidth - 20) {
        const snappedX = Math.floor(x) + 0.5;

        // Tick mark
        ctx.beginPath();
        ctx.moveTo(snappedX, timeScaleTop);
        ctx.lineTo(snappedX, timeScaleTop + 4);
        ctx.stroke();

        // Label
        ctx.fillText(tick.text, Math.round(x), Math.round(timeScaleTop + 16));
      }
    }

    // Crosshair Time Badge
    if (crosshairLogical != null) {
      const snappedIdx = Math.round(crosshairLogical);
      const x = crosshairX != null ? crosshairX : logicalToScreenX(snappedIdx, viewport.logicalRange, plotWidth);
      if (x >= 0 && x <= plotWidth) {
        const time = snappedIdx >= 0 && snappedIdx < times.length
          ? times[snappedIdx]!
          : logicalToTime(snappedIdx, times);
        const tStart = logicalToTime(viewport.logicalRange.from, times);
        const tEnd = logicalToTime(viewport.logicalRange.to, times);
        const text = formatTime(time, Math.abs(tEnd - tStart));

        ctx.font = SCALE_FONT;
        const metrics = ctx.measureText(text);
        const badgeW = Math.ceil(metrics.width + 12);
        const badgeX = Math.round(Math.max(2, Math.min(plotWidth - badgeW - 2, x - badgeW / 2)));

        ctx.fillStyle = theme.badgeBg;
        ctx.beginPath();
        safeRoundRect(ctx, badgeX, Math.round(timeScaleTop + 2), badgeW, 18, 3);
        ctx.fill();

        ctx.strokeStyle = theme.border;
        ctx.lineWidth = 1;
        ctx.beginPath();
        safeRoundRect(ctx, badgeX, Math.round(timeScaleTop + 2), badgeW, 18, 3);
        ctx.stroke();

        ctx.fillStyle = theme.badgeText;
        ctx.fillText(text, Math.round(badgeX + badgeW / 2), Math.round(timeScaleTop + 15));
      }
    }

    ctx.restore();
  }
}
