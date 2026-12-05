import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { ChartTemplateButton } from "./chart-template-button";
import { PRESETS } from "@/lib/desk/indicator-profiles";

describe("ChartTemplateButton Component", () => {
  it("renders trigger button with active preset label and h-7 geometry", () => {
    const html = renderToString(
      <ChartTemplateButton
        indicators={PRESETS.pa_sr}
        onIndicatorsChange={() => {}}
      />
    );

    expect(html).toContain("h-7");
    expect(html).toContain("rounded-lg");
    expect(html).toContain("font-mono");
    expect(html).toContain("text-xs");
    expect(html).toContain("S/R · PA");
    expect(html).toContain("data-slot=\"hover-card-trigger\"");
  });

  it("updates label when preset is sr_pure or clean", () => {
    const srHtml = renderToString(
      <ChartTemplateButton
        indicators={PRESETS.sr_pure}
        onIndicatorsChange={() => {}}
      />
    );
    expect(srHtml).toContain("S/R Thuần");

    const cleanHtml = renderToString(
      <ChartTemplateButton
        indicators={PRESETS.clean}
        onIndicatorsChange={() => {}}
      />
    );
    expect(cleanHtml).toContain("Nến Trơn");
  });

  it("updates label when preset is pa_pure, smc_core, or unified_a_plus", () => {
    const paHtml = renderToString(
      <ChartTemplateButton
        indicators={PRESETS.pa_pure}
        onIndicatorsChange={() => {}}
      />
    );
    expect(paHtml).toContain("PA Thuần");

    const smcHtml = renderToString(
      <ChartTemplateButton
        indicators={PRESETS.smc_core}
        onIndicatorsChange={() => {}}
      />
    );
    expect(smcHtml).toContain("SMC Core");

    const unifiedHtml = renderToString(
      <ChartTemplateButton
        indicators={PRESETS.unified_a_plus}
        onIndicatorsChange={() => {}}
      />
    );
    expect(unifiedHtml).toContain("Hợp Lưu A+");
  });

  it("shows custom label when indicators do not match any preset", () => {
    const customHtml = renderToString(
      <ChartTemplateButton
        indicators={{
          ...PRESETS.clean,
          mtf_dash: true,
          vwap: true,
          kz: true,
        }}
        onIndicatorsChange={() => {}}
      />
    );
    expect(customHtml).toContain("Tùy biến");
  });

  it("renders a click-only Popover trigger when openOnHover is false", () => {
    const html = renderToString(
      <ChartTemplateButton
        indicators={PRESETS.unified_a_plus}
        onIndicatorsChange={() => {}}
        openOnHover={false}
      />
    );

    expect(html).toContain("Hợp Lưu A+");
    expect(html).toContain("data-slot=\"popover-trigger\"");
    expect(html).not.toContain("data-slot=\"hover-card-trigger\"");
  });

  it("renders without crashing and exposes clean template metadata without Auto-Focus toggle", () => {
    const html = renderToString(
      <ChartTemplateButton
        indicators={PRESETS.smc_core}
        onIndicatorsChange={() => {}}
      />
    );
    expect(html).toContain("SMC Core");
    expect(html).toContain("h-7");
    expect(html).not.toContain("Auto-Focus");
  });
});
