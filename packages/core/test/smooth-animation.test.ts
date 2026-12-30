import { describe, expect, it } from "bun:test";
import { CandleAnimator } from "../src/candle-animator";
import { CandleDataBuffer } from "../src/data-buffer";
import { GestureKinematicsController } from "../src/kinematics";
import { renderLivePriceLine } from "../src/primitives-renderer";
import { ScaleRenderer } from "../src/scale-renderer";
import { getAuroraTheme } from "../src/theme";
import type { CandlePulseState, Candle, ViewportState } from "../src/types";

describe("Smooth Candle Animation & Kinematics Integration", () => {
  it("drives RAF step through GestureKinematicsController and triggers viewport render", () => {
    const animator = new CandleAnimator({ easeRate: 26.0 });
    const buffer = new CandleDataBuffer(10);
    const initialBar: Candle = {
      time: 1000,
      open: 100,
      high: 105,
      low: 95,
      close: 100,
    };
    buffer.setCandles([initialBar]);
    animator.updateTarget(initialBar);

    let viewportRenderCount = 0;
    const controller = new GestureKinematicsController(
      {
        onViewportChange: () => {
          viewportRenderCount++;
        },
        onFrameStep: (now) => {
          const updated = animator.step(now);
          if (!updated) return false;
          const current = animator.getCurrent();
          buffer.updateLastCandle(current);
          return true;
        },
      },
      {
        autoScaleEasing: true,
      },
    );

    controller.setCandleData(buffer.data, buffer.count, 8);
    controller.setDimensions(800, 600, 1, 65, 26);

    // Initial state: not animating
    expect(animator.isCurrentlyAnimating()).toBe(false);
    expect(viewportRenderCount).toBe(0);

    // Live tick arrives: close jumps to 110 (bull tick)
    animator.updateTarget({
      time: 1000,
      open: 100,
      high: 110,
      low: 95,
      close: 110,
    });
    expect(animator.isCurrentlyAnimating()).toBe(true);
    expect(animator.getPulse().direction).toBe("up");
    expect(animator.getPulse().intensity).toBe(1.0);

    // Initial timestamp
    let t = 1000;
    controller.step(t);
    expect(viewportRenderCount).toBe(1);

    // Advance one 60fps frame (16.6ms)
    t += 16.6;
    controller.step(t);
    expect(viewportRenderCount).toBe(2);

    // In buffer, close has smoothly moved between 100 and 110
    const runningCandle = buffer.getCandle(0);
    expect(runningCandle.close).toBeGreaterThan(100);
    expect(runningCandle.close).toBeLessThan(110);

    // Run until convergence (~30 frames)
    for (let i = 0; i < 35; i++) {
      t += 16.6;
      controller.step(t);
    }

    // Animation converged
    expect(animator.isCurrentlyAnimating()).toBe(false);
    expect(buffer.getCandle(0).close).toBeCloseTo(110, 4);

    // Subsequent steps without animation should NOT trigger new renders
    const finalCount = viewportRenderCount;
    t += 16.6;
    controller.step(t);
    expect(viewportRenderCount).toBe(finalCount);
  });

  it("renderLivePriceLine applies pulse glow and dynamic line width", () => {
    const theme = getAuroraTheme("dark");
    const viewport: ViewportState = {
      logicalRange: { from: 0, to: 10 },
      priceRange: { min: 90, max: 110 },
      targetPriceRange: { min: 90, max: 110 },
      dimensions: {
        width: 800,
        height: 600,
        dpr: 1,
        priceScaleWidth: 65,
        timeScaleHeight: 26,
        plotWidth: 735,
        plotHeight: 574,
      },
      subPanes: [],
    };

    const drawOps: Record<string, any> = {};
    const mockCtx = {
      save: () => {},
      restore: () => {},
      beginPath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      stroke: () => {},
      setLineDash: (d: number[]) => {
        drawOps.dash = d;
      },
      set strokeStyle(val: string) {
        drawOps.strokeStyle = val;
      },
      set lineWidth(val: number) {
        drawOps.lineWidth = val;
      },
      set shadowColor(val: string) {
        drawOps.shadowColor = val;
      },
      set shadowBlur(val: number) {
        drawOps.shadowBlur = val;
      },
    } as unknown as CanvasRenderingContext2D;

    // Normal price line without pulse
    renderLivePriceLine(mockCtx, viewport, theme, 102, true, 5, 574);
    expect(drawOps.lineWidth).toBe(1);
    expect(drawOps.shadowBlur).toBeUndefined();

    // Price line with active UP pulse
    const upPulse: CandlePulseState = { direction: "up", intensity: 0.8 };
    renderLivePriceLine(mockCtx, viewport, theme, 102, true, 5, 574, upPulse);
    expect(drawOps.lineWidth).toBeGreaterThan(1);
    expect(drawOps.strokeStyle).toBe(theme.bull);
    expect(drawOps.shadowColor).toBe(theme.bull);
    expect(drawOps.shadowBlur).toBe(Math.round(4 * 0.8));

    // Price line with active DOWN pulse
    const downPulse: CandlePulseState = { direction: "down", intensity: 1.0 };
    renderLivePriceLine(mockCtx, viewport, theme, 102, false, 5, 574, downPulse);
    expect(drawOps.strokeStyle).toBe(theme.bear);
    expect(drawOps.shadowColor).toBe(theme.bear);
    expect(drawOps.shadowBlur).toBe(4);
  });

  it("ScaleRenderer applies halo glow around live price badge on momentum pulse", () => {
    const scaleRenderer = new ScaleRenderer();
    const theme = getAuroraTheme("dark");
    const viewport: ViewportState = {
      logicalRange: { from: 0, to: 10 },
      priceRange: { min: 90, max: 110 },
      targetPriceRange: { min: 90, max: 110 },
      dimensions: {
        width: 800,
        height: 600,
        dpr: 1,
        priceScaleWidth: 65,
        timeScaleHeight: 26,
        plotWidth: 735,
        plotHeight: 574,
      },
      subPanes: [],
    };

    let capturedShadowBlur: number | null = null;
    let capturedShadowColor: string | null = null;

    const mockCtx = {
      save: () => {},
      restore: () => {},
      beginPath: () => {},
      moveTo: () => {},
      rect: () => {},
      roundRect: () => {},
      lineTo: () => {},
      stroke: () => {},
      fill: () => {},
      fillRect: () => {},
      fillText: () => {},
      measureText: () => ({ width: 40 }),
      setLineDash: () => {},
      set fillStyle(_: string) {},
      set strokeStyle(_: string) {},
      set lineWidth(_: number) {},
      set font(_: string) {},
      set textAlign(_: string) {},
      set shadowColor(val: string) {
        capturedShadowColor = val;
      },
      set shadowBlur(val: number) {
        capturedShadowBlur = val;
      },
    } as unknown as CanvasRenderingContext2D;

    const pulse: CandlePulseState = { direction: "up", intensity: 1.0 };
    scaleRenderer.renderPriceScale(
      mockCtx,
      viewport,
      theme,
      2,
      105.5,
      true,
      null,
      undefined,
      undefined,
      pulse,
    );

    expect(capturedShadowBlur).toBe(8);
    expect(capturedShadowColor).toBe(theme.bull);
  });
});
