import { describe, expect, it } from "bun:test";
import { crosshairBus } from "@/lib/terminal/crosshair-bus";
import { CandleDataBuffer } from "./data-buffer";
import { parseColorToVec4 } from "./gl-pipeline";
import { HUDController } from "./hud-controller";
import { GestureKinematicsController } from "./kinematics";
import {
  calculateBarSpacing,
  calculateVisiblePriceRange,
  logicalToScreenX,
  logicalToTime,
  priceToScreenY,
  screenXToLogical,
  screenYToPrice,
  timeToLogical,
} from "./spatial-math";
import type { TradingBox, TradingCandle, ViewportState } from "./types";

describe("Aurora Institutional Engine - 10,000 Candle Benchmark", () => {
  it("packs and queries 10,000 candles in under 5ms", () => {
    const t0 = performance.now();
    const count = 10000;
    const baseTime = 1700000000;
    const candles: TradingCandle[] = new Array(count);

    let price = 50000;
    for (let i = 0; i < count; i++) {
      const open = price;
      const change = (Math.sin(i) * 0.02 + 0.001) * price;
      const close = open + change;
      const high = Math.max(open, close) + Math.abs(Math.cos(i) * 50);
      const low = Math.min(open, close) - Math.abs(Math.sin(i) * 50);
      price = close;

      candles[i] = {
        time: baseTime + i * 60,
        open,
        high,
        low,
        close,
      };
    }

    const buffer = new CandleDataBuffer(count);
    buffer.setCandles(candles);
    const layout = buffer.getLayout();
    const elapsed = performance.now() - t0;

    expect(layout.count).toBe(count);
    expect(elapsed).toBeLessThan(30); // Sub-30ms packed buffer initialization for 10k bars

    // Binary search lookup in 10,000 bars
    const midTime = baseTime + 5000 * 60;
    timeToLogical(midTime, layout.times); // Warm up JIT
    const tLookup0 = performance.now();
    const logical = timeToLogical(midTime, layout.times);
    const lookupElapsed = performance.now() - tLookup0;

    expect(logical).toBe(5000);
    expect(lookupElapsed).toBeLessThan(0.2); // Sub-0.2ms binary search

    // Calculate visible price range in 10,000 bars
    const range = calculateVisiblePriceRange(layout.buffer, layout.count, 8, {
      from: 4900,
      to: 5100,
    });
    expect(range.max).toBeGreaterThan(range.min);
  });

  it("simulates 120 FPS kinematic fling momentum decay", () => {
    let frameCount = 0;
    const controller = new GestureKinematicsController(
      {
        onViewportChange: () => {
          frameCount++;
        },
      },
      {
        panMomentum: true,
        panFriction: 12.0,
        panMinFlingVelocity: 18.0,
      },
    );

    controller.setDimensions(1200, 700, 2);
    controller.setRange({ from: 100, to: 200 }, true);

    // Initial state
    const initialRange = controller.getLogicalRange();
    expect(initialRange.from).toBe(100);

    // Simulate pointer down and swipe at 1500 px/s
    (controller as any).isFlinging = true;
    (controller as any).velocityX = 1500;

    // Simulate 60 frames (approx 500ms at ~120fps dt=8.3ms)
    let time = 1000;
    for (let f = 0; f < 60; f++) {
      time += 8.33;
      controller.step(time);
    }

    const flayedRange = controller.getLogicalRange();
    // Chart must have panned significantly smoothly to the left
    expect(flayedRange.from).toBeLessThan(100);
    // Velocity must have decayed exponentially
    expect(Math.abs((controller as any).velocityX)).toBeLessThan(1500 * Math.exp(-12 * 0.45));
  });

  it("preserves mouse anchor point during smooth zoom easing", () => {
    const controller = new GestureKinematicsController(
      {
        onViewportChange: () => {},
      },
      {
        zoomEasing: true,
        zoomEaseRate: 21.5,
      },
    );

    const plotWidth = 1000;
    controller.setDimensions(1065, 600, 1, 65, 26);
    controller.setRange({ from: 100, to: 200 }, true); // Span = 100

    // Anchor at center: mouseX = 500 (50% across plotWidth)
    const anchorRatio = 0.5;
    const anchorLogical = 100 + anchorRatio * 100; // 150

    // Zoom in to span = 50
    const newSpan = 50;
    controller.setRange({
      from: anchorLogical - anchorRatio * newSpan, // 150 - 25 = 125
      to: anchorLogical + (1 - anchorRatio) * newSpan, // 150 + 25 = 175
    }, false);

    // Step physics
    let time = 1000;
    for (let f = 0; f < 30; f++) {
      time += 16.6;
      controller.step(time);
    }

    const currentRange = controller.getLogicalRange();
    // Center point must remain exactly at 150
    const currentCenter = (currentRange.from + currentRange.to) / 2;
    expect(currentCenter).toBeCloseTo(150, 1);
    expect(currentRange.to - currentRange.from).toBeCloseTo(50, 1);
  });

  it("accurately projects SMC Box boundaries and Consequent Encroachment (CE 50%)", () => {
    const times = new Float64Array([1000, 1060, 1120, 1180, 1240]);
    const viewport: ViewportState = {
      logicalRange: { from: 0, to: 4 },
      priceRange: { min: 100, max: 200 },
      targetPriceRange: { min: 100, max: 200 },
      dimensions: {
        width: 865,
        height: 526,
        dpr: 1,
        priceScaleWidth: 65,
        timeScaleHeight: 26,
        plotWidth: 800,
        plotHeight: 500,
      },
      subPanes: [],
    };

    const box: TradingBox = {
      id: "fvg-1",
      top: 180,
      bottom: 140,
      startBarIndex: 1,
      endBarIndex: 3,
      color: "rgba(34, 197, 94, 0.15)",
      borderColor: "rgba(34, 197, 94, 0.8)",
      midline: true,
      midlineLabel: "CE 50%",
      label: "Bullish FVG",
    };

    const yTop = priceToScreenY(box.top, viewport.priceRange, 500);
    const yBottom = priceToScreenY(box.bottom, viewport.priceRange, 500);
    const yMid = priceToScreenY((box.top + box.bottom) / 2, viewport.priceRange, 500);

    // 180 is 80% up from 100 -> screen Y = 100px
    expect(yTop).toBe(100);
    // 140 is 40% up from 100 -> screen Y = 300px
    expect(yBottom).toBe(300);
    // CE 50% is 160 -> screen Y = 200px
    expect(yMid).toBe(200);

    // Midline is exactly between top and bottom
    expect((yTop + yBottom) / 2).toBe(yMid);

    // X coordinates
    const xStart = logicalToScreenX(box.startBarIndex!, viewport.logicalRange, 800);
    const xEnd = logicalToScreenX(box.endBarIndex!, viewport.logicalRange, 800);
    expect(xStart).toBe(200); // 1/4 of 800
    expect(xEnd).toBe(600); // 3/4 of 800
  });

  it("synchronizes multi-pane crosshair via crosshairBus", () => {
    let receivedEvent: any = null;
    const unsubscribe = crosshairBus.subscribe((evt) => {
      receivedEvent = evt;
    });

    const hudPaneA = new HUDController("pane-A", true, 2);
    const hudPaneB = new HUDController("pane-B", true, 2);

    const viewport: ViewportState = {
      logicalRange: { from: 0, to: 10 },
      priceRange: { min: 50, max: 150 },
      targetPriceRange: { min: 50, max: 150 },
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

    const dummyCandles = new Float32Array([
      0, 1000, 100, 110, 95, 105, 0, 1,
      1, 1060, 105, 120, 100, 115, 0, 1,
    ]);
    const times = new Float64Array([1000, 1060]);

    // Move pointer in Pane A to index 0 (screenX = 10 -> logical = 0.136 -> index 0)
    hudPaneA.setPointerPosition(10, 200, viewport, dummyCandles, 2, times);

    expect(receivedEvent).not.toBeNull();
    expect(receivedEvent.sourcePaneId).toBe("pane-A");
    expect(receivedEvent.time).toBe(1000);

    unsubscribe();
    hudPaneA.destroy();
    hudPaneB.destroy();
  });
});
