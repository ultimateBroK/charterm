import { describe, expect, it } from "bun:test";
import {
  getCandleRemainingSeconds,
  formatCountdown,
} from "./use-candle-countdown";

describe("use-candle-countdown", () => {
  it("formats countdown seconds correctly", () => {
    expect(formatCountdown(45)).toBe("00:45");
    expect(formatCountdown(125)).toBe("02:05");
    expect(formatCountdown(3600)).toBe("01:00:00");
    expect(formatCountdown(3665)).toBe("01:01:05");
  });

  it("calculates remaining seconds strictly within timeframe duration", () => {
    const remM1 = getCandleRemainingSeconds("m1");
    expect(remM1).toBeGreaterThanOrEqual(0);
    expect(remM1).toBeLessThanOrEqual(60);

    const remM5 = getCandleRemainingSeconds("m5");
    expect(remM5).toBeGreaterThanOrEqual(0);
    expect(remM5).toBeLessThanOrEqual(300);

    const remH1 = getCandleRemainingSeconds("h1");
    expect(remH1).toBeGreaterThanOrEqual(0);
    expect(remH1).toBeLessThanOrEqual(3600);
  });
});
