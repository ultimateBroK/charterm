import { describe, expect, it } from "bun:test";
import { CandleDataBuffer } from "@auroragl/core";
import { HUDController } from "@auroragl/core";
import { GestureKinematicsController } from "@auroragl/core";
import { formatScaledPrice, formatTime, ScaleRenderer } from "@auroragl/core";
import { priceToScreenY, screenYToPrice } from "@auroragl/core";
import { getAuroraTheme } from "@auroragl/core";
import type { ViewportState } from "@auroragl/core";
import { crosshairBus } from "@/lib/terminal/crosshair-bus";

function createRecordingCtx() {
  const fills: Array<{ color: string; x: number; y: number }> = [];
  const texts: Array<{ text: string; x: number; y: number; color: string }> = [];
  const rects: Array<{ x: number; y: number; w: number; h: number }> = [];
  let fillStyle = "";
  const ctx = {
    save: () => {},
    restore: () => {},
    beginPath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    stroke: () => {},
    strokeRect: () => {},
    setLineDash: () => {},
    rect: () => {},
    roundRect: () => {},
    fillRect: (x: number, y: number, w: number, h: number) => {
      rects.push({ x, y, w, h });
      fills.push({ color: fillStyle, x, y });
    },
    fill: () => {
      fills.push({ color: fillStyle, x: 0, y: 0 });
    },
    fillText: (text: string, x: number, y: number) => {
      texts.push({ text, x, y, color: fillStyle });
    },
    measureText: (text: string) => ({ width: text.length * 6 }),
    get fillStyle() {
      return fillStyle;
    },
    set fillStyle(v: string) {
      fillStyle = v;
    },
    strokeStyle: "",
    lineWidth: 1,
    textAlign: "left",
    textBaseline: "alphabetic",
    font: "",
    shadowColor: "",
    shadowBlur: 0,
  } as unknown as CanvasRenderingContext2D;
  return { ctx, fills, texts, rects };
}

describe("AuroraChart Engine Completeness", () => {
  it("preserves candle volume across setCandles, updateLastCandle, appendCandle, and getCandle", () => {
    const buffer = new CandleDataBuffer(8);
    buffer.setCandles([
      { time: 1000, open: 10, high: 12, low: 9, close: 11, volume: 425.5 },
    ]);
    expect(buffer.getCandle(0)?.volume).toBeCloseTo(425.5, 4);

    buffer.updateLastCandle({
      time: 1000,
      open: 10,
      high: 13,
      low: 9,
      close: 12.5,
      volume: 810.25,
    });
    expect(buffer.getCandle(0)?.volume).toBeCloseTo(810.25, 4);

    buffer.appendCandle({
      time: 1060,
      open: 12.5,
      high: 14,
      low: 12,
      close: 13.5,
      volume: 120,
    });
    expect(buffer.getCandle(1)?.volume).toBeCloseTo(120, 4);
  });

  it("supports inverted and logarithmic price mapping round-trips in spatial-math", () => {
    const invRange = { min: 100, max: 200, inverted: true };
    expect(priceToScreenY(100, invRange, 400)).toBeCloseTo(0, 6);
    expect(priceToScreenY(200, invRange, 400)).toBeCloseTo(400, 6);
    expect(screenYToPrice(100, invRange, 400)).toBeCloseTo(125, 6);

    const logRange = { min: 10, max: 1000, isLog: true };
    const yMid = priceToScreenY(100, logRange, 400);
    // In log space, 100 is exactly halfway between 10 and 1000
    expect(yMid).toBeCloseTo(200, 6);
    expect(screenYToPrice(yMid, logRange, 400)).toBeCloseTo(100, 5);
  });

  it("HUDController fires onSyncUpdate and moves synced crosshair on repeated remote timestamps", () => {
    let syncNotifications = 0;
    const hud = new HUDController("pane-receiver", true, 2, undefined, () => {
      syncNotifications++;
    });

    const viewport: ViewportState = {
      logicalRange: { from: 0, to: 10 },
      priceRange: { min: 100, max: 200 },
      targetPriceRange: { min: 100, max: 200 },
      dimensions: {
        width: 565,
        height: 426,
        dpr: 1,
        priceScaleWidth: 65,
        timeScaleHeight: 26,
        plotWidth: 500,
        plotHeight: 400,
      },
      subPanes: [],
    };
    const times = new Float64Array(11);
    for (let i = 0; i <= 10; i++) times[i] = 1000 + i * 60;
    const { ctx } = createRecordingCtx();

    crosshairBus.emit({ sourcePaneId: "pane-sender", time: 1120 }); // index 2 -> x = 100
    expect(syncNotifications).toBe(1);
    hud.render(ctx, viewport, getAuroraTheme(true), times);
    expect(hud.getCrosshairX()).toBeCloseTo(100, 4);

    // Move cursor to another bar on sender pane; receiver MUST update to index 6 -> x = 300
    crosshairBus.emit({ sourcePaneId: "pane-sender", time: 1360 });
    expect(syncNotifications).toBe(2);
    hud.render(ctx, viewport, getAuroraTheme(true), times);
    expect(hud.getCrosshairX()).toBeCloseTo(300, 4);

    // Clear remote sync
    crosshairBus.emit({ sourcePaneId: "pane-sender", time: null });
    expect(syncNotifications).toBe(3);
    expect(hud.getCrosshairX()).toBeNull();

    hud.destroy();
  });

  it("includes Playbook SL and TP in both price scale paths and resets when hidden", () => {
    for (const count of [32, 200]) {
      const chart = new GestureKinematicsController({ onViewportChange: () => {} });
      chart.setDimensions(800, 600, 1);
      const data = new Float32Array(count * 8);
      for (let i = 0; i < count; i++) data.set([i, i * 60, 100, 110, 90, 105, 1, 1], i * 8);
      chart.setCandleData(data, count, 8);
      chart.setRange({ from: 0, to: count - 1 }, true);
      chart.setPriceScaleConfig({ includeBounds: { min: 60, max: 140 } });
      for (let i = 1; i <= 120; i++) chart.step(i * 16);
      expect(chart.getPriceRange().min).toBeLessThanOrEqual(60);
      expect(chart.getPriceRange().max).toBeGreaterThanOrEqual(140);
      chart.setPriceScaleConfig({ includeBounds: null });
      for (let i = 121; i <= 240; i++) chart.step(i * 16);
      expect(chart.getPriceRange().min).toBeGreaterThan(60);
      expect(chart.getPriceRange().max).toBeLessThan(140);
    }
  });

  it("GestureKinematicsController respects panesHeight and priceScaleConfig flags", () => {
    const controller = new GestureKinematicsController({
      onViewportChange: () => {},
    });
    controller.setDimensions(800, 600, 1, 65, 26, 120);
    expect(controller.getPlotHeight()).toBe(454);

    const data = new Float32Array([
      0, 100, 100, 200, 50, 150, 10, 1,
      1, 160, 150, 250, 100, 200, 20, 1,
    ]);
    controller.setCandleData(data, 2, 8);
    controller.setRange({ from: 0, to: 1 }, true);
    controller.setPriceScaleConfig({
      invertScale: true,
      mode: "logarithmic",
      autoScale: false,
    });
    controller.step(1000);

    const range = controller.getPriceRange();
    expect(range.inverted).toBe(true);
    expect(range.isLog).toBe(true);
    expect(controller.isManualScaled()).toBe(true);

    controller.panByBars(5);
    controller.step(1050);
    expect(controller.getLogicalRange().from).toBeGreaterThan(0);

    controller.resetPriceScale();
    expect(controller.isManualScaled()).toBe(false);
  });

  it("ScaleRenderer places time scale below sub-panes, adapts pills to light theme, and formats scaled modes", () => {
    const renderer = new ScaleRenderer();
    const lightTheme = getAuroraTheme(false);
    const { ctx, fills, texts, rects } = createRecordingCtx();

    const viewport: ViewportState = {
      logicalRange: { from: 0, to: 5 },
      priceRange: { min: 100, max: 120 },
      targetPriceRange: { min: 100, max: 120 },
      dimensions: {
        width: 800,
        height: 500,
        dpr: 1,
        priceScaleWidth: 65,
        timeScaleHeight: 26,
        plotWidth: 735,
        plotHeight: 350, // Sub-pane sits between y=350 and y=474
      },
      subPanes: [{ id: "atr", top: 350, height: 124, plotHeight: 124, isMain: false }],
      priceScale: { mode: "percentage" },
      basePrice: 100,
    };

    renderer.renderPriceScale(
      ctx,
      viewport,
      lightTheme,
      2,
      110,
      true,
      null,
      [{ price: 115, title: "OB", color: "#2563eb", dashed: true }],
      "01:30",
    );

    expect(texts.some((t) => t.text === "+10.00%")).toBe(true);
    expect(texts.some((t) => t.text === "+15.00%")).toBe(true);
    expect(fills.some((f) => f.color === "rgba(15, 23, 42, 0.85)")).toBe(false);
    expect(fills.some((f) => f.color === "rgba(15, 23, 42, 0.92)")).toBe(false);

    renderer.renderSubPanePriceScales(
      ctx,
      viewport,
      [
        {
          id: "atr",
          label: "ATR",
          series: [{ key: "atr", color: "#38bdf8", data: [{ time: 1000, value: 1.5 }, { time: 1060, value: 3.5 }] }],
        },
      ],
      viewport.subPanes,
      lightTheme,
    );
    expect(texts.some((t) => Number(t.text) >= 1.5 && Number(t.text) <= 3.5)).toBe(true);

    const times = new Float64Array([1000, 1060, 1120, 1180, 1240, 1300]);
    renderer.renderTimeScale(ctx, viewport, times, lightTheme, null, null);
    // Time scale bar starts at height - timeScaleHeight = 474, NOT main plotHeight = 350
    expect(rects.some((r) => r.y === 474 && r.h === 26)).toBe(true);

    expect(formatScaledPrice(105, 2, "indexedTo100", 100)).toBe("105.00");
    expect(formatTime(1700000015, 120)).toMatch(/:\d{2}:\d{2}$/);
  });
});
