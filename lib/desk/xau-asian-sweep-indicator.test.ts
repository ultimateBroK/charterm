import { describe, it, expect } from "bun:test";
import type { Candle } from "@/lib/charts/types";
import {
  computeAsianSweep,
  DEFAULT_SWEEP_RULES,
} from "@/lib/forex/indicators/suite/signals/xau-asian-sweep";
import {
  DEFAULT_INDICATOR_PARAMS,
  sanitizeIndicatorParams,
} from "./indicator-params";
import { buildAsianSweepIndicator } from "./xau-asian-sweep-indicator";
import { shouldAlertXauSignal } from "./xau-signal-alert";

const day = Date.UTC(2026, 11, 14) / 1000;
function fixture(): Candle[] {
  return Array.from({ length: 91 }, (_, i) => ({
    time: day + i * 300,
    open: 100,
    high: i === 0 ? 106 : i === 90 ? 107 : 101,
    low: i === 0 ? 94 : 99,
    close: i === 90 ? 104 : 100,
    volume: i === 90 ? 150 : 100,
  }));
}
function next(bars: Candle[], patch: Partial<Candle> = {}) {
  bars.push({
    time: day + bars.length * 300,
    open: 100,
    high: 101,
    low: 99,
    close: 100,
    volume: 100,
    ...patch,
  });
}
function run(bars: Candle[], rules: Partial<typeof DEFAULT_SWEEP_RULES> = {}) {
  return computeAsianSweep(bars, "XAUUSD", "m5", true, {
    ...DEFAULT_SWEEP_RULES,
    ...rules,
  });
}
function minutes(bars: Candle[]) {
  return bars.flatMap((b) =>
    Array.from({ length: 5 }, (_, i) => ({
      ...b,
      time: (b.time + i * 60) * 1000,
      volume: b.volume! / 5,
    })),
  );
}
describe("London sweep of the Asian range", () => {
  it("freezes the 84-bar range at 07:00 UTC and waits for the actual M5 close", () => {
    const a = fixture();
    expect(run(a.slice(0, 83)).ranges).toHaveLength(0);
    a[84]!.high = 111;
    expect(run(a.slice(0, 85)).ranges).toEqual([
      { day, high: 106, low: 94, mid: 100, ideal: true },
    ]);
    expect(computeAsianSweep(a, "XAUUSD", "m5").signals).toHaveLength(0);
    const signal = run(a).signals[0]!;
    expect(signal).toMatchObject({
      side: "SELL",
      time: day + 27000,
      confirmedAt: day + 27300,
      entry: 104,
      stop: 107.2,
      tp1: 100,
      tp2: 94,
      rvol: 1.5,
    });
    const fine = minutes(a);
    expect(
      computeAsianSweep(fine.slice(0, -1), "XAUUSD", "m1", true).signals,
    ).toHaveLength(0);
    expect(computeAsianSweep(fine, "xauusd", "M1", true).signals).toEqual([
      { ...signal, time: signal.confirmedAt - 60 },
    ]);
    next(a, { low: 90, close: 96, volume: 900 });
    expect(run(a).signals).toEqual([signal]);
  });
  it("uses the furthest wick through a three-bar BUY, ignoring a fourth-bar return", () => {
    const a = fixture();
    Object.assign(a[90]!, { high: 101, low: 93, close: 93.5, volume: 100 });
    next(a, { open: 93.5, low: 92, high: 94, close: 93 });
    next(a, { open: 93, low: 92.5, high: 97, close: 96, volume: 160 });
    expect(run(a).signals[0]).toMatchObject({
      side: "BUY",
      stop: 91.8,
      entry: 96,
      tp1: 100,
      tp2: 106,
    });
    a[92]!.close = 93;
    next(a, { open: 93, low: 92.5, high: 97, close: 96, volume: 180 });
    expect(run(a).signals).toHaveLength(0);
  });
  it("does not treat a break from before London, two-sided wick or late return as a signal", () => {
    const a = fixture();
    Object.assign(a[89]!, { high: 107, close: 106.5 });
    expect(run(a).signals).toHaveLength(0);
    const b = fixture();
    b[90]!.low = 93;
    expect(run(b).signals).toHaveLength(0);
    const c = fixture();
    c.pop();
    while (c.length < 107) next(c);
    next(c, { high: 107, close: 104, volume: 150 });
    expect(run(c).signals[0]?.confirmedAt).toBe(day + 9 * 3600);
    c[107]!.high = 101;
    c[107]!.close = 100;
    next(c, { high: 107, close: 104, volume: 350 });
    expect(run(c).signals).toHaveLength(0);
  });
  it("requires volume strictly over the prior 20 bars' threshold and rejects missing data", () => {
    const a = fixture();
    a[69]!.volume = 2000;
    a[90]!.volume = 140;
    expect(run(a).status).toBe("lowVolume");
    a[90]!.volume = 141;
    expect(run(a).signals).toHaveLength(1);
    a[70]!.volume = 0;
    expect(run(a).status).toBe("noVolume");
    const fine = minutes(fixture());
    delete fine.at(-2)!.volume;
    expect(computeAsianSweep(fine, "XAUUSD", "m1", true).status).toBe(
      "noVolume",
    );
    expect(run(a.slice(1)).status).toBe("incomplete");
    expect(run(a.filter((_, i) => i !== 87)).status).toBe("incomplete");
    expect(run(a.map((b) => ({ ...b, time: b.time - 86400 }))).status).toBe(
      "idle",
    );
    expect(computeAsianSweep(a, "XAUUSD", "m15", true).status).toBe(
      "unsupported",
    );
    expect(computeAsianSweep(a, "EURUSD", "m5", true).status).toBe(
      "unsupported",
    );
  });
  it("explains missing volume once per day without creating a trade or an alert", () => {
    const candles = fixture().map((b) => ({ ...b, volume: 0 }));
    Object.assign(candles[90]!, { high: 101, low: 93, close: 96 });
    const opts = {
      symbol: "XAUUSD",
      timeframe: "m5",
      candles,
      settings: DEFAULT_INDICATOR_PARAMS.asian_sweep,
      lastClosed: true,
      isDark: false,
      isVi: true,
      decimals: 2,
    };
    expect(
      buildAsianSweepIndicator({ ...opts, lastClosed: false }).markers,
    ).toHaveLength(0);
    next(candles, { low: 92, close: 95, volume: 0 });
    const result = buildAsianSweepIndicator(opts);
    expect(result.markers).toMatchObject([
      {
        time: candles[90]!.time,
        shape: "circle",
        kind: "custom",
        text: "AL · Thiếu volume",
        position: "belowBar",
      },
    ]);
    expect(result.latest).toBeUndefined();
    expect(result.segments.some((s) => s.id.startsWith("asian-plan-"))).toBe(
      false,
    );
    const settings = sanitizeIndicatorParams({
      asian_sweep: { showBlocked: false },
    }).asian_sweep;
    expect(
      buildAsianSweepIndicator({ ...opts, settings }).markers,
    ).toHaveLength(0);
    const tomorrow = candles.map((b) => ({ ...b, time: b.time + 86400 }));
    expect(run([...candles, ...tomorrow]).blocked).toHaveLength(2);
  });

  it("keeps a low RVOL rejection separate from a later confirmed sweep", () => {
    const candles = fixture();
    candles[90]!.volume = 100;
    next(candles, { high: 108, close: 104, volume: 180 });
    const result = run(candles);
    expect(result.blocked).toEqual([
      { time: candles[90]!.time, boundary: "AH", rvol: 1 },
    ]);
    expect(result.signals).toHaveLength(1);
    expect(result.signals[0]?.time).toBe(candles[91]!.time);
    expect(result.status).toBe("confirmed");
  });

  it("applies optional range and pip filters, and skips exhausted first targets", () => {
    const a = fixture();
    expect(run(a, { strictDepth: true, pipSize: 0.01 }).signals).toHaveLength(
      0,
    );
    expect(
      run(a, { strictDepth: true, pipSize: 0.1, stopPips: 2.5 }).signals[0]
        ?.stop,
    ).toBe(107.25);
    a[0]!.low = 86;
    expect(run(a, { strictRange: true }).signals).toHaveLength(0);
    expect(run(a).signals).toHaveLength(1);
    a[0]!.low = 94;
    a[90]!.close = 100;
    expect(run(a).signals).toHaveLength(0);
  });
  it("renders clipped boxes and plans and rejects stale or duplicate notifications", () => {
    const opts = {
      symbol: "XAUUSD",
      timeframe: "m5",
      candles: fixture(),
      settings: DEFAULT_INDICATOR_PARAMS.asian_sweep,
      lastClosed: true,
      isDark: true,
      isVi: true,
      decimals: 2,
    };
    const { segments, markers, boxes, latest } = buildAsianSweepIndicator(opts);
    expect(segments).toHaveLength(7);
    expect(markers[0]?.text).toBe("LON SELL");
    expect(boxes[0]?.endTime).toBe(day + 7 * 3600);
    expect(segments.every((s) => s.t2! <= opts.candles.at(-1)!.time)).toBe(
      true,
    );
    expect(
      buildAsianSweepIndicator({
        ...opts,
        settings: { ...opts.settings, showRange: false, showPlan: false },
      }),
    ).toMatchObject({ boxes: [], segments: [], markers });
    const now = latest!.confirmedAt;
    expect(shouldAlertXauSignal(latest, now, false, 0, now)).toBe(true);
    expect(shouldAlertXauSignal(latest, now, false, now, now)).toBe(false);
    expect(shouldAlertXauSignal(latest, now, false, 0, now + 60)).toBe(false);
    expect(
      sanitizeIndicatorParams({
        asian_sweep: {
          minRvol: 1.4,
          stopPips: 3,
          strictRange: true,
          pipSize: 1,
          alerts: false,
        },
      }).asian_sweep,
    ).toEqual({
      ...opts.settings,
      stopPips: 2.5,
      strictRange: true,
      alerts: false,
    });
  });
});
