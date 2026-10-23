import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { RiskGuardCard } from "./risk-guard-card";
import type { Mt5AccountSummary, Mt5HistoryTrade } from "@/lib/mt5/types";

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

describe("RiskGuardCard Component", () => {
  it("renders live reset countdown and formula pill in Card 1", () => {
    const rawHtml = renderToString(<RiskGuardCard account={mockAccount} />);
    const html = rawHtml.replace(/<!--.*?-->/g, "");

    // Contains Reset info
    expect(html).toContain("Reset sau");
    expect(html).toContain("Giờ Reset ngày");
    expect(html).toContain("Mốc:");
    // Contains day start and breach floor
    expect(html).toContain("Đầu ngày:");
    expect(html).toContain("Ngưỡng rớt:");
    // Contains breakdown
    expect(html).toContain("Chốt:");
    expect(html).toContain("Nổi:");
    expect(html).toContain("Tổng:");
  });

  it("renders FTMO 5% fixed initial capital formula pill", () => {
    const ftmoAccount: Mt5AccountSummary = {
      ...mockAccount,
      broker: "FTMO",
      server: "FTMO-Demo",
    };
    const rawHtml = renderToString(<RiskGuardCard account={ftmoAccount} />);
    const html = rawHtml.replace(/<!--.*?-->/g, "");

    expect(html).toContain("Mốc: Balance 00:00 CE(S)T − 5% vốn gốc");
    expect(html).toContain("CE(S)T");
  });

  it("renders Daily Pause soft breach info for E8 Signature", () => {
    const e8SigAccount: Mt5AccountSummary = {
      ...mockAccount,
      broker: "E8 Markets",
      server: "E8-Server",
      name: "E8 Signature Account",
    };
    const rawHtml = renderToString(<RiskGuardCard account={e8SigAccount} />);
    const html = rawHtml.replace(/<!--.*?-->/g, "");

    expect(html).toContain("Reset sau");
    expect(html).toContain("server");
  });
});
