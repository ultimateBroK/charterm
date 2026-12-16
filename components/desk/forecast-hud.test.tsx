import React from "react";
import { describe, expect, it } from "bun:test";
import { renderToString } from "react-dom/server";
import { ForecastHud } from "@/components/desk/forecast-hud";
import { clampSubPaneRatio } from "@/components/charts/aurora/aurora-chart-state";
import { DEFAULT_INDICATOR_PARAMS } from "@/lib/desk/indicator-params";
import type { ForecastResult } from "@/lib/desk/forecast-indicator";
import { I18nProvider } from "@/lib/i18n";

const SAMPLE_RESULT: ForecastResult = {
  success: true,
  ready: true,
  totalBars: 1500,
  latestPUp: 0.63,
  latestDirection: "bull",
  series: [
    { index: 1499, time: 1700001800, pUp: 0.63, confidence: 0.26, signal: "bull" },
  ],
  trajectory: {
    anchorIndex: 1499,
    anchorTime: 1700001800,
    anchorPrice: 3623.27,
    analogCount: 24,
    meanSimilarity: 0.81,
    points: [
      { step: 1, time: 1700002700, p25: 3621.0, p50: 3625.5, p75: 3628.0 },
    ],
  },
  turningPoints: [
    {
      barIndex: 1495,
      time: 1700000900,
      direction: "bull",
      setupKind: "reversal",
      probability: 0.61,
      entry: 3620.0,
      stop: 3614.0,
      target: 3632.0,
      rrRatio: 2.0,
    },
  ],
  metrics: {
    evaluatedBars: 1440,
    baseRateUp: 0.51,
    dirAccuracy: 0.544,
    baselineMomentumAccuracy: 0.501,
    brierScore: 0.247,
    pinballLossMean: 0.74,
    baselineRwPinballLoss: 0.82,
    trajP50HitRate: 0.58,
    signalCount: 24,
    signalWinrate: 0.58,
    profitFactor: 1.55,
    maxDrawdownR: 1.6,
    turningPointCount: 8,
    turningPointWinrate: 0.625,
    turningPointExpectancyR: 0.18,
  },
};

describe("ForecastHud & sub-pane ratio clamping", () => {
  it("renders MTF-style 3-layer forecast HUD with direction, metrics, and position controls", () => {
    const html = renderToString(
      <I18nProvider locale="vi">
        <ForecastHud
          visible={true}
          forecastResult={SAMPLE_RESULT}
          forecastLoading={false}
          forecastError={null}
          params={DEFAULT_INDICATOR_PARAMS.forecast}
          decimals={2}
          onChangeDisplayMode={() => {}}
          chartTheme="light"
        />
      </I18nProvider>,
    );

    expect(html).toContain('data-testid="forecast-hud"');
    expect(html).toContain("ML");
    expect(html).toContain("63%");
    expect(html).toContain("H12");
    expect(html).toContain("Quỹ đạo");
    expect(html).toContain("Tín hiệu");
    expect(html).toContain("Cấu trúc");
    expect(html).toContain("Brier 0.247");
    expect(html).toContain("3625.50");
  });

  it("clamps sub-pane ratio safely within [0.10, 0.52]", () => {
    expect(clampSubPaneRatio(0.01)).toBe(0.10);
    expect(clampSubPaneRatio(0.95)).toBe(0.52);
    expect(clampSubPaneRatio(0.28)).toBe(0.28);
    expect(clampSubPaneRatio(Number.NaN)).toBe(0.22);
  });
});
