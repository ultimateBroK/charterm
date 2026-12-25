import {
  getEstimatedBarStep,
  getNiceTickStep,
  logicalToScreenX,
  logicalToTime,
  priceToScreenY,
  safeRoundRect,
  snap,
} from "./spatial-math";
import { toUnixSeconds } from "./utils/time-ohlc";
import { getScaledFont, LABEL_FONT_FAMILY } from "./label-layer";
import { getContrastTextColor } from "./theme";

const SCALE_FONT = `500 11px ${LABEL_FONT_FAMILY}`;
const SCALE_FONT_BOLD = `700 11px ${LABEL_FONT_FAMILY}`;
const SCALE_FONT_SM = `500 11px ${LABEL_FONT_FAMILY}`;

export { snap };
import type {
  AuroraTheme,
  LogicalRange,
  PaneLayout,
  PriceRange,
  PriceLevel,
  SubPane,
  PriceScaleMode,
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
  mode?: PriceScaleMode,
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

export function formatTime(
  timestampSec: number,
  spanSeconds: number,
  barStepSec?: number,
): string {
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
  const isDailyOrHigher = (barStepSec != null && barStepSec >= 86400) || spanSeconds >= 86400 * 90;
  if (isDailyOrHigher) {
    return `${yyyy}-${mm}-${dd}`;
  }
  return `${dd}/${mm} ${hh}:${mi}`;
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
  if (span <= 0 || !Number.isFinite(span) || plotHeight <= 0) return [];

  const ticks: PriceTick[] = [];
  const minGapPx = 22;

  if (priceRange.isLog && priceRange.min > 0 && priceRange.max > priceRange.min) {
    const logMin = Math.log10(priceRange.min);
    const logMax = Math.log10(priceRange.max);
    const minExp = Math.floor(logMin);
    const maxExp = Math.ceil(logMax);
    const mults = [1, 1.5, 2, 3, 5, 7];
    const candidates: number[] = [];

    for (let exp = minExp - 1; exp <= maxExp + 1; exp++) {
      const pow10 = Math.pow(10, exp);
      for (const m of mults) {
        const p = m * pow10;
        if (p >= priceRange.min && p <= priceRange.max) {
          candidates.push(p);
        }
      }
    }

    if (candidates.length >= 2) {
      let lastY = priceRange.inverted ? -Infinity : Infinity;
      for (const p of candidates) {
        const y = priceToScreenY(p, priceRange, plotHeight);
        if (y >= 8 && y <= plotHeight - 8 && Math.abs(y - lastY) >= minGapPx) {
          ticks.push({
            price: p,
            y: Math.floor(y) + 0.5,
            text: formatPrice(p, decimals),
          });
          lastY = y;
        }
      }
      if (ticks.length >= 2) return ticks;
      ticks.length = 0;
    }
  }

  const step = getNiceTickStep(span, targetTicks);
  const firstTick = Math.ceil(priceRange.min / step) * step;
  let lastY = priceRange.inverted ? -Infinity : Infinity;

  for (let p = firstTick; p <= priceRange.max; p += step) {
    const y = priceToScreenY(p, priceRange, plotHeight);
    if (y >= 8 && y <= plotHeight - 8 && Math.abs(y - lastY) >= minGapPx) {
      ticks.push({
        price: p,
        y: Math.floor(y) + 0.5,
        text: formatPrice(p, decimals),
      });
      lastY = y;
    }
  }

  return ticks;
}

export type TimeTickWeight = "year" | "month" | "day" | "hour" | "minute";

export interface TimeTick {
  logical: number;
  time: number;
  text: string;
  weight?: TimeTickWeight;
  isDayBoundary?: boolean;
}

const NICE_TIME_STEPS_SEC = [
  60,           // 1m
  300,          // 5m
  600,          // 10m
  900,          // 15m
  1800,         // 30m
  3600,         // 1h
  7200,         // 2h
  10800,        // 3h
  14400,        // 4h
  21600,        // 6h
  28800,        // 8h
  43200,        // 12h
  86400,        // 1d
  2 * 86400,    // 2d
  3 * 86400,    // 3d
  5 * 86400,    // 5d
  7 * 86400,    // 1w
  14 * 86400,   // 2w
  30 * 86400,   // 1M
  90 * 86400,   // 3M
  180 * 86400,  // 6M
  365 * 86400,  // 1Y
] as const;

const WEIGHT_PRIORITY: Record<TimeTickWeight, number> = {
  year: 50,
  month: 40,
  day: 30,
  hour: 20,
  minute: 15,
};

function pickNiceTimeStep(desiredStepSec: number, minStepSec: number): number {
  const target = Math.max(desiredStepSec, minStepSec);
  for (const s of NICE_TIME_STEPS_SEC) {
    if (s >= target) return s;
  }
  return NICE_TIME_STEPS_SEC[NICE_TIME_STEPS_SEC.length - 1]!;
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/**
 * TradingView-style calendar-aligned time tick generator:
 * - Aligns ticks to clean local clock / day / month / year boundaries
 * - Prioritizes Year > Month > Day boundaries over intra-day hour/minute ticks
 * - Marks day boundaries on intraday views for subtle vertical day separators
 * - Keeps large timeframes crisp (dates/months/years only, no repetitive MM-DD HH:mm)
 */
export function generateTimeTicks(
  logicalRange: LogicalRange,
  times: Float64Array,
  plotWidth: number,
  targetSpacingPx = 80,
): TimeTick[] {
  const spanBars = logicalRange.to - logicalRange.from;
  if (spanBars <= 0 || plotWidth <= 0 || times.length === 0) return [];

  const barStep = Math.max(1, getEstimatedBarStep(times));
  const maxTicks = Math.max(2, Math.floor(plotWidth / targetSpacingPx));
  const activeSpanSec = spanBars * barStep;
  const desiredStepSec = activeSpanSec / maxTicks;
  const stepSec = pickNiceTimeStep(desiredStepSec, barStep);

  const firstIdx = Math.max(0, Math.floor(logicalRange.from));
  const maxProjIdx = times.length - 1 + Math.min(120, Math.max(0, Math.ceil(logicalRange.to - (times.length - 1))));
  const lastIdx = Math.max(firstIdx, Math.min(maxProjIdx, Math.ceil(logicalRange.to)));

  const isDailyStep = stepSec >= 86400;
  const isMonthlyStep = stepSec >= 30 * 86400;
  const stepDays = Math.max(1, Math.round(stepSec / 86400));

  type Candidate = TimeTick & { x: number; priority: number };
  const candidates: Candidate[] = [];

  let prevYear = -1;
  let prevMonth = -1;
  let prevDay = -1;
  let prevBucket = -1;
  let curDayMidnightSec = -1;
  let curDaySafeEndSec = -1;
  let lastDayTickNum = -Infinity;
  let lastMonthTickIdx = -Infinity;

  // Reuse single Date instance; compute local midnight via clock fields (avoids slow Date.setHours ICU lookups)
  const d = new Date(0);
  const localMidnightFromDate = (sec: number, dt: Date): number =>
    sec - (dt.getHours() * 3600 + dt.getMinutes() * 60 + dt.getSeconds());

  // Seed previous bar's calendar fields when firstIdx > 0 so bar[firstIdx] accurately detects day/month/year transitions
  if (firstIdx > 0 && firstIdx - 1 < times.length) {
    const prevSec = toUnixSeconds(times[firstIdx - 1]!);
    if (Number.isFinite(prevSec) && prevSec > 0) {
      d.setTime(prevSec * 1000);
      prevYear = d.getFullYear();
      prevMonth = d.getMonth();
      prevDay = d.getDate();
      if (!isDailyStep) {
        curDayMidnightSec = localMidnightFromDate(prevSec, d);
        // 82800s (23h) conservative bound safely handles DST spring-forward days without extra Date mutations
        curDaySafeEndSec = curDayMidnightSec + 82800;
        prevBucket = Math.floor((prevSec - curDayMidnightSec) / stepSec);
      }
    }
  }

  for (let i = firstIdx; i <= lastIdx; i++) {
    const rawTime = i < times.length ? times[i]! : logicalToTime(i, times, barStep);
    const sec = toUnixSeconds(rawTime);
    if (!Number.isFinite(sec) || sec <= 0) continue;

    // Fast path within the same local calendar day (avoids per-bar Date mutations when zoomed out)
    if (!isDailyStep && curDayMidnightSec !== -1 && sec >= curDayMidnightSec && sec < curDaySafeEndSec) {
      const elapsedDaySec = sec - curDayMidnightSec;
      const bucket = Math.floor(elapsedDaySec / stepSec);
      if (bucket !== prevBucket) {
        const isExactClock = elapsedDaySec % stepSec < barStep;
        if (isExactClock || stepSec >= 14400) {
          d.setTime(sec * 1000);
          const x = logicalToScreenX(i, logicalRange, plotWidth);
          candidates.push({
            logical: i,
            time: sec,
            text: `${pad2(d.getHours())}:${pad2(d.getMinutes())}`,
            weight: isExactClock ? (stepSec >= 3600 ? "hour" : "minute") : "hour",
            isDayBoundary: false,
            x,
            priority: isExactClock
              ? stepSec >= 3600
                ? WEIGHT_PRIORITY.hour
                : WEIGHT_PRIORITY.minute
              : 10,
          });
        }
        prevBucket = bucket;
      }
      continue;
    }

    d.setTime(sec * 1000);
    const yyyy = d.getFullYear();
    const mm = d.getMonth();
    const dd = d.getDate();

    const yearChanged = prevYear !== -1 && yyyy !== prevYear;
    const monthChanged = prevMonth !== -1 && (mm !== prevMonth || yearChanged);
    const dayChanged = prevDay !== -1 && (dd !== prevDay || monthChanged);

    if (!isDailyStep && (curDayMidnightSec === -1 || dd !== prevDay || mm !== prevMonth || yyyy !== prevYear)) {
      curDayMidnightSec = localMidnightFromDate(sec, d);
      curDaySafeEndSec = curDayMidnightSec + 82800;
    }

    if (yearChanged) {
      const x = logicalToScreenX(i, logicalRange, plotWidth);
      candidates.push({
        logical: i,
        time: sec,
        text: String(yyyy),
        weight: "year",
        isDayBoundary: barStep < 86400,
        x,
        priority: WEIGHT_PRIORITY.year,
      });
      lastDayTickNum = Math.floor(Date.UTC(yyyy, mm, dd) / 86_400_000);
      lastMonthTickIdx = yyyy * 12 + mm;
    } else if (monthChanged) {
      const x = logicalToScreenX(i, logicalRange, plotWidth);
      candidates.push({
        logical: i,
        time: sec,
        text: `Th${mm + 1}`,
        weight: "month",
        isDayBoundary: barStep < 86400,
        x,
        priority: WEIGHT_PRIORITY.month,
      });
      lastDayTickNum = Math.floor(Date.UTC(yyyy, mm, dd) / 86_400_000);
      lastMonthTickIdx = yyyy * 12 + mm;
    } else if (isMonthlyStep) {
      const mIdx = yyyy * 12 + mm;
      const stepMonths = Math.max(1, Math.round(stepSec / (30 * 86400)));
      if (mIdx - lastMonthTickIdx >= stepMonths) {
        const x = logicalToScreenX(i, logicalRange, plotWidth);
        candidates.push({
          logical: i,
          time: sec,
          text: `Th${mm + 1}`,
          weight: "month",
          isDayBoundary: false,
          x,
          priority: WEIGHT_PRIORITY.month - 5,
        });
        lastMonthTickIdx = mIdx;
      }
    } else if (dayChanged) {
      const dayNum = Math.floor(Date.UTC(yyyy, mm, dd) / 86_400_000);
      const daysSince = dayNum - lastDayTickNum;
      if (!isDailyStep || daysSince >= stepDays || lastDayTickNum === -Infinity) {
        const x = logicalToScreenX(i, logicalRange, plotWidth);
        const ddStr = pad2(dd);
        const text =
          stepSec <= 86400
            ? `${ddStr}/${pad2(mm + 1)}`
            : ddStr;
        candidates.push({
          logical: i,
          time: sec,
          text,
          weight: "day",
          isDayBoundary: barStep < 86400,
          x,
          priority: WEIGHT_PRIORITY.day,
        });
        lastDayTickNum = dayNum;
      }
    } else if (!isDailyStep) {
      const elapsedDaySec = Math.max(0, sec - curDayMidnightSec);
      const bucket = Math.floor(elapsedDaySec / stepSec);
      const isExactClock = elapsedDaySec % stepSec < barStep;

      if (isExactClock && bucket !== prevBucket) {
        const x = logicalToScreenX(i, logicalRange, plotWidth);
        candidates.push({
          logical: i,
          time: sec,
          text: `${pad2(d.getHours())}:${pad2(d.getMinutes())}`,
          weight: stepSec >= 3600 ? "hour" : "minute",
          isDayBoundary: false,
          x,
          priority: stepSec >= 3600 ? WEIGHT_PRIORITY.hour : WEIGHT_PRIORITY.minute,
        });
      } else if (bucket !== prevBucket && stepSec >= 14400) {
        // Fallback tick after session gap on H1/H4 so long days still have an anchor
        const x = logicalToScreenX(i, logicalRange, plotWidth);
        candidates.push({
          logical: i,
          time: sec,
          text: `${pad2(d.getHours())}:${pad2(d.getMinutes())}`,
          weight: "hour",
          isDayBoundary: false,
          x,
          priority: 10,
        });
      }
      prevBucket = bucket;
    }

    if (dayChanged && !isDailyStep) {
      prevBucket = Math.floor(Math.max(0, sec - curDayMidnightSec) / stepSec);
    }
    prevYear = yyyy;
    prevMonth = mm;
    prevDay = dd;
  }

  // Fallback for tiny datasets (< 1 step wide) so ticks are always returned
  if (candidates.length === 0) {
    const rawStep = Math.max(1, Math.round(spanBars / maxTicks));
    const startFallback = Math.max(0, Math.floor(logicalRange.from / rawStep) * rawStep);
    for (let i = startFallback; i <= lastIdx; i += rawStep) {
      const time = i < times.length ? times[i]! : logicalToTime(i, times, barStep);
      const sec = toUnixSeconds(time);
      d.setTime(sec * 1000);
      const x = logicalToScreenX(i, logicalRange, plotWidth);
      candidates.push({
        logical: i,
        time: sec,
        text: `${pad2(d.getHours())}:${pad2(d.getMinutes())}`,
        weight: "minute",
        isDayBoundary: false,
        x,
        priority: 10,
      });
    }
  }

  // Priority-based collision pruning (Year > Month > Day > Exact Hour > Fallback)
  const minGapPx = Math.max(46, Math.min(68, targetSpacingPx * 0.72));
  const accepted: Candidate[] = [];
  const byPriority = [...candidates].sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    return a.x - b.x;
  });

  for (const cand of byPriority) {
    if (cand.x < 16 || cand.x > plotWidth - 16) continue;
    const tooClose = accepted.some((acc) => Math.abs(acc.x - cand.x) < minGapPx);
    if (!tooClose) {
      accepted.push(cand);
    }
  }

  accepted.sort((a, b) => a.logical - b.logical);
  return accepted.map(({ x: _x, priority: _p, ...tick }) => tick);
}

export interface PriceScaleRenderOptions {
  skipLivePriceBadge?: boolean;
  skipCrosshairBadge?: boolean;
  precomputedTicks?: PriceTick[];
}

const subPaneBoundsCache = new WeakMap<
  SubPane,
  { seriesRef: SubPane["series"]; refsRef: SubPane["refs"]; minVal: number; maxVal: number }
>();

function getSubPaneBounds(pane: SubPane): { minVal: number; maxVal: number } {
  const cached = subPaneBoundsCache.get(pane);
  if (cached && cached.seriesRef === pane.series && cached.refsRef === pane.refs) {
    return { minVal: cached.minVal, maxVal: cached.maxVal };
  }
  let minVal = Infinity;
  let maxVal = -Infinity;
  for (const s of pane.series) {
    for (const pt of s.data) {
      const val = pt.value;
      if (val < minVal) minVal = val;
      if (val > maxVal) maxVal = val;
    }
  }
  if (pane.refs) {
    for (const r of pane.refs) {
      const val = r.value;
      if (val < minVal) minVal = val;
      if (val > maxVal) maxVal = val;
    }
  }
  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal) || minVal === maxVal) {
    minVal = 0;
    maxVal = 100;
  }
  subPaneBoundsCache.set(pane, { seriesRef: pane.series, refsRef: pane.refs, minVal, maxVal });
  return { minVal, maxVal };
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
    levels?: PriceLevel[],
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
    const rawTopInset = Math.max(0, Math.round(viewport.priceScale?.topInsetPx ?? 0));
    const topClipPx = rawTopInset > 0 ? rawTopInset + 6 : 0;
    const rawBottomInset = Math.max(0, Math.round(viewport.priceScale?.bottomInsetPx ?? 0));
    const bottomClipPx = rawBottomInset > 0 ? rawBottomInset + 4 : 0;
    const maxTickY = bottomClipPx > 0 ? plotHeight - bottomClipPx : plotHeight;

    ctx.save();
    // Background for price scale column
    ctx.fillStyle = theme.scaleBackground;
    ctx.fillRect(plotWidth, 0, priceScaleWidth, height);

    // Left border line (stops cleanly at full-width header/bottom dock boundaries)
    if (borderVisible) {
      const borderTopY = rawTopInset > 0 ? rawTopInset : 0;
      const borderBottomY = rawBottomInset > 0 ? Math.max(borderTopY, plotHeight - rawBottomInset) : height;
      ctx.strokeStyle = viewport.priceScale?.borderColor ?? theme.border;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(Math.floor(plotWidth) + 0.5, borderTopY);
      ctx.lineTo(Math.floor(plotWidth) + 0.5, borderBottomY);
      ctx.stroke();
    }

    // Price ticks
    const scaleFont = theme.textScale && theme.textScale !== 1 ? getScaledFont(11, 500, theme.textScale) : SCALE_FONT;
    const scaleFontBold = theme.textScale && theme.textScale !== 1 ? getScaledFont(11, 700, theme.textScale) : SCALE_FONT_BOLD;
    const scaleFontSm = theme.textScale && theme.textScale !== 1 ? getScaledFont(11, 500, theme.textScale) : SCALE_FONT_SM;
    const ticks = options?.precomputedTicks ?? generatePriceTicks(viewport.priceRange, plotHeight, decimals);
    // The React overlay paints its badges above the canvas. Reserve their space
    // here too, while leaving the grid and tick marks at their original prices.
    const lastPriceY =
      lastPrice != null && Number.isFinite(lastPrice)
        ? priceToScreenY(lastPrice, viewport.priceRange, plotHeight)
        : null;
    const textScaleFactor = theme.textScale && theme.textScale > 1 ? theme.textScale : 1;
    const liveBadgeH = Math.round(18 * textScaleFactor);
    const cdBadgeH = Math.round((options?.skipLivePriceBadge ? 16 : 15) * textScaleFactor);
    const liveTop = Math.round(lastPriceY ?? 0) - Math.round(liveBadgeH / 2);
    const cdTop = liveTop + liveBadgeH + 1;
    const showCountdown = countdown && cdTop + cdBadgeH <= plotHeight;
    const badgeBottom = showCountdown ? cdTop + cdBadgeH : liveTop + liveBadgeH;
    const badgeVisible = lastPriceY != null && lastPriceY >= topClipPx && lastPriceY <= maxTickY;
    const tickClearance = Math.ceil(7 * textScaleFactor);
    ctx.font = scaleFont;
    ctx.fillStyle = theme.scaleText;
    ctx.textAlign = "left";
    ctx.strokeStyle = theme.border;

    for (const tick of ticks) {
      if (topClipPx > 0 && tick.y < topClipPx) continue;
      if (bottomClipPx > 0 && tick.y > maxTickY) continue;
      if (borderVisible) {
        // Tick mark
        ctx.beginPath();
        ctx.moveTo(plotWidth, tick.y);
        ctx.lineTo(plotWidth + 3, tick.y);
        ctx.stroke();
      }

      // Text label (percentage / indexed / normal)
      if (badgeVisible && tick.y > liveTop - tickClearance && tick.y < badgeBottom + tickClearance) {
        continue;
      }
      const label =
        scaleMode && scaleMode !== "normal" && scaleMode !== "logarithmic"
          ? formatScaledPrice(tick.price, decimals, scaleMode, basePrice)
          : tick.text;
      ctx.fillText(label, Math.round(plotWidth + 8), Math.floor(tick.y) + 3);
    }

    // Horizontal Level badges (with collision de-clutter and MT5 position priority)
    if (levels && levels.length > 0) {
      interface VisibleScaleLevel {
        lvl: PriceLevel;
        y: number;
        isPosition: boolean;
        distToLast: number;
        showBadge: boolean;
      }
      const visibleScaleLevels: VisibleScaleLevel[] = [];
      for (const lvl of levels) {
        const y = priceToScreenY(lvl.price, viewport.priceRange, plotHeight);
        if (y >= topClipPx && y <= maxTickY) {
          const isPosition = lvl.title
            ? /^(BUY|SELL|SL|TP|LIMIT)/i.test(lvl.title) || !lvl.dashed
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
          ctx.font = scaleFont;
          if (item.isPosition) {
            ctx.fillStyle = item.lvl.color;
            ctx.beginPath();
            safeRoundRect(ctx, ipw + 2, iy - 8, priceScaleWidth - 4, 16, 3);
            ctx.fill();

            ctx.fillStyle = "#ffffff";
            ctx.fillText(
              formatScaledPrice(item.lvl.price, decimals, scaleMode, basePrice),
              ipw + 6,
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
              ipw + 6,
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
      if (badgeVisible) {
        const ipw = Math.round(plotWidth);
        const bullBadge = theme.livePriceBull ?? theme.bull;
        const bearBadge = theme.livePriceBear ?? theme.bear;
        const badgeColor = isLastBull ? bullBadge : bearBadge;
        const text = formatScaledPrice(lastPrice, decimals, scaleMode, basePrice);

        if (pulse && pulse.intensity > 0) {
          ctx.save();
          const haloColor =
            pulse.direction === "up"
              ? bullBadge
              : pulse.direction === "down"
                ? bearBadge
                : badgeColor;
          ctx.shadowColor = haloColor;
          ctx.shadowBlur = Math.round(8 * pulse.intensity);
          ctx.fillStyle = badgeColor;
          ctx.beginPath();
          safeRoundRect(ctx, ipw + 2, liveTop, priceScaleWidth - 4, liveBadgeH, 3);
          ctx.fill();
          ctx.restore();
        } else {
          ctx.fillStyle = badgeColor;
          ctx.beginPath();
          safeRoundRect(ctx, ipw + 2, liveTop, priceScaleWidth - 4, liveBadgeH, 3);
          ctx.fill();
        }
        ctx.fillStyle = getContrastTextColor(badgeColor);
        ctx.font = scaleFontBold;
        ctx.fillText(text, ipw + 6, liveTop + Math.round(liveBadgeH * 0.72));

        // Candle Close Countdown Timer Pill directly below price badge
        if (showCountdown && countdown) {
          ctx.fillStyle = isDark ? "rgba(8, 10, 14, 0.92)" : theme.badgeBg;
          ctx.beginPath();
          safeRoundRect(ctx, ipw + 2, cdTop, priceScaleWidth - 4, cdBadgeH, 3);
          ctx.fill();

          ctx.strokeStyle = badgeColor;
          ctx.lineWidth = 1;
          ctx.beginPath();
          safeRoundRect(ctx, ipw + 2, cdTop, priceScaleWidth - 4, cdBadgeH, 3);
          ctx.stroke();

          ctx.fillStyle = isDark ? "#e2e8f0" : theme.badgeText;
          ctx.font = scaleFontSm;
          ctx.textAlign = "center";
          ctx.fillText(countdown, Math.round(ipw + priceScaleWidth / 2), cdTop + Math.round(cdBadgeH * 0.74));
          ctx.textAlign = "left";
        }
      }
    }

    // Crosshair Price Badge
    if (!options?.skipCrosshairBadge && crosshairPrice != null && Number.isFinite(crosshairPrice)) {
      const y = priceToScreenY(crosshairPrice, viewport.priceRange, plotHeight);
      if (y >= topClipPx && y <= maxTickY) {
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
        ctx.font = scaleFont;
        ctx.fillText(text, ipw + 6, iy + 4);
      }
    }

    ctx.restore();
  }

  public renderSubPanePriceScales(
    ctx: CanvasRenderingContext2D,
    viewport: ViewportState,
    panes: SubPane[],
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

      const { minVal, maxVal } = getSubPaneBounds(pane);
      const valDiff = maxVal - minVal;
      const subRange: PriceRange = {
        min: minVal - valDiff * 0.05,
        max: maxVal + valDiff * 0.05,
      };
      const ticks = generatePriceTicks(subRange, height, Math.abs(valDiff) < 5 ? 2 : 1, 3);
      ctx.font = theme.textScale && theme.textScale !== 1 ? getScaledFont(11, 500, theme.textScale) : SCALE_FONT_SM;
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
    precomputedTicks?: TimeTick[],
  ): void {
    const { width, height, timeScaleHeight, plotWidth, plotHeight } =
      viewport.dimensions;
    const timeScaleTop = Math.max(plotHeight, height - timeScaleHeight);

    ctx.save();
    // Background for time scale row
    ctx.fillStyle = theme.scaleBackground;
    ctx.fillRect(0, timeScaleTop, width, timeScaleHeight);

    const borderVisible = viewport.priceScale?.borderVisible !== false;

    // Top border line
    if (borderVisible) {
      ctx.strokeStyle = theme.border;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, Math.floor(timeScaleTop) + 0.5);
      ctx.lineTo(width, Math.floor(timeScaleTop) + 0.5);
      ctx.stroke();
    }

    // Seamless T-junction vertical divider down into the bottom-right scale corner
    if (borderVisible && plotWidth < width) {
      ctx.strokeStyle = viewport.priceScale?.borderColor ?? theme.border;
      ctx.beginPath();
      ctx.moveTo(Math.floor(plotWidth) + 0.5, Math.floor(timeScaleTop) + 1);
      ctx.lineTo(Math.floor(plotWidth) + 0.5, height);
      ctx.stroke();
    }

    // Time ticks
    const timeFont = theme.textScale && theme.textScale !== 1 ? getScaledFont(11, 500, theme.textScale) : SCALE_FONT;
    const timeFontBold = theme.textScale && theme.textScale !== 1 ? getScaledFont(11, 700, theme.textScale) : SCALE_FONT_BOLD;
    const ticks = precomputedTicks ?? generateTimeTicks(viewport.logicalRange, times, plotWidth);
    ctx.textAlign = "center";

    for (const tick of ticks) {
      const x = logicalToScreenX(tick.logical, viewport.logicalRange, plotWidth);
      if (x >= 16 && x <= plotWidth - 16) {
        const snappedX = Math.floor(x) + 0.5;
        const isMajor =
          tick.weight === "year" || tick.weight === "month" || tick.weight === "day";

        // Tick mark
        if (borderVisible) {
          ctx.strokeStyle = theme.border;
          ctx.beginPath();
          ctx.moveTo(snappedX, timeScaleTop);
          ctx.lineTo(snappedX, timeScaleTop + (isMajor ? 5 : 3));
          ctx.stroke();
        }

        // Label (bold high-contrast for Day/Month/Year separators)
        ctx.font = isMajor ? timeFontBold : timeFont;
        ctx.fillStyle = isMajor ? theme.text : theme.scaleText;
        ctx.fillText(tick.text, Math.round(x), Math.round(timeScaleTop + 16));
      }
    }

    // Crosshair Time Badge
    if (crosshairLogical != null) {
      const snappedIdx = Math.round(crosshairLogical);
      const x = crosshairX != null ? crosshairX : logicalToScreenX(snappedIdx, viewport.logicalRange, plotWidth);
      if (x >= 0 && x <= plotWidth) {
        const barStep = getEstimatedBarStep(times);
        const time = snappedIdx >= 0 && snappedIdx < times.length
          ? times[snappedIdx]!
          : logicalToTime(snappedIdx, times, barStep);
        const tStart = logicalToTime(viewport.logicalRange.from, times, barStep);
        const tEnd = logicalToTime(viewport.logicalRange.to, times, barStep);
        const text = formatTime(time, Math.abs(tEnd - tStart), barStep);

        ctx.font = timeFont;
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
