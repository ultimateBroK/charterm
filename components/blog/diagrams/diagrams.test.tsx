import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { renderToString } from "react-dom/server";
import { ActivityIcon } from "lucide-react";
import { MermaidDiagram } from "./mermaid-diagram";
import { LatexMath } from "./latex-math";
import { InteractiveSmcCandlestickChart } from "./interactive-smc-candlestick-chart";
import { BlogChartFrame } from "./blog-chart-frame";
import { NguyenSyCuongSlidev } from "../nguyen-sy-cuong-slidev";
import { EvilAdministrativeSpeedChart } from "./evil-charts/evil-administrative-speed-chart";
import { EvilCtqScoreDistributionChart } from "./evil-charts/evil-ctq-score-distribution-chart";
import { EvilDemocraticTransitionChart } from "./evil-charts/evil-democratic-transition-chart";
import { EvilEnergyPieChart } from "./evil-charts/evil-energy-pie-chart";
import { EvilFourEnginesChart } from "./evil-charts/evil-four-engines-chart";
import { EvilPersonaRadarChart } from "./evil-charts/evil-persona-radar-chart";
import { EvilRegimeCollapseChart } from "./evil-charts/evil-regime-collapse-chart";
import { EvilTransitRadarChart } from "./evil-charts/evil-transit-radar-chart";
import { EvilVinfastDebtTimelineChart } from "./evil-charts/evil-vinfast-debt-timeline-chart";
import { EvilVinhomesFinancialChart } from "./evil-charts/evil-vinhomes-financial-chart";
import { EvilViolenceCostChart } from "./evil-charts/evil-violence-cost-chart";
import { EvilWallstreetBubbleEvolutionChart } from "./evil-charts/evil-wallstreet-bubble-evolution-chart";
import { EvilWallstreetLeverageChart } from "./evil-charts/evil-wallstreet-leverage-chart";

describe("Blog diagram components (SSR safety & PanelUI compliance)", () => {
  it("renders MermaidDiagram SSR placeholder without touching window/document", () => {
    const html = renderToString(
      <MermaidDiagram
        title="Order Flow"
        chart="graph TD; A[Sweep]-->B[CHoCH];"
        description="SMC sequence"
      />,
    );
    expect(html).toContain("Order Flow");
    expect(html).toContain("SMC sequence");
  });

  it("MermaidDiagram adapts to active theme (light/dark) instead of hardcoding dark text on light card", () => {
    const src = readFileSync(
      join(process.cwd(), "components/blog/diagrams/mermaid-diagram.tsx"),
      "utf8",
    );
    expect(src).toContain("useTheme");
    expect(src).toContain("resolvedTheme");
  });

  it("renders LatexMath SSR fallback cleanly without crashing", () => {
    const html = renderToString(
      <LatexMath
        title="Equilibrium"
        math="CE = \frac{H + L}{2}"
        description="50% midpoint"
      />,
    );
    expect(html).toContain("Equilibrium");
    expect(html).toContain("50% midpoint");
  });

  it("renders InteractiveSmcCandlestickChart using valid CandlestickChart colors and 4-decimal formatting", () => {
    const html = renderToString(<InteractiveSmcCandlestickChart />);
    expect(html).toContain("EUR/USD");
    expect(html).toContain("BSL/SSL");
    expect(html).toContain("FVG CE");
    expect(html).not.toContain("Lightweight Charts");
    expect(html).not.toContain('stroke="bear"');
    expect(html).not.toContain('stroke="warn"');

    const src = readFileSync(
      join(process.cwd(), "components/blog/diagrams/interactive-smc-candlestick-chart.tsx"),
      "utf8",
    );
    expect(src).toContain('color="destructive"');
    expect(src).toContain('color="warning"');
    expect(src).toContain(".toFixed(4)");
    expect(src).not.toContain('color="bear"');
    expect(src).not.toContain('color="warn"');
  });

  it("renders BlogChartFrame with PanelUI Frame and semantic tone", () => {
    const html = renderToString(
      <BlogChartFrame
        title="Khung biểu đồ"
        description="Mô tả ngắn"
        icon={ActivityIcon}
        badge="PANELUI"
        tone="info"
      >
        <div>Nội dung</div>
      </BlogChartFrame>,
    );
    expect(html).toContain('data-slot="frame"');
    expect(html).toContain("Khung biểu đồ");
    expect(html).toContain("PANELUI");
  });

  it("renders NguyenSyCuongSlidev with PanelUI Frame, Toolbar, and Progress", () => {
    const html = renderToString(<NguyenSyCuongSlidev />);
    expect(html).toContain('data-slot="frame"');
    expect(html).toContain('data-slot="toolbar"');
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('data-slot="button-group"');
    expect(html).toContain("Slidev Deck");
    expect(html).not.toContain("bg-slate-950");
  });

  it("renders all 13 blog evil-charts with PanelUI Frame under SSR without crashing", () => {
    const tabbedCharts = [
      { name: "EvilCtqScoreDistributionChart", el: <EvilCtqScoreDistributionChart /> },
      { name: "EvilRegimeCollapseChart", el: <EvilRegimeCollapseChart /> },
      { name: "EvilViolenceCostChart", el: <EvilViolenceCostChart /> },
      { name: "EvilAdministrativeSpeedChart", el: <EvilAdministrativeSpeedChart /> },
      { name: "EvilDemocraticTransitionChart", el: <EvilDemocraticTransitionChart /> },
      { name: "EvilFourEnginesChart", el: <EvilFourEnginesChart /> },
      { name: "EvilPersonaRadarChart", el: <EvilPersonaRadarChart /> },
    ];
    for (const item of tabbedCharts) {
      const html = renderToString(item.el);
      expect(html).toContain('data-slot="frame"');
      expect(html).toContain('data-slot="tabs"');
    }

    const staticCharts = [
      <EvilEnergyPieChart key="energy" />,
      <EvilTransitRadarChart key="transit" />,
      <EvilVinfastDebtTimelineChart key="vinfast" />,
      <EvilVinhomesFinancialChart key="vinhomes" />,
      <EvilWallstreetBubbleEvolutionChart key="bubble" />,
      <EvilWallstreetLeverageChart key="leverage" />,
    ];
    for (const el of staticCharts) {
      const html = renderToString(el);
      expect(html).toContain('data-slot="frame"');
    }
  });
});
