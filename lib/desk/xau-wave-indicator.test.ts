import { describe, expect, it } from "bun:test";
import type { Candle } from "@/lib/charts/types";
import { computeXauSessionWave } from "@/lib/forex/indicators/suite/signals/xau-session-wave";
import {
  buildXauWaveIndicator,
  shouldAlertXauWave,
} from "./xau-wave-indicator";
import { sanitizeIndicatorParams } from "./indicator-params";

const day = Date.UTC(2026, 0, 5) / 1000;
const confirmation = day + 870 * 60;
function fixture(minutes = 15, sell = false): Candle[] {
  const bars: Candle[] = [];
  for (let i = 0; i < 870; i += minutes) {
    const time = day + i * 60;
    const bar = { time, open: 100, high: 103, low: 97, close: 100 };
    if (i === 0) Object.assign(bar, { low: 90, high: 110 });
    if (i === 810) Object.assign(bar, { low: 96, high: 104 });
    if (i + minutes === 870) bar.close = sell ? 97 : 103;
    bars.push(bar);
  }
  return bars;
}

function signals(...args: Parameters<typeof computeXauSessionWave>) {
  return computeXauSessionWave(...args).signals;
}

function classicSignals(
  candles: readonly Candle[],
  symbol: string,
  timeframe: string,
  lastClosed = false,
) {
  return signals(candles, symbol, timeframe, lastClosed, "classic");
}

describe("XAUUSD Session Wave", () => {
  it("confirms the same NY AM signal on all intervals at the close of the last constituent", () => {
    for (const m of [1, 5, 15]) {
      const bars = fixture(m);
      const tf = "m" + m;
      expect(classicSignals(bars, "XAUUSD", tf)).toEqual([]);
      expect(classicSignals(bars.slice(0, -1), "XAUUSD", tf, true)).toEqual([]);
      const [signal] = classicSignals(bars, "XAUUSD", tf, true);
      expect(signal).toMatchObject({
        side: "BUY",
        entry: 103,
        stop: 97,
        target: 115,
        time: confirmation - m * 60,
        confirmedAt: confirmation,
        rangeLow: 96,
        rangeHigh: 104,
      });
      const later = { ...bars.at(-1)!, time: confirmation, high: 500, low: 1 };
      expect(classicSignals([...bars, later], "XAUUSD", tf, true)).toEqual([signal]);
    }
  });

  it("reports range position only while the session is open and data is complete", () => {
    const bars = fixture();
    expect(computeXauSessionWave(bars, "XAUUSD", "m15", false, "classic")).toMatchObject({
      status: "watching",
      position: 0.5,
    });
    expect(computeXauSessionWave(bars.slice(1), "XAUUSD", "m15", false, "classic").status).toBe(
      "incomplete",
    );
    expect(computeXauSessionWave(bars, "XAUUSD", "h1").status).toBe(
      "unsupported",
    );
  });

  it("mirrors SELL, handles milliseconds and resets on the next UTC day", () => {
    const bars = fixture(15, true);
    const second = fixture().map((b) => ({ ...b, time: b.time + 86400 }));
    const bothDays = classicSignals(
      [...bars, ...second].map((b) => ({ ...b, time: b.time * 1000 })),
      "xauusd",
      "M15",
      true,
    );
    expect(bothDays.map((s) => s.side)).toEqual(["SELL", "BUY"]);
    expect(bothDays[0]).toMatchObject({
      entry: 97,
      stop: 103,
      target: 85,
      confirmedAt: confirmation,
    });
  });

  it("rejects incomplete days, bad prices, flat gap fillers, weekends and unsupported charts", () => {
    const bars = fixture();
    expect(signals(bars, "EURUSD", "m15", true)).toEqual([]);
    expect(signals(bars, "XAUUSD", "m30", true)).toEqual([]);
    for (const invalid of [
      bars.slice(1),
      bars.filter((_, i) => i !== 49),
      bars.map((b) => ({ ...b, time: b.time - 86400 })),
      bars.map((b, i) => (i === 1 ? { ...b, high: NaN } : b)),
      bars.map((b, i) =>
        i === 1 ? { ...b, high: 100, low: 100, volume: 0 } : b,
      ),
    ])
      expect(classicSignals(invalid, "XAUUSD", "m15", true)).toEqual([]);
  });

  it("checks 09:30 New York across both DST changes and never fires in Asia", () => {
    for (const [date, minute] of [
      ["2026-03-06", 870],
      ["2026-03-09", 810],
      ["2026-10-30", 810],
      ["2026-11-02", 870],
    ] as const) {
      const midnight = Date.parse(date) / 1000;
      const bars = fixture().map((bar, i) => ({
        ...bar,
        time: midnight + i * 900,
        close: 102,
      }));
      expect(classicSignals(bars.slice(0, 16), "XAUUSD", "m15", true)).toEqual([]);
      const result = classicSignals(bars, "XAUUSD", "m15", true);
      expect(result).toHaveLength(1);
      expect(result[0]!.confirmedAt).toBe(midnight + minute * 60);
    }
  });

  it("skips narrow ranges and midpoint closes even if a later candle trends", () => {
    for (const close of [99, 100, 101]) {
      const bars = fixture();
      bars.at(-1)!.close = close;
      bars.push({ ...bars.at(-1)!, time: confirmation, high: 110, close: 109 });
      expect(computeXauSessionWave(bars, "XAUUSD", "m15", true, "classic")).toMatchObject({
        status: "filtered",
        signals: [],
      });
    }
    const flat = fixture().map((b) => ({
      ...b,
      high: 100.1,
      low: 99.9,
      close: 100.09,
    }));
    expect(classicSignals(flat, "XAUUSD", "m15", true)).toEqual([]);
  });

  it("uses a quarter of the day range as the risk floor", () => {
    const bars = fixture();
    bars[0]!.high = 120;
    bars[0]!.low = 80;
    expect(classicSignals(bars, "XAUUSD", "m15", true)[0]).toMatchObject({
      entry: 103,
      stop: 93,
      target: 123,
    });
  });

  it("deduplicates signals and clips the price plan at the replay cursor", () => {
    const bars = fixture();
    const opts = {
      candles: [...bars, { ...bars.at(-1)!, time: confirmation }],
      symbol: "XAUUSD",
      timeframe: "m15",
      lastClosed: true,
      mode: "classic" as const,
      showPlan: true,
      decimals: 2,
      isDark: true,
      isVi: true,
    };
    const result = buildXauWaveIndicator(opts);
    expect(result.markers.map((m) => m.text)).toEqual(["XAU BUY"]);
    expect(result.segments.map((s) => s.label)).toEqual([
      "Vào 103.00",
      "SL 97.00",
      "TP 2R 115.00",
    ]);
    expect(result.segments.every((s) => s.t2 === confirmation)).toBe(true);
    expect(
      buildXauWaveIndicator({ ...opts, showPlan: false }).segments,
    ).toEqual([]);
    expect(
      sanitizeIndicatorParams({
        xau_wave: { alerts: false, showPlan: "false" },
      }).xau_wave,
    ).toEqual({ alerts: false, showPlan: true, mode: "dual" });
    expect(
      sanitizeIndicatorParams({ xau_wave: { mode: "funded" } }).xau_wave.mode,
    ).toBe("funded");
    expect(
      sanitizeIndicatorParams({ xau_wave: { mode: "unknown" } }).xau_wave.mode,
    ).toBe("dual");
  });

  it("defers an extreme once, uses only the new hour and agrees across all charts", () => {
    for (const m of [1, 5, 15]) {
      const bars = fixture(m);
      const tf = "m" + m;
      Object.assign(bars[bars.length - 60 / m]!, { low: 90 });
      Object.assign(bars.at(-1)!, { high: 109, close: 109 });
      expect(
        computeXauSessionWave(bars, "XAUUSD", tf, true, "challenge"),
      ).toMatchObject({
        status: "waiting",
        signals: [],
      });
      for (let i = 0; i < 15; i += m)
        bars.push({
          time: confirmation + i * 60,
          open: 109,
          high: 110,
          low: 108,
          close: 109,
        });
      expect(signals(bars, "XAUUSD", tf, false, "challenge")).toEqual([]);
      const challenge = signals(bars, "XAUUSD", tf, true, "challenge");
      expect(challenge).toHaveLength(1);
      expect(challenge[0]).toMatchObject({
        side: "BUY",
        confirmedAt: confirmation + 900,
        expiryET: "12:45",
        expiresAt: confirmation + 900 + 10800,
        rangeLow: 97,
        rangeHigh: 110,
        entry: 109,
        stop: 99.25,
        rewardR: 3,
        target: 138.25,
        riskScale: 0.25,
      });
      expect(signals(bars, "XAUUSD", tf, true, "funded")[0]).toMatchObject({
        ...challenge[0],
        target: 128.5,
        rewardR: 2,
      });
      bars.at(-1)!.close = 100;
      bars.at(-1)!.low = 100;
      expect(signals(bars, "XAUUSD", tf, true, "funded")).toEqual([]);
    }
  });

  it("filters gaps during the wait and never retries an ordinary confirmation", () => {
    const bars = fixture();
    const later = {
      ...bars.at(-1)!,
      time: confirmation + 900,
      low: 91,
      close: 91,
    };
    expect(
      signals([...bars, later], "XAUUSD", "m15", true, "challenge"),
    ).toMatchObject([
      {
        confirmedAt: confirmation,
        target: 121,
        riskScale: 1,
        expiryET: "12:30",
      },
    ]);
    Object.assign(bars.at(-1)!, { low: 91, close: 91 });
    expect(
      signals([...bars, later], "XAUUSD", "m15", true, "challenge"),
    ).toEqual([]);
    const plan = buildXauWaveIndicator({
      candles: [...bars, { ...later, time: confirmation }],
      symbol: "XAUUSD",
      timeframe: "m15",
      mode: "challenge",
      lastClosed: true,
      isDark: true,
      isVi: true,
      decimals: 2,
      showPlan: true,
    });
    expect(plan.markers[0]?.text).toBe("XAU SELL · ¼");
    expect(plan.segments[2]?.label).toContain("TP 3R");
  });

  it("allows a fresh close or rollover exactly once and suppresses stale updates", () => {
    const signal = classicSignals(fixture(), "XAUUSD", "m15", true)[0]!;
    expect(
      shouldAlertXauWave(signal, signal.time, false, 0, confirmation),
    ).toBe(false);
    expect(shouldAlertXauWave(signal, signal.time, true, 0, confirmation)).toBe(
      true,
    );
    expect(
      shouldAlertXauWave(signal, confirmation, false, 0, confirmation + 1),
    ).toBe(true);
    expect(
      shouldAlertXauWave(
        signal,
        confirmation,
        false,
        confirmation,
        confirmation + 1,
      ),
    ).toBe(false);
    expect(
      shouldAlertXauWave(signal, confirmation, false, 0, confirmation + 60),
    ).toBe(false);
    expect(
      shouldAlertXauWave(signal, confirmation, false, 0, confirmation - 1),
    ).toBe(false);
  });
});

/** Build 5 completed weekday UTC days (range = $40 each -> ADR14 = 40) plus a target day. */
function buildDualFixture(
  targetMidnight: number,
  minutes: number,
  opts?: {
    lonClose?: number;
    nyClose?: number;
    dayHigh?: number;
    dayLow?: number;
    priorRange?: number;
    priorDays?: number;
    nyMinEnd?: number;
  },
): Candle[] {
  const priorRange = opts?.priorRange ?? 40;
  const priorDays = opts?.priorDays ?? 5;
  const bars: Candle[] = [];
  const step = minutes * 60;
  // Walk backward to collect `priorDays` weekdays (Mon-Fri) in chronological order.
  const days: number[] = [];
  let cursor = targetMidnight - 86400;
  while (days.length < priorDays) {
    const wd = new Date(cursor * 1000).getUTCDay();
    if (wd !== 0 && wd !== 6) days.unshift(cursor);
    cursor -= 86400;
  }
  for (const d of days) {
    // 6 hours of valid bars (>5h min) with exact range = priorRange.
    for (let t = 0; t < 6 * 3600; t += step) {
      bars.push({
        time: d + t,
        open: 4000,
        high: t === 0 ? 4000 + priorRange / 2 : 4002,
        low: t === 0 ? 4000 - priorRange / 2 : 3998,
        close: 4000,
      });
    }
  }
  // Target day (winter EST = UTC-5: LON 02:00 NY = 07:00 UTC [420m], NY 08:30 NY = 13:30 UTC [810m]).
  const dayHigh = opts?.dayHigh ?? 4020;
  const dayLow = opts?.dayLow ?? 3980;
  const lonClose = opts?.lonClose ?? 4012; // pos = (4012-3980)/40 = 0.80 BUY
  const nyClose = opts?.nyClose ?? 4010;   // pos = 0.75 BUY
  const endMin = opts?.nyMinEnd ?? 840;
  const lonUtcMin = 420;
  const nyUtcMin = 810;
  for (let m = 0; m < endMin; m += minutes) {
    const time = targetMidnight + m * 60;
    const isLon = m + minutes === lonUtcMin;
    const isNy = m + minutes === nyUtcMin;
    const inPreNy = m >= nyUtcMin - 60 && m < nyUtcMin;
    const close = isLon ? lonClose : isNy ? nyClose : 4000;
    const baseHigh = m === 0 ? dayHigh : inPreNy ? Math.min(dayHigh, 4006) : Math.min(dayHigh, 4002);
    const baseLow = m === 0 ? dayLow : inPreNy ? Math.max(dayLow, 3994) : Math.max(dayLow, 3998);
    bars.push({
      time,
      open: 4000,
      high: Math.max(baseHigh, close, 4000),
      low: Math.min(baseLow, close, 4000),
      close,
    });
  }
  return bars;
}

describe("XAUUSD Dual-Session Daily Wave", () => {
  const mon = Date.UTC(2026, 0, 12) / 1000; // Monday, EST (UTC-5)

  it("reports warming status until at least 5 completed prior UTC days exist", () => {
    const bars = buildDualFixture(mon, 15, { priorDays: 4 });
    const res = computeXauSessionWave(bars, "XAUUSD", "m15", true, "dual");
    expect(res.status).toBe("warming");
    expect(res.adrDays).toBe(4);
    expect(res.signals).toEqual([]);
  });

  it("fires identical LON 02:00 NY and NY 08:30 NY signals across M1, M5 and M15 without repaint", () => {
    for (const m of [1, 5, 15]) {
      const tf = "m" + m;
      const bars = buildDualFixture(mon, m);
      const res = computeXauSessionWave(bars, "XAUUSD", tf, true, "dual");
      expect(res.signals).toHaveLength(2);
      const [lon, ny] = res.signals;
      expect(lon).toMatchObject({
        session: "LON",
        side: "BUY",
        confirmedAt: mon + 420 * 60,
        expiryET: "16:00",
        expiresAt: mon + 21 * 3600,
        entry: 4012,
        stop: 3992, // 0.50 * ADR14(40) = 20
        rewardR: 2.5,
        target: 4062, // 4012 + 2.5 * 20
      });
      expect(ny).toMatchObject({
        session: "NYAM",
        side: "BUY",
        confirmedAt: mon + 810 * 60,
        expiryET: "10:30",
        expiresAt: mon + 810 * 60 + 2 * 3600,
        entry: 4010,
        // dayRange = 40 -> 0.25*40 = 10; pre1h range = 16 (3994..4010) -> 0.75*16 = 12; max = 12
        stop: 3998,
        rewardR: 2,
        target: 4034,
      });
      // Future violent candle must never alter confirmed signals.
      const later = { time: mon + 840 * 60, open: 4010, high: 5000, low: 3000, close: 3100 };
      expect(computeXauSessionWave([...bars, later], "XAUUSD", tf, true, "dual").signals).toEqual([lon, ny]);
    }
  });

  it("skips sideways bands and narrow days relative to ADR14", () => {
    const midBars = buildDualFixture(mon, 15, { lonClose: 4000, nyClose: 4000 });
    expect(computeXauSessionWave(midBars, "XAUUSD", "m15", true, "dual").signals).toEqual([]);
    const narrowBars = buildDualFixture(mon, 15, { dayHigh: 4003, dayLow: 3997, lonClose: 4002.5, nyClose: 4002.5 });
    expect(computeXauSessionWave(narrowBars, "XAUUSD", "m15", true, "dual").signals).toEqual([]);
  });

  it("respects US DST shifts for both London 02:00 NY and NY AM 08:30 NY", () => {
    for (const [date, lonMin, nyMin] of [
      ["2026-03-06", 420, 810],
      ["2026-03-09", 360, 750],
      ["2026-10-30", 360, 750],
      ["2026-11-02", 420, 810],
    ] as const) {
      const midnight = Date.parse(date) / 1000;
      const bars = buildDualFixture(midnight, 15, { nyMinEnd: 840 });
      const res = computeXauSessionWave(bars, "XAUUSD", "m15", true, "dual");
      // Rewrite exact close on DST-shifted slots for EDT days.
      if (lonMin === 360) {
        const lonBar = bars.find((b) => b.time + 900 === midnight + lonMin * 60);
        const nyBar = bars.find((b) => b.time + 900 === midnight + nyMin * 60);
        if (lonBar) {
          lonBar.close = 4012;
          lonBar.high = Math.max(lonBar.high, 4012);
        }
        if (nyBar) {
          nyBar.close = 4010;
          nyBar.high = Math.max(nyBar.high, 4010);
        }
        const shifted = computeXauSessionWave(bars, "XAUUSD", "m15", true, "dual");
        expect(shifted.signals.map((s) => s.confirmedAt)).toEqual([
          midnight + lonMin * 60,
          midnight + nyMin * 60,
        ]);
      } else {
        expect(res.signals.map((s) => s.confirmedAt)).toEqual([
          midnight + lonMin * 60,
          midnight + nyMin * 60,
        ]);
      }
    }
  });

  it("labels LON and NY markers cleanly with unique segment ids", () => {
    const bars = buildDualFixture(mon, 15);
    const out = buildXauWaveIndicator({
      candles: bars,
      symbol: "XAUUSD",
      timeframe: "m15",
      lastClosed: true,
      mode: "dual",
      showPlan: true,
      decimals: 2,
      isDark: true,
      isVi: true,
    });
    expect(out.markers.map((m) => m.text)).toEqual(["LON BUY", "NY BUY"]);
    expect(new Set(out.segments.map((s) => s.id)).size).toBe(6);
    expect(out.summary).toContain("NY · BUY");
  });
});
