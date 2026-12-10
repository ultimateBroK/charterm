import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { SHELL_HUBS } from "@/lib/shell/nav";
import { CommandBar, HUB_SUBTABS } from "@/components/shell/command-bar";
import { RailNav, MobileBottomNav } from "@/components/shell/rail-nav";
import {
  INDICATOR_META_LIST,
  INDICATOR_PRESETS_META,
} from "@/lib/desk/indicator-profiles";
import {
  DEFAULT_LAB_SETTINGS,
  loadLabSettings,
  saveLabSettings,
  type LabSettings,
} from "@/lib/lab-settings";
import { I18nProvider, LOCALE_STORAGE_KEY, persistLocale } from "@/lib/i18n";
import { ChallengeMeters } from "@/components/shell/challenge-meters";
import { StatusBar } from "@/components/shell/status-bar";
import { calculateRiskGuard, RISK_GUARD_PRESETS } from "@/lib/mt5/risk-calc";
import type { Mt5AccountSummary } from "@/lib/mt5/types";
import {
  createRouter,
  createMemoryHistory,
  createRootRoute,
  RouterProvider,
} from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/panelui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { DeskProviders } from "@/components/layout/desk-providers";

async function renderShellAt(
  entry: string,
  node: React.ReactElement,
  locale: "en" | "vi" = "en",
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const root = createRootRoute({
    component: () => (
      <QueryClientProvider client={queryClient}>
        <ThemeProvider defaultTheme="dark">
          <TooltipProvider>
            <I18nProvider locale={locale}>{node}</I18nProvider>
          </TooltipProvider>
        </ThemeProvider>
      </QueryClientProvider>
    ),
  });
  const router = createRouter({
    routeTree: root,
    history: createMemoryHistory({ initialEntries: [entry] }),
  });
  await router.load();
  return renderToString(<RouterProvider router={router} />).replace(/<!--.*?-->/g, "");
}

async function renderCommandBarAt(entry: string, locale: "en" | "vi" = "en") {
  return renderShellAt(entry, <CommandBar />, locale);
}

const mockSafeAccount: Mt5AccountSummary = {
  login: 123456,
  name: "Demo Account",
  broker: "Goat Funded Trader",
  server: "GoatFundedTrader-Server",
  balance: 10000,
  equity: 10210.31,
  margin: 0,
  freeMargin: 10210.31,
  marginLevel: 0,
  floatingProfit: 210.31,
  currency: "USD",
  leverage: 100,
  isLive: false,
  lastUpdated: new Date().toISOString(),
};

const mockRiskSafe = calculateRiskGuard(mockSafeAccount, [], [], {
  ...RISK_GUARD_PRESETS.goat_p1,
  customProfitTargetAmount: 800,
});

describe("UI Language & Settings Synchronization", () => {
  it("SHELL_HUBS has non-empty labelVi and labelEn for all items", () => {
    expect(SHELL_HUBS.length).toBeGreaterThan(0);
    for (const hub of SHELL_HUBS) {
      expect(hub.labelVi).toBeTruthy();
      expect(typeof hub.labelVi).toBe("string");
      expect(hub.labelVi.trim().length).toBeGreaterThan(0);

      expect(hub.labelEn).toBeTruthy();
      expect(typeof hub.labelEn).toBe("string");
      expect(hub.labelEn.trim().length).toBeGreaterThan(0);
    }
  });

  it("HUB_SUBTABS has valid bilingual labels for all hubs", () => {
    const hubKeys = Object.keys(HUB_SUBTABS);
    expect(hubKeys.length).toBeGreaterThan(0);

    for (const hubKey of hubKeys) {
      const subtabs = HUB_SUBTABS[hubKey];
      expect(subtabs.length).toBeGreaterThan(0);
      for (const tab of subtabs) {
        expect(tab.id).toBeTruthy();
        expect(tab.href).toBeTruthy();
        expect(tab.labelVi).toBeTruthy();
        expect(typeof tab.labelVi).toBe("string");
        expect(tab.labelVi.trim().length).toBeGreaterThan(0);

        expect(tab.labelEn).toBeTruthy();
        expect(typeof tab.labelEn).toBe("string");
        expect(tab.labelEn.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it("INDICATOR_PRESETS_META and INDICATOR_META_LIST have complete bilingual metadata", () => {
    const presetKeys = Object.keys(INDICATOR_PRESETS_META) as (keyof typeof INDICATOR_PRESETS_META)[];
    expect(presetKeys.length).toBe(6);

    for (const key of presetKeys) {
      const meta = INDICATOR_PRESETS_META[key];
      expect(meta.labelVi).toBeTruthy();
      expect(meta.labelEn).toBeTruthy();
      expect(meta.shortLabelVi).toBeTruthy();
      expect(meta.shortLabelEn).toBeTruthy();
      expect(meta.descVi).toBeTruthy();
      expect(meta.descEn).toBeTruthy();
    }

    expect(INDICATOR_META_LIST.length).toBe(11);
    for (const item of INDICATOR_META_LIST) {
      expect(item.labelVi).toBeTruthy();
      expect(item.labelEn).toBeTruthy();
      expect(item.descVi).toBeTruthy();
      expect(item.descEn).toBeTruthy();
    }
  });

  it("saveLabSettings updates localStorage and dispatches window events", () => {
    // Mock localStorage and window events if in test environment
    const storage: Record<string, string> = {};
    const eventsDispatched: { type: string; detail: any }[] = [];

    const originalLocalStorage = globalThis.localStorage;
    const originalWindow = globalThis.window;

    globalThis.localStorage = {
      getItem: (key: string) => storage[key] ?? null,
      setItem: (key: string, val: string) => {
        storage[key] = val;
      },
      removeItem: (key: string) => {
        delete storage[key];
      },
      clear: () => {},
      key: () => null,
      length: 0,
    } as any;

    if (!globalThis.window) {
      globalThis.window = {
        dispatchEvent: (ev: any) => {
          eventsDispatched.push({ type: ev.type, detail: ev.detail });
          return true;
        },
      } as any;
    } else {
      const origDispatch = globalThis.window.dispatchEvent.bind(globalThis.window);
      globalThis.window.dispatchEvent = (ev: any) => {
        eventsDispatched.push({ type: ev.type, detail: ev.detail });
        return origDispatch(ev);
      };
    }

    try {
      const testSettings: LabSettings = {
        ...DEFAULT_LAB_SETTINGS,
        locale: "en",
      };

      saveLabSettings(testSettings);

      expect(storage[LOCALE_STORAGE_KEY]).toBe("en");
      expect(
        eventsDispatched.some(
          (e) => e.type === "charterm:locale-changed" && e.detail === "en"
        )
      ).toBe(true);
      expect(
        eventsDispatched.some(
          (e) => e.type === "charterm:settings-changed" && e.detail.locale === "en"
        )
      ).toBe(true);
    } finally {
      globalThis.localStorage = originalLocalStorage;
      globalThis.window = originalWindow;
    }
  });

  it("ChallengeMeters renders English strings when wrapped in I18nProvider with locale=en", () => {
    const rawHtml = renderToString(
      <I18nProvider locale="en">
        <ChallengeMeters risk={mockRiskSafe} />
      </I18nProvider>
    );
    const html = rawHtml.replace(/<!--.*?-->/g, "");

    expect(html).toContain("Prop Firm Challenge");
    expect(html).toContain("SAFE");
    expect(html).toContain("Profit Target");
    expect(html).toContain("Achieved:");
    expect(html).toContain("Remaining:");
    expect(html).toContain("Daily Shield");
    expect(html).toContain("Max DD Shield");
    expect(html).toContain("Buffer:");
    expect(html).toContain("Limit:");
    expect(html).toContain("Floor:");
    expect(html).toContain("Daily discipline:");
    expect(html).toContain("12.2R remaining");
    expect(html).toContain("No Averaging Down (Rule 8.7)");
  });

  it("ChallengeMeters renders Vietnamese strings when wrapped in I18nProvider with locale=vi", () => {
    const rawHtml = renderToString(
      <I18nProvider locale="vi">
        <ChallengeMeters risk={mockRiskSafe} />
      </I18nProvider>
    );
    const html = rawHtml.replace(/<!--.*?-->/g, "");

    expect(html).toContain("Thách Thức Quỹ");
    expect(html).toContain("AN TOÀN");
    expect(html).toContain("Mục Tiêu");
    expect(html).toContain("Đạt:");
    expect(html).toContain("Thiếu:");
    expect(html).toContain("Khiên Ngày");
    expect(html).toContain("Khiên Tổng");
    expect(html).toContain("Đệm:");
    expect(html).toContain("Hạn mức:");
    expect(html).toContain("Sàn:");
    expect(html).toContain("Kỷ luật ngày:");
    expect(html).toContain("Còn 12.2R");
    expect(html).toContain("Cấm nhồi lệnh (Mục 8.7)");
  });

  it("StatusBar renders bilingual connection status and risk labels", () => {
    const enHtml = renderToString(
      <I18nProvider locale="en">
        <StatusBar />
      </I18nProvider>
    );
    expect(enHtml).toContain("Risk:");
    expect(enHtml).toContain("0.5% / trade");
    expect(enHtml).toContain("Max 2.0R");
    expect(enHtml).toContain("Disconnected");

    const viHtml = renderToString(
      <I18nProvider locale="vi">
        <StatusBar />
      </I18nProvider>
    );
    expect(viHtml).toContain("Rủi ro:");
    expect(viHtml).toContain("0,5% / lệnh");
    expect(viHtml).toContain("Max 2,0R");
    expect(viHtml).toContain("Chưa kết nối");
  });

  it("DeskProviders renders English headers during SSR when initialLocale='en'", async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const root = createRootRoute({
      component: () => (
        <QueryClientProvider client={queryClient}>
          <TooltipProvider>
            <DeskProviders initialLocale="en">
              <div id="desk-test">test</div>
            </DeskProviders>
          </TooltipProvider>
        </QueryClientProvider>
      ),
    });
    const router = createRouter({
      routeTree: root,
      history: createMemoryHistory({ initialEntries: ["/"] }),
    });
    await router.load();
    const html = renderToString(<RouterProvider router={router} />);
    expect(html).toContain("desk-test");
    expect(html).toContain("Open Command Palette");
  });

  it("DeskProviders renders Vietnamese headers during SSR when initialLocale='vi'", async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const root = createRootRoute({
      component: () => (
        <QueryClientProvider client={queryClient}>
          <TooltipProvider>
            <DeskProviders initialLocale="vi">
              <div id="desk-test">test</div>
            </DeskProviders>
          </TooltipProvider>
        </QueryClientProvider>
      ),
    });
    const router = createRouter({
      routeTree: root,
      history: createMemoryHistory({ initialEntries: ["/"] }),
    });
    await router.load();
    const html = renderToString(<RouterProvider router={router} />);
    expect(html).toContain("desk-test");
    expect(html).toContain("Mở bảng lệnh");
  });

  it("persistLocale and saveLabSettings write cookie when document is available", () => {
    let cookieVal = "";
    const origDoc = globalThis.document;
    const origWin = globalThis.window;
    try {
      globalThis.document = {
        get cookie() {
          return cookieVal;
        },
        set cookie(v: string) {
          cookieVal = v;
        },
      } as unknown as Document;
      globalThis.window = {
        dispatchEvent: () => true,
        localStorage: {
          setItem: () => {},
          getItem: () => null,
          removeItem: () => {},
        },
      } as unknown as Window & typeof globalThis;
      persistLocale("en");
      expect(cookieVal).toContain(`${LOCALE_STORAGE_KEY}=en`);

      saveLabSettings({ ...DEFAULT_LAB_SETTINGS, locale: "vi" });
      expect(cookieVal).toContain(`${LOCALE_STORAGE_KEY}=vi`);
    } finally {
      globalThis.document = origDoc;
      globalThis.window = origWin;
    }
  });

  it("CommandBar omits redundant subtab nav on / and marks Terminal as aria-current=page", async () => {
    const html = await renderCommandBarAt("/", "en");
    const anchors = html.match(/<a\b[^>]*>.*?<\/a>/g) ?? [];
    const currentPages = html.match(/<span\b[^>]*data-slot="breadcrumb-page"[^>]*>.*?<\/span>/g) ?? [];
    expect(html).toContain('aria-label="Breadcrumb"');
    expect(html).not.toContain('aria-label="Section views"');
    expect(anchors.filter((a) => a.includes('aria-current="page"'))).toHaveLength(0);
    expect(currentPages).toHaveLength(1);
    expect(currentPages[0]).toContain('aria-current="page"');
    expect(currentPages[0]).toContain(">Terminal</span>");
    expect(html).toContain("lucide-bot");
  });

  it("CommandBar omits redundant subtab nav and ChatDrawer button on /chat", async () => {
    const html = await renderCommandBarAt("/chat", "en");
    const anchors = html.match(/<a\b[^>]*>/g) ?? [];
    expect(html).toContain('aria-label="Breadcrumb"');
    expect(html).toContain("AI Copilot");
    expect(html).not.toContain('aria-label="Section views"');
    expect(anchors.filter((a) => a.includes('aria-current="page"'))).toHaveLength(0);
    expect(html).not.toContain("lucide-bot");
  });

  it("CommandBar renders Section views on /macro and resolves calendar & alias tabs", async () => {
    const calHtml = await renderCommandBarAt("/macro?tab=calendar", "en");
    const calCurrent = (calHtml.match(/<a\b[^>]*>/g) ?? []).filter((a) =>
      a.includes('aria-current="page"')
    );
    expect(calHtml).toContain('aria-label="Section views"');
    expect(calCurrent).toHaveLength(1);
    expect(calCurrent[0]).toContain('href="/macro?tab=calendar"');

    const aliasHtml = await renderCommandBarAt("/macro?tab=events", "vi");
    const aliasCurrent = (aliasHtml.match(/<a\b[^>]*>/g) ?? []).filter((a) =>
      a.includes('aria-current="page"')
    );
    expect(aliasHtml).toContain('aria-label="Mục con trong phân hệ"');
    expect(aliasCurrent).toHaveLength(1);
    expect(aliasCurrent[0]).toContain('href="/macro?tab=calendar"');
  });

  it("CommandBar resolves portfolio and playbook subtabs with aria-current=page", async () => {
    const shadowHtml = await renderCommandBarAt("/portfolio?tab=shadow", "en");
    const shadowCurrent = (shadowHtml.match(/<a\b[^>]*>/g) ?? []).filter((a) =>
      a.includes('aria-current="page"')
    );
    expect(shadowCurrent).toHaveLength(1);
    expect(shadowCurrent[0]).toContain('href="/portfolio?tab=shadow"');

    const journalAliasHtml = await renderCommandBarAt("/portfolio?tab=journal", "en");
    const journalCurrent = (journalAliasHtml.match(/<a\b[^>]*>/g) ?? []).filter((a) =>
      a.includes('aria-current="page"')
    );
    expect(journalCurrent).toHaveLength(1);
    expect(journalCurrent[0]).toContain('href="/portfolio?tab=backtest"');

    const playbookPreTradeHtml = await renderCommandBarAt("/playbook?tab=pretrade", "en");
    const playbookPreTradeCurrent = (playbookPreTradeHtml.match(/<a\b[^>]*>/g) ?? []).filter((a) =>
      a.includes('aria-current="page"')
    );
    expect(playbookPreTradeCurrent).toHaveLength(1);
    expect(playbookPreTradeCurrent[0]).toContain('href="/playbook?tab=pretrade"');

    const playbookScorecardAliasHtml = await renderCommandBarAt("/playbook?tab=scorecard", "en");
    const playbookScorecardCurrent = (playbookScorecardAliasHtml.match(/<a\b[^>]*>/g) ?? []).filter((a) =>
      a.includes('aria-current="page"')
    );
    expect(playbookScorecardCurrent).toHaveLength(1);
    expect(playbookScorecardCurrent[0]).toContain('href="/playbook?tab=pretrade"');

    const playbookSizingAliasHtml = await renderCommandBarAt("/playbook?tab=sizing", "en");
    const playbookSizingCurrent = (playbookSizingAliasHtml.match(/<a\b[^>]*>/g) ?? []).filter((a) =>
      a.includes('aria-current="page"')
    );
    expect(playbookSizingCurrent).toHaveLength(1);
    expect(playbookSizingCurrent[0]).toContain('href="/playbook?tab=pretrade"');

    const playbookLiveHtml = await renderCommandBarAt("/playbook?tab=live", "en");
    const playbookLiveCurrent = (playbookLiveHtml.match(/<a\b[^>]*>/g) ?? []).filter((a) =>
      a.includes('aria-current="page"')
    );
    expect(playbookLiveCurrent).toHaveLength(1);
    expect(playbookLiveCurrent[0]).toContain('href="/playbook?tab=live"');

    const playbookBacktestAliasHtml = await renderCommandBarAt("/playbook?tab=audit", "en");
    const playbookBacktestCurrent = (playbookBacktestAliasHtml.match(/<a\b[^>]*>/g) ?? []).filter((a) =>
      a.includes('aria-current="page"')
    );
    expect(playbookBacktestCurrent).toHaveLength(1);
    expect(playbookBacktestCurrent[0]).toContain('href="/playbook?tab=backtest"');
  });

  it("RailNav uses PanelUI Floating Dock with 5-dot Workspace Compass, upward subtabs, and aria-current=page", async () => {
    const rootHtml = await renderShellAt("/", <RailNav />, "en");
    expect(rootHtml).toContain('data-shell-chrome="floating-nav-dock"');
    expect(rootHtml).toContain('data-slot="floating-nav-handle"');
    expect(rootHtml.match(/data-slot="workspace-compass-dot"/g) ?? []).toHaveLength(SHELL_HUBS.length);
    expect(rootHtml.match(/data-slot="workspace-compass-dot"[^>]*data-active="true"/g) ?? []).toHaveLength(1);
    expect(rootHtml).toContain('data-slot="navigation-menu"');
    expect(rootHtml).toContain('data-variant="dock"');
    expect(rootHtml).toContain('aria-label="Primary"');
    expect(rootHtml).not.toContain("Settings");
    const rootCurrent = (rootHtml.match(/<[^>]+aria-current="page"[^>]*>/g) ?? []);
    expect(rootCurrent).toHaveLength(1);
    expect(rootCurrent[0]).toContain('href="/"');

    const macroHtml = await renderShellAt("/macro?tab=calendar", <RailNav />, "vi");
    expect(macroHtml).toContain('aria-label="Chính"');
    expect(macroHtml).toContain("Macro · Tin Đỏ");
    const macroCurrent = (macroHtml.match(/<[^>]+aria-current="page"[^>]*>/g) ?? []);
    expect(macroCurrent).toHaveLength(1);
    expect(macroCurrent[0]).toContain("data-active");
  });

  it("MobileBottomNav uses PanelUI NavigationMenu dock variant with aria-current=page", async () => {
    const html = await renderShellAt("/portfolio?tab=shadow", <MobileBottomNav onOpenSettings={() => {}} />, "en");
    expect(html).toContain('data-slot="navigation-menu"');
    expect(html).toContain('data-variant="dock"');
    expect(html).toContain('aria-label="Mobile"');
    const currentLinks = (html.match(/<a\b[^>]*>/g) ?? []).filter((a) =>
      a.includes('aria-current="page"')
    );
    expect(currentLinks).toHaveLength(1);
    expect(currentLinks[0]).toContain('href="/portfolio"');
    expect(html).not.toContain("Settings");
  });

  it("keeps /algo removed while including dedicated standalone /orb hub in SHELL_HUBS and HUB_SUBTABS", () => {
    expect(SHELL_HUBS.map((h) => h.key)).toEqual([
      "terminal",
      "macro",
      "portfolio",
      "playbook",
      "ai",
      "blog",
      "orb",
    ]);
    expect(HUB_SUBTABS["/algo"]).toBeUndefined();
    expect(HUB_SUBTABS["/orb"]?.map((t) => t.id)).toEqual(["live", "history"]);
  });
});
