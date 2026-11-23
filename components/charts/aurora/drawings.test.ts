import { describe, expect, it } from "bun:test";
import { CandleDataBuffer } from "./data-buffer";
import {
  applyAngleLock,
  applyDrawingHandleDrag,
  computeMeasureStats,
  createDefaultRiskRewardLevels,
  drawingsToPrimitives,
  formatDuration,
  hitTestDrawings,
  snapToCandleBuffer,
  type ChartDrawing,
} from "./drawings";
import { GestureKinematicsController } from "./kinematics";
import { generatePriceTicks } from "./scale-renderer";
import { priceToScreenY } from "./spatial-math";
import type { ViewportState } from "./types";

const testViewport: ViewportState = {
  logicalRange: { from: 0, to: 10 },
  priceRange: { min: 100, max: 200 },
  targetPriceRange: { min: 100, max: 200 },
  dimensions: {
    width: 800,
    height: 500,
    dpr: 1,
    priceScaleWidth: 65,
    timeScaleHeight: 26,
    plotWidth: 735,
    plotHeight: 474,
  },
  subPanes: [],
};

describe("AuroraChart Interactive Drawings, Measure & Axis Kinematics", () => {
  it("snaps coordinates to nearest candle OHLC in weak and strong magnet modes", () => {
    const buf = new CandleDataBuffer(8);
    buf.setCandles([
      { time: 1000, open: 120, high: 150, low: 110, close: 140 },
      { time: 1060, open: 140, high: 165, low: 135, close: 160 },
    ]);

    const highY = priceToScreenY(150, testViewport.priceRange, 474);

    // Off mode does not snap
    const offSnap = snapToCandleBuffer(1002, 149, highY + 2, buf, testViewport, 474, "off");
    expect(offSnap.snapped).toBe(false);
    expect(offSnap.price).toBe(149);

    // Weak mode snaps when within 16px vertically
    const weakNear = snapToCandleBuffer(1002, 149, highY + 5, buf, testViewport, 474, "weak");
    expect(weakNear.snapped).toBe(true);
    expect(weakNear.time).toBe(1000);
    expect(weakNear.price).toBe(150);

    // Weak mode ignores when far vertically
    const weakFar = snapToCandleBuffer(1002, 180, highY - 100, buf, testViewport, 474, "weak");
    expect(weakFar.snapped).toBe(false);

    // Strong mode (or Ctrl override) always snaps to closest OHLC
    const strongSnap = snapToCandleBuffer(1002, 180, highY - 100, buf, testViewport, 474, "off", true);
    expect(strongSnap.snapped).toBe(true);
    expect(strongSnap.price).toBe(150);
  });

  it("locks trendline angle to 45-degree increments and computes measure stats", () => {
    const lockedHoriz = applyAngleLock(100, 200, 200, 205);
    expect(Math.abs(lockedHoriz.y - 200)).toBeLessThan(1e-6);

    const lockedDiag = applyAngleLock(100, 200, 200, 105);
    expect(Math.abs(lockedDiag.x - 100 - (200 - lockedDiag.y))).toBeLessThan(1e-4);

    const times = new Float64Array([1000, 1900, 2800, 3700, 4600]);
    const stats = computeMeasureStats(1000, 2000, 4600, 2050, times, 2);
    expect(stats.barsCount).toBe(4);
    expect(stats.priceDelta).toBeCloseTo(50, 6);
    expect(stats.percentDelta).toBeCloseTo(2.5, 6);
    expect(stats.pointsDelta).toBeCloseTo(500, 4);
    expect(stats.durationStr).toBe("1h");
    expect(formatDuration(9000)).toBe("2h 30m");
  });

  it("converts user drawings to Aurora primitives and supports hit-testing & handle dragging", () => {
    const times = new Float64Array([1000, 1060, 1120, 1180, 1240, 1300]);
    const rr = createDefaultRiskRewardLevels("position_long", 120, 160, 100);
    expect(rr.targetPrice).toBe(160);
    expect(rr.stopPrice).toBe(100);

    const drawings: ChartDrawing[] = [
      { id: "h1", type: "horizontal", t1: 1000, p1: 150 },
      { id: "t1", type: "trendline", t1: 1000, p1: 120, t2: 1240, p2: 180 },
      { id: "b1", type: "fvg_box", t1: 1060, p1: 140, t2: 1180, p2: 130 },
      {
        id: "p1",
        type: "position_long",
        t1: 1120,
        p1: 120,
        t2: 1300,
        p2: 160,
        stopPrice: 100,
        targetPrice: 160,
      },
    ];

    const prims = drawingsToPrimitives(drawings, 2);
    expect(prims.levels.length).toBe(1);
    expect(prims.segments.length).toBe(1);
    expect(prims.boxes.length).toBe(2);
    expect(prims.boxes[0]!.midline).toBe(true);
    expect(prims.boxes[1]!.riskReward?.ratio).toBeCloseTo(2, 4);

    // Hit test horizontal line
    const hY = priceToScreenY(150, testViewport.priceRange, 474);
    const hit = hitTestDrawings(200, hY, drawings, testViewport, times, 474);
    expect(hit?.drawingId).toBe("h1");

    // Drag target handle on position_long
    const updated = applyDrawingHandleDrag(drawings[3]!, "target", 1300, 180);
    expect(updated.targetPrice).toBe(180);
  });

  it("supports time-axis zoom, manual vertical Y panning, and pan pause in GestureKinematicsController", () => {
    const ctrl = new GestureKinematicsController({ onViewportChange: () => {} });
    ctrl.setDimensions(800, 500, 1, 65, 26, 0);
    const data = new Float32Array([
      0, 1000, 100, 110, 90, 105, 0, 1,
      1, 1060, 105, 120, 100, 115, 0, 1,
    ]);
    ctrl.setCandleData(data, 2, 8);
    ctrl.setRange({ from: 0, to: 10 }, true);
    ctrl.step(100);

    expect(ctrl.getInteractionZone(100, 100)).toBe("plot");
    expect(ctrl.getInteractionZone(760, 100)).toBe("price-scale");
    expect(ctrl.getInteractionZone(100, 485)).toBe("time-scale");

    // Simulate time-scale drag
    (ctrl as any).element = { getBoundingClientRect: () => ({ left: 0, top: 0 }) };
    (ctrl as any).onPointerDown({ button: 0, pointerId: 1, pointerType: "mouse", clientX: 200, clientY: 485 });
    (ctrl as any).onPointerMove({ pointerId: 1, pointerType: "mouse", clientX: 280, clientY: 485 });
    (ctrl as any).onPointerUp({ pointerId: 1, pointerType: "mouse" });
    expect(ctrl.getLogicalRange().to - ctrl.getLogicalRange().from).toBeLessThan(10);

    // Simulate price-scale zoom then manual vertical pan
    (ctrl as any).onPointerDown({ button: 0, pointerId: 2, pointerType: "mouse", clientX: 760, clientY: 200 });
    (ctrl as any).onPointerMove({ pointerId: 2, pointerType: "mouse", clientX: 760, clientY: 140 });
    (ctrl as any).onPointerUp({ pointerId: 2, pointerType: "mouse" });
    expect(ctrl.isManualScaled()).toBe(true);

    const beforePanMin = ctrl.getPriceRange().min;
    (ctrl as any).onPointerDown({ button: 0, pointerId: 3, pointerType: "mouse", clientX: 300, clientY: 200 });
    (ctrl as any).onPointerMove({ pointerId: 3, pointerType: "mouse", clientX: 300, clientY: 260 });
    (ctrl as any).onPointerUp({ pointerId: 3, pointerType: "mouse" });
    ctrl.step(200);
    expect(ctrl.getPriceRange().min).toBeGreaterThan(beforePanMin);

    ctrl.resetPriceScale();
    expect(ctrl.isManualScaled()).toBe(false);

    // Pan pause prevents plot drag from changing logical range
    const beforeFrom = ctrl.getLogicalRange().from;
    ctrl.setPanPaused(true);
    (ctrl as any).onPointerDown({ button: 0, pointerId: 4, pointerType: "mouse", clientX: 300, clientY: 200 });
    (ctrl as any).onPointerMove({ pointerId: 4, pointerType: "mouse", clientX: 400, clientY: 200 });
    (ctrl as any).onPointerUp({ pointerId: 4, pointerType: "mouse" });
    expect(ctrl.getLogicalRange().from).toBe(beforeFrom);
  });

  it("generates well-spaced logarithmic ticks without overlapping", () => {
    const ticks = generatePriceTicks({ min: 10, max: 10000, isLog: true }, 400, 2, 6);
    expect(ticks.length).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < ticks.length; i++) {
      expect(Math.abs(ticks[i]!.y - ticks[i - 1]!.y)).toBeGreaterThanOrEqual(20);
    }
  });
});
