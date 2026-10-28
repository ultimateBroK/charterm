"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import {
  RadioIcon,
  ShieldCheckIcon,
  SlidersIcon,
  BarChart3Icon,
  RefreshCwIcon,
  SparklesIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LiveRadarView, type LiveSignalItem } from "./live-radar-view";
import { AuditJournalView } from "./audit-journal-view";
import { EdgeConfigView } from "./edge-config-view";
import { EdgeAnalyticsView } from "./edge-analytics-view";
import type { ExecutionModel } from "@/lib/signals/price-action-engine";
import type { TradingSignalRecord } from "@/lib/signals/reconciler";
import { cn } from "@/lib/utils";

type SignalsSubTab = "live" | "audit" | "edge" | "analytics";

export function SignalsPage() {
  const location = useLocation();
  const navigate = useNavigate();

  const searchParams = useMemo(
    () => new URLSearchParams(location.searchStr),
    [location.searchStr],
  );

  const activeTab: SignalsSubTab = useMemo(() => {
    const tab = searchParams.get("tab");
    if (tab === "audit" || tab === "journal") return "audit";
    if (tab === "edge" || tab === "config" || tab === "settings") return "edge";
    if (tab === "analytics" || tab === "stats" || tab === "metrics") return "analytics";
    return "live";
  }, [searchParams]);

  const setTab = (tab: SignalsSubTab) => {
    navigate({
      to: "/signals" as any,
      search: ((prev: any) => {
        const next = { ...prev };
        if (tab === "live") delete next.tab;
        else next.tab = tab;
        return next;
      }) as any,
    });
  };

  // State
  const [timeframe, setTimeframe] = useState<string>("m15");
  const [executionModel, setExecutionModel] = useState<ExecutionModel>("limit_ce");

  const [liveSignals, setLiveSignals] = useState<LiveSignalItem[]>([]);
  const [activeKillzone, setActiveKillzone] = useState<string | null>(null);
  const [liveLoading, setLiveLoading] = useState(false);

  const [historySignals, setHistorySignals] = useState<TradingSignalRecord[]>([]);
  const [metrics, setMetrics] = useState<any>({
    totalSignals: 0,
    activeSignals: 0,
    pendingSignals: 0,
    winCount: 0,
    lossCount: 0,
    expiredCount: 0,
    cancelledCount: 0,
    winRate: 0,
    averageRr: 0,
    totalPips: 0,
    profitFactor: 1,
    avgMaePips: 0,
    avgMfePips: 0,
    bySetup: {},
    byTimeframe: {},
    equityCurve: [],
  });
  const [historyLoading, setHistoryLoading] = useState(false);

  // Fetch Live Signals
  const fetchLive = useCallback(async () => {
    setLiveLoading(true);
    try {
      const res = await fetch(
        `/api/desk/signals/live?symbols=XAUUSD,EURUSD,GBPUSD,USDJPY,BTCUSD&timeframe=${timeframe}&executionModel=${executionModel}&bypassCache=true`,
      );
      const json = await res.json();
      if (json.success && json.data) {
        setLiveSignals(json.data.signals || []);
        setActiveKillzone(json.data.activeKillzone || null);
      }
    } catch (err) {
      console.error("[Signals Desk] Error fetching live signals:", err);
    } finally {
      setLiveLoading(false);
    }
  }, [timeframe, executionModel]);

  // Fetch History Signals
  const fetchHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await fetch("/api/desk/signals/history?limit=100");
      const json = await res.json();
      if (json.success && json.data) {
        setHistorySignals(json.data.signals || []);
        if (json.data.metrics) setMetrics(json.data.metrics);
      }
    } catch (err) {
      console.error("[Signals Desk] Error fetching history signals:", err);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  // Polling for live signals every 20 seconds when on live tab
  useEffect(() => {
    fetchLive();
    if (activeTab === "live") {
      const timer = setInterval(fetchLive, 20_000);
      return () => clearInterval(timer);
    }
  }, [fetchLive, activeTab]);

  // Fetch history when switching to audit or analytics tab
  useEffect(() => {
    fetchHistory();
  }, [fetchHistory, activeTab]);

  const SUB_TABS: Array<{ id: SignalsSubTab; labelVi: string; labelEn: string; icon: any }> = [
    { id: "live", labelVi: "Radar Trực Tiếp", labelEn: "Live Radar", icon: RadioIcon },
    { id: "audit", labelVi: "Sổ Đối Chiếu Không Repaint", labelEn: "No-Repaint Audit", icon: ShieldCheckIcon },
    { id: "edge", labelVi: "Cấu Hình Lợi Thế", labelEn: "Edge Strategy", icon: SlidersIcon },
    { id: "analytics", labelVi: "Hiệu Suất Quant", labelEn: "Quant Analytics", icon: BarChart3Icon },
  ];

  return (
    <div className="flex flex-col flex-1 h-full w-full overflow-hidden bg-background text-foreground p-2 sm:p-3 gap-2.5">
      {/* Subtab Navigation Bar */}
      <div className="flex items-center justify-between border-b border-border/30 pb-2 shrink-0">
        <div className="flex items-center gap-1 sm:gap-2">
          {SUB_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <Button
                key={tab.id}
                variant={isActive ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setTab(tab.id)}
                className={cn(
                  "gap-2 text-xs font-semibold h-8 px-3 rounded-lg transition-colors",
                  isActive
                    ? "bg-secondary text-foreground shadow-xs border border-border/40"
                    : "text-muted-foreground hover:text-foreground hover:bg-accent/40"
                )}
              >
                <Icon className={cn("w-3.5 h-3.5", isActive && "text-primary")} />
                <span>{tab.labelVi}</span>
                {tab.id === "audit" && metrics.totalSignals > 0 && (
                  <Badge variant="outline" className="text-[10px] py-0 px-1 font-mono">
                    {metrics.totalSignals}
                  </Badge>
                )}
              </Button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <Badge
            variant="outline"
            className="text-[10px] font-mono border-primary/40 text-primary bg-primary/10 hidden sm:inline-flex"
          >
            SMC & INSTITUTIONAL ORDER FLOW
          </Badge>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto pr-0.5">
        {activeTab === "live" && (
          <LiveRadarView
            signals={liveSignals}
            activeKillzone={activeKillzone}
            timeframe={timeframe}
            onTimeframeChange={setTimeframe}
            executionModel={executionModel}
            onExecutionModelChange={setExecutionModel}
            onRefresh={fetchLive}
            isLoading={liveLoading}
          />
        )}

        {activeTab === "audit" && (
          <AuditJournalView
            signals={historySignals}
            metrics={metrics}
            onRefresh={fetchHistory}
            isLoading={historyLoading}
          />
        )}

        {activeTab === "edge" && <EdgeConfigView />}

        {activeTab === "analytics" && <EdgeAnalyticsView metrics={metrics} />}
      </div>
    </div>
  );
}
