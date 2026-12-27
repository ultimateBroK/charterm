import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { renderToString } from "react-dom/server";

import { TrendSignalsHud } from "@/components/desk/trend-signals-hud";
import type { Candle } from "@/lib/charts/types";
import { DEFAULT_INDICATOR_PARAMS } from "@/lib/desk/indicator-params";
import { buildTrendSignalsChartIndicator } from "@/lib/desk/trend-signals-indicator";

function makeCandles(count = 90): Candle[] {
  const out: Candle[] = [];
  let p = 2600;
  const base = 1710000000;
  for (let i = 0; i < count; i++) {
    const dir = Math.floor(i / 20) % 2 === 0 ? 1 : -1;
    const open = p;
    const close = open + dir * 4;
    out.push({
      time: base + i * 900,
      open,
      high: Math.max(open, close) + 2,
      low: Math.min(open, close) - 2,
      close,
      volume: 1000,
    });
    p = close;
  }
  return out;
}

describe("TrendSignalsHud", () => {
  it("renders Signal Credibility & Win Rate Stats and active TP/SL plan using semantic tokens", () => {
    const indicator = buildTrendSignalsChartIndicator({
      candles: makeCandles(100),
      params: {
        ...DEFAULT_INDICATOR_PARAMS.trend_signals,
        atrLen: 5,
        sensitivity: 1.5,
      },
      symbol: "XAUUSD",
      timeframe: "m15",
      decimals: 2,
      isDark: true,
      isVi: true,
    });

    const html = renderToString(
      <TrendSignalsHud
        visible={true}
        indicator={indicator}
        params={{
          ...DEFAULT_INDICATOR_PARAMS.trend_signals,
          atrLen: 5,
          sensitivity: 1.5,
        }}
        isVi={true}
      />,
    );

    expect(html).toContain('data-testid="trend-signals-hud"');
    expect(html).toContain("UY TÍN TÍN HIỆU");
    expect(html).toContain("TP1 (1R)");
    expect(html).toContain("TP2 (2R)");
    expect(html).toContain("TP3 (3R)");
    expect(html).toContain("BE");
    expect(html).toContain("SL");

    const src = readFileSync(
      join(process.cwd(), "components/desk/trend-signals-hud.tsx"),
      "utf8",
    );
    const paletteRe =
      /\b(bg|text|border|ring)-(emerald|amber|rose|red|green|blue|sky|cyan|indigo|violet|purple|zinc|slate)-[0-9]+/;
    expect(paletteRe.test(src)).toBe(false);
  });

  it("renders nothing when hidden or showPerfTable is false", () => {
    const indicator = buildTrendSignalsChartIndicator({
      candles: makeCandles(40),
      params: DEFAULT_INDICATOR_PARAMS.trend_signals,
      symbol: "XAUUSD",
      timeframe: "m15",
      decimals: 2,
    });

    expect(
      renderToString(
        <TrendSignalsHud
          visible={false}
          indicator={indicator}
          params={DEFAULT_INDICATOR_PARAMS.trend_signals}
          isVi={false}
        />,
      ),
    ).toBe("");

    expect(
      renderToString(
        <TrendSignalsHud
          visible={true}
          indicator={indicator}
          params={{ ...DEFAULT_INDICATOR_PARAMS.trend_signals, showPerfTable: false }}
          isVi={false}
        />,
      ),
    ).toBe("");
  });

  it("renders a compact per-pane card with chart theme and independent storage key for split mode", () => {
    const indicator = buildTrendSignalsChartIndicator({
      candles: makeCandles(100),
      params: { ...DEFAULT_INDICATOR_PARAMS.trend_signals, atrLen: 5, sensitivity: 1.5 },
      symbol: "BTCUSD",
      timeframe: "m5",
      decimals: 2,
      isDark: false,
      isVi: false,
    });
    expect(indicator).not.toBeNull();

    const html = renderToString(
      <TrendSignalsHud
        visible={true}
        indicator={indicator}
        params={{ ...DEFAULT_INDICATOR_PARAMS.trend_signals, atrLen: 5, sensitivity: 1.5 }}
        chartTheme="light"
        compact={true}
        positionStorageKey="charterm:trend-signals-hud-position:pane-1"
        isVi={false}
      />,
    );

    expect(html).toContain('data-hud-compact="true"');
    expect(html).toContain('data-chart-theme="light"');
    expect(html).toContain("w-[min(278px,calc(100%-4.25rem))]");
    expect(html).toContain("bottom-[calc(var(--aurora-time-scale-height,22px)+6px)]");
  });
});
