import { describe, expect, it } from "bun:test";
import React from "react";
import { renderToString } from "react-dom/server";
import { SHELL_HUBS } from "@/lib/shell/nav";
import { HUB_SUBTABS } from "@/components/shell/command-bar";
import { ADHD_PRESETS_META } from "@/lib/desk/indicator-profiles";
import {
  DEFAULT_LAB_SETTINGS,
  loadLabSettings,
  saveLabSettings,
  type LabSettings,
} from "@/lib/lab-settings";
import { I18nProvider, LOCALE_STORAGE_KEY } from "@/lib/i18n";
import { ChallengeMeters } from "@/components/shell/challenge-meters";
import { StatusBar } from "@/components/shell/status-bar";
import { calculateRiskGuard, RISK_GUARD_PRESETS } from "@/lib/mt5/risk-calc";
import type { Mt5AccountSummary } from "@/lib/mt5/types";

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

  it("ADHD_PRESETS_META has complete bilingual metadata", () => {
    const presetKeys = Object.keys(ADHD_PRESETS_META) as (keyof typeof ADHD_PRESETS_META)[];
    expect(presetKeys.length).toBeGreaterThan(0);

    for (const key of presetKeys) {
      const meta = ADHD_PRESETS_META[key];
      expect(meta.labelVi).toBeTruthy();
      expect(meta.labelEn).toBeTruthy();
      expect(meta.shortLabelVi).toBeTruthy();
      expect(meta.shortLabelEn).toBeTruthy();
      expect(meta.descVi).toBeTruthy();
      expect(meta.descEn).toBeTruthy();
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
          (e) => e.type === "chat-lab:locale-changed" && e.detail === "en"
        )
      ).toBe(true);
      expect(
        eventsDispatched.some(
          (e) => e.type === "chat-lab:settings-changed" && e.detail.locale === "en"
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
    expect(html).toContain("1.5/2R remaining");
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
    expect(html).toContain("Còn 1.5/2R");
    expect(html).toContain("Cấm nhồi lệnh (Mục 8.7)");
  });

  it("StatusBar renders bilingual MT5 status and risk labels", () => {
    const enHtml = renderToString(
      <I18nProvider locale="en">
        <StatusBar />
      </I18nProvider>
    );
    expect(enHtml).toContain("Risk:");
    expect(enHtml).toContain("0.5% / trade");
    expect(enHtml).toContain("Max 2.0R");
    expect(enHtml).toContain("MT5 Disconnected");

    const viHtml = renderToString(
      <I18nProvider locale="vi">
        <StatusBar />
      </I18nProvider>
    );
    expect(viHtml).toContain("Rủi ro:");
    expect(viHtml).toContain("0,5% / lệnh");
    expect(viHtml).toContain("Max 2,0R");
    expect(viHtml).toContain("MT5 Chưa Kết Nối");
  });
});
