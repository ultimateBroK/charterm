"use client";

import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import {
  RefreshCwIcon,
  ShieldCheckIcon,
  LayersIcon,
  RadioIcon,
  HistoryIcon,
  BarChart3Icon,
  WifiOffIcon,
  ChevronDownIcon,
  CheckIcon,
  CompassIcon,
  CpuIcon,
  LayoutGridIcon,
  TrendingUpIcon,
  CalendarIcon,
  BarChart2Icon,
  TargetIcon,
  PanelTopCloseIcon,
  PanelTopOpenIcon,
  ArrowLeftRightIcon,
  KeyRoundIcon,
  XIcon,
} from "lucide-react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { AccountSummaryCards } from "@/components/mt5/account-summary-cards";
import { OpenPositionsTable } from "@/components/mt5/open-positions-table";
import { HistoryTradesTable } from "@/components/mt5/history-trades-table";
import { TradingCalendarCard } from "@/components/mt5/trading-calendar-card";
import { RiskGuardCard } from "@/components/mt5/risk-guard-card";
import { TelegramConfigPanel } from "@/components/mt5/telegram-config-panel";
import { McpConfigPanel } from "@/components/mt5/mcp-config-panel";
import { ProprConfigDialog } from "@/components/propr/propr-config-dialog";
import { TradingOverviewCard, type OverviewLens } from "@/components/mt5/trading-overview-card";
import { StrategyFingerprintCard } from "@/components/mt5/strategy-fingerprint-card";
import type { Mt5AccountSummary, Mt5Position, Mt5HistoryTrade } from "@/lib/mt5/types";
import { resolveProprLocalizedText } from "@/lib/propr/metrics";
import { MOCK_DEMO_ACCOUNT, MOCK_DEMO_POSITIONS, MOCK_DEMO_HISTORY } from "@/lib/mt5/mock-data";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/panelui/button";
import { Menu } from "@/components/panelui/menu";
import { RollingNumber } from "@/components/panelui/rolling-number";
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

type DashboardTab = "overview" | "positions" | "history" | "strategy" | "rules" | "calendar" | "integrations";

function parseSubtab(searchParams: URLSearchParams): DashboardTab {
  const sub = searchParams.get("subtab") || searchParams.get("tab");
  if (sub === "positions") return "positions";
  if (sub === "history") return "history";
  if (sub === "strategy") return "strategy";
  if (sub === "rules") return "rules";
  if (sub === "calendar") return "calendar";
  if (sub === "integrations") return "integrations";
  return "overview";
}

export interface Mt5DashboardProps {
  spineCollapsed?: boolean;
  onToggleSpine?: () => void;
}

export function Mt5Dashboard({ spineCollapsed = false, onToggleSpine }: Mt5DashboardProps = {}) {
  const { t, locale } = useI18n();
  const m = t.mt5Monitor;
  const isVi = locale === "vi";
  const location = useLocation();
  const navigate = useNavigate();
  const searchParams = useMemo(() => new URLSearchParams(location.searchStr), [location.searchStr]);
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
  const [overviewLens, setOverviewLens] = useState<OverviewLens>("summary");
  const [proprConfigOpen, setProprConfigOpen] = useState(false);
  const [switchingPropr, setSwitchingPropr] = useState(false);

  // Sync subtab when URL query changes (e.g. clicking Rules on AccountSpine or back/forward)
  useEffect(() => {
    setActiveTab(parseSubtab(searchParams));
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
          return next;
        }) as any,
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
  const isLiveConnected = shared ? shared.isLiveConnected : source === "mt5-mcp" || source === "live";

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
    { id: "overview" as const, label: locale === "vi" ? "Tổng quan" : "Overview", icon: BarChart3Icon },
    {
      id: "positions" as const,
      label: locale === "vi" ? "Vị thế" : "Positions",
      count: positions.length,
      isLive: positions.length > 0,
      icon: LayersIcon,
    },
    {
      id: "history" as const,
      label: locale === "vi" ? "Lịch sử" : "History",
      count: history.length,
      icon: HistoryIcon,
    },
    { id: "strategy" as const, label: locale === "vi" ? "Chiến thuật" : "Strategy", icon: CompassIcon },
    { id: "rules" as const, label: locale === "vi" ? "Luật quỹ" : "Rules", icon: ShieldCheckIcon },
    { id: "integrations" as const, label: locale === "vi" ? "Kết nối & TG" : "Connections", icon: CpuIcon },
  ];

  const activeProvider = shared?.activeProvider ?? "mt5";
  const mt5LiveConnected = shared?.mt5LiveConnected ?? (source === "mt5-mcp" || source === "live");
  const proprAccounts = shared?.proprAccounts ?? [];
  const selectedProprAccount =
    proprAccounts.find((a) => a.accountId === shared?.selectedProprAccountId) ?? proprAccounts[0] ?? null;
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

  const overviewLenses = [
    { id: "summary" as const, label: isVi ? "Tổng quan" : "Summary", icon: LayoutGridIcon },
    { id: "charts" as const, label: isVi ? "Biểu đồ P&L" : "P&L Charts", icon: TrendingUpIcon },
    { id: "calendar" as const, label: isVi ? "Lịch P&L" : "Calendar", icon: CalendarIcon },
    { id: "performance" as const, label: isVi ? "Hiệu suất & Chuỗi" : "Performance", icon: BarChart2Icon },
    { id: "radars" as const, label: isVi ? "Radar phân tích" : "Radars", icon: TargetIcon },
  ];

  return (
    <div className="flex flex-col gap-1.5 min-w-0 lg:flex-1 lg:min-h-0 lg:h-full lg:overflow-hidden">
      {/* Unified adaptive toolbar: MT5 tabs + inline xl: Overview lenses + live status & spine toggle */}
      <div className="flex flex-col gap-1.5 pb-1.5 border-b border-border/80 min-w-0 shrink-0 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center justify-between gap-2 md:order-2 md:justify-end shrink-0">
          <span className="text-micro font-mono font-semibold uppercase tracking-wider text-muted-foreground md:hidden">
            {locale === "vi" ? "Tài khoản MT5" : "MT5 Workspace"}
          </span>

          <div className="flex items-center gap-1 shrink-0">
            {shared && (
              <Menu>
                <Menu.Trigger
                  render={
                    <Button
                      variant="outline"
                      size="xs"
                      className={cn(
                        "h-7 pointer-coarse:min-h-10 sm:h-7 max-w-44 text-micro font-mono gap-1.5 touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/75 focus-visible:ring-offset-1 focus-visible:ring-offset-background",
                        activeProvider === "propr"
                          ? "border-primary/40 bg-primary/10 text-primary hover:not-disabled:bg-primary/15 hover:not-disabled:text-primary"
                          : "border-border/70 text-foreground hover:not-disabled:bg-muted/60"
                      )}
                      title={
                        isVi
                          ? "Chuyển đổi tài khoản hiển thị (Ưu tiên MT5, dự phòng Propr chỉ đọc)"
                          : "Switch displayed account (MT5 prioritized, read-only Propr fallback)"
                      }
                    />
                  }
                >
                  <ArrowLeftRightIcon className="size-3 shrink-0 opacity-80" />
                  <span className="truncate font-semibold">{activeSwitcherLabel}</span>
                  <ChevronDownIcon className="size-3 shrink-0 opacity-65" />
                </Menu.Trigger>
                <Menu.Content align="end" className="w-64 font-mono text-caption">
                  <Menu.Group>
                    <Menu.GroupLabel className="font-sans text-micro text-muted-foreground font-semibold px-2 py-1.5">
                      {isVi ? "MetaTrader 5 (Ưu tiên)" : "MetaTrader 5 (Priority)"}
                    </Menu.GroupLabel>
                    <Menu.Item
                      onClick={() => shared.switchToMt5()}
                      className={cn(
                        "flex items-center justify-between gap-2 px-2.5 py-1.5 cursor-pointer rounded-md text-caption",
                        activeProvider === "mt5" && "font-bold text-primary bg-primary/10"
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={cn(
                            "size-1.5 rounded-full shrink-0",
                            mt5LiveConnected ? "bg-bull" : "bg-muted-foreground/50"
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
                      {activeProvider === "mt5" && <CheckIcon className="size-3.5 shrink-0 text-primary" />}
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
                          activeProvider === "propr" && selectedProprAccount?.accountId === acc.accountId;
                        const isFunded = acc.kind !== "challenge";
                        return (
                          <Menu.Item
                            key={acc.accountId}
                            onClick={() => void handleConfirmPropr(acc.accountId)}
                            className={cn(
                              "flex items-center justify-between gap-2 px-2.5 py-1.5 cursor-pointer rounded-md text-caption",
                              isSelected && "font-bold text-primary bg-primary/10"
                            )}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={cn(
                                  "size-1.5 rounded-full shrink-0",
                                  isFunded ? "bg-bull" : "bg-primary"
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
                            {isSelected && <CheckIcon className="size-3.5 shrink-0 text-primary" />}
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
                    variant="outline"
                    size="xs"
                    className={cn(
                      "h-7 pointer-coarse:min-h-10 sm:h-7 text-micro font-mono gap-1.5 touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/75 focus-visible:ring-offset-1 focus-visible:ring-offset-background",
                      isLiveConnected
                        ? "border-bull/30 bg-bull/10 text-bull hover:not-disabled:bg-bull/15 hover:not-disabled:text-bull"
                        : source === "disconnected"
                        ? "border-bear/30 bg-bear/10 text-bear hover:not-disabled:bg-bear/15 hover:not-disabled:text-bear"
                        : "text-muted-foreground"
                    )}
                    title={locale === "vi" ? "Chọn chu kỳ làm mới dữ liệu" : "Select data refresh interval"}
                  />
                }
              >
                {isLiveConnected ? (
                  <span className="size-1.5 rounded-full bg-bull" />
                ) : source === "disconnected" ? (
                  <WifiOffIcon className="size-3 text-bear" />
                ) : (
                  <RadioIcon className="size-3" />
                )}
                <span className="font-semibold">
                  {activeProvider === "propr"
                    ? shared?.proprWsConnected
                      ? "PROPR WS"
                      : "PROPR LIVE"
                    : isLiveConnected
                      ? "LIVE"
                      : source === "disconnected"
                        ? "OFFLINE"
                        : "DEMO"}
                  {activeProvider !== "propr" && autoRefreshSec > 0 ? ` · ${autoRefreshSec}s` : ""}
                </span>
                <ChevronDownIcon className="size-3 opacity-65" />
              </Menu.Trigger>
              <Menu.Content align="end" className="w-44 font-mono text-caption">
                <Menu.Group>
                  <Menu.GroupLabel className="font-sans text-micro text-muted-foreground font-semibold px-2 py-1.5">
                    {m.autoRefresh || (locale === "vi" ? "Tự động làm mới" : "Auto Refresh")}
                  </Menu.GroupLabel>
                  <Menu.Separator />
                  {AUTO_REFRESH_OPTIONS.map((sec) => (
                    <Menu.Item
                      key={sec}
                      onClick={() => handleUpdateRefreshSec(sec)}
                      className={cn(
                        "flex items-center justify-between px-2.5 py-1.5 cursor-pointer rounded-md text-caption",
                        autoRefreshSec === sec && "font-bold text-primary bg-primary/10"
                      )}
                    >
                      <span>
                        {sec === 0
                          ? locale === "vi"
                            ? "Tắt (Thủ công)"
                            : "Off (Manual)"
                          : `${sec}s (${sec} ${locale === "vi" ? "giây" : "sec"})`}
                      </span>
                      {autoRefreshSec === sec && <CheckIcon className="size-3.5 text-primary" />}
                    </Menu.Item>
                  ))}
                </Menu.Group>
              </Menu.Content>
            </Menu>

            <Button
              variant="outline"
              size="icon-xs"
              onClick={handleRefresh}
              disabled={loading}
              className="size-7 pointer-coarse:size-10 sm:size-7 border-border/60 text-muted-foreground hover:not-disabled:text-foreground touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/75 focus-visible:ring-offset-1 focus-visible:ring-offset-background"
              title={t.common.refresh}
              aria-label={t.common.refresh}
            >
              <RefreshCwIcon className={cn("size-3.5", loading && "animate-spin text-primary")} />
              <span className="sr-only">{t.common.refresh}</span>
            </Button>

            {onToggleSpine && (
              <Button
                variant="outline"
                size="icon-xs"
                onClick={onToggleSpine}
                aria-pressed={spineCollapsed}
                className={cn(
                  "size-7 pointer-coarse:size-10 sm:size-7 border-border/60 touch-manipulation transition-[color,background-color,border-color,transform] duration-200 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/75 focus-visible:ring-offset-1 focus-visible:ring-offset-background",
                  spineCollapsed
                    ? "border-primary/40 bg-primary/10 text-primary hover:not-disabled:bg-primary/15"
                    : "text-muted-foreground hover:not-disabled:text-foreground"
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

        <div className="md:order-1 flex flex-wrap items-center gap-1 min-w-0">
          <div
            role="group"
            aria-label={locale === "vi" ? "Mục bảng điều khiển MT5" : "MT5 dashboard views"}
            className="flex flex-wrap items-center gap-0.5 rounded-xl border border-border/60 bg-muted/50 dark:bg-white/[0.03] p-0.5 w-full md:w-auto"
          >
            {toolbarItems.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <Button
                  key={tab.id}
                  variant="ghost"
                  size="xs"
                  aria-pressed={isActive}
                  onClick={() => handleSelectTab(tab.id)}
                  className={cn(
                    "h-7 pointer-coarse:min-h-10 sm:h-7 gap-1.5 px-2 text-caption select-none shrink-0 rounded-lg border transition-colors touch-manipulation",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/75 focus-visible:ring-offset-1 focus-visible:ring-offset-background",
                    isActive
                      ? "border-primary/40 bg-primary/15 text-primary font-semibold shadow-xs hover:not-disabled:bg-primary/20 hover:not-disabled:text-primary"
                      : "border-transparent text-muted-foreground font-medium hover:not-disabled:text-foreground hover:not-disabled:bg-background/70 dark:hover:not-disabled:bg-white/[0.06]"
                  )}
                >
                  <Icon className="size-3.5 shrink-0" />
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <span
                      className={cn(
                        "px-1.5 py-0.5 rounded text-micro font-mono leading-none tabular-nums",
                        isActive
                          ? "bg-primary/20 text-primary font-semibold"
                          : tab.isLive
                          ? "bg-bull/20 text-bull font-semibold"
                          : "bg-background/60 text-muted-foreground"
                      )}
                    >
                      <RollingNumber value={tab.count} format={{ maximumFractionDigits: 0 }} duration={260} />
                    </span>
                  )}
                </Button>
              );
            })}
          </div>

          {activeTab === "overview" && (
            <>
              <span className="hidden xl:block h-4 w-px bg-border/80 mx-1 shrink-0" aria-hidden="true" />
              <div
                role="group"
                aria-label={isVi ? "Chế độ xem tổng quan" : "Overview lenses"}
                className="hidden xl:flex items-center gap-0.5"
              >
                {overviewLenses.map((lens) => {
                  const LensIcon = lens.icon;
                  const active = overviewLens === lens.id;
                  return (
                    <Button
                      key={lens.id}
                      type="button"
                      variant="ghost"
                      size="xs"
                      aria-pressed={active}
                      onClick={() => setOverviewLens(lens.id)}
                      className={cn(
                        "h-7 gap-1.5 px-2 text-caption rounded-lg border transition-colors shrink-0 touch-manipulation",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/75 focus-visible:ring-offset-1 focus-visible:ring-offset-background",
                        active
                          ? "border-primary/40 bg-primary/15 text-primary font-semibold shadow-xs hover:not-disabled:bg-primary/20 hover:not-disabled:text-primary"
                          : "border-transparent text-muted-foreground font-medium hover:not-disabled:text-foreground hover:not-disabled:bg-muted/50"
                      )}
                    >
                      <LensIcon className="size-3.5 shrink-0" />
                      <span>{lens.label}</span>
                    </Button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>

      {/* MT5-not-detected confirmation bar offering available Propr Live account */}
      {shared?.proprConfirmPending && selectedProprAccount && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/35 bg-primary/8 px-3 py-2 text-caption shrink-0">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="size-2 rounded-full bg-bull shrink-0" />
            <span className="text-foreground">
              {isVi
                ? "Chưa phát hiện kết nối MT5 — Đã tìm thấy tài khoản Propr Live:"
                : "No live MT5 detected — Found Propr Live account:"}
            </span>
            <span className="rounded-md border border-border/70 bg-background/60 px-2 py-0.5 font-mono text-micro font-semibold text-foreground">
              {resolveProprLocalizedText(selectedProprAccount.label, "Propr")}
              {resolveProprLocalizedText(selectedProprAccount.phaseName)
                ? ` · ${resolveProprLocalizedText(selectedProprAccount.phaseName)}`
                : ""}{" "}
              · ${selectedProprAccount.balance.toFixed(2)}{" "}
              {resolveProprLocalizedText(selectedProprAccount.currency, "USDC")}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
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
            <Button
              type="button"
              size="xs"
              variant="ghost"
              onClick={() => shared.dismissProprPrompt()}
              title={isVi ? "Giữ chế độ MT5 Demo" : "Keep MT5 Demo"}
            >
              <XIcon className="size-3.5" />
            </Button>
          </div>
        </div>
      )}

      {activeTab === "overview" && (
        <div className="flex flex-col gap-1.5 min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-hidden">
          {!shared && (
            <div className="shrink-0">
              <AccountSummaryCards account={account} history={history} positions={positions} compact />
            </div>
          )}
          <TradingOverviewCard
            account={account}
            positions={positions}
            history={history}
            source={source}
            onNavigateTab={handleSelectTab}
            activeLens={overviewLens}
            onLensChange={setOverviewLens}
            hideLensBarOnDesktop
            className="lg:flex-1 lg:min-h-0"
          />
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
          className="lg:flex-1 lg:min-h-0"
        />
      )}

      {activeTab === "history" && (
        <HistoryTradesTable
          history={history}
          account={account}
          serverOffsetHours={serverOffsetHours}
        />
      )}

      {activeTab === "strategy" && (
        <div className="min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-y-auto scrollbar-thin pr-0.5">
          <StrategyFingerprintCard historyCount={history.length} />
        </div>
      )}

      {/* Legacy ?subtab=calendar alias support */}
      {activeTab === "calendar" && (
        <div className="flex flex-col min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-y-auto scrollbar-thin pr-0.5">
          <TradingCalendarCard account={account} history={history} className="lg:flex-1 lg:min-h-0" />
        </div>
      )}

      {activeTab === "integrations" && (
        <div className="min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-y-auto scrollbar-thin pr-0.5 pb-1">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-stretch lg:h-full">
            <div className="xl:col-span-4 min-w-0 flex flex-col gap-3">
              <McpConfigPanel onConnected={handleRefresh} />
              {shared && (
                <div className="rounded-xl border border-border/80 bg-card/70 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <KeyRoundIcon className="size-4 text-primary shrink-0" />
                      <span className="text-caption font-semibold text-foreground truncate">
                        {isVi ? "Propr.xyz Live (Chỉ đọc)" : "Propr.xyz Live (Read-Only)"}
                      </span>
                    </div>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 font-mono text-micro font-semibold",
                        shared.proprConfigured
                          ? "bg-bull/15 text-bull"
                          : "bg-muted text-muted-foreground"
                      )}
                    >
                      {shared.proprConfigured ? "LIVE" : isVi ? "CHƯA KẾT NỐI" : "OFF"}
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
