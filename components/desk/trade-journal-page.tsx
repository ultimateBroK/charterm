"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import { useMt5AutoRefresh, AUTO_REFRESH_OPTIONS } from "@/lib/mt5/use-mt5-auto-refresh";
import type { Mt5AccountSummary, Mt5HistoryTrade, Mt5Position } from "@/lib/mt5/types";
import {
  getJournalEntries,
  exportJournalToCsv,
  exportJournalToMarkdown,
  type TradeJournalEntry,
  COMMON_SMC_TAGS,
} from "@/lib/desk/trade-journal-storage";
import { TradeChartReviewDialog } from "./trade-chart-review-dialog";
import { calculatePipDifference } from "@/lib/forex/instruments";
import { formatTradeDuration, formatToLocalDateTime } from "@/lib/telegram/formatters";
import { Button } from "@/components/ui/button";
import {
  BookOpenIcon,
  RefreshCwIcon,
  DownloadIcon,
  SearchIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  BarChart3Icon,
  LayersIcon,
  TableIcon,
  LayoutGridIcon,
  CheckCircle2Icon,
  XCircleIcon,
  FilterIcon,
  TagIcon,
  ClockIcon,
  AwardIcon,
  ArrowRightIcon,
  FileSpreadsheetIcon,
  FileTextIcon,
  ChevronDownIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

type CategoryTab = "all" | "history" | "positions";
type TimeFilter = "all" | "today" | "7d" | "month";
type OutcomeFilter = "all" | "win" | "loss";
type DirectionFilter = "all" | "BUY" | "SELL";
type ViewMode = "cards" | "table";

export function TradeJournalPage() {
  const { autoRefreshSec, setAutoRefreshSec, refreshIntervalMs } = useMt5AutoRefresh();

  // MT5 state
  const [account, setAccount] = useState<Mt5AccountSummary | null>(null);
  const [positions, setPositions] = useState<Mt5Position[]>([]);
  const [history, setHistory] = useState<Mt5HistoryTrade[]>([]);
  const [connected, setConnected] = useState<boolean>(false);
  const [source, setSource] = useState<string>("cached");
  const [loading, setLoading] = useState<boolean>(true);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<Date>(new Date());

  // Journal entries & Dialog state
  const [journalEntries, setJournalEntries] = useState<Record<number, TradeJournalEntry>>({});
  const [selectedTrade, setSelectedTrade] = useState<(Mt5HistoryTrade | Mt5Position) | null>(null);
  const [reviewDialogOpen, setReviewDialogOpen] = useState<boolean>(false);

  // Filters & View State
  const [categoryTab, setCategoryTab] = useState<CategoryTab>("all");
  const [timeFilter, setTimeFilter] = useState<TimeFilter>("all");
  const [outcomeFilter, setOutcomeFilter] = useState<OutcomeFilter>("all");
  const [directionFilter, setDirectionFilter] = useState<DirectionFilter>("all");
  const [symbolFilter, setSymbolFilter] = useState<string>("all");
  const [tagFilter, setTagFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [viewMode, setViewMode] = useState<ViewMode>("cards");
  const [exportMenuOpen, setExportMenuOpen] = useState<boolean>(false);

  // Reload journal reflection entries from storage
  const reloadEntries = useCallback(() => {
    setJournalEntries(getJournalEntries());
  }, []);

  useEffect(() => {
    reloadEntries();
    const handleUpdate = () => reloadEntries();
    window.addEventListener("trade-journal-updated", handleUpdate);
    return () => window.removeEventListener("trade-journal-updated", handleUpdate);
  }, [reloadEntries]);

  // Fetch account data
  const fetchData = useCallback(async (isManual = false) => {
    if (isManual) setLoading(true);
    try {
      const res = await fetch(`/api/mt5/account?autoRefreshSec=${autoRefreshSec}`);
      if (res.ok) {
        const data = await res.json();
        if (data.account) setAccount(data.account);
        if (Array.isArray(data.positions)) setPositions(data.positions);
        if (Array.isArray(data.history)) setHistory(data.history);
        setConnected(Boolean(data.connected));
        setSource(data.source || (data.connected ? "live" : "mock"));
        setLastRefreshedAt(new Date());
      }
    } catch {
      // ignore transient network errors
    } finally {
      if (isManual) setLoading(false);
    }
  }, [autoRefreshSec]);

  // Initial fetch and auto-refresh polling
  useEffect(() => {
    fetchData(true);
    if (refreshIntervalMs > 0) {
      const interval = setInterval(() => {
        fetchData(false);
      }, refreshIntervalMs);
      return () => clearInterval(interval);
    }
  }, [fetchData, refreshIntervalMs]);

  // Unique symbols for filter dropdown
  const availableSymbols = useMemo(() => {
    const set = new Set<string>();
    positions.forEach((p) => set.add(p.symbol));
    history.forEach((h) => set.add(h.symbol));
    return Array.from(set).sort();
  }, [positions, history]);

  // Filtered trades list
  const filteredTrades = useMemo(() => {
    const now = Date.now();
    const query = searchQuery.trim().toLowerCase();

    // Combine or pick source
    let list: Array<(Mt5HistoryTrade | Mt5Position) & { isClosedTrade: boolean }> = [];

    if (categoryTab === "all" || categoryTab === "history") {
      list.push(...history.map((h) => ({ ...h, isClosedTrade: true })));
    }
    if (categoryTab === "all" || categoryTab === "positions") {
      list.push(...positions.map((p) => ({ ...p, isClosedTrade: false })));
    }

    return list.filter((trade) => {
      // 1. Symbol Filter
      if (symbolFilter !== "all" && trade.symbol !== symbolFilter) {
        return false;
      }

      // 2. Direction Filter
      if (directionFilter !== "all" && trade.type !== directionFilter) {
        return false;
      }

      // 3. Outcome Filter
      if (outcomeFilter === "win" && trade.profit <= 0) return false;
      if (outcomeFilter === "loss" && trade.profit >= 0) return false;

      // 4. Time Filter
      const tradeTimeStr = trade.openTime || ("closeTime" in trade ? trade.closeTime : "");
      if (timeFilter !== "all" && tradeTimeStr) {
        const tradeTs = new Date(tradeTimeStr).getTime();
        if (timeFilter === "today" && now - tradeTs > 24 * 3600 * 1000) return false;
        if (timeFilter === "7d" && now - tradeTs > 7 * 24 * 3600 * 1000) return false;
        if (timeFilter === "month" && now - tradeTs > 30 * 24 * 3600 * 1000) return false;
      }

      // 5. Tag Filter
      const entry = journalEntries[trade.ticket];
      if (tagFilter !== "all") {
        if (!entry?.tags?.includes(tagFilter)) return false;
      }

      // 6. Search Query
      if (query) {
        const matchTicket = trade.ticket.toString().includes(query);
        const matchSymbol = trade.symbol.toLowerCase().includes(query);
        const matchNotes = entry?.notes?.toLowerCase().includes(query);
        const matchTags = entry?.tags?.some((t) => t.toLowerCase().includes(query));
        if (!matchTicket && !matchSymbol && !matchNotes && !matchTags) return false;
      }

      return true;
    }).sort((a, b) => {
      // Sort newest trades first
      const timeA = new Date(("closeTime" in a ? a.closeTime : a.openTime) || 0).getTime();
      const timeB = new Date(("closeTime" in b ? b.closeTime : b.openTime) || 0).getTime();
      return timeB - timeA;
    });
  }, [
    categoryTab,
    history,
    positions,
    symbolFilter,
    directionFilter,
    outcomeFilter,
    timeFilter,
    tagFilter,
    searchQuery,
    journalEntries,
  ]);

  // Overall Performance KPIs based on closed history
  const kpis = useMemo(() => {
    const closed = history;
    const totalCount = closed.length;
    const winTrades = closed.filter((t) => t.profit > 0);
    const lossTrades = closed.filter((t) => t.profit < 0);

    const netPnl = closed.reduce((acc, t) => acc + t.profit, 0);
    const grossProfit = winTrades.reduce((acc, t) => acc + t.profit, 0);
    const grossLoss = Math.abs(lossTrades.reduce((acc, t) => acc + t.profit, 0));

    const winRate = totalCount > 0 ? (winTrades.length / totalCount) * 100 : 0;
    const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? 99.9 : 0;

    let totalPips = 0;
    let maxWin = 0;
    let maxLoss = 0;

    for (const t of closed) {
      const diff = t.type === "BUY" ? t.closePrice - t.openPrice : t.openPrice - t.closePrice;
      const pips = calculatePipDifference(diff, t.symbol);
      totalPips += pips;
      if (t.profit > maxWin) maxWin = t.profit;
      if (t.profit < maxLoss) maxLoss = t.profit;
    }

    const floatingPnl = positions.reduce((acc, p) => acc + p.profit, 0);
    const floatingVolume = positions.reduce((acc, p) => acc + p.volume, 0);

    return {
      totalCount,
      winCount: winTrades.length,
      lossCount: lossTrades.length,
      netPnl,
      winRate,
      profitFactor,
      totalPips: Number(totalPips.toFixed(1)),
      maxWin,
      maxLoss,
      floatingPnl,
      floatingVolume: Number(floatingVolume.toFixed(2)),
      openCount: positions.length,
    };
  }, [history, positions]);

  const handleOpenTradeReview = (trade: Mt5HistoryTrade | Mt5Position) => {
    setSelectedTrade(trade);
    setReviewDialogOpen(true);
  };

  const handleExportCsv = () => {
    exportJournalToCsv(history, journalEntries);
    setExportMenuOpen(false);
  };

  const handleExportMd = () => {
    exportJournalToMarkdown(history, journalEntries);
    setExportMenuOpen(false);
  };

  return (
    <div className="w-full text-foreground space-y-6">
      {/* Top Header & MT5 Connectivity */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border/60">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-500 dark:text-amber-400 shadow-xs">
              <BookOpenIcon className="w-4 h-4" />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Nhật Ký Giao Dịch MT5
            </h1>
            <span
              className={cn(
                "px-2.5 py-0.5 rounded-full text-xs font-mono font-medium flex items-center gap-1.5",
                connected
                  ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                  : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30"
              )}
            >
              <span
                className={cn(
                  "w-2 h-2 rounded-full",
                  connected ? "bg-emerald-500 dark:bg-emerald-400 animate-ping" : "bg-amber-500 dark:bg-amber-400"
                )}
              />
              {connected
                ? `MT5 Live (${account?.login || "Online"})`
                : "Demo / Mock Fallback"}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Tổng hợp lệnh MT5 tự động kèm biểu đồ nến M30 captured, bóc tách thực thi & phản tư tâm lý.
          </p>
        </div>

        {/* Action Toolbar */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Auto Refresh Interval Selector */}
          <div className="flex items-center bg-card/70 border border-border/60 rounded-lg p-1 text-xs shadow-xs">
            <span className="text-[11px] text-muted-foreground px-2 font-mono">Làm mới:</span>
            {[
              { sec: 0, label: "Tắt" },
              { sec: 1, label: "1s" },
              { sec: 5, label: "5s" },
              { sec: 15, label: "15s" },
            ].map((opt) => (
              <button
                key={opt.sec}
                type="button"
                onClick={() => setAutoRefreshSec(opt.sec)}
                className={cn(
                  "px-2 py-0.5 rounded text-xs transition-colors font-mono cursor-pointer",
                  autoRefreshSec === opt.sec
                    ? "bg-amber-500 text-black font-semibold shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <Button
            size="sm"
            variant="outline"
            onClick={() => fetchData(true)}
            disabled={loading}
            className="h-8 px-3 text-xs bg-card hover:bg-muted/60 border-border/60 text-foreground"
          >
            <RefreshCwIcon className={cn("w-3.5 h-3.5 mr-1.5", loading && "animate-spin")} />
            Làm mới
          </Button>

          {/* Export Dropdown */}
          <div className="relative">
            <Button
              size="sm"
              onClick={() => setExportMenuOpen(!exportMenuOpen)}
              className="h-8 px-3 text-xs bg-card border border-border/60 hover:bg-muted/60 text-foreground"
            >
              <DownloadIcon className="w-3.5 h-3.5 mr-1.5 text-amber-500 dark:text-amber-400" />
              Xuất Nhật Ký
              <ChevronDownIcon className="w-3 h-3 ml-1" />
            </Button>

            {exportMenuOpen && (
              <div
                className="absolute right-0 mt-1 w-44 rounded-lg bg-popover border border-border/60 shadow-xl py-1 z-30 text-popover-foreground"
                onMouseLeave={() => setExportMenuOpen(false)}
              >
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="w-full text-left px-3 py-1.5 text-xs text-foreground hover:bg-muted flex items-center gap-2 cursor-pointer"
                >
                  <FileSpreadsheetIcon className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
                  Xuất file CSV (Excel)
                </button>
                <button
                  type="button"
                  onClick={handleExportMd}
                  className="w-full text-left px-3 py-1.5 text-xs text-foreground hover:bg-muted flex items-center gap-2 cursor-pointer"
                >
                  <FileTextIcon className="w-3.5 h-3.5 text-cyan-500 dark:text-cyan-400" />
                  Xuất file Markdown
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* KPI Performance Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {/* 1. Net Realized PnL */}
        <div className="p-4 rounded-xl border border-border/60 bg-card/60 dark:bg-card/40 backdrop-blur-md shadow-xs relative overflow-hidden group hover:border-border transition-all">
          <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground mb-1 flex items-center justify-between">
            <span>Lợi Nhuận Ròng</span>
            {kpis.netPnl >= 0 ? (
              <TrendingUpIcon className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
            ) : (
              <TrendingDownIcon className="w-4 h-4 text-rose-500 dark:text-rose-400" />
            )}
          </div>
          <div
            className={cn(
              "text-2xl font-bold font-mono tracking-tight",
              kpis.netPnl >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
            )}
          >
            {kpis.netPnl >= 0 ? "+" : ""}
            {kpis.netPnl.toFixed(2)} USD
          </div>
          <div className="text-[11px] text-muted-foreground font-mono mt-1">
            {kpis.winCount} thắng · {kpis.lossCount} thua
          </div>
        </div>

        {/* 2. Win Rate */}
        <div className="p-4 rounded-xl border border-border/60 bg-card/60 dark:bg-card/40 backdrop-blur-md shadow-xs hover:border-border transition-all">
          <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground mb-1">
            Tỷ Lệ Thắng (Win Rate)
          </div>
          <div className="text-2xl font-bold font-mono text-foreground">
            {kpis.winRate.toFixed(1)}%
          </div>
          {/* Progress bar */}
          <div className="w-full bg-muted h-1.5 rounded-full mt-2 overflow-hidden flex">
            <div
              className="bg-emerald-500 h-full transition-all duration-500"
              style={{ width: `${kpis.winRate}%` }}
            />
            <div
              className="bg-rose-500 h-full transition-all duration-500"
              style={{ width: `${100 - kpis.winRate}%` }}
            />
          </div>
          <div className="text-[10px] text-muted-foreground font-mono mt-1">
            Tổng {kpis.totalCount} lệnh đã đóng
          </div>
        </div>

        {/* 3. Profit Factor */}
        <div className="p-4 rounded-xl border border-border/60 bg-card/60 dark:bg-card/40 backdrop-blur-md shadow-xs hover:border-border transition-all">
          <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground mb-1">
            Profit Factor (PF)
          </div>
          <div className="text-2xl font-bold font-mono text-amber-500 dark:text-amber-400">
            {kpis.profitFactor.toFixed(2)}
          </div>
          <div className="text-[11px] text-muted-foreground font-mono mt-1">
            Tỉ số Lãi / Lỗ gộp
          </div>
        </div>

        {/* 4. Total Pips */}
        <div className="p-4 rounded-xl border border-border/60 bg-card/60 dark:bg-card/40 backdrop-blur-md shadow-xs hover:border-border transition-all">
          <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground mb-1">
            Tổng Pips Tích Lũy
          </div>
          <div
            className={cn(
              "text-2xl font-bold font-mono",
              kpis.totalPips >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
            )}
          >
            {kpis.totalPips >= 0 ? "+" : ""}
            {kpis.totalPips} pips
          </div>
          <div className="text-[11px] text-muted-foreground font-mono mt-1">
            Max +{kpis.maxWin.toFixed(1)}$ · Min {kpis.maxLoss.toFixed(1)}$
          </div>
        </div>

        {/* 5. Floating Positions */}
        <div className="p-4 rounded-xl border border-border/60 bg-card/60 dark:bg-card/40 backdrop-blur-md shadow-xs hover:border-border transition-all">
          <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground mb-1 flex items-center justify-between">
            <span>Vị Thế Đang Chạy</span>
            <span className="w-2 h-2 rounded-full bg-cyan-500 dark:bg-cyan-400 animate-pulse" />
          </div>
          <div
            className={cn(
              "text-2xl font-bold font-mono",
              kpis.floatingPnl >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
            )}
          >
            {kpis.floatingPnl >= 0 ? "+" : ""}
            {kpis.floatingPnl.toFixed(2)} USD
          </div>
          <div className="text-[11px] text-cyan-600 dark:text-cyan-400 font-mono mt-1">
            {kpis.openCount} vị thế · {kpis.floatingVolume} lot
          </div>
        </div>
      </div>

      {/* Multi-Criteria Filter Strip & View Switcher */}
      <div className="p-4 rounded-xl border border-border/60 bg-card/40 dark:bg-card/25 backdrop-blur-md space-y-3.5 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Main Category Tabs */}
          <div className="flex items-center gap-1 bg-muted/50 border border-border/60 rounded-lg p-1">
            {[
              { id: "all", label: `Tất cả (${history.length + positions.length})` },
              { id: "history", label: `Lịch sử đã đóng (${history.length})` },
              { id: "positions", label: `Vị thế đang mở (${positions.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryTab(tab.id as CategoryTab)}
                className={cn(
                  "px-3 py-1 rounded text-xs font-medium transition-all cursor-pointer",
                  categoryTab === tab.id
                    ? "bg-card text-foreground shadow-xs font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search Box & View Mode Toggle */}
          <div className="flex items-center gap-2.5">
            <div className="relative flex-1 sm:w-64">
              <SearchIcon className="w-3.5 h-3.5 absolute left-3 top-2.5 text-muted-foreground" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm ticket, cặp, ghi chú, tag..."
                className="w-full h-8 pl-8 pr-3 text-xs bg-background border border-border/60 rounded-lg text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-amber-500/60"
              />
            </div>

            <div className="flex items-center bg-muted/50 border border-border/60 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                className={cn(
                  "p-1.5 rounded transition-colors cursor-pointer",
                  viewMode === "cards" ? "bg-card text-amber-500 dark:text-amber-400 shadow-xs" : "text-muted-foreground hover:text-foreground"
                )}
                title="Dạng thẻ (Cards View)"
              >
                <LayoutGridIcon className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={cn(
                  "p-1.5 rounded transition-colors cursor-pointer",
                  viewMode === "table" ? "bg-card text-amber-500 dark:text-amber-400 shadow-xs" : "text-muted-foreground hover:text-foreground"
                )}
                title="Dạng bảng (Table View)"
              >
                <TableIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Secondary Filter Chips */}
        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
          {/* Time Filter */}
          <div className="flex items-center bg-muted/40 rounded border border-border/60 p-0.5">
            {[
              { id: "all", label: "Mọi lúc" },
              { id: "today", label: "Hôm nay" },
              { id: "7d", label: "7 ngày" },
              { id: "month", label: "30 ngày" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTimeFilter(t.id as TimeFilter)}
                className={cn(
                  "px-2 py-0.5 rounded text-[11px] cursor-pointer",
                  timeFilter === t.id
                    ? "bg-card text-foreground font-semibold shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Outcome Filter */}
          <div className="flex items-center bg-muted/40 rounded border border-border/60 p-0.5">
            {[
              { id: "all", label: "Tất cả kết quả" },
              { id: "win", label: "Lãi" },
              { id: "loss", label: "Lỗ" },
            ].map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => setOutcomeFilter(o.id as OutcomeFilter)}
                className={cn(
                  "px-2 py-0.5 rounded text-[11px] cursor-pointer",
                  outcomeFilter === o.id
                    ? "bg-card text-foreground font-semibold shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {o.label}
              </button>
            ))}
          </div>

          {/* Direction Filter */}
          <div className="flex items-center bg-muted/40 rounded border border-border/60 p-0.5">
            {[
              { id: "all", label: "BUY / SELL" },
              { id: "BUY", label: "BUY" },
              { id: "SELL", label: "SELL" },
            ].map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setDirectionFilter(d.id as DirectionFilter)}
                className={cn(
                  "px-2 py-0.5 rounded text-[11px] cursor-pointer",
                  directionFilter === d.id
                    ? "bg-card text-foreground font-semibold shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {d.label}
              </button>
            ))}
          </div>

          {/* Symbol Selector */}
          <select
            value={symbolFilter}
            onChange={(e) => setSymbolFilter(e.target.value)}
            className="h-6 px-2 text-[11px] bg-background border border-border/60 rounded text-foreground focus:outline-none focus:border-amber-500/60"
          >
            <option value="all">Tất cả cặp ({availableSymbols.length})</option>
            {availableSymbols.map((sym) => (
              <option key={sym} value={sym}>
                {sym}
              </option>
            ))}
          </select>

          {/* Tag Selector */}
          <select
            value={tagFilter}
            onChange={(e) => setTagFilter(e.target.value)}
            className="h-6 px-2 text-[11px] bg-background border border-border/60 rounded text-foreground focus:outline-none focus:border-amber-500/60"
          >
            <option value="all">Tất cả Setup Tags</option>
            {COMMON_SMC_TAGS.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Trades List Section */}
      {filteredTrades.length === 0 ? (
        <div className="p-12 text-center rounded-xl border border-dashed border-border/60 bg-card/20 space-y-3">
          <BookOpenIcon className="w-8 h-8 text-muted-foreground/60 mx-auto" />
          <div className="text-sm font-medium text-foreground">Không tìm thấy lệnh nào phù hợp</div>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            Thử thay đổi bộ lọc thời gian, cặp tiền hoặc kết nối MT5 terminal để nạp lịch sử giao dịch.
          </p>
        </div>
      ) : viewMode === "cards" ? (
        /* CARDS VIEW */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredTrades.map((trade) => {
            const entry = journalEntries[trade.ticket];
            const isProfit = trade.profit >= 0;
            const isClosed = trade.isClosedTrade;
            const currentOrClosePrice = isClosed
              ? (trade as Mt5HistoryTrade).closePrice
              : (trade as Mt5Position).currentPrice;

            const diff =
              trade.type === "BUY"
                ? (currentOrClosePrice ?? trade.openPrice) - trade.openPrice
                : trade.openPrice - (currentOrClosePrice ?? trade.openPrice);
            const pips = calculatePipDifference(diff, trade.symbol);
            const duration = formatTradeDuration(
              trade.openTime,
              isClosed ? (trade as Mt5HistoryTrade).closeTime : undefined
            );

            return (
              <div
                key={trade.ticket}
                data-trade-card="true"
                onClick={() => handleOpenTradeReview(trade)}
                className="group relative rounded-xl border border-border/60 bg-card/60 dark:bg-card/35 hover:bg-card hover:border-primary/40 dark:hover:border-amber-500/40 transition-all p-4 cursor-pointer shadow-xs hover:shadow-md space-y-3"
              >
                {/* Header line */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider font-mono",
                        trade.type === "BUY"
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                          : "bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30"
                      )}
                    >
                      {trade.type} {trade.volume} Lot
                    </span>
                    <span className="text-base font-bold text-foreground tracking-tight">
                      {trade.symbol}
                    </span>
                    <span className="text-[10px] font-mono text-muted-foreground">#{trade.ticket}</span>
                  </div>

                  <div
                    className={cn(
                      "text-base font-bold font-mono",
                      isProfit ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
                    )}
                  >
                    {isProfit ? "+" : ""}
                    {trade.profit.toFixed(2)} USD
                  </div>
                </div>

                {/* Price Journey & Pips */}
                <div className="flex items-center justify-between text-xs font-mono bg-muted/40 dark:bg-muted/20 p-2.5 rounded-lg border border-border/40">
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground">{trade.openPrice}</span>
                    <ArrowRightIcon className="w-3 h-3 text-muted-foreground/60" />
                    <span className="text-foreground font-semibold">{currentOrClosePrice}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "font-semibold",
                        pips >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
                      )}
                    >
                      {pips > 0 ? "+" : ""}
                      {pips} pips
                    </span>
                  </div>
                </div>

                {/* Tags & Execution Grade */}
                <div className="flex items-center justify-between text-[11px] pt-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {entry?.grade && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 font-bold border border-emerald-500/30 font-mono text-[10px]">
                        Grade {entry.grade}
                      </span>
                    )}
                    {entry?.tags?.slice(0, 2).map((t) => (
                      <span
                        key={t}
                        className="px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-300 border border-amber-500/20 font-mono text-[10px]"
                      >
                        {t}
                      </span>
                    ))}
                    {entry?.tags && entry.tags.length > 2 && (
                      <span className="text-[10px] text-muted-foreground">+{entry.tags.length - 2}</span>
                    )}
                  </div>

                  <div className="text-[10px] text-muted-foreground font-mono flex items-center gap-1">
                    <ClockIcon className="w-3 h-3" />
                    {duration || (trade.openTime ? trade.openTime.slice(5, 16) : "")}
                  </div>
                </div>

                {/* Hover CTA: Captured M30 View */}
                <div className="pt-2 border-t border-border/40 flex items-center justify-between">
                  <span className="text-[11px] text-muted-foreground group-hover:text-amber-500 dark:group-hover:text-amber-400 transition-colors flex items-center gap-1.5 font-medium">
                    <BarChart3Icon className="w-3.5 h-3.5" />
                    Xem biểu đồ M30 & phản tư
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-mono border border-border/40">
                    Khung M30
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* TABLE VIEW */
        <div className="rounded-xl border border-border/60 bg-card/40 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/50 text-muted-foreground font-mono uppercase text-[10px] border-b border-border/60">
                <tr>
                  <th className="py-2.5 px-3">Ticket</th>
                  <th className="py-2.5 px-3">Cặp</th>
                  <th className="py-2.5 px-3">Loại</th>
                  <th className="py-2.5 px-3">Lot</th>
                  <th className="py-2.5 px-3">Giá Vào</th>
                  <th className="py-2.5 px-3">Giá Thoát</th>
                  <th className="py-2.5 px-3">Pips</th>
                  <th className="py-2.5 px-3 text-right">P/L ($)</th>
                  <th className="py-2.5 px-3">Thời Lượng</th>
                  <th className="py-2.5 px-3">Grade</th>
                  <th className="py-2.5 px-3">Setup Tags</th>
                  <th className="py-2.5 px-3 text-center">Biểu Đồ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40 font-mono">
                {filteredTrades.map((trade) => {
                  const entry = journalEntries[trade.ticket];
                  const isProfit = trade.profit >= 0;
                  const isClosed = trade.isClosedTrade;
                  const currentOrClosePrice = isClosed
                    ? (trade as Mt5HistoryTrade).closePrice
                    : (trade as Mt5Position).currentPrice;
                  const diff =
                    trade.type === "BUY"
                      ? (currentOrClosePrice ?? trade.openPrice) - trade.openPrice
                      : trade.openPrice - (currentOrClosePrice ?? trade.openPrice);
                  const pips = calculatePipDifference(diff, trade.symbol);
                  const duration = formatTradeDuration(
                    trade.openTime,
                    isClosed ? (trade as Mt5HistoryTrade).closeTime : undefined
                  );

                  return (
                    <tr
                      key={trade.ticket}
                      data-trade-row="true"
                      onClick={() => handleOpenTradeReview(trade)}
                      className="hover:bg-muted/40 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 px-3 text-muted-foreground">#{trade.ticket}</td>
                      <td className="py-2.5 px-3 font-bold text-foreground">{trade.symbol}</td>
                      <td className="py-2.5 px-3">
                        <span
                          className={cn(
                            "px-1.5 py-0.5 rounded text-[10px] font-bold",
                            trade.type === "BUY"
                              ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                              : "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                          )}
                        >
                          {trade.type}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-muted-foreground">{trade.volume}</td>
                      <td className="py-2.5 px-3 text-muted-foreground">{trade.openPrice}</td>
                      <td className="py-2.5 px-3 text-foreground">{currentOrClosePrice}</td>
                      <td
                        className={cn(
                          "py-2.5 px-3 font-semibold",
                          pips >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
                        )}
                      >
                        {pips > 0 ? "+" : ""}
                        {pips}
                      </td>
                      <td
                        className={cn(
                          "py-2.5 px-3 text-right font-bold",
                          isProfit ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
                        )}
                      >
                        {isProfit ? "+" : ""}
                        {trade.profit.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-3 text-muted-foreground text-[11px]">{duration || "-"}</td>
                      <td className="py-2.5 px-3">
                        {entry?.grade ? (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 font-bold border border-emerald-500/30 text-[10px]">
                            {entry.grade}
                          </span>
                        ) : (
                          <span className="text-muted-foreground/40">-</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        {entry?.tags?.length ? (
                          <span className="text-[10px] text-amber-600 dark:text-amber-300 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20">
                            {entry.tags[0]}
                            {entry.tags.length > 1 ? ` +${entry.tags.length - 1}` : ""}
                          </span>
                        ) : (
                          <span className="text-muted-foreground/40">-</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 w-6 p-0 text-muted-foreground hover:text-amber-500 dark:hover:text-amber-400 hover:bg-muted"
                        >
                          <BarChart3Icon className="w-3.5 h-3.5" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Trade Review M30 Modal */}
      <TradeChartReviewDialog
        trade={selectedTrade}
        open={reviewDialogOpen}
        onOpenChange={setReviewDialogOpen}
        onTradeUpdated={(ticket, entry) => {
          setJournalEntries((prev) => ({ ...prev, [ticket]: entry }));
        }}
      />
    </div>
  );
}
