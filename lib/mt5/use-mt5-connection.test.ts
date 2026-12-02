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

    expect(html).toContain("MT5");
    expect(html).toContain("4");
    expect(html).toContain("ms");
    expect(html).toContain("+$75.48");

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
  });
});
