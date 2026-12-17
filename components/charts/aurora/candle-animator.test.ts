import { describe, expect, it } from "bun:test";
import { CandleAnimator } from "./candle-animator";
import type { TradingCandle } from "./types";

describe("CandleAnimator", () => {
  it("initializes with zeroed state and no animation", () => {
    const animator = new CandleAnimator();
    expect(animator.isCurrentlyAnimating()).toBe(false);
    expect(animator.getCurrent().close).toBe(0);
    expect(animator.getPulse().intensity).toBe(0);
    expect(animator.getPulse().direction).toBe("neutral");
  });

  it("snaps immediately on first candle without lerping", () => {
    const animator = new CandleAnimator();
    const c1: TradingCandle = {
      time: 1000,
      open: 100,
      high: 105,
      low: 95,
      close: 102,
    };

    animator.updateTarget(c1);
    expect(animator.isCurrentlyAnimating()).toBe(false);
    expect(animator.getCurrent().close).toBe(102);
    expect(animator.getCurrent().time).toBe(1000);
    expect(animator.getPulse().intensity).toBe(0);
  });

  it("smoothly interpolates bull tick (close increases) over multiple frames", () => {
    const animator = new CandleAnimator({ easeRate: 26.0 });
    const initialBar: TradingCandle = {
      time: 1000,
      open: 1.085,
      high: 1.0855,
      low: 1.0845,
      close: 1.085,
    };
    animator.updateTarget(initialBar);

    // Live tick up
    const updatedBar: TradingCandle = {
      time: 1000,
      open: 1.085,
      high: 1.087,
      low: 1.0845,
      close: 1.087,
    };
    animator.updateTarget(updatedBar);

    expect(animator.isCurrentlyAnimating()).toBe(true);
    expect(animator.getPulse().direction).toBe("up");
    expect(animator.getPulse().intensity).toBe(1.0);

    // Frame 0 (initial timestamp calibration)
    let t = 1000;
    animator.step(t);
    expect(animator.getCurrent().close).toBe(1.085); // First step establishes dt

    // Frame 1: 16.6ms later (~60fps)
    t += 16.6;
    const step1Result = animator.step(t);
    expect(step1Result).toBe(true);

    const c1 = animator.getCurrent().close;
    expect(c1).toBeGreaterThan(1.085);
    expect(c1).toBeLessThan(1.087);

    // Frame 2: 16.6ms later
    t += 16.6;
    animator.step(t);
    const c2 = animator.getCurrent().close;
    expect(c2).toBeGreaterThan(c1);
    expect(c2).toBeLessThan(1.087);

    // Run until convergence (around 200ms)
    for (let i = 0; i < 30; i++) {
      t += 16.6;
      animator.step(t);
    }

    // Should have converged to target close
    expect(animator.getCurrent().close).toBeCloseTo(1.087, 5);
    expect(animator.getCurrent().high).toBeCloseTo(1.087, 5);
  });

  it("smoothly interpolates bear tick (close drops) with down pulse", () => {
    const animator = new CandleAnimator({ easeRate: 26.0 });
    const initialBar: TradingCandle = {
      time: 1000,
      open: 50000,
      high: 50500,
      low: 49500,
      close: 50200,
    };
    animator.updateTarget(initialBar);

    // Live tick down
    animator.updateTarget({
      time: 1000,
      open: 50000,
      high: 50500,
      low: 49200,
      close: 49200,
    });

    expect(animator.isCurrentlyAnimating()).toBe(true);
    expect(animator.getPulse().direction).toBe("down");
    expect(animator.getPulse().intensity).toBe(1.0);

    let t = 1000;
    animator.step(t);

    t += 16.6;
    animator.step(t);
    const c1 = animator.getCurrent().close;
    expect(c1).toBeLessThan(50200);
    expect(c1).toBeGreaterThan(49200);

    // Low should expand as close drops below previous low
    expect(animator.getCurrent().low).toBeLessThanOrEqual(c1);

    // Advance 300ms
    for (let i = 0; i < 30; i++) {
      t += 16.6;
      animator.step(t);
    }

    expect(animator.getCurrent().close).toBeCloseTo(49200, 2);
    expect(animator.getCurrent().low).toBeCloseTo(49200, 2);
    expect(animator.isCurrentlyAnimating()).toBe(false);
  });

  it("snaps immediately without interpolation when a new candle opens", () => {
    const animator = new CandleAnimator();
    animator.updateTarget({
      time: 1000,
      open: 100,
      high: 105,
      low: 95,
      close: 102,
    });

    // Start a partial animation on bar 1000
    animator.updateTarget({
      time: 1000,
      open: 100,
      high: 110,
      low: 95,
      close: 108,
    });
    expect(animator.isCurrentlyAnimating()).toBe(true);

    // Bar 1060 arrives (new minute)
    animator.updateTarget({
      time: 1060,
      open: 108,
      high: 109,
      low: 107,
      close: 107.5,
    });

    expect(animator.isCurrentlyAnimating()).toBe(false);
    expect(animator.getCurrent().time).toBe(1060);
    expect(animator.getCurrent().open).toBe(108);
    expect(animator.getCurrent().close).toBe(107.5);
    expect(animator.getPulse().intensity).toBe(0);
  });

  it("decays pulse intensity to zero over time", () => {
    const animator = new CandleAnimator({ pulseDecayRate: 4.0 });
    animator.updateTarget({
      time: 1000,
      open: 100,
      high: 100,
      low: 100,
      close: 100,
    });

    animator.updateTarget({
      time: 1000,
      open: 100,
      high: 102,
      low: 100,
      close: 102,
    });

    expect(animator.getPulse().intensity).toBe(1.0);

    let t = 1000;
    animator.step(t);

    t += 100; // 100ms
    animator.step(t);
    expect(animator.getPulse().intensity).toBeLessThan(1.0);
    expect(animator.getPulse().intensity).toBeGreaterThan(0.4);

    t += 300; // 400ms total
    animator.step(t);
    expect(animator.getPulse().intensity).toBe(0);
  });

  it("maintains zero allocations: getCurrent() returns the same object reference", () => {
    const animator = new CandleAnimator();
    const ref1 = animator.getCurrent();
    const pulseRef = animator.getPulse();

    animator.updateTarget({
      time: 1000,
      open: 100,
      high: 100,
      low: 100,
      close: 100,
    });

    animator.updateTarget({
      time: 1000,
      open: 100,
      high: 105,
      low: 95,
      close: 104,
    });

    animator.step(100);
    animator.step(116);

    const ref2 = animator.getCurrent();
    expect(ref1).toBe(ref2);
    expect(animator.getPulse()).toBe(pulseRef);
  });

  it("respects reducedMotion by immediately snapping without animation", () => {
    const animator = new CandleAnimator({ reducedMotion: true });
    animator.updateTarget({
      time: 1000,
      open: 100,
      high: 100,
      low: 100,
      close: 100,
    });
    animator.updateTarget({
      time: 1000,
      open: 100,
      high: 120,
      low: 90,
      close: 115,
    });

    expect(animator.isCurrentlyAnimating()).toBe(false);
    expect(animator.getCurrent().close).toBe(115);
    expect(animator.getCurrent().high).toBe(120);
    expect(animator.getPulse().intensity).toBe(0);
  });

  it("returns false on step when not animating", () => {
    const animator = new CandleAnimator();
    expect(animator.step(1000)).toBe(false);
  });

  it("snaps immediately on tab switch (rawDt >= 0.25s)", () => {
    const animator = new CandleAnimator();
    animator.updateTarget({
      time: 1000,
      open: 100,
      high: 100,
      low: 100,
      close: 100,
    });
    animator.updateTarget({
      time: 1000,
      open: 100,
      high: 105,
      low: 95,
      close: 104,
    });

    animator.step(1000);
    // Jump 500ms
    animator.step(1500);

    expect(animator.isCurrentlyAnimating()).toBe(false);
    expect(animator.getCurrent().close).toBe(104);
    expect(animator.getCurrent().high).toBe(105);
    expect(animator.getCurrent().low).toBe(95);
  });

  it("smoothly expands high wick when target high > current high and close is below high", () => {
    const animator = new CandleAnimator({ easeRate: 26.0 });
    animator.updateTarget({
      time: 1000,
      open: 100,
      high: 102,
      low: 98,
      close: 101,
    });

    // Incoming tick: high grew to 108, close is 101
    animator.updateTarget({
      time: 1000,
      open: 100,
      high: 108,
      low: 98,
      close: 101,
    });

    animator.step(1000);
    animator.step(1016.6);

    expect(animator.getCurrent().high).toBeGreaterThan(102);
    expect(animator.getCurrent().high).toBeLessThan(108);
  });

  it("smoothly spawns a newly opened bar out of its open price and respects reducedMotion", () => {
    const animator = new CandleAnimator({ easeRate: 16.0 });
    animator.spawnBar({
      time: 2000,
      open: 100,
      high: 106,
      low: 99,
      close: 105,
    });

    expect(animator.isCurrentlyAnimating()).toBe(true);
    expect(animator.getCurrent().close).toBe(100);
    expect(animator.getCurrent().high).toBe(100);
    expect(animator.getPulse().direction).toBe("up");

    animator.step(2000);
    animator.step(2016.6);
    expect(animator.getCurrent().close).toBeGreaterThan(100);
    expect(animator.getCurrent().close).toBeLessThan(105);

    const reduced = new CandleAnimator({ reducedMotion: true });
    reduced.spawnBar({
      time: 2000,
      open: 100,
      high: 106,
      low: 99,
      close: 105,
    });
    expect(reduced.isCurrentlyAnimating()).toBe(false);
    expect(reduced.getCurrent().close).toBe(105);
  });
});
