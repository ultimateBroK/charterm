import { describe, expect, it } from "bun:test";
import { CandleDataBuffer } from "../src/data-buffer";
import {
  applyAngleLock,
  applyDrawingHandleDrag,
  cloneChartDrawing,
  computeEdgeAutoPanVelocity,
  computeMeasureStats,
  createDefaultRiskRewardLevels,
  drawingsToPrimitives,
  filterActiveDragPrimitives,
  formatDuration,
  getDrawingColorPresets,
  getDrawingHandlePositions,
  getDrawingHoverCursor,
  getHideAllDrawingsStorageKey,
  getMagnetModeStorageKey,
  getStayInDrawingModeStorageKey,
  hitTestDrawings,
  hitTestDrawingsInRect,
  isIgnoredMouseRelease,
  isMatchingCapturedPointer,
  loadHideAllDrawings,
  loadMagnetMode,
  loadStayInDrawingMode,
  renderDrawingHud,
  resolveAngleLockedCoords,
  resolveDefaultDrawingColor,
  resolveDrawingDisplayColor,
  resolveOverlayAccent,
  resolveSegmentScreenEndpoints,
  sanitizeDrawing,
  saveHideAllDrawings,
  saveMagnetMode,
  saveStayInDrawingMode,
  screenPointToChartCoords,
  snapToCandleBuffer,
  type ChartDrawing,
} from "../src/drawings";
import { GestureKinematicsController } from "../src/kinematics";
import { generatePriceTicks } from "../src/scale-renderer";
import { priceToScreenY } from "../src/spatial-math";
import type { ViewportState } from "../src/types";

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

  it("maps screenPointToChartCoords continuously between bars (zero integer bar stepping when Magnet is Off)", () => {
    const times = new Float64Array([1000, 1060, 1120, 1180, 1240]);
    const xMid = (1.5 / 10) * testViewport.dimensions.plotWidth;
    const pt = screenPointToChartCoords(xMid, 200, testViewport, times, 474);
    expect(pt.time).toBeCloseTo(1090, 2);
  });

  it("computes progressive edge auto-pan velocity near left/right plot margins and zero in center", () => {
    expect(computeEdgeAutoPanVelocity(300, 735)).toBe(0);
    expect(computeEdgeAutoPanVelocity(10, 735)).toBeLessThan(0);
    expect(computeEdgeAutoPanVelocity(725, 735)).toBeGreaterThan(0);
    expect(Math.abs(computeEdgeAutoPanVelocity(4, 735))).toBeGreaterThan(
      Math.abs(computeEdgeAutoPanVelocity(28, 735)),
    );
  });

  it("resolves adaptive cursors for drawing handles and bodies", () => {
    const drawings: ChartDrawing[] = [
      { id: "h1", type: "horizontal", t1: 1000, p1: 150 },
      { id: "t1", type: "trendline", t1: 1000, p1: 120, t2: 1240, p2: 180 },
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
    expect(getDrawingHoverCursor(null, drawings)).toBe("crosshair");
    expect(getDrawingHoverCursor({ drawingId: "h1", handle: "body" }, drawings)).toBe("ns-resize");
    expect(getDrawingHoverCursor({ drawingId: "p1", handle: "target" }, drawings)).toBe("ns-resize");
    expect(getDrawingHoverCursor({ drawingId: "t1", handle: "p1" }, drawings)).toBe("grab");
    expect(getDrawingHoverCursor({ drawingId: "t1", handle: "body" }, drawings)).toBe("move");
  });

  it("renders liveDragDrawing and hoveredDrawing pre-highlight directly on HUD canvas without touching primitives", () => {
    const times = new Float64Array([1000, 1060, 1120, 1180, 1240]);
    let strokeCount = 0;
    let arcCount = 0;
    const mockCtx = {
      save: () => {},
      restore: () => {},
      beginPath: () => {},
      rect: () => {},
      clip: () => {},
      moveTo: () => {},
      lineTo: () => {},
      stroke: () => {
        strokeCount++;
      },
      fill: () => {},
      fillRect: () => {},
      strokeRect: () => {},
      roundRect: () => {},
      fillText: () => {},
      measureText: (t: string) => ({ width: t.length * 6 }),
      arc: () => {
        arcCount++;
      },
      setLineDash: () => {},
      strokeStyle: "",
      fillStyle: "",
      lineWidth: 1,
      font: "",
      textAlign: "left",
      textBaseline: "middle",
    } as unknown as CanvasRenderingContext2D;

    const liveDrawing: ChartDrawing = {
      id: "t1",
      type: "trendline",
      t1: 1000,
      p1: 120,
      t2: 1240,
      p2: 180,
    };
    renderDrawingHud(mockCtx, {
      viewport: testViewport,
      times,
      plotHeight: 474,
      decimals: 2,
      theme: {
        isDark: true,
        background: "#000",
        surface: "#000",
        grid: "#111",
        border: "#222",
        text: "#fff",
        textMuted: "#888",
        bull: "#10b981",
        bear: "#ef4444",
        bullWick: "#10b981",
        bearWick: "#ef4444",
        crosshair: "#888",
        scaleBackground: "#000",
        scaleText: "#888",
        badgeBg: "#111",
        badgeText: "#fff",
      },
      drawings: [liveDrawing],
      selectedDrawingId: "t1",
      liveDragDrawing: liveDrawing,
      hoveredDrawing: { drawingId: "t1", handle: "p2" },
      draft: null,
      measurePreview: null,
      snapIndicator: null,
    });

    expect(strokeCount).toBeGreaterThanOrEqual(3);
    expect(arcCount).toBeGreaterThanOrEqual(2);
  });

  it("filters active dragged drawing primitive from background/primitives arrays without mutating unrelated items", () => {
    const drawings: ChartDrawing[] = [
      { id: "h1", type: "horizontal", t1: 1000, p1: 150 },
      { id: "h2", type: "horizontal", t1: 1000, p1: 170 },
      { id: "t1", type: "trendline", t1: 1000, p1: 120, t2: 1240, p2: 180 },
      { id: "b1", type: "fvg_box", t1: 1060, p1: 140, t2: 1180, p2: 130 },
    ];
    const prims = drawingsToPrimitives(drawings, 2);

    const idle = filterActiveDragPrimitives(
      prims.boxes,
      prims.segments,
      prims.levels,
      null,
      drawings,
      2,
    );
    expect(idle.boxes).toBe(prims.boxes);
    expect(idle.segments).toBe(prims.segments);
    expect(idle.levels).toBe(prims.levels);

    const dragHoriz = filterActiveDragPrimitives(
      prims.boxes,
      prims.segments,
      prims.levels,
      { id: "h1", type: "horizontal", t1: 1000, p1: 155 },
      drawings,
      2,
    );
    expect(dragHoriz.levels.length).toBe(1);
    expect(dragHoriz.levels[0]!.price).toBe(170);

    const dragSeg = filterActiveDragPrimitives(
      prims.boxes,
      prims.segments,
      prims.levels,
      { id: "t1", type: "trendline", t1: 1000, p1: 125, t2: 1240, p2: 185 },
      drawings,
      2,
    );
    expect(dragSeg.segments.length).toBe(0);

    const dragBox = filterActiveDragPrimitives(
      prims.boxes,
      prims.segments,
      prims.levels,
      { id: "b1", type: "fvg_box", t1: 1060, p1: 145, t2: 1180, p2: 135 },
      drawings,
      2,
    );
    expect(dragBox.boxes.length).toBe(0);
  });

  it("renders hoveredDrawing pre-highlight rings with radius 5.5 and 3.5 when idle and renders all live drag types", () => {
    const times = new Float64Array([1000, 1060, 1120, 1180, 1240]);
    const arcRadii: number[] = [];
    const texts: string[] = [];
    const mockCtx = {
      save: () => {},
      restore: () => {},
      beginPath: () => {},
      rect: () => {},
      clip: () => {},
      moveTo: () => {},
      lineTo: () => {},
      stroke: () => {},
      fill: () => {},
      fillRect: () => {},
      strokeRect: () => {},
      roundRect: () => {},
      fillText: (text: string) => {
        texts.push(text);
      },
      measureText: (t: string) => ({ width: t.length * 6 }),
      arc: (_x: number, _y: number, r: number) => {
        arcRadii.push(r);
      },
      setLineDash: () => {},
      strokeStyle: "",
      fillStyle: "",
      lineWidth: 1,
      font: "",
      textAlign: "left",
      textBaseline: "middle",
    } as unknown as CanvasRenderingContext2D;

    const theme = {
      isDark: true,
      background: "#000",
      surface: "#000",
      grid: "#111",
      border: "#222",
      text: "#fff",
      textMuted: "#888",
      bull: "#10b981",
      bear: "#ef4444",
      bullWick: "#10b981",
      bearWick: "#ef4444",
      crosshair: "#888",
      scaleBackground: "#000",
      scaleText: "#888",
      badgeBg: "#111",
      badgeText: "#fff",
    };

    const drawings: ChartDrawing[] = [
      { id: "h1", type: "horizontal", t1: 1000, p1: 150 },
      { id: "t1", type: "trendline", t1: 1000, p1: 120, t2: 1240, p2: 180 },
      { id: "b1", type: "fvg_box", t1: 1060, p1: 140, t2: 1180, p2: 130 },
      {
        id: "p1",
        type: "position_long",
        t1: 1060,
        p1: 130,
        t2: 1240,
        p2: 160,
        stopPrice: 115,
        targetPrice: 160,
      },
    ];

    renderDrawingHud(mockCtx, {
      viewport: testViewport,
      times,
      plotHeight: 474,
      decimals: 2,
      theme,
      drawings,
      selectedDrawingId: null,
      liveDragDrawing: null,
      hoveredDrawing: { drawingId: "t1", handle: "p2" },
      draft: { tool: "fvg_box", t1: 1000, p1: 145, t2: 1120, p2: 135 },
      measurePreview: null,
      snapIndicator: null,
    });

    expect(arcRadii).toContain(5.5);
    expect(arcRadii).toContain(3.5);
    expect(texts.some((t) => t.includes("CE 140.00"))).toBe(true);

    texts.length = 0;
    renderDrawingHud(mockCtx, {
      viewport: testViewport,
      times,
      plotHeight: 474,
      decimals: 2,
      theme,
      drawings,
      selectedDrawingId: "h1",
      liveDragDrawing: drawings[0]!,
      hoveredDrawing: null,
      draft: null,
      measurePreview: null,
      snapIndicator: null,
    });
    expect(texts.some((t) => t.includes("150.00"))).toBe(true);

    texts.length = 0;
    renderDrawingHud(mockCtx, {
      viewport: testViewport,
      times,
      plotHeight: 474,
      decimals: 2,
      theme,
      drawings,
      selectedDrawingId: "p1",
      liveDragDrawing: drawings[3]!,
      hoveredDrawing: null,
      draft: null,
      measurePreview: null,
      snapIndicator: null,
    });
    expect(texts.some((t) => t.includes("R:R 1:2.00"))).toBe(true);
  });

  it("enforces captured pointerId and primary mouse-button release guards", () => {
    expect(isMatchingCapturedPointer(null, 1)).toBe(true);
    expect(isMatchingCapturedPointer(null, 99)).toBe(true);
    expect(isMatchingCapturedPointer(1, 1)).toBe(true);
    expect(isMatchingCapturedPointer(1, 2)).toBe(false);

    expect(isIgnoredMouseRelease(0, "mouse")).toBe(false);
    expect(isIgnoredMouseRelease(2, "mouse")).toBe(true);
    expect(isIgnoredMouseRelease(1, "mouse")).toBe(true);
    expect(isIgnoredMouseRelease(-1, "touch")).toBe(false);
    expect(isIgnoredMouseRelease(2, "pen")).toBe(false);
  });

  it("filters stale horizontal level using originalDrawing during pending commit transition", () => {
    const origHorizontal: ChartDrawing = { id: "h1", type: "horizontal", t1: 1000, p1: 150 };
    const movedHorizontal: ChartDrawing = { id: "h1", type: "horizontal", t1: 1000, p1: 162 };
    const stalePrims = drawingsToPrimitives([origHorizontal], 2);

    const filtered = filterActiveDragPrimitives(
      stalePrims.boxes,
      stalePrims.segments,
      stalePrims.levels,
      movedHorizontal,
      [origHorizontal],
      2,
    );
    expect(filtered.levels.length).toBe(0);
  });

  it("applies v2 styles, visibility, vertical ray extension, and id-based horizontal filtering", () => {
    const times = new Float64Array([1000, 1060, 1120, 1180, 1240]);
    const drawings: ChartDrawing[] = [
      {
        id: "h1",
        type: "horizontal",
        t1: 1000,
        p1: 150,
        color: "#10b981",
        lineWidth: 2,
        lineStyle: "dashed",
      },
      {
        id: "h2",
        type: "horizontal",
        t1: 1060,
        p1: 150,
        color: "#10b981",
        lineWidth: 2,
        lineStyle: "dashed",
      },
      {
        id: "box1",
        type: "fvg_box",
        t1: 1060,
        p1: 160,
        t2: 1180,
        p2: 130,
        color: "#f43f5e",
        fillOpacity: 0.2,
        lineWidth: 2,
        lineStyle: "dotted",
        showMidline: false,
        extendRight: true,
      },
      {
        id: "hidden1",
        type: "trendline",
        t1: 1000,
        p1: 120,
        t2: 1120,
        p2: 140,
        visible: false,
      },
      {
        id: "vray",
        type: "ray",
        t1: 1120,
        p1: 140,
        t2: 1120,
        p2: 160,
      },
    ];

    const prims = drawingsToPrimitives(drawings, 2);
    expect(prims.levels.length).toBe(2);
    expect(prims.levels[0]!.id).toBe("udraw-h1");
    expect(prims.levels[0]!.lineStyle).toBe("dashed");
    expect(prims.levels[0]!.lineWidth).toBe(2);
    expect(prims.segments.length).toBe(1); // hidden1 excluded
    expect(prims.boxes.length).toBe(1);
    expect(prims.boxes[0]!.borderColor).toBe("#f43f5e");
    expect(prims.boxes[0]!.borderStyle).toBe("dotted");
    expect(prims.boxes[0]!.borderWidth).toBe(2);
    expect(prims.boxes[0]!.midline).toBe(false);
    expect(prims.boxes[0]!.extendRight).toBe(true);

    // Identical horizontal lines filter cleanly by id
    const filtered = filterActiveDragPrimitives(
      prims.boxes,
      prims.segments,
      prims.levels,
      drawings[0]!,
      drawings,
      2,
    );
    expect(filtered.levels.length).toBe(1);
    expect(filtered.levels[0]!.id).toBe("udraw-h2");

    // Vertical ray extends to plot boundary (t1=1120 is logical index 2 => x = 0.2 * 735 = 147)
    const vEndpoints = resolveSegmentScreenEndpoints(147, 300, 147, 200, 735, 474, false, true);
    expect(vEndpoints.sy2).toBe(0);
    expect(hitTestDrawings(147, 50, drawings, testViewport, times, 474)?.drawingId).toBe("vray");

    // Hidden drawing is skipped during hit testing
    expect(hitTestDrawings(0, 0, [drawings[3]!], testViewport, times, 474)).toBeNull();
  });

  it("exposes 8 resize handles for fvg_box, enforces lock guards, and clones drawings", () => {
    const times = new Float64Array([1000, 1060, 1120, 1180, 1240]);
    const box: ChartDrawing = {
      id: "box-8",
      type: "fvg_box",
      t1: 1060,
      p1: 170,
      t2: 1180,
      p2: 120,
    };

    const handles = getDrawingHandlePositions(box, testViewport, times, 474);
    expect(handles.map((h) => h.handle)).toEqual([
      "p1",
      "p2",
      "p1x_p2y",
      "p2x_p1y",
      "top",
      "bottom",
      "left",
      "right",
    ]);

    expect(getDrawingHoverCursor({ drawingId: "box-8", handle: "top" }, [box])).toBe("ns-resize");
    expect(getDrawingHoverCursor({ drawingId: "box-8", handle: "right" }, [box])).toBe("ew-resize");

    const topResized = applyDrawingHandleDrag(box, "top", 1120, 185);
    expect(topResized.p1).toBe(185);
    expect(topResized.p2).toBe(120);

    const rightResized = applyDrawingHandleDrag(box, "right", 1240, 145);
    expect(rightResized.t2).toBe(1240);

    const lockedBox: ChartDrawing = { ...box, locked: true };
    expect(getDrawingHoverCursor({ drawingId: "box-8", handle: "body" }, [lockedBox])).toBe("default");
    expect(applyDrawingHandleDrag(lockedBox, "p1", 1000, 190)).toBe(lockedBox);

    const cloned = cloneChartDrawing(lockedBox, 120, 5);
    expect(cloned.id).not.toBe(lockedBox.id);
    expect(cloned.t1).toBe(1180);
    expect(cloned.p1).toBe(175);
    expect(cloned.locked).toBe(false);
    expect(cloned.visible).toBe(true);
  });

  it("locks Shift angle cleanly to exact horizontal price, vertical time, and 45-degree diagonals", () => {
    const times = new Float64Array([1000, 1060, 1120, 1180, 1240]);
    const anchorTime = 1060;
    const anchorPrice = 150;
    const anchorY = priceToScreenY(anchorPrice, testViewport.priceRange, 474);

    // Slight downward cursor offset within horizontal cone -> exact anchorPrice (no diagonal drift)
    const horiz = resolveAngleLockedCoords(
      anchorTime,
      anchorPrice,
      360,
      anchorY + 14,
      testViewport,
      times,
      474,
    );
    expect(horiz.price).toBe(anchorPrice);
    expect(horiz.time).toBeGreaterThan(anchorTime);

    // Slight horizontal offset within vertical cone -> exact anchorTime
    const anchorX = (1 / 10) * testViewport.dimensions.plotWidth;
    const vert = resolveAngleLockedCoords(
      anchorTime,
      anchorPrice,
      anchorX + 10,
      anchorY - 120,
      testViewport,
      times,
      474,
    );
    expect(vert.time).toBe(anchorTime);
    expect(vert.price).toBeGreaterThan(anchorPrice);
  });

  it("supports horizontal_ray, vertical, arrow, and fib_retracement primitives, hit-tests, and handle drags", () => {
    const times = new Float64Array([1000, 1060, 1120, 1180, 1240]);
    const drawings: ChartDrawing[] = [
      { id: "hray", type: "horizontal_ray", t1: 1060, p1: 150 },
      { id: "vline", type: "vertical", t1: 1120, p1: 140 },
      { id: "arr", type: "arrow", t1: 1000, p1: 120, t2: 1180, p2: 180 },
      { id: "fib", type: "fib_retracement", t1: 1060, p1: 120, t2: 1240, p2: 180 },
    ];

    const prims = drawingsToPrimitives(drawings, 2, true);
    expect(prims.segments.find((s) => s.id === "udraw-hray")).toMatchObject({
      extend: "right",
      endpointStart: "hollow_circle",
      kind: "ray",
      y1: 150,
    });
    expect(prims.segments.find((s) => s.id === "udraw-vline")).toMatchObject({
      kind: "vertical",
      t1: 1120,
    });
    expect(prims.segments.find((s) => s.id === "udraw-arr")).toMatchObject({
      endpoint: "arrow_right",
      kind: "trendline",
    });

    const fibBox = prims.boxes.find((b) => b.id === "udraw-fib");
    expect(fibBox).toBeDefined();
    expect(fibBox?.internalLevels?.length).toBe(8);
    // p1=120 -> ratio=0 (bottom), p2=180 -> 0 retracement at top ratio=1
    const zeroLvl = fibBox?.internalLevels?.find((l) => l.label?.startsWith("0 "));
    const fullLvl = fibBox?.internalLevels?.find((l) => l.label?.startsWith("1 "));
    expect(zeroLvl?.ratio).toBeCloseTo(1, 5);
    expect(fullLvl?.ratio).toBeCloseTo(0, 5);

    // Hit-test horizontal ray only to the right of t1 (logical 1 => x = 73.5)
    const y150 = priceToScreenY(150, testViewport.priceRange, 474);
    expect(hitTestDrawings(30, y150, [drawings[0]!], testViewport, times, 474)).toBeNull();
    expect(hitTestDrawings(220, y150, [drawings[0]!], testViewport, times, 474)).toEqual({
      drawingId: "hray",
      handle: "body",
    });

    // Hit-test vertical line around t1 (logical 2 => x = 147) and cursor ew-resize
    expect(hitTestDrawings(147, 80, [drawings[1]!], testViewport, times, 474)).toEqual({
      drawingId: "vline",
      handle: "body",
    });
    expect(hitTestDrawings(147, 237, [drawings[1]!], testViewport, times, 474)).toEqual({
      drawingId: "vline",
      handle: "p1",
    });
    expect(getDrawingHoverCursor({ drawingId: "vline", handle: "p1" }, drawings)).toBe("ew-resize");

    // Drag vertical updates t1, fib exposes 8 handles
    const movedVline = applyDrawingHandleDrag(drawings[1]!, "p1", 1180, 175);
    expect(movedVline.t1).toBe(1180);
    expect(getDrawingHandlePositions(drawings[3]!, testViewport, times, 474).length).toBe(8);
  });

  it("adapts default drawing colors and theme presets cleanly between dark and light charts", () => {
    const darkPresets = getDrawingColorPresets(true);
    const lightPresets = getDrawingColorPresets(false);
    expect(darkPresets).not.toEqual(lightPresets);
    expect(darkPresets[5]).toBe("#f8fafc");
    expect(lightPresets[5]).toBe("#0f172a");

    expect(resolveDefaultDrawingColor("trendline", true)).toBe("#38bdf8");
    expect(resolveDefaultDrawingColor("trendline", false)).toBe("#0284c7");
    expect(resolveDefaultDrawingColor("horizontal", true)).toBe("#fbbf24");
    expect(resolveDefaultDrawingColor("horizontal", false)).toBe("#d97706");

    // Opposite theme chalk/ink preset adapts automatically on theme toggle
    expect(resolveDrawingDisplayColor("#f8fafc", "trendline", false)).toBe("#0f172a");
    expect(resolveDrawingDisplayColor("#0f172a", "trendline", true)).toBe("#f8fafc");

    const drawings: ChartDrawing[] = [
      { id: "auto-trend", type: "trendline", t1: 1000, p1: 120, t2: 1180, p2: 180 },
      { id: "chalk-line", type: "horizontal", t1: 1000, p1: 150, color: "#f8fafc" },
    ];
    const lightPrims = drawingsToPrimitives(drawings, 2, false);
    expect(lightPrims.segments[0]?.color).toBe("#0284c7");
    expect(lightPrims.levels[0]?.color).toBe("#0f172a");

    const darkPrims = drawingsToPrimitives(drawings, 2, true);
    expect(darkPrims.segments[0]?.color).toBe("#38bdf8");
    expect(darkPrims.levels[0]?.color).toBe("#f8fafc");
  });

  it("supports channel, path, brush, and text drawings (primitives, hit-testing, handle drag, filter, clone)", () => {
    const times = new Float64Array([1000, 1060, 1120, 1180, 1240, 1300]);
    const drawings: ChartDrawing[] = [
      {
        id: "ch1",
        type: "channel",
        t1: 1060,
        p1: 120,
        t2: 1240,
        p2: 160,
        t3: 1150,
        p3: 140,
      },
      {
        id: "path1",
        type: "path",
        t1: 1000,
        p1: 110,
        t2: 1240,
        p2: 170,
        points: [
          { time: 1000, price: 110 },
          { time: 1120, price: 150 },
          { time: 1240, price: 170 },
        ],
      },
      {
        id: "br1",
        type: "brush",
        t1: 1000,
        p1: 180,
        t2: 1120,
        p2: 190,
        points: [
          { time: 1000, price: 180 },
          { time: 1060, price: 185 },
          { time: 1120, price: 190 },
        ],
      },
      {
        id: "txt1",
        type: "text",
        t1: 1180,
        p1: 135,
        label: "Sweep POI",
        fontSize: "lg",
      },
    ];

    const prims = drawingsToPrimitives(drawings, 2, true);
    expect(prims.boxes.find((b) => b.id === "udraw-ch1")?.channel).toMatchObject({
      p1: 120,
      p2: 160,
      p3: 140,
    });
    expect(prims.polylines.length).toBe(2);
    expect(prims.polylines[0]?.endpoint).toBe("arrow_right");
    expect(prims.polylines[1]?.smooth).toBe(true);
    expect(prims.notes.length).toBe(1);
    expect(prims.notes[0]?.text).toBe("Sweep POI");

    // Filter active drag excludes polylines and notes cleanly
    const filteredPath = filterActiveDragPrimitives(
      prims.boxes,
      prims.segments,
      prims.levels,
      drawings[1]!,
      drawings,
      2,
      true,
      prims.polylines,
      prims.notes,
    );
    expect(filteredPath.polylines.length).toBe(1);
    expect(filteredPath.notes.length).toBe(1);

    // Channel handles & p3 drag
    const chHandles = getDrawingHandlePositions(drawings[0]!, testViewport, times, 474);
    expect(chHandles.map((h) => h.handle)).toEqual(["p1", "p2", "p3"]);
    expect(getDrawingHoverCursor({ drawingId: "ch1", handle: "p3" }, drawings)).toBe("ns-resize");

    const movedP3 = applyDrawingHandleDrag(drawings[0]!, "p3", 1150, 170);
    // base price at midpoint 1150 is 140, so delta = 170 - 140 = 30 -> p3 = 120 + 30 = 150
    expect(movedP3.p3).toBeCloseTo(150, 5);

    // Path vertex handle drag syncs points & endpoints
    const pathHandles = getDrawingHandlePositions(drawings[1]!, testViewport, times, 474);
    expect(pathHandles.map((h) => h.handle)).toEqual(["pt:0", "pt:1", "pt:2"]);
    const movedPt = applyDrawingHandleDrag(drawings[1]!, "pt:2", 1300, 175);
    expect(movedPt.points?.[2]).toEqual({ time: 1300, price: 175 });
    expect(movedPt.t2).toBe(1300);
    expect(movedPt.p2).toBe(175);

    // Text hit-test & body drag shifts points/t3/p3
    const txtX = (3 / 10) * testViewport.dimensions.plotWidth;
    const txtY = priceToScreenY(135, testViewport.priceRange, 474);
    expect(hitTestDrawings(txtX, txtY, drawings, testViewport, times, 474)).toEqual({
      drawingId: "txt1",
      handle: "body",
    });

    const clonedPath = cloneChartDrawing(drawings[1]!, 60, 5);
    expect(clonedPath.points?.[0]).toEqual({ time: 1060, price: 115 });
  });

  it("validates drawing types in sanitizeDrawing and supports extended position_long hit-test & box corner cursors", () => {
    const times = new Float64Array([1000, 1060, 1120, 1180, 1240]);
    expect(sanitizeDrawing({ id: "bad", type: "unknown_tool", t1: 1000, p1: 100 })).toBeNull();
    expect(
      sanitizeDrawing({
        id: "ch-ok",
        type: "channel",
        t1: 1000,
        p1: 100,
        t2: 1100,
        p2: 110,
        p3: 120,
      })?.type,
    ).toBe("channel");

    const posExtended: ChartDrawing = {
      id: "pos-ext",
      type: "position_long",
      t1: 1060,
      p1: 130,
      t2: 1120,
      stopPrice: 120,
      targetPrice: 150,
      extendRight: true,
    };
    const yEntry = priceToScreenY(130, testViewport.priceRange, 474);
    // Far right side of plot (x = 650) should hit when extendRight is true even without d.p2
    expect(hitTestDrawings(650, yEntry, [posExtended], testViewport, times, 474)).toEqual({
      drawingId: "pos-ext",
      handle: "body",
    });

    const box: ChartDrawing = {
      id: "box-corner",
      type: "fvg_box",
      t1: 1060,
      p1: 170,
      t2: 1180,
      p2: 120,
    };
    expect(getDrawingHoverCursor({ drawingId: "box-corner", handle: "p1" }, [box])).toBe("nwse-resize");
    expect(getDrawingHoverCursor({ drawingId: "box-corner", handle: "p1x_p2y" }, [box])).toBe("nesw-resize");
  });

  it("snapToCandleBuffer snaps to rawCandles OHLC when provided (Heikin Ashi protection)", () => {
    const buf = new CandleDataBuffer();
    // Synthetic HA candle in buffer has close = 114
    buf.setCandles([
      { time: 1000, open: 105, high: 112, low: 98, close: 105 },
      { time: 1060, open: 105, high: 120, low: 105, close: 114 },
    ]);
    const rawCandles = [
      { time: 1000, open: 100, high: 112, low: 98, close: 110 },
      { time: 1060, open: 110, high: 120, low: 108, close: 118 },
    ];
    const screenYAt118 = priceToScreenY(118, testViewport.priceRange, 474);
    const snap = snapToCandleBuffer(
      1060,
      118,
      screenYAt118,
      buf,
      testViewport,
      474,
      "strong",
      true,
      rawCandles,
    );
    expect(snap.snapped).toBe(true);
    expect(snap.price).toBe(118);
  });
});

describe("resolveOverlayAccent (Monochrome Paper measure visibility)", () => {
  it("falls back to text color when the candle color matches the canvas", () => {
    expect(resolveOverlayAccent("#ffffff", "#ffffff", "#131722")).toBe("#131722");
    expect(resolveOverlayAccent("rgb(250, 250, 250)", "#ffffff", "#131722")).toBe("#131722");
  });

  it("keeps readable candle colors untouched", () => {
    expect(resolveOverlayAccent("#111111", "#ffffff", "#131722")).toBe("#111111");
    expect(resolveOverlayAccent("#26a69a", "#0b0e14", "#e5e7eb")).toBe("#26a69a");
  });

  it("ignores unparseable colors instead of throwing", () => {
    expect(resolveOverlayAccent("var(--bull)", "#ffffff", "#131722")).toBe("var(--bull)");
  });
});

describe("hideAllDrawings persistence", () => {
  it("persists and reloads hideAllDrawings state across remounts and timeframe switches", () => {
    const store = new Map<string, string>();
    const prevWindow = (globalThis as { window?: unknown }).window;
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      writable: true,
      value: {
        localStorage: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => {
            store.set(k, v);
          },
          removeItem: (k: string) => {
            store.delete(k);
          },
        },
      },
    });

    try {
      const key = getHideAllDrawingsStorageKey("aurora-chart");
      expect(key).toBe("aurora:drawings-hidden:v1:aurora-chart");
      expect(loadHideAllDrawings(key)).toBe(false);

      saveHideAllDrawings(key, true);
      expect(store.get(key)).toBe("1");
      expect(loadHideAllDrawings(key)).toBe(true);

      // Independent chart scopes stay isolated
      expect(loadHideAllDrawings(getHideAllDrawingsStorageKey("secondary-pane"))).toBe(false);

      saveHideAllDrawings(key, false);
      expect(store.has(key)).toBe(false);
      expect(loadHideAllDrawings(key)).toBe(false);

      const magnetKey = getMagnetModeStorageKey("aurora-chart");
      expect(loadMagnetMode(magnetKey)).toBe("off");
      saveMagnetMode(magnetKey, "strong");
      expect(loadMagnetMode(magnetKey)).toBe("strong");
      saveMagnetMode(magnetKey, "off");
      expect(store.has(magnetKey)).toBe(false);

      const stayKey = getStayInDrawingModeStorageKey("aurora-chart");
      expect(loadStayInDrawingMode(stayKey)).toBe(false);
      saveStayInDrawingMode(stayKey, true);
      expect(loadStayInDrawingMode(stayKey)).toBe(true);
      saveStayInDrawingMode(stayKey, false);
      expect(store.has(stayKey)).toBe(false);
    } finally {
      if (prevWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        Object.defineProperty(globalThis, "window", {
          configurable: true,
          writable: true,
          value: prevWindow,
        });
      }
    }
  });

  it("supports extended_line, crossline, and rect primitives, hit-tests, and handle drags", () => {
    const times = new Float64Array([1000, 1060, 1120, 1180, 1240, 1300]);
    const drawings: ChartDrawing[] = [
      { id: "ext1", type: "extended_line", t1: 1060, p1: 130, t2: 1180, p2: 150 },
      { id: "cr1", type: "crossline", t1: 1120, p1: 160 },
      { id: "rc1", type: "rect", t1: 1060, p1: 140, t2: 1240, p2: 120 },
    ];
    for (const d of drawings) {
      expect(sanitizeDrawing(d)?.type).toBe(d.type);
    }

    const prims = drawingsToPrimitives(drawings, 2, true);
    expect(prims.segments.some((s) => s.id === "udraw-ext1" && s.extend === "both")).toBe(true);
    expect(prims.levels.some((l) => l.id === "udraw-cr1" && l.price === 160)).toBe(true);
    expect(prims.segments.some((s) => s.id === "udraw-cr1" && s.kind === "vertical")).toBe(true);
    expect(prims.boxes.some((b) => b.id === "udraw-rc1" && b.midline === false)).toBe(true);

    // Extended line hits far beyond its anchor points
    const slope = (150 - 130) / (1180 - 1060);
    const priceAt1300 = 130 + slope * (1300 - 1060);
    const xAt1300 = (5 / 10) * testViewport.dimensions.plotWidth;
    const yAt1300 = priceToScreenY(priceAt1300, testViewport.priceRange, 474);
    expect(hitTestDrawings(xAt1300, yAt1300, drawings, testViewport, times, 474)).toEqual({
      drawingId: "ext1",
      handle: "body",
    });

    // Crossline hits on horizontal or vertical leg and drags both time + price
    const crY = priceToScreenY(160, testViewport.priceRange, 474);
    expect(hitTestDrawings(650, crY, drawings, testViewport, times, 474)).toEqual({
      drawingId: "cr1",
      handle: "body",
    });
    const draggedCr = applyDrawingHandleDrag(drawings[1]!, "p1", 1180, 165);
    expect(draggedCr.t1).toBe(1180);
    expect(draggedCr.p1).toBe(165);

    // Rect exposes 8 resize handles and diagonal resize cursor
    expect(getDrawingHandlePositions(drawings[2]!, testViewport, times, 474).length).toBe(8);
    expect(getDrawingHoverCursor({ drawingId: "rc1", handle: "p1" }, drawings)).toBe("nwse-resize");
  });

  it("supports Ctrl+Drag marquee hitTestDrawingsInRect, multi-drag primitive filtering, and HUD marquee rendering", () => {
    const times = new Float64Array([1000, 1060, 1120, 1180, 1240, 1300]);
    const drawings: ChartDrawing[] = [
      { id: "t1", type: "trendline", t1: 1060, p1: 120, t2: 1180, p2: 150 },
      { id: "b1", type: "fvg_box", t1: 1120, p1: 145, t2: 1240, p2: 135 },
      { id: "h-hidden", type: "horizontal", t1: 1000, p1: 140, visible: false },
      { id: "h-far", type: "horizontal", t1: 1000, p1: 190 },
      { id: "txt1", type: "text", t1: 1120, p1: 140, label: "OB" },
    ];

    // Marquee covering middle bars (logical ~0.8..4.2) and price ~125..155
    const rx1 = (0.8 / 10) * testViewport.dimensions.plotWidth;
    const rx2 = (4.2 / 10) * testViewport.dimensions.plotWidth;
    const ry1 = priceToScreenY(155, testViewport.priceRange, 474);
    const ry2 = priceToScreenY(125, testViewport.priceRange, 474);
    const matched = hitTestDrawingsInRect(rx1, ry1, rx2, ry2, drawings, testViewport, times, 474);
    expect(matched).toEqual(["t1", "b1", "txt1"]);

    // Multi-drag primitive filtering removes all actively dragged drawings
    const prims = drawingsToPrimitives(drawings, 2, true);
    const filtered = filterActiveDragPrimitives(
      prims.boxes,
      prims.segments,
      prims.levels,
      [drawings[0]!, drawings[1]!],
      drawings,
      2,
      true,
      prims.polylines,
      prims.notes,
    );
    expect(filtered.segments.length).toBe(0);
    expect(filtered.boxes.length).toBe(0);
    expect(filtered.levels.length).toBe(1);
    expect(filtered.notes.length).toBe(1);

    // HUD rendering draws marquee box, count pill, and multi-selection handles
    const texts: string[] = [];
    let strokeRectCount = 0;
    let arcCount = 0;
    const mockCtx = {
      save: () => {},
      restore: () => {},
      beginPath: () => {},
      rect: () => {},
      clip: () => {},
      moveTo: () => {},
      lineTo: () => {},
      stroke: () => {},
      fill: () => {},
      fillRect: () => {},
      strokeRect: () => {
        strokeRectCount++;
      },
      roundRect: () => {},
      fillText: (text: string) => {
        texts.push(text);
      },
      measureText: (t: string) => ({ width: t.length * 6 }),
      arc: () => {
        arcCount++;
      },
      setLineDash: () => {},
      strokeStyle: "",
      fillStyle: "",
      lineWidth: 1,
      font: "",
      textAlign: "left",
      textBaseline: "middle",
    } as unknown as CanvasRenderingContext2D;

    renderDrawingHud(mockCtx, {
      viewport: testViewport,
      times,
      plotHeight: 474,
      decimals: 2,
      theme: {
        isDark: true,
        background: "#000",
        surface: "#000",
        grid: "#111",
        border: "#222",
        text: "#fff",
        textMuted: "#888",
        bull: "#10b981",
        bear: "#ef4444",
        bullWick: "#10b981",
        bearWick: "#ef4444",
        crosshair: "#888",
        scaleBackground: "#000",
        scaleText: "#888",
        badgeBg: "#111",
        badgeText: "#fff",
      },
      drawings,
      selectedDrawingId: "t1",
      selectedDrawingIds: ["t1", "b1"],
      liveDragDrawings: [drawings[0]!, drawings[1]!],
      hoveredDrawing: null,
      draft: null,
      measurePreview: null,
      snapIndicator: null,
      marqueeBox: { x1: rx1, y1: ry1, x2: rx2, y2: ry2 },
      marqueeMatchedIds: ["t1", "b1", "txt1"],
    });

    expect(strokeRectCount).toBeGreaterThanOrEqual(2);
    expect(arcCount).toBeGreaterThanOrEqual(10); // handles for t1 (2) + b1 (8) + txt1 pre-highlight (1)
    expect(texts.some((t) => t.includes("3 selected"))).toBe(true);

    // GestureKinematicsController ignores Ctrl/Meta+Drag in plot so marquee selection won't pan chart
    const ctrl = new GestureKinematicsController({ onViewportChange: () => {} });
    ctrl.setDimensions(800, 500, 1, 65, 26, 0);
    const data = new Float32Array([
      0, 1000, 100, 110, 90, 105, 0, 1,
      1, 1060, 105, 120, 100, 115, 0, 1,
    ]);
    ctrl.setCandleData(data, 2, 8);
    ctrl.setRange({ from: 0, to: 10 }, true);
    ctrl.step(100);
    (ctrl as any).element = { getBoundingClientRect: () => ({ left: 0, top: 0 }) };
    const beforeFrom = ctrl.getLogicalRange().from;
    (ctrl as any).onPointerDown({
      button: 0,
      pointerId: 9,
      pointerType: "mouse",
      clientX: 200,
      clientY: 200,
      ctrlKey: true,
    });
    (ctrl as any).onPointerMove({ pointerId: 9, pointerType: "mouse", clientX: 350, clientY: 200 });
    (ctrl as any).onPointerUp({ pointerId: 9, pointerType: "mouse" });
    expect(ctrl.getLogicalRange().from).toBe(beforeFrom);
  });
});
