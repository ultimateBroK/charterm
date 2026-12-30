import { describe, expect, it } from "bun:test";
import {
  formatCompactAxisLabel,
  labelledPeriods,
  layoutAnnotationPills,
  priceTicks,
  type PlacedAnnotationPill,
} from "./candles";

function overlaps(a: PlacedAnnotationPill, b: PlacedAnnotationPill): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

describe("candlestick-chart candles helpers", () => {
  it("insets first and last X-axis ticks when total >= 6 to prevent Y-axis label overlap", () => {
    const ticks = labelledPeriods(60, 600, 5);
    expect(ticks.length).toBeGreaterThanOrEqual(4);
    expect(ticks[0]).toBeGreaterThan(0);
    expect(ticks[ticks.length - 1]).toBeLessThan(59);
  });

  it("produces nice rounded price ticks within bounds", () => {
    const ticks = priceTicks([3578.89, 3616.49], 4);
    expect(ticks.length).toBeGreaterThanOrEqual(3);
    expect(ticks.every((t) => t > 3578.89 && t < 3616.49)).toBe(true);
    // Descending order and uniform step
    for (let i = 1; i < ticks.length; i++) {
      expect(ticks[i]!).toBeLessThan(ticks[i - 1]!);
    }
    const step = ticks[0]! - ticks[1]!;
    expect(step % 5 === 0 || step % 2.5 === 0).toBe(true);
    for (let i = 2; i < ticks.length; i++) {
      expect(Math.abs((ticks[i - 1]! - ticks[i]!) - step)).toBeLessThan(1e-6);
    }
  });

  it("uses uniform integer strides for X-axis ticks to prevent uneven gaps", () => {
    const ticks = labelledPeriods(36, 636, 6);
    expect(ticks.length).toBeGreaterThanOrEqual(4);
    const step = ticks[1]! - ticks[0]!;
    for (let i = 2; i < ticks.length; i++) {
      expect(ticks[i]! - ticks[i - 1]!).toBe(step);
    }
  });

  it("reserves wider X-axis edge insets on narrow plots so labels clear the Y gutter", () => {
    const narrow = labelledPeriods(36, 310);
    expect(narrow[0]!).toBeGreaterThanOrEqual(4);
    expect(narrow[narrow.length - 1]!).toBeLessThanOrEqual(31);
  });

  it("handles small datasets gracefully", () => {
    expect(labelledPeriods(0, 400)).toEqual([]);
    expect(labelledPeriods(3, 400, 3)).toEqual([0, 1, 2]);
  });

  it("compacts same-day timestamps to HH:mm and multi-day timestamps to MM-DD HH:mm", () => {
    const sameDay = ["2026-12-19 10:15", "2026-12-19 11:15", "2026-12-19 18:30"];
    expect(formatCompactAxisLabel("2026-12-19 10:15", sameDay)).toBe("10:15");
    expect(formatCompactAxisLabel("2026-12-19 18:30", sameDay)).toBe("18:30");

    const multiDay = ["2026-12-18 23:00", "2026-12-19 01:00"];
    expect(formatCompactAxisLabel("2026-12-19 01:00", multiDay)).toBe("12-19 01:00");

    expect(formatCompactAxisLabel("Mon", ["Mon", "Tue"])).toBe("Mon");
  });

  it("stacks adjacent marker labels without overlapping each other or reference pills", () => {
    const chart = { x: 56, y: 8, width: 740, height: 280 };
    const pills = layoutAnnotationPills({
      chart,
      referenceLines: [
        { id: "r1", label: "R1 H1 · 47474.5", color: "var(--destructive)", lineY: 42 },
        { id: "tp2", label: "TP2 / R2 · 47280.1", color: "var(--success)", lineY: 96 },
        { id: "tp1", label: "TP1 / R1 · 46861.1", color: "var(--success)", lineY: 162 },
        { id: "entry", label: "Entry BUY · 46500", color: "var(--primary)", lineY: 220 },
        { id: "sl", label: "SL · 46290", color: "var(--destructive)", lineY: 262 },
      ],
      markers: [
        { id: "m1", label: "1. R1 chặn trước mắt", color: "var(--destructive)", lineX: 690 },
        { id: "m2", label: "2. S1 H1 đỡ giá", color: "var(--success)", lineX: 672 },
      ],
    });

    expect(pills.length).toBe(7);

    // Every pill stays strictly inside chart bounds
    for (const p of pills) {
      expect(p.x).toBeGreaterThanOrEqual(chart.x);
      expect(p.x + p.width).toBeLessThanOrEqual(chart.x + chart.width);
      expect(p.y).toBeGreaterThanOrEqual(chart.y);
      expect(p.y + p.height).toBeLessThanOrEqual(chart.y + chart.height);
    }

    // No pair of pills overlaps
    for (let i = 0; i < pills.length; i++) {
      for (let j = i + 1; j < pills.length; j++) {
        expect(overlaps(pills[i]!, pills[j]!)).toBe(false);
      }
    }
  });

  it("compacts numbered marker pills on narrow mobile plots to keep candles unobstructed", () => {
    const chart = { x: 48, y: 8, width: 290, height: 280 };
    const pills = layoutAnnotationPills({
      chart,
      referenceLines: [
        { id: "r1", label: "R1 H1 · 47474.5", color: "var(--destructive)", lineY: 34 },
      ],
      markers: [
        { id: "m1", label: "1. R1 chặn trước mắt", color: "var(--destructive)", lineX: 295 },
        { id: "m2", label: "2. S1 H1 đỡ giá", color: "var(--success)", lineX: 285 },
      ],
    });

    const markerPills = pills.filter((p) => p.kind === "marker");
    expect(markerPills.map((p) => p.label).sort()).toEqual(["1", "2"]);
    for (let i = 0; i < pills.length; i++) {
      for (let j = i + 1; j < pills.length; j++) {
        expect(overlaps(pills[i]!, pills[j]!)).toBe(false);
      }
    }
  });
});
