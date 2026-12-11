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
    expect(html).toContain("Vùng Phản Ứng");
    expect(html).toContain("data-slot=\"popover-trigger\"");
  });

  it("updates label when preset is pivot_range or clean", () => {
    const pivotHtml = renderToString(
      <ChartTemplateButton
        indicators={PRESETS.pivot_range}
        onIndicatorsChange={() => {}}
      />
    );
    expect(pivotHtml).toContain("Pivot · VWAP");

    const cleanHtml = renderToString(
      <ChartTemplateButton
        indicators={PRESETS.clean}
        onIndicatorsChange={() => {}}
      />
    );
    expect(cleanHtml).toContain("Nến Trơn");
  });

  it("updates label when preset is price_structure, smc_core, or xau_session_edge", () => {
    const structHtml = renderToString(
      <ChartTemplateButton
        indicators={PRESETS.price_structure}
        onIndicatorsChange={() => {}}
      />
    );
    expect(structHtml).toContain("Cấu Trúc Giá");

    const smcHtml = renderToString(
      <ChartTemplateButton
        indicators={PRESETS.smc_core}
        onIndicatorsChange={() => {}}
      />
    );
    expect(smcHtml).toContain("Chuyên SMC");

    const goldHtml = renderToString(
      <ChartTemplateButton
        indicators={PRESETS.xau_session_edge}
        onIndicatorsChange={() => {}}
      />
    );
    expect(goldHtml).toContain("Chuyên Vàng");

    const orbFvgHtml = renderToString(
      <ChartTemplateButton
        indicators={PRESETS.orb_fvg}
        onIndicatorsChange={() => {}}
      />
    );
    expect(orbFvgHtml).toContain("ORB · FVG");
  });

  it("keeps active preset label when breaks is toggled independently", () => {
    const html = renderToString(
      <ChartTemplateButton
        indicators={{
          ...PRESETS.xau_session_edge,
          breaks: true,
        }}
        onIndicatorsChange={() => {}}
      />
    );
    expect(html).toContain("Chuyên Vàng");
    expect(html).not.toContain("Tùy biến");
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
        indicators={PRESETS.xau_session_edge}
        onIndicatorsChange={() => {}}
        openOnHover={false}
      />
    );

    expect(html).toContain("Chuyên Vàng");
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
    expect(html).toContain("Chuyên SMC");
    expect(html).toContain("h-7");
    expect(html).not.toContain("Auto-Focus");
  });
});
