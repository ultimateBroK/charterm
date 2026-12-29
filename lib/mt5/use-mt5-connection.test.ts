import { afterEach, describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { renderToString } from "react-dom/server";
import { I18nProvider } from "@/lib/i18n";
import { StatusBar } from "@/components/shell/status-bar";
import type { Mt5AccountSummary } from "./types";
import {
  publishMt5ConnectionSnapshot,
  resetMt5ConnectionStateForTest,
  subscribeMt5Connection,
  type Mt5ConnectionStatus,
} from "./use-mt5-connection";

function makeAccount(floatingProfit: number): Mt5AccountSummary {
  return {
    login: 123456,
    name: "Test Trader",
    broker: "Goat Funded Trader",
    server: "GoatFundedTrader-Server",
    balance: 10000,
    equity: 10000 + floatingProfit,
    margin: 120,
    freeMargin: 9880 + floatingProfit,
    marginLevel: 8000,
    floatingProfit,
    currency: "USD",
    leverage: 100,
    isLive: true,
    lastUpdated: "2026-12-02T15:00:00.000Z",
  };
}

describe("useMt5Connection shared live snapshot & cadence sync", () => {
  afterEach(() => {
    resetMt5ConnectionStateForTest();
  });

  it("immediately propagates published snapshots to subscribers and StatusBar", () => {
    const received: Mt5ConnectionStatus[] = [];
    const unsubscribe = subscribeMt5Connection((s) => received.push(s));

    publishMt5ConnectionSnapshot({
      isConnected: true,
      pingMs: 4,
      account: makeAccount(75.48),
    });

    expect(received.length).toBe(1);
    expect(received[0]?.isConnected).toBe(true);
    expect(received[0]?.pingMs).toBe(4);
    expect(received[0]?.account?.floatingProfit).toBe(75.48);

    const html = renderToString(
      React.createElement(
        I18nProvider,
        { locale: "en", children: React.createElement(StatusBar) },
      ),
    ).replace(/<!--.*?-->/g, "");

    expect(html).toContain('data-variant="success"');
    expect(html).toContain("4");
    expect(html).toContain("ms");
    expect(html).not.toContain(">MT5<");

    unsubscribe();
  });

  it("deduplicates identical consecutive snapshots and notifies when floatingProfit changes", () => {
    const received: Mt5ConnectionStatus[] = [];
    const unsubscribe = subscribeMt5Connection((s) => received.push(s));

    publishMt5ConnectionSnapshot({
      isConnected: true,
      pingMs: 4,
      account: makeAccount(75.48),
    });
    // Identical values (new object instance) -> should NOT re-notify
    publishMt5ConnectionSnapshot({
      isConnected: true,
      pingMs: 4,
      account: makeAccount(75.48),
    });
    expect(received.length).toBe(1);

    // Updated floatingProfit -> should notify immediately
    publishMt5ConnectionSnapshot({
      isConnected: true,
      pingMs: 5,
      account: makeAccount(82.15),
    });
    expect(received.length).toBe(2);
    expect(received[1]?.account?.floatingProfit).toBe(82.15);

    unsubscribe();
  });

  it("synchronizes useMt5Connection and useDeskRisk with useMt5AutoRefresh and staleTime: 0", () => {
    const connSrc = readFileSync(
      join(process.cwd(), "lib/mt5/use-mt5-connection.ts"),
      "utf8",
    );
    expect(connSrc).toContain("useMt5AutoRefresh");
    expect(connSrc).not.toContain("const POLL_INTERVAL_MS = 15_000");

    const riskSrc = readFileSync(
      join(process.cwd(), "hooks/use-desk-risk.ts"),
      "utf8",
    );
    expect(riskSrc).toContain("useMt5AutoRefresh");
    expect(riskSrc).toContain("staleTime: 0");
    expect(riskSrc).not.toContain("refreshIntervalMs: 60_000");
    expect(riskSrc).toContain('mt5Conn.isConnected && mt5Conn.provider === "mt5"');

    const termSrc = readFileSync(
      join(process.cwd(), "components/panels/terminal-canvas/use-terminal-propr-stream.ts"),
      "utf8",
    );
    expect(termSrc).toContain('mt5Conn.isConnected && mt5Conn.provider === "mt5"');
    expect(connSrc).toContain("shouldProbeMt5");
  });

  it("renders only status dot and ping in StatusBar without displaying firm name or equity", () => {
    publishMt5ConnectionSnapshot({
      isConnected: true,
      pingMs: 12,
      provider: "propr",
      account: {
        ...makeAccount(0),
        broker: "Propr (Hyperliquid)",
        name: "2-Step GOAT · Phase 1",
        balance: 5000,
        equity: 5003.21,
      },
    });

    const connectedHtml = renderToString(
      React.createElement(
        I18nProvider,
        { locale: "en", children: React.createElement(StatusBar) },
      ),
    ).replace(/<!--.*?-->/g, "");
    expect(connectedHtml).toContain("12");
    expect(connectedHtml).toContain("ms");
    expect(connectedHtml).not.toContain(">PROPR<");
    expect(connectedHtml).not.toContain("$5,003.21");
    expect(connectedHtml).not.toContain("Disconnected");

    publishMt5ConnectionSnapshot({
      isConnected: false,
      pingMs: undefined,
      provider: "propr",
      account: null,
    });

    const disconnectedHtml = renderToString(
      React.createElement(
        I18nProvider,
        { locale: "en", children: React.createElement(StatusBar) },
      ),
    ).replace(/<!--.*?-->/g, "");
    expect(disconnectedHtml).toContain("Disconnected");
    expect(disconnectedHtml).not.toContain("PROPR Disconnected");
    expect(disconnectedHtml).not.toContain("MT5 Disconnected");
  });

  it("applies cloud-calibrated ping thresholds for Propr (normal < 300ms, warn 300-599ms, danger >= 600ms)", () => {
    const proprAccount = {
      ...makeAccount(0),
      broker: "Propr (Hyperliquid)",
      name: "Live Account",
    };

    publishMt5ConnectionSnapshot({
      isConnected: true,
      pingMs: 280,
      provider: "propr",
      account: proprAccount,
    });
    const okHtml = renderToString(
      React.createElement(I18nProvider, { locale: "en", children: React.createElement(StatusBar) }),
    );
    expect(okHtml).toContain("text-muted-foreground/85");

    publishMt5ConnectionSnapshot({
      isConnected: true,
      pingMs: 420,
      provider: "propr",
      account: proprAccount,
    });
    const warnHtml = renderToString(
      React.createElement(I18nProvider, { locale: "en", children: React.createElement(StatusBar) }),
    );
    expect(warnHtml).toContain("text-warn");

    publishMt5ConnectionSnapshot({
      isConnected: true,
      pingMs: 650,
      provider: "propr",
      account: proprAccount,
    });
    const bearHtml = renderToString(
      React.createElement(I18nProvider, { locale: "en", children: React.createElement(StatusBar) }),
    );
    expect(bearHtml).toContain("text-bear");
  });

  it("re-syncs server prefs in DeskProviders when leaving demo mode and reconnects Propr reliably", () => {
    const deskProvidersSrc = readFileSync(
      join(process.cwd(), "components/layout/desk-providers.tsx"),
      "utf8",
    );
    expect(deskProvidersSrc).toMatch(/useEffect\([\s\S]*fetchServerDataSource\(\)[\s\S]*\[isDemoMode\]/);
    expect(deskProvidersSrc).not.toMatch(/if\s*\(\s*demo\s*\)\s*return;[\s\S]*?fetchServerDataSource\(\)[\s\S]*?\[\s*\]/);

    const connSrc = readFileSync(
      join(process.cwd(), "lib/mt5/use-mt5-connection.ts"),
      "utf8",
    );
    expect(connSrc).toContain('!mt5PreferenceLoaded() && tracking.mode !== "propr"');
    expect(connSrc).toContain('return proprUnconfigured ? "unconfigured" : "failed";');
    expect(connSrc).toContain("force: !globalStatus.isConnected && !proprUnconfigured");
  });
});
