import { describe, expect, it } from "bun:test";
import { beginLabelFrame, flushLabels } from "@auroragl/core";
import {
  clusterRightRailAnalysisSegments,
  LINE_CHART_LOD_SPACING_PX,
  renderBands,
  renderBoxes as coreRenderBoxes,
  renderLevels,
  renderLivePriceLine,
  renderMarkers,
  renderPolylines,
  renderSegments,
  renderZoomedOutLineChart,
  selectVisibleMarkers,
  shouldRenderZoomedOutLineChart,
} from "@auroragl/core";
import { renderSessionBox } from "@auroragl/sessions";

const renderBoxes: typeof coreRenderBoxes = (ctx, boxes, vp, times, h, pass, opts) =>
  coreRenderBoxes(ctx, boxes, vp, times, h, pass, { sessionRenderer: renderSessionBox, ...opts });
import { getAuroraTheme } from "@auroragl/core";
import type {
  AuroraTheme,
  BandOverlay,
  BoxOverlay,
  PriceLevel,
  PolylineOverlay,
  SegmentOverlay,
  ViewportState,
} from "@auroragl/core";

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
    const segments: SegmentOverlay[] = [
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
    const segments: SegmentOverlay[] = [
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
    const segments: SegmentOverlay[] = [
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
    const segments: SegmentOverlay[] = [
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
    const segments: SegmentOverlay[] = [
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
    const levels: PriceLevel[] = [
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
    const polylines: PolylineOverlay[] = [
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
    const bands: BandOverlay[] = [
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
    const sessionBoxes: BoxOverlay[] = [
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
    const weekendBox: BoxOverlay = {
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

  it("renderBoxes renders daily_break vertical dashed separator and hides chip when label is empty", () => {
    const labeled = createMockCtx();
    const dailyBox: BoxOverlay = {
      id: "market-break-session-1",
      top: 200,
      bottom: 100,
      startBarIndex: 3,
      endBarIndex: 4,
      kind: "session",
      subKind: "daily_break",
      isSeparator: true,
      borderStyle: "dashed",
      dashed: true,
      sessionTag: "Daily Break",
      label: "Hết phiên · 04/12",
      borderColor: "rgba(251, 191, 36, 0.32)",
      labelColor: "#FBBF24",
    };

    renderBoxes(labeled.ctx, [dailyBox], baseViewport, times, 474);
    expect(labeled.paths.some((p) => p.fromY === 0 && p.toY === 474)).toBe(true);
    expect(labeled.texts.some((t) => t.text === "Hết phiên · 04/12")).toBe(true);

    const minimal = createMockCtx();
    renderBoxes(minimal.ctx, [{ ...dailyBox, label: "" }], baseViewport, times, 474);
    expect(minimal.paths.some((p) => p.fromY === 0 && p.toY === 474)).toBe(true);
    expect(minimal.texts.length).toBe(0);
  });

  it("renderBoxes renders live weekend halt projection in future space with floating HUD card", () => {
    const { ctx, texts, fills, paths } = createMockCtx();
    const liveHaltBox: BoxOverlay = {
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
    const liveHaltBoxEn: BoxOverlay = {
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

  it("renderBoxes renders live_halt HUD card with light surface and high-contrast text in light mode", () => {
    const { ctx, texts, fills } = createMockCtx();
    const liveHaltBoxEn: BoxOverlay = {
      id: "market-break-live-light",
      top: 200,
      bottom: 100,
      startBarIndex: 5,
      extendRight: true,
      isLiveHalt: true,
      kind: "session",
      subKind: "live_halt",
      sessionTag: "Weekend Break",
      label: "Market Closed (Weekend Break)",
      reopenTimeStr: "2026-12-07 06:00 (UTC+7)",
      locale: "en",
    };

    renderBoxes(ctx, [liveHaltBoxEn], baseViewport, times, 474, "overlay", { isDark: false });

    expect(fills.some((f) => f.color === "rgba(255, 255, 255, 0.95)")).toBe(true);
    expect(fills.some((f) => f.color === "rgba(10, 10, 12, 0.62)")).toBe(false);
    const titleText = texts.find((t) => t.text.includes("Market Closed (Weekend Break)"));
    const subText = texts.find((t) => t.text.includes("Reopens: 2026-12-07 06:00 (UTC+7)"));
    expect(titleText?.color).toBe("#BE123C");
    expect(subText?.color).toBe("#334155");
  });

  it("renderBoxes places live_halt HUD card below topInsetPx and reserves its label rect", () => {
    const { ctx, texts } = createMockCtx();
    const liveHaltBoxEn: BoxOverlay = {
      id: "market-break-live-inset",
      top: 200,
      bottom: 100,
      startBarIndex: 5,
      extendRight: true,
      isLiveHalt: true,
      kind: "session",
      subKind: "live_halt",
      sessionTag: "Weekend Break",
      label: "Market Closed (Weekend Break)",
      reopenTimeStr: "2026-12-21 06:00 (UTC+7)",
      locale: "en",
    };

    const insetViewport = {
      ...baseViewport,
      priceScale: { ...baseViewport.priceScale, topInsetPx: 49 },
    };

    renderBoxes(ctx, [liveHaltBoxEn], insetViewport, times, 474, "overlay", { isDark: false });
    const titleText = texts.find((t) => t.text.includes("Market Closed (Weekend Break)"));
    const subText = texts.find((t) => t.text.includes("Reopens: 2026-12-21 06:00 (UTC+7)"));
    expect(titleText).toBeDefined();
    expect(subText).toBeDefined();
    // hudY = topInset(49) + 36 = 85 -> title baseline = hudY + 18 = 103, sub baseline = hudY + 35 = 120
    expect(titleText!.y).toBeGreaterThanOrEqual(49 + 36 + 18);
    expect(subText!.y).toBeGreaterThanOrEqual(49 + 36 + 35);
  });

  it("renderBoxes strips emojis and renders a compact reopen-only chip on narrow mobile plots", () => {
    const { ctx, texts } = createMockCtx();
    const liveHaltBoxEn: BoxOverlay = {
      id: "market-break-live-mobile",
      top: 200,
      bottom: 100,
      startBarIndex: 2,
      extendRight: true,
      isLiveHalt: true,
      kind: "session",
      subKind: "live_halt",
      sessionTag: "Weekend Break",
      label: "Market Closed (Weekend Break)",
      reopenTimeStr: "2026-12-21 06:00 (UTC+7)",
      locale: "en",
    };

    const mobileViewport = {
      ...baseViewport,
      dimensions: {
        ...baseViewport.dimensions,
        width: 390,
        plotWidth: 326,
      },
      priceScale: { ...baseViewport.priceScale, topInsetPx: 76 },
    };

    renderBoxes(ctx, [liveHaltBoxEn], mobileViewport, times, 474, "overlay", { isDark: false });

    expect(texts.some((t) => t.text.includes("Market Closed"))).toBe(false);
    expect(texts.some((t) => t.text.includes("⏳") || t.text.includes("🔴"))).toBe(false);
    const chip = texts.find((t) => t.text.includes("Reopens: 2026-12-21 06:00 (UTC+7)"));
    expect(chip).toBeDefined();
    expect(chip!.y).toBeGreaterThanOrEqual(76 + 64);
  });

  it("renderBoxes omits the mobile reopen chip when the future halt zone is too narrow", () => {
    const { ctx, texts } = createMockCtx();
    const liveHaltBoxEn: BoxOverlay = {
      id: "market-break-live-mobile-narrow",
      top: 200,
      bottom: 100,
      startBarIndex: 9,
      extendRight: true,
      isLiveHalt: true,
      kind: "session",
      subKind: "live_halt",
      sessionTag: "Weekend Break",
      label: "Market Closed (Weekend Break)",
      reopenTimeStr: "2026-12-21 06:00 (UTC+7)",
      locale: "en",
    };

    const mobileViewport = {
      ...baseViewport,
      dimensions: {
        ...baseViewport.dimensions,
        width: 390,
        plotWidth: 326,
      },
      priceScale: { ...baseViewport.priceScale, topInsetPx: 76 },
    };

    renderBoxes(ctx, [liveHaltBoxEn], mobileViewport, times, 474, "overlay", { isDark: false });
    expect(texts.some((t) => t.text.includes("Reopens"))).toBe(false);
  });

  it("renderBoxes omits emojis from the desktop live_halt HUD card", () => {
    const { ctx, texts } = createMockCtx();
    const liveHaltBox: BoxOverlay = {
      id: "market-break-live-no-emoji",
      top: 200,
      bottom: 100,
      startBarIndex: 5,
      extendRight: true,
      isLiveHalt: true,
      kind: "session",
      subKind: "live_halt",
      sessionTag: "Weekend Break",
      reopenTimeStr: "05:00 Thứ Hai (VN · UTC+7)",
    };

    renderBoxes(ctx, [liveHaltBox], baseViewport, times, 474);
    expect(texts.some((t) => t.text.includes("⏳") || t.text.includes("🔴"))).toBe(false);
    expect(texts.some((t) => t.text.includes("THỊ TRƯỜNG ĐÓNG CỬA"))).toBe(true);
    expect(texts.some((t) => t.text.includes("Mở lại: 05:00 Thứ Hai"))).toBe(true);
  });

  it("renderBoxes renders riskReward position tool with R:R pill", () => {
    const { ctx, texts, fills } = createMockCtx();
    const rrBox: BoxOverlay[] = [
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
    const drBox: BoxOverlay[] = [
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

  it("renderLivePriceLine draws dashed line connecting last candle to plotWidth with compact beacon dot", () => {
    const { ctx, paths, strokes, arcs, fills } = createMockCtx();
    const theme = getAuroraTheme(true);
    // Price 150 is at 50% height (237 on 474 height)
    renderLivePriceLine(ctx, baseViewport, theme, 150, true, 8, 474);

    expect(strokes[0]?.color).toBe(theme.bull);
    expect(paths.length).toBe(1);
    expect(paths[0]?.toX).toBe(baseViewport.dimensions.plotWidth);
    expect(arcs.length).toBe(1);
    expect(arcs[0]?.r).toBeCloseTo(2.0, 2);
    expect(fills.some((f) => f.isPath && f.color === theme.bull)).toBe(true);
  });

  it("renderLivePriceLine renders compact price-reactive beacon dot with pulse halo on live ticks", () => {
    const theme = getAuroraTheme(true);

    // 1. Active DOWN pulse on a bullish candle switches dot to bear color, expands core & adds pulse halo ring
    const idleBear = createMockCtx();
    renderLivePriceLine(idleBear.ctx, baseViewport, theme, 150, false, 8, 474);
    expect(idleBear.arcs.length).toBe(1);
    const idleDotR = idleBear.arcs[0]!.r;

    const downTick = createMockCtx();
    renderLivePriceLine(downTick.ctx, baseViewport, theme, 150, true, 8, 474, {
      direction: "down",
      intensity: 1.0,
    });
    expect(downTick.arcs.length).toBe(2); // outer halo + core dot
    const haloR = downTick.arcs[0]!.r;
    const pulseDotR = downTick.arcs[1]!.r;
    expect(pulseDotR).toBeGreaterThan(idleDotR);
    expect(haloR).toBeGreaterThan(pulseDotR);
    expect(downTick.fills.some((f) => f.isPath && f.color === theme.bear)).toBe(true);

    // 2. Active UP pulse on a bearish candle switches dot to bull color
    const upTick = createMockCtx();
    renderLivePriceLine(upTick.ctx, baseViewport, theme, 150, false, 8, 474, {
      direction: "up",
      intensity: 1.0,
    });
    expect(upTick.arcs.length).toBe(2);
    expect(upTick.fills.some((f) => f.isPath && f.color === theme.bull)).toBe(true);

    // 3. Settled tick direction (intensity 0) holds downward bear color without outer halo
    const settledDown = createMockCtx();
    renderLivePriceLine(settledDown.ctx, baseViewport, theme, 150, true, 8, 474, {
      direction: "down",
      intensity: 0,
    });
    expect(settledDown.arcs.length).toBe(1);
    expect(settledDown.fills.some((f) => f.isPath && f.color === theme.bear)).toBe(true);

    // 4. Monochrome paper theme outlines compact dot with theme.background and fills green/red for up/down
    const monoTheme: AuroraTheme = {
      ...getAuroraTheme(false),
      background: "#ffffff",
      livePriceBull: "#111111",
      livePriceBear: "#111111",
    };
    const monoUpCtx = createMockCtx();
    renderLivePriceLine(monoUpCtx.ctx, baseViewport, monoTheme, 150, true, 8, 474);
    expect(monoUpCtx.strokes[1]?.color).toBe("#ffffff");
    expect(monoUpCtx.fills.some((f) => f.isPath && f.color === "#16a34a")).toBe(true);

    const monoDownCtx = createMockCtx();
    renderLivePriceLine(monoDownCtx.ctx, baseViewport, monoTheme, 150, false, 8, 474);
    expect(monoDownCtx.strokes[1]?.color).toBe("#ffffff");
    expect(monoDownCtx.fills.some((f) => f.isPath && f.color === "#dc2626")).toBe(true);
  });

  it("renderBoxes split passes separate fill and overlay rendering", () => {
    const sessionBoxes: BoxOverlay[] = [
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
    const segments: SegmentOverlay[] = [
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

  it("renderBoxes bounds ICT Killzone vertically with a clean 1px box, no top/bottom thick rails, and centered session name", () => {
    const { ctx, texts, fills, strokes } = createMockCtx();
    const kzBox: BoxOverlay = {
      id: "kz-London-1",
      top: 175,
      bottom: 125,
      startBarIndex: 2,
      endBarIndex: 6,
      color: "rgba(239, 68, 68, 0.12)",
      borderColor: "rgba(248, 113, 113, 0.72)",
      labelColor: "#FCA5A5",
      kind: "session",
      subKind: "killzone",
      sessionTag: "London",
    };

    beginLabelFrame();
    renderBoxes(ctx, [kzBox], baseViewport, times, 474);
    flushLabels(ctx, baseViewport.dimensions.plotWidth, 474);

    // Subtle shaded box fill covering High–Low span
    const kzFill = fills.find((f) => f.rect && f.color === "rgba(239, 68, 68, 0.12)");
    expect(kzFill?.rect).toBeDefined();
    expect(kzFill!.rect!.h).toBeCloseTo(237, 0);
    expect(kzFill!.rect!.y).toBeCloseTo(118.5, 0);

    // Single thin 1px outline (strokeRect), NO thick 3px top bar or 2px bottom strip
    expect(strokes.some((s) => s.rect != null)).toBe(true);
    expect(fills.some((f) => f.rect && (f.rect.h === 3 || f.rect.h === 2))).toBe(false);

    // Clean session name anchored above the box top border so candles never slice the label
    const labelText = texts.find((t) => t.text === "London");
    expect(labelText).toBeDefined();
    expect(labelText!.y).toBeLessThan(120);
    expect(labelText!.y).toBeGreaterThan(90);
  });

  it("renderBoxes draws static 50% dashed midline and 50% label inside Killzone boxes while keeping rangeText hover-only", () => {
    const { ctx, texts, fills, paths } = createMockCtx();
    const kzBox: BoxOverlay = {
      id: "kz-NYAM-clean",
      top: 175,
      bottom: 125,
      startBarIndex: 1,
      endBarIndex: 8,
      color: "rgba(16, 185, 129, 0.035)",
      borderColor: "rgba(52, 211, 153, 0.42)",
      labelColor: "#6EE7B7",
      midline: true,
      midlineLabel: "50%",
      midlineColor: "#6EE7B7",
      kind: "session",
      subKind: "killzone",
      sessionTag: "NY AM",
      rangeText: "Δ 62.56 (625.6 pts)",
      compactRangeText: "Δ 62.56",
    };

    beginLabelFrame();
    renderBoxes(ctx, [kzBox], baseViewport, times, 474);
    flushLabels(ctx, baseViewport.dimensions.plotWidth, 474);

    // Draws static 50% horizontal dashed line at exact midpoint (150 -> y≈237)
    expect(
      paths.some((p) => Math.abs(p.fromY - 237) <= 1.5 && Math.abs(p.fromY - p.toY) < 1 && p.toX > p.fromX),
    ).toBe(true);
    expect(texts.some((t) => t.text === "50%")).toBe(true);

    // No thick top/bottom bars
    expect(fills.some((f) => f.rect && (f.rect.h === 3 || f.rect.h === 2))).toBe(false);

    // Shows clean session name positioned above the 50% line; rangeText stays reserved for HUDController hover
    const sessionText = texts.find((t) => t.text === "NY AM");
    expect(sessionText).toBeDefined();
    expect(sessionText!.y).toBeLessThan(237);
    expect(texts.some((t) => t.text.includes("Δ 62.56"))).toBe(false);
  });

  it("renderBoxes keeps 50% dashed line on narrow Killzones without crowding label, and skips static line when midlineVisibility === 'hover'", () => {
    {
      const { ctx, texts, paths } = createMockCtx();
      const narrowKz: BoxOverlay = {
        id: "kz-NYAM-narrow",
        top: 175,
        bottom: 125,
        startBarIndex: 2,
        endBarIndex: 2,
        color: "rgba(16, 185, 129, 0.035)",
        borderColor: "rgba(52, 211, 153, 0.42)",
        labelColor: "#6EE7B7",
        midline: true,
        midlineLabel: "50%",
        midlineColor: "#6EE7B7",
        kind: "session",
        subKind: "killzone",
        sessionTag: "NY AM",
      };

      beginLabelFrame();
      renderBoxes(ctx, [narrowKz], baseViewport, times, 474);
      flushLabels(ctx, baseViewport.dimensions.plotWidth, 474);

      expect(
        paths.some((p) => Math.abs(p.fromY - 237) <= 1.5 && Math.abs(p.fromY - p.toY) < 1 && p.toX > p.fromX),
      ).toBe(true);
      expect(texts.some((t) => t.text === "NY AM")).toBe(true);
      expect(texts.some((t) => t.text === "50%")).toBe(false);
    }

    {
      const { ctx, texts, paths } = createMockCtx();
      const hoverKz: BoxOverlay = {
        id: "kz-NYAM-hover",
        top: 175,
        bottom: 125,
        startBarIndex: 1,
        endBarIndex: 8,
        color: "rgba(16, 185, 129, 0.035)",
        borderColor: "rgba(52, 211, 153, 0.42)",
        labelColor: "#6EE7B7",
        midline: true,
        midlineVisibility: "hover",
        midlineLabel: "50%",
        midlineColor: "#6EE7B7",
        kind: "session",
        subKind: "killzone",
        sessionTag: "NY AM",
      };

      beginLabelFrame();
      renderBoxes(ctx, [hoverKz], baseViewport, times, 474);
      flushLabels(ctx, baseViewport.dimensions.plotWidth, 474);

      expect(paths.some((p) => Math.abs(p.fromY - 237) <= 1.5 && Math.abs(p.fromY - p.toY) < 1)).toBe(false);
      expect(texts.some((t) => t.text === "50%")).toBe(false);
      expect(texts.some((t) => t.text === "NY AM")).toBe(true);
    }
  });

  it("renderBoxes highlights active OB and Breaker Blocks with left accent bar and crisp label", () => {
    const { ctx, texts, fills, strokes } = createMockCtx();
    const obAndBb: BoxOverlay[] = [
      {
        id: "smc-bull-ob-0",
        top: 170,
        bottom: 140,
        startBarIndex: 1,
        endBarIndex: 6,
        color: "rgba(16, 185, 129, 0.24)",
        borderColor: "rgba(52, 211, 153, 0.9)",
        label: "+OB (Cầu)",
        labelColor: "#6EE7B7",
        kind: "ob",
      },
      {
        id: "smc-bull-bb-0",
        top: 190,
        bottom: 175,
        startBarIndex: 2,
        endBarIndex: 7,
        color: "rgba(56, 189, 248, 0.22)",
        borderColor: "rgba(56, 189, 248, 0.9)",
        borderStyle: "dashed",
        dashed: true,
        label: "+BB (Đỡ)",
        labelColor: "#7DD3FC",
        kind: "breaker",
      },
    ];

    renderBoxes(ctx, obAndBb, baseViewport, times, 474);

    // Left-edge 3px solid bar rendered ONLY for Order Block (Breaker uses open dashed rails + split corner brackets)
    const accentBars = fills.filter((f) => f.rect && f.rect.w === 3);
    expect(accentBars.length).toBe(1);

    // Breaker Block is NOT dimmed as mitigated: retains bright labelColor and open dashed rail strokes
    const obText = texts.find((t) => t.text === "+OB (Cầu)");
    const bbText = texts.find((t) => t.text === "+BB (Đỡ)");
    expect(obText?.color).toBe("#6EE7B7");
    expect(bbText?.color).toBe("#7DD3FC");
    expect(strokes.some((s) => s.color === "rgba(56, 189, 248, 0.9)" && s.isPath)).toBe(true);
  });

  it("renderBoxes draws OB/BB box across candles up to endTime with right-aligned label and no 50% MT text clutter", () => {
    const { ctx, texts, fills, strokes } = createMockCtx();
    const obToCurrent: BoxOverlay = {
      id: "smc-bear-ob-0",
      top: 175,
      bottom: 160,
      startBarIndex: 1,
      endBarIndex: 6,
      extendRight: false,
      color: "rgba(244, 63, 94, 0.18)",
      borderColor: "rgba(251, 113, 133, 0.9)",
      label: "-OB (Cung)",
      labelColor: "#FDA4AF",
      midline: true,
      midlineLabel: "50% MT",
      kind: "ob",
      direction: "bear",
    };

    renderBoxes(ctx, [obToCurrent], baseViewport, times, 474);

    // Box fills and outlines span from startBarIndex (1 -> 73.5px) to endBarIndex (6 -> 441px)
    const boxFill = fills.find((f) => f.rect && f.color === "rgba(244, 63, 94, 0.18)");
    expect(boxFill?.rect).toBeDefined();
    expect(boxFill!.rect!.x).toBeCloseTo(73.5, 0);
    expect(boxFill!.rect!.w).toBeCloseTo(367.5, 0);
    expect(strokes.some((s) => s.rect != null)).toBe(true);

    // No "50% MT" text clutter over candles
    expect(texts.some((t) => t.text === "50% MT")).toBe(false);

    // Label sits right-aligned near the end of the box (away from origin candle at 73.5px)
    const label = texts.find((t) => t.text === "-OB (Cung)");
    expect(label).toBeDefined();
    expect(label!.x).toBeGreaterThan(250);
    expect(label!.x).toBeLessThan(441);
  });

  it("renderBoxes renders subtle feathered pivot_zone across fill and overlay passes without clutter", () => {
    const pivotZoneBox: BoxOverlay = {
      id: "pp-zone-0-400000",
      top: 172,
      bottom: 162,
      startBarIndex: 1,
      endBarIndex: 8,
      color: "rgba(251, 191, 36, 0.08)",
      borderColor: "rgba(251, 191, 36, 0.45)",
      borderWidth: 1,
      midline: true,
      midlineColor: "rgba(251, 191, 36, 0.35)",
      kind: "pivot_zone",
      glowIntensity: 0.85,
      confluenceCount: 4,
      periodCount: 3,
    };

    const fillPass = createMockCtx();
    renderBoxes(fillPass.ctx, [pivotZoneBox], baseViewport, times, 474, "fill");
    expect(fillPass.fills.some((f) => f.rect != null)).toBe(true);
    expect(fillPass.strokes.length).toBe(0);

    const overlayPass = createMockCtx();
    renderBoxes(overlayPass.ctx, [pivotZoneBox], baseViewport, times, 474, "overlay");
    // Only the single subtle centerline stroke (no top/bottom box border clutter or floating pills)
    expect(overlayPass.strokes.length).toBe(1);
    expect(overlayPass.texts.length).toBe(0);
  });

  it("renderBoxes highlights near OB and dims distant OB without dark badge plate", () => {
    const nearOb: BoxOverlay = {
      id: "smc-bull-ob-near",
      top: 172,
      bottom: 162,
      startBarIndex: 1,
      endBarIndex: 8,
      color: "rgba(16, 185, 129, 0.18)",
      borderColor: "rgba(52, 211, 153, 0.9)",
      label: "+OB (Cầu)",
      labelColor: "#6EE7B7",
      glassStyle: true,
      kind: "ob",
      direction: "bull",
      proximity: 1,
    };
    const farOb: BoxOverlay = {
      ...nearOb,
      id: "smc-bear-ob-far",
      top: 192,
      bottom: 182,
      label: "-OB (Cung)",
      proximity: 0,
    };

    const nearCtx = createMockCtx();
    renderBoxes(nearCtx.ctx, [nearOb], baseViewport, times, 474);
    const farCtx = createMockCtx();
    renderBoxes(farCtx.ctx, [farOb], baseViewport, times, 474);

    // Near OB renders dark badge plate + dot, far OB omits plate to keep chart clean
    expect(nearCtx.fills.length).toBeGreaterThan(farCtx.fills.length);
    expect(nearCtx.texts.some((t) => t.text === "+OB (Cầu)")).toBe(true);
    expect(farCtx.texts.some((t) => t.text === "-OB (Cung)")).toBe(true);
  });

  it("renderBoxes applies diagonal hatch only when glass OB proximity >= 0.65", () => {
    const midOb: BoxOverlay = {
      id: "smc-bull-ob-mid",
      top: 175,
      bottom: 155,
      startBarIndex: 1,
      endBarIndex: 8,
      color: "rgba(16, 185, 129, 0.18)",
      borderColor: "rgba(52, 211, 153, 0.9)",
      glassStyle: true,
      kind: "ob",
      direction: "bull",
      proximity: 0.5,
    };
    const hotOb: BoxOverlay = {
      ...midOb,
      id: "smc-bull-ob-hot",
      proximity: 0.65,
    };

    const midCtx = createMockCtx();
    renderBoxes(midCtx.ctx, [midOb], baseViewport, times, 474);
    const hotCtx = createMockCtx();
    renderBoxes(hotCtx.ctx, [hotOb], baseViewport, times, 474);

    // At prox=0.65, diagonal hatch adds an extra path stroke compared to prox=0.50
    expect(hotCtx.strokes.length).toBe(midCtx.strokes.length + 1);
  });

  it("switches to line chart LOD only when candleSpacing drops below threshold", () => {
    expect(shouldRenderZoomedOutLineChart(LINE_CHART_LOD_SPACING_PX - 0.5)).toBe(true);
    expect(shouldRenderZoomedOutLineChart(1.2)).toBe(true);
    expect(shouldRenderZoomedOutLineChart(LINE_CHART_LOD_SPACING_PX)).toBe(false);
    expect(shouldRenderZoomedOutLineChart(4.5)).toBe(false);
    expect(shouldRenderZoomedOutLineChart(0)).toBe(false);
    expect(shouldRenderZoomedOutLineChart(Number.NaN)).toBe(false);
  });

  it("renderZoomedOutLineChart renders close polyline, area fill, and preserves extrema when downsampling", () => {
    const theme = getAuroraTheme("dark");

    // 1. Direct path (few bars, no decimation)
    const count = 8;
    const data = new Float32Array(count * 8);
    for (let i = 0; i < count; i++) {
      data[i * 8] = i;
      data[i * 8 + 1] = 1000 + i * 60;
      data[i * 8 + 2] = 120 + i * 2;
      data[i * 8 + 3] = 125 + i * 2;
      data[i * 8 + 4] = 115 + i * 2;
      data[i * 8 + 5] = 120 + i * 3;
    }

    const directMock = createMockCtx();
    renderZoomedOutLineChart(directMock.ctx, data, count, baseViewport, theme, 474);
    expect(directMock.strokes.length).toBe(1);
    expect(directMock.fills.length).toBe(2);
    // Crisp live endpoint dot
    expect(directMock.arcs.length).toBe(1);

    // 2. High-density zoomed-out path (3000 bars across 735px => visibleCount > plotWidth * 2)
    const denseCount = 3000;
    const denseData = new Float32Array(denseCount * 8);
    for (let i = 0; i < denseCount; i++) {
      denseData[i * 8] = i;
      denseData[i * 8 + 1] = 1000 + i * 60;
      denseData[i * 8 + 2] = 150;
      denseData[i * 8 + 3] = 160;
      denseData[i * 8 + 4] = 140;
      // Inject alternating spikes so decimation must preserve both peaks and troughs
      denseData[i * 8 + 5] = i % 2 === 0 ? 175 : 125;
    }
    const zoomedOutViewport: ViewportState = {
      ...baseViewport,
      logicalRange: { from: 0, to: denseCount - 1 },
    };

    const denseMock = createMockCtx();
    renderZoomedOutLineChart(denseMock.ctx, denseData, denseCount, zoomedOutViewport, theme, 474);
    expect(denseMock.strokes.length).toBe(1);
    expect(denseMock.fills.length).toBe(2);
    expect(denseMock.paths.length).toBeGreaterThan(100);
    // Ensure downsampled vertices still cover both spike extremes (y for 175 and y for 125)
    const ys = denseMock.paths.map((p) => p.toY);
    expect(Math.min(...ys)).toBeLessThan(150);
    expect(Math.max(...ys)).toBeGreaterThan(300);
  });

  it("separates analysis and position labels into two right-margin columns and suppresses hover-only segment labels", () => {
    const { ctx, texts } = createMockCtx();
    const theme = getAuroraTheme(true);
    const wideMarginViewport: ViewportState = {
      ...baseViewport,
      logicalRange: { from: 0, to: 15 },
      dimensions: {
        ...baseViewport.dimensions,
        width: 1000,
        plotWidth: 935,
      },
    };
    const segments: SegmentOverlay[] = [
      {
        id: "htf-pwl",
        x1: 2,
        y1: 150,
        x2: 14,
        y2: 150,
        color: "#2563EB",
        lineStyle: "dashed",
        extend: "right",
        label: "PWL 150.00",
        labelPosition: "right",
        labelLane: "analysis",
        kind: "ray",
      },
      {
        id: "pos-ray-1",
        x1: 5,
        y1: 150,
        x2: 9,
        y2: 150,
        color: "#10b981",
        lineStyle: "dashed",
        extend: "right",
        label: "BUY 0.10L",
        labelPosition: "right",
        labelLane: "position",
        kind: "ray",
      },
      {
        id: "hist-seg-1",
        x1: 2,
        y1: 130,
        x2: 6,
        y2: 165,
        color: "#10b981",
        label: "+$42.50",
        labelVisibility: "hover",
        kind: "custom",
      },
    ];

    beginLabelFrame();
    renderSegments(ctx, segments, wideMarginViewport, times, 474, theme);
    flushLabels(ctx, wideMarginViewport.dimensions.plotWidth, 474);

    const pwlText = texts.find((t) => t.text === "PWL 150.00");
    const posText = texts.find((t) => t.text === "BUY 0.10L");
    expect(pwlText).toBeDefined();
    expect(posText).toBeDefined();
    // Position label sits in far-right column; analysis label sits to its left
    expect(posText!.x).toBeGreaterThan(pwlText!.x + 40);
    // Hover-only history label is omitted from static render
    expect(texts.some((t) => t.text === "+$42.50")).toBe(false);
  });

  it("places live OB/BB compactLabel into the right-margin analysis rail when right margin is wide", () => {
    const { ctx, texts } = createMockCtx();
    const wideMarginViewport: ViewportState = {
      ...baseViewport,
      logicalRange: { from: 0, to: 15 },
      dimensions: {
        ...baseViewport.dimensions,
        width: 1000,
        plotWidth: 935,
      },
    };
    const liveBb: BoxOverlay = {
      id: "smc-bear-bb-0",
      top: 170,
      bottom: 140,
      startBarIndex: 2,
      endBarIndex: 13,
      color: "rgba(245, 158, 11, 0.08)",
      borderColor: "rgba(251, 191, 36, 0.88)",
      label: "-BB (Resist)",
      compactLabel: "-BB",
      labelColor: "#FCD34D",
      kind: "breaker",
      direction: "bear",
    };

    beginLabelFrame();
    renderBoxes(ctx, [liveBb], wideMarginViewport, times, 474, "overlay", {
      reservePositionLane: true,
    });
    flushLabels(ctx, wideMarginViewport.dimensions.plotWidth, 474);

    const railLabel = texts.find((t) => t.text === "-BB");
    expect(railLabel).toBeDefined();
    // Placed right of last candle (logical 9 -> x = 9/15 * 935 = 561) and left of position reserve
    expect(railLabel!.x).toBeGreaterThan(561);
    expect(railLabel!.x).toBeLessThan(935 - 138);
  });

  it("prioritizes non-pos-prefixed labelLane='position' rays and pins circle endpoints inside plot", () => {
    const { ctx, texts, arcs } = createMockCtx();
    const theme = getAuroraTheme(true);
    const segments: SegmentOverlay[] = [
      {
        id: "signal-htf-pdh",
        x1: 2,
        y1: 150,
        x2: 9,
        y2: 150,
        color: "#D97706",
        lineStyle: "dashed",
        extend: "right",
        label: "PDH • 150.00",
        labelPosition: "right",
        labelLane: "analysis",
        kind: "ray",
      },
      {
        id: "signal-exec-entry",
        x1: 5,
        y1: 150,
        x2: 8,
        y2: 150,
        color: "#3b82f6",
        lineStyle: "solid",
        endpoint: "circle",
        extend: "right",
        label: "Entry • 150.00",
        labelPosition: "right",
        labelLane: "position",
        kind: "ray",
      },
    ];

    beginLabelFrame();
    renderSegments(ctx, segments, baseViewport, times, 474, theme);
    flushLabels(ctx, baseViewport.dimensions.plotWidth, 474);

    // Circle endpoint stays anchored at x2 (logical 8 -> 8/10 * 735 = 588), not extended past plotWidth
    expect(arcs.length).toBe(1);
    expect(arcs[0]!.x).toBeCloseTo(588, 1);

    // Position-lane ray wins collision over analysis-lane ray even when listed second
    expect(texts.some((t) => t.text === "Entry")).toBe(true);
    expect(texts.some((t) => t.text === "PDH")).toBe(false);
  });

  it("culls off-screen horizontal kind='ray' levels vertically instead of clamping them into the visible plot", () => {
    const { ctx, texts, strokes } = createMockCtx();
    const theme = getAuroraTheme(true);
    const segments: SegmentOverlay[] = [
      {
        id: "htf-pwh-offscreen",
        x1: 5,
        y1: 260, // well above priceRange.max (200) -> negative screen Y
        x2: 9,
        y2: 260,
        color: "#2563EB",
        lineStyle: "dashed",
        extend: "right",
        label: "PWH 260.00",
        labelPosition: "right",
        labelLane: "analysis",
        kind: "ray",
      },
      {
        id: "htf-pwl-offscreen",
        x1: 5,
        y1: 40, // well below priceRange.min (100) -> screen Y > mainPlotHeight
        x2: 9,
        y2: 40,
        color: "#2563EB",
        lineStyle: "dashed",
        extend: "right",
        label: "PWL 40.00",
        labelPosition: "right",
        labelLane: "analysis",
        kind: "ray",
      },
      {
        id: "pp-r1-visible",
        x1: 2,
        y1: 195,
        x2: 9,
        y2: 195,
        color: "#0077FF",
        lineStyle: "solid",
        extend: "right",
        label: "R1 195.00",
        labelPosition: "right",
        labelLane: "analysis",
        kind: "custom",
      },
    ];

    beginLabelFrame();
    renderSegments(ctx, segments, baseViewport, times, 474, theme);
    flushLabels(ctx, baseViewport.dimensions.plotWidth, 474);

    expect(texts.some((t) => t.text === "PWH 260.00")).toBe(false);
    expect(texts.some((t) => t.text === "PWL 40.00")).toBe(false);
    expect(texts.some((t) => t.text === "R1 195.00")).toBe(true);
    expect(strokes.length).toBe(1);
  });

  it("clips distant analysis rays (proximity < 0.38) to the right margin and omits dark pill plate", () => {
    const { ctx, texts, paths, fills } = createMockCtx();
    const theme = getAuroraTheme(true);
    const wideMarginViewport: ViewportState = {
      ...baseViewport,
      logicalRange: { from: 0, to: 15 },
      dimensions: { ...baseViewport.dimensions, width: 1000, plotWidth: 935 },
    };
    // last candle is logical 9 => x = 9/15 * 935 = 561
    const farRay: SegmentOverlay = {
      id: "pp-far-S1",
      x1: 1, // would start at x=62 across candles without clipping
      y1: 120,
      x2: 10,
      y2: 120,
      color: "#FF1100",
      lineStyle: "solid",
      extend: "right",
      proximity: 0.2,
      label: "S1 120.00",
      labelPosition: "right",
      labelLane: "analysis",
      glassBorderColor: "rgba(255, 255, 255, 0.12)",
      kind: "custom",
    };

    beginLabelFrame();
    renderSegments(ctx, [farRay], wideMarginViewport, times, 474, theme);
    flushLabels(ctx, wideMarginViewport.dimensions.plotWidth, 474);

    expect(texts.some((t) => t.text === "S1 120.00")).toBe(true);
    expect(paths.length).toBe(1);
    // Clipped to right margin (> lastCandleX = 561), never slicing across candles
    expect(paths[0]!.fromX).toBeGreaterThan(561);
    // Frameless dimmed label: no background pill fill
    expect(fills.length).toBe(0);
  });

  it("selectVisibleMarkers collapses crowded history markers while preserving higher-priority sweeps and positions", () => {
    const markers = [
      // 5 closed history markers stacked on bar 4 & bar 5 (same aboveBar slot)
      { time: 1240, position: "aboveBar" as const, color: "#ec4899", shape: "arrowDown" as const, kind: "history" as const, priority: 30 },
      { time: 1240, position: "aboveBar" as const, color: "#10b981", shape: "circle" as const, kind: "history" as const, priority: 20 },
      { time: 1240, position: "aboveBar" as const, color: "#f43f5e", shape: "square" as const, kind: "history" as const, priority: 20 },
      { time: 1240, position: "aboveBar" as const, color: "#FB7185", shape: "arrowDown" as const, text: "⚡ BSL", kind: "sweep" as const, priority: 80 },
      // Open position on bar 7
      { time: 1420, position: "belowBar" as const, color: "#10b981", shape: "arrowUp" as const, kind: "position" as const, priority: 90 },
    ];

    const slots = selectVisibleMarkers(markers, baseViewport, times, 474, null);
    // Bar 4 collapses to the sweep marker with clusterCount >= 1; bar 7 keeps position marker
    expect(slots.some((s) => s.marker.kind === "sweep" && s.marker.text === "⚡ BSL")).toBe(true);
    expect(slots.some((s) => s.marker.kind === "position")).toBe(true);
    expect(slots.length).toBe(2);
  });

  it("selectVisibleMarkers suppresses unlabeled history confetti in zoomed-out line chart LOD (<2.6px/bar)", () => {
    const zoomedOutVp: ViewportState = {
      ...baseViewport,
      logicalRange: { from: 0, to: 600 }, // 735 / 600 = 1.225px < 2.6px
    };
    const markers = [
      { time: 1240, position: "aboveBar" as const, color: "#ec4899", shape: "arrowDown" as const, kind: "history" as const, priority: 30 },
      { time: 1300, position: "aboveBar" as const, color: "#FB7185", shape: "arrowDown" as const, text: "⚡ BSL", kind: "sweep" as const, priority: 80 },
      { time: 1360, position: "belowBar" as const, color: "#10b981", shape: "arrowUp" as const, kind: "position" as const, priority: 90 },
    ];

    const slots = selectVisibleMarkers(markers, zoomedOutVp, times, 474, null);
    expect(slots.some((s) => s.marker.kind === "history")).toBe(false);
    expect(slots.some((s) => s.marker.kind === "sweep")).toBe(true);
    expect(slots.some((s) => s.marker.kind === "position")).toBe(true);
  });

  it("renderMarkers draws subtle outer halo ring when multiple history markers collapse into one slot", () => {
    const { ctx, arcs, texts } = createMockCtx();
    const theme = getAuroraTheme(true);
    const markers = [
      { time: 1240, position: "aboveBar" as const, color: "#ec4899", shape: "circle" as const, kind: "history" as const, priority: 30 },
      { time: 1240, position: "aboveBar" as const, color: "#10b981", shape: "circle" as const, kind: "history" as const, priority: 20 },
      { time: 1360, position: "aboveBar" as const, color: "#FB7185", shape: "arrowDown" as const, text: "⚡ BSL", kind: "sweep" as const, priority: 80 },
    ];

    beginLabelFrame();
    renderMarkers(ctx, markers, baseViewport, times, 474, null, theme);
    flushLabels(ctx, baseViewport.dimensions.plotWidth, 474);

    // One collapsed history circle (r = 3.2 * 0.82) + outer cluster halo (r = 5.5)
    expect(arcs.some((a) => Math.abs(a.r - 5.5) < 0.01)).toBe(true);
    expect(texts.some((t) => t.text === "⚡ BSL")).toBe(true);
  });

  it("renderBoxes renders Killzone displayMode='ribbon' as top timeline ribbon without full-box fill or 50% text", () => {
    const fillCtx = createMockCtx();
    const overlayCtx = createMockCtx();
    const ribbonKz: BoxOverlay = {
      id: "kz-london-ribbon",
      top: 175,
      bottom: 130,
      startBarIndex: 2,
      endBarIndex: 6,
      color: "rgba(239, 68, 68, 0.035)",
      borderColor: "rgba(248, 113, 113, 0.42)",
      label: "London · Δ 45.00",
      labelColor: "#FCA5A5",
      midline: true,
      midlineLabel: "50%",
      kind: "session",
      subKind: "killzone",
      displayMode: "ribbon",
      sessionTag: "London",
    };

    renderBoxes(fillCtx.ctx, [ribbonKz], baseViewport, times, 474, "fill");
    expect(fillCtx.fills.length).toBe(0);

    beginLabelFrame();
    renderBoxes(overlayCtx.ctx, [ribbonKz], baseViewport, times, 474, "overlay");
    flushLabels(overlayCtx.ctx, baseViewport.dimensions.plotWidth, 474);

    // 3px top bar at y=2 + label plate, and NO 50% midline text
    expect(overlayCtx.fills.some((f) => f.rect && f.rect.y === 2 && f.rect.h === 3)).toBe(true);
    expect(overlayCtx.texts.some((t) => t.text === "London")).toBe(true);
    expect(overlayCtx.texts.some((t) => t.text === "50%")).toBe(false);
  });

  it("renderBoxes skips 50% MT midline stroke when OB midlineVisibility === 'hover'", () => {
    const { ctx, paths } = createMockCtx();
    const obHoverMid: BoxOverlay = {
      id: "smc-ob-hover-mid",
      top: 170,
      bottom: 140,
      startBarIndex: 1,
      endBarIndex: 6,
      color: "rgba(16, 185, 129, 0.065)",
      borderColor: "rgba(52, 211, 153, 0.68)",
      label: "+OB (Demand)",
      midline: true,
      midlineVisibility: "hover",
      midlineLabel: "50% MT",
      glassStyle: true,
      kind: "ob",
      direction: "bull",
    };

    renderBoxes(ctx, [obHoverMid], baseViewport, times, 474);
    // Only distal (bottom=140 -> y=284.4) and proximal (top=170 -> y=142.2) lines drawn; 50% (155 -> y=213.3) omitted
    const midY = 474 - ((155 - 100) / 100) * 474;
    expect(paths.some((p) => Math.abs(p.fromY - midY) < 2)).toBe(false);
  });

  it("clusterRightRailAnalysisSegments merges rays < 24px apart vertically and renderSegments renders compact pill + overflow ticks", () => {
    const { ctx, texts, paths } = createMockCtx();
    const theme = getAuroraTheme(true);
    const segments: SegmentOverlay[] = [
      {
        id: "pp-cur-R1",
        x1: 1,
        y1: 170, // ~142px from top
        x2: 9,
        y2: 170,
        color: "#60A5FA",
        lineStyle: "solid",
        extend: "right",
        label: "R1 170.00",
        compactLabel: "R1",
        labelPosition: "right",
        labelLane: "analysis",
        kind: "custom",
      },
      {
        id: "liq-bsl-eqh",
        x1: 2,
        y1: 168, // ~152px from top (< 24px gap from R1)
        x2: 9,
        y2: 168,
        color: "#F59E0B",
        lineStyle: "dashed",
        extend: "right",
        label: "BSL EQH 168.00",
        compactLabel: "BSL EQH",
        labelPosition: "right",
        labelLane: "analysis",
        kind: "liquidity",
      },
      {
        id: "htf-pwl-overflow",
        x1: 2,
        y1: 120,
        x2: 9,
        y2: 120,
        color: "#60A5FA",
        lineStyle: "dashed",
        extend: "right",
        label: "PWL 120.00",
        compactLabel: "PWL",
        labelPosition: "right",
        labelLane: "analysis",
        labelVisibility: "hover",
        priceScaleTick: true,
        kind: "ray",
      },
    ];

    const clusterRes = clusterRightRailAnalysisSegments(
      [
        { index: 0, y: 142.2, seg: segments[0]! },
        { index: 1, y: 151.7, seg: segments[1]! },
      ],
      24,
    );
    expect(clusterRes.labelOverrides.get(1)).toBe("BSL EQH / R1");
    expect(clusterRes.suppressedIndices.has(0)).toBe(true);

    beginLabelFrame();
    renderSegments(ctx, segments, baseViewport, times, 474, theme);
    flushLabels(ctx, baseViewport.dimensions.plotWidth, 474);

    // Combined compact pill shown once; suppressed secondary pill & hover-only PWL pill omitted
    expect(texts.some((t) => t.text === "BSL EQH / R1")).toBe(true);
    expect(texts.some((t) => t.text === "R1")).toBe(false);
    expect(texts.some((t) => t.text === "PWL")).toBe(false);

    // Overflow PWL drew a 6px right-edge price-scale tick
    const plotW = baseViewport.dimensions.plotWidth;
    expect(paths.some((p) => p.fromX === plotW - 6 && p.toX === plotW)).toBe(true);
  });

  it("renderSegments selects legible prefix text color from pill background luminance regardless of theme.isDark", () => {
    const { ctx, texts } = createMockCtx();
    const lightTheme = getAuroraTheme(false);
    const segments: SegmentOverlay[] = [
      {
        id: "seg-dark-pill",
        x1: 2,
        y1: 165,
        x2: 9,
        y2: 165,
        color: "#cbd5e1",
        lineStyle: "dashed",
        extend: "right",
        label: "Entry End • 3600.57",
        labelPosition: "right",
        labelColor: "#cbd5e1",
        labelBgColor: "rgba(15, 23, 42, 0.84)",
        labelLane: "position",
        kind: "ray",
      },
      {
        id: "seg-light-pill",
        x1: 2,
        y1: 140,
        x2: 9,
        y2: 140,
        color: "#b91c1c",
        lineStyle: "solid",
        extend: "right",
        label: "SL HIT • 3588.94",
        labelPosition: "right",
        labelColor: "#b91c1c",
        labelBgColor: "rgba(255, 241, 242, 0.95)",
        labelLane: "position",
        kind: "ray",
      },
    ];

    beginLabelFrame();
    renderSegments(ctx, segments, baseViewport, times, 474, lightTheme);
    flushLabels(ctx, baseViewport.dimensions.plotWidth, 474);

    expect(texts.find((t) => t.text === "Entry End")?.color).toBe("#e2e8f0");
    expect(texts.find((t) => t.text === "SL HIT")?.color).toBe("#1e293b");
  });

  it("places right-extended zero-width signal position rays in the far-right position rail", () => {
    const { ctx, texts } = createMockCtx();
    const theme = getAuroraTheme(false);
    const wideMarginViewport: ViewportState = {
      ...baseViewport,
      logicalRange: { from: 0, to: 15 },
      dimensions: {
        ...baseViewport.dimensions,
        width: 1000,
        plotWidth: 935,
      },
    };
    const segments: SegmentOverlay[] = [
      {
        id: "signal-exec-entry",
        x1: 8,
        y1: 150,
        x2: 8,
        y2: 150,
        color: "rgba(100, 116, 139, 0.65)",
        lineStyle: "dashed",
        endpoint: "circle",
        extend: "right",
        label: "Entry End • 150.00",
        labelPosition: "right",
        labelColor: "#475569",
        labelBgColor: "rgba(248, 250, 252, 0.94)",
        labelLane: "position",
        kind: "ray",
      },
    ];

    beginLabelFrame();
    renderSegments(ctx, segments, wideMarginViewport, times, 474, theme);
    flushLabels(ctx, wideMarginViewport.dimensions.plotWidth, 474);

    const entryPrefix = texts.find((t) => t.text === "Entry End");
    expect(entryPrefix).toBeDefined();
    expect(entryPrefix!.x).toBeGreaterThan(935 - 138);
  });

  it("renderBoxes renders riskReward in light mode with dark R:R text and clears the position lane", () => {
    const { ctx, texts } = createMockCtx();
    const wideMarginViewport: ViewportState = {
      ...baseViewport,
      logicalRange: { from: 0, to: 15 },
      dimensions: {
        ...baseViewport.dimensions,
        width: 1000,
        plotWidth: 935,
      },
    };
    const rrBox: BoxOverlay[] = [
      {
        id: "signal-risk-reward",
        top: 180,
        bottom: 130,
        startBarIndex: 5,
        extendRight: true,
        color: "transparent",
        kind: "risk_reward",
        riskReward: {
          entry: 150,
          target: 180,
          stop: 135,
          ratio: 2.0,
        },
      },
    ];

    beginLabelFrame();
    renderBoxes(ctx, rrBox, wideMarginViewport, times, 474, "overlay", {
      isDark: false,
      reservePositionLane: true,
    });
    flushLabels(ctx, wideMarginViewport.dimensions.plotWidth, 474);

    const rrLabel = texts.find((t) => t.text.includes("R:R 1:2.00"));
    expect(rrLabel).toBeDefined();
    expect(rrLabel!.color).toBe("#0f172a");
    expect(rrLabel!.x).toBeLessThan(935 - 138);
  });

  it("renderBoxes renders dealing_range label with light pill surface instead of dark charcoal in light mode", () => {
    const { ctx, fills, texts } = createMockCtx();
    const drBox: BoxOverlay[] = [
      {
        id: "signal-dealing-range",
        top: 180,
        bottom: 120,
        startBarIndex: 2,
        endBarIndex: 10,
        color: "rgba(100, 116, 139, 0.03)",
        borderColor: "rgba(100, 116, 139, 0.28)",
        borderStyle: "dotted",
        label: "Dealing Range (H4)",
        labelColor: "rgba(71, 85, 105, 0.92)",
        kind: "dealing_range",
      },
    ];

    beginLabelFrame();
    renderBoxes(ctx, drBox, baseViewport, times, 474, "overlay", { isDark: false });
    flushLabels(ctx, baseViewport.dimensions.plotWidth, 474);

    expect(texts.some((t) => t.text === "Dealing Range (H4)")).toBe(true);
    expect(fills.some((f) => f.color === "rgba(10, 12, 16, 0.74)")).toBe(false);
    expect(fills.some((f) => f.color === "rgba(255, 255, 255, 0.90)")).toBe(true);
  });

  it("renderSegments places historical pivot inlineTag cleanly above the line and draws vertical period separators", () => {
    const { ctx, strokes, paths, texts } = createMockCtx();
    const theme = getAuroraTheme(false);
    const pivotY = 474 / 2; // price 150 within [100, 200]
    const segments: SegmentOverlay[] = [
      {
        id: "pp-2026-11-28-P",
        x1: 2,
        x2: 8,
        y1: 150,
        y2: 150,
        color: "#EA580C",
        lineWidth: 1,
        lineStyle: "solid",
        opacity: 0.52,
        fadeStart: false,
        inlineTag: "P",
        labelColor: "#EA580C",
        kind: "custom",
      },
      {
        id: "pp-2026-11-28-sep",
        x1: 2,
        x2: 2,
        y1: 120,
        y2: 180,
        color: "rgba(100, 116, 139, 0.32)",
        lineWidth: 1,
        lineStyle: "dashed",
        opacity: 0.45,
        fadeStart: false,
        kind: "vertical",
      },
    ];

    beginLabelFrame();
    renderSegments(ctx, segments, baseViewport, times, 474, theme);
    flushLabels(ctx, baseViewport.dimensions.plotWidth, 474);

    const pTag = texts.find((t) => t.text === "P");
    expect(pTag).toBeDefined();
    expect(pTag!.y).toBeLessThan(pivotY);
    expect(paths.some((p) => p.fromX === p.toX && Math.abs(p.toY - p.fromY) > 50)).toBe(true);
    expect(strokes.some((s) => s.color === "rgba(100, 116, 139, 0.32)")).toBe(true);
  });

  it("renderSegments draws non-extended current pivot label right past candle close x2 instead of far-right rail", () => {
    const { ctx, texts } = createMockCtx();
    const theme = getAuroraTheme(false);
    const wideMarginViewport: ViewportState = {
      ...baseViewport,
      logicalRange: { from: 0, to: 20 },
      dimensions: {
        ...baseViewport.dimensions,
        width: 1000,
        plotWidth: 935,
      },
    };
    const x2Screen = (10 / 20) * 935; // logical x2 = 10 -> 467.5px
    const segments: SegmentOverlay[] = [
      {
        id: "pp-2026-12-05-R4",
        x1: 5,
        x2: 10,
        y1: 160,
        y2: 160,
        color: "#4F46E5",
        lineWidth: 1,
        lineStyle: "solid",
        opacity: 0.56,
        fadeStart: false,
        label: "R4 160.00",
        compactLabel: "R4",
        labelPosition: "right",
        labelLane: "inline",
        labelColor: "#4F46E5",
        kind: "custom",
      },
    ];

    beginLabelFrame();
    renderSegments(ctx, segments, wideMarginViewport, times, 474, theme);
    flushLabels(ctx, wideMarginViewport.dimensions.plotWidth, 474);

    const r4Label = texts.find((t) => t.text === "R4 160.00");
    expect(r4Label).toBeDefined();
    expect(r4Label!.x).toBeGreaterThanOrEqual(x2Screen + 6);
    expect(r4Label!.x).toBeLessThan(x2Screen + 40);
  });

  it("keeps distant analysis rail labels and dealing_range internal levels legible with light pill surfaces in light mode", () => {
    const { ctx, fills, texts } = createMockCtx();
    const lightTheme = getAuroraTheme(false);
    const wideMarginViewport: ViewportState = {
      ...baseViewport,
      logicalRange: { from: 0, to: 15 },
      dimensions: { ...baseViewport.dimensions, width: 1000, plotWidth: 935 },
    };
    const drBox: BoxOverlay[] = [
      {
        id: "signal-dealing-range",
        top: 190,
        bottom: 110,
        startBarIndex: 1,
        endBarIndex: 8,
        color: "rgba(100, 116, 139, 0.04)",
        borderColor: "rgba(71, 85, 105, 0.45)",
        kind: "dealing_range",
        internalLevels: [{ ratio: 0.618, label: "0.618 OTE", color: "#92400e", dashed: true }],
      },
    ];
    const farRay: SegmentOverlay = {
      id: "signal-liq-bsl",
      x1: 1,
      y1: 185,
      x2: 10,
      y2: 185,
      color: "#be123c",
      lineStyle: "dashed",
      extend: "right",
      proximity: 0.2,
      label: "BSL • 185.00",
      labelColor: "#be123c",
      labelBgColor: "rgba(255, 255, 255, 0.96)",
      labelPosition: "right",
      labelLane: "analysis",
      kind: "liquidity",
    };

    const fvgBox: BoxOverlay = {
      id: "signal-poi-fvg",
      top: 170,
      bottom: 140,
      startBarIndex: 2,
      endBarIndex: 10,
      color: "rgba(16, 185, 129, 0.10)",
      borderColor: "rgba(5, 150, 105, 0.65)",
      label: "Bull FVG",
      labelColor: "#065f46",
      labelBgColor: "rgba(255, 255, 255, 0.92)",
      midline: true,
      midlineLabel: "CE 50%",
      midlineColor: "rgba(5, 150, 105, 0.48)",
      glassStyle: true,
      kind: "fvg",
      direction: "bull",
    };

    beginLabelFrame();
    renderBoxes(ctx, [...drBox, fvgBox], wideMarginViewport, times, 474, "overlay", { isDark: false });
    renderSegments(ctx, [farRay], wideMarginViewport, times, 474, lightTheme);
    flushLabels(ctx, wideMarginViewport.dimensions.plotWidth, 474);

    expect(texts.some((t) => t.text === "0.618 OTE" && t.color === "#92400e")).toBe(true);
    expect(texts.some((t) => t.text === "CE 50%" && t.color === "#065f46")).toBe(true);
    expect(fills.some((f) => f.color === "rgba(255, 255, 255, 0.88)")).toBe(true);
    expect(fills.some((f) => f.color === "rgba(255, 255, 255, 0.96)")).toBe(true);
    expect(texts.some((t) => t.text === "BSL")).toBe(true);
  });

  it("shifts left-edge box, segment, and level labels cleanly by leftInset when drawing rail is expanded", () => {
    const { ctx, texts } = createMockCtx();
    const times = new Float64Array(11);
    for (let i = 0; i <= 10; i++) times[i] = 1000 + i * 60;
    const lightTheme = getAuroraTheme(false);

    const boxSpanningLeft: BoxOverlay = {
      id: "zone-left",
      top: 170,
      bottom: 135,
      startBarIndex: -2,
      endBarIndex: 6,
      color: "rgba(56, 189, 248, 0.12)",
      borderColor: "#0284c7",
      label: "Zone Δ 7.17",
      kind: "custom",
    };

    const segLeft: SegmentOverlay = {
      id: "pp-left-S1",
      x1: -2,
      y1: 150,
      x2: 5,
      y2: 150,
      color: "#dc2626",
      inlineTag: "S1",
    };

    const lvlLeft: PriceLevel = {
      id: "lvl-s3",
      price: 120,
      title: "S3",
      color: "#7c3aed",
    };

    beginLabelFrame();
    renderBoxes(ctx, [boxSpanningLeft], baseViewport, times, 474, "overlay", {
      isDark: false,
      leftInset: 48,
    });
    renderSegments(ctx, [segLeft], baseViewport, times, 474, lightTheme, {
      leftInset: 48,
    });
    renderLevels(ctx, [lvlLeft], baseViewport, lightTheme, 474, 48);
    flushLabels(ctx, baseViewport.dimensions.plotWidth, 474);

    const zoneText = texts.find((t) => t.text === "Zone Δ 7.17");
    const segText = texts.find((t) => t.text === "S1");
    const lvlText = texts.find((t) => t.text === "S3");
    expect(zoneText?.x).toBeGreaterThanOrEqual(52);
    expect(segText?.x).toBeGreaterThanOrEqual(52);
    expect(lvlText?.x).toBeGreaterThanOrEqual(52);
  });
});
