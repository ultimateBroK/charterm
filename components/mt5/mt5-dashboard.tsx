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
} from "lucide-react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { AccountSummaryCards } from "@/components/mt5/account-summary-cards";
import { OpenPositionsTable } from "@/components/mt5/open-positions-table";
import { HistoryTradesTable } from "@/components/mt5/history-trades-table";
import { TradingCalendarCard } from "@/components/mt5/trading-calendar-card";
import { RiskGuardCard } from "@/components/mt5/risk-guard-card";
import { TelegramConfigPanel } from "@/components/mt5/telegram-config-panel";
import { McpConfigPanel } from "@/components/mt5/mcp-config-panel";
import { TradingOverviewCard } from "@/components/mt5/trading-overview-card";
import { StrategyFingerprintCard } from "@/components/mt5/strategy-fingerprint-card";
import type { Mt5AccountSummary, Mt5Position, Mt5HistoryTrade } from "@/lib/mt5/types";
import { MOCK_DEMO_ACCOUNT, MOCK_DEMO_POSITIONS, MOCK_DEMO_HISTORY } from "@/lib/mt5/mock-data";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/panelui/button";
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
import { useOptionalPortfolioMt5Data } from "@/lib/mt5/use-mt5-portfolio-data";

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

export function Mt5Dashboard() {
  const { t, locale } = useI18n();
  const m = t.mt5Monitor;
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
  const [, setConsecutiveErrors] = useState<number>(0);

  const {
    autoRefreshSec: localAutoRefreshSec,
    setAutoRefreshSec: setLocalAutoRefreshSec,
    refreshIntervalMs,
  } = useMt5AutoRefresh();
  const autoRefreshSecRef = useRef(localAutoRefreshSec);
  autoRefreshSecRef.current = localAutoRefreshSec;

  const [activeTab, setActiveTab] = useState<DashboardTab>(() => parseSubtab(searchParams));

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
    const timer = setInterval(() => loadLocalMt5Data(true), refreshIntervalMs);
    return () => clearInterval(timer);
  }, [shared, localAutoRefreshSec, refreshIntervalMs, loadLocalMt5Data]);

  const account = shared ? shared.account : localAccount;
  const positions = shared ? shared.positions : localPositions;
  const history = shared ? shared.history : localHistory;
  const loading = shared ? shared.loading : localLoading;
  const source = shared ? shared.source : localSource;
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
  ];

  return (
    <div className="flex flex-col gap-1.5 min-w-0 lg:flex-1 lg:min-h-0 lg:h-full lg:overflow-hidden">
      {/* Quiet hairline toolbar with unified Live/Interval pill */}
      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-border min-w-0 shrink-0">
        <div className="flex items-center gap-1 min-w-0 flex-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {toolbarItems.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <Button
                key={tab.id}
                variant="outline"
                size="sm"
                onClick={() => handleSelectTab(tab.id)}
                className={cn(
                  "h-7 gap-1.5 px-2.5 rounded-lg text-xs font-medium select-none shrink-0",
                  isActive
                    ? "bg-primary/12 text-primary border-primary/35 font-semibold hover:not-disabled:bg-primary/18 hover:not-disabled:text-primary"
                    : "border-transparent bg-transparent text-muted-foreground hover:not-disabled:text-foreground hover:not-disabled:bg-muted/35 shadow-none"
                )}
              >
                <Icon className="size-3.5 shrink-0" />
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={cn(
                      "px-1.5 py-0.5 rounded text-[11px] font-mono leading-none",
                      isActive
                        ? "bg-primary/20 text-primary font-semibold"
                        : tab.isLive
                        ? "bg-bull/20 text-bull font-semibold"
                        : "bg-muted/60 text-muted-foreground"
                    )}
                  >
                    {tab.count}
                  </span>
                )}
              </Button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className={cn(
                  "h-7 px-2.5 text-[11px] font-mono gap-1.5 rounded-lg cursor-pointer",
                  isLiveConnected
                    ? "border-bull/30 bg-bull/10 text-bull hover:bg-bull/15"
                    : source === "disconnected"
                    ? "border-bear/30 bg-bear/10 text-bear hover:bg-bear/15"
                    : "border-border bg-muted/30 text-muted-foreground hover:bg-muted/50"
                )}
                title={locale === "vi" ? "Chọn chu kỳ làm mới dữ liệu MT5" : "Select MT5 data refresh interval"}
              >
                {isLiveConnected ? (
                  <span className="size-1.5 rounded-full bg-bull animate-pulse" />
                ) : source === "disconnected" ? (
                  <WifiOffIcon className="size-3 text-bear" />
                ) : (
                  <RadioIcon className="size-3" />
                )}
                <span className="font-semibold">
                  {isLiveConnected ? "LIVE" : source === "disconnected" ? "OFFLINE" : "DEMO"}
                  {autoRefreshSec > 0 ? ` · ${autoRefreshSec}s` : ""}
                </span>
                <ChevronDownIcon className="size-3 opacity-65" />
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
                      ? locale === "vi"
                        ? "Tắt (Thủ công)"
                        : "Off (Manual)"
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
            onClick={handleRefresh}
            disabled={loading}
            className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground hover:bg-muted/40 rounded-lg cursor-pointer"
            title={t.common.refresh}
          >
            <RefreshCwIcon className={cn("size-3.5", loading && "animate-spin text-primary")} />
            <span className="sr-only">{t.common.refresh}</span>
          </Button>
        </div>
      </div>

      {activeTab === "overview" && (
        <div className="flex flex-col gap-2 min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-hidden">
          <div className="shrink-0">
            <AccountSummaryCards account={account} history={history} positions={positions} compact />
          </div>
          <TradingOverviewCard
            account={account}
            positions={positions}
            history={history}
            source={source}
            onNavigateTab={handleSelectTab}
            className="lg:flex-1 lg:min-h-0"
          />
        </div>
      )}

      {activeTab === "rules" && (
        <div className="min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-y-auto scrollbar-thin pr-0.5">
          <RiskGuardCard account={account} history={history} positions={positions} isFullView={true} />
        </div>
      )}

      {activeTab === "positions" && (
        <OpenPositionsTable positions={positions} className="lg:flex-1 lg:min-h-0" />
      )}

      {activeTab === "history" && <HistoryTradesTable history={history} account={account} />}

      {activeTab === "strategy" && (
        <div className="min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-y-auto scrollbar-thin pr-0.5">
          <StrategyFingerprintCard historyCount={history.length} />
        </div>
      )}

      {/* Legacy ?subtab=calendar and ?subtab=integrations alias support */}
      {activeTab === "calendar" && (
        <div className="min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-y-auto scrollbar-thin pr-0.5">
          <TradingCalendarCard account={account} history={history} />
        </div>
      )}

      {activeTab === "integrations" && (
        <div className="min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-y-auto scrollbar-thin pr-0.5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <TelegramConfigPanel />
            <McpConfigPanel />
          </div>
        </div>
      )}
    </div>
  );
}
