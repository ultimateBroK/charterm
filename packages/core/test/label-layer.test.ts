import { describe, expect, it } from "bun:test";
import {
  beginLabelFrame,
  flushLabels,
  getLastPlacedLabelRects,
  LABEL_PRIORITY,
  reserveLabelRect,
  submitFlatLabel,
  submitLabel,
} from "../src/label-layer";

function mockCtx() {
  const noop = () => {};
  return new Proxy({}, { get: () => noop, set: () => true }) as unknown as CanvasRenderingContext2D;
}

function recordingCtx() {
  let path: string[] = [];
  const fills: string[][] = [];
  const noop = () => {};
  const ctx = {
    fillStyle: "",
    font: "",
    textBaseline: "",
    beginPath: () => {
      path = [];
    },
    rect: (...a: number[]) => void path.push(`rect(${a.join(",")})`),
    roundRect: (...a: number[]) => void path.push(`roundRect(${a.slice(0, 4).join(",")})`),
    arc: (...a: number[]) => void path.push(`arc(${a.slice(0, 3).join(",")})`),
    fill: () => void fills.push([...path]),
    measureText: () => ({ width: 30 }),
    clip: noop,
    save: noop,
    restore: noop,
    setLineDash: noop,
    fillText: noop,
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, fills };
}

describe("label-layer collision pass", () => {
  it("draws immediately when no frame is open", () => {
    let drawn = 0;
    submitLabel(mockCtx(), { x: 0, y: 0, w: 10, h: 10 }, 1, () => drawn++);
    expect(drawn).toBe(1);
  });

  it("keeps the higher priority label and drops the overlapping one", () => {
    const drawn: string[] = [];
    const ctx = mockCtx();
    beginLabelFrame();
    submitLabel(ctx, { x: 0, y: 0, w: 40, h: 16 }, 10, () => drawn.push("low"));
    submitLabel(ctx, { x: 20, y: 4, w: 40, h: 16 }, 90, () => drawn.push("high"));
    submitLabel(ctx, { x: 200, y: 0, w: 40, h: 16 }, 10, () => drawn.push("apart"));
    const dropped = flushLabels(ctx, 400, 300);
    expect(drawn).toEqual(["high", "apart"]);
    expect(dropped).toBe(1);
  });
});

describe("label-layer path isolation", () => {
  it("does not leak the plot clip rect into a flat label fill", () => {
    const { ctx, fills } = recordingCtx();
    beginLabelFrame();
    submitFlatLabel(ctx, "OB", 10, 10, 40, { color: "#fff", background: "rgba(0,0,0,0.5)" });
    flushLabels(ctx, 400, 300);
    expect(fills.length).toBe(1);
    for (const f of fills) expect(f.length).toBe(1);
  });

  it("starts every queued draw callback with an empty path", () => {
    const { ctx, fills } = recordingCtx();
    beginLabelFrame();
    submitLabel(ctx, { x: 0, y: 0, w: 10, h: 10 }, 1, (c) => {
      c.rect(0, 0, 10, 10);
      c.fill();
    });
    flushLabels(ctx, 400, 300);
    expect(fills).toEqual([["rect(0,0,10,10)"]]);
  });

  it("drops labels colliding with reserved HUD safe zones", () => {
    const drawn: string[] = [];
    const ctx = mockCtx();
    beginLabelFrame();
    reserveLabelRect({ x: 4, y: 4, w: 200, h: 40 });
    submitLabel(ctx, { x: 10, y: 8, w: 60, h: 16 }, 90, () => drawn.push("inside-hud"));
    submitLabel(ctx, { x: 250, y: 10, w: 60, h: 16 }, 20, () => drawn.push("outside-hud"));
    const dropped = flushLabels(ctx, 400, 300);
    expect(drawn).toEqual(["outside-hud"]);
    expect(dropped).toBe(1);
  });

  it("vertically nudges colliding labels when nudge is enabled and respects maxNudgePx", () => {
    const translations: Array<{ label: string; dy: number }> = [];
    let activeDy = 0;
    const noop = () => {};
    const ctx = {
      save: () => {
        activeDy = 0;
      },
      restore: () => {
        activeDy = 0;
      },
      translate: (_dx: number, dy: number) => {
        activeDy = dy;
      },
      beginPath: noop,
      rect: noop,
      clip: noop,
    } as unknown as CanvasRenderingContext2D;

    beginLabelFrame();
    submitLabel(ctx, { x: 200, y: 100, w: 60, h: 16 }, 80, () => translations.push({ label: "primary", dy: activeDy }), { nudge: true });
    submitLabel(ctx, { x: 200, y: 102, w: 60, h: 16 }, 60, () => translations.push({ label: "nudged", dy: activeDy }), { nudge: true, maxNudgePx: 30 });
    submitLabel(ctx, { x: 200, y: 102, w: 60, h: 16 }, 40, () => translations.push({ label: "tight", dy: activeDy }), { nudge: true, maxNudgePx: 8 });
    const dropped = flushLabels(ctx, 400, 300);

    expect(translations.some((t) => t.label === "primary" && t.dy === 0)).toBe(true);
    const nudged = translations.find((t) => t.label === "nudged");
    expect(nudged).toBeDefined();
    expect(Math.abs(nudged!.dy)).toBeGreaterThanOrEqual(16);
    expect(translations.some((t) => t.label === "tight")).toBe(false);
    expect(dropped).toBe(1);
  });

  it("snapshots non-reserved placed label rects in getLastPlacedLabelRects", () => {
    const ctx = mockCtx();
    beginLabelFrame();
    reserveLabelRect({ x: 0, y: 0, w: 120, h: 24 });
    submitLabel(ctx, { x: 220, y: 60, w: 90, h: 18 }, 80, () => {});
    submitLabel(ctx, { x: 10, y: 8, w: 60, h: 16 }, 50, () => {});
    flushLabels(ctx, 400, 300);

    expect(getLastPlacedLabelRects()).toEqual([{ x: 220, y: 60, w: 90, h: 18 }]);
  });

  it("orders the 9-tier LABEL_PRIORITY hierarchy strictly from session up to hud", () => {
    expect(LABEL_PRIORITY.session).toBeLessThan(LABEL_PRIORITY.dealingRange);
    expect(LABEL_PRIORITY.dealingRange).toBeLessThan(LABEL_PRIORITY.ote);
    expect(LABEL_PRIORITY.ote).toBeLessThan(LABEL_PRIORITY.ghost);
    expect(LABEL_PRIORITY.ghost).toBeLessThan(LABEL_PRIORITY.poi);
    expect(LABEL_PRIORITY.poi).toBeLessThan(LABEL_PRIORITY.structure);
    expect(LABEL_PRIORITY.structure).toBeLessThan(LABEL_PRIORITY.liquidity);
    expect(LABEL_PRIORITY.liquidity).toBeLessThan(LABEL_PRIORITY.execution);
    expect(LABEL_PRIORITY.execution).toBeLessThan(LABEL_PRIORITY.riskReward);
    expect(LABEL_PRIORITY.riskReward).toBeLessThan(LABEL_PRIORITY.hud);
  });

  it("enforces custom collision gap between nudged rail labels", () => {
    const rects: number[] = [];
    const ctx = mockCtx();
    beginLabelFrame();
    submitLabel(ctx, { x: 240, y: 100, w: 70, h: 16 }, LABEL_PRIORITY.execution, () => rects.push(100), {
      nudge: true,
      gap: 4,
    });
    submitLabel(ctx, { x: 240, y: 118, w: 70, h: 16 }, LABEL_PRIORITY.liquidity, () => rects.push(118), {
      nudge: true,
      maxNudgePx: 24,
      gap: 4,
    });
    flushLabels(ctx, 400, 300);
    const placed = getLastPlacedLabelRects();
    expect(placed).toHaveLength(2);
    const [first, second] = placed.sort((a, b) => a.y - b.y);
    expect(second!.y - (first!.y + first!.h)).toBeGreaterThanOrEqual(4);
  });
});
