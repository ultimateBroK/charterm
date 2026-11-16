import React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "bun:test";
import {
  isIndicatorDatasetChanged,
  useTerminalAnnotations,
} from "./use-terminal-annotations";
import { DEFAULT_INDICATORS } from "@/lib/desk/indicator-profiles";
import { DEFAULT_TRADE_OVERLAY_CONFIG } from "@/lib/desk/trade-overlays";
import type { TradingCandle } from "@/lib/charts/types";
import type { Mt5Position } from "@/lib/mt5/types";

function AnnotationsTestConsumer({
  candles,
  positions,
  symbol,
  timeframe,
  onCapture,
}: {
  candles: TradingCandle[];
  positions: Mt5Position[];
  symbol: string;
  timeframe: string;
  onCapture: (res: ReturnType<typeof useTerminalAnnotations>) => void;
}) {
  const result = useTerminalAnnotations({
    candles,
    liveCandle: null,
    seriesData: null,
    smcData: null,
    positions,
    history: [],
    symbol,
    timeframe,
    indicators: DEFAULT_INDICATORS,
    tradeOverlayConfig: DEFAULT_TRADE_OVERLAY_CONFIG,
    locale: "vi",
    isDark: true,
    brokerOffsetHours: 2,
  });
  onCapture(result);
  return <div data-segments={result.combinedSegments.length} />;
}

describe("useTerminalAnnotations", () => {
  it("detects dataset changes immediately across timeframe and symbol switches even with same lastBar time", () => {
    const sharedTopOfHour = 1763308800;
    const h1Candles: TradingCandle[] = [
      { time: sharedTopOfHour - 3600, open: 2900, high: 2910, low: 2895, close: 2905 },
      { time: sharedTopOfHour, open: 2905, high: 2920, low: 2900, close: 2915 },
    ];
    const m15Candles: TradingCandle[] = [
      { time: sharedTopOfHour - 900, open: 2908, high: 2912, low: 2904, close: 2910 },
      { time: sharedTopOfHour, open: 2910, high: 2920, low: 2909, close: 2915 },
    ];

    expect(
      isIndicatorDatasetChanged(
        { symbol: "XAUUSD", timeframe: "h1", candles: h1Candles },
        { symbol: "XAUUSD", timeframe: "m15", candles: m15Candles },
      ),
    ).toBe(true);

    expect(
      isIndicatorDatasetChanged(
        { symbol: "XAUUSD", timeframe: "h1", candles: h1Candles },
        { symbol: "EURUSD", timeframe: "h1", candles: h1Candles },
      ),
    ).toBe(true);

    // Same dataset on intra-bar live tick should not force immediate sync
    expect(
      isIndicatorDatasetChanged(
        { symbol: "XAUUSD", timeframe: "m15", candles: m15Candles },
        {
          symbol: "XAUUSD",
          timeframe: "m15",
          candles: [
            m15Candles[0]!,
            { ...m15Candles[1]!, close: 2916 },
          ],
        },
      ),
    ).toBe(false);
  });

  it("produces open position ray and levels for current timeframe candles", () => {
    const base = Math.floor(Date.now() / 1000) - 7200;
    const candles: TradingCandle[] = [
      { time: base, open: 2900, high: 2910, low: 2895, close: 2905 },
      { time: base + 3600, open: 2905, high: 2925, low: 2902, close: 2920 },
    ];
    const positions: Mt5Position[] = [
      {
        ticket: 888,
        symbol: "XAUUSD",
        type: "BUY",
        volume: 0.5,
        openPrice: 2908,
        currentPrice: 2920,
        sl: 2895,
        tp: 2945,
        profit: 600,
        swap: 0,
        commission: 0,
        openTime: new Date((base + 4200) * 1000).toISOString(),
      },
    ];

    let captured: ReturnType<typeof useTerminalAnnotations> | null = null;
    renderToString(
      <AnnotationsTestConsumer
        candles={candles}
        positions={positions}
        symbol="XAUUSD"
        timeframe="h1"
        onCapture={(res) => {
          captured = res;
        }}
      />,
    );

    expect(captured).not.toBeNull();
    const ray = captured!.combinedSegments.find((s) => s.id === "pos-ray-888");
    expect(ray).toBeDefined();
    expect(ray?.extend).toBe("right");
    expect(captured!.combinedLevels.length).toBe(2);
  });
});
