"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";

import { I18nProvider } from "@/lib/i18n";
import {
  DEFAULT_LAB_SETTINGS,
  fetchServerDataSource,
  loadLabSettings,
  saveLabSettings,
  type LabSettings,
} from "@/lib/lab-settings";

import { useTradeJournalAutoSync } from "@/lib/desk/auto-sync-service";

import { DashboardShell } from "./dashboard-shell";

function TradeJournalAutoTracker() {
  const pathname = usePathname() || "/";
  // Background price series sync for trade journal only runs on backtest / predictions pages
  const isBacktestRoute =
    pathname.startsWith("/backtest") || pathname.startsWith("/predictions");
  useTradeJournalAutoSync({ enabled: isBacktestRoute });
  return null;
}

/**
 * Desk route group: shell + settings state without AI chat runtime.
 *
 * When at /chat, children (ChatWorkspace) manages its own DashboardShell,
 * so we render pass-through to avoid a double-shell. The (desk) layout
 * still stays mounted across navigations — that's the key perf win.
 */
export function DeskProviders({ children }: { children: ReactNode }) {
  const pathname = usePathname() || "/";
  const isChatRoute = pathname.startsWith("/chat");

  const [settings, setSettings] = useState<LabSettings>(DEFAULT_LAB_SETTINGS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const local = loadLabSettings();
    setSettings(local);
    setReady(true);
    // Server prefs are authoritative for market data provider
    void fetchServerDataSource().then((dataSource) => {
      setSettings((prev) => {
        if (prev.dataSource === dataSource) return prev;
        const next = { ...prev, dataSource };
        saveLabSettings(next);
        return next;
      });
    });
  }, []);

  const onSettingsChange = useCallback((next: LabSettings) => {
    setSettings(next);
    saveLabSettings(next);
  }, []);

  // /chat — ChatWorkspace renders its own DashboardShell; pass through only.
  // TradeJournalAutoTracker still runs so background sync keeps working.
  if (isChatRoute) {
    return (
      <>
        <TradeJournalAutoTracker />
        {children}
      </>
    );
  }

  // Avoid flashing wrong locale before hydration
  if (!ready) {
    return (
      <I18nProvider locale={DEFAULT_LAB_SETTINGS.locale}>
        <TradeJournalAutoTracker />
        <DashboardShell
          contentMode="desk"
          settings={DEFAULT_LAB_SETTINGS}
          onSettingsChange={onSettingsChange}
        >
          {children}
        </DashboardShell>
      </I18nProvider>
    );
  }

  return (
    <I18nProvider
      locale={settings.locale}
      onLocaleChange={(locale) =>
        onSettingsChange({ ...settings, locale })
      }
    >
      <TradeJournalAutoTracker />
      <DashboardShell
        contentMode="desk"
        settings={settings}
        onSettingsChange={onSettingsChange}
      >
        {children}
      </DashboardShell>
    </I18nProvider>
  );
}
