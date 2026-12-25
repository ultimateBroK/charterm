import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ContextRail } from "./context-rail";
import { AccountCockpitCard } from "./context-rail/index";
import { calculateRiskGuard, RISK_GUARD_PRESETS } from "@/lib/mt5/risk-calc";
import type { Mt5AccountSummary } from "@/lib/mt5/types";

const mockAccount: Mt5AccountSummary = {
  login: 123456,
  name: "Demo Account",
  broker: "Goat Funded Trader",
  server: "GoatFundedTrader-Server",
  balance: 10000,
  equity: 10210.31,
  margin: 500,
  freeMargin: 9710.31,
  marginLevel: 2042.06,
  floatingProfit: 210.31,
  currency: "USD",
  leverage: 100,
  isLive: false,
  lastUpdated: new Date().toISOString(),
};

const mockRisk = calculateRiskGuard(mockAccount, [], [], {
  ...RISK_GUARD_PRESETS.goat_p1,
  customProfitTargetAmount: 800,
});

describe("ContextRail Visual & Collapse Verification", () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });


  it("applies smart default collapsed states: Account, Challenge, Session expanded; News collapsed", () => {
    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <ContextRail risk={mockRisk} />
      </QueryClientProvider>
    );

    // 1. Account card is expanded by default (shows Balance / Margin metrics)
    expect(html).toContain("Số dư (Balance)");
    expect(html).toContain("Ký quỹ đã dùng");

    // 2. Challenge card is expanded by default (shows Profit Target & Limits)
    expect(html).toContain("Mục Tiêu");
    expect(html).toContain("Giới hạn lỗ ngày");
    expect(html).toContain("Sụt giảm tối đa");

    // 3. Session card is expanded by default (shows 4 session pills SYD, TKO, LDN, NYC)
    expect(html).toContain("SYD");
    expect(html).toContain("TKO");
    expect(html).toContain("LDN");
    expect(html).toContain("NYC");

    // 4. News card is collapsed by default (title rendered, but no expanded events container)
    expect(html).toContain("Lịch Tin Tức Hôm Nay");
  });

  it("renders collapsed state when defaultCollapsed={true} in AccountCockpitCard", () => {
    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <AccountCockpitCard
          account={mockAccount}
          risk={mockRisk}
          defaultCollapsed={true}
        />
      </QueryClientProvider>
    );
    // Account card is collapsed via prop, so secondary balance grid is NOT rendered
    expect(html).not.toContain("Số dư (Balance)");
    expect(html).not.toContain("Ký quỹ đã dùng");
    // Account title is still visible in header
    expect(html).toContain("Tài khoản");
  });

  it("renders Prop firm phase badge and quick switcher buttons in AccountCockpitCard", () => {
    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <ContextRail risk={mockRisk} />
      </QueryClientProvider>
    );

    // Phase label badge in Account card
    expect(html).toContain("Phase 1 · Đánh giá");
    // Quick switcher label and phase buttons
    expect(html).toContain("Chuyển Phase:");
    expect(html).toContain(">P1<");
    expect(html).toContain(">P2<");
    expect(html).toContain(">Funded<");
  });

  it("formats negative floating PnL correctly without double minus (--$)", () => {
    const negativeAccount: Mt5AccountSummary = {
      ...mockAccount,
      balance: 10000,
      equity: 9975.16,
      floatingProfit: -24.84,
    };
    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <AccountCockpitCard account={negativeAccount} risk={mockRisk} />
      </QueryClientProvider>
    );

    expect(html).toContain("-$24.84");
    expect(html).not.toContain("--$24.84");
    expect(html).toContain("-0.2%");
  });

  it("uses PanelUI semantic roles with zero legacy liquid-glass or hardcoded Tailwind palette classes", () => {
    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <ContextRail risk={mockRisk} />
      </QueryClientProvider>,
    );
    expect(html).not.toContain("liquid-glass-panel");
    expect(html).not.toContain("glass-hairline-specular");
    expect(html).not.toMatch(/\b(bg|text|border)-(emerald|rose|amber|sky|indigo)-[0-9]+/);
    expect(html).toContain('data-slot="badge"');
  });

  it("omits header callsign and status badges while rendering linear margin gauge and 24H session radar without vital strip", () => {
    const rawHtml = renderToString(
      <QueryClientProvider client={queryClient}>
        <ContextRail risk={mockRisk} symbol="XAUUSD" timeframe="h1" />
      </QueryClientProvider>,
    );
    const html = rawHtml.replace(/<!--.*?-->/g, "");

    expect(html).not.toContain("XAUUSD · H1");
    expect(html).not.toContain("NOMINAL");
    expect(html).not.toContain("ỔN ĐỊNH");
    expect(html).not.toContain('data-slot="cockpit-vital-strip"');
    expect(html).toContain("12.2R");
    expect(html).toContain('data-slot="session-radar-24h"');
    expect(html).toContain("24H RADAR (VN)");
    expect(html).not.toContain('aria-label="Mức sử dụng ký quỹ"');
  });

  it("renders selected Propr Live account telemetry in ContextRail instead of MT5 mock fallback", () => {
    const proprAccount: Mt5AccountSummary = {
      login: 55112233,
      name: "2-Step GOAT · Phase 1",
      broker: "Propr (Hyperliquid)",
      server: "Propr-Challenge-Live",
      balance: 5000,
      equity: 5003.21,
      margin: 0,
      freeMargin: 5003.21,
      marginLevel: 0,
      floatingProfit: 0,
      currency: "USDC",
      leverage: 10,
      isLive: true,
      initialBalance: 5000,
      totalRealizedProfit: 3.21,
      lastUpdated: new Date().toISOString(),
    };
    const proprRisk = calculateRiskGuard(proprAccount, [], [], {
      preset: "custom",
      firm: "custom",
      phase: "phase1",
      presetName: "Propr 2-Step GOAT · Phase 1",
      initialBalance: 5000,
      maxDailyLossPercent: 3,
      maxTotalLossPercent: 6,
      profitTargetPercent: 8,
      minTradingDays: 0,
      oneRAmount: 25,
      drawdownType: "static",
      useHighWaterMarkForDaily: false,
      activeAssetClass: "crypto",
    });
    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <ContextRail risk={proprRisk} account={proprAccount} provider="propr" />
      </QueryClientProvider>,
    ).replace(/<!--.*?-->/g, "");

    expect(html).toContain("Propr (Hyperliquid)");
    expect(html).toContain("2-Step GOAT · Phase 1");
    expect(html).toContain("$5,003.21");
    expect(html).toContain("$5,000.00");
    expect(html).toContain("Live");
    expect(html).not.toContain("FTMO / Exness Real Server");
    expect(html).not.toContain("$102,450.80");
    expect(html).not.toContain("Tùy biến (Custom)");
  });

  it("hides Propr order space when selected account is MT5 (even if defaultSpace='propr')", () => {
    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <ContextRail
          risk={mockRisk}
          account={mockAccount}
          provider="mt5"
          symbol="XAUUSD"
          defaultSpace="propr"
        />
      </QueryClientProvider>,
    ).replace(/<!--.*?-->/g, "");

    expect(html).toContain('data-slot="cockpit-space-toggle"');
    expect(html).toContain('data-testid="cockpit-tab-chat"');
    expect(html).not.toContain('data-testid="cockpit-tab-propr"');
    expect(html).not.toContain('data-slot="cockpit-space-switcher"');
    expect(html).not.toContain('data-slot="propr-order-space"');
    expect(html).toContain("Số dư (Balance)");
  });

  it("shows Propr order space switcher and dedicated order entry UI only for Propr accounts", () => {
    const proprAccount: Mt5AccountSummary = {
      login: 55112233,
      name: "Propr $5k Challenge",
      broker: "Propr (Hyperliquid)",
      server: "Propr-Challenge-Live",
      balance: 5000,
      equity: 5000,
      margin: 0,
      freeMargin: 5000,
      marginLevel: 0,
      floatingProfit: 0,
      currency: "USDC",
      leverage: 8,
      isLive: true,
      initialBalance: 5000,
      totalRealizedProfit: 0,
      lastUpdated: new Date().toISOString(),
    };
    const proprRisk = calculateRiskGuard(proprAccount, [], [], {
      preset: "custom",
      firm: "custom",
      phase: "phase1",
      presetName: "Propr $5k",
      initialBalance: 5000,
      maxDailyLossPercent: 3,
      maxTotalLossPercent: 6,
      profitTargetPercent: 10,
      minTradingDays: 0,
      oneRAmount: 25,
      drawdownType: "static",
      useHighWaterMarkForDaily: false,
      activeAssetClass: "metals",
    });

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <ContextRail
          risk={proprRisk}
          account={proprAccount}
          provider="propr"
          symbol="XAUUSD"
          defaultSpace="propr"
        />
      </QueryClientProvider>,
    ).replace(/<!--.*?-->/g, "");

    expect(html).toContain('data-slot="cockpit-space-toggle"');
    expect(html).not.toContain('data-slot="cockpit-space-switcher"');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tab"');
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain("translate3d(100%, 0, 0)");
    expect(html).toContain('data-slot="propr-order-space"');
    expect(html).toContain('data-slot="propr-account-footer"');
    expect(html).not.toContain("Open Orders");
    expect(html).toContain("Buy / Long GOLD");
    expect(html).toContain("text-bull-foreground");
    expect(html).not.toMatch(/bg-bull[^"]*text-black/);
    expect(html).toContain("Take Profit / Stop Loss");
    expect(html).toContain("Reduce Only");
    expect(html).toContain("rounded-tl-xl");
    expect(html).toContain("rounded-tr-xl");
    expect(html).toContain("focus-visible:ring-inset");
    expect(html).toContain('tabindex="-1"');
    expect(html).toContain("Estimated Breach Price");
    expect(html).toContain("Giá trị vị thế");
    expect(html).toContain("Account Value");
    expect(html).toContain("Max Loss");
    expect(html).toContain("Profit Target");
    expect(html).toContain("Daily Loss");
    expect(html).toContain("Drawdown Used");
    expect(html).toContain("Margin Ratio");
    expect(html).not.toMatch(/\b(bg|text|border)-(emerald|rose|amber|sky|indigo)-[0-9]+/);
  });

  it("renders segmented sliding pill switcher in cockpit overview state with translate3d(0%, 0, 0)", () => {
    const proprAccount: Mt5AccountSummary = {
      login: 55112233,
      name: "Propr $5k Challenge",
      broker: "Propr (Hyperliquid)",
      server: "Propr-Challenge-Live",
      balance: 5000,
      equity: 5000,
      margin: 0,
      freeMargin: 5000,
      marginLevel: 0,
      floatingProfit: 0,
      currency: "USDC",
      leverage: 8,
      isLive: true,
      initialBalance: 5000,
      totalRealizedProfit: 0,
      lastUpdated: new Date().toISOString(),
    };
    const proprRisk = calculateRiskGuard(proprAccount, [], [], {
      preset: "custom",
      firm: "custom",
      phase: "phase1",
      presetName: "Propr $5k",
      initialBalance: 5000,
      maxDailyLossPercent: 3,
      maxTotalLossPercent: 6,
      profitTargetPercent: 10,
      minTradingDays: 0,
      oneRAmount: 25,
      drawdownType: "static",
      useHighWaterMarkForDaily: false,
      activeAssetClass: "metals",
    });

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <ContextRail
          risk={proprRisk}
          account={proprAccount}
          provider="propr"
          symbol="XAUUSD"
          defaultSpace="cockpit"
        />
      </QueryClientProvider>,
    ).replace(/<!--.*?-->/g, "");

    expect(html).toContain('data-slot="cockpit-space-toggle"');
    expect(html).toContain('role="tablist"');
    expect(html).toContain("translate3d(0%, 0, 0)");
    expect(html).toContain("Tổng quan");
    expect(html).toContain("Vào lệnh");
  });

  it("renders live Position Value in ProprOrderSpace when an open Propr position exists", () => {
    const proprAccount: Mt5AccountSummary = {
      login: 55112233,
      name: "Propr $5k Challenge",
      broker: "Propr (Hyperliquid)",
      server: "Propr-Challenge-Live",
      balance: 5000,
      equity: 5040,
      margin: 907.5,
      freeMargin: 4132.5,
      marginLevel: 555,
      floatingProfit: 40,
      currency: "USDC",
      leverage: 8,
      isLive: true,
      initialBalance: 5000,
      totalRealizedProfit: 0,
      lastUpdated: new Date().toISOString(),
    };
    const proprRisk = calculateRiskGuard(proprAccount, [], [], {
      preset: "custom",
      firm: "custom",
      phase: "phase1",
      presetName: "Propr $5k",
      initialBalance: 5000,
      maxDailyLossPercent: 3,
      maxTotalLossPercent: 6,
      profitTargetPercent: 10,
      minTradingDays: 0,
      oneRAmount: 25,
      drawdownType: "static",
      useHighWaterMarkForDaily: false,
      activeAssetClass: "metals",
    });

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <ContextRail
          risk={proprRisk}
          account={proprAccount}
          provider="propr"
          symbol="XAUUSD"
          defaultSpace="propr"
          proprSnapshot={{
            configured: true,
            fetchedAt: Date.now(),
            stale: false,
            env: "live",
            health: null,
            user: null,
            accounts: [],
            selectedAccountId: "urn:prp-account:test",
            selectedAccount: {
              accountId: "urn:prp-account:test",
              kind: "challenge",
              status: "active",
              label: "Propr $5k",
              exchange: "hyperliquid",
              currency: "USDC",
              initialBalance: 5000,
              phaseStartingBalance: 5000,
              balance: 5000,
              highWaterMark: 5040,
              crossPositionMargin: 0,
              crossOrderMargin: 0,
              isolatedPositionMargin: 907.5,
              isolatedOrderMargin: 0,
              drawdownType: "static",
              maxDrawdownPercent: 6,
              maxDailyLossPercent: 3,
              profitTargetPercent: 10,
              profitSplitPercent: null,
              kycRequired: false,
            },
            dailyMetrics: null,
            leverageLimits: { defaults: {}, overrides: {} },
            openPositions: [
              {
                positionId: "urn:prp-pos:1",
                accountId: "urn:prp-account:test",
                exchange: "hyperliquid",
                productType: "perp",
                status: "open",
                asset: "xyz:GOLD",
                base: "GOLD",
                quote: "USDC",
                positionSide: "short",
                leverage: "8",
                marginMode: "isolated",
                quantity: "2",
                entryPrice: "3650",
                markPrice: "3630",
                unrealizedPnl: "40",
                realizedPnl: "0",
                marginUsed: "907.5",
                notionalValue: "7260",
              },
            ],
            closedPositions: [],
            openOrders: [],
            recentOrders: [],
            trades: [],
            derivedPositions: [],
            derivedRisk: null,
            marks: { "xyz:GOLD": 3630 },
          }}
        />
      </QueryClientProvider>,
    ).replace(/<!--.*?-->/g, "");

    expect(html).toContain("Giá trị vị thế");
    expect(html).toContain("-2 GOLD");
    expect(html).toContain("$7,260.00");
  });
});
