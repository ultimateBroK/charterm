import { describe, expect, it } from "bun:test";
import type { TradingSegment } from "@/lib/charts/types";
import {
  applyAnalysisRailBudget,
  mergeConfluentAnalysisRays,
} from "./level-confluence";

function makeRay(overrides: Partial<TradingSegment> & { id: string; y1: number; label: string }): TradingSegment {
  return {
    t1: 1710000000,
    t2: 1710003600,
    y2: overrides.y1,
    color: "#D97706",
    lineWidth: 1,
    lineStyle: "dashed",
    opacity: 0.78,
    extend: "right",
    labelLane: "analysis",
    labelPosition: "right",
    kind: "ray",
    ...overrides,
  };
}

describe("mergeConfluentAnalysisRays", () => {
  it("merges exact-price SSL and 2D Low into one confluent ray with combined label", () => {
    const segments: TradingSegment[] = [
      makeRay({
        id: "htf-d2Low",
        y1: 3426.57,
        label: "2D Low 3426.57",
        color: "#7E22CE",
        proximity: 0.4,
      }),
      makeRay({
        id: "liq-swing_low-1",
        y1: 3426.57,
        label: "SSL 3426.57",
        color: "#2DD4BF",
        kind: "liquidity",
        proximity: 0.4,
      }),
    ];

    const merged = mergeConfluentAnalysisRays(segments, {
      atrValue: 20,
      decimals: 2,
    });

    expect(merged.length).toBe(1);
    expect(merged[0]!.id).toBe("liq-swing_low-1");
    expect(merged[0]!.confluenceCount).toBe(2);
    expect(merged[0]!.label).toBe("SSL · 2D Low 3426.57");
    expect(merged[0]!.compactLabel).toBe("SSL · 2D Low");
    expect((merged[0]!.opacity ?? 0)).toBeGreaterThan(0.78);
  });

  it("attaches compactLabel to singleton analysis rays in focus mode", () => {
    const segments: TradingSegment[] = [
      makeRay({ id: "htf-pdh", y1: 3710, label: "PDH 3710.00" }),
      makeRay({ id: "htf-pdl", y1: 3580, label: "PDL 3580.00" }),
    ];
    const merged = mergeConfluentAnalysisRays(segments, { atrValue: 18, decimals: 2 });
    expect(merged.length).toBe(2);
    expect(merged[0]!.compactLabel).toBe("PDH");
    expect(merged[1]!.compactLabel).toBe("PDL");
  });

  it("caps label to 2 tags + '+N' when 3+ sources converge and leaves live/position rays untouched", () => {
    const segments: TradingSegment[] = [
      makeRay({ id: "liq-eql-1", y1: 3426.57, label: "SSL EQL 3426.57", kind: "liquidity", proximity: 0.6 }),
      makeRay({ id: "htf-d2Low", y1: 3426.8, label: "2D Low 3426.80", proximity: 0.6 }),
      makeRay({ id: "pp-2026-11-28-S1", y1: 3427.1, label: "S1 3427.10", kind: "custom", proximity: 0.6 }),
      makeRay({
        id: "liq-asia_low-live",
        y1: 3426.6,
        label: "⚡ SWEEPING SSL — WAIT CLOSE",
        kind: "liquidity",
        lineStyle: "solid",
      }),
      makeRay({
        id: "pos-ray-101",
        y1: 3426.6,
        label: "BUY 0.10L • +$12.00",
        labelLane: "position",
      }),
    ];

    const merged = mergeConfluentAnalysisRays(segments, {
      atrValue: 20,
      decimals: 2,
    });

    // 3 analysis rays merged into 1 + live sweep preserved + position ray preserved = 3
    expect(merged.length).toBe(3);
    const confluent = merged.find((s) => s.id === "liq-eql-1");
    expect(confluent).toBeDefined();
    expect(confluent!.confluenceCount).toBe(3);
    expect(confluent!.label).toBe("SSL EQL · 2D Low +1 3426.57");
    expect(merged.some((s) => s.id === "liq-asia_low-live")).toBe(true);
    expect(merged.some((s) => s.id === "pos-ray-101")).toBe(true);
  });

  it("deduplicates redundant source tags (e.g. 'BSL PDH' + 'PDH') cleanly", () => {
    const segments: TradingSegment[] = [
      makeRay({ id: "liq-pdh-1", y1: 3607.16, label: "BSL PDH 3607.16", kind: "liquidity", proximity: 0.85 }),
      makeRay({ id: "htf-pdh", y1: 3607.16, label: "PDH 3607.16", proximity: 0.85 }),
    ];

    const merged = mergeConfluentAnalysisRays(segments, { atrValue: 18, decimals: 2 });
    expect(merged.length).toBe(1);
    expect(merged[0]!.label).toBe("BSL PDH 3607.16");
    expect(merged[0]!.confluenceCount).toBe(2);
  });

  it("handles zero/NaN ATR safely via percentage fallback without merging distinct levels", () => {
    const segments: TradingSegment[] = [
      makeRay({ id: "htf-pdh", y1: 1.085, label: "PDH 1.08500" }),
      makeRay({ id: "htf-pdl", y1: 1.078, label: "PDL 1.07800" }),
      makeRay({ id: "htf-d2Low", y1: 1.07802, label: "2D Low 1.07802" }),
    ];

    const merged = mergeConfluentAnalysisRays(segments, {
      atrValue: Number.NaN,
      decimals: 5,
    });

    expect(merged.length).toBe(2);
    expect(merged.some((s) => s.id === "htf-pdh")).toBe(true);
    const lowCluster = merged.find((s) => s.id === "htf-pdl");
    expect(lowCluster?.confluenceCount).toBe(2);
    expect(lowCluster?.label).toBe("PDL · 2D Low 1.07800");
  });

  it("does not swallow single-letter Pivot 'P' when converging with PDH/PDL/PWH/PWL", () => {
    const segments: TradingSegment[] = [
      makeRay({ id: "htf-pdh", y1: 3710, label: "PDH 3710.00", proximity: 0.9 }),
      makeRay({ id: "pp-2026-11-28-P", y1: 3710, label: "P 3710.00", kind: "custom", proximity: 0.9 }),
    ];

    const merged = mergeConfluentAnalysisRays(segments, { atrValue: 18, decimals: 2 });
    expect(merged.length).toBe(1);
    expect(merged[0]!.confluenceCount).toBe(2);
    expect(merged[0]!.label).toBe("PDH · P 3710.00");
  });
});

describe("applyAnalysisRailBudget", () => {
  it("keeps top 3 above and top 3 below currentPrice static and demotes overflow rays to hover-only", () => {
    const currentPrice = 3650;
    const segments: TradingSegment[] = [
      // 5 above price
      makeRay({ id: "liq-bsl-1", y1: 3685, label: "BSL 3685.00", kind: "liquidity", proximity: 0.95 }),
      makeRay({ id: "htf-pdh", y1: 3710, label: "PDH 3710.00", proximity: 0.8 }),
      makeRay({ id: "pp-cur-R1", y1: 3740, label: "R1 3740.00", kind: "custom", proximity: 0.65 }),
      makeRay({ id: "htf-d2High", y1: 3780, label: "2D High 3780.00", proximity: 0.35 }),
      makeRay({ id: "htf-pwh", y1: 3900, label: "PWH 3900.00", proximity: 0.05 }),
      // 5 below price
      makeRay({ id: "pp-cur-P", y1: 3647, label: "P 3647.00", kind: "custom", proximity: 1.0 }),
      makeRay({ id: "htf-pdl", y1: 3580, label: "PDL 3580.00", proximity: 0.78 }),
      makeRay({ id: "liq-ssl-1", y1: 3557, label: "SSL 3557.00", kind: "liquidity", proximity: 0.62 }),
      makeRay({ id: "htf-pwl", y1: 3502, label: "PWL 3502.00", proximity: 0.28 }),
      makeRay({ id: "pp-cur-S1", y1: 3495, label: "S1 3495.00", kind: "custom", proximity: 0.22 }),
    ];

    const budgeted = applyAnalysisRailBudget(segments, {
      currentPrice,
      maxPerSide: 3,
    });

    // All 10 segments remain in output (so hovering still reveals demoted levels)
    expect(budgeted.length).toBe(10);

    const staticLabels = budgeted.filter((s) => s.label && s.labelVisibility !== "hover");
    const hoverLabels = budgeted.filter((s) => s.label && s.labelVisibility === "hover");
    expect(staticLabels.length).toBe(6);
    expect(hoverLabels.length).toBe(4);
    expect(hoverLabels.every((s) => (s.opacity ?? 1) <= 0.18)).toBe(true);
    expect(hoverLabels.every((s) => s.priceScaleTick === true)).toBe(true);
    expect(staticLabels.some((s) => s.id === "liq-bsl-1")).toBe(true);
    expect(staticLabels.some((s) => s.id === "pp-cur-P")).toBe(true);
    expect(hoverLabels.some((s) => s.id === "htf-pwh")).toBe(true);
  });

  it("dims non-SL/TP-adjacent rays and tightens budget to 2/side when activePositionPrices are given", () => {
    const segments: TradingSegment[] = [
      makeRay({ id: "liq-bsl-1", y1: 3685, label: "BSL 3685.00", kind: "liquidity", proximity: 0.9, opacity: 0.8 }),
      makeRay({ id: "htf-pdh", y1: 3710, label: "PDH 3710.00", proximity: 0.7, opacity: 0.78 }),
      makeRay({ id: "pp-cur-R1", y1: 3760, label: "R1 3760.00", kind: "custom", proximity: 0.5, opacity: 0.7 }),
      makeRay({ id: "htf-pdl", y1: 3600, label: "PDL 3600.00", proximity: 0.8, opacity: 0.78 }),
      makeRay({ id: "liq-ssl-1", y1: 3560, label: "SSL 3560.00", kind: "liquidity", proximity: 0.6, opacity: 0.7 }),
      makeRay({ id: "htf-pwl", y1: 3500, label: "PWL 3500.00", proximity: 0.3, opacity: 0.5 }),
    ];

    const budgeted = applyAnalysisRailBudget(segments, {
      currentPrice: 3650,
      atrValue: 10,
      activePositionPrices: [3686], // SL near BSL 3685
    });

    const staticLabels = budgeted.filter((s) => s.label && s.labelVisibility !== "hover");
    const hoverLabels = budgeted.filter((s) => s.label && s.labelVisibility === "hover");
    expect(staticLabels.length).toBe(4); // 2/side default when active position exists
    expect(hoverLabels.length).toBe(2);

    const bsl = budgeted.find((s) => s.id === "liq-bsl-1");
    const pdh = budgeted.find((s) => s.id === "htf-pdh");
    expect(bsl?.opacity).toBe(0.8); // Exempt from auto-dim (near SL 3686)
    expect(pdh?.opacity).toBeCloseTo(0.45, 2); // 0.78 * 0.58 = 0.45
  });

  it("is a no-op when currentPrice is missing/invalid or clarityMode is full", () => {
    const segments: TradingSegment[] = [
      makeRay({ id: "htf-pdh", y1: 3710, label: "PDH 3710.00" }),
      makeRay({ id: "htf-pwh", y1: 3900, label: "PWH 3900.00" }),
      makeRay({ id: "pp-cur-R1", y1: 3740, label: "R1 3740.00" }),
      makeRay({ id: "pp-cur-R2", y1: 3800, label: "R2 3800.00" }),
    ];

    const noPrice = applyAnalysisRailBudget(segments, { currentPrice: undefined, maxPerSide: 3 });
    expect(noPrice.every((s) => s.labelVisibility !== "hover")).toBe(true);

    const fullMode = applyAnalysisRailBudget(segments, {
      currentPrice: 3650,
      maxPerSide: 3,
      clarityMode: "full",
    });
    expect(fullMode.every((s) => s.labelVisibility !== "hover")).toBe(true);
  });
});
