import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { CandleDatum } from "@/components/charts/candlestick-chart";
import {
  computeSmartYDomain,
  isCurrentPriceLabel,
  mapSpecToChartOverlays,
  parseInlineChartSpec,
  resolveChartSteps,
  resolveReactionMarkers,
} from "./inline-chart-spec";

const SAMPLE_CANDLES: CandleDatum[] = [
  { t: "12-09 18:00", open: 3770, high: 3780, low: 3765, close: 3775, isUp: true },
  { t: "12-09 18:15", open: 3775, high: 3785, low: 3717.8, close: 3732, isUp: false },
  { t: "12-09 18:30", open: 3732, high: 3782, low: 3730, close: 3778, isUp: true },
  { t: "12-09 18:45", open: 3778, high: 3786, low: 3772, close: 3781.36, isUp: true },
];

describe("inline-chart-spec", () => {
  it("returns null for incomplete streaming JSON", () => {
    assert.equal(parseInlineChartSpec('{"symbol": "XAUUSD", "tf": "m15"'), null);
    assert.equal(parseInlineChartSpec(""), null);
  });

  it("parses valid chart spec with reactions & steps, normalizes symbol/tf, and orders band bounds", () => {
    const spec = parseInlineChartSpec(
      JSON.stringify({
        symbol: "xauusd",
        tf: "M15",
        levels: [
          { price: 3788, label: "SL", kind: "sl" },
          { price: "3768.5", label: "Sell", kind: "sell" },
          { price: 0, label: "Ignored", kind: "tp" },
        ],
        bands: [{ top: 3765, bottom: 3770, label: "OB", kind: "sell" }],
        reactions: [{ price: 3717.8, label: "Quét đáy + rút chân", kind: "sweep" }],
        steps: [
          { step: 1, title: "Quét đáy", desc: "Chạm 3717.8 rút chân", highlightLevels: [3717.8] },
        ],
      }),
    );

    assert.ok(spec);
    assert.equal(spec.symbol, "XAUUSD");
    assert.equal(spec.tf, "m15");
    assert.equal(spec.levels.length, 2);
    assert.equal(spec.bands.length, 1);
    assert.equal(spec.bands[0]?.top, 3770);
    assert.equal(spec.bands[0]?.bottom, 3765);
    assert.equal(spec.reactions.length, 1);
    assert.equal(spec.steps.length, 1);
  });

  it("suppresses colliding ReferenceLine labels when two levels sit too close vertically", () => {
    const spec = parseInlineChartSpec(
      JSON.stringify({
        symbol: "XAUUSD",
        tf: "m15",
        levels: [
          { price: 3777.5, label: "Entry BUY", kind: "buy" },
          { price: 3775.0, label: "PD Low", kind: "support" },
          { price: 3806.6, label: "TP1", kind: "tp" },
        ],
      }),
    )!;

    const overlays = mapSpecToChartOverlays(spec, { yDomain: [3710, 3820] });
    // Entry BUY (higher priority) keeps label; PD Low (2.5 pts away < 11% span) hides on-canvas label
    assert.equal(overlays.levels[0]?.showLabel, true);
    assert.equal(overlays.levels[1]?.showLabel, false);
    assert.equal(overlays.levels[2]?.showLabel, true);
  });

  it("locates reaction candle bars accurately and synthesizes fallback steps", () => {
    const spec = parseInlineChartSpec(
      JSON.stringify({
        symbol: "XAUUSD",
        tf: "m15",
        levels: [
          { price: 3806.6, label: "TP1", kind: "tp" },
          { price: 3777.5, label: "Entry BUY", kind: "buy" },
          { price: 3758.5, label: "SL", kind: "sl" },
        ],
        bands: [{ top: 3778, bottom: 3769.4, label: "Vùng BUY", kind: "buy" }],
        reactions: [{ price: 3717.8, label: "Quét đáy", kind: "sweep" }],
      }),
    )!;

    const { markers, resolved } = resolveReactionMarkers(SAMPLE_CANDLES, spec);
    assert.equal(resolved.length, 1);
    assert.equal(resolved[0]?.barIndex, 1);
    assert.equal(resolved[0]?.timeLabel, "12-09 18:15");
    assert.equal(markers[0]?.index, 1);

    const steps = resolveChartSteps(spec, resolved);
    assert.equal(steps.length, 3);

    const domain = computeSmartYDomain(SAMPLE_CANDLES, spec.levels, spec.bands, true);
    assert.ok(domain && domain[0] < 3717.8 && domain[1] > 3806.6);
  });

  it("detects AI-emitted current-price labels, uses S/R fallback text, and flags approximate reactions without shifting bars", () => {
    assert.equal(isCurrentPriceLabel("Giá"), true);
    assert.equal(isCurrentPriceLabel("  Current: "), true);
    assert.equal(isCurrentPriceLabel("Giá hiện tại"), true);
    assert.equal(isCurrentPriceLabel("Entry BUY"), false);
    assert.equal(isCurrentPriceLabel("R H1/M30"), false);

    const spec = parseInlineChartSpec(
      JSON.stringify({
        symbol: "XAUUSD",
        tf: "m15",
        levels: [{ price: 3777.5, label: "Entry BUY", kind: "buy" }],
        bands: [{ top: 3778, bottom: 3769.4, label: "Vùng mua", kind: "buy" }],
        reactions: [
          { price: 3717.8, label: "Quét đáy A", kind: "sweep" },
          { price: 3718.0, label: "Quét đáy B", kind: "sweep" },
          { price: 3786, label: "Từ chối đỉnh", kind: "reject", barOffset: 0 },
        ],
      }),
    )!;

    const { resolved } = resolveReactionMarkers(SAMPLE_CANDLES, spec);
    assert.equal(resolved.length, 3);
    assert.equal(resolved[0]?.barIndex, 1);
    assert.equal(resolved[0]?.approximate, true);
    // Must not silently shift the second reaction to bar 0
    assert.equal(resolved[1]?.barIndex, 1);
    assert.equal(resolved[1]?.approximate, true);
    assert.equal(resolved[2]?.barIndex, 3);
    assert.equal(resolved[2]?.approximate, false);

    const steps = resolveChartSteps(spec, resolved);
    assert.ok(steps.every((s) => !s.title.includes("OB") && !s.title.includes("FVG")));
  });
});
