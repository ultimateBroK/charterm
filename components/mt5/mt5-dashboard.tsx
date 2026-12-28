"use client";

import { isMt5Enabled, useMt5Enabled } from "@/lib/mt5/enabled";
import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import {
  RefreshCwIcon,
  ShieldCheckIcon,
  LayersIcon,
  HistoryIcon,
  BarChart3Icon,
  ChevronDownIcon,
  CompassIcon,
  CpuIcon,
  TrendingUpIcon,
  CalendarIcon,
  BarChart2Icon,
  TargetIcon,
  PanelTopCloseIcon,
  PanelTopOpenIcon,
  KeyRoundIcon,
  LineChartIcon,
} from "lucide-react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { OpenPositionsTable } from "@/components/mt5/open-positions-table";
import { HistoryTradesTable } from "@/components/mt5/history-trades-table";
import { RiskGuardCard } from "@/components/mt5/risk-guard-card";
import { TelegramConfigPanel } from "@/components/mt5/telegram-config-panel";
import { McpConfigPanel } from "@/components/mt5/mcp-config-panel";
import { ProprConfigDialog } from "@/components/propr/propr-config-dialog";
import { FROSTED_CARD_SURFACE } from "@/components/panelui/frosted-surface";
import { Spinner } from "@/components/panelui/spinner";
import { TradingOverviewCard } from "@/components/mt5/trading-overview-card";
import { LiveAccountOverview } from "@/components/mt5/trading-overview";
import { StrategyFingerprintCard } from "@/components/mt5/strategy-fingerprint-card";
import { derivePropBufferViewModel } from "@/components/portfolio/prop-buffer-cell";
import type { Mt5AccountSummary, Mt5Position, Mt5HistoryTrade } from "@/lib/mt5/types";
import { resolveProprLocalizedText } from "@/lib/propr/metrics";
import { calculateRiskGuard, getPresetDisplayName } from "@/lib/mt5/risk-calc";
import { analyzeBehavioralBiases } from "@/lib/desk/behavioral-bias-engine";
import { formatCurrency } from "@/lib/mt5/format";
import { useI18n } from "@/lib/i18n";
import { Alert } from "@/components/panelui/alert";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Menu } from "@/components/panelui/menu";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { Tabs } from "@/components/panelui/tabs";
import { Usage } from "@/components/panelui/usage";
import { IconMorph } from "@/components/ui/icon-morph";
import { cn } from "@/lib/utils";
import { getMigratedLocalStorageItem } from "@/lib/common/storage";
import { useMt5AutoRefresh, AUTO_REFRESH_OPTIONS } from "@/lib/mt5/use-mt5-auto-refresh";
import { useOptionalPortfolioMt5Data } from "@/lib/mt5/use-mt5-portfolio-data";
import { buildProprRiskGuardConfig } from "@/lib/propr/mt5-adapter";

const MCP_STORAGE_KEY = "charterm:mt5-mcp-config";
const LEGACY_MCP_STORAGE_KEY = "chat-lab:mt5-mcp-config";
const TG_STORAGE_KEY = "charterm:telegram-config";
const LEGACY_TG_STORAGE_KEY = "chat-lab:telegram-config";

type DashboardTab =
  | "overview"
  | "positions"
  | "history"
  | "analytics"
  | "rules"
  | "integrations";

type AnalyticsLens = "charts" | "calendar" | "performance" | "radars" | "strategy";

function parseSubtab(searchParams: URLSearchParams): DashboardTab {
  const sub = searchParams.get("subtab") || searchParams.get("tab");
  if (sub === "positions") return "positions";
  if (sub === "history") return "history";
  if (sub === "analytics" || sub === "strategy" || sub === "calendar") return "analytics";
  if (sub === "rules") return "rules";
  if (sub === "integrations") return "integrations";
  return "overview";
}

function parseAnalyticsLens(searchParams: URLSearchParams): AnalyticsLens {
  const sub = searchParams.get("subtab") || searchParams.get("tab");
  const lens = searchParams.get("lens");
  if (sub === "strategy" || lens === "strategy") return "strategy";
  if (sub === "calendar" || lens === "calendar") return "calendar";
  if (lens === "performance") return "performance";
  if (lens === "radars") return "radars";
  return "charts";
}

export interface Mt5DashboardProps {
  spineCollapsed?: boolean;
  onToggleSpine?: () => void;
  onOpenShadow?: () => void;
}

export function Mt5Dashboard({
  spineCollapsed = true,
  onToggleSpine,
  onOpenShadow,
}: Mt5DashboardProps = {}) {
  const { t, locale } = useI18n();
  const m = t.mt5Monitor;
  const isVi = locale === "vi";
  const location = useLocation();
  const navigate = useNavigate();
  const searchParams = useMemo(
    () => new URLSearchParams(location.searchStr),
    [location.searchStr],
  );
  const shared = useOptionalPortfolioMt5Data();

  // Standalone fallback state when rendered outside PortfolioMt5Provider
  const mt5Enabled = useMt5Enabled();
  const EMPTY_MT5_ACCOUNT: Mt5AccountSummary = useMemo(
    () => ({
      balance: 0,
      equity: 0,
      margin: 0,
      freeMargin: 0,
      marginLevel: 0,
      profit: 0,
      floatingProfit: 0,
      leverage: 0,
      currency: "USD",
      server: "",
      broker: "",
      login: 0,
      name: "",
      company: "",
      isLive: false,
      lastUpdated: "",
    }),
    [],
  );
  const [localAccount, setLocalAccount] = useState<Mt5AccountSummary>(EMPTY_MT5_ACCOUNT);
  const [localPositions, setLocalPositions] = useState<Mt5Position[]>([]);
  const [localHistory, setLocalHistory] = useState<Mt5HistoryTrade[]>([]);
  const [localLoading, setLocalLoading] = useState(false);
  const [localSource, setLocalSource] = useState<string>("disconnected");
  const [localServerOffsetHours, setLocalServerOffsetHours] = useState<number | undefined>(undefined);
  const [, setConsecutiveErrors] = useState<number>(0);

  const {
    autoRefreshSec: localAutoRefreshSec,
    setAutoRefreshSec: setLocalAutoRefreshSec,
    refreshIntervalMs,
  } = useMt5AutoRefresh();
  const autoRefreshSecRef = useRef(localAutoRefreshSec);
  autoRefreshSecRef.current = localAutoRefreshSec;

  const [activeTab, setActiveTab] = useState<DashboardTab>(() => parseSubtab(searchParams));
  const [analyticsLens, setAnalyticsLens] = useState<AnalyticsLens>(() =>
    parseAnalyticsLens(searchParams),
  );
  const [proprConfigOpen, setProprConfigOpen] = useState(false);
  const [switchingPropr, setSwitchingPropr] = useState(false);

  // Sync subtab when URL query changes (e.g. clicking Rules or back/forward)
  useEffect(() => {
    setActiveTab(parseSubtab(searchParams));
    const sub = searchParams.get("subtab") || searchParams.get("tab");
    if (sub === "strategy" || sub === "calendar" || searchParams.get("lens")) {
      setAnalyticsLens(parseAnalyticsLens(searchParams));
    }
  }, [searchParams]);

  const handleSelectTab = useCallback(
    (tabId: DashboardTab) => {
      setActiveTab(tabId);
      navigate({
        to: ".",
        search: (prev) => {
          const next: Record<string, unknown> = { ...prev };
          if (tabId === "overview") {
            delete next.subtab;
            delete next.tab;
          } else next.subtab = tabId;
          if (tabId !== "analytics") delete next.lens;
          return next;
        },
        replace: true,
      });
    },
    [location.pathname, navigate],
  );

  const handleOpenAnalytics = useCallback(
    (lens: AnalyticsLens) => {
      setAnalyticsLens(lens);
      setActiveTab("analytics");
      navigate({
        to: ".",
        search: (prev) => ({
          ...prev,
          subtab: "analytics",
          lens,
        }),
        replace: true,
      });
    },
    [location.pathname, navigate],
  );

  const loadLocalMt5Data = useCallback(async (silent = false) => {
    if (!isMt5Enabled()) return;
    if (!silent) setLocalLoading(true);
    try {
      let endpoint = "http://127.0.0.1:22346/mcp";
      let apiKey = "";
      try {
        const savedMcp = getMigratedLocalStorageItem(MCP_STORAGE_KEY, LEGACY_MCP_STORAGE_KEY);
        if (savedMcp) {
          const parsed = JSON.parse(savedMcp);
          if (parsed.endpoint) endpoint = parsed.endpoint;
          if (parsed.apiKey) apiKey = parsed.apiKey;
        }
      } catch {
        // ignore
      }

      let tgStr = "";
      try {
        const savedTg = getMigratedLocalStorageItem(TG_STORAGE_KEY, LEGACY_TG_STORAGE_KEY);
        if (savedTg) tgStr = savedTg;
      } catch {
        // ignore
      }

      const url = new URL("/api/mt5/account", window.location.href);
      url.searchParams.set("mcpEndpoint", endpoint);
      if (!silent) {
        url.searchParams.set("autoRefreshSec", String(autoRefreshSecRef.current));
      }

      const headers: Record<string, string> = {};
      if (apiKey) headers["x-mcp-api-key"] = apiKey;
      if (tgStr) headers["x-telegram-config"] = tgStr;

      const res = await fetch(url.toString(), { headers });
      const data = await res.json();
      if (!isMt5Enabled()) return;

      if (data.success && data.account) {
        setLocalAccount(data.account);
        setLocalPositions(data.positions || []);
        setLocalHistory(data.history || []);
        setLocalSource(data.connected === false ? "disconnected" : data.source || "cached");
        if (typeof data.serverOffsetHours === "number" && Number.isFinite(data.serverOffsetHours)) {
          setLocalServerOffsetHours(data.serverOffsetHours);
        }
        setConsecutiveErrors(0);
      } else if (data.connected === false) {
        setConsecutiveErrors((prev) => {
          const next = prev + 1;
          if (next >= 2) setLocalSource("disconnected");
          return next;
        });
      }
    } catch {
      setConsecutiveErrors((prev) => {
        const next = prev + 1;
        if (next >= 2) setLocalSource("disconnected");
        return next;
      });
    } finally {
      if (!silent) setLocalLoading(false);
    }
  }, []);

  useEffect(() => {
    if (shared) return;
    if (mt5Enabled) {
      void loadLocalMt5Data(false);
    } else {
      setLocalAccount(EMPTY_MT5_ACCOUNT);
      setLocalPositions([]);
      setLocalHistory([]);
      setLocalSource("disconnected");
      setLocalServerOffsetHours(undefined);
    }
  }, [shared, mt5Enabled, loadLocalMt5Data, EMPTY_MT5_ACCOUNT]);

  useEffect(() => {
    if (shared || !mt5Enabled || localAutoRefreshSec === 0) return;
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      loadLocalMt5Data(true);
    }, refreshIntervalMs);
    return () => clearInterval(timer);
  }, [shared, mt5Enabled, localAutoRefreshSec, refreshIntervalMs, loadLocalMt5Data]);

  const account = shared ? shared.account : localAccount;
  const positions = shared ? shared.positions : localPositions;
  const history = shared ? shared.history : localHistory;
  const loading = shared ? shared.loading : localLoading;
  const source = shared ? shared.source : localSource;
  const serverOffsetHours = shared ? shared.serverOffsetHours : localServerOffsetHours;
  const autoRefreshSec = shared ? shared.autoRefreshSec : localAutoRefreshSec;
  const isLiveConnected = shared
    ? shared.isLiveConnected
    : source === "mt5-mcp" || source === "live";

  const fallbackRisk = useMemo(
    () => calculateRiskGuard(account, history, positions, undefined, locale),
    [account, history, positions, locale],
  );
  const effectiveRisk = shared?.risk ?? fallbackRisk;

  const fallbackBiasReport = useMemo(
    () => analyzeBehavioralBiases(history, {}),
    [history],
  );
  const effectiveBiasReport = shared?.biasReport ?? fallbackBiasReport;

  const propBufferVm = useMemo(
    () => derivePropBufferViewModel(effectiveRisk),
    [effectiveRisk],
  );

  const bindingUsedPct = Math.max(
    0,
    Math.min(100, 100 - (propBufferVm.bindingMetric.bufferPercent ?? 100)),
  );
  const dailyUsedPct = Math.max(
    0,
    Math.min(100, 100 - (effectiveRisk.daily.bufferPercent ?? 100)),
  );
  const maxDdUsedPct = Math.max(
    0,
    Math.min(100, 100 - (effectiveRisk.maxDrawdown.bufferPercent ?? 100)),
  );

  const handleRefresh = () => {
    if (shared) {
      void shared.refresh(false);
    } else {
      void loadLocalMt5Data(false);
    }
  };

  const handleUpdateRefreshSec = (sec: number) => {
    if (shared) {
      shared.setAutoRefreshSec(sec);
    } else {
      autoRefreshSecRef.current = sec;
      setLocalAutoRefreshSec(sec);
      if (sec > 0) void loadLocalMt5Data(true);
    }
  };

  const toolbarItems = [
    { id: "overview" as const, label: isVi ? "Tổng quan" : "Overview", icon: BarChart3Icon },
    {
      id: "positions" as const,
      label: isVi ? "Vị thế" : "Positions",
      count: positions.length,
      icon: LayersIcon,
    },
    {
      id: "history" as const,
      label: isVi ? "Lịch sử" : "History",
      count: history.length,
      icon: HistoryIcon,
    },
    { id: "analytics" as const, label: isVi ? "Phân tích" : "Analytics", icon: LineChartIcon },
    { id: "rules" as const, label: isVi ? "Luật quỹ" : "Rules", icon: ShieldCheckIcon },
    { id: "integrations" as const, label: isVi ? "Kết nối & TG" : "Connections", icon: CpuIcon },
  ];

  const analyticsLenses = [
    { id: "charts" as const, label: isVi ? "Biểu đồ P&L" : "P&L Charts", icon: TrendingUpIcon },
    { id: "calendar" as const, label: isVi ? "Lịch P&L" : "Calendar", icon: CalendarIcon },
    { id: "performance" as const, label: isVi ? "Hiệu suất" : "Performance", icon: BarChart2Icon },
    { id: "radars" as const, label: isVi ? "Radar phân tích" : "Radars", icon: TargetIcon },
    { id: "strategy" as const, label: isVi ? "Chiến thuật" : "Strategy", icon: CompassIcon },
  ];

  const activeProvider = shared?.activeProvider ?? "mt5";
  const mt5LiveConnected = shared?.mt5LiveConnected ?? (source === "mt5-mcp" || source === "live");
  const proprAccounts = shared?.proprAccounts ?? [];
  const selectedProprAccount =
    proprAccounts.find((a) => a.accountId === shared?.selectedProprAccountId) ??
    proprAccounts[0] ??
    null;
  const activeSwitcherLabel =
    activeProvider === "demo"
      ? "GATE DEMO"
      : activeProvider === "propr" && selectedProprAccount
        ? `PROPR · ${resolveProprLocalizedText(selectedProprAccount.label, "Propr")}`
        : mt5LiveConnected
          ? `MT5 · #${shared?.mt5Account?.login ?? account.login}`
          : "MT5";

  const handleConfirmPropr = async (accountId?: string) => {
    if (!shared) return;
    setSwitchingPropr(true);
    try {
      await shared.switchToPropr(accountId);
    } finally {
      setSwitchingPropr(false);
    }
  };

  const activeAccountRadioValue =
    activeProvider === "demo"
      ? "demo"
      : activeProvider === "propr" && selectedProprAccount
        ? `propr:${selectedProprAccount.accountId}`
        : "mt5";

  const clearDemoModeSearch = () => {
    if (searchParams.get("mode") !== "demo") return;
    navigate({
      to: ".",
      search: (prev) => {
        const next: Record<string, unknown> = { ...prev };
        delete next.mode;
        return next;
      },
      replace: true,
    });
  };

  const handleSelectAccountRadio = (value: string) => {
    if (!shared) return;
    if (value === "demo") {
      navigate({
        to: ".",
        search: (prev) => ({ ...prev, mode: "demo" }),
        replace: true,
      });
      return;
    }
    clearDemoModeSearch();
    if (value === "mt5") {
      shared.switchToMt5();
      return;
    }
    if (value.startsWith("propr:")) {
      void handleConfirmPropr(value.slice("propr:".length));
    }
  };

  const compactFeedTag =
    activeProvider === "demo"
      ? isLiveConnected
        ? "DEMO"
        : "OFF"
      : activeProvider === "propr"
        ? shared?.proprWsConnected
          ? "WS"
          : "LIVE"
        : isLiveConnected
          ? "LIVE"
          : source === "disconnected"
            ? "OFF"
            : "DEMO";

  return (
    <div
      data-amoled-cards="true"
      className="flex flex-col gap-2 min-w-0 lg:flex-1 lg:min-h-0 lg:h-full lg:overflow-hidden"
    >
      {/* Unified Command Header: [1] Account & Feed Context | [2] Workspace & Setup Tabs | [3] Prop DD & Sync */}
      <div className="flex flex-wrap items-center gap-x-1 sm:gap-x-2 gap-y-1 border-b border-border/70 dark:border-white/[0.08] min-w-0 shrink-0 xl:flex-nowrap">
        {/* Left: Unified Account Switcher + Feed Status */}
        <div className="order-1 flex items-center gap-2 min-w-0 max-sm:flex-1 py-1">
          {shared ? (
            <Menu>
              <Menu.Trigger
                render={
                  <Button
                    variant="outline"
                    size="xs"
                    className={cn(
                      "h-9 sm:h-7 min-w-0! max-sm:w-full! max-sm:max-w-full! max-sm:px-1.5 max-sm:gap-1 max-w-[200px] sm:max-w-[240px] px-2 rounded-lg font-mono text-micro gap-1.5 border-border/70 dark:border-white/[0.095] bg-muted/25 dark:bg-[rgb(10_10_10/0.82)] shadow-none dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.07)] backdrop-blur-none hover:not-disabled:bg-muted/50 dark:hover:not-disabled:bg-white/[0.06] touch-manipulation",
                      activeProvider === "demo"
                        ? "border-warn/35 text-foreground"
                        : activeProvider === "propr"
                          ? "border-primary/30 text-foreground"
                          : "text-foreground",
                    )}
                    title={
                      isVi
                        ? "Chuyển đổi tài khoản hiển thị"
                        : "Switch displayed account"
                    }
                  />
                }
              >
                <span
                  className={cn(
                    "size-1.5 rounded-full shrink-0",
                    activeProvider === "demo"
                      ? isLiveConnected
                        ? "bg-warn"
                        : "bg-destructive"
                      : isLiveConnected
                        ? "bg-bull"
                        : source === "disconnected"
                          ? "bg-destructive"
                          : "bg-muted-foreground/60",
                  )}
                />
                <span className="min-w-0 truncate font-semibold tracking-tight">
                  {activeSwitcherLabel}
                </span>
                <span
                  className={cn(
                    "shrink-0 rounded px-1 py-0.5 text-micro font-semibold leading-none ",
                    activeProvider === "demo"
                      ? isLiveConnected
                        ? "bg-warn/15 text-warn"
                        : "bg-destructive/15 text-destructive"
                      : isLiveConnected
                        ? "bg-bull/15 text-bull"
                        : source === "disconnected"
                          ? "bg-destructive/15 text-destructive"
                          : "bg-muted text-muted-foreground",
                  )}
                >
                  {compactFeedTag}
                </span>
                <ChevronDownIcon className="hidden sm:block size-3 shrink-0 text-muted-foreground" />
              </Menu.Trigger>
              <Menu.Content align="start" className="w-76 max-w-[calc(100vw-1.5rem)]">
                <Menu.RadioGroup
                  value={activeAccountRadioValue}
                  onValueChange={handleSelectAccountRadio}
                >
                  <Menu.Group>
                    <Menu.GroupLabel>
                      {isVi ? "Gate Demo (Mô phỏng)" : "Gate Demo (Paper)"}
                    </Menu.GroupLabel>
                    <Menu.RadioItem value="demo" closeOnClick>
                      <span
                        className={cn(
                          "size-2 rounded-full shrink-0",
                          activeProvider === "demo" && isLiveConnected
                            ? "bg-warn"
                            : "bg-warn/60",
                        )}
                      />
                      <div className="min-w-0 flex-1 flex flex-col">
                        <span className="truncate font-medium">
                          {isVi ? "Gate TradFi Demo" : "Gate TradFi Demo"}
                        </span>
                        <span className="truncate text-xs text-muted-foreground tabular-nums">
                          {activeProvider === "demo" && isLiveConnected
                            ? `$${account.equity.toFixed(2)} · 1:${account.leverage}`
                            : isVi
                              ? "Xem số dư, lệnh & thống kê Demo"
                              : "View demo equity, trades & stats"}
                        </span>
                      </div>
                    </Menu.RadioItem>
                  </Menu.Group>

                  <Menu.Separator />

                  <Menu.Group>
                    <Menu.GroupLabel>
                      {isVi ? "MetaTrader 5 (Ưu tiên)" : "MetaTrader 5 (Priority)"}
                    </Menu.GroupLabel>
                    <Menu.RadioItem value="mt5" closeOnClick>
                      <span
                        className={cn(
                          "size-2 rounded-full shrink-0",
                          mt5LiveConnected ? "bg-bull" : "bg-muted-foreground/50",
                        )}
                      />
                      <div className="min-w-0 flex-1 flex flex-col">
                        <span className="truncate font-medium">
                          {mt5LiveConnected
                            ? `MT5 Live #${shared.mt5Account.login}`
                            : isVi
                              ? "MT5 Demo (Chưa kết nối)"
                              : "MT5 Demo (Offline)"}
                        </span>
                        <span className="truncate text-xs text-muted-foreground tabular-nums">
                          {mt5LiveConnected
                            ? `$${shared.mt5Account.balance.toFixed(2)} · ${shared.mt5Account.broker}`
                            : isVi
                              ? "Tự động ưu tiên khi mở MT5"
                              : "Auto-prioritized when MT5 connects"}
                        </span>
                      </div>
                    </Menu.RadioItem>
                  </Menu.Group>

                  <Menu.Separator />

                  <Menu.Group>
                    <Menu.GroupLabel>
                      Propr.xyz
                    </Menu.GroupLabel>
                    {proprAccounts.length === 0 ? (
                      <div className="px-2 py-1.5 text-xs text-muted-foreground">
                        {shared.proprConfigured
                          ? isVi
                            ? "Chưa có tài khoản Propr hoạt động."
                            : "No active Propr accounts found."
                          : isVi
                            ? "Chưa cấu hình Propr API Key."
                            : "Propr API Key not configured."}
                      </div>
                    ) : (
                      proprAccounts.map((acc) => {
                        const isFunded = acc.kind !== "challenge";
                        return (
                          <Menu.RadioItem
                            key={acc.accountId}
                            value={`propr:${acc.accountId}`}
                            closeOnClick
                          >
                            <span
                              className={cn(
                                "size-2 rounded-full shrink-0",
                                isFunded ? "bg-bull" : "bg-primary",
                              )}
                            />
                            <div className="min-w-0 flex-1 flex flex-col">
                              <span className="truncate font-medium">
                                {resolveProprLocalizedText(acc.label, "Propr")}
                                {resolveProprLocalizedText(acc.phaseName)
                                  ? ` · ${resolveProprLocalizedText(acc.phaseName)}`
                                  : ""}
                              </span>
                              <span className="truncate text-xs text-muted-foreground tabular-nums">
                                {isFunded ? "Funded" : "Challenge"} · ${acc.balance.toFixed(2)}{" "}
                                {resolveProprLocalizedText(acc.currency, "USDC")}
                              </span>
                            </div>
                          </Menu.RadioItem>
                        );
                      })
                    )}
                  </Menu.Group>
                </Menu.RadioGroup>

                <Menu.Separator />

                <Menu.Item onClick={() => setProprConfigOpen(true)}>
                  <KeyRoundIcon />
                  <span>
                    {isVi ? "Cấu hình kết nối Propr…" : "Configure Propr API…"}
                  </span>
                </Menu.Item>
              </Menu.Content>
            </Menu>
          ) : (
            <div className="inline-flex items-center h-7 px-2.5 gap-1.5 rounded-lg border border-border/70 dark:border-white/[0.095] bg-muted/25 dark:bg-[rgb(10_10_10/0.82)] dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.07)] font-mono text-micro">
              <span
                className={cn(
                  "size-1.5 rounded-full shrink-0",
                  isLiveConnected
                    ? "bg-bull"
                    : source === "disconnected"
                      ? "bg-destructive"
                      : "bg-muted-foreground/60",
                )}
              />
              <span className="truncate font-semibold">{activeSwitcherLabel}</span>
              <span
                className={cn(
                  "shrink-0 rounded px-1 py-0.5 text-micro font-semibold leading-none uppercase",
                  isLiveConnected
                    ? "bg-bull/15 text-bull"
                    : source === "disconnected"
                      ? "bg-destructive/15 text-destructive"
                      : "bg-muted text-muted-foreground",
                )}
              >
                {compactFeedTag}
              </span>
            </div>
          )}
        </div>

        <span
          aria-hidden="true"
          className="hidden xl:block order-1 h-4 w-px bg-border/60 shrink-0"
        />

        <div className="order-3 flex basis-full gap-2 pb-2 sm:hidden">
          <select
            aria-label={isVi ? "Mục MT5" : "MT5 view"}
            className="h-10 min-w-0 flex-1 rounded-lg border border-border bg-card px-2 text-xs font-medium focus-visible:ring-2 focus-visible:ring-primary"
            value={activeTab}
            onChange={(event) => handleSelectTab(event.target.value as DashboardTab)}
          >
            {toolbarItems.map(({ id, label, count }) => (
              <option key={id} value={id}>{label}{count == null ? "" : ` (${count})`}</option>
            ))}
          </select>
          {activeTab === "analytics" && (
            <select
              aria-label={isVi ? "Phân tích" : "Analytics view"}
              className="h-10 min-w-0 flex-1 rounded-lg border border-border bg-card px-2 text-xs font-medium focus-visible:ring-2 focus-visible:ring-primary"
              value={analyticsLens}
              onChange={(event) => handleOpenAnalytics(event.target.value as AnalyticsLens)}
            >
              {analyticsLenses.map(({ id, label }) => (
                <option key={id} value={id}>{label}</option>
              ))}
            </select>
          )}
        </div>

        {/* Center-Left: PanelUI Underline Tabs (Trading Views + Separated Setup) */}
        <Tabs
          variant="underline"
          value={activeTab}
          onValueChange={(value) => handleSelectTab(value as DashboardTab)}
          className="max-sm:hidden! order-3 basis-full min-w-0 gap-0 xl:order-2 xl:basis-auto xl:flex-1"
        >
          <Tabs.List
            aria-label={isVi ? "Mục bảng điều khiển MT5" : "MT5 dashboard views"}
            className="h-10 shadow-none max-w-full overflow-x-auto scrollbar-none w-full justify-between xl:w-auto"
          >
            {toolbarItems.map((tab) => {
              const Icon = tab.icon;
              const isSetupTab = tab.id === "integrations";
              const isPositionsActiveCount =
                tab.id === "positions" && (tab.count ?? 0) > 0;
              return (
                <Tabs.Trigger
                  key={tab.id}
                  value={tab.id}
                  className={cn(
                    "h-10 px-1 md:px-2 xl:px-1.5 2xl:px-2.5 text-xs md:text-caption gap-1 shrink-0",
                    isSetupTab && "ml-2.5",
                  )}
                >
                  {isSetupTab && (
                    <span
                      aria-hidden="true"
                      className="absolute -left-1.5 top-1/2 -translate-y-1/2 h-3.5 w-px bg-border/70 pointer-events-none"
                    />
                  )}
                  <Icon className="hidden md:block size-3.5 shrink-0" />
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <Tabs.Badge
                      className={cn(
                        "font-mono text-micro h-4 min-w-4 px-1",
                        isPositionsActiveCount
                          ? "bg-primary/15 text-primary font-semibold"
                          : tab.count === 0
                            ? "opacity-60"
                            : undefined,
                      )}
                    >
                      <RollingNumber
                        value={tab.count}
                        format={{ maximumFractionDigits: 0 }}
                        duration={260}
                      />
                    </Tabs.Badge>
                  )}
                </Tabs.Trigger>
              );
            })}
          </Tabs.List>
        </Tabs>

        {/* Right: Single Responsive Utility Cluster (Prop DD Meter + Sync/Refresh + Spine Toggle) */}
        <div className="order-2 ml-auto flex items-center gap-1.5 shrink-0 py-1 xl:order-3 max-sm:gap-1">
          <Usage
            limit={100}
            value={Math.round(bindingUsedPct)}
            warning={0.6}
            critical={0.85}
            label={isVi ? "Hạn mức Prop" : "Prop DD"}
          >
            <Usage.Trigger
              variant="bar"
              className="max-sm:[&>span[aria-hidden]]:w-6 max-[365px]:[&>span[aria-hidden]]:hidden max-sm:px-1.5 h-9 sm:h-7 rounded-lg border border-border/70 dark:border-white/[0.095] bg-muted/25 dark:bg-[rgb(10_10_10/0.82)] dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.07)] px-2 text-micro font-mono gap-1.5 hover:bg-muted/50 dark:hover:bg-white/[0.06]"
            >
              <span className="text-muted-foreground font-sans font-medium">
                {isVi ? "DD" : "Prop DD"}
              </span>
            </Usage.Trigger>
            <Usage.Content side="bottom" align="end" className="w-72 max-w-[calc(100vw-1.5rem)]">
              <Usage.Summary
                label={getPresetDisplayName(effectiveRisk, isVi ? "vi" : "en")}
                unit="%"
              />
              <Usage.Section
                title={isVi ? "Giới hạn quỹ" : "Prop Limits"}
                aside={effectiveRisk.resetInfo.countdownFormatted}
              >
                {propBufferVm.hasDailyLimit && (
                  <Usage.Meter
                    label={isVi ? "Giới hạn ngày" : "Daily DD"}
                    value={Math.round(dailyUsedPct)}
                    note={`${isVi ? "Còn" : "Left"} ${formatCurrency(effectiveRisk.daily.bufferRemaining, { currencySymbol: "$" })}`}
                  />
                )}
                <Usage.Meter
                  label="Max Drawdown"
                  value={Math.round(maxDdUsedPct)}
                  note={`${isVi ? "Sàn" : "Floor"} ${formatCurrency(effectiveRisk.maxDrawdown.breachThresholdLevel, { currencySymbol: "$" })}`}
                />
              </Usage.Section>
              <Usage.Footer className="flex items-center justify-between gap-2">
                <span className="text-micro text-muted-foreground">
                  {isVi ? "Mức an toàn" : "Safety"} {effectiveRisk.safetyScore}%
                </span>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => handleSelectTab("rules")}
                >
                  {isVi ? "Mở Luật quỹ" : "Open Rules"}
                </Button>
              </Usage.Footer>
            </Usage.Content>
          </Usage>

          <div className="inline-flex items-center h-9 sm:h-7 rounded-lg border border-border/70 dark:border-white/[0.095] bg-muted/25 dark:bg-[rgb(10_10_10/0.82)] dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.07)] overflow-hidden">
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={handleRefresh}
              disabled={loading}
              className="h-full w-7 rounded-none first:rounded-l-[7px] last:rounded-r-[7px] focus-visible:ring-2 focus-visible:ring-inset text-muted-foreground hover:not-disabled:text-foreground hover:not-disabled:bg-muted/50"
              title={t.common.refresh}
              aria-label={t.common.refresh}
            >
              {loading ? (
                <Spinner variant="dither" size="sm" aria-hidden="true" role={undefined} className="text-primary" />
              ) : (
                <RefreshCwIcon className="size-3.5" />
              )}
            </Button>
            {activeProvider !== "propr" && activeProvider !== "demo" && (
              <>
                <span aria-hidden="true" className="h-3.5 w-px bg-border/70" />
                <Menu>
                  <Menu.Trigger
                    render={
                      <Button
                        variant="ghost"
                        size="xs"
                        className="h-full px-1.5 rounded-none first:rounded-l-[7px] last:rounded-r-[7px] focus-visible:ring-2 focus-visible:ring-inset font-mono text-micro text-muted-foreground hover:not-disabled:text-foreground hover:not-disabled:bg-muted/50 gap-0.5"
                        title={
                          isVi
                            ? "Chọn chu kỳ làm mới dữ liệu"
                            : "Select data refresh interval"
                        }
                      />
                    }
                  >
                    <span>
                      {autoRefreshSec > 0
                        ? `${autoRefreshSec}s`
                        : isVi
                          ? "Tắt"
                          : "Off"}
                    </span>
                    <ChevronDownIcon className="size-2.5 opacity-65" />
                  </Menu.Trigger>
                  <Menu.Content align="end" className="min-w-44">
                    <Menu.Group>
                      <Menu.GroupLabel>
                        {m.autoRefresh || (isVi ? "Tự động làm mới" : "Auto Refresh")}
                      </Menu.GroupLabel>
                      <Menu.RadioGroup
                        value={String(autoRefreshSec)}
                        onValueChange={(value) => handleUpdateRefreshSec(Number(value))}
                      >
                        {AUTO_REFRESH_OPTIONS.map((sec) => (
                          <Menu.RadioItem key={sec} value={String(sec)} closeOnClick>
                            <span className="tabular-nums">
                              {sec === 0
                                ? isVi
                                  ? "Tắt (Thủ công)"
                                  : "Off (Manual)"
                                : `${sec}s (${sec} ${isVi ? "giây" : "sec"})`}
                            </span>
                          </Menu.RadioItem>
                        ))}
                      </Menu.RadioGroup>
                    </Menu.Group>
                  </Menu.Content>
                </Menu>
              </>
            )}
          </div>

          {onToggleSpine && activeTab !== "overview" && (
            <Button
              variant="outline"
              size="icon-xs"
              onClick={onToggleSpine}
              aria-pressed={spineCollapsed}
              className={cn(
                "hidden lg:inline-flex size-7 rounded-lg border-border/70 shadow-none backdrop-blur-none transition-colors",
                spineCollapsed
                  ? "bg-muted/25 dark:bg-white/[0.03] text-muted-foreground hover:not-disabled:text-foreground"
                  : "border-primary/40 bg-primary/10 text-primary hover:not-disabled:bg-primary/15",
              )}
              title={
                spineCollapsed
                  ? isVi
                    ? "Mở rộng thanh tài khoản"
                    : "Expand account bar"
                  : isVi
                    ? "Thu gọn thanh tài khoản"
                    : "Compact account bar"
              }
              aria-label={
                spineCollapsed
                  ? isVi
                    ? "Mở rộng thanh tài khoản"
                    : "Expand account bar"
                  : isVi
                    ? "Thu gọn thanh tài khoản"
                    : "Compact account bar"
              }
            >
              <IconMorph
                active={spineCollapsed}
                iconOn={<PanelTopOpenIcon className="size-3.5" aria-hidden="true" />}
                iconOff={<PanelTopCloseIcon className="size-3.5" aria-hidden="true" />}
              />
            </Button>
          )}
        </div>
      </div>

      {/* MT5-not-detected confirmation bar offering available Propr Live account */}
      {shared?.proprConfirmPending && selectedProprAccount && (
        <Alert tone="info" variant="banner" className="rounded-xl shrink-0">
          <Alert.Icon />
          <Alert.Title className="text-caption">
            {isVi
              ? "Chưa phát hiện kết nối MT5, đã tìm thấy tài khoản Propr Live:"
              : "No live MT5 detected; found Propr Live account:"}
          </Alert.Title>
          <Alert.Description className="font-mono text-micro">
            {resolveProprLocalizedText(selectedProprAccount.label, "Propr")}
            {resolveProprLocalizedText(selectedProprAccount.phaseName)
              ? ` · ${resolveProprLocalizedText(selectedProprAccount.phaseName)}`
              : ""}{" "}
            · ${selectedProprAccount.balance.toFixed(2)}{" "}
            {resolveProprLocalizedText(selectedProprAccount.currency, "USDC")}
          </Alert.Description>
          <Alert.Actions>
            <Button
              type="button"
              size="xs"
              disabled={switchingPropr}
              onClick={() => void handleConfirmPropr(selectedProprAccount.accountId)}
            >
              {switchingPropr
                ? isVi
                  ? "Đang chuyển..."
                  : "Switching..."
                : isVi
                  ? "Xác nhận chọn Propr"
                  : "Confirm Propr Account"}
            </Button>
          </Alert.Actions>
          <Alert.Close
            onClick={() => shared.dismissProprPrompt()}
            aria-label={isVi ? "Giữ chế độ MT5 Demo" : "Keep MT5 Demo"}
          />
        </Alert>
      )}

      {/* Tab 1: Overview — PanelUI LiveAccountOverview (zero duplicate KPI bands) */}
      {activeTab === "overview" && (
        <div className="flex flex-col min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-y-auto scrollbar-thin pr-0.5 pb-1">
          <LiveAccountOverview
            account={account}
            positions={positions}
            history={history}
            risk={effectiveRisk}
            biasReport={effectiveBiasReport}
            source={source}
            isLiveConnected={isLiveConnected}
            isVi={isVi}
            onNavigateTab={(tab) => handleSelectTab(tab)}
            onOpenAnalytics={handleOpenAnalytics}
            onOpenShadow={onOpenShadow}
            className="lg:flex-1 lg:min-h-0"
          />
        </div>
      )}

      {/* Tab 2: Analytics — Segmented sub-views (P&L Charts, Calendar, Performance, Radars, Strategy) */}
      {activeTab === "analytics" && (
        <div className="flex flex-col gap-2 min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-hidden">
          <div className="hidden sm:flex items-center justify-between gap-2 shrink-0 min-w-0 max-w-full">
            <Tabs
              variant="segmented"
              value={analyticsLens}
              onValueChange={(v) => handleOpenAnalytics(v as AnalyticsLens)}
              className="min-w-0 max-w-full"
            >
              <Tabs.List
                aria-label={isVi ? "Góc nhìn phân tích" : "Analytics views"}
                className="max-w-full overflow-x-auto scrollbar-none"
              >
                {analyticsLenses.map((lens) => {
                  const LensIcon = lens.icon;
                  return (
                    <Tabs.Trigger key={lens.id} value={lens.id} className="h-7 px-2.5 text-xs shrink-0 whitespace-nowrap">
                      <LensIcon className="hidden md:block size-3.5 shrink-0" />
                      <span>{lens.label}</span>
                    </Tabs.Trigger>
                  );
                })}
              </Tabs.List>
            </Tabs>
          </div>

          {analyticsLens === "strategy" ? (
            <div className="min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-y-auto scrollbar-thin pr-0.5">
              <StrategyFingerprintCard
                historyCount={history.length}
                history={history}
                positions={positions}
                account={account}
                provider={activeProvider}
                serverOffsetHours={activeProvider === "mt5" ? serverOffsetHours : 0}
              />
            </div>
          ) : (
            <TradingOverviewCard
              account={account}
              positions={positions}
              history={history}
              source={source}
              onNavigateTab={(tab) =>
                handleSelectTab(tab === "calendar" ? "analytics" : tab)
              }
              activeLens={analyticsLens}
              onLensChange={(lens) =>
                setAnalyticsLens(lens === "summary" ? "charts" : lens)
              }
              hideLensBar
              className="lg:flex-1 lg:min-h-0"
            />
          )}
        </div>
      )}

      {activeTab === "rules" && (
        <div className="min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-y-auto scrollbar-thin pr-0.5">
          <RiskGuardCard
            account={account}
            history={history}
            positions={positions}
            overrideConfig={
              activeProvider === "propr" && selectedProprAccount
                ? buildProprRiskGuardConfig(selectedProprAccount)
                : null
            }
            isFullView={true}
          />
        </div>
      )}

      {activeTab === "positions" && (
        <OpenPositionsTable
          positions={positions}
          account={account}
          serverOffsetHours={serverOffsetHours}
          proprAccountId={
            activeProvider === "propr" ? (shared?.selectedProprAccountId ?? null) : null
          }
          proprPositions={
            activeProvider === "propr" ? (shared?.proprSnapshot?.openPositions ?? []) : undefined
          }
          proprOpenOrders={
            activeProvider === "propr" ? (shared?.proprSnapshot?.openOrders ?? []) : undefined
          }
          proprAccount={
            activeProvider === "propr" ? (shared?.proprSnapshot?.selectedAccount ?? null) : null
          }
          proprDailyMetrics={
            activeProvider === "propr" ? (shared?.proprSnapshot?.dailyMetrics ?? null) : null
          }
          onRefreshPropr={
            activeProvider === "propr" && shared ? () => void shared.refreshPropr() : undefined
          }
          className="lg:flex-1 lg:min-h-0"
        />
      )}

      {activeTab === "history" && (
        <HistoryTradesTable
          history={history}
          account={account}
          serverOffsetHours={serverOffsetHours}
          className="lg:flex-1 lg:min-h-0"
        />
      )}

      {activeTab === "integrations" && (
        <div className="min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-y-auto scrollbar-thin pr-0.5 pb-1">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-stretch lg:h-full">
            <div className="xl:col-span-4 min-w-0 flex flex-col gap-3">
              <McpConfigPanel onConnected={handleRefresh} className="h-full" />
              {shared && (
                <div className={cn("rounded-xl p-3.5 space-y-2.5", FROSTED_CARD_SURFACE)}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <KeyRoundIcon className="size-4 text-primary shrink-0" />
                      <span className="text-caption font-semibold text-foreground truncate">
                        Propr.xyz
                      </span>
                    </div>
                    <span className="font-mono text-xs text-muted-foreground">
                      {shared.proprConfigured
                        ? shared.proprConfigStatus?.env.toUpperCase()
                        : isVi ? "Chưa kết nối" : "Disconnected"}
                    </span>
                  </div>
                  <div className="space-y-1 font-mono text-micro text-muted-foreground">
                    <div className="flex justify-between gap-2">
                      <span>API Key:</span>
                      <span className="text-foreground truncate">
                        {shared.proprConfigStatus?.apiKeyPreview ?? "—"}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span>Builder Code:</span>
                      <span className="text-foreground truncate">
                        {shared.proprConfigStatus?.builderCodePreview ?? "—"}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span>{isVi ? "Tài khoản tìm thấy:" : "Accounts found:"}</span>
                      <span className="text-foreground">{proprAccounts.length}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      className="flex-1"
                      onClick={() => setProprConfigOpen(true)}
                    >
                      {isVi ? "Cấu hình Propr API" : "Configure Propr API"}
                    </Button>
                    {proprAccounts.length > 0 && activeProvider !== "propr" && (
                      <Button
                        type="button"
                        size="xs"
                        onClick={() => {
                          clearDemoModeSearch();
                          void handleConfirmPropr(proprAccounts[0]?.accountId);
                        }}
                      >
                        {isVi ? "Xem Propr" : "View Propr"}
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </div>
            <div className="xl:col-span-8 min-w-0">
              <TelegramConfigPanel layout="wide" className="h-full" />
            </div>
          </div>
        </div>
      )}

      {shared && (
        <ProprConfigDialog
          open={proprConfigOpen}
          onOpenChange={setProprConfigOpen}
          configStatus={shared.proprConfigStatus}
          onSave={shared.saveProprConfig}
        />
      )}
    </div>
  );
}
