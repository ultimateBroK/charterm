import { describe, expect, it } from "bun:test";
import {
  computeDesktopHudStackOffsets,
  computeMobileChartHudOffsets,
} from "./use-mobile-chart-hud-layout";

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
    expect(out.mtfTopPx).toBe(182);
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
    expect(out.mtfTopPx).toBe(64);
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
    // posHud at bottom 80..116; replayToolbar at 122..170; mtfHud at 176..204; trendHud at 210
    expect(out.replayBottomPx).toBe(122);
    expect(out.mtfBottomPx).toBe(176);
    expect(out.trendBottomPx).toBe(210);
  });

  it("respects arrival order on mobile when TrendSignalsHud was docked before MtfHud", () => {
    const out = computeMobileChartHudOffsets({
      sceneWidth: 384,
      legendStack: null,
      mtfHud: { position: "bottom-right", width: 154, height: 28 },
      trendHud: { position: "bottom-right", width: 300, height: 160 },
      positionHud: null,
      replayToolbar: null,
      drawingToolbarOpen: false,
      arrivalOrder: { trend: 1, mtf: 2 },
    });
    // trend stays at base bottom (28..188); mtf stacks above it after a 6px gap
    expect(out.trendBottomPx).toBeUndefined();
    expect(out.mtfBottomPx).toBe(28 + 160 + 6);
  });
});

describe("computeDesktopHudStackOffsets", () => {
  it("keeps the earlier HUD anchored and stacks the later arrival on bottom-right", () => {
    const first = computeDesktopHudStackOffsets(
      1200,
      [
        { id: "trend", position: "bottom-right", width: 316, height: 200, baseEdgePx: 60 },
        { id: "mtf", position: "bottom-right", width: 244, height: 118, baseEdgePx: 60 },
      ],
      { trend: 1, mtf: 2 },
    );
    expect(first.trendStackPx).toBeUndefined();
    expect(first.mtfStackPx).toBe(206);

    const reversed = computeDesktopHudStackOffsets(
      1200,
      [
        { id: "trend", position: "bottom-right", width: 316, height: 200, baseEdgePx: 60 },
        { id: "mtf", position: "bottom-right", width: 244, height: 118, baseEdgePx: 60 },
      ],
      { mtf: 1, trend: 2 },
    );
    expect(reversed.mtfStackPx).toBeUndefined();
    expect(reversed.trendStackPx).toBe(124);
  });

  it("stacks later arrival downward on top-right while keeping non-overlapping slots at 0", () => {
    const sameCorner = computeDesktopHudStackOffsets(
      1200,
      [
        { id: "mtf", position: "top-right", width: 184, height: 28, baseEdgePx: 2 },
        { id: "trend", position: "top-right", width: 316, height: 200, baseEdgePx: 2 },
      ],
      { mtf: 1, trend: 2 },
    );
    expect(sameCorner.mtfStackPx).toBeUndefined();
    expect(sameCorner.trendStackPx).toBe(34);

    const apart = computeDesktopHudStackOffsets(
      1200,
      [
        { id: "mtf", position: "top-left", width: 184, height: 28, baseEdgePx: 30 },
        { id: "trend", position: "top-right", width: 316, height: 200, baseEdgePx: 2 },
      ],
      { mtf: 1, trend: 2 },
    );
    expect(apart).toEqual({});
  });

  it("detects cross-slot horizontal overlap on narrow desktop panes and stacks cleanly", () => {
    const out = computeDesktopHudStackOffsets(
      680,
      [
        {
          id: "trend",
          position: "top-center",
          width: 316,
          height: 200,
          baseEdgePx: 30,
          xRange: [182, 498],
        },
        {
          id: "mtf",
          position: "top-right",
          width: 244,
          height: 28,
          baseEdgePx: 30,
          xRange: [368, 612],
        },
      ],
      { trend: 1, mtf: 2 },
    );
    expect(out.trendStackPx).toBeUndefined();
    expect(out.mtfStackPx).toBe(206);
  });

  it("stacks three HUDs in arrival order with zero overlap", () => {
    const out = computeDesktopHudStackOffsets(
      1200,
      [
        { id: "trend", position: "bottom-right", width: 316, height: 200, baseEdgePx: 60 },
        { id: "orb", position: "bottom-right", width: 280, height: 100, baseEdgePx: 60 },
        { id: "mtf", position: "bottom-right", width: 244, height: 40, baseEdgePx: 60 },
      ],
      { orb: 1, mtf: 2, trend: 3 },
    );
    // orb: 60..160 (0), mtf: 166..206 (+106), trend: 212..412 (+152)
    expect(out.orbStackPx).toBeUndefined();
    expect(out.mtfStackPx).toBe(106);
    expect(out.trendStackPx).toBe(152);
  });
});
