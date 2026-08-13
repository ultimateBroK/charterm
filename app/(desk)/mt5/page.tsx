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
import { AnimatedContent } from "@/components/reactbits/animated-content";
import type { Mt5AccountSummary, Mt5Position, Mt5HistoryTrade } from "@/lib/mt5/types";
import { MOCK_DEMO_ACCOUNT, MOCK_DEMO_POSITIONS, MOCK_DEMO_HISTORY } from "@/lib/mt5/mock-data";
import { useI18n } from "@/lib/i18n";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export default function Mt5MonitorPage() {
  const { t } = useI18n();
  const m = t.mt5Monitor;

  const [account, setAccount] = useState<Mt5AccountSummary>(MOCK_DEMO_ACCOUNT);
  const [positions, setPositions] = useState<Mt5Position[]>(MOCK_DEMO_POSITIONS);
  const [history, setHistory] = useState<Mt5HistoryTrade[]>(MOCK_DEMO_HISTORY);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"overview" | "positions" | "history" | "integrations" | "guide">("overview");
  const [autoRefreshSec, setAutoRefreshSec] = useState<number>(0.5);
  const [source, setSource] = useState<string>("demo");
  const [activeEndpoint, setActiveEndpoint] = useState<string>("");

  const autoRefreshSecRef = useRef<number>(0.5);
  useEffect(() => {
    autoRefreshSecRef.current = autoRefreshSec;
  }, [autoRefreshSec]);

  useEffect(() => {
    try {
      const savedRefresh = localStorage.getItem("chat-lab:mt5-auto-refresh");
      if (savedRefresh !== null) {
        const parsed = parseFloat(savedRefresh);
        if (!isNaN(parsed) && parsed >= 0) {
          setAutoRefreshSec(parsed);
          autoRefreshSecRef.current = parsed;
        }
      }
    } catch (e) {}
  }, []);

  // Lazy guard: track a signature of the last rendered payload. If a poll
  // returns identical data (only `lastUpdated` differs), skip setState so React
  // never re-renders the 9 charts for no-ops.
  const lastPayloadRef = useRef<string>("");

  const fetchMt5Status = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      let mcpEndpoint = "http://127.0.0.1:22346/mcp";
      let apiKey = "";
      try {
        const savedMcp = localStorage.getItem("chat-lab:mt5-mcp-config");
        if (savedMcp) {
          const parsed = JSON.parse(savedMcp);
          if (parsed.endpoint) mcpEndpoint = parsed.endpoint;
          if (parsed.apiKey) apiKey = parsed.apiKey;
        }
      } catch (e) {}

      let telegramConfigStr = "";
      try {
        const savedTg = localStorage.getItem("chat-lab:telegram-config");
        if (savedTg) telegramConfigStr = savedTg;
      } catch (e) {}

      const currentRefreshSec = autoRefreshSecRef.current;
      const url = new URL("/api/mt5/account", window.location.href);
      url.searchParams.set("mcpEndpoint", mcpEndpoint);
      url.searchParams.set("autoRefreshSec", String(currentRefreshSec));

      const headers: Record<string, string> = {};
      if (apiKey) {
        headers["x-mcp-api-key"] = apiKey;
      }
      if (telegramConfigStr) {
        headers["x-telegram-config"] = telegramConfigStr;
      }

      const doFetch = () => fetch(url.toString(), { headers });
      let res = await doFetch();
      if (!res.ok && res.status >= 500) {
        res = await doFetch();
      }
      const data = await res.json();
      if (data.activeEndpoint) {
        setActiveEndpoint(data.activeEndpoint);
      }
      if (data.success && data.account) {
        // Signature excludes lastUpdated so a heartbeat-only poll is a no-op.
        const sig = JSON.stringify([
          data.account.login,
          data.account.balance,
          data.account.equity,
          data.account.margin,
          data.account.freeMargin,
          data.account.marginLevel,
          data.account.floatingProfit,
          data.positions || [],
          data.history || [],
          data.source || "",
          data.activeEndpoint || "",
        ]);
        const nextSource = data.connected === false ? "disconnected" : data.source || "cached";
        if (sig === lastPayloadRef.current) {
          setSource((prev) => (prev === nextSource ? prev : nextSource));
          return;
        }
        lastPayloadRef.current = sig;
        setAccount(data.account);
        setPositions(data.positions || []);
        setHistory(data.history || []);
        setSource(nextSource);
      }
    } catch (e) {
      console.error("Failed to fetch MT5 status", e);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMt5Status(false);
  }, [fetchMt5Status]);

  // Auto-refresh interval — lazy: polls fast while the tab is visible, drops to
  // 5s while hidden (still keeps data fresh for when the user returns).
  useEffect(() => {
    if (autoRefreshSec <= 0) return;
    let timer: ReturnType<typeof setInterval>;
    const start = () => {
      clearInterval(timer);
      timer = setInterval(() => {
        fetchMt5Status(true);
      }, document.hidden ? 5000 : autoRefreshSec * 1000);
    };
    const onVisibility = () => start();
    start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [autoRefreshSec, fetchMt5Status]);

  const activePort = (() => {
    try {
      if (activeEndpoint) {
        const u = new URL(activeEndpoint);
        return u.port ? `Port ${u.port}` : "";
      }
    } catch (e) {}
    return "";
  })();

  return (
    <div className="space-y-6 pb-12">
      {/* Top Header & Account Information Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
              {m.title}
            </h1>
            <span
              className={cn(
                "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border shrink-0",
                source === "mt5-mcp"
                  ? "bg-purple-500/15 text-purple-500 border-purple-500/20"
                  : source === "disconnected"
                    ? "bg-rose-500/15 text-rose-500 border-rose-500/20"
                    : "bg-emerald-500/15 text-emerald-500 border-emerald-500/20"
              )}
            >
              <RadioIcon className={cn("size-3", source === "disconnected" ? "animate-none" : "animate-pulse")} />
              {source === "mt5-mcp"
                ? activePort
                  ? `MT5 MCP (${activePort})`
                  : m.mcpDirectBadge
                : source === "disconnected"
                  ? m.disconnectedBadge
                  : m.readOnlyBadge}
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1 max-w-xl">
            {m.description}
          </p>
        </div>

        {/* Sync Controls */}
        <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
          <span className="text-xs text-muted-foreground font-medium shrink-0">
            {m.autoRefresh}:
          </span>

          <Select
            value={String(autoRefreshSec)}
            onValueChange={(val) => {
              const num = Number(val);
              setAutoRefreshSec(num);
              autoRefreshSecRef.current = num;
              try {
                localStorage.setItem("chat-lab:mt5-auto-refresh", String(num));
              } catch (e) {}
              fetchMt5Status(true);
            }}
          >
            <SelectTrigger className="h-9 min-w-[130px] max-w-[180px] px-3 gap-1.5 rounded-xl border border-border/60 bg-card/60 hover:bg-muted/40 text-xs font-semibold text-foreground transition-all focus:ring-0 shadow-xs cursor-pointer">
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="end" className="bg-[#0c1017] dark:bg-[#0c1017] border border-border/80 shadow-2xl rounded-xl z-[100]">
              <SelectItem value="0.5">0.5s (Ultra Fast 500ms)</SelectItem>
              <SelectItem value="1">1s (Super Fast)</SelectItem>
              <SelectItem value="2">2s (Fast)</SelectItem>
              <SelectItem value="5">5s</SelectItem>
              <SelectItem value="10">10s</SelectItem>
              <SelectItem value="30">30s</SelectItem>
              <SelectItem value="0">{m.off}</SelectItem>
            </SelectContent>
          </Select>

          <button
            type="button"
            onClick={() => fetchMt5Status(false)}
            disabled={loading}
            className="h-9 px-3.5 rounded-xl border border-border/60 bg-card/60 hover:bg-muted/40 text-foreground text-xs font-semibold flex items-center gap-1.5 transition-all shadow-xs disabled:opacity-50 cursor-pointer active:scale-95 shrink-0"
          >
            <RefreshCwIcon className={cn("size-3.5 text-muted-foreground", loading && "animate-spin text-primary")} />
            <span className="whitespace-nowrap">{m.refreshNow}</span>
          </button>
        </div>
      </div>

      {/* Detailed Account Metadata Sub-Header */}
      <div className="flex flex-wrap items-center gap-3 text-xs bg-card/40 border border-border/40 rounded-2xl p-3.5 backdrop-blur-md">
        <div className="flex items-center gap-2 pr-3 border-r border-border/40">
          <span className="text-muted-foreground font-medium">Account:</span>
          <span className="font-bold text-foreground">#{account.login || "180939"}</span>
          <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
            {account.isLive ? m.liveReal : m.demo}
          </span>
        </div>

        <div className="flex items-center gap-2 pr-3 border-r border-border/40">
          <span className="text-muted-foreground font-medium">Broker:</span>
          <span className="font-semibold text-foreground">{account.broker}</span>
        </div>

        <div className="flex items-center gap-2 pr-3 border-r border-border/40">
          <span className="text-muted-foreground font-medium">Server:</span>
          <span className="font-mono text-muted-foreground">{account.server}</span>
        </div>

        <div className="flex items-center gap-1.5 ml-auto text-emerald-500 font-semibold text-[11px]">
          <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>{m.connected}</span>
        </div>
      </div>

      {/* Account KPI Cards */}
      <AccountSummaryCards account={account} />

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-border/40 pb-2 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab("overview")}
          className={cn(
            "flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all duration-200 shrink-0 border",
            activeTab === "overview"
              ? "bg-amber-500/10 text-amber-400 border-amber-500/25 shadow-xs"
              : "border-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground"
          )}
        >
          <BarChart3Icon className="size-4" />
          <span>Trading Overview</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("positions")}
          className={cn(
            "flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all duration-200 shrink-0 border",
            activeTab === "positions"
              ? "bg-primary/10 text-primary border-primary/25 shadow-xs"
              : "border-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground"
          )}
        >
          <LayersIcon className="size-4" />
          <span>{m.tabPositions} ({positions.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("history")}
          className={cn(
            "flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all duration-200 shrink-0 border",
            activeTab === "history"
              ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/25 shadow-xs"
              : "border-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground"
          )}
        >
          <HistoryIcon className="size-4" />
          <span>{m.tabHistory} ({history.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("integrations")}
          className={cn(
            "flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all duration-200 shrink-0 border",
            activeTab === "integrations"
              ? "bg-purple-500/10 text-purple-500 border-purple-500/25 shadow-xs"
              : "border-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground"
          )}
        >
          <CpuIcon className="size-4" />
          <span>{m.tabIntegrations}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("guide")}
          className={cn(
            "flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all duration-200 shrink-0 border",
            activeTab === "guide"
              ? "bg-slate-500/10 text-slate-400 border-slate-500/25 shadow-xs"
              : "border-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground"
          )}
        >
          <TerminalIcon className="size-4" />
          <span>{m.tabGuide}</span>
        </button>
      </div>

      {/* Active Tab View with Hardware-Accelerated Smooth Transition */}
      <AnimatedContent transitionKey={activeTab} distance={8} duration={0.18}>
        {activeTab === "overview" && (
          <div className="space-y-6">
            <TradingOverviewCard history={history} positions={positions} account={account} source={source} />
          </div>
        )}

        {activeTab === "positions" && (
          <div className="space-y-6">
            <OpenPositionsTable positions={positions} />
          </div>
        )}

        {activeTab === "history" && (
          <div className="space-y-6">
            <HistoryTradesTable history={history} account={account} />
          </div>
        )}

        {activeTab === "integrations" && (
          <div className="space-y-6">
            <McpConfigPanel onConnected={fetchMt5Status} />
            <TelegramConfigPanel onConfigChange={() => fetchMt5Status(true)} />
          </div>
        )}

        {activeTab === "guide" && <CachyOSGuideCard />}
      </AnimatedContent>
    </div>
  );
}
