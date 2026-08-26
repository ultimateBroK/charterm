"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import {
  RefreshCwIcon,
  BotIcon,
  ShieldCheckIcon,
  LayersIcon,
  TerminalIcon,
  RadioIcon,
  CpuIcon,
  HistoryIcon,
  BarChart3Icon,
} from "lucide-react";
import { AccountSummaryCards } from "@/components/mt5/account-summary-cards";
import { OpenPositionsTable } from "@/components/mt5/open-positions-table";
import { HistoryTradesTable } from "@/components/mt5/history-trades-table";
import { TelegramConfigPanel } from "@/components/mt5/telegram-config-panel";
import { McpConfigPanel } from "@/components/mt5/mcp-config-panel";
import { CachyOSGuideCard } from "@/components/mt5/cachyos-guide-card";
import { TradingOverviewCard } from "@/components/mt5/trading-overview-card";
import type { Mt5AccountSummary, Mt5Position, Mt5HistoryTrade } from "@/lib/mt5/types";
import { MOCK_DEMO_ACCOUNT, MOCK_DEMO_POSITIONS, MOCK_DEMO_HISTORY } from "@/lib/mt5/mock-data";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function Mt5Dashboard() {
  const { t, locale } = useI18n();
  const m = t.mt5Monitor;

  const [account, setAccount] = useState<Mt5AccountSummary>(MOCK_DEMO_ACCOUNT);
  const [positions, setPositions] = useState<Mt5Position[]>(MOCK_DEMO_POSITIONS);
  const [history, setHistory] = useState<Mt5HistoryTrade[]>(MOCK_DEMO_HISTORY);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"overview" | "positions" | "history" | "integrations" | "guide">("overview");
  const [source, setSource] = useState<string>("demo");

  const loadMt5Data = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/mt5/account");
      const data = await res.json();
      setAccount(data.account || MOCK_DEMO_ACCOUNT);
      setPositions(data.positions || MOCK_DEMO_POSITIONS);
      setHistory(data.history || MOCK_DEMO_HISTORY);
      setSource(data.source || "demo");
    } catch {
      setAccount(MOCK_DEMO_ACCOUNT);
      setPositions(MOCK_DEMO_POSITIONS);
      setHistory(MOCK_DEMO_HISTORY);
      setSource("demo");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMt5Data();
  }, [loadMt5Data]);

  return (
    <div className="space-y-4">
      {/* Account KPI Cards */}
      <AccountSummaryCards account={account} />

      {/* Pro Sub-Navigation Segmented Control */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-1 rounded-xl bg-background/40 border border-border/30 backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-1">
          {[
            { id: "overview", label: locale === "vi" ? "Tổng quan" : "Overview", icon: BarChart3Icon },
            { id: "positions", label: locale === "vi" ? "Vị thế mở" : "Positions", count: positions.length, isLive: positions.length > 0, icon: LayersIcon },
            { id: "history", label: locale === "vi" ? "Lịch sử" : "History", count: history.length, icon: HistoryIcon },
            { id: "integrations", label: m.tabIntegrations || "Telegram & Bot", icon: CpuIcon },
            { id: "guide", label: m.tabGuide || (locale === "vi" ? "Hướng dẫn" : "Guide"), icon: TerminalIcon },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={cn(
                  "flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs sm:text-[13px] font-semibold transition-all cursor-pointer select-none",
                  isActive
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
                )}
              >
                <Icon className="size-4" />
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={cn(
                      "px-2 py-0.5 rounded-full text-[11px] font-mono",
                      isActive
                        ? "bg-primary-foreground/20 text-primary-foreground font-bold"
                        : tab.isLive
                        ? "bg-emerald-500/20 text-emerald-400 font-bold"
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

        <div className="flex items-center gap-2 pr-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={loadMt5Data}
            disabled={loading}
            className="h-8 text-xs sm:text-[13px] px-2.5 gap-1.5 text-muted-foreground hover:text-foreground hover:bg-accent/50 rounded-lg cursor-pointer"
          >
            <RefreshCwIcon className={cn("size-3.5", loading && "animate-spin text-primary")} />
            <span className="hidden sm:inline font-medium">{t.common.refresh}</span>
          </Button>
        </div>
      </div>

      {activeTab === "overview" && (
        <TradingOverviewCard account={account} positions={positions} history={history} />
      )}

      {activeTab === "positions" && (
        <OpenPositionsTable positions={positions} />
      )}

      {activeTab === "history" && (
        <HistoryTradesTable history={history} />
      )}

      {activeTab === "integrations" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <TelegramConfigPanel />
          <McpConfigPanel />
        </div>
      )}

      {activeTab === "guide" && <CachyOSGuideCard />}
    </div>
  );
}
