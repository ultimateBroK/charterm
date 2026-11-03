import { describe, expect, it } from "bun:test";
import {
  snapToCandleOHLC,
  applyShiftAngleSnap,
  convertDrawingsToPrimitives,
  type UserDrawing,
} from "@/components/panels/terminal-canvas/drawing-tools";
import type { TradingCandle } from "@/components/charts/trading-chart";
import { renderTimelineMarks } from "@/components/charts/aurora/primitives-renderer";
import type { ViewportState, AuroraTheme, TimelineMark } from "@/components/charts/aurora/types";

describe("Vela Features: Drawing Tools & Magnet System", () => {
  const mockCandles: TradingCandle[] = [
    { time: 1000, open: 1.0800, high: 1.0850, low: 1.0790, close: 1.0840 },
    { time: 2000, open: 1.0840, high: 1.0890, low: 1.0830, close: 1.0870 },
    { time: 3000, open: 1.0870, high: 1.0920, low: 1.0860, close: 1.0900 },
  ];

  it("should snap to nearest candle High when price is near high in strong magnet mode", () => {
    const snapped = snapToCandleOHLC(1950, 1.0885, mockCandles, "strong");
    expect(snapped.time).toBe(2000);
    expect(snapped.price).toBe(1.0890); // High of candle 2
  });

  it("should snap to nearest candle Low when price is near low in strong magnet mode", () => {
    const snapped = snapToCandleOHLC(1050, 1.0795, mockCandles, "strong");
    expect(snapped.time).toBe(1000);
    expect(snapped.price).toBe(1.0790); // Low of candle 1
  });

  it("should not snap when magnet is off and override is false", () => {
    const snapped = snapToCandleOHLC(1500, 1.0825, mockCandles, "off", false);
    expect(snapped.time).toBe(1500);
    expect(snapped.price).toBe(1.0825);
  });

  it("should constrain angle to nearest 45 degrees when shift-lock is applied", () => {
    // 40 degrees should round to 45 degrees (pi / 4)
    const dist = 100;
    const rad40 = (40 * Math.PI) / 180;
    const x2 = Math.cos(rad40) * dist;
    const y2 = Math.sin(rad40) * dist;

    const locked = applyShiftAngleSnap(0, 0, x2, y2);
    const expectedX = Math.cos(Math.PI / 4) * dist;
    const expectedY = Math.sin(Math.PI / 4) * dist;

    expect(Math.abs(locked.x - expectedX)).toBeLessThan(0.01);
    expect(Math.abs(locked.y - expectedY)).toBeLessThan(0.01);
  });

  it("should convert Position Sizing tool into risk:reward box and calculate institutional lot size", () => {
    const drawings: UserDrawing[] = [
      {
        id: "test-pos-1",
        type: "position_long",
        t1: 1000,
        p1: 1.0800, // Entry
        t2: 3000,
        p2: 1.0900, // Target (+100 pips)
      },
    ];

    // Account: $10,000, Risk: 1% ($100)
    const primitives = convertDrawingsToPrimitives(
      drawings,
      mockCandles,
      10000,
      1.0,
      5,
    );

    expect(primitives.boxes.length).toBe(1);
    const box = primitives.boxes[0]!;
    expect(box.riskReward).toBeDefined();
    expect(box.riskReward?.entry).toBe(1.0800);
    expect(box.riskReward?.target).toBe(1.0900);
    expect(box.riskReward?.ratio).toBeGreaterThanOrEqual(1.9); // ~1:2
    // 50 pips risk on $100 budget -> approx 0.20 lots
    expect(box.label).toContain("LONG");
    expect(box.label).toContain("lot");
  });

  it("should convert FVG / OB drawing box with CE 50% midline", () => {
    const drawings: UserDrawing[] = [
      {
        id: "fvg-1",
        type: "fvg_box",
        t1: 1000,
        p1: 1.0850,
        t2: 2000,
        p2: 1.0800,
      },
    ];

    const primitives = convertDrawingsToPrimitives(drawings, mockCandles);
    expect(primitives.boxes.length).toBe(1);
    const box = primitives.boxes[0]!;
    expect(box.midline).toBe(true);
    expect(box.midlineLabel).toBe("CE 50%");
    expect(box.top).toBe(1.0850);
    expect(box.bottom).toBe(1.0800);
  });
});

describe("Vela Features: Timeline Marks Lane & Auto-Clustering", () => {
  const mockTheme: AuroraTheme = {
    isDark: true,
    background: "#000000",
    surface: "#111111",
    grid: "#222222",
    border: "#333333",
    text: "#ffffff",
    textMuted: "#888888",
    bull: "#10b981",
    bear: "#f43f5e",
    bullWick: "#10b981",
    bearWick: "#f43f5e",
    crosshair: "#ffffff",
    scaleBackground: "#000000",
    scaleText: "#ffffff",
    badgeBg: "#1e293b",
    badgeText: "#ffffff",
  };

  const mockViewport: ViewportState = {
    logicalRange: { from: 0, to: 10 },
    priceRange: { min: 1.07, max: 1.10 },
    targetPriceRange: { min: 1.07, max: 1.10 },
    dimensions: {
      width: 800,
      height: 500,
      dpr: 1,
      priceScaleWidth: 60,
      timeScaleHeight: 26,
      plotWidth: 740,
      plotHeight: 474,
    },
    subPanes: [],
  };

  const mockTimes = new Float64Array([
    1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000, 11000,
  ]);

  const mockCtx = {
    save: () => {},
    restore: () => {},
    beginPath: () => {},
    closePath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    arc: () => {},
    rect: () => {},
    stroke: () => {},
    fill: () => {},
    fillText: () => {},
    strokeRect: () => {},
    fillRect: () => {},
    setLineDash: () => {},
  } as unknown as CanvasRenderingContext2D;

  it("should cluster multiple marks that occur on the same or nearby bars", () => {
    const marks: TimelineMark[] = [
      { id: "m1", time: 2000, title: "CPI News", group: "news" },
      { id: "m2", time: 2005, title: "MT5 Buy Execution", group: "trade" },
      { id: "m3", time: 8000, title: "Prop Reset", group: "prop_reset" },
    ];

    const hits = renderTimelineMarks(
      mockCtx,
      marks,
      mockViewport,
      mockTimes,
      474,
      mockTheme,
    );

    expect(hits.length).toBe(2);
    expect(hits[0]!.marks.length).toBe(2); // Clustered
    expect(hits[1]!.marks.length).toBe(1); // Solitary
  });
});
