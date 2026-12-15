import { describe, expect, it } from "bun:test";
import {
  getCandleRemainingSeconds,
  computeCountdownState,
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

  it("returns 0 for forex/metals symbols on weekends when market is closed", () => {
    const saturday = new Date("2026-03-28T12:00:00Z");
    const sunday = new Date("2026-03-29T12:00:00Z");

    expect(getCandleRemainingSeconds("m1", "XAUUSD", saturday)).toBe(0);
    expect(getCandleRemainingSeconds("m5", "EURUSD", saturday)).toBe(0);
    expect(getCandleRemainingSeconds("h1", "XAUUSD", sunday)).toBe(0);
    expect(getCandleRemainingSeconds("m15", "EURUSD", sunday)).toBe(0);
  });

  it("calculates remaining seconds for 24/7 crypto symbols on weekends", () => {
    const saturday = new Date("2026-03-28T12:00:00Z");
    const sunday = new Date("2026-03-29T12:00:00Z");

    expect(getCandleRemainingSeconds("m1", "BTCUSD", saturday)).toBeGreaterThan(0);
    expect(getCandleRemainingSeconds("m5", "BTCUSD", sunday)).toBeGreaterThan(0);
    expect(getCandleRemainingSeconds("h1", "ETHUSD", saturday)).toBeGreaterThan(0);
  });

  it("preserves backward compatibility when symbol is not provided", () => {
    const saturday = new Date("2026-03-28T12:00:00Z");
    const rem = getCandleRemainingSeconds("m1", undefined, saturday);
    expect(rem).toBeGreaterThanOrEqual(0);
    expect(rem).toBeLessThanOrEqual(60);
  });

  it("calculates remaining seconds for forex/metals during open market hours", () => {
    const wednesday = new Date("2026-03-25T14:00:00Z");
    expect(getCandleRemainingSeconds("m1", "XAUUSD", wednesday)).toBeGreaterThan(0);
    expect(getCandleRemainingSeconds("m5", "EURUSD", wednesday)).toBeGreaterThan(0);
  });

  it("supports ignoreHolidayClosed only for holiday_closed and never for weekend_closed", () => {
    const holidayHalt = new Date("2026-11-27T20:10:00Z"); // 15:10 EST -> holiday_closed
    expect(getCandleRemainingSeconds("h1", "XAUUSD", holidayHalt)).toBe(0);
    expect(
      getCandleRemainingSeconds("h1", "XAUUSD", holidayHalt, { ignoreHolidayClosed: true }),
    ).toBeGreaterThan(0);

    const state = computeCountdownState("h1", "XAUUSD", { ignoreHolidayClosed: true }, holidayHalt);
    expect(state.isClosed).toBe(false);
    expect(state.marketStatus).toBe("holiday_early_close");
    expect(state.countdownStr.length).toBeGreaterThan(0);

    const saturday = new Date("2026-03-28T12:00:00Z");
    expect(
      getCandleRemainingSeconds("h1", "XAUUSD", saturday, { ignoreHolidayClosed: true }),
    ).toBe(0);
  });

  it("counts down to the Hyperliquid UTC h4 close when source is propr", () => {
    // 14:36:03Z -> UTC grid closes at 16:00Z (1h23m57s); NY grid would wrongly say 3h23m57s.
    const at = Date.UTC(2026, 11, 14, 14, 36, 3);
    expect(getCandleRemainingSeconds("h4", "XYZ100", at, { source: "propr" })).toBe(5037);
    expect(getCandleRemainingSeconds("h4", "XYZ100", at, { source: "mt5" })).toBe(12237);
  });
});
