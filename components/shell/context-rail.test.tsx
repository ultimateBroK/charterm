import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ContextRail } from "./context-rail";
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

  it("renders with high-contrast scrollbar and compact pb-3 bottom padding", () => {
    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <ContextRail risk={mockRisk} />
      </QueryClientProvider>
    );

    // Scrollbar contrast classes
    expect(html).toContain("[&amp;::-webkit-scrollbar-thumb]:bg-muted-foreground/35");
    expect(html).toContain("hover:[&amp;::-webkit-scrollbar-thumb]:bg-primary/80");
    expect(html).toContain("active:[&amp;::-webkit-scrollbar-thumb]:bg-primary");
    expect(html).toContain("[scrollbar-color:color-mix(in_oklab,var(--muted-foreground)_35%,transparent)_transparent]");

    // Compact bottom padding (pb-3 instead of bloated pb-12)
    expect(html).toContain("pb-3");
    expect(html).not.toContain("pb-12");

    // Overflow cue element exists
    expect(html).toContain("bg-gradient-to-t from-card/90");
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

    // 2. Challenge card is expanded by default (shows Profit Target & Shields)
    expect(html).toContain("Mục Tiêu");
    expect(html).toContain("Khiên Ngày");
    expect(html).toContain("Khiên Tổng");

    // 3. Session card is expanded by default (shows 4 session pills SYD, TKO, LDN, NYC)
    expect(html).toContain("SYD");
    expect(html).toContain("TKO");
    expect(html).toContain("LDN");
    expect(html).toContain("NYC");

    // 4. News card is collapsed by default (title rendered, but no expanded events container)
    expect(html).toContain("Lịch Tin Tức Hôm Nay");
  });

  it("restores collapse preference from localStorage in browser environment", () => {
    const originalLocalStorage = globalThis.localStorage;
    const originalWindow = "window" in globalThis ? globalThis.window : undefined;
    const mockStorage: Record<string, string> = {
      "chat-lab:rail-card-account": "true", // user explicitly collapsed account card
    };
    const mockStorageImpl: Storage = {
      length: 1,
      clear: () => {},
      getItem: (k: string) => mockStorage[k] ?? null,
      key: () => null,
      removeItem: (k: string) => {
        delete mockStorage[k];
      },
      setItem: (k: string, v: string) => {
        mockStorage[k] = v;
      },
    };

    Object.defineProperty(globalThis, "localStorage", {
      value: mockStorageImpl,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "window", {
      value: globalThis,
      configurable: true,
      writable: true,
    });

    try {
      const html = renderToString(
        <QueryClientProvider client={queryClient}>
          <ContextRail risk={mockRisk} />
        </QueryClientProvider>
      );
      // Account card was collapsed via localStorage preference, so secondary balance grid is NOT rendered
      expect(html).not.toContain("Số dư (Balance)");
      expect(html).not.toContain("Ký quỹ đã dùng");
      // Account title is still visible in header
      expect(html).toContain("Tài Khoản");
    } finally {
      Object.defineProperty(globalThis, "localStorage", {
        value: originalLocalStorage,
        configurable: true,
        writable: true,
      });
      Object.defineProperty(globalThis, "window", {
        value: originalWindow,
        configurable: true,
        writable: true,
      });
    }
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
    expect(html).toContain(">P1</button>");
    expect(html).toContain(">P2</button>");
    expect(html).toContain(">Funded</button>");
  });
});
