import { describe, expect, it } from "bun:test";
import { CandleAnimator } from "./candle-animator";

describe("CandleAnimator", () => {
  it("keeps interpolating immediately when rapid live ticks arrive mid-animation", () => {
    const animator = new CandleAnimator({ easeRate: 26, priceEpsilon: 1e-6 });

    animator.updateTarget({ time: 1, open: 100, high: 100, low: 100, close: 100, volume: 1 });
    animator.updateTarget({ time: 1, open: 100, high: 105, low: 100, close: 105, volume: 2 });

    // Seed lastTimestamp on first animation frame
    expect(animator.step(1000)).toBe(true);
    expect(animator.step(1016)).toBe(true);
    const afterFirstFrame = animator.getCurrent().close;
    expect(afterFirstFrame).toBeGreaterThan(100);
    expect(afterFirstFrame).toBeLessThan(105);

    // Another tick arrives mid-flight — next step must advance immediately instead of skipping a frame
    animator.updateTarget({ time: 1, open: 100, high: 110, low: 100, close: 110, volume: 3 });
    expect(animator.step(1032)).toBe(true);
    const afterRapidTick = animator.getCurrent().close;
    expect(afterRapidTick).toBeGreaterThan(afterFirstFrame);
  });

  it("ignores backwards or non-finite timestamps safely", () => {
    const animator = new CandleAnimator();
    animator.updateTarget({ time: 1, open: 100, high: 100, low: 100, close: 100, volume: 1 });
    animator.updateTarget({ time: 1, open: 100, high: 104, low: 100, close: 104, volume: 2 });

    expect(animator.step(1000)).toBe(true);
    expect(animator.step(990)).toBe(false);
    expect(animator.step(Number.NaN)).toBe(false);
    expect(animator.getCurrent().close).toBe(100);
  });

  it("snaps immediately when reducedMotion is enabled", () => {
    const animator = new CandleAnimator({ reducedMotion: true });
    animator.updateTarget({ time: 1, open: 100, high: 100, low: 100, close: 100, volume: 1 });
    animator.updateTarget({ time: 1, open: 100, high: 108, low: 98, close: 106, volume: 2 });

    expect(animator.isCurrentlyAnimating()).toBe(false);
    expect(animator.getCurrent().close).toBe(106);
  });
});
