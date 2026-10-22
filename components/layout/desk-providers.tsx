"use client";

import { Suspense, useCallback, useEffect, useState, type ReactNode } from "react";
import { useLocation } from "@tanstack/react-router";

import { I18nProvider, isLocale, type Locale } from "@/lib/i18n";
import {
  DEFAULT_LAB_SETTINGS,
  fetchServerDataSource,
  loadLabSettings,
  saveLabSettings,
  type LabSettings,
} from "@/lib/lab-settings";

import { useTradeJournalAutoSync } from "@/lib/desk/auto-sync-service";
import { Mt5AutoConnect } from "@/components/mt5/mt5-auto-connect";

import { DashboardShell } from "./dashboard-shell";
import { DeskShell } from "@/components/shell/desk-shell";

const DESK_V2_ENABLED =
  process.env.NEXT_PUBLIC_DESK_V2 === "1" ||
  process.env.NEXT_PUBLIC_DESK_V2 === "true";

function TradeJournalAutoTracker() {
  const location = useLocation();
  const pathname = location.pathname || "/";
  const searchParams = new URLSearchParams(location.searchStr);
  const searchTab = searchParams.get("tab");
  const isBacktestRoute =
    pathname.startsWith("/backtest") || (pathname === "/portfolio" && searchTab === "backtest");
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
  const location = useLocation();
  const pathname = location.pathname || "/";
  const isChatRoute = pathname.startsWith("/chat");
  const fullViewportMode = isChatRoute;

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
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleSettingsChanged = (e: Event) => {
      const customEvent = e as CustomEvent<LabSettings>;
      if (customEvent.detail) {
        setSettings(customEvent.detail);
      }
    };
    const handleLocaleChanged = (e: Event) => {
      const customEvent = e as CustomEvent<Locale>;
      if (customEvent.detail && isLocale(customEvent.detail)) {
        setSettings((prev) =>
          prev.locale === customEvent.detail
            ? prev
            : { ...prev, locale: customEvent.detail },
        );
      }
    };
    window.addEventListener("chat-lab:settings-changed", handleSettingsChanged);
    window.addEventListener("chat-lab:locale-changed", handleLocaleChanged);
    return () => {
      window.removeEventListener("chat-lab:settings-changed", handleSettingsChanged);
      window.removeEventListener("chat-lab:locale-changed", handleLocaleChanged);
    };
  }, []);


  const onSettingsChange = useCallback((next: LabSettings) => {
    setSettings(next);
    saveLabSettings(next);
  }, []);

  // Avoid flashing wrong locale before hydration
  if (!ready) {
    return (
      <I18nProvider locale={DEFAULT_LAB_SETTINGS.locale}>
        <Suspense fallback={null}>
          <TradeJournalAutoTracker />
        </Suspense>
        {DESK_V2_ENABLED ? (
          <DeskShell settings={DEFAULT_LAB_SETTINGS} onSettingsChange={onSettingsChange}>
            {children}
          </DeskShell>
        ) : (
          <DashboardShell
            contentMode={fullViewportMode ? "chat" : "desk"}
            settings={DEFAULT_LAB_SETTINGS}
            onSettingsChange={onSettingsChange}
          >
            {children}
          </DashboardShell>
        )}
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
      <Suspense fallback={null}>
        <TradeJournalAutoTracker />
      </Suspense>
      <Mt5AutoConnect />
      {DESK_V2_ENABLED ? (
        <DeskShell settings={settings} onSettingsChange={onSettingsChange}>
          {children}
        </DeskShell>
      ) : (
        <DashboardShell
          contentMode={fullViewportMode ? "chat" : "desk"}
          settings={settings}
          onSettingsChange={onSettingsChange}
        >
          {children}
        </DashboardShell>
      )}
    </I18nProvider>
  );
}
