import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { ChartTemplateButton } from "./chart-template-button";
import { PRESETS } from "@/lib/desk/indicator-profiles";

describe("ChartTemplateButton Component", () => {
  it("renders trigger button with active preset label and h-7 geometry", () => {
    const html = renderToString(
      <ChartTemplateButton
        indicators={PRESETS.smc_blocks}
        onIndicatorsChange={() => {}}
      />
    );

    // Geometry & styling
    expect(html).toContain("h-7");
    expect(html).toContain("rounded-md");
    expect(html).toContain("font-mono");
    expect(html).toContain("text-xs");

    // SMC Blocks label & HoverCard trigger
    expect(html).toContain("SMC Blocks");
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
  it("updates label when preset is pivots or smc_pro", () => {
    const pivotsHtml = renderToString(
      <ChartTemplateButton
        indicators={PRESETS.pivots}
        onIndicatorsChange={() => {}}
      />
    );
    expect(pivotsHtml).toContain("Pivot Points");

    const smcProHtml = renderToString(
      <ChartTemplateButton
        indicators={PRESETS.smc_pro}
        onIndicatorsChange={() => {}}
      />
    );
    expect(smcProHtml).toContain("SMC Pro");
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

    expect(html).toContain("SMC Pro");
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
    expect(html).toContain("SMC Pro");
    expect(html).toContain("h-7");
  });
});
