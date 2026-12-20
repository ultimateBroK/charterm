import { CandleAnimator } from "../candle-animator";
import { CandleDataBuffer } from "../data-buffer";
import type { AuroraGLPipeline } from "../gl-pipeline";
import type { HUDController } from "../hud-controller";
import type { GestureKinematicsController } from "../kinematics";
import { normalizeCandles } from "../normalize-candles";
import { toHeikinAshiCandles } from "../series-styles";
import { getEstimatedBarStep } from "../spatial-math";
import type { Candle, SeriesStyle, ViewportState } from "../types";
import { sanitizeOhlcValues, toUnixSeconds } from "../utils/time-ohlc";

export type CandleSyncMode = "same_bar" | "same_bar_animating" | "appended" | "full" | "noop";

export interface CandleSyncContext {
  kinematics: GestureKinematicsController | null;
  glPipeline: AuroraGLPipeline | null;
  hud: HUDController | null;
  effectiveDpr: number;
  visibleBars: number;
  extraRightBars: number;
}

export interface CandleSyncResult {
  mode: CandleSyncMode;
  viewport: ViewportState | null;
  needsDraw: boolean;
  needsWakeUp: boolean;
}

function approxEqualF32(a: number, b: number): boolean {
  return Math.abs(a - b) <= Math.max(1e-5, Math.abs(b) * 1e-6);
}

/**
 * Framework-agnostic candle ingestion & diffing state machine.
 * Handles O(1) live-bar tick updates, appended bars, prepended history backfill,
 * sliding-window refreshes, and full dataset switches without unnecessary reallocations.
 */
export class CandleSyncController {
  public readonly buffer: CandleDataBuffer;
  public readonly animator: CandleAnimator;

  public prevCount = 0;
  public prevRawCount = 0;
  public prevFirstBarTime: number | null = null;
  public prevBarStep: number | null = null;
  public prevChartStyle: SeriesStyle = "candles";
  public hasInitializedRange = false;

  constructor(buffer?: CandleDataBuffer, animator?: CandleAnimator) {
    this.buffer = buffer ?? new CandleDataBuffer();
    this.animator = animator ?? new CandleAnimator({ easeRate: 16.0, pulseDecayRate: 3.6 });
  }

  public sync(
    rawCandles: Candle[],
    chartStyle: SeriesStyle,
    ctx: CandleSyncContext,
  ): CandleSyncResult {
    const candles = chartStyle === "heikin_ashi" ? toHeikinAshiCandles(rawCandles) : rawCandles;
    const buffer = this.buffer;
    const prevCount = this.prevCount;
    const prevRawCount = this.prevRawCount;
    const firstBar = candles.length > 0 ? candles[0] : null;
    const firstBarTime = firstBar && firstBar.time > 0 ? toUnixSeconds(firstBar.time) : null;
    const lastBar = candles.length > 0 ? candles[candles.length - 1] : null;
    const lastBarTime = lastBar && lastBar.time > 0 ? toUnixSeconds(lastBar.time) : null;

    const cleanLastBar = (() => {
      if (!lastBar || lastBarTime === null) return null;
      const clean = sanitizeOhlcValues(lastBar.open, lastBar.high, lastBar.low, lastBar.close);
      return clean ? { ...lastBar, time: lastBarTime, ...clean } : null;
    })();

    const historyHeadMatches = (() => {
      if (buffer.count === 0 || !firstBar) return false;
      const bufFirst = buffer.getCandle(0);
      if (!bufFirst || !approxEqualF32(bufFirst.close, firstBar.close)) return false;
      if (buffer.count >= 2 && candles.length >= 2) {
        const idx = candles.length === prevRawCount ? candles.length - 2 : prevRawCount - 1;
        const rawPrev = candles[idx];
        const bufPrev = buffer.getCandle(buffer.count === prevCount ? buffer.count - 2 : buffer.count - 1);
        if (rawPrev && bufPrev) {
          // A completed candle's volume can arrive after rollover with an unchanged close.
          const volume = Number.isFinite(rawPrev.volume) ? Math.fround(rawPrev.volume!) : 0;
          if (!approxEqualF32(bufPrev.close, rawPrev.close) || bufPrev.volume !== volume) return false;
        }
      }
      return true;
    })();

    // 1. Same-bar tick update: O(1) bufferSubData (32 bytes) without memory allocation
    const isSameBarUpdate =
      this.prevChartStyle === chartStyle &&
      prevCount > 0 &&
      prevRawCount > 0 &&
      candles.length === prevRawCount &&
      buffer.count === prevCount &&
      firstBarTime !== null &&
      this.prevFirstBarTime === firstBarTime &&
      lastBarTime !== null &&
      buffer.getTime(buffer.count - 1) === lastBarTime &&
      cleanLastBar !== null &&
      historyHeadMatches;

    if (isSameBarUpdate && cleanLastBar) {
      if (!ctx.kinematics) {
        buffer.updateLastCandle(cleanLastBar);
        return { mode: "same_bar", viewport: null, needsDraw: true, needsWakeUp: false };
      }
      const prevOpen = buffer.getCandle(buffer.count - 1)?.open;
      this.animator.updateTarget(cleanLastBar);
      if (
        !this.animator.isCurrentlyAnimating() ||
        (prevOpen !== undefined && !approxEqualF32(prevOpen, cleanLastBar.open))
      ) {
        buffer.updateLastCandle(cleanLastBar);
        ctx.kinematics.setCandleData(buffer.data, buffer.count, 8);
        const viewport = ctx.kinematics.getViewportState(ctx.effectiveDpr);
        if (ctx.glPipeline) {
          ctx.glPipeline.updateLastCandle(buffer.data, buffer.count - 1);
        }
        if (ctx.hud && ctx.hud.getHoverData() !== null) {
          const layout = buffer.getLayout();
          ctx.hud.refreshHoverData(layout.buffer, layout.count, layout.times);
        }
        return { mode: "same_bar", viewport, needsDraw: true, needsWakeUp: false };
      }
      ctx.kinematics.wakeUp();
      return { mode: "same_bar_animating", viewport: null, needsDraw: false, needsWakeUp: true };
    }

    // 2. Appended bar(s) update: update previously-forming bar and append new candle(s)
    const prevRawLast = prevRawCount > 0 && prevRawCount < candles.length ? candles[prevRawCount - 1] : null;
    const prevRawLastTime = prevRawLast && prevRawLast.time > 0 ? toUnixSeconds(prevRawLast.time) : null;
    const isAppendedBarsUpdate =
      this.prevChartStyle === chartStyle &&
      prevCount >= 2 &&
      prevRawCount > 0 &&
      candles.length > prevRawCount &&
      candles.length <= prevRawCount + 5 &&
      buffer.count === prevCount &&
      firstBarTime !== null &&
      this.prevFirstBarTime === firstBarTime &&
      prevRawLastTime !== null &&
      buffer.getTime(buffer.count - 1) === prevRawLastTime;

    if (isAppendedBarsUpdate && prevRawLast) {
      const minStep = this.prevBarStep
        ? Math.max(30, Math.floor(this.prevBarStep * 0.70))
        : 30;
      const cleanPrevLast = sanitizeOhlcValues(
        prevRawLast.open,
        prevRawLast.high,
        prevRawLast.low,
        prevRawLast.close,
      );
      if (cleanPrevLast) {
        buffer.updateLastCandle({
          ...prevRawLast,
          time: prevRawLastTime!,
          ...cleanPrevLast,
        });
      }

      let appendedCount = 0;
      let hasStepViolation = false;
      let lastAppended: Candle | null = null;
      for (let i = prevRawCount; i < candles.length; i++) {
        const raw = candles[i];
        if (!raw || !(raw.time > 0)) continue;
        const clean = sanitizeOhlcValues(raw.open, raw.high, raw.low, raw.close);
        if (!clean) continue;
        const time = toUnixSeconds(raw.time);
        const lastBufTime = buffer.getTime(buffer.count - 1);
        if (lastBufTime !== null) {
          if (time <= lastBufTime) continue;
          if (time - lastBufTime < minStep) {
            hasStepViolation = true;
            break;
          }
        }
        const normalizedBar: Candle = { ...raw, time, ...clean };
        buffer.appendCandle(normalizedBar);
        lastAppended = normalizedBar;
        appendedCount++;
      }
      if (!hasStepViolation && appendedCount > 0) {
        if (appendedCount === 1 && lastAppended) {
          this.animator.spawnBar(lastAppended);
          buffer.updateLastCandle(this.animator.getCurrent());
        } else if (lastAppended) {
          this.animator.updateTarget(lastAppended, true);
        }
        const layout = buffer.getLayout();
        if (ctx.glPipeline) {
          ctx.glPipeline.uploadCandles(layout.buffer, layout.count);
        }
        let viewport: ViewportState | null = null;
        if (ctx.kinematics) {
          ctx.kinematics.setCandleData(layout.buffer, layout.count, 8);
          const currentRange = ctx.kinematics.getLogicalRange();
          const delta = layout.count - prevCount;
          const expectedTo = prevCount + ctx.extraRightBars;
          const isNearRightEdge = currentRange.to >= expectedTo - 5;
          if (isNearRightEdge && delta > 0) {
            ctx.kinematics.setRange(
              {
                from: currentRange.from + delta,
                to: currentRange.to + delta,
              },
              true,
            );
          }
          viewport = ctx.kinematics.getViewportState(ctx.effectiveDpr);
          if (this.animator.isCurrentlyAnimating()) {
            ctx.kinematics.wakeUp();
          }
        }
        this.prevCount = layout.count;
        this.prevRawCount = candles.length;
        return {
          mode: "appended",
          viewport,
          needsDraw: true,
          needsWakeUp: this.animator.isCurrentlyAnimating(),
        };
      }
    }

    // 3. Dataset change / initial load / large history load / prepended bars / sliding window refresh
    const prevTimesSnapshot = buffer.count > 0 ? buffer.getLayout().times.slice() : null;
    const deduped = normalizeCandles(candles);
    const prevLastTime =
      prevTimesSnapshot && prevTimesSnapshot.length > 0
        ? prevTimesSnapshot[prevTimesSnapshot.length - 1]!
        : null;
    const currentLastTime = deduped.length > 0 ? deduped[deduped.length - 1]!.time : null;
    const currentBarStep =
      deduped.length > 1
        ? getEstimatedBarStep(deduped.map((c) => c.time))
        : null;
    const barStepChanged =
      this.prevBarStep !== null &&
      currentBarStep !== null &&
      Math.abs(currentBarStep - this.prevBarStep) > Math.max(10, this.prevBarStep * 0.15);

    const isPrependedBarsUpdate =
      !barStepChanged &&
      this.hasInitializedRange &&
      prevCount > 20 &&
      deduped.length > prevCount &&
      firstBarTime !== null &&
      this.prevFirstBarTime !== null &&
      firstBarTime < this.prevFirstBarTime &&
      prevLastTime !== null &&
      currentLastTime !== null &&
      Math.abs(currentLastTime - prevLastTime) <= Math.max(300, (currentBarStep ?? 60) * 2);

    let slidingShiftIdx = -1;
    if (
      !barStepChanged &&
      !isPrependedBarsUpdate &&
      this.hasInitializedRange &&
      prevTimesSnapshot &&
      prevCount > 20 &&
      deduped.length > 20 &&
      firstBarTime !== null &&
      this.prevFirstBarTime !== null &&
      firstBarTime > this.prevFirstBarTime &&
      prevLastTime !== null &&
      firstBarTime <= prevLastTime
    ) {
      const targetFirst = deduped[0]!.time;
      const matchTol = Math.max(1, Math.floor((currentBarStep ?? 60) * 0.25));
      for (let i = 1; i < prevTimesSnapshot.length; i++) {
        if (Math.abs(prevTimesSnapshot[i]! - targetFirst) <= matchTol) {
          slidingShiftIdx = i;
          break;
        }
      }
    }
    const isSlidingWindowUpdate = slidingShiftIdx > 0;

    const isDatasetChange =
      barStepChanged ||
      (!isPrependedBarsUpdate &&
        !isSlidingWindowUpdate &&
        this.prevFirstBarTime !== null &&
        firstBarTime !== null &&
        this.prevFirstBarTime !== firstBarTime);

    if (isDatasetChange || deduped.length === 0) {
      this.hasInitializedRange = false;
    }

    buffer.setCandles(deduped);
    if (deduped.length > 0) {
      this.animator.updateTarget(deduped[deduped.length - 1]!, true);
    } else {
      this.animator.reset();
    }
    const layout = buffer.getLayout();
    if (ctx.glPipeline) {
      ctx.glPipeline.uploadCandles(layout.buffer, layout.count);
    }

    let viewport: ViewportState | null = null;
    if (ctx.kinematics) {
      if (isDatasetChange) {
        ctx.kinematics.resetPriceScale();
      }
      ctx.kinematics.setCandleData(layout.buffer, layout.count, 8);

      if (isPrependedBarsUpdate) {
        const delta = layout.count - prevCount;
        ctx.kinematics.shiftRange(delta);
      } else if (isSlidingWindowUpdate) {
        const currentRange = ctx.kinematics.getLogicalRange();
        const isNearRightEdge = currentRange.to >= prevCount + ctx.extraRightBars - 5;
        if (isNearRightEdge) {
          const span = Math.max(10, currentRange.to - currentRange.from);
          const to = layout.count + ctx.extraRightBars;
          ctx.kinematics.setRange({ from: to - span, to }, true);
        } else {
          ctx.kinematics.setRange(
            {
              from: currentRange.from - slidingShiftIdx,
              to: currentRange.to - slidingShiftIdx,
            },
            true,
          );
        }
      } else if (!this.hasInitializedRange && layout.count > 0) {
        const to = layout.count + ctx.extraRightBars;
        const from = to - ctx.visibleBars;
        ctx.kinematics.setRange({ from, to }, true);
        this.hasInitializedRange = true;
      } else if (this.hasInitializedRange && layout.count > prevCount && prevCount > 0) {
        const currentRange = ctx.kinematics.getLogicalRange();
        const delta = layout.count - prevCount;
        const toExpected = prevCount + ctx.extraRightBars;
        const isNearRightEdge = currentRange.to >= toExpected - 5;
        if (isNearRightEdge) {
          ctx.kinematics.setRange(
            {
              from: currentRange.from + delta,
              to: currentRange.to + delta,
            },
            true,
          );
        }
      }
      viewport = ctx.kinematics.getViewportState(ctx.effectiveDpr);
    }

    this.prevCount = layout.count;
    this.prevRawCount = candles.length;
    this.prevFirstBarTime = firstBarTime;
    this.prevBarStep = currentBarStep;
    this.prevChartStyle = chartStyle;

    return { mode: "full", viewport, needsDraw: true, needsWakeUp: false };
  }

  public reset(): void {
    this.prevCount = 0;
    this.prevRawCount = 0;
    this.prevFirstBarTime = null;
    this.prevBarStep = null;
    this.hasInitializedRange = false;
    this.animator.reset();
    this.buffer.setCandles([]);
  }
}
