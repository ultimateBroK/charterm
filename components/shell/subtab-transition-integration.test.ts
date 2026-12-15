import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { resolveSubtabDirection } from "@/lib/shell/page-transition";

describe("Hub subtab 120fps transitions", () => {
  it("wires SubtabTransitionStage across Macro and Portfolio pages", () => {
    const macroSrc = readFileSync(
      join(process.cwd(), "components/macro/macro-intelligence-page.tsx"),
      "utf8",
    );
    expect(macroSrc).toContain("SubtabTransitionStage");
    expect(macroSrc).toContain("MACRO_TAB_ORDER");

    const portfolioSrc = readFileSync(
      join(process.cwd(), "components/portfolio/portfolio-quant-page.tsx"),
      "utf8",
    );
    expect(portfolioSrc).toContain("SubtabTransitionStage");
    expect(portfolioSrc).toContain("PORTFOLIO_TAB_ORDER");
  });

  it("resolves directional subtab order consistently for Macro and Portfolio", () => {
    const macroOrder = ["sessions", "calendar", "correlation"] as const;
    expect(resolveSubtabDirection(macroOrder, "sessions", "calendar")).toBe("forward");
    expect(resolveSubtabDirection(macroOrder, "correlation", "sessions")).toBe("backward");

    const portfolioOrder = ["mt5", "journal", "shadow", "gate"] as const;
    expect(resolveSubtabDirection(portfolioOrder, "mt5", "shadow")).toBe("forward");
    expect(resolveSubtabDirection(portfolioOrder, "gate", "shadow")).toBe("backward");
  });
});
