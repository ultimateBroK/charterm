"use client";

import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import {
  RefreshCwIcon,
  BotIcon,
  ShieldCheckIcon,
  LayersIcon,
  RadioIcon,
  CpuIcon,
  HistoryIcon,
  BarChart3Icon,
  WifiIcon,
  WifiOffIcon,
  TimerIcon,
  ChevronDownIcon,
  CheckIcon,
  CalendarIcon,
} from "lucide-react";
import { useLocation } from "@tanstack/react-router";
import { AccountSummaryCards } from "@/components/mt5/account-summary-cards";
import { OpenPositionsTable } from "@/components/mt5/open-positions-table";
import { HistoryTradesTable } from "@/components/mt5/history-trades-table";
import { TradingCalendarCard } from "@/components/mt5/trading-calendar-card";
import { RiskGuardCard } from "@/components/mt5/risk-guard-card";
import { TelegramConfigPanel } from "@/components/mt5/telegram-config-panel";
import { McpConfigPanel } from "@/components/mt5/mcp-config-panel";
import { RiskGuardSummaryBar } from "@/components/mt5/risk-guard-summary-bar";
import { TradingOverviewCard } from "@/components/mt5/trading-overview-card";
import type { Mt5AccountSummary, Mt5Position, Mt5HistoryTrade } from "@/lib/mt5/types";
import { MOCK_DEMO_ACCOUNT, MOCK_DEMO_POSITIONS, MOCK_DEMO_HISTORY } from "@/lib/mt5/mock-data";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { getMigratedLocalStorageItem } from "@/lib/common/storage";

import { useMt5AutoRefresh, AUTO_REFRESH_OPTIONS } from "@/lib/mt5/use-mt5-auto-refresh";
const MCP_STORAGE_KEY = "charterm:mt5-mcp-config";
const LEGACY_MCP_STORAGE_KEY = "chat-lab:mt5-mcp-config";
const TG_STORAGE_KEY = "charterm:telegram-config";
const LEGACY_TG_STORAGE_KEY = "chat-lab:telegram-config";

export function Mt5Dashboard() {
  const { t, locale } = useI18n();
  const m = t.mt5Monitor;
  const location = useLocation();
  const searchParams = useMemo(() => new URLSearchParams(location.searchStr), [location.searchStr]);

  const [account, setAccount] = useState<Mt5AccountSummary>(MOCK_DEMO_ACCOUNT);
  const [positions, setPositions] = useState<Mt5Position[]>(MOCK_DEMO_POSITIONS);
  const [history, setHistory] = useState<Mt5HistoryTrade[]>(MOCK_DEMO_HISTORY);
  const [loading, setLoading] = useState(false);
  type DashboardTab = "overview" | "positions" | "history" | "rules" | "calendar" | "integrations";
  const [activeTab, setActiveTab] = useState<DashboardTab>(() => {
    const sub = searchParams?.get("subtab") || searchParams?.get("tab");
    if (sub === "positions") return "positions";
    if (sub === "history") return "history";
    if (sub === "rules") return "rules";
    if (sub === "calendar") return "calendar";
    if (sub === "integrations") return "integrations";
    return "overview";
  });
  const [source, setSource] = useState<string>("demo");
  const { autoRefreshSec, setAutoRefreshSec, refreshIntervalMs } = useMt5AutoRefresh();
  const [consecutiveErrors, setConsecutiveErrors] = useState<number>(0);

  const handleUpdateRefreshSec = (sec: number) => {
    setAutoRefreshSec(sec);
    if (sec > 0) {
      loadMt5Data(true);
    }
  };

  const loadMt5Data = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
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
      } catch (e) {}

      let tgStr = "";
      try {
        const savedTg = getMigratedLocalStorageItem(TG_STORAGE_KEY, LEGACY_TG_STORAGE_KEY);
        if (savedTg) tgStr = savedTg;
      } catch (e) {}

      const currentRefresh = autoRefreshSec;

      const url = new URL("/api/mt5/account", window.location.href);
      url.searchParams.set("mcpEndpoint", endpoint);
      url.searchParams.set("autoRefreshSec", String(currentRefresh));

      const headers: Record<string, string> = {};
      if (apiKey) headers["x-mcp-api-key"] = apiKey;
      if (tgStr) headers["x-telegram-config"] = tgStr;

      const res = await fetch(url.toString(), { headers });
      const data = await res.json();

      if (data.success && data.account) {
        setAccount(data.account);
        setPositions(data.positions || []);
        setHistory(data.history || []);
        setSource(data.connected === false ? "disconnected" : (data.source || "cached"));
        setConsecutiveErrors(0);
      } else if (data.connected === false) {
        setConsecutiveErrors((prev) => {
          const next = prev + 1;
          if (next >= 2) setSource("disconnected");
          return next;
        });
      }
    } catch {
      setConsecutiveErrors((prev) => {
        const next = prev + 1;
        if (next >= 2) setSource("disconnected");
        return next;
      });
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  // Initial load
  useEffect(() => {
    loadMt5Data(false);
  }, [loadMt5Data]);

  // Continuous auto-streaming interval according to user-selected refresh rate
  useEffect(() => {
    if (autoRefreshSec === 0) return;

    const intervalMs = refreshIntervalMs;
    const timer = setInterval(() => {
      loadMt5Data(true);
    }, intervalMs);

    return () => clearInterval(timer);
  }, [autoRefreshSec, refreshIntervalMs, loadMt5Data]);

  const isLiveConnected = source === "mt5-mcp" || source === "live";

  return (
    <div className="space-y-2.5">
      {/* Account KPI Cards */}
      <AccountSummaryCards account={account} history={history} positions={positions} />

      {/* Pro Sub-Navigation Segmented Control */}
      <div className="flex items-center justify-between gap-2 p-1 sm:p-1.5 rounded-xl surface-card">
        <div className="flex items-center gap-0.5 flex-nowrap sm:flex-wrap min-w-0 flex-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {[
            { id: "overview", label: locale === "vi" ? "Tổng quan" : "Overview", icon: BarChart3Icon },
            { id: "positions", label: locale === "vi" ? "Vị thế mở" : "Positions", count: positions.length, isLive: positions.length > 0, icon: LayersIcon },
            { id: "history", label: locale === "vi" ? "Lịch sử" : "History", count: history.length, icon: HistoryIcon },
            { id: "rules", label: locale === "vi" ? "Luật quỹ" : "Rules", icon: ShieldCheckIcon },
            { id: "calendar", label: m.tabCalendar || "Calendar", icon: CalendarIcon },
            { id: "integrations", label: m.tabIntegrations || "Telegram & Bot", icon: CpuIcon },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={cn(
                  "flex items-center gap-1.5 h-10 pointer-fine:h-8 px-2.5 sm:px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer select-none whitespace-nowrap shrink-0 touch-manipulation",
                  isActive
                    ? "border border-primary/50 bg-primary/15 text-primary shadow-[0_0_12px_-2px_color-mix(in_oklab,var(--primary)_35%,transparent)] font-bold"
                    : "border border-transparent text-muted-foreground hover:text-foreground hover:bg-accent/50"
                )}
              >
                <Icon className="size-3.5 sm:size-4 shrink-0" />
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={cn(
                      "px-1.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-mono",
                      isActive
                        ? "bg-primary/25 text-primary font-bold border border-primary/40"
                        : tab.isLive
                        ? "bg-bull/20 text-bull font-bold"
                        : "bg-muted text-muted-foreground"
                    )}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 pr-1 shrink-0">
          {/* Live Streaming Indicator Pill Badge */}
          {isLiveConnected ? (
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold font-mono bg-bull/10 text-bull border border-bull/25">
              <span className="size-2 rounded-full bg-bull animate-pulse shadow-sm" />
              <span>LIVE {autoRefreshSec > 0 ? `· ${autoRefreshSec}s` : ""}</span>
            </div>
          ) : source === "disconnected" ? (
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold font-mono bg-bear/10 text-bear border border-bear/25">
              <WifiOffIcon className="size-3 text-bear" />
              <span>OFFLINE</span>
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold font-mono bg-muted/60 text-muted-foreground border border-border/40">
              <RadioIcon className="size-3" />
              <span>DEMO</span>
            </div>
          )}

          {/* Refresh Interval Selector Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="h-8 px-2.5 text-xs sm:text-[12px] font-mono gap-1.5 border-border/40 bg-background/60 hover:bg-accent/50 rounded-lg cursor-pointer shadow-2xs"
                title={locale === "vi" ? "Chọn chu kỳ làm mới dữ liệu MT5" : "Select MT5 data refresh interval"}
              >
                <TimerIcon className="size-3.5 text-primary" />
                <span className="font-semibold">
                  {autoRefreshSec === 0 ? (locale === "vi" ? "Tắt" : "Off") : `${autoRefreshSec}s`}
                </span>
                <ChevronDownIcon className="size-3 text-muted-foreground opacity-60" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44 font-mono text-xs">
              <DropdownMenuLabel className="font-sans text-[11px] text-muted-foreground font-semibold px-2 py-1.5">
                {m.autoRefresh || (locale === "vi" ? "Tự động làm mới" : "Auto Refresh")}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {AUTO_REFRESH_OPTIONS.map((sec) => (
                <DropdownMenuItem
                  key={sec}
                  onClick={() => handleUpdateRefreshSec(sec)}
                  className={cn(
                    "flex items-center justify-between px-2.5 py-1.5 cursor-pointer rounded-md text-xs",
                    autoRefreshSec === sec && "font-bold text-primary bg-primary/10"
                  )}
                >
                  <span>
                    {sec === 0
                      ? (locale === "vi" ? "Tắt (Thủ công)" : "Off (Manual)")
                      : `${sec}s (${sec} ${locale === "vi" ? "giây" : "sec"})`}
                  </span>
                  {autoRefreshSec === sec && <CheckIcon className="size-3.5 text-primary" />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => loadMt5Data(false)}
            disabled={loading}
            className="h-8 text-xs sm:text-[13px] px-2.5 gap-1.5 text-muted-foreground hover:text-foreground hover:bg-accent/50 rounded-lg cursor-pointer"
          >
            <RefreshCwIcon className={cn("size-3.5", loading && "animate-spin text-primary")} />
            <span className="hidden sm:inline font-medium">{t.common.refresh}</span>
          </Button>
        </div>
      </div>

      {activeTab === "overview" && (
        <div className="space-y-2.5">
          <RiskGuardSummaryBar
            account={account}
            history={history}
            positions={positions}
            onNavigateToRules={() => setActiveTab("rules")}
          />
          <TradingOverviewCard account={account} positions={positions} history={history} onNavigateTab={setActiveTab} />
        </div>
      )}

      {activeTab === "rules" && (
        <div className="space-y-4">
          <RiskGuardCard account={account} history={history} positions={positions} isFullView={true} />
        </div>
      )}

      {activeTab === "positions" && (
        <OpenPositionsTable positions={positions} />
      )}

      {activeTab === "history" && (
        <HistoryTradesTable history={history} />
      )}

      {activeTab === "calendar" && (
        <TradingCalendarCard account={account} history={history} />
      )}

      {activeTab === "integrations" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <TelegramConfigPanel />
          <McpConfigPanel />
        </div>
      )}
    </div>
  );
}
