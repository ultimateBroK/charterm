import {
  getNiceTickStep,
  logicalToScreenX,
  logicalToTime,
  priceToScreenY,
  safeRoundRect,
  snap,
} from "./spatial-math";
import { toUnixSeconds } from "@/lib/forex/candle";

export { snap };
import type {
  AuroraTheme,
  LogicalRange,
  PriceRange,
  TradingLevel,
  ViewportState,
  CandlePulseState,
} from "./types";

export function formatPrice(price: number, decimals: number): string {
  if (typeof price !== "number" || !Number.isFinite(price)) return "—";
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
  ): void {
    const { width, height, priceScaleWidth, plotWidth, plotHeight } =
      viewport.dimensions;

    ctx.save();
    // Background for price scale column
    ctx.fillStyle = theme.scaleBackground;
    ctx.fillRect(plotWidth, 0, priceScaleWidth, height);

    // Left border line
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(Math.floor(plotWidth) + 0.5, 0);
    ctx.lineTo(Math.floor(plotWidth) + 0.5, height);
    ctx.stroke();

    // Price ticks
    const ticks = generatePriceTicks(viewport.priceRange, plotHeight, decimals);
    ctx.font = "10px sans-serif";
    ctx.fillStyle = theme.scaleText;
    ctx.textAlign = "left";

    for (const tick of ticks) {
      // Tick mark
      ctx.beginPath();
      ctx.moveTo(plotWidth, tick.y);
      ctx.lineTo(plotWidth + 4, tick.y);
      ctx.stroke();

      // Text label
      ctx.fillText(tick.text, plotWidth + 7, tick.y + 3);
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
      for (const item of visibleScaleLevels) {
        if (item.showBadge) {
          ctx.font = "10px sans-serif";
          if (item.isPosition) {
            ctx.fillStyle = item.lvl.color;
            ctx.beginPath();
            safeRoundRect(ctx, plotWidth + 2, item.y - 8, priceScaleWidth - 4, 16, 2);
            ctx.fill();

            ctx.fillStyle = "#ffffff";
            ctx.fillText(formatPrice(item.lvl.price, decimals), plotWidth + 5, item.y + 4);
          } else {
            // Nền bán trong suốt viền màu chỉ báo
            ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
            ctx.beginPath();
            safeRoundRect(ctx, plotWidth + 2, item.y - 8, priceScaleWidth - 4, 16, 2);
            ctx.fill();

            ctx.strokeStyle = item.lvl.color;
            ctx.lineWidth = 1;
            ctx.beginPath();
            safeRoundRect(ctx, plotWidth + 2, item.y - 8, priceScaleWidth - 4, 16, 2);
            ctx.stroke();

            ctx.fillStyle = item.lvl.color;
            ctx.fillText(formatPrice(item.lvl.price, decimals), plotWidth + 5, item.y + 4);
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
    if (lastPrice != null && Number.isFinite(lastPrice)) {
      const y = priceToScreenY(lastPrice, viewport.priceRange, plotHeight);
      if (y >= 0 && y <= plotHeight) {
        const badgeColor = isLastBull ? theme.bull : theme.bear;
        const text = formatPrice(lastPrice, decimals);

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
          safeRoundRect(ctx, plotWidth + 2, y - 9, priceScaleWidth - 4, 18, 3);
          ctx.fill();
          ctx.restore();
        } else {
          ctx.fillStyle = badgeColor;
          ctx.beginPath();
          safeRoundRect(ctx, plotWidth + 2, y - 9, priceScaleWidth - 4, 18, 3);
          ctx.fill();
        }
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 10px sans-serif";
        ctx.fillText(text, plotWidth + 6, y + 4);

        // Candle Close Countdown Timer Pill directly below price badge
        if (countdown && y + 26 <= plotHeight) {
          ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
          ctx.beginPath();
          safeRoundRect(ctx, plotWidth + 3, y + 10, priceScaleWidth - 6, 15, 2);
          ctx.fill();

          ctx.strokeStyle = badgeColor;
          ctx.lineWidth = 1;
          ctx.beginPath();
          safeRoundRect(ctx, plotWidth + 3, y + 10, priceScaleWidth - 6, 15, 2);
          ctx.stroke();

          ctx.fillStyle = "#e2e8f0";
          ctx.font = "bold 9px monospace";
          ctx.textAlign = "center";
          ctx.fillText(countdown, plotWidth + priceScaleWidth / 2, y + 21);
          ctx.textAlign = "left";
        }
      }
    }

    // Crosshair Price Badge
    if (crosshairPrice != null && Number.isFinite(crosshairPrice)) {
      const y = priceToScreenY(crosshairPrice, viewport.priceRange, plotHeight);
      if (y >= 0 && y <= plotHeight) {
        const text = formatPrice(crosshairPrice, decimals);

        ctx.fillStyle = theme.badgeBg;
        ctx.beginPath();
        safeRoundRect(ctx, plotWidth + 2, y - 9, priceScaleWidth - 4, 18, 2);
        ctx.fill();

        ctx.strokeStyle = theme.border;
        ctx.strokeRect(plotWidth + 2, y - 9, priceScaleWidth - 4, 18);

        ctx.fillStyle = theme.badgeText;
        ctx.font = "10px sans-serif";
        ctx.fillText(text, plotWidth + 6, y + 4);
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

    ctx.save();
    // Background for time scale row
    ctx.fillStyle = theme.scaleBackground;
    ctx.fillRect(0, plotHeight, width, timeScaleHeight);

    // Top border line
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, Math.floor(plotHeight) + 0.5);
    ctx.lineTo(width, Math.floor(plotHeight) + 0.5);
    ctx.stroke();

    // Time ticks
    const ticks = generateTimeTicks(viewport.logicalRange, times, plotWidth);
    ctx.font = "10px sans-serif";
    ctx.fillStyle = theme.scaleText;
    ctx.textAlign = "center";

    for (const tick of ticks) {
      const x = logicalToScreenX(tick.logical, viewport.logicalRange, plotWidth);
      if (x >= 20 && x <= plotWidth - 20) {
        const snappedX = Math.floor(x) + 0.5;

        // Tick mark
        ctx.beginPath();
        ctx.moveTo(snappedX, plotHeight);
        ctx.lineTo(snappedX, plotHeight + 4);
        ctx.stroke();

        // Label
        ctx.fillText(tick.text, x, plotHeight + 16);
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

        ctx.font = "10px sans-serif";
        const metrics = ctx.measureText(text);
        const badgeW = metrics.width + 12;
        const badgeX = Math.max(2, Math.min(plotWidth - badgeW - 2, x - badgeW / 2));

        ctx.fillStyle = theme.badgeBg;
        ctx.beginPath();
        safeRoundRect(ctx, badgeX, plotHeight + 2, badgeW, 18, 2);
        ctx.fill();

        ctx.strokeStyle = theme.border;
        ctx.strokeRect(badgeX, plotHeight + 2, badgeW, 18);

        ctx.fillStyle = theme.badgeText;
        ctx.fillText(text, badgeX + badgeW / 2, plotHeight + 15);
      }
    }

    ctx.restore();
  }
}
