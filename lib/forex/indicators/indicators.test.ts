import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { OhlcBar } from "../analyze";
import { computeClassicPack } from "./classic";
import { computeEmaPack } from "./ema";
import {
  computePivotPoints,
  resolvePivotAnchor,
} from "./pivot-points";
import {
  computeSupportResistance,
  detectAioSrZones,
  findSwingPoints,
} from "./support-resistance";

function makeBars(n: number, start = 100): OhlcBar[] {
  const bars: OhlcBar[] = [];
  let price = start;
  const t0 = Date.UTC(2026, 6, 1, 0, 0, 0);
  for (let i = 0; i < n; i++) {
    price = start + i * 0.1 + (i % 5 === 0 ? -0.3 : 0.05);
    const open = price - 0.05;
    const close = price + 0.05;
    bars.push({
      timestamp: t0 + i * 3600_000,
      open,
      high: Math.max(open, close) + 0.1,
      low: Math.min(open, close) - 0.1,
      close,
      volume: 100 + i,
    });
  }
  return bars;
}

describe("computeEmaPack", () => {
  it("computes EMA21/34/89 when enough bars", () => {
    const bars = makeBars(120);
    const pack = computeEmaPack(bars, { decimals: 5 });
    assert.ok(pack.ema21 != null);
    assert.ok(pack.ema34 != null);
    assert.ok(pack.ema89 != null);
    assert.notEqual(pack.alignment, "insufficient");
    assert.ok(pack.series.length > 0);
  });

  it("warns when short series", () => {
    const pack = computeEmaPack(makeBars(10));
    assert.equal(pack.ema89, null);
    assert.ok(pack.warnings.length > 0);
  });
});

describe("computeClassicPack", () => {
  it("computes RSI/MACD/ADX/ATR/BB on long series", () => {
    const bars = makeBars(120);
    const pack = computeClassicPack(bars, { decimals: 5 });
    assert.ok(pack.rsi.value != null);
    assert.ok(pack.rsi.value! >= 0 && pack.rsi.value! <= 100);
    assert.ok(pack.rsi.series.length > 0);
    assert.ok(pack.macd.macd != null);
    assert.ok(pack.macd.signal != null);
    assert.ok(pack.macd.histogram != null);
    assert.ok(pack.macd.series.length > 0);
    assert.ok(pack.adx.adx != null);
    assert.notEqual(pack.adx.strength, "insufficient");
    assert.ok(pack.atr.value != null && pack.atr.value! > 0);
    assert.ok(pack.atr.pct != null);
    assert.ok(pack.bollinger.upper != null);
    assert.ok(pack.bollinger.middle != null);
    assert.ok(pack.bollinger.lower != null);
    assert.ok(pack.bollinger.upper! > pack.bollinger.lower!);
    assert.ok(pack.bollinger.series.length > 0);
  });

  it("warns and returns nulls on short series", () => {
    const pack = computeClassicPack(makeBars(8));
    assert.equal(pack.rsi.value, null);
    assert.ok(pack.rsi.warnings.length > 0);
    assert.equal(pack.macd.macd, null);
    assert.ok(pack.macd.warnings.length > 0);
    assert.equal(pack.adx.adx, null);
    assert.equal(pack.atr.value, null);
    assert.equal(pack.bollinger.upper, null);
  });

  it("marks RSI overbought on strong uptrend closes", () => {
    const bars: OhlcBar[] = [];
    const t0 = Date.UTC(2026, 6, 1, 0, 0, 0);
    let p = 100;
    for (let i = 0; i < 40; i++) {
      p += 1.2;
      bars.push({
        timestamp: t0 + i * 3600_000,
        open: p - 0.5,
        high: p + 0.3,
        low: p - 0.8,
        close: p,
      });
    }
    const pack = computeClassicPack(bars);
    assert.ok(pack.rsi.value != null);
    assert.ok(pack.rsi.value! > 70);
    assert.equal(pack.rsi.zone, "overbought");
  });
});

describe("resolvePivotAnchor (Pine Auto)", () => {
  it("maps ≤15m → daily, other intraday → weekly, d1 → monthly", () => {
    assert.equal(resolvePivotAnchor("m5", "auto"), "daily");
    assert.equal(resolvePivotAnchor("m15", "auto"), "daily");
    assert.equal(resolvePivotAnchor("m30", "auto"), "weekly");
    assert.equal(resolvePivotAnchor("h1", "auto"), "weekly");
    assert.equal(resolvePivotAnchor("h2", "auto"), "weekly");
    assert.equal(resolvePivotAnchor("h4", "auto"), "weekly");
    assert.equal(resolvePivotAnchor("d1", "auto"), "monthly");
  });
});

describe("computePivotPoints fibonacci auto", () => {
  it("builds history segments from multi-day data (m15 → daily)", () => {
    const bars: OhlcBar[] = [];
    // 3 UTC days of hourly bars with distinct HLC
    for (let d = 0; d < 3; d++) {
      for (let h = 0; h < 24; h++) {
        const base = 100 + d * 10;
        bars.push({
          timestamp: Date.UTC(2026, 6, 10 + d, h, 0, 0),
          open: base,
          high: base + 5,
          low: base - 5,
          close: base + 1,
        });
      }
    }
    const p = computePivotPoints(bars, {
      method: "fibonacci",
      anchor: "auto",
      chartTimeframe: "m15",
      decimals: 2,
      maxHistory: 10,
    });
    assert.ok(p);
    assert.equal(p!.method, "fibonacci");
    assert.equal(p!.anchor, "daily");
    assert.ok(p!.history && p!.history.length >= 2);
    // Levels for day 2 from day 1: H=105 L=95 C=101 → P=100.33, R=10
    const day2 = p!.history!.find((h) => h.periodKey === "2026-07-11");
    assert.ok(day2);
    // P = (105+95+101)/3 = 100.333… → 100.33
    assert.equal(day2!.levels.pivot, 100.33);
    assert.ok(day2!.levels.r1 > day2!.levels.pivot);
    assert.ok(day2!.levels.s1 < day2!.levels.pivot);
  });

  it("uses weekly anchor on h1 auto", () => {
    const bars: OhlcBar[] = [];
    // ~3 weeks of daily-ish hourly data
    for (let d = 0; d < 21; d++) {
      for (let h = 0; h < 6; h++) {
        bars.push({
          timestamp: Date.UTC(2026, 6, 1 + d, h * 4, 0, 0),
          open: 100 + d,
          high: 105 + d,
          low: 95 + d,
          close: 101 + d,
        });
      }
    }
    const p = computePivotPoints(bars, {
      method: "fibonacci",
      anchor: "auto",
      chartTimeframe: "h1",
      decimals: 2,
    });
    assert.ok(p);
    assert.equal(p!.anchor, "weekly");
  });

  it("synchronizes pivot values across m5, m15, m30, h1 when htfBars are provided", () => {
    const d1Bars: OhlcBar[] = [
      { timestamp: Date.UTC(2026, 6, 20, 21, 0, 0), open: 4000, high: 4100, low: 3950, close: 4050 },
      { timestamp: Date.UTC(2026, 6, 21, 21, 0, 0), open: 4050, high: 4150, low: 4000, close: 4100 },
      { timestamp: Date.UTC(2026, 6, 22, 21, 0, 0), open: 4100, high: 4200, low: 4050, close: 4120 },
    ];
    const m5Bars: OhlcBar[] = [
      { timestamp: Date.UTC(2026, 6, 23, 10, 0, 0), open: 4120, high: 4125, low: 4115, close: 4122 },
    ];
    const m15Bars: OhlcBar[] = [
      { timestamp: Date.UTC(2026, 6, 23, 10, 0, 0), open: 4120, high: 4130, low: 4110, close: 4125 },
    ];

    const pM5 = computePivotPoints(m5Bars, { anchor: "auto", chartTimeframe: "m5", htfBars: d1Bars });
    const pM15 = computePivotPoints(m15Bars, { anchor: "auto", chartTimeframe: "m15", htfBars: d1Bars });

    assert.ok(pM5);
    assert.ok(pM15);
    assert.equal(pM5!.pivot, pM15!.pivot);
    assert.equal(pM5!.r1, pM15!.r1);
    assert.equal(pM5!.s1, pM15!.s1);
  });
});

describe("computePivotPoints fibonacci (prior_day)", () => {
  it("computes fib levels from multi-day data", () => {
    const bars: OhlcBar[] = [];
    for (let d = 0; d < 2; d++) {
      for (let h = 0; h < 24; h++) {
        const base = 1.1 + d * 0.01;
        bars.push({
          timestamp: Date.UTC(2026, 6, 10 + d, h, 0, 0),
          open: base,
          high: base + 0.005,
          low: base - 0.005,
          close: base + 0.001,
        });
      }
    }
    const p = computePivotPoints(bars, {
      decimals: 5,
      period: "prior_day",
      method: "fibonacci",
    });
    assert.ok(p);
    assert.equal(p!.method, "fibonacci");
    assert.ok(p!.r1 > p!.pivot);
    assert.ok(p!.s1 < p!.pivot);
    assert.ok(p!.r3 > p!.r2);
  });

  it("uses prior completed day HLC (not current day)", () => {
    const bars: OhlcBar[] = [];
    for (let h = 0; h < 24; h++) {
      bars.push({
        timestamp: Date.UTC(2026, 6, 1, h, 0, 0),
        open: 105,
        high: 110,
        low: 100,
        close: 105,
      });
    }
    for (let h = 0; h < 8; h++) {
      bars.push({
        timestamp: Date.UTC(2026, 6, 2, h, 0, 0),
        open: 200,
        high: 220,
        low: 180,
        close: 210,
      });
    }
    const p = computePivotPoints(bars, {
      decimals: 2,
      period: "prior_day",
      method: "fibonacci",
    });
    assert.ok(p);
    assert.equal(p!.basis.period, "prior_day");
    assert.equal(p!.pivot, 105);
    assert.equal(p!.r1, 108.82);
    assert.equal(p!.s1, 101.18);
    assert.equal(p!.basis.high, 110);
    assert.equal(p!.basis.low, 100);
  });
});

describe("support-resistance", () => {
  it("finds swings on zigzag (legacy method)", () => {
    const bars: OhlcBar[] = [];
    const path = [
      10, 11, 12, 11, 10, 9, 10, 11, 12, 13, 12, 11, 10, 9, 8, 9, 10, 11, 12, 11,
      10,
    ];
    for (let i = 0; i < path.length; i++) {
      const c = path[i]!;
      bars.push({
        timestamp: i * 1000,
        open: c,
        high: c + 0.2,
        low: c - 0.2,
        close: c,
      });
    }
    const swings = findSwingPoints(bars, 2);
    assert.ok(swings.length >= 1);
    const sr = computeSupportResistance(bars, {
      swingLength: 2,
      decimals: 2,
      method: "swing_cluster",
    });
    assert.equal(sr.method, "swing_cluster");
  });

  it("detects AIO pattern resistance r1", () => {
    const bars: OhlcBar[] = [];
    const push = (
      o: number,
      h: number,
      l: number,
      c: number,
      i: number,
    ) => {
      bars.push({
        timestamp: Date.UTC(2026, 6, 1, i, 0, 0),
        open: o,
        high: h,
        low: l,
        close: c,
      });
    };
    push(100, 100.5, 99.5, 100, 0);
    push(100, 100.5, 99.5, 100, 1);
    push(100.2, 101, 100, 100.5, 2);
    push(100, 103.5, 99.5, 103, 3);
    push(98, 98.5, 97, 97.5, 4);
    push(97.5, 98, 97, 97.2, 5);
    push(97.2, 97.5, 96.5, 97, 6);

    const zones = detectAioSrZones(bars);
    assert.ok(
      zones.some((z) => z.pattern === "r1" && z.kind === "resistance"),
      `zones=${JSON.stringify(zones)}`,
    );
  });
});
