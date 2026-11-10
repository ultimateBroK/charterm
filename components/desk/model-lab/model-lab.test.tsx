import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { StageStepper } from "./stage-stepper";
import { FormulaCard } from "./formula-card";
import { PipelineView } from "./pipeline-view";
import { WorkbenchView } from "./workbench-view";
import { ValidationView } from "./validation-view";
import { QUANT_FORMULAS, runQuantPipeline, type QuantContext } from "@/lib/quant";
import { I18nProvider } from "@/lib/i18n";

const mockContext: QuantContext = {
  bars: [
    { timestamp: 1700000000000, open: 2000, high: 2010, low: 1995, close: 2005, volume: 100 },
    { timestamp: 1700003600000, open: 2005, high: 2015, low: 2000, close: 2012, volume: 150 },
  ],
  symbol: "XAUUSD",
  timeframe: "h1",
  accountBalance: 10000,
  riskPercent: 0.5,
  recentTrades: [],
};

const telemetry = runQuantPipeline(mockContext);

describe("Model Lab Components SSR Rendering", () => {
  it("renders StageStepper correctly", () => {
    const html = renderToString(
      <I18nProvider locale="vi">
        <StageStepper
          stages={telemetry.stages}
          activeStage="all"
          onSelectStage={() => {}}
        />
      </I18nProvider>
    );
    expect(html).toContain("Tất Cả (8 Tầng)");
    expect(html).toContain("Dữ Liệu &amp; Lợi Nhuận");
  });

  it("renders FormulaCard correctly", () => {
    const formula = QUANT_FORMULAS[0]!;
    const html = renderToString(
      <I18nProvider locale="en">
        <FormulaCard
          formula={formula}
          result={telemetry.stages[0]?.formulas[0]}
          interactive={true}
        />
      </I18nProvider>
    );
    expect(html).toContain(formula.id);
    expect(html).toContain(formula.name);
  });

  it("renders PipelineView with all 8 stages", () => {
    const html = renderToString(
      <I18nProvider locale="vi">
        <PipelineView telemetry={telemetry} />
      </I18nProvider>
    );
    expect(html).toContain("Tỷ Số Sharpe");
  });

  it("renders WorkbenchView with formula search and parameters", () => {
    const html = renderToString(
      <I18nProvider locale="en">
        <WorkbenchView context={mockContext} initialFormulaId="1.1" />
      </I18nProvider>
    );
    expect(html).toContain("1.1");
    expect(html).toContain("Search 48 formulas");
  });

  it("renders ValidationView with Monte Carlo and Deflated Sharpe sections", () => {
    const html = renderToString(
      <I18nProvider locale="vi">
        <ValidationView context={mockContext} />
      </I18nProvider>
    );
    expect(html).toContain("Monte Carlo");
    expect(html).toContain("Deflated Sharpe");
  });
});
