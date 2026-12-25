import { describe, expect, it } from "bun:test";
import { renderBoxes, renderLevels } from "../src/primitives-renderer";
import { ScaleRenderer } from "../src/scale-renderer";
import type { AuroraTheme, BoxOverlay, PriceLevel, ViewportState } from "../src/types";

const mockTheme: AuroraTheme = {
  background: "#0b0e14",
  scaleBackground: "#0d1117",
  grid: "rgba(255, 255, 255, 0.05)",
  border: "rgba(255, 255, 255, 0.1)",
  scaleText: "#94a3b8",
  crosshair: "#64748b",
  badgeBg: "#1e293b",
  badgeText: "#f8fafc",
  bull: "#10b981",
  bear: "#ef4444",
  text: "#f8fafc",
  subText: "#64748b",
};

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
  const texts: Array<{ text: string; x: number; y: number }> = [];
  const fills: Array<{ color: any; rect?: any; isPath?: boolean }> = [];
  const strokes: Array<{ color: any; rect?: any; isPath?: boolean }> = [];
  let currentStroke = "";
  let currentFill = "";
  let lineDash: number[] = [];

  const ctx = {
    save: () => {},
    restore: () => {},
    beginPath: () => {},
    moveTo: (_x: number, _y: number) => {},
    lineTo: (_x: number, _y: number) => {},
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
    roundRect: () => {},
    clip: () => {},
    setLineDash: (dash: number[]) => {
      lineDash = dash;
    },
    getLineDash: () => lineDash,
    measureText: (text: string) => ({ width: text.length * 6 }),
    fillText: (text: string, x: number, y: number) => {
      texts.push({ text, x, y });
    },
    createLinearGradient: () => ({
      addColorStop: () => {},
    }),
    get fillStyle() {
      return currentFill;
    },
    set fillStyle(val: any) {
      currentFill = val;
    },
    get strokeStyle() {
      return currentStroke;
    },
    set strokeStyle(val: any) {
      currentStroke = val;
    },
    lineWidth: 1,
    font: "",
    textAlign: "left",
  } as any;

  return { ctx, texts, fills, strokes, getLineDash: () => lineDash };
}

describe("PrimitivesRenderer de-cluttering & overflow suppression", () => {
  it("suppresses box badge when box height < 14px", () => {
    const { ctx, texts } = createMockCtx();
    const times = new Float64Array([1000, 1060]);

    // Box with height from price 100 to 101 in a 100-200 price range over 474px height (~4.7px height)
    const narrowBox: BoxOverlay = {
      id: "fvg-narrow",
      top: 101,
      bottom: 100,
      startBarIndex: 1,
      extendRight: true,
      color: "rgba(0, 223, 129, 0.12)",
      label: "+FVG",
    };

    renderBoxes(ctx, [narrowBox], baseViewport, times, 474);
    expect(texts.some((t) => t.text === "+FVG")).toBe(false);
  });

  it("suppresses box badge when box scrolled offscreen to the left (xRight < 35)", () => {
    const { ctx, texts } = createMockCtx();
    const times = new Float64Array([1000, 1060]);

    // Box far in the past that ends before visible viewport (logicalRange 0 to 10)
    // startBarIndex: -5, endBarIndex: -1 -> screen x will be negative
    const offscreenBox: BoxOverlay = {
      id: "fvg-offscreen",
      top: 160,
      bottom: 140,
      startBarIndex: -10,
      endBarIndex: -2,
      extendRight: false,
      color: "rgba(0, 223, 129, 0.12)",
      label: "+FVG",
    };

    renderBoxes(ctx, [offscreenBox], baseViewport, times, 474);
    expect(texts.some((t) => t.text === "+FVG")).toBe(false);
  });

  it("renders mitigated box with dashed border and subdued text without dark badge background", () => {
    const { ctx, texts, fills, strokes } = createMockCtx();
    const times = new Float64Array([1000, 1060]);

    const mitigatedBox: BoxOverlay = {
      id: "fvg-mit",
      top: 170,
      bottom: 150,
      startBarIndex: 1,
      endBarIndex: 8,
      extendRight: false,
      dashed: true,
      color: "rgba(0, 223, 129, 0.05)",
      label: "+FVG (Mitigated)",
    };

    renderBoxes(ctx, [mitigatedBox], baseViewport, times, 474);
    expect(texts.some((t) => t.text === "+FVG (Mitigated)")).toBe(true);

    // Should NOT have filled with the solid black badge pill "rgba(15, 23, 42, 0.75)"
    expect(fills.some((f) => f.color === "rgba(15, 23, 42, 0.75)")).toBe(false);
    // Mitigated labels are bare, dimmed text (no plate, no badge border)
    expect(fills.some((f) => f.color === "rgba(10, 10, 12, 0.62)")).toBe(false);
    expect(strokes.some((s) => s.color === "rgba(255, 255, 255, 0.25)")).toBe(false);
  });

  it("suppresses midlineLabel when box dimensions are too small", () => {
    const { ctx, texts } = createMockCtx();
    const times = new Float64Array([1000, 1060]);

    const smallBox: BoxOverlay = {
      id: "fvg-small-midline",
      top: 152,
      bottom: 150, // ~9.4px height (< 16px)
      startBarIndex: 1,
      extendRight: true,
      color: "rgba(0, 223, 129, 0.12)",
      midline: true,
      midlineLabel: "CE 50%",
    };

    renderBoxes(ctx, [smallBox], baseViewport, times, 474);
    expect(texts.some((t) => t.text === "CE 50%")).toBe(false);
  });

  it("de-clutters level labels on the left, prioritizing position levels", () => {
    const { ctx, texts } = createMockCtx();

    // Two levels very close in price: 150.0 and 150.5 (within ~2px vertically)
    // One is SMC, one is MT5 Position (BUY)
    const levels: PriceLevel[] = [
      { price: 150.0, title: "50% EQ", color: "#ffffff", dashed: true },
      { price: 150.5, title: "BUY #12345", color: "#10b981", dashed: false },
    ];

    renderLevels(ctx, levels, baseViewport, mockTheme, 474);

    // Position level MUST be preserved
    expect(texts.some((t) => t.text === "BUY #12345")).toBe(true);
    // Colliding indicator level should be suppressed
    expect(texts.some((t) => t.text === "50% EQ")).toBe(false);
  });
});

describe("ScaleRenderer price-scale de-cluttering & collision protection", () => {
  const renderer = new ScaleRenderer();

  for (const skipLivePriceBadge of [false, true]) {
    it(`reserves only the occupied price and countdown labels (DOM overlay: ${skipLivePriceBadge})`, () => {
      const draw = (countdown?: string) => {
        const { ctx, texts } = createMockCtx();
        // At price 150 the badge is centered at y=237. The timer extends below it.
        const precomputedTicks = [200, 227, 260, 285].map((y) => ({
          price: 200 - y / 4.74,
          y,
          text: `tick-${y}`,
        }));
        renderer.renderPriceScale(ctx, baseViewport, mockTheme, 2, 150, true, null, [], countdown,
          undefined, { skipLivePriceBadge, precomputedTicks });
        return texts.map(({ text }) => text).filter((text) => text.startsWith("tick-"));
      };
      expect(draw("00:15")).toEqual(["tick-200", "tick-285"]);
      expect(draw()).toEqual(["tick-200", "tick-260", "tick-285"]);
    });
  }

  it("de-clutters two colliding SMC levels on price scale into 1 badge and 1 tick", () => {
    const { ctx, texts, strokes } = createMockCtx();

    const levels: PriceLevel[] = [
      { price: 150.0, title: "50% EQ", color: "#ffffff", dashed: true },
      { price: 150.8, title: "OTE 0.618", color: "#f59e0b", dashed: true },
    ];

    // lastPrice = 150.1 -> closer to 150.0
    renderer.renderPriceScale(
      ctx,
      baseViewport,
      mockTheme,
      2,
      120.0, // lastPrice far away at 120
      true,
      null,
      levels,
    );

    const levelBadgeTexts = texts.filter((t) => t.text === "150.00" || t.text === "150.80");
    // Exactly 1 level should have a text badge, the other is rendered as tick
    expect(levelBadgeTexts.length).toBe(1);

    // Should have tick mark stroke at plotWidth (735)
    const ticks = strokes.filter((s) => s.isPath);
    expect(ticks.length).toBeGreaterThan(0);
  });

  it("prioritizes MT5 position level over SMC indicator level on price scale", () => {
    const { ctx, texts } = createMockCtx();

    const levels: PriceLevel[] = [
      { price: 150.0, title: "50% EQ", color: "#ffffff", dashed: true },
      { price: 150.5, title: "SL #12345", color: "#f43f5e", dashed: true },
    ];

    renderer.renderPriceScale(
      ctx,
      baseViewport,
      mockTheme,
      2,
      130.0,
      true,
      null,
      levels,
    );

    // Position SL badge at 150.50 MUST be shown
    expect(texts.some((t) => t.text === "150.50")).toBe(true);
    // Indicator 150.00 text badge should be suppressed
    expect(texts.some((t) => t.text === "150.00")).toBe(false);
  });

  it("converts colliding SMC indicator to tick mark when near lastPrice badge", () => {
    const { ctx, texts } = createMockCtx();

    // Level at 150.2, lastPrice at 150.0 (< 17px collision)
    const levels: PriceLevel[] = [
      { price: 150.2, title: "50% EQ", color: "#ffffff", dashed: true },
    ];

    renderer.renderPriceScale(
      ctx,
      baseViewport,
      mockTheme,
      2,
      150.0,
      true,
      null,
      levels,
    );

    // lastPrice badge must be shown
    expect(texts.some((t) => t.text === "150.00")).toBe(true);
    // Indicator level badge at 150.20 should be converted to tick mark (no text badge)
    expect(texts.some((t) => t.text === "150.20")).toBe(false);
  });
});
