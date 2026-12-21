import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { RiskGuardCard } from "./risk-guard-card";
import { I18nProvider } from "@/lib/i18n";
import { buildProprRiskGuardConfig } from "@/lib/propr/mt5-adapter";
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

  it("renders Propr Live Rules cleanly in English without Goat or Vietnamese Custom leaks", () => {
    const proprMt5: Mt5AccountSummary = {
      ...mockAccount,
      login: 39050860,
      name: "Fighting · Phase 1",
      broker: "Propr (Hyperliquid)",
      server: "Propr-Challenge-Live",
      currency: "USDC",
      balance: 5000,
      equity: 5000,
      freeMargin: 5000,
      initialBalance: 5000,
      dailyStartingEquity: 5000,
      leverage: 10,
      isLive: true,
    };
    const proprConfig = buildProprRiskGuardConfig({
      accountId: "urn:prp-account:fighting",
      kind: "challenge",
      status: "active",
      label: "Fighting",
      phaseName: "Phase 1",
      exchange: "hyperliquid",
      currency: "USDC",
      initialBalance: 5000,
      phaseStartingBalance: 5000,
      balance: 5000,
      highWaterMark: 5000,
      crossPositionMargin: 0,
      crossOrderMargin: 0,
      isolatedPositionMargin: 0,
      isolatedOrderMargin: 0,
      drawdownType: "static",
      maxDrawdownPercent: 6,
      maxDailyLossPercent: 3,
      profitTargetPercent: 8,
      profitSplitPercent: null,
      kycRequired: false,
    });

    const html = renderToString(
      <I18nProvider locale="en">
        <RiskGuardCard account={proprMt5} overrideConfig={proprConfig} isFullView={true} />
      </I18nProvider>
    ).replace(/<!--.*?-->/g, "");

    expect(html).toContain("Propr · Fighting · Phase 1");
    expect(html).toContain("Static (6%)");
    expect(html).toContain("00:00 UTC");
    expect(html).toContain("Fixed UTC (No DST)");
    expect(html).toContain("Base: 00:00 UTC Balance (07:00 ICT)");
    expect(html).toContain("News &amp; Weekend Rules (Propr)");
    expect(html).toContain("+8.0% target");
    expect(html).not.toContain("Tùy biến");
    expect(html).not.toContain("2-Step GOAT");
    expect(html).not.toContain("Static (10%)");
    expect(html).not.toContain("Mốc:");
  });

  it("renders Propr Live Rules cleanly in Vietnamese when locale=vi", () => {
    const proprMt5: Mt5AccountSummary = {
      ...mockAccount,
      login: 39050860,
      name: "Fighting · Phase 1",
      broker: "Propr (Hyperliquid)",
      server: "Propr-Challenge-Live",
      currency: "USDC",
      balance: 5000,
      equity: 5000,
      freeMargin: 5000,
      initialBalance: 5000,
      dailyStartingEquity: 5000,
      leverage: 10,
      isLive: true,
    };
    const proprConfig = buildProprRiskGuardConfig({
      accountId: "urn:prp-account:fighting",
      kind: "challenge",
      status: "active",
      label: "Fighting",
      phaseName: "Phase 1",
      exchange: "hyperliquid",
      currency: "USDC",
      initialBalance: 5000,
      phaseStartingBalance: 5000,
      balance: 5000,
      highWaterMark: 5000,
      crossPositionMargin: 0,
      crossOrderMargin: 0,
      isolatedPositionMargin: 0,
      isolatedOrderMargin: 0,
      drawdownType: "static",
      maxDrawdownPercent: 6,
      maxDailyLossPercent: 3,
      profitTargetPercent: 8,
      profitSplitPercent: null,
      kycRequired: false,
    });

    const html = renderToString(
      <I18nProvider locale="vi">
        <RiskGuardCard account={proprMt5} overrideConfig={proprConfig} isFullView={true} />
      </I18nProvider>
    ).replace(/<!--.*?-->/g, "");

    expect(html).toContain("Propr · Fighting · Phase 1");
    expect(html).toContain("Sàn tĩnh (Static 6%)");
    expect(html).toContain("Mốc: Balance lúc 00:00 UTC (07:00 VN)");
    expect(html).toContain("Giờ UTC cố định (Không đổi DST)");
    expect(html).toContain("Quy định tin tức &amp; cuối tuần (Propr)");
    expect(html).toContain("+8.0% mục tiêu");
  });

  it("renders RangeMeter gauges and full-view Equity Survival & R-Multiple Runway meters without NaN", () => {
    const html = renderToString(
      <I18nProvider locale="en">
        <RiskGuardCard account={mockAccount} isFullView={true} />
      </I18nProvider>
    ).replace(/<!--.*?-->/g, "");

    expect(html).toContain('role="meter"');
    expect(html).toContain('data-slot="risk-survival-meters"');
    expect(html).toContain('aria-label="Safety score"');
    expect(html.match(/data-slot="micro-progress"/g)).toHaveLength(3);
    expect(html).toContain("Equity Corridor &amp; Survival Meter");
    expect(html).toContain("R-Multiple Runway &amp; Risk Budget");
    expect(html).toContain("Daily R Runway");
    expect(html).toContain("Max DD R Runway");
    expect(html).not.toContain("NaN");
  });
});
