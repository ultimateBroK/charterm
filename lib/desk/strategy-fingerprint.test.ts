import { describe, expect, it } from "bun:test";
import type { OhlcBar } from "@/lib/forex/analyze";
import type { Mt5HistoryTrade, Mt5Position } from "@/lib/mt5/types";
import { analyzeAccountStrategyFingerprint } from "@/lib/desk/strategy-fingerprint";

function buildDowntrendBars(startTsMs: number, stepMs: number, count: number, startPrice: number): OhlcBar[] {
  const bars: OhlcBar[] = [];
  let price = startPrice;
  for (let i = 0; i < count; i++) {
    // Create swing highs and lower lows so SMC detects bearish BOS + FVG/OB
    const wave = (i % 10 < 3) ? 2.8 : -2.2;
    const open = Number(price.toFixed(2));
    const close = Number((price + wave).toFixed(2));
    const high = Number((Math.max(open, close) + 1.8).toFixed(2));
    const low = Number((Math.min(open, close) - 1.5).toFixed(2));
    bars.push({
      timestamp: startTsMs + i * stepMs,
      open,
      high,
      low,
      close,
      volume: 100,
    });
    price = close;
  }
  return bars;
}

describe("analyzeAccountStrategyFingerprint", () => {
  it("handles empty trade history gracefully", () => {
    const res = analyzeAccountStrategyFingerprint({
      history: [],
      candlesByTf: {},
    });
    expect(res.totalTrades).toBe(0);
    expect(res.netPnl).toBe(0);
    expect(res.clusters).toHaveLength(0);
  });

  it("identifies fixed-risk sizing DNA, MAE/MFE fallback, trailing SL, and re-entry metrics", () => {
    const baseMs = Date.UTC(2026, 9, 20, 8, 0, 0); // 08:00 UTC
    const h1Bars = buildDowntrendBars(baseMs - 120 * 3600_000, 3600_000, 140, 4200);
    const m15Bars = buildDowntrendBars(baseMs - 120 * 900_000, 900_000, 160, 4150);
    const m5Bars = buildDowntrendBars(baseMs - 160 * 300_000, 300_000, 260, 4135);

    const refClose = m5Bars[180]!.close;
    // Construct 4 trades in UTC (brokerOffsetHours = 0 for deterministic synthetic test)
    const fmt = (ms: number) => new Date(ms).toISOString();

    const history: Mt5HistoryTrade[] = [
      // Trade 1: SL hit ($10 SL, $30 TP)
      {
        ticket: 1001,
        symbol: "XAUUSD.x",
        type: "SELL",
        volume: 0.04,
        openPrice: refClose,
        closePrice: Number((refClose + 10).toFixed(2)),
        sl: Number((refClose + 10).toFixed(2)),
        tp: Number((refClose - 30).toFixed(2)),
        profit: -40.0,
        swap: 0,
        commission: -0.2,
        openTime: fmt(m5Bars[180]!.timestamp + 60_000),
        closeTime: fmt(m5Bars[182]!.timestamp + 60_000),
      },
      // Trade 2: Re-entry within 30 mins after Trade 1 SL -> hits full 1:3 TP
      {
        ticket: 1002,
        symbol: "XAUUSD.x",
        type: "SELL",
        volume: 0.04,
        openPrice: Number((refClose + 2).toFixed(2)),
        closePrice: Number((refClose - 28).toFixed(2)),
        sl: Number((refClose + 12).toFixed(2)),
        tp: Number((refClose - 28).toFixed(2)),
        profit: 120.0,
        swap: 0,
        commission: -0.2,
        openTime: fmt(m5Bars[186]!.timestamp + 60_000),
        closeTime: fmt(m5Bars[200]!.timestamp + 60_000),
      },
      // Trade 3: Trailing/BE exit at SL price with positive profit
      {
        ticket: 1003,
        symbol: "XAUUSD.x",
        type: "SELL",
        volume: 0.04,
        openPrice: refClose,
        closePrice: Number((refClose - 1).toFixed(2)),
        sl: Number((refClose - 1).toFixed(2)),
        tp: Number((refClose - 30).toFixed(2)),
        profit: 4.0,
        swap: 0,
        commission: -0.2,
        openTime: fmt(m5Bars[205]!.timestamp + 60_000),
        closeTime: fmt(m5Bars[212]!.timestamp + 60_000),
      },
    ];

    const positions: Mt5Position[] = [
      {
        ticket: 2001,
        symbol: "XAUUSD.x",
        type: "SELL",
        volume: 0.04,
        openPrice: refClose,
        currentPrice: Number((refClose - 2).toFixed(2)),
        sl: Number((refClose + 10).toFixed(2)),
        tp: Number((refClose - 30).toFixed(2)),
        profit: 8.0,
        swap: 0,
        commission: 0,
        openTime: fmt(m5Bars[220]!.timestamp + 60_000),
      },
    ];

    const report = analyzeAccountStrategyFingerprint({
      history,
      positions,
      candlesByTf: { m5: m5Bars, m15: m15Bars, h1: h1Bars },
      brokerOffsetHours: 0,
    });

    expect(report.symbol).toBe("XAUUSD");
    expect(report.totalTrades).toBe(3);
    // All 3 matched m5 candles cleanly even without m1 candles
    expect(report.candlesMatchedCount).toBe(3);
    expect(report.sizingDna.dominantLot).toBe(0.04);
    expect(report.sizingDna.fixedLotPct).toBe(100);
    expect(report.sizingDna.medianSlDistance).toBe(10);
    expect(report.sizingDna.medianTpDistance).toBe(30);
    expect(report.sizingDna.medianPlannedRR).toBe(3);
    expect(report.sizingDna.trailingOrBeCount).toBe(1);
    expect(report.sizingDna.reEntryAfterLossCount).toBe(1);
    expect(report.sizingDna.reEntryNetPnl).toBe(119.8);

    const exitKeys = report.dimensions.byExitReason.map((b) => b.key);
    expect(exitKeys).toContain("SL");
    expect(exitKeys).toContain("TP");
    expect(exitKeys).toContain("TRAILING_OR_BE");

    expect(report.openPositions).toHaveLength(1);
    expect(report.openPositions[0]?.ticket).toBe(2001);
    expect(report.openPositions[0]?.plannedRR).toBe(3);
  });
});
