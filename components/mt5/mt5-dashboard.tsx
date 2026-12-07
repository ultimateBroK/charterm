"use client";

import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import {
  RefreshCwIcon,
  ShieldCheckIcon,
  LayersIcon,
  HistoryIcon,
  BarChart3Icon,
  ChevronDownIcon,
  CheckIcon,
  CompassIcon,
  CpuIcon,
  TrendingUpIcon,
  CalendarIcon,
  BarChart2Icon,
  TargetIcon,
  PanelTopCloseIcon,
  PanelTopOpenIcon,
  ArrowLeftRightIcon,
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
import { TradingOverviewCard } from "@/components/mt5/trading-overview-card";
import { LiveAccountOverview } from "@/components/mt5/trading-overview";
import { StrategyFingerprintCard } from "@/components/mt5/strategy-fingerprint-card";
import { derivePropBufferViewModel } from "@/components/portfolio/prop-buffer-cell";
import type { Mt5AccountSummary, Mt5Position, Mt5HistoryTrade } from "@/lib/mt5/types";
import { resolveProprLocalizedText } from "@/lib/propr/metrics";
import { MOCK_DEMO_ACCOUNT, MOCK_DEMO_POSITIONS, MOCK_DEMO_HISTORY } from "@/lib/mt5/mock-data";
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
  const [localAccount, setLocalAccount] = useState<Mt5AccountSummary>(MOCK_DEMO_ACCOUNT);
  const [localPositions, setLocalPositions] = useState<Mt5Position[]>(MOCK_DEMO_POSITIONS);
  const [localHistory, setLocalHistory] = useState<Mt5HistoryTrade[]>(MOCK_DEMO_HISTORY);
  const [localLoading, setLocalLoading] = useState(false);
  const [localSource, setLocalSource] = useState<string>("demo");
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
        to: (location.pathname || "/portfolio") as any,
        search: ((prev: Record<string, unknown>) => {
          const next = { ...prev };
          if (tabId === "overview") delete next.subtab;
          else next.subtab = tabId;
          if (tabId !== "analytics") delete next.lens;
          return next;
        }) as any,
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
        to: (location.pathname || "/portfolio") as any,
        search: ((prev: Record<string, unknown>) => ({
          ...prev,
          subtab: "analytics",
          lens,
        })) as any,
        replace: true,
      });
    },
    [location.pathname, navigate],
  );

  const loadLocalMt5Data = useCallback(async (silent = false) => {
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
    if (!shared) {
      loadLocalMt5Data(false);
    }
  }, [shared, loadLocalMt5Data]);

  useEffect(() => {
    if (shared || localAutoRefreshSec === 0) return;
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      loadLocalMt5Data(true);
    }, refreshIntervalMs);
    return () => clearInterval(timer);
  }, [shared, localAutoRefreshSec, refreshIntervalMs, loadLocalMt5Data]);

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
    { id: "performance" as const, label: isVi ? "Hiệu suất & Chuỗi" : "Performance", icon: BarChart2Icon },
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
    activeProvider === "propr" && selectedProprAccount
      ? `PROPR · ${resolveProprLocalizedText(selectedProprAccount.label, "Propr")}`
      : mt5LiveConnected
        ? `MT5 · #${shared?.mt5Account?.login ?? account.login}`
        : "MT5 · DEMO";

  const handleConfirmPropr = async (accountId?: string) => {
    if (!shared) return;
    setSwitchingPropr(true);
    try {
      await shared.switchToPropr(accountId);
    } finally {
      setSwitchingPropr(false);
    }
  };

  const liveBadgeVariant = isLiveConnected
    ? "success"
    : source === "disconnected"
      ? "destructive"
      : "secondary";

  const liveBadgeText =
    activeProvider === "propr"
      ? shared?.proprWsConnected
        ? "PROPR WS"
        : "PROPR LIVE"
      : isLiveConnected
        ? "LIVE"
        : source === "disconnected"
          ? "OFFLINE"
          : "DEMO";

  return (
    <div className="flex flex-col gap-2 min-w-0 lg:flex-1 lg:min-h-0 lg:h-full lg:overflow-hidden">
      {/* Unified Command Header: Account context first, PanelUI Underline Tabs, Prop Usage & Refresh */}
      <div className="flex flex-col gap-1.5 border-b border-border/60 min-w-0 shrink-0 lg:flex-row lg:items-center lg:justify-between">
        {/* Left: Account Switcher + Live Health Badge */}
        <div className="flex items-center justify-between gap-2 min-w-0 shrink-0">
          <div className="flex items-center gap-1 min-w-0 flex-1 lg:flex-initial">
            {shared && (
              <Menu>
                <Menu.Trigger
                  render={
                    <Button
                      variant="ghost"
                      size="xs"
                      className={cn(
                        "h-8 min-w-0 max-w-[148px] sm:max-w-44 xl:max-w-48 px-1.5 sm:px-2 text-micro font-mono gap-1 touch-manipulation",
                        activeProvider === "propr"
                          ? "text-primary hover:not-disabled:bg-primary/10"
                          : "text-foreground hover:not-disabled:bg-muted/50",
                      )}
                      title={
                        isVi
                          ? "Chuyển đổi tài khoản hiển thị"
                          : "Switch displayed account"
                      }
                    />
                  }
                >
                  <ArrowLeftRightIcon className="size-3 shrink-0 opacity-75" />
                  <span className="truncate font-semibold">{activeSwitcherLabel}</span>
                  <ChevronDownIcon className="size-3 shrink-0 opacity-60" />
                </Menu.Trigger>
                <Menu.Content align="start" className="w-64 font-mono text-caption">
                  <Menu.Group>
                    <Menu.GroupLabel className="font-sans text-micro text-muted-foreground font-semibold px-2 py-1.5">
                      {isVi ? "MetaTrader 5 (Ưu tiên)" : "MetaTrader 5 (Priority)"}
                    </Menu.GroupLabel>
                    <Menu.Item
                      onClick={() => shared.switchToMt5()}
                      className={cn(
                        "flex items-center justify-between gap-2 px-2.5 py-1.5 cursor-pointer rounded-md text-caption",
                        activeProvider === "mt5" && "font-bold text-primary bg-primary/10",
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={cn(
                            "size-1.5 rounded-full shrink-0",
                            mt5LiveConnected ? "bg-bull" : "bg-muted-foreground/50",
                          )}
                        />
                        <div className="min-w-0">
                          <div className="truncate">
                            {mt5LiveConnected
                              ? `MT5 Live #${shared.mt5Account.login}`
                              : isVi
                                ? "MT5 Demo (Chưa kết nối)"
                                : "MT5 Demo (Offline)"}
                          </div>
                          <div className="text-micro text-muted-foreground truncate">
                            {mt5LiveConnected
                              ? `$${shared.mt5Account.balance.toFixed(2)} · ${shared.mt5Account.broker}`
                              : isVi
                                ? "Tự động ưu tiên khi mở MT5"
                                : "Auto-prioritized when MT5 connects"}
                          </div>
                        </div>
                      </div>
                      {activeProvider === "mt5" && (
                        <CheckIcon className="size-3.5 shrink-0 text-primary" />
                      )}
                    </Menu.Item>
                  </Menu.Group>

                  <Menu.Separator />

                  <Menu.Group>
                    <Menu.GroupLabel className="font-sans text-micro text-muted-foreground font-semibold px-2 py-1.5">
                      {isVi ? "Propr.xyz Live (Chỉ đọc)" : "Propr.xyz Live (Read-Only)"}
                    </Menu.GroupLabel>
                    {proprAccounts.length === 0 ? (
                      <div className="px-2.5 py-1.5 font-sans text-micro text-muted-foreground">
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
                        const isSelected =
                          activeProvider === "propr" &&
                          selectedProprAccount?.accountId === acc.accountId;
                        const isFunded = acc.kind !== "challenge";
                        return (
                          <Menu.Item
                            key={acc.accountId}
                            onClick={() => void handleConfirmPropr(acc.accountId)}
                            className={cn(
                              "flex items-center justify-between gap-2 px-2.5 py-1.5 cursor-pointer rounded-md text-caption",
                              isSelected && "font-bold text-primary bg-primary/10",
                            )}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={cn(
                                  "size-1.5 rounded-full shrink-0",
                                  isFunded ? "bg-bull" : "bg-primary",
                                )}
                              />
                              <div className="min-w-0">
                                <div className="truncate">
                                  {resolveProprLocalizedText(acc.label, "Propr")}
                                  {resolveProprLocalizedText(acc.phaseName)
                                    ? ` · ${resolveProprLocalizedText(acc.phaseName)}`
                                    : ""}
                                </div>
                                <div className="text-micro text-muted-foreground truncate">
                                  {isFunded ? "FUNDED" : "CHALLENGE"} · ${acc.balance.toFixed(2)}{" "}
                                  {resolveProprLocalizedText(acc.currency, "USDC")}
                                </div>
                              </div>
                            </div>
                            {isSelected && (
                              <CheckIcon className="size-3.5 shrink-0 text-primary" />
                            )}
                          </Menu.Item>
                        );
                      })
                    )}
                  </Menu.Group>

                  <Menu.Separator />

                  <Menu.Item
                    onClick={() => setProprConfigOpen(true)}
                    className="flex items-center gap-2 px-2.5 py-1.5 cursor-pointer rounded-md text-caption text-muted-foreground hover:text-foreground"
                  >
                    <KeyRoundIcon className="size-3.5 shrink-0" />
                    <span className="font-sans">
                      {isVi ? "Cấu hình kết nối Propr…" : "Configure Propr API…"}
                    </span>
                  </Menu.Item>
                </Menu.Content>
              </Menu>
            )}

            <Menu>
              <Menu.Trigger
                render={
                  <Button
                    variant="ghost"
                    size="xs"
                    className="h-8 px-1 shrink-0 hover:not-disabled:bg-muted/50"
                    title={
                      isVi
                        ? "Chọn chu kỳ làm mới dữ liệu"
                        : "Select data refresh interval"
                    }
                  />
                }
              >
                <Badge
                  variant={liveBadgeVariant}
                  dot={isLiveConnected ? "pulse" : undefined}
                  size="sm"
                  className="font-mono whitespace-nowrap"
                >
                  {liveBadgeText}
                  {activeProvider !== "propr" && autoRefreshSec > 0
                    ? ` · ${autoRefreshSec}s`
                    : ""}
                </Badge>
              </Menu.Trigger>
              <Menu.Content align="start" className="w-44 font-mono text-caption">
                <Menu.Group>
                  <Menu.GroupLabel className="font-sans text-micro text-muted-foreground font-semibold px-2 py-1.5">
                    {m.autoRefresh || (isVi ? "Tự động làm mới" : "Auto Refresh")}
                  </Menu.GroupLabel>
                  <Menu.Separator />
                  {AUTO_REFRESH_OPTIONS.map((sec) => (
                    <Menu.Item
                      key={sec}
                      onClick={() => handleUpdateRefreshSec(sec)}
                      className={cn(
                        "flex items-center justify-between px-2.5 py-1.5 cursor-pointer rounded-md text-caption",
                        autoRefreshSec === sec && "font-bold text-primary bg-primary/10",
                      )}
                    >
                      <span>
                        {sec === 0
                          ? isVi
                            ? "Tắt (Thủ công)"
                            : "Off (Manual)"
                          : `${sec}s (${sec} ${isVi ? "giây" : "sec"})`}
                      </span>
                      {autoRefreshSec === sec && (
                        <CheckIcon className="size-3.5 text-primary" />
                      )}
                    </Menu.Item>
                  ))}
                </Menu.Group>
              </Menu.Content>
            </Menu>
          </div>

          {/* Mobile utility strip */}
          <div className="flex items-center gap-1 lg:hidden shrink-0">
            <Usage
              limit={100}
              value={Math.round(bindingUsedPct)}
              warning={0.6}
              critical={0.85}
              label={isVi ? "Hạn mức Prop" : "Prop DD"}
            >
              <Usage.Trigger variant="pill" />
              <Usage.Content side="bottom" align="end" className="w-72">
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
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={handleRefresh}
              disabled={loading}
              aria-label={t.common.refresh}
            >
              <RefreshCwIcon
                className={cn("size-3.5", loading && "animate-spin text-primary")}
              />
            </Button>
          </div>
        </div>

        {/* Center: PanelUI Underline Tabs */}
        <Tabs
          variant="underline"
          value={activeTab}
          onValueChange={(value) => handleSelectTab(value as DashboardTab)}
          className="min-w-0 flex-1 lg:items-center"
        >
          <Tabs.List
            aria-label={isVi ? "Mục bảng điều khiển MT5" : "MT5 dashboard views"}
            className="shadow-none lg:w-auto"
          >
            {toolbarItems.map((tab) => {
              const Icon = tab.icon;
              return (
                <Tabs.Trigger
                  key={tab.id}
                  value={tab.id}
                  className="h-9 px-2 xl:px-2.5 text-caption gap-1.5"
                >
                  <Icon className="size-3.5 shrink-0" />
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <Tabs.Badge className="font-mono text-micro h-4 min-w-4 px-1">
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

        {/* Right: Desktop Prop Usage Indicator + Refresh + Spine toggle (non-overview) */}
        <div className="hidden lg:flex items-center gap-1.5 shrink-0">
          <Usage
            limit={100}
            value={Math.round(bindingUsedPct)}
            warning={0.6}
            critical={0.85}
            label={isVi ? "Hạn mức Prop" : "Prop DD"}
          >
            <Usage.Trigger variant="pill" />
            <Usage.Content side="bottom" align="end" className="w-72">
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

          <Button
            variant="ghost"
            size="icon-xs"
            onClick={handleRefresh}
            disabled={loading}
            className="size-7 text-muted-foreground hover:not-disabled:text-foreground"
            title={t.common.refresh}
            aria-label={t.common.refresh}
          >
            <RefreshCwIcon
              className={cn("size-3.5", loading && "animate-spin text-primary")}
            />
          </Button>

          {onToggleSpine && activeTab !== "overview" && (
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={onToggleSpine}
              aria-pressed={spineCollapsed}
              className={cn(
                "size-7 transition-colors",
                spineCollapsed
                  ? "text-muted-foreground hover:not-disabled:text-foreground"
                  : "bg-primary/10 text-primary hover:not-disabled:bg-primary/15",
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
              ? "Chưa phát hiện kết nối MT5 — Tìm thấy tài khoản Propr Live:"
              : "No live MT5 detected — Found Propr Live account:"}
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
          <div className="flex items-center justify-between gap-2 shrink-0">
            <Tabs
              variant="segmented"
              value={analyticsLens}
              onValueChange={(v) => setAnalyticsLens(v as AnalyticsLens)}
            >
              <Tabs.List aria-label={isVi ? "Góc nhìn phân tích" : "Analytics views"}>
                {analyticsLenses.map((lens) => {
                  const LensIcon = lens.icon;
                  return (
                    <Tabs.Trigger key={lens.id} value={lens.id} className="h-7 px-2.5 text-xs">
                      <LensIcon className="size-3.5 shrink-0" />
                      <span>{lens.label}</span>
                    </Tabs.Trigger>
                  );
                })}
              </Tabs.List>
            </Tabs>
          </div>

          {analyticsLens === "strategy" ? (
            <div className="min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-y-auto scrollbar-thin pr-0.5">
              <StrategyFingerprintCard historyCount={history.length} />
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
                <div className="rounded-xl border border-border/80 bg-card/70 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <KeyRoundIcon className="size-4 text-primary shrink-0" />
                      <span className="text-caption font-semibold text-foreground truncate">
                        {isVi ? "Propr.xyz Live (Chỉ đọc)" : "Propr.xyz Live (Read-Only)"}
                      </span>
                    </div>
                    <Badge
                      variant={shared.proprConfigured ? "success" : "secondary"}
                      size="sm"
                      className="font-mono"
                    >
                      {shared.proprConfigured ? "LIVE" : isVi ? "CHƯA KẾT NỐI" : "OFF"}
                    </Badge>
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
                        onClick={() => void handleConfirmPropr(proprAccounts[0]?.accountId)}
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
