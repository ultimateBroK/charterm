import { describe, expect, it } from "bun:test";
import { DatabaseSync } from "node:sqlite";
import React from "react";
import { renderToString } from "react-dom/server";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import type { OhlcBar } from "@/lib/forex/analyze";
import {
  advanceOrbSignal,
  computeOrbPortfolioStats,
  getNyCalendarParts,
  scanOrbHistoricalSignals,
} from "./orb-engine";
import {
  cancelOrbPendingSignalInDb,
  getOrbPortfolioSnapshot,
  listOrbSignalsInDb,
  syncOrbSignalsForSymbol,
} from "./orb-repository";
import {
  buildOrbChartIndicator,
} from "./orb-chart-indicator";
import { OrbIndicatorHud } from "@/components/desk/orb/orb-indicator-hud";

function makeSyntheticDayBars(): OhlcBar[] {
  // NY EST day: 2026-12-10 (UTC-5). 08:00 NY = 13:00 UTC, 09:30 NY = 14:30 UTC
  const bars: OhlcBar[] = [];
  const startUtc = Date.UTC(2026, 11, 10, 12, 30, 0); // 07:30 NY
  for (let idx = 0; idx < 70; idx++) {
    const ts = startUtc + idx * 5 * 60_000;
    let o = 3700;
    let h = 3702;
    let l = 3698;
    let c = 3700.5;

    // 09:30-10:00 NY is idx 24..29 (14:30..14:55 UTC): tight OR [3698..3704]
    if (idx >= 24 && idx <= 29) {
      o = 3700;
      h = 3704;
      l = 3698;
      c = 3701;
    }
    // Breakout FVG at idx 30..32 (10:00..10:10 NY):
    // prev2 (idx 30): high=3703, low=3699
    // mid1  (idx 31): bullish impulse open=3702, close=3708, low=3701, high=3709
    // cur   (idx 32): low=3705 (> prev2.high 3703 -> Bull FVG [3703..3705]), close=3707 (> ORH 3704)
    if (idx === 30) {
      o = 3701; h = 3703; l = 3699; c = 3702;
    } else if (idx === 31) {
      o = 3702; h = 3709; l = 3701; c = 3708;
    } else if (idx === 32) {
      o = 3707; h = 3709; l = 3705; c = 3707;
    } else if (idx === 33) {
      // Retrace fills Buy Limit at 3705 without hitting SL (~3700)
      o = 3707; h = 3707.5; l = 3704.2; c = 3706;
    } else if (idx === 34) {
      // Hits TP 2R (~3715+)
      o = 3706; h = 3722; l = 3705.5; c = 3720;
    } else if (idx > 34) {
      o = 3718; h = 3720; l = 3715; c = 3717;
    }

    bars.push({ timestamp: ts, open: o, high: h, low: l, close: c, volume: 100 });
  }
  return bars;
}

describe("lib/orb/orb-engine & repository", () => {
  it("computes US Eastern calendar parts accurately across EST and EDT", () => {
    const est = getNyCalendarParts(Date.UTC(2026, 11, 10, 14, 30, 0)); // Dec 10 14:30 UTC -> 09:30 EST
    expect(est.isEdt).toBe(false);
    expect(est.nyDate).toBe("2026-12-10");
    expect(est.minutesSinceMidnight).toBe(570);
    expect(est.hhmm).toBe("09:30");

    const edt = getNyCalendarParts(Date.UTC(2026, 6, 15, 13, 30, 0)); // Jul 15 13:30 UTC -> 09:30 EDT
    expect(edt.isEdt).toBe(true);
    expect(edt.minutesSinceMidnight).toBe(570);
    expect(edt.hhmm).toBe("09:30");
  });

  it("scans causal NY ORB+FVG signal, fills Limit on retrace, and exits at 2R TP without same-bar optimism", () => {
    const bars = makeSyntheticDayBars();
    const signals = scanOrbHistoricalSignals(bars, "XAUUSD", {
      accountBalance: 10_000,
      riskPercent: 0.5,
    });
    expect(signals.length).toBe(1);
    const sig = signals[0]!;
    expect(sig.symbol).toBe("XAUUSD");
    expect(sig.stance).toBe("buy");
    expect(sig.orHigh).toBe(3704);
    expect(sig.orLow).toBe(3698);
    expect(sig.entryPrice).toBe(3705);
    expect(sig.status).toBe("TP_HIT");
    expect(sig.entryFilledAt).toBe(bars[33]!.timestamp);
    expect(sig.exitAt).toBe(bars[34]!.timestamp);
    expect(sig.realizedRr).toBeGreaterThan(1.5);
    expect(sig.pnlUsd).toBeGreaterThan(75);
  });

  it("persists signals in SQLite, supports manual cancel on PENDING, and computes $10K stats", () => {
    const db = new DatabaseSync(":memory:");
    const bars = makeSyntheticDayBars();
    // Truncate right at FVG formation (idx 32) so signal is PENDING
    const pendingSlice = bars.slice(0, 33);
    const synced1 = syncOrbSignalsForSymbol({
      symbol: "XAUUSD",
      bars: pendingSlice,
      db,
    });
    expect(synced1.openSignal?.status).toBe("PENDING");

    // Advance with idx 33 -> ACTIVE
    const synced2 = syncOrbSignalsForSymbol({
      symbol: "XAUUSD",
      bars: bars.slice(0, 34),
      db,
    });
    expect(synced2.openSignal?.status).toBe("ACTIVE");

    // Advance with idx 34 -> TP_HIT
    const synced3 = syncOrbSignalsForSymbol({
      symbol: "XAUUSD",
      bars,
      db,
    });
    expect(synced3.openSignal).toBeNull();
    expect(synced3.signals[0]?.status).toBe("TP_HIT");

    const snap = getOrbPortfolioSnapshot({ db });
    expect(snap.stats.wins).toBe(1);
    expect(snap.stats.finalBalance).toBeGreaterThan(10_000);

    // Test cancelling a PENDING signal on a separate in-memory DB
    const db2 = new DatabaseSync(":memory:");
    const s2 = syncOrbSignalsForSymbol({ symbol: "XAUUSD", bars: pendingSlice, db: db2 });
    const cancelled = cancelOrbPendingSignalInDb(s2.openSignal!.id, db2);
    expect(cancelled?.status).toBe("CANCELLED");
    expect(listOrbSignalsInDb({ db: db2 })[0]?.status).toBe("CANCELLED");

    const manualAdvance = advanceOrbSignal(s2.openSignal!, bars);
    expect(manualAdvance.status).toBe("TP_HIT");
    const stats = computeOrbPortfolioStats([manualAdvance], 10_000);
    expect(stats.totalTrades).toBe(1);
    expect(stats.winRatePct).toBe(100);
  });

  it("builds chart indicator overlays, causal stats, and renders OrbIndicatorHud cleanly", async () => {
    const bars = makeSyntheticDayBars();
    const tradingCandles = bars.map((b) => ({
      time: Math.floor(b.timestamp / 1000),
      open: b.open,
      high: b.high,
      low: b.low,
      close: b.close,
      volume: b.volume ?? 0,
    }));

    const res = buildOrbChartIndicator({
      candles: tradingCandles,
      symbol: "XAUUSD",
      timeframe: "m5",
      decimals: 2,
      isDark: true,
    });

    expect(res.stats.unsupportedTimeframe).toBe(false);
    expect(res.stats.sessionsScanned).toBe(1);
    expect(res.stats.closedTrades).toBe(1);
    expect(res.stats.wins).toBe(1);
    expect(res.stats.winRatePct).toBe(100);
    expect(res.stats.totalPnlR).toBeGreaterThanOrEqual(1.9);
    expect(res.boxes.some((b) => b.id.startsWith("orb-ind-or-"))).toBe(true);
    expect(res.boxes.some((b) => b.id.startsWith("orb-ind-fvg-"))).toBe(true);
    expect(res.markers.some((m) => m.text === "ORB BUY")).toBe(true);
    expect(res.segments.length).toBeGreaterThanOrEqual(3);

    const resH1 = buildOrbChartIndicator({
      candles: tradingCandles,
      symbol: "US30",
      timeframe: "h1",
      decimals: 2,
    });
    expect(resH1.stats.unsupportedTimeframe).toBe(true);
    expect(resH1.stats.recommendedTimeframe).toBe("m15");
    expect(resH1.boxes.length).toBe(0);

    // SSR render OrbIndicatorHud for both active M5 stats and H1 prompt
    const rootHud = createRootRoute({
      component: () =>
        React.createElement(
          React.Fragment,
          null,
          React.createElement(OrbIndicatorHud, {
            stats: res.stats,
            visible: true,
            isVi: true,
          }),
          React.createElement(OrbIndicatorHud, {
            stats: resH1.stats,
            visible: true,
            isVi: true,
            onSelectTimeframe: () => {},
          }),
        ),
    });
    const routerHud = createRouter({
      routeTree: rootHud,
      history: createMemoryHistory({ initialEntries: ["/"] }),
    });
    await routerHud.load();
    const htmlHud = renderToString(React.createElement(RouterProvider, { router: routerHud }));
    expect(htmlHud).toContain("ORB + FVG");
    expect(htmlHud).toContain('data-hud-position="bottom-right"');
    expect(htmlHud).toContain("Chọn vị trí bảng ORB");
    expect(htmlHud).toContain("100%");
    expect(htmlHud).toContain("Chuyển M15");
  });
});
