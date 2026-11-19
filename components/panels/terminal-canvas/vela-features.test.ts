import { describe, expect, it } from "bun:test";
import { renderTimelineMarks } from "@/components/charts/aurora/primitives-renderer";
import type { ViewportState, AuroraTheme, TimelineMark } from "@/components/charts/aurora/types";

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
    expect(hits[0]!.marks.length).toBe(2);
    expect(hits[1]!.marks.length).toBe(1);
  });

  it("orders economic news before trade executions inside a cluster", () => {
    const marks: TimelineMark[] = [
      { id: "t1", time: 2000, title: "MT5 Sell Execution", group: "trade" },
      { id: "n1", time: 2002, title: "NFP High Impact", group: "news" },
    ];

    const hits = renderTimelineMarks(
      mockCtx,
      marks,
      mockViewport,
      mockTimes,
      474,
      mockTheme,
    );

    expect(hits.length).toBe(1);
    expect(hits[0]!.marks.map((m) => m.group)).toEqual(["news", "trade"]);
  });
});
