import { afterEach, describe, expect, it } from "bun:test";
import type { OhlcBar } from "@/lib/forex/analyze";
import { getChartermCore } from "@/lib/forex/native-core";
import { analyzeAccountStrategyFingerprint } from "@/lib/desk/strategy-fingerprint";
import { generatePriceActionSignal } from "@/lib/signals/price-action-engine";
import { scanOrbHistoricalSignals } from "@/lib/orb/orb-engine";

function genOhlcBars(n: number, startMs = 1_700_000_000_000, stepMs = 300_000): OhlcBar[] {
  const out: OhlcBar[] = [];
  let p = 2650;
  for (let i = 0; i < n; i++) {
    const d = Math.sin(i * 0.25) * 3.5 + ((i % 7) - 3) * 0.4;
    const o = p;
    const c = p + d;
    out.push({
      timestamp: startMs + i * stepMs,
      open: Number(o.toFixed(2)),
      high: Number((Math.max(o, c) + 1.2).toFixed(2)),
      low: Number((Math.min(o, c) - 1.1).toFixed(2)),
      close: Number(c.toFixed(2)),
      volume: 1000,
    });
    p = c;
  }
  return out;
}

function makeOrbMultiDayBars(days: number): OhlcBar[] {
  const bars: OhlcBar[] = [];
  const startUtc = Date.UTC(2026, 2, 2, 12, 30, 0); // Spans March 2026 EST -> EDT switch
  for (let d = 0; d < days; d++) {
    const dayBase = startUtc + d * 86_400_000;
    for (let idx = 0; idx < 70; idx++) {
      const ts = dayBase + idx * 5 * 60_000;
      let o = 3700;
      let h = 3702;
      let l = 3698;
      let c = 3700.5;
      if (idx >= 24 && idx <= 29) {
        o = 3700;
        h = 3704;
        l = 3698;
        c = 3701;
      } else if (idx === 30) {
        o = 3701;
        h = 3703;
        l = 3699;
        c = 3702;
      } else if (idx === 31) {
        o = 3702;
        h = 3709;
        l = 3701;
        c = 3708;
      } else if (idx === 32) {
        o = 3707;
        h = 3709;
        l = 3705;
        c = 3707;
      } else if (idx === 33) {
        o = 3707;
        h = 3707.5;
        l = 3704.2;
        c = 3706;
      } else if (idx === 34) {
        o = 3706;
        h = 3722;
        l = 3705.5;
        c = 3720;
      } else if (idx > 34) {
        o = 3718;
        h = 3720;
        l = 3715;
        c = 3717;
      }
      bars.push({ timestamp: ts, open: o, high: h, low: l, close: c, volume: 100 });
    }
  }
  return bars;
}

describe("Phase 1 Final Native Rust FFI parity & acceleration", () => {
  afterEach(() => {
    delete process.env.CHARTERM_FORCE_TS;
  });

  it("exposes strategy_fingerprint, pa_signal, and orb_scan binary symbols", () => {
    const core = getChartermCore();
    expect(core).not.toBeNull();
    expect(typeof core?.symbols.charterm_strategy_fingerprint_binary).toBe("function");
    expect(typeof core?.symbols.charterm_pa_signal_binary).toBe("function");
    expect(typeof core?.symbols.charterm_orb_scan_binary).toBe("function");
  });

  it("matches TS Strategy Fingerprint identically on 200 trades across MTF bars", () => {
    const m5 = genOhlcBars(500, Date.UTC(2026, 2, 9, 0, 0), 300_000);
    const h1 = genOhlcBars(150, Date.UTC(2026, 1, 1, 0, 0), 3_600_000);
    const h4 = genOhlcBars(120, Date.UTC(2026, 0, 1, 0, 0), 14_400_000);
    const history = Array.from({ length: 200 }, (_, i) => {
      const b = m5[(i * 2) % 450]!;
      const isWin = i % 3 !== 0;
      return {
        ticket: 5000 + i,
        symbol: "XAUUSD",
        type: i % 2 === 0 ? ("BUY" as const) : ("SELL" as const),
        volume: 0.1,
        openPrice: b.open,
        closePrice: b.close + (isWin ? 2 : -2),
        sl: b.open - 5,
        tp: b.open + 10,
        openTime: new Date(b.timestamp + 60_000).toISOString(),
        closeTime: new Date(b.timestamp + 900_000).toISOString(),
        profit: isWin ? 120 : -80,
        commission: -1,
        swap: 0,
      };
    });

    process.env.CHARTERM_FORCE_TS = "1";
    const tsReport = analyzeAccountStrategyFingerprint({
      history,
      candlesByTf: { m5, h1, h4 },
      brokerOffsetHours: 0,
    });
    delete process.env.CHARTERM_FORCE_TS;
    const rustReport = analyzeAccountStrategyFingerprint({
      history,
      candlesByTf: { m5, h1, h4 },
      brokerOffsetHours: 0,
    });

    expect(rustReport).toEqual(tsReport);
  });

  it("matches TS Price Action live signal generator identically (winner + scorecard + alternatives)", () => {
    const ltf = genOhlcBars(500);
    const htf = genOhlcBars(150, 1_700_000_000_000, 14_400_000);
    const input = {
      symbol: "XAUUSD",
      ltfBars: ltf,
      htfBars: htf,
      timeframe: "m5",
      htfTimeframe: "h4",
      executionModel: "limit_ce" as const,
      now: ltf[ltf.length - 1]!.timestamp,
      isKillzone: true,
    };

    process.env.CHARTERM_FORCE_TS = "1";
    const tsSig = generatePriceActionSignal(input);
    delete process.env.CHARTERM_FORCE_TS;
    const rustSig = generatePriceActionSignal(input);

    expect(rustSig).toEqual(tsSig);
  });

  it("matches TS ORB(30m)+FVG historical scanner identically across EST/EDT switch", () => {
    const bars = makeOrbMultiDayBars(30);
    process.env.CHARTERM_FORCE_TS = "1";
    const tsSignals = scanOrbHistoricalSignals(bars, "XAUUSD").map(({ updatedAt: _u, ...r }) => r);
    delete process.env.CHARTERM_FORCE_TS;
    const rustSignals = scanOrbHistoricalSignals(bars, "XAUUSD").map(({ updatedAt: _u, ...r }) => r);

    expect(rustSignals.length).toBe(30);
    expect(rustSignals).toEqual(tsSignals);
  });
});
