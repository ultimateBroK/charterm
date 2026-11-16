import { describe, expect, it } from "bun:test";
import { beginLabelFrame, flushLabels } from "./label-layer";
import {
  renderBands,
  renderBoxes,
  renderLevels,
  renderLivePriceLine,
  renderPolylines,
  renderSegments,
} from "./primitives-renderer";
import { getAuroraTheme } from "./theme";
import type {
  AuroraTheme,
  TradingBand,
  TradingBox,
  TradingLevel,
  TradingPolyline,
  TradingSegment,
  ViewportState,
} from "./types";

const baseViewport: ViewportState = {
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

function createMockCtx() {
  const texts: Array<{ text: string; x: number; y: number; color?: unknown }> = [];
  const fills: Array<{ color: unknown; rect?: { x: number; y: number; w: number; h: number }; isPath?: boolean }> = [];
  const strokes: Array<{ color: unknown; rect?: { x: number; y: number; w: number; h: number }; isPath?: boolean }> = [];
  const paths: Array<{ fromX: number; fromY: number; toX: number; toY: number }> = [];
  const arcs: Array<{ x: number; y: number; r: number }> = [];
  let currentStroke = "";
  let currentFill = "";
  let currentX = 0;
  let currentY = 0;
  let currentDash: number[] = [];

  const ctx = {
    save: () => {},
    restore: () => {},
    beginPath: () => {},
    closePath: () => {},
    moveTo: (x: number, y: number) => {
      currentX = x;
      currentY = y;
    },
    lineTo: (x: number, y: number) => {
      paths.push({ fromX: currentX, fromY: currentY, toX: x, toY: y });
      currentX = x;
      currentY = y;
    },
    stroke: () => {
      strokes.push({ color: currentStroke, isPath: true });
    },
    strokeRect: (x: number, y: number, w: number, h: number) => {
      strokes.push({ color: currentStroke, rect: { x, y, w, h } });
    },
    fill: () => {
      fills.push({ color: currentFill, isPath: true });
    },
    fillRect: (x: number, y: number, w: number, h: number) => {
      fills.push({ color: currentFill, rect: { x, y, w, h } });
    },
    rect: () => {},
    clip: () => {},
    arc: (x: number, y: number, r: number) => {
      arcs.push({ x, y, r });
    },
    arcTo: () => {},
    measureText: (text: string) => ({ width: text.length * 6 }),
    fillText: (text: string, x: number, y: number) => {
      texts.push({ text, x, y, color: currentFill });
    },
    setLineDash: (dash: number[]) => {
      currentDash = dash;
    },
    getLineDash: () => currentDash,
    createLinearGradient: () => ({
      addColorStop: () => {},
    }),
    translate: () => {},
    rotate: () => {},
    get strokeStyle() {
      return currentStroke;
    },
    set strokeStyle(v: any) {
      currentStroke = v;
    },
    get fillStyle() {
      return currentFill;
    },
    set fillStyle(v: any) {
      currentFill = v;
    },
    lineWidth: 1,
    font: "",
  } as unknown as CanvasRenderingContext2D;

  return { ctx, texts, fills, strokes, paths, arcs };
}

describe("TradingView Indicator Drawings Renderer", () => {
  const times = new Float64Array([1000, 1060, 1120, 1180, 1240, 1300, 1360, 1420, 1480, 1540]);

  it("renderSegments renders BOS and CHoCH lines with labels and arrow endpoints", () => {
    const { ctx, texts, strokes } = createMockCtx();
    const segments: TradingSegment[] = [
      {
        id: "seg-bos-1",
        x1: 2,
        y1: 150,
        x2: 5,
        y2: 150,
        color: "#10b981",
        lineStyle: "dashed",
        endpoint: "arrow_right",
        label: "BOS ↑",
        labelPosition: "center",
      },
      {
        id: "seg-choch-1",
        x1: 3,
        y1: 160,
        x2: 7,
        y2: 160,
        color: "#f59e0b",
        lineStyle: "dashed",
        endpoint: "none",
        label: "CHoCH",
      },
    ];

    renderSegments(ctx, segments, baseViewport, times, 474);

    expect(texts.some((t) => t.text === "BOS ↑")).toBe(true);
    expect(texts.some((t) => t.text === "CHoCH")).toBe(true);
    expect(strokes.length).toBeGreaterThan(0);
  });

  it("renderSegments draws multi-color badges for position labels with bullet separator", () => {
    const { ctx, texts, strokes } = createMockCtx();
    const theme = getAuroraTheme(true);
    const segments: TradingSegment[] = [
      {
        id: "pos-ray-501",
        x1: 2,
        y1: 150,
        x2: 8,
        y2: 150,
        color: "rgba(244, 63, 94, 0.75)",
        lineStyle: "dashed",
        endpoint: "circle",
        label: "SELL 0.04L • +$9.32",
        labelPosition: "right",
        labelBgColor: "rgba(6, 78, 59, 0.85)",
        labelBorderColor: "rgba(16, 185, 129, 0.8)",
        labelColor: "#10b981",
      },
    ];

    renderSegments(ctx, segments, baseViewport, times, 474, theme);

    // Order prefix in neutral color
    const prefixText = texts.find((t) => t.text === "SELL 0.04L");
    expect(prefixText).toBeDefined();
    expect(prefixText?.color).toBe("#e2e8f0");

    // Bullet separator in muted color
    const sepText = texts.find((t) => t.text === " • ");
    expect(sepText).toBeDefined();
    expect(sepText?.color).toBe(theme.textMuted);

    // Profit amount in vivid profit color
    const pnlText = texts.find((t) => t.text === "+$9.32");
    expect(pnlText).toBeDefined();
    expect(pnlText?.color).toBe("#10b981");

    // Flat badges: no border stroke
    expect(strokes.some((s) => s.color === "rgba(16, 185, 129, 0.8)")).toBe(false);
  });

  it("renderSegments suppresses labels for closed history segments outside the viewport (x2 < 0)", () => {
    const { ctx, texts } = createMockCtx();
    const theme = getAuroraTheme(true);
    const segments: TradingSegment[] = [
      {
        id: "hist-seg-offscreen",
        x1: -8,
        y1: 150,
        x2: -2,
        y2: 155,
        color: "rgba(16, 185, 129, 0.75)",
        lineStyle: "dashed",
        label: "WIN • +$50.00",
        labelPosition: "right",
        kind: "custom",
      },
    ];

    renderSegments(ctx, segments, baseViewport, times, 474, theme);

    // Off-screen history segment label must be completely suppressed, not clamped to bx = 4
    expect(texts.some((t) => t.text.includes("WIN") || t.text.includes("+$50.00"))).toBe(false);
  });

  it("renderSegments keeps badge visible for open position ray crossing viewport even if x1 < 0", () => {
    const { ctx, texts } = createMockCtx();
    const theme = getAuroraTheme(true);
    const segments: TradingSegment[] = [
      {
        id: "pos-ray-crossing",
        x1: -5,
        y1: 150,
        x2: 5,
        y2: 150,
        color: "rgba(16, 185, 129, 0.75)",
        lineStyle: "dashed",
        endpoint: "circle",
        extend: "right",
        label: "BUY 0.10L • +$120.00",
        labelPosition: "right",
        kind: "ray",
      },
    ];

    renderSegments(ctx, segments, baseViewport, times, 474, theme);

    expect(texts.some((t) => t.text === "BUY 0.10L")).toBe(true);
    expect(texts.some((t) => t.text === "+$120.00")).toBe(true);
  });

  it("renderSegments culls segments entirely outside horizontal viewport", () => {
    const { ctx, texts, strokes } = createMockCtx();
    const theme = getAuroraTheme(true);
    const segments: TradingSegment[] = [
      {
        id: "seg-far-left",
        x1: -20,
        y1: 150,
        x2: -15,
        y2: 150,
        color: "#ffffff",
        label: "FAR LEFT",
        extend: "none",
      },
      {
        id: "seg-far-right",
        x1: 25,
        y1: 150,
        x2: 30,
        y2: 150,
        color: "#ffffff",
        label: "FAR RIGHT",
        extend: "none",
      },
    ];

    renderSegments(ctx, segments, baseViewport, times, 474, theme);

    // Entirely culled segments should not stroke or draw text
    expect(texts.length).toBe(0);
    expect(strokes.length).toBe(0);
  });

  it("renderLevels respects textColor property for level titles", () => {
    const { ctx, texts } = createMockCtx();
    const theme = getAuroraTheme(true);
    const levels: TradingLevel[] = [
      {
        price: 150,
        title: "SELL 0.04L (+$9.32)",
        color: "#f43f5e",
        textColor: "#10b981",
        dashed: false,
      },
    ];

    renderLevels(ctx, levels, baseViewport, theme, 474);

    const levelText = texts.find((t) => t.text === "SELL 0.04L (+$9.32)");
    expect(levelText).toBeDefined();
    expect(levelText?.color).toBe("#10b981");
  });

  it("renderPolylines renders zigzag swings and labels HH/HL/LH/LL", () => {
    const { ctx, texts, strokes } = createMockCtx();
    const polylines: TradingPolyline[] = [
      {
        id: "zigzag-1",
        points: [
          { x: 1, price: 120, label: "LL", labelPosition: "below" },
          { x: 3, price: 170, label: "HH", labelPosition: "above" },
          { x: 5, price: 140, label: "HL", labelPosition: "below" },
          { x: 7, price: 185, label: "HH", labelPosition: "above" },
        ],
        color: "rgba(167, 139, 250, 0.7)",
        lineWidth: 1.5,
      },
    ];

    renderPolylines(ctx, polylines, baseViewport, times, 474);

    expect(texts.some((t) => t.text === "LL")).toBe(true);
    expect(texts.some((t) => t.text === "HH")).toBe(true);
    expect(texts.some((t) => t.text === "HL")).toBe(true);
    expect(strokes.length).toBeGreaterThan(0);
  });

  it("renderBands renders cloud fills between upper and lower series", () => {
    const { ctx, fills } = createMockCtx();
    const bands: TradingBand[] = [
      {
        id: "bb-cloud",
        color: "rgba(56, 189, 248, 0.08)",
        upperData: [
          { time: 1000, value: 160 },
          { time: 1060, value: 165 },
          { time: 1120, value: 170 },
        ],
        lowerData: [
          { time: 1000, value: 130 },
          { time: 1060, value: 135 },
          { time: 1120, value: 140 },
        ],
      },
    ];

    renderBands(ctx, bands, baseViewport, times, 474);

    expect(fills.some((f) => f.isPath)).toBe(true);
  });

  it("renderBoxes renders session boxes with top chip across full height", () => {
    const { ctx, texts, fills, strokes } = createMockCtx();
    const sessionBoxes: TradingBox[] = [
      {
        id: "session-london",
        top: 200,
        bottom: 100,
        startBarIndex: 2,
        endBarIndex: 6,
        color: "rgba(56, 189, 248, 0.06)",
        borderColor: "rgba(56, 189, 248, 0.3)",
        kind: "session",
        sessionTag: "London Open",
      },
    ];

    renderBoxes(ctx, sessionBoxes, baseViewport, times, 474);

    expect(texts.some((t) => t.text === "London Open")).toBe(true);
    expect(fills.some((f) => f.rect && f.rect.h === 474)).toBe(true);
    expect(strokes.length).toBeGreaterThan(0);
  });

  it("renderBoxes renders historical weekend break as a vertical separator without covering candles", () => {
    const { ctx, texts, fills, paths } = createMockCtx();
    const weekendBox: TradingBox = {
      id: "market-break-xauusd-1",
      top: 200,
      bottom: 100,
      startBarIndex: 4,
      endBarIndex: 5,
      kind: "session",
      subKind: "weekend_separator",
      isSeparator: true,
      sessionTag: "Weekend Break",
      label: "Tuần Mới · Gap +50 pts",
      color: "rgba(244, 63, 94, 0.04)",
    };

    renderBoxes(ctx, [weekendBox], baseViewport, times, 474);

    // Renders top chip badge
    expect(texts.some((t) => t.text === "Tuần Mới · Gap +50 pts")).toBe(true);
    // Does NOT render a full-height filled rectangle covering candles
    const fullHeightFill = fills.find((f) => f.rect && f.rect.h === 474);
    expect(fullHeightFill).toBeUndefined();
    // Renders single vertical separator line across full height (474px)
    expect(paths.some((p) => p.fromY === 0 && p.toY === 474)).toBe(true);
  });

  it("renderBoxes renders live weekend halt projection in future space with floating HUD card", () => {
    const { ctx, texts, fills, paths } = createMockCtx();
    const liveHaltBox: TradingBox = {
      id: "market-break-live-1",
      top: 200,
      bottom: 100,
      startBarIndex: 5,
      extendRight: true,
      isLiveHalt: true,
      kind: "session",
      subKind: "live_halt",
      sessionTag: "Weekend Break",
      label: "🔴 THỊ TRƯỜNG ĐÓNG CỬA · NGHỈ CUỐI TUẦN",
      reopenTimeStr: "05:00 Thứ Hai (VN · UTC+7)",
    };

    renderBoxes(ctx, [liveHaltBox], baseViewport, times, 474);

    // Floating HUD card rendered with status title and reopen time
    expect(texts.some((t) => t.text.includes("THỊ TRƯỜNG ĐÓNG CỬA"))).toBe(true);
    expect(texts.some((t) => t.text.includes("05:00 Thứ Hai"))).toBe(true);
    // Boundary line at start
    expect(paths.some((p) => p.fromY === 0 && p.toY === 474)).toBe(true);
  });

  it("renderBoxes renders live weekend halt in English with Reopens prefix and no Vietnamese", () => {
    const { ctx, texts, paths } = createMockCtx();
    const liveHaltBoxEn: TradingBox = {
      id: "market-break-live-en",
      top: 200,
      bottom: 100,
      startBarIndex: 5,
      extendRight: true,
      isLiveHalt: true,
      kind: "session",
      subKind: "live_halt",
      sessionTag: "Weekend Break",
      label: "Market Closed (Weekend Break)",
      reopenTimeStr: "2026-10-26 05:02 (UTC+7)",
      locale: "en",
    };

    renderBoxes(ctx, [liveHaltBoxEn], baseViewport, times, 474);

    expect(texts.some((t) => t.text.includes("Market Closed (Weekend Break)"))).toBe(true);
    expect(texts.some((t) => t.text.includes("Reopens: 2026-10-26 05:02 (UTC+7)"))).toBe(true);
    expect(texts.some((t) => t.text.includes("Mở lại"))).toBe(false);
  });

  it("renderBoxes renders riskReward position tool with R:R pill", () => {
    const { ctx, texts, fills } = createMockCtx();
    const rrBox: TradingBox[] = [
      {
        id: "rr-long-1",
        top: 180,
        bottom: 130,
        startBarIndex: 2,
        endBarIndex: 6,
        color: "transparent",
        kind: "risk_reward",
        riskReward: {
          entry: 150,
          target: 180,
          stop: 135,
          ratio: 2.0,
          pipsGain: 30,
          pipsRisk: 15,
        },
      },
    ];

    renderBoxes(ctx, rrBox, baseViewport, times, 474);

    expect(texts.some((t) => t.text.includes("R:R 1:2.00"))).toBe(true);
    expect(fills.length).toBeGreaterThan(0);
  });

  it("renderBoxes renders internal Fibonacci / OTE levels within box", () => {
    const { ctx, texts, strokes } = createMockCtx();
    const drBox: TradingBox[] = [
      {
        id: "dr-box-1",
        top: 190,
        bottom: 110,
        startBarIndex: 1,
        endBarIndex: 8,
        color: "rgba(167, 139, 250, 0.05)",
        borderColor: "rgba(167, 139, 250, 0.4)",
        kind: "dealing_range",
        internalLevels: [
          { ratio: 0.5, label: "EQ 50%", dashed: true },
          { ratio: 0.618, label: "0.618 OTE", dashed: true },
          { ratio: 0.705, label: "0.705 OTE", dashed: true },
        ],
      },
    ];

    renderBoxes(ctx, drBox, baseViewport, times, 474);

    expect(texts.some((t) => t.text === "EQ 50%")).toBe(true);
    expect(texts.some((t) => t.text === "0.618 OTE")).toBe(true);
    expect(texts.some((t) => t.text === "0.705 OTE")).toBe(true);
    expect(strokes.length).toBeGreaterThan(0);
  });

  it("renderLivePriceLine draws dashed line connecting last candle to plotWidth", () => {
    const { ctx, paths, strokes } = createMockCtx();
    const theme = getAuroraTheme(true);
    // Price 150 is at 50% height (237 on 474 height)
    renderLivePriceLine(ctx, baseViewport, theme, 150, true, 8, 474);

    expect(strokes.length).toBe(1);
    expect(ctx.strokeStyle).toBe(theme.bull);
    expect(ctx.getLineDash()).toEqual([3, 3]);
    expect(paths.length).toBe(1);
    expect(paths[0]?.toX).toBe(baseViewport.dimensions.plotWidth);
  });

  it("renderBoxes split passes separate fill and overlay rendering", () => {
    const sessionBoxes: TradingBox[] = [
      {
        kind: "session",
        label: "London Open",
        startTime: 1000,
        endTime: 1200,
        color: "rgba(56, 189, 248, 0.05)",
      },
    ];

    // Fill pass
    const fillContext = createMockCtx();
    renderBoxes(fillContext.ctx, sessionBoxes, baseViewport, times, 474, "fill");
    expect(fillContext.fills.length).toBeGreaterThan(0);
    expect(fillContext.texts.length).toBe(0); // No chip text on fill pass

    // Overlay pass
    const overlayContext = createMockCtx();
    renderBoxes(overlayContext.ctx, sessionBoxes, baseViewport, times, 474, "overlay");
    expect(overlayContext.texts.some((t) => t.text === "London Open")).toBe(true);
    // Fills should only be the chip badge background, not the full 474 backdrop
    const backdropFill = overlayContext.fills.find((f) => f.rect && f.rect.h === 474);
    expect(backdropFill).toBeUndefined();
  });

  it("renderSegments keeps circle endpoint on candle for extended pos-ray and prioritizes position label over HTF/Pivot labels", () => {
    const { ctx, texts, paths, arcs } = createMockCtx();
    const theme = getAuroraTheme(true);
    const segments: TradingSegment[] = [
      {
        id: "htf-pdh",
        x1: 9,
        y1: 150,
        x2: 15,
        y2: 150,
        color: "#D97706",
        lineStyle: "dashed",
        extend: "right",
        label: "PDH 150.00",
        labelPosition: "right",
        kind: "ray",
      },
      {
        id: "pos-ray-901",
        x1: 9,
        y1: 150,
        x2: 9,
        y2: 150,
        color: "rgba(16, 185, 129, 0.75)",
        lineStyle: "dashed",
        endpoint: "circle",
        extend: "right",
        label: "BUY 0.25L • +$42.00",
        labelPosition: "right",
        labelBgColor: "rgba(6, 78, 59, 0.85)",
        labelColor: "#10b981",
        kind: "ray",
      },
    ];

    beginLabelFrame();
    renderSegments(ctx, segments, baseViewport, times, 474, theme);
    flushLabels(ctx, baseViewport.dimensions.plotWidth, 474);

    // Line extends from candle 9 to right edge
    const posLine = paths.find((p) => p.toX > baseViewport.dimensions.plotWidth);
    expect(posLine).toBeDefined();
    // Circle endpoint stays on the candle (not pushed offscreen to plotWidth + 20)
    expect(arcs.some((a) => a.x < baseViewport.dimensions.plotWidth)).toBe(true);
    // Open position label wins collision against PDH label at the same price
    expect(texts.some((t) => t.text === "BUY 0.25L")).toBe(true);
    expect(texts.some((t) => t.text === "PDH 150.00")).toBe(false);
  });
});
