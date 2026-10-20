import { describe, expect, it } from "bun:test";
import { HUDController } from "./hud-controller";
import { generatePriceTicks, generateTimeTicks, snap } from "./scale-renderer";
import type { ViewportState } from "./types";

describe("ScaleRenderer & HUDController", () => {
  it("snaps pixel values to 0.5 boundary", () => {
    expect(snap(10.1)).toBe(10.5);
    expect(snap(10.9)).toBe(10.5);
    expect(snap(0)).toBe(0.5);
  });

  it("generates price ticks with proper formatting", () => {
    const ticks = generatePriceTicks({ min: 100, max: 200 }, 500, 2, 5);
    expect(ticks.length).toBeGreaterThanOrEqual(3);
    for (const t of ticks) {
      expect(t.price).toBeGreaterThanOrEqual(100);
      expect(t.price).toBeLessThanOrEqual(200);
      expect(t.text).toMatch(/^\d+\.\d{2}$/);
    }
  });

  it("generates time ticks for visible range", () => {
    const times = new Float64Array([1000, 1060, 1120, 1180, 1240]);
    const ticks = generateTimeTicks({ from: 0, to: 4 }, times, 800, 100);
    expect(ticks.length).toBeGreaterThan(0);
    expect(ticks[0]!.text).toBeDefined();
  });

  it("HUDController calculates OHLC and change % on pointer move", () => {
    let capturedHover: any = null;
    const hud = new HUDController("test-pane", false, 2, (h) => {
      capturedHover = h;
    });

    const viewport: ViewportState = {
      logicalRange: { from: 0, to: 1 },
      priceRange: { min: 10, max: 20 },
      targetPriceRange: { min: 10, max: 20 },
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

    // 2 candles: [idx, time, open, high, low, close, vol, isUp]
    const candleData = new Float32Array([
      0, 1700000000, 10.0, 15.0, 9.5, 12.0, 0, 1,
      1, 1700000060, 12.0, 18.0, 11.5, 16.5, 0, 1,
    ]);
    const times = new Float64Array([1700000000, 1700000060]);

    // Move pointer to screenX = 10, screenY = 20
    hud.setPointerPosition(10, 20, viewport, candleData, 2, times);

    expect(capturedHover).not.toBeNull();
    expect(capturedHover.open).toBe("10.00");
    expect(capturedHover.close).toBe("12.00");
    expect(capturedHover.isUp).toBe(true);
    expect(capturedHover.changeStr).toContain("+2.00");

    hud.destroy();
  });
});
