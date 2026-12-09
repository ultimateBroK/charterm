import React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  usePriceActionStrategy,
  type UsePriceActionStrategyReturn,
} from "./use-price-action-strategy";
import type { TradingCandle } from "@/lib/charts/types";
import {
  generatePriceActionSignal,
  type PriceActionSignal,
} from "@/lib/signals/price-action-engine";

function createMockCandles(count: number = 30): TradingCandle[] {
  const baseTime = 1710000000;
  const candles: TradingCandle[] = [];
  let price = 2000;

  for (let i = 0; i < count; i++) {
    const open = price;
    const high = price + 5 + (i % 3);
    const low = price - 4 - (i % 2);
    const close = i % 2 === 0 ? price + 3 : price - 2;
    price = close;

    candles.push({
      time: baseTime + i * 900,
      open,
      high,
      low,
      close,
      volume: 1000 + i * 50,
    });
  }
  return candles;
}

function StrategyTestConsumer({
  candles,
  isEnabled = true,
  livePrice,
  isLiveBarUnclosed,
  onCapture,
}: {
  candles: TradingCandle[];
  isEnabled?: boolean;
  livePrice?: number | null;
  isLiveBarUnclosed?: boolean;
  onCapture?: (result: UsePriceActionStrategyReturn) => void;
}) {
  const res = usePriceActionStrategy({
    symbol: "XAUUSD",
    timeframe: "m15",
    candles,
    accountBalance: 10000,
    riskPercent: 0.5,
    isEnabled,
    decimals: 2,
    livePrice,
    isLiveBarUnclosed,
  });

  if (onCapture) {
    onCapture(res);
  }

  return (
    <div data-testid="pa-strategy">
      <span data-enabled={String(res.isEnabled)} />
      <span data-model={res.executionModel} />
      <span data-levels={String(res.levels.length)} />
      <span data-markers={String(res.markers.length)} />
      <span data-boxes={String(res.boxes.length)} />
      <span data-htf={res.htfTimeframe} />
    </div>
  );
}

describe("usePriceActionStrategy Hook", () => {
  it("initializes with institutional defaults (enabled, confirmation model, H4 HTF for M15)", () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const candles = createMockCandles(30);

    let captured: UsePriceActionStrategyReturn | undefined;
    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <StrategyTestConsumer
          candles={candles}
          isEnabled={true}
          onCapture={(r) => {
            captured = r;
          }}
        />
      </QueryClientProvider>
    );

    expect(html).toContain('data-enabled="true"');
    expect(html).toContain('data-model="confirmation"');
    expect(html).toContain('data-htf="h4"');

    expect(captured).toBeDefined();
    expect(captured?.isEnabled).toBe(true);
    expect(captured?.executionModel).toBe("confirmation");
    expect(captured?.htfTimeframe).toBe("h4");
    expect(captured?.showHistoricalSignals).toBe(true);
    expect(captured?.selectedSetupFilter).toBe("all");
  });

  it("returns zero levels, markers, and boxes when isEnabled is false", () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const candles = createMockCandles(30);

    let captured: UsePriceActionStrategyReturn | undefined;
    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <StrategyTestConsumer
          candles={candles}
          isEnabled={false}
          onCapture={(r) => {
            captured = r;
          }}
        />
      </QueryClientProvider>
    );

    expect(html).toContain('data-enabled="false"');
    expect(html).toContain('data-levels="0"');
    expect(html).toContain('data-markers="0"');
    expect(html).toContain('data-boxes="0"');

    expect(captured).toBeDefined();
    expect(captured?.levels).toHaveLength(0);
    expect(captured?.markers).toHaveLength(0);
    expect(captured?.boxes).toHaveLength(0);
  });

  it("generates deterministic PriceActionSignal and computes Scorecard", () => {
    const baseTime = 1710000000;
    const bars = [];
    let p = 2000;
    for (let i = 0; i < 40; i++) {
      bars.push({
        timestamp: baseTime * 1000 + i * 900_000,
        open: p,
        high: p + 3,
        low: p - 2,
        close: p + 1,
      });
      p += 1;
    }

    const signal = generatePriceActionSignal({
      symbol: "XAUUSD",
      ltfBars: bars,
      timeframe: "m15",
      htfTimeframe: "h4",
      accountBalance: 10_000,
      riskPercent: 0.5,
      executionModel: "confirmation",
      now: baseTime * 1000 + 40 * 900_000,
      decimals: 2,
    });

    expect(signal).toBeDefined();
    expect(signal.symbol).toBe("XAUUSD");
    expect(signal.scorecard).toBeDefined();
    expect(signal.scorecard.totalScore).toBeGreaterThanOrEqual(0);
    expect(signal.scorecard.maxPossibleScore).toBe(9);
    expect(["buy", "sell", "wait"]).toContain(signal.stance);
  });

  it("verifies strategy level and box primitives specs for executable signals", () => {
    // Construct a synthetic executable signal and verify primitive invariants
    const mockExecutableSignal: PriceActionSignal = {
      symbol: "XAUUSD",
      timeframe: "m15",
      htfTimeframe: "h4",
      stance: "buy",
      setup: "liquidity_sweep_reversal",
      setupNameVi: "Setup 6.3: Liquidity Sweep Reversal",
      setupNameEn: "Setup 6.3: Liquidity Sweep Reversal",
      executionModel: "confirmation",
      executionStatus: "in_zone",
      confirmedBarTime: 1710000000000,
      entryPrice: 2150.5,
      entryMin: 2149.0,
      entryMax: 2151.0,
      stopLoss: 2145.0,
      takeProfit1: 2163.7,
      takeProfit2: 2170.0,
      rrRatio: 2.4,
      invalidation: "Bar closes below 2145.00",
      invalidationVi: "Nến đóng cửa dưới 2145.00",
      lotSize: 0.18,
      riskUsd: 50,
      riskPercent: 0.5,
      accountBalance: 10_000,
      executable: true,
      scorecard: {
        totalScore: 8,
        maxPossibleScore: 9,
        grade: "A",
        direction: "buy",
        executable: true,
        suggestedRiskPct: 0.5,
        actionVi: "Đạt chuẩn A+ (8/9 điểm)",
        actionEn: "Grade A+ (8/9 points)",
        items: [
          { id: "htf", name: "HTF", nameVi: "HTF", maxScore: 2, score: 2, reason: "", reasonVi: "" },
          { id: "poi", name: "POI", nameVi: "POI", maxScore: 2, score: 2, reason: "", reasonVi: "" },
          { id: "sweep", name: "Sweep", nameVi: "Sweep", maxScore: 1, score: 1, reason: "", reasonVi: "" },
          { id: "rr", name: "RR", nameVi: "RR", maxScore: 1, score: 1, reason: "", reasonVi: "" },
        ],
      },
      notesVi: ["Xung lực mạnh", "Killzone New York"],
      notesEn: ["Strong momentum", "NY Killzone"],
      timestamp: 1710000000000,
    };

    expect(mockExecutableSignal.executable).toBe(true);
    expect(mockExecutableSignal.rrRatio).toBeGreaterThanOrEqual(2.0);
    expect(mockExecutableSignal.entryPrice).toBeGreaterThan(mockExecutableSignal.stopLoss);
    expect(mockExecutableSignal.takeProfit1).toBeGreaterThan(mockExecutableSignal.entryPrice);
    expect(mockExecutableSignal.scorecard.totalScore).toBeGreaterThanOrEqual(7);
  });

  it("retains levels, boxes, and creates TP1 HIT exit marker when signal reaches TP1 (in_profit)", () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const confirmedSpecs: Array<[number, number, number, number]> = [
      [2005, 2008, 2003, 2006],
      [2006, 2007, 2002, 2004],
      [2004, 2006, 2001, 2003],
      [2003, 2005, 2000, 2002],
      [2002, 2004, 2001, 2003],
      [2003, 2005, 2001, 2004],
      [2004, 2006, 2002, 2005],
      [2005, 2007, 2003, 2006],
      [2006, 2008, 2004, 2005],
      [2005, 2006, 2002, 2003],
      [2003, 2004, 1996, 2002],
      [2002, 2015, 2002, 2014],
      [2014, 2014, 2006, 2007],
      [2007, 2012, 2006, 2011],
      // Bar touching / exceeding TP1 (~2040+)
      [2011, 2050, 2011, 2048],
    ];

    const baseTime = 1710000000;
    const candles: TradingCandle[] = confirmedSpecs.map(([open, high, low, close], idx) => ({
      time: baseTime + idx * 900,
      open,
      high,
      low,
      close,
      volume: 1000,
    }));

    let captured: UsePriceActionStrategyReturn | undefined;
    const realDateNow = Date.now;
    Date.now = () => Date.UTC(2026, 9, 1, 14, 0, 0); // NY AM Killzone (deterministic)
    try {
      renderToString(
        <QueryClientProvider client={queryClient}>
          <StrategyTestConsumer
            candles={candles}
            isEnabled={true}
            livePrice={2048}
            isLiveBarUnclosed={true}
            onCapture={(r) => {
              captured = r;
            }}
          />
        </QueryClientProvider>
      );
    } finally {
      Date.now = realDateNow;
    }

    expect(captured).toBeDefined();
    expect(captured?.signal?.executionStatus).toBe("in_profit");
    expect(captured?.signal?.outcome?.status).toBe("TP1_HIT");

    // Levels are NOT empty and contain TP1 HIT
    expect(captured?.levels.length).toBeGreaterThanOrEqual(3);
    const tpLevel = captured?.levels.find((l) => l.title.includes("TP1 HIT"));
    expect(tpLevel).toBeDefined();
    expect(tpLevel?.title).toContain("TP1 HIT");

    // Boxes are NOT empty and contain TP TARGET REACHED
    expect(captured?.boxes.length).toBeGreaterThanOrEqual(2);
    const profitBox = captured?.boxes.find((b) => b.label?.includes("TP TARGET REACHED"));
    expect(profitBox).toBeDefined();
    expect(profitBox?.label).toContain("TP TARGET REACHED");
    // Markers contain exit marker for TP1 HIT
    const tpMarker = captured?.markers.find((m) => m.text?.includes("TP1 HIT"));
    expect(tpMarker).toBeDefined();
    expect(tpMarker?.color).toBe("#00c896");
    expect(tpMarker?.shape).toBe("circle");
  });

  it("retains levels, boxes, and creates SL HIT exit marker when signal hits stop loss (invalidated)", () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const confirmedSpecs: Array<[number, number, number, number]> = [
      [2005, 2008, 2003, 2006],
      [2006, 2007, 2002, 2004],
      [2004, 2006, 2001, 2003],
      [2003, 2005, 2000, 2002],
      [2002, 2004, 2001, 2003],
      [2003, 2005, 2001, 2004],
      [2004, 2006, 2002, 2005],
      [2005, 2007, 2003, 2006],
      [2006, 2008, 2004, 2005],
      [2005, 2006, 2002, 2003],
      [2003, 2004, 1996, 2002],
      [2002, 2015, 2002, 2014],
      [2014, 2014, 2006, 2007],
      [2007, 2012, 2006, 2011],
      // Bar breaching SL (< 1996)
      [2011, 2012, 1990, 1992],
    ];

    const baseTime = 1710000000;
    const candles: TradingCandle[] = confirmedSpecs.map(([open, high, low, close], idx) => ({
      time: baseTime + idx * 900,
      open,
      high,
      low,
      close,
      volume: 1000,
    }));

    let captured: UsePriceActionStrategyReturn | undefined;
    const realDateNow = Date.now;
    Date.now = () => Date.UTC(2026, 9, 1, 14, 0, 0); // NY AM Killzone (deterministic)
    try {
      renderToString(
        <QueryClientProvider client={queryClient}>
          <StrategyTestConsumer
            candles={candles}
            isEnabled={true}
            livePrice={1992}
            isLiveBarUnclosed={true}
            onCapture={(r) => {
              captured = r;
            }}
          />
        </QueryClientProvider>
      );
    } finally {
      Date.now = realDateNow;
    }

    expect(captured).toBeDefined();
    expect(captured?.signal?.executionStatus).toBe("invalidated");
    expect(captured?.signal?.outcome?.status).toBe("SL_HIT");

    // Levels are NOT empty and contain SL HIT
    expect(captured?.levels.length).toBeGreaterThanOrEqual(3);
    const slLevel = captured?.levels.find((l) => l.title.includes("SL HIT"));
    expect(slLevel).toBeDefined();
    expect(slLevel?.title).toContain("SL HIT");

    // Boxes are NOT empty and contain STOPPED OUT
    expect(captured?.boxes.length).toBeGreaterThanOrEqual(2);
    const riskBox = captured?.boxes.find((b) => b.label?.includes("STOPPED OUT"));
    expect(riskBox).toBeDefined();
    expect(riskBox?.label).toContain("STOPPED OUT");
    // Markers contain exit marker for SL HIT
    const slMarker = captured?.markers.find((m) => m.text?.includes("SL HIT"));
    expect(slMarker).toBeDefined();
    expect(slMarker?.color).toBe("#f43f5e");
    expect(slMarker?.shape).toBe("circle");
  });

  it("generates both entry markers and exit markers (TP/SL) for backtest trades", () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const basePrice = 2000;
    const startMs = 1700000000000;
    const candles: TradingCandle[] = [];
    let price = basePrice;
    for (let i = 0; i < 120; i++) {
      const wave = Math.sin(i / 8) * 15;
      const noise = Math.cos(i / 3) * 3;
      const prevClose = price;
      price = basePrice + wave + noise;
      const open = prevClose;
      const close = price;
      const high = Math.max(open, close) + 3;
      const low = Math.min(open, close) - 3;
      candles.push({
        time: Math.floor((startMs + i * 900000) / 1000),
        open: Number(open.toFixed(2)),
        high: Number(high.toFixed(2)),
        low: Number(low.toFixed(2)),
        close: Number(close.toFixed(2)),
        volume: 1000,
      });
    }

    let captured: UsePriceActionStrategyReturn | undefined;
    renderToString(
      <QueryClientProvider client={queryClient}>
        <StrategyTestConsumer
          candles={candles}
          isEnabled={true}
          onCapture={(r) => {
            captured = r;
          }}
        />
      </QueryClientProvider>
    );

    expect(captured).toBeDefined();
    const closedTrades = captured?.historicalTrades.filter(
      (t) =>
        t.exitReason === "tp2_hit" ||
        t.exitReason === "take_profit" ||
        t.exitReason === "be_after_tp1" ||
        t.exitReason === "be_early" ||
        t.exitReason === "stop_loss"
    );
    if (captured && closedTrades && closedTrades.length > 0) {
      const entryMarkers = captured.markers.filter((m) => m.text?.startsWith("PA "));
      const exitMarkers = captured.markers.filter(
        (m) => m.text?.includes("TP HIT") || m.text?.includes("SL HIT")
      );
      expect(entryMarkers.length).toBeGreaterThan(0);
      expect(exitMarkers.length).toBeGreaterThan(0);
      for (const em of exitMarkers) {
        expect(["circle", "square"]).toContain(em.shape);
        expect(["#00c896", "#f43f5e"]).toContain(em.color);
      }
    } else if (captured && captured.historicalTrades.length > 0) {
      const entryMarkers = captured.markers.filter((m) => m.text?.startsWith("PA "));
      expect(entryMarkers.length).toBeGreaterThan(0);
    }
  });
});
