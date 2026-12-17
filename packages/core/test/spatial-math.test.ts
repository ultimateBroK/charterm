import { describe, expect, it } from "bun:test";
import { CandleDataBuffer } from "../src/data-buffer";
import {
  calculateBarSpacing,
  calculateVisiblePriceRange,
  getEstimatedBarStep,
  getNiceTickStep,
  logicalToScreenX,
  logicalToTime,
  priceToScreenY,
  screenToNDC,
  screenXToLogical,
  screenYToPrice,
  timeToLogical,
} from "../src/spatial-math";

describe("spatial-math", () => {
  const times = new Float64Array([1000, 1060, 1120, 1180, 1240]); // 5 candles, step 60

  it("maps exact time to logical index", () => {
    expect(timeToLogical(1000, times)).toBe(0);
    expect(timeToLogical(1060, times)).toBe(1);
    expect(timeToLogical(1120, times)).toBe(2);
    expect(timeToLogical(1240, times)).toBe(4);
  });

  it("extrapolates time beyond boundaries", () => {
    // Before first: 1000 - 60 = 940 -> -1
    expect(timeToLogical(940, times)).toBe(-1);
    // After last: 1240 + 120 = 1360 -> 4 + 2 = 6
    expect(timeToLogical(1360, times)).toBe(6);
  });

  it("converts logical to continuous time", () => {
    expect(logicalToTime(0, times)).toBe(1000);
    expect(logicalToTime(2.5, times)).toBe(1150);
    expect(logicalToTime(6, times)).toBe(1360);
  });

  it("bidirectional logical <-> screenX mapping", () => {
    const range = { from: 10, to: 50 };
    const plotWidth = 800;

    const screenX = logicalToScreenX(30, range, plotWidth);
    expect(screenX).toBe(400); // exactly middle

    const logical = screenXToLogical(400, range, plotWidth);
    expect(logical).toBe(30);

    const spacing = calculateBarSpacing(range, plotWidth);
    expect(spacing).toBe(20); // 800 / 40
  });

  it("bidirectional price <-> screenY mapping", () => {
    const priceRange = { min: 100, max: 200 };
    const plotHeight = 500;

    // Price 200 is at top (0px)
    expect(priceToScreenY(200, priceRange, plotHeight)).toBe(0);
    // Price 100 is at bottom (500px)
    expect(priceToScreenY(100, priceRange, plotHeight)).toBe(500);
    // Price 150 is middle (250px)
    expect(priceToScreenY(150, priceRange, plotHeight)).toBe(250);

    expect(screenYToPrice(250, priceRange, plotHeight)).toBe(150);
  });

  it("converts screen to WebGL NDC", () => {
    const ndcTopLeft = screenToNDC(0, 0, 800, 600);
    expect(ndcTopLeft.x).toBe(-1);
    expect(ndcTopLeft.y).toBe(1);

    const ndcCenter = screenToNDC(400, 300, 800, 600);
    expect(ndcCenter.x).toBe(0);
    expect(ndcCenter.y).toBe(0);

    const ndcBottomRight = screenToNDC(800, 600, 800, 600);
    expect(ndcBottomRight.x).toBe(1);
    expect(ndcBottomRight.y).toBe(-1);
  });

  it("calculates nice tick steps", () => {
    expect(getNiceTickStep(100, 5)).toBe(20);
    expect(getNiceTickStep(10, 5)).toBe(2);
    expect(getNiceTickStep(0.005, 5)).toBe(0.001);
  });

  it("memoizes getEstimatedBarStep on Float64Array and invalidates when mutated in place", () => {
    const buf = new Float64Array([1000, 1060, 1120, 1180, 1240]);
    expect(getEstimatedBarStep(buf)).toBe(60);
    expect(getEstimatedBarStep(buf)).toBe(60);
    buf[0] = 1000;
    buf[1] = 4600;
    buf[2] = 8200;
    buf[3] = 11800;
    buf[4] = 15400;
    expect(getEstimatedBarStep(buf)).toBe(3600);
  });
});

describe("data-buffer", () => {
  it("packs candles correctly into Float32Array", () => {
    const buffer = new CandleDataBuffer(10);
    buffer.setCandles([
      { time: 100, open: 10, high: 15, low: 8, close: 14 },
      { time: 160, open: 14, high: 16, low: 11, close: 12 },
    ]);

    expect(buffer.count).toBe(2);
    const layout = buffer.getLayout();
    expect(layout.count).toBe(2);

    // Candle 0
    expect(layout.buffer[0]).toBe(0); // index
    expect(layout.buffer[1]).toBe(100); // time
    expect(layout.buffer[2]).toBe(10); // open
    expect(layout.buffer[3]).toBe(15); // high
    expect(layout.buffer[4]).toBe(8); // low
    expect(layout.buffer[5]).toBe(14); // close
    expect(layout.buffer[7]).toBe(1); // isUp = 1

    // Candle 1 (bearish)
    expect(layout.buffer[8 + 7]).toBe(0); // isUp = 0

    // Check visible price range calculation
    const range = calculateVisiblePriceRange(layout.buffer, layout.count, 8, {
      from: 0,
      to: 1,
    }, { top: 0.1, bottom: 0.1 });

    // minLow = 8, maxHigh = 16. Diff = 8. top/bottom 10% = 0.8
    expect(range.min).toBeCloseTo(7.2);
    expect(range.max).toBeCloseTo(16.8);
  });
});
