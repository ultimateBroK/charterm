import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { renderToString } from "react-dom/server";
import { MermaidDiagram } from "./mermaid-diagram";
import { LatexMath } from "./latex-math";
import { InteractiveSmcCandlestickChart } from "./interactive-smc-candlestick-chart";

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
});
