import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { AccountSpine } from "./account-spine";
import { derivePropBufferViewModel } from "./prop-buffer-cell";
import type { Mt5AccountSummary } from "@/lib/mt5/types";
import { calculateRiskGuard } from "@/lib/mt5/risk-calc";
import { analyzeBehavioralBiases } from "@/lib/desk/behavioral-bias-engine";
import { formatCurrency } from "@/lib/mt5/format";
import { I18nProvider } from "@/lib/i18n";

const flatAccount: Mt5AccountSummary = {
  login: 88492015,
  name: "Charterm Option B Test",
  broker: "Goat Funded Trader",
  server: "GFT-Demo",
  balance: 10450.42,
  equity: 10450.42,
  margin: 0,
  freeMargin: 10450.42,
  marginLevel: 9999.9,
  floatingProfit: 0,
  currency: "USD",
  leverage: 100,
  isLive: false,
  initialBalance: 10000,
  lastUpdated: new Date().toISOString(),
};

describe("AccountSpine Component", () => {
  it("handles flat positions, zero margin, equal balance/equity without duplication, and demo badge", () => {
    const risk = calculateRiskGuard(flatAccount, [], []);
    const biasReport = analyzeBehavioralBiases([], {});

    const rawHtml = renderToString(
      <AccountSpine
        account={flatAccount}
        positions={[]}
        history={[]}
        risk={risk}
        biasReport={biasReport}
        source="demo"
        isLiveConnected={false}
        onOpenRules={() => {}}
      />
    );
    const html = rawHtml.replace(/<!--.*?-->/g, "");

    // Must show all 4 cards cleanly across responsive breakpoints without hiding Card 2/4 on mobile
    expect(html).toContain("grid-cols-1 sm:grid-cols-2 lg:grid-cols-4");
    expect(html).not.toContain("hidden md:flex");
    // Must show flat state without duplicate wording
    expect(html).toContain("Đứng ngoài");
    expect(html).not.toContain("phẳng");
    // Must omit fake 9,999% margin level when margin === 0
    expect(html).not.toContain("9,999");
    expect(html).not.toContain("Margin");
    // Must not duplicate $10,450.42 when balance === equity === freeMargin
    const eqMatches = html.match(/\$10,450\.42/g) ?? [];
    expect(eqMatches.length).toBe(1);
    expect(html).toContain("Số dư khớp Equity");
    // Demo watermark badge visible when demo
    expect(html).toContain("DEMO");
    // Prop Buffer surfaces binding constraint (Daily < Max), visible reset countdown, floor & Target runway
    expect(html).toContain(formatCurrency(risk.daily.bufferRemaining));
    expect(html).toContain("Còn lại hôm nay");
    expect(html).toContain(formatCurrency(risk.daily.breachThresholdLevel));
    expect(html).toContain("Mục tiêu");
    expect(html).toContain("Luật quỹ");
  });

  it("switches binding constraint to Max DD when overall drawdown is tighter than daily limit", () => {
    const deepDdAccount: Mt5AccountSummary = {
      ...flatAccount,
      balance: 9150,
      equity: 9150,
      freeMargin: 9150,
    };
    const risk = calculateRiskGuard(deepDdAccount, [], [], {
      firm: "ftmo",
      modelId: "ftmo_2step_normal",
      phase: "phase1",
      initialBalance: 10000,
    });
    const vm = derivePropBufferViewModel(risk);

    expect(vm.bindingSource).toBe("max");
    expect(vm.bindingMetric.bufferRemaining).toBeCloseTo(150, 2);
    expect(vm.tone).toBe("danger");

    const rawHtml = renderToString(
      <AccountSpine
        account={deepDdAccount}
        positions={[]}
        history={[]}
        risk={risk}
        biasReport={analyzeBehavioralBiases([], {})}
        source="mt5-live"
        isLiveConnected={true}
      />
    );
    const html = rawHtml.replace(/<!--.*?-->/g, "");
    expect(html).toContain("$150.00");
    expect(html).toContain("Còn lại tối đa");
    expect(html).toContain("$9,000.00");
  });

  it("renders Funded state cleanly without profit target and uses soft-pause warning tone", () => {
    const riskFunded = calculateRiskGuard(flatAccount, [], [], {
      firm: "e8",
      modelId: "e8_signature",
      phase: "funded",
      initialBalance: 10000,
    });
    const vm = derivePropBufferViewModel(riskFunded);

    expect(vm.hasTarget).toBe(false);
    expect(vm.isSoftPauseBinding).toBe(true);

    const rawHtml = renderToString(
      <AccountSpine
        account={flatAccount}
        positions={[]}
        history={[]}
        risk={riskFunded}
        biasReport={analyzeBehavioralBiases([], {})}
        source="mt5-live"
        isLiveConnected={true}
      />
    );
    const html = rawHtml.replace(/<!--.*?-->/g, "");
    expect(html).toContain("Funded (");
    expect(html).toContain(">Soft Pause<");
    expect(html).toContain("Tạm dừng ngày");
  });

  it("shows live equity delta, floating P&L, and margin level when positions are open", () => {
    const liveAccount: Mt5AccountSummary = {
      ...flatAccount,
      login: 123456,
      isLive: true,
      equity: 10625.5,
      freeMargin: 9800.0,
      margin: 825.5,
      marginLevel: 1287.15,
      floatingProfit: 175.08,
    };
    const risk = calculateRiskGuard(liveAccount, [], []);
    const biasReport = analyzeBehavioralBiases([], {});

    const rawHtml = renderToString(
      <AccountSpine
        account={liveAccount}
        positions={[
          {
            ticket: 1001,
            symbol: "XAUUSD",
            type: "BUY",
            volume: 0.2,
            openPrice: 2710.5,
            currentPrice: 2719.25,
            sl: 2700,
            tp: 2735,
            profit: 175.08,
            swap: 0,
            commission: 0,
            openTime: new Date().toISOString(),
          },
        ]}
        history={[]}
        risk={risk}
        biasReport={biasReport}
        source="mt5-live"
        isLiveConnected={true}
      />
    );
    const html = rawHtml.replace(/<!--.*?-->/g, "");

    expect(html).not.toContain("DEMO");
    expect(html).toContain("$10,625.50");
    expect(html).toContain("Số dư");
    expect(html).toContain("$10,450.42");
    expect(html).toContain("+$175.08");
    expect(html).toContain("1 vị thế mở");
    expect(html).not.toContain("Chưa mở lệnh");

    // Empty live account with 0 history shows "Chưa mở lệnh"
    const emptyLiveHtml = renderToString(
      <AccountSpine
        account={{ ...flatAccount, login: 123456, isLive: true }}
        positions={[]}
        history={[]}
        risk={risk}
        biasReport={biasReport}
        source="mt5-live"
        isLiveConnected={true}
      />
    ).replace(/<!--.*?-->/g, "");
    expect(emptyLiveHtml).toContain("Chưa mở lệnh");
    expect(emptyLiveHtml).toContain("Đứng ngoài");
  });

  it("renders compact account bar cleanly when collapsed={true} without duplicating equity", () => {
    const risk = calculateRiskGuard(flatAccount, [], []);
    const biasReport = analyzeBehavioralBiases([], {});

    const rawHtml = renderToString(
      <AccountSpine
        account={flatAccount}
        positions={[]}
        history={[]}
        risk={risk}
        biasReport={biasReport}
        source="demo"
        isLiveConnected={false}
        collapsed={true}
        onOpenRules={() => {}}
      />
    );
    const html = rawHtml.replace(/<!--.*?-->/g, "");

    const eqMatches = html.match(/\$10,450\.42/g) ?? [];
    expect(eqMatches.length).toBe(1);
    expect(html).toContain("còn lại hôm nay");
    expect(html).toContain("Luật quỹ");
    expect(html).not.toContain("Số dư khớp Equity");
  });

  it("synchronizes Propr & Custom firm labels cleanly in EN without Vietnamese text leaks", () => {
    const proprAccount: Mt5AccountSummary = {
      ...flatAccount,
      login: 39050860,
      name: "Fighting · Phase 1",
      broker: "Propr (Hyperliquid)",
      server: "Propr-Challenge-Live",
      balance: 5000,
      equity: 5000,
      freeMargin: 5000,
      initialBalance: 5000,
      isLive: true,
    };
    const proprRisk = calculateRiskGuard(proprAccount, [], [], {
      firm: "propr",
      preset: "propr_p1",
      modelId: "propr_classic_1step",
      presetName: "Propr Fighting · Phase 1",
      maxDailyLossPercent: 3,
      maxTotalLossPercent: 6,
      profitTargetPercent: 8,
    }, "en");
    const proprHtml = renderToString(
      <I18nProvider locale="en">
        <AccountSpine
          account={proprAccount}
          positions={[]}
          history={[]}
          risk={proprRisk}
          biasReport={analyzeBehavioralBiases([], {})}
          source="propr-live"
          isLiveConnected={true}
          onOpenRules={() => {}}
        />
      </I18nProvider>
    ).replace(/<!--.*?-->/g, "");
    expect(proprHtml).toContain("Propr");
    expect(proprHtml).toContain("Rules");
    expect(proprHtml).toContain("Daily limit left");
    expect(proprHtml).toContain("Target ");
    expect(proprHtml).toContain("Need ");
    expect(proprHtml).toContain(">Flat<");
    expect(proprHtml).not.toContain("Flat (flat)");
    expect(proprHtml).not.toContain("No open trades · 0 open");
    expect(proprHtml).not.toContain("Tùy biến");

    const customRisk = calculateRiskGuard(proprAccount, [], [], {
      firm: "custom",
      preset: "custom",
      presetName: "Tùy biến (Custom)",
    }, "en");
    const customHtml = renderToString(
      <I18nProvider locale="en">
        <AccountSpine
          account={proprAccount}
          positions={[]}
          history={[]}
          risk={customRisk}
          biasReport={analyzeBehavioralBiases([], {})}
          source="mt5-live"
          isLiveConnected={true}
        />
      </I18nProvider>
    ).replace(/<!--.*?-->/g, "");
    expect(customHtml).toContain(">Custom<");
    expect(customHtml).not.toContain("Tùy biến");
  });

  it("renders real Gate Demo account with amber DEMO badge and no mock trades when source='gate-demo'", () => {
    const gateDemoAccount: Mt5AccountSummary = {
      login: 0,
      broker: "Gate TradFi",
      server: "gate-demo",
      currency: "USD",
      name: "Demo Trading",
      balance: 10000,
      equity: 10250.5,
      margin: 200,
      freeMargin: 10050.5,
      marginLevel: 5125.25,
      floatingProfit: 250.5,
      leverage: 100,
      isLive: false,
      initialBalance: 10000,
      totalRealizedProfit: 0,
      lastUpdated: "2026-12-29T00:00:00.000Z",
    };
    const risk = calculateRiskGuard(gateDemoAccount, [], []);
    const html = renderToString(
      <I18nProvider locale="en">
        <AccountSpine
          account={gateDemoAccount}
          positions={[]}
          history={[]}
          risk={risk}
          biasReport={analyzeBehavioralBiases([], {})}
          source="gate-demo"
          isLiveConnected={true}
          collapsed={true}
        />
      </I18nProvider>
    ).replace(/<!--.*?-->/g, "");
    expect(html).toContain("$10,250.50");
    expect(html).toContain("DEMO");
    expect(html).not.toContain("OFFLINE");
    expect(html).toContain("0 trades");
  });
});
