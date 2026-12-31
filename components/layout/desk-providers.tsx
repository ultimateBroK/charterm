"use client";

import { useDemo } from "@/lib/gate/use-demo";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  createContext,
  useContext,
  type ReactNode,
} from "react";

import { I18nProvider, isLocale, persistLocale, type Locale } from "@/lib/i18n";
import {
  DEFAULT_LAB_SETTINGS,
  UI_TEXT_SCALE_CONFIG,
  applyColorPaletteToDom,
  fetchServerDataSource,
  loadLabSettings,
  normalizeColorPalette,
  normalizeUiTextScale,
  saveLabSettings,
  type LabSettings,
} from "@/lib/lab-settings";

export interface DeskContextValue {
  settings: LabSettings;
  onSettingsChange: (next: LabSettings) => void;
  activeSymbol: string;
  setActiveSymbol: (sym: string) => void;
  activeTimeframe: string;
  setActiveTimeframe: (tf: string) => void;
}

const DeskContext = createContext<DeskContextValue | null>(null);

export function useDeskContext(): DeskContextValue | null {
  return useContext(DeskContext);
}

const LazyTradingSoundMonitor = lazy(() =>
  import("@/components/mt5/trading-sound-monitor").then((m) => ({
    default: m.TradingSoundMonitor,
  })),
);
import { Toast } from "@/components/panelui/toast";

import { DeskShell } from "@/components/shell/desk-shell";

/**
 * Desk route group: shell + settings state without AI chat runtime.
 *
 * When at /chat, children (ChatWorkspace) manages its own DashboardShell,
 * so we render pass-through to avoid a double-shell. The (desk) layout
 * still stays mounted across navigations — that's the key perf win.
 */
export function DeskProviders({
  children,
  initialLocale,
}: {
  children: ReactNode;
  initialLocale?: Locale;
}) {
  const demo = useDemo();
  const isDemoMode = Boolean(demo);
  const [monitorReady, setMonitorReady] = useState(false);
  const serverPrefsSyncedRef = useRef(false);

  useEffect(() => {
    setMonitorReady(true);
  }, []);
  const [settings, setSettings] = useState<LabSettings>(() => ({
    ...DEFAULT_LAB_SETTINGS,
    locale:
      initialLocale && isLocale(initialLocale)
        ? initialLocale
        : DEFAULT_LAB_SETTINGS.locale,
  }));
  const [activeSymbol, setActiveSymbol] = useState("XAUUSD");
  const [activeTimeframe, setActiveTimeframe] = useState("m15");
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  useEffect(() => {
    // Client-side hydration sync: load full client settings from localStorage/navigator
    const local = loadLabSettings();
    setSettings((prev) => {
      const merged = { ...prev, ...local };
      settingsRef.current = merged;
      return merged;
    });
    persistLocale(local.locale);
  }, []);
  useEffect(() => {
    if (isDemoMode || serverPrefsSyncedRef.current) return;
    // Sync with server prefs for market data provider outside React state updaters
    // so saveLabSettings event dispatches never mutate sibling components mid-render.
    let cancelled = false;
    void fetchServerDataSource().then((dataSource) => {
      if (cancelled) return;
      serverPrefsSyncedRef.current = true;
      const current = settingsRef.current;
      if (current.dataSource === dataSource) return;
      const next = { ...current, dataSource };
      settingsRef.current = next;
      setSettings(next);
      saveLabSettings(next);
    });
    return () => {
      cancelled = true;
    };
  }, [isDemoMode]);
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
    window.addEventListener("charterm:settings-changed", handleSettingsChanged);
    window.addEventListener("charterm:locale-changed", handleLocaleChanged);
    return () => {
      window.removeEventListener("charterm:settings-changed", handleSettingsChanged);
      window.removeEventListener("charterm:locale-changed", handleLocaleChanged);
    };
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const scaleKey = normalizeUiTextScale(settings.textScale);
    const rootPx = UI_TEXT_SCALE_CONFIG[scaleKey].rootFontPx;
    document.documentElement.style.fontSize = `${rootPx}px`;
  }, [settings.textScale]);

  useEffect(() => {
    applyColorPaletteToDom(normalizeColorPalette(settings.colorPalette));
  }, [settings.colorPalette]);


  const onSettingsChange = useCallback((next: LabSettings) => {
    settingsRef.current = next;
    setSettings(next);
    saveLabSettings(next);
  }, []);

  const onLocaleChange = useCallback(
    (locale: Locale) => {
      onSettingsChange({ ...settingsRef.current, locale });
    },
    [onSettingsChange],
  );

  const deskContextValue = useMemo<DeskContextValue>(
    () => ({
      settings,
      onSettingsChange,
      activeSymbol,
      setActiveSymbol,
      activeTimeframe,
      setActiveTimeframe,
    }),
    [settings, onSettingsChange, activeSymbol, activeTimeframe],
  );

  return (
    <I18nProvider
      locale={settings.locale}
      onLocaleChange={onLocaleChange}
    >
      <Toast.Provider
        position="top-right"
        effect="timer"
        timeout={4500}
        limit={3}
        topOffsetClassName="[--toast-top-offset:calc(2.875rem+env(safe-area-inset-top,0px))] md:[--toast-top-offset:calc(2.25rem+env(safe-area-inset-top,0px))] pointer-fine:[--toast-top-offset:calc(2rem+env(safe-area-inset-top,0px))]"
      >
        {monitorReady ? (
          <Suspense fallback={null}>
            <LazyTradingSoundMonitor settings={settings} mode={demo ? "demo" : "live"} />
          </Suspense>
        ) : null}
        <DeskContext.Provider value={deskContextValue}>
          <DeskShell settings={settings} onSettingsChange={onSettingsChange}>
            {children}
          </DeskShell>
        </DeskContext.Provider>
      </Toast.Provider>
    </I18nProvider>
  );
}
