import { describe, expect, it } from "bun:test";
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

  it("renders InteractiveSmcCandlestickChart using PanelUI CandlestickChart without lightweight-charts", () => {
    const html = renderToString(<InteractiveSmcCandlestickChart />);
    expect(html).toContain("EUR/USD");
    expect(html).toContain("BSL/SSL");
    expect(html).toContain("FVG CE");
    expect(html).not.toContain("Lightweight Charts");
  });
});
