import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { RiskGuardSummaryBar } from "./risk-guard-summary-bar";
import type { Mt5AccountSummary } from "@/lib/mt5/types";

const mockAccount: Mt5AccountSummary = {
  login: 998877,
  name: "Playbook 2026 Test Account",
  broker: "Goat Funded Trader",
  server: "GFT-Demo-Server",
  balance: 100000,
  equity: 100250,
  margin: 0,
  freeMargin: 100250,
  marginLevel: 0,
  floatingProfit: 250,
  currency: "USD",
  leverage: 100,
  isLive: false,
  initialBalance: 100000,
  lastUpdated: new Date().toISOString(),
};

describe("RiskGuardSummaryBar Component", () => {
  it("renders prop firm badge, safety score, drawdown bars, and CTA", () => {
    const rawHtml = renderToString(
      <RiskGuardSummaryBar
        account={mockAccount}
        onNavigateToRules={() => {}}
      />
    );
    const html = rawHtml.replace(/<!--.*?-->/g, "");

    // Safety status & model
    expect(html).toContain("Điểm an toàn:");
    expect(html).toContain("An Toàn");

    // Drawdown bars
    expect(html).toContain("Lỗ trong ngày");
    expect(html).toContain("Lỗ tối đa (Max DD)");
    expect(html).toContain("Mục tiêu lãi");

    // Action CTA
    expect(html).toContain("Chi tiết luật quỹ &amp; Drawdown");
    expect(html).toContain("Mở rộng");
  });
});
