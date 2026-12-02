import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { ChartTemplateButton } from "./chart-template-button";
import { PRESETS } from "@/lib/desk/indicator-profiles";

describe("ChartTemplateButton Component", () => {
  it("renders trigger button with active preset label and h-7 geometry", () => {
    const html = renderToString(
      <ChartTemplateButton
        indicators={PRESETS.trend_pullback}
        onIndicatorsChange={() => {}}
      />
    );

    // Geometry & styling
    expect(html).toContain("h-7");
    expect(html).toContain("rounded-md");
    expect(html).toContain("font-mono");
    expect(html).toContain("text-xs");

    // Combo 1 label & HoverCard trigger
    expect(html).toContain("Thuận Sóng");
    expect(html).toContain("data-slot=\"hover-card-trigger\"");
  });

  it("updates label when preset is trend_mtf or clean", () => {
    const trendHtml = renderToString(
      <ChartTemplateButton
        indicators={PRESETS.trend_mtf}
        onIndicatorsChange={() => {}}
      />
    );
    expect(trendHtml).toContain("Xu Hướng");

    const cleanHtml = renderToString(
      <ChartTemplateButton
        indicators={PRESETS.clean}
        onIndicatorsChange={() => {}}
      />
    );
    expect(cleanHtml).toContain("Nến Trơn");
  });
  it("updates label when preset is sweep_reversal, range_reversion, or smc_pro", () => {
    const sweepHtml = renderToString(
      <ChartTemplateButton
        indicators={PRESETS.sweep_reversal}
        onIndicatorsChange={() => {}}
      />
    );
    expect(sweepHtml).toContain("Săn Sweep");

    const rangeHtml = renderToString(
      <ChartTemplateButton
        indicators={PRESETS.range_reversion}
        onIndicatorsChange={() => {}}
      />
    );
    expect(rangeHtml).toContain("Biên VWAP");

    const smcProHtml = renderToString(
      <ChartTemplateButton
        indicators={PRESETS.smc_pro}
        onIndicatorsChange={() => {}}
      />
    );
    expect(smcProHtml).toContain("Cổng A+");
  });


  it("shows custom label when indicators do not match any preset", () => {
    const customHtml = renderToString(
      <ChartTemplateButton
        indicators={{
          mtf_dash: true,
          ema: false,
          vwap: true,
          ob: false,
          liq: false,
          htf: false,
          kz: true,
          breaks: false,
          pp: false,
        }}
        onIndicatorsChange={() => {}}
      />
    );
    expect(customHtml).toContain("Tùy biến");
  });

  it("renders a click-only Popover trigger when openOnHover is false", () => {
    const html = renderToString(
      <ChartTemplateButton
        indicators={PRESETS.smc_pro}
        onIndicatorsChange={() => {}}
        openOnHover={false}
      />
    );

    expect(html).toContain("Cổng A+");
    expect(html).toContain("data-slot=\"popover-trigger\"");
    expect(html).not.toContain("data-slot=\"hover-card-trigger\"");
  });

  it("accepts clarityMode and onClarityModeChange props cleanly without altering trigger geometry", () => {
    const html = renderToString(
      <ChartTemplateButton
        indicators={PRESETS.smc_pro}
        onIndicatorsChange={() => {}}
        clarityMode="focus"
        onClarityModeChange={() => {}}
      />
    );
    expect(html).toContain("Cổng A+");
    expect(html).toContain("h-7");
  });
});
