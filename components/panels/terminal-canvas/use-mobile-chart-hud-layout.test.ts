import { describe, expect, it } from "bun:test";
import { computeMobileChartHudOffsets } from "./use-mobile-chart-hud-layout";

describe("computeMobileChartHudOffsets", () => {
  it("returns empty offsets on desktop (>= 640px)", () => {
    const out = computeMobileChartHudOffsets({
      sceneWidth: 1024,
      legendStack: { width: 220, height: 180 },
      mtfHud: { position: "top-right", width: 244, height: 120 },
      trendHud: { position: "bottom-right", width: 320, height: 180 },
      positionHud: { width: 240, height: 36 },
      replayToolbar: { height: 48 },
      drawingToolbarOpen: false,
    });
    expect(out).toEqual({});
  });

  it("keeps collapsed legend and collapsed MTF HUD on the same top row at 390px when clear", () => {
    const out = computeMobileChartHudOffsets({
      sceneWidth: 384,
      legendStack: { width: 88, height: 28 },
      mtfHud: { position: "top-right", width: 154, height: 28 },
      trendHud: null,
      positionHud: null,
      replayToolbar: null,
      drawingToolbarOpen: false,
    });
    // Legend [8, 96], MTF [166, 320] -> 70px gap, no shift needed
    expect(out.mtfTopPx).toBeUndefined();
  });

  it("keeps mobile indicator pill and expanded MTF HUD side-by-side at top-7 on 390px without jumping down", () => {
    const out = computeMobileChartHudOffsets({
      sceneWidth: 390,
      legendStack: { width: 104, height: 28 },
      mtfHud: { position: "top-right", width: 208, height: 118 },
      trendHud: null,
      positionHud: null,
      replayToolbar: null,
      drawingToolbarOpen: false,
    });
    // Legend [8, 112], MTF [128, 336] -> 16px clear gap, stays pinned at top-7
    expect(out.mtfTopPx).toBeUndefined();
  });

  it("keeps compact mobile indicator pill and expanded MTF HUD side-by-side at top-7 on 360px", () => {
    const out = computeMobileChartHudOffsets({
      sceneWidth: 360,
      legendStack: { width: 82, height: 28 },
      mtfHud: { position: "top-right", width: 196, height: 87 },
      trendHud: null,
      positionHud: null,
      replayToolbar: null,
      drawingToolbarOpen: false,
    });
    // Legend [8, 90], MTF [108, 304] -> 18px clear gap, stays pinned at top-7
    expect(out.mtfTopPx).toBeUndefined();
  });

  it("drops top-right MTF HUD only when a wide legend collides horizontally", () => {
    const out = computeMobileChartHudOffsets({
      sceneWidth: 390,
      legendStack: { width: 184, height: 146 },
      mtfHud: { position: "top-right", width: 208, height: 118 },
      trendHud: null,
      positionHud: null,
      replayToolbar: null,
      drawingToolbarOpen: false,
    });
    expect(out.mtfTopPx).toBe(180);
  });

  it("pushes top-left MTF HUD below collapsed legend even when narrow", () => {
    const out = computeMobileChartHudOffsets({
      sceneWidth: 384,
      legendStack: { width: 88, height: 28 },
      mtfHud: { position: "top-left", width: 154, height: 28 },
      trendHud: null,
      positionHud: null,
      replayToolbar: null,
      drawingToolbarOpen: false,
    });
    expect(out.mtfTopPx).toBe(62);
  });

  it("stacks TrendSignalsHud above bottom PositionHud and ReplayToolbar on mobile", () => {
    const out = computeMobileChartHudOffsets({
      sceneWidth: 384,
      legendStack: { width: 88, height: 28 },
      mtfHud: { position: "bottom-right", width: 154, height: 28 },
      trendHud: { position: "bottom-right", width: 300, height: 160 },
      positionHud: { width: 220, height: 36 },
      replayToolbar: { height: 48 },
      drawingToolbarOpen: true,
    });
    // posHud at bottom 74..110; replayToolbar at 116..164; mtfHud at 170..198; trendHud at 204
    expect(out.replayBottomPx).toBe(116);
    expect(out.mtfBottomPx).toBe(170);
    expect(out.trendBottomPx).toBe(204);
  });
});
