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
import { useI18n } from "@/lib/i18n";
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
  TimerIcon,
  CheckIcon,
} from "lucide-react";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

type CategoryTab = "all" | "history" | "positions";
type TimeFilter = "all" | "today" | "7d" | "month";
type OutcomeFilter = "all" | "win" | "loss";
type DirectionFilter = "all" | "BUY" | "SELL";
type ViewMode = "cards" | "table";

export function TradeJournalPage() {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const { autoRefreshSec, setAutoRefreshSec, refreshIntervalMs } = useMt5AutoRefresh();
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
    exportJournalToMarkdown(history, journalEntries, isVi);
    setExportMenuOpen(false);
  };
  return (
    <div className="w-full text-foreground space-y-4">
      {/* Top Header & MT5 Connectivity */}
      <div className="glass-surface relative overflow-hidden rounded-2xl border border-border/40 p-3.5 sm:p-4 shadow-[var(--glass-hairline-specular)] transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary shadow-[var(--glass-hairline-specular)] shrink-0">
            <BookOpenIcon className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 mb-0.5 flex-wrap">
              <h1 className="text-sm font-bold tracking-tight text-foreground uppercase tracking-wider">
                {isVi ? "Nhật Ký Giao Dịch MT5" : "MT5 Trade Journal"}
              </h1>
              <span
                className={cn(
                  "px-2.5 py-0.5 rounded-full text-[10px] font-mono font-medium flex items-center gap-1.5 border shadow-[var(--glass-hairline-specular)]",
                  connected
                    ? "bg-bull/15 text-bull border-bull/40 shadow-[0_0_8px_-2px_color-mix(in_oklab,var(--bull)_35%,transparent)]"
                    : "bg-warn/15 text-warn border-warn/40 shadow-[0_0_8px_-2px_color-mix(in_oklab,var(--warn)_35%,transparent)]"
                )}
              >
                <span
                  className={cn(
                    "w-1.5 h-1.5 rounded-full",
                    connected ? "bg-bull animate-pulse" : "bg-warn"
                  )}
                />
                {connected
                  ? `MT5 Live (${account?.login || "Online"})`
                  : (isVi ? "Tài khoản mẫu / Demo" : "Demo / Mock Fallback")}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              {isVi
                ? "Tổng hợp lệnh MT5 tự động kèm biểu đồ nến M30 captured, bóc tách thực thi & phản tư tâm lý."
                : "Automated MT5 trade journal with captured M30 candlestick review, execution breakdown & psychological reflection."}
            </p>
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Auto Refresh Interval Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="h-8 px-2.5 text-xs font-mono gap-1.5 border-border/40 bg-muted/40 hover:bg-muted/70 rounded-lg cursor-pointer shadow-2xs text-foreground"
                title={isVi ? "Chọn chu kỳ làm mới dữ liệu MT5" : "Select MT5 data refresh interval"}
              >
                <TimerIcon className="size-3.5 text-primary" />
                <span className="font-semibold">
                  {autoRefreshSec === 0 ? (isVi ? "Tắt" : "Off") : `${autoRefreshSec}s`}
                </span>
                <ChevronDownIcon className="size-3 text-muted-foreground opacity-60 ml-0.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44 font-mono text-xs bg-popover border border-border/60 text-popover-foreground rounded-xl shadow-xl">
              <DropdownMenuLabel className="font-sans text-[11px] text-muted-foreground font-semibold px-2 py-1.5">
                {isVi ? "Tự động làm mới" : "Auto Refresh"}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {AUTO_REFRESH_OPTIONS.map((sec) => (
                <DropdownMenuItem
                  key={sec}
                  onClick={() => setAutoRefreshSec(sec)}
                  className={cn(
                    "flex items-center justify-between px-2.5 py-1.5 cursor-pointer rounded-md text-xs",
                    autoRefreshSec === sec && "font-bold text-primary bg-primary/10"
                  )}
                >
                  <span>
                    {sec === 0
                      ? (isVi ? "Tắt (Thủ công)" : "Off (Manual)")
                      : `${sec}s (${sec} ${isVi ? "giây" : "sec"})`}
                  </span>
                  {autoRefreshSec === sec && <CheckIcon className="size-3.5 text-primary" />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => fetchData(true)}
            disabled={loading}
            className="h-8 text-xs px-2.5 gap-1.5 text-muted-foreground hover:text-foreground hover:bg-muted/60 rounded-lg cursor-pointer"
          >
            <RefreshCwIcon className={cn("size-3.5", loading && "animate-spin text-primary")} />
            <span className="font-medium">{isVi ? "Làm mới" : "Refresh"}</span>
          </Button>

          {/* Export Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="h-8 px-2.5 text-xs gap-1.5 border-border/40 bg-muted/40 hover:bg-muted/70 rounded-lg cursor-pointer shadow-2xs text-foreground"
              >
                <DownloadIcon className="size-3.5 text-amber-500 dark:text-amber-400" />
                <span className="font-medium">{isVi ? "Xuất Nhật Ký" : "Export Journal"}</span>
                <ChevronDownIcon className="size-3 text-muted-foreground opacity-60 ml-0.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48 text-xs bg-popover border border-border/60 text-popover-foreground rounded-xl shadow-xl py-1">
              <DropdownMenuItem
                onClick={handleExportCsv}
                className="flex items-center gap-2 cursor-pointer px-3 py-1.5"
              >
                <FileSpreadsheetIcon className="size-3.5 text-emerald-400" />
                <span>{isVi ? "Xuất file CSV (Excel)" : "Export CSV (Excel)"}</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={handleExportMd}
                className="flex items-center gap-2 cursor-pointer px-3 py-1.5"
              >
                <FileTextIcon className="size-3.5 text-cyan-400" />
                <span>{isVi ? "Xuất file Markdown" : "Export Markdown"}</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      {/* KPI Performance Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {/* 1. Net Realized PnL */}
        <div
          className={cn(
            "glass-surface relative overflow-hidden rounded-xl border p-3 sm:p-3.5 shadow-[var(--glass-hairline-specular)] transition-all duration-200 flex flex-col justify-between group",
            kpis.netPnl >= 0
              ? "border-bull/40 bg-gradient-to-br from-bull/[0.1] to-transparent hover:border-bull/60"
              : "border-bear/40 bg-gradient-to-br from-bear/[0.1] to-transparent hover:border-bear/60"
          )}
        >
          <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground mb-1 flex items-center justify-between">
            <span>{isVi ? "Lợi Nhuận Ròng" : "Net Realized PnL"}</span>
            {kpis.netPnl >= 0 ? (
              <div className="size-5 rounded bg-bull/15 text-bull flex items-center justify-center shrink-0">
                <TrendingUpIcon className="w-3 h-3" />
              </div>
            ) : (
              <div className="size-5 rounded bg-bear/15 text-bear flex items-center justify-center shrink-0">
                <TrendingDownIcon className="w-3 h-3" />
              </div>
            )}
          </div>
          <div
            className={cn(
              "text-2xl sm:text-3xl font-black font-mono tracking-tight tabular-nums",
              kpis.netPnl >= 0 ? "text-bull" : "text-bear"
            )}
          >
            {kpis.netPnl >= 0 ? "+" : ""}
            {kpis.netPnl.toFixed(2)} USD
          </div>
          <div className="text-[11px] text-muted-foreground font-mono mt-2.5 border-t border-border/25 pt-2">
            {isVi
              ? `${kpis.winCount} thắng · ${kpis.lossCount} thua`
              : `${kpis.winCount} W · ${kpis.lossCount} L`}
          </div>
        </div>

        {/* 2. Win Rate */}
        <div className="glass-surface relative overflow-hidden rounded-xl border border-border/40 p-3 sm:p-3.5 shadow-[var(--glass-hairline-specular)] transition-all duration-200 hover:border-primary/40 flex flex-col justify-between group">
          <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground mb-1">
            {isVi ? "Tỷ Lệ Thắng (Win Rate)" : "Win Rate"}
          </div>
          <div className="text-2xl sm:text-3xl font-black font-mono text-foreground tabular-nums">
            {kpis.winRate.toFixed(1)}%
          </div>
          {/* Progress bar */}
          <div className="w-full bg-secondary/50 h-1.5 rounded-full mt-2 overflow-hidden flex border border-border/25">
            <div
              className="bg-bull h-full transition-all duration-500 shadow-[0_0_6px_rgba(16,185,129,0.5)]"
              style={{ width: `${kpis.winRate}%` }}
            />
            <div
              className="bg-bear h-full transition-all duration-500"
              style={{ width: `${100 - kpis.winRate}%` }}
            />
          </div>
          <div className="text-[10px] text-muted-foreground font-mono mt-2.5 border-t border-border/25 pt-2">
            {isVi
              ? `Tổng ${kpis.totalCount} lệnh đã đóng`
              : `Total ${kpis.totalCount} closed trades`}
          </div>
        </div>

        {/* 3. Profit Factor */}
        <div className="glass-surface relative overflow-hidden rounded-xl border border-border/40 p-3 sm:p-3.5 shadow-[var(--glass-hairline-specular)] transition-all duration-200 hover:border-warn/40 flex flex-col justify-between group">
          <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground mb-1">
            Profit Factor (PF)
          </div>
          <div className="text-2xl sm:text-3xl font-black font-mono text-warn tabular-nums">
            {kpis.profitFactor.toFixed(2)}
          </div>
          <div className="text-[11px] text-muted-foreground font-mono mt-2.5 border-t border-border/25 pt-2">
            {isVi ? "Tỉ số Lãi / Lỗ gộp" : "Gross Win / Loss Ratio"}
          </div>
        </div>

        {/* 4. Total Pips */}
        <div className="glass-surface relative overflow-hidden rounded-xl border border-border/40 p-3 sm:p-3.5 shadow-[var(--glass-hairline-specular)] transition-all duration-200 hover:border-primary/40 flex flex-col justify-between group">
          <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground mb-1">
            {isVi ? "Tổng Pips Tích Lũy" : "Cumulative Pips"}
          </div>
          <div
            className={cn(
              "text-2xl sm:text-3xl font-black font-mono tabular-nums",
              kpis.totalPips >= 0 ? "text-bull" : "text-bear"
            )}
          >
            {kpis.totalPips >= 0 ? "+" : ""}
            {kpis.totalPips} pips
          </div>
          <div className="text-[11px] text-muted-foreground font-mono mt-2.5 border-t border-border/25 pt-2">
            Max +{kpis.maxWin.toFixed(1)}$ · Min {kpis.maxLoss.toFixed(1)}$
          </div>
        </div>

        {/* 5. Floating Positions */}
        <div className="glass-surface relative overflow-hidden rounded-xl border border-border/40 p-3 sm:p-3.5 shadow-[var(--glass-hairline-specular)] transition-all duration-200 hover:border-info/40 flex flex-col justify-between group">
          <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground mb-1 flex items-center justify-between">
            <span>{isVi ? "Vị Thế Đang Chạy" : "Floating Positions"}</span>
            <span className="w-2 h-2 rounded-full bg-info animate-pulse" />
          </div>
          <div
            className={cn(
              "text-2xl sm:text-3xl font-black font-mono tabular-nums",
              kpis.floatingPnl >= 0 ? "text-bull" : "text-bear"
            )}
          >
            {kpis.floatingPnl >= 0 ? "+" : ""}
            {kpis.floatingPnl.toFixed(2)} USD
          </div>
          <div className="text-[11px] text-info font-mono mt-2.5 border-t border-border/25 pt-2">
            {isVi
              ? `${kpis.openCount} vị thế · ${kpis.floatingVolume} lot`
              : `${kpis.openCount} open · ${kpis.floatingVolume} lot`}
          </div>
        </div>
      </div>

      {/* Multi-Criteria Filter Strip & View Switcher */}
      <div className="glass-surface relative overflow-hidden rounded-2xl border border-border/40 p-3.5 sm:p-4 shadow-[var(--glass-hairline-specular)] transition-all space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Main Category Tabs */}
          <div className="flex items-center gap-1 bg-muted/40 border border-border/40 rounded-lg p-0.5">
            {[
              { id: "all", label: isVi ? `Tất cả (${history.length + positions.length})` : `All (${history.length + positions.length})` },
              { id: "history", label: isVi ? `Lịch sử đã đóng (${history.length})` : `Closed Trades (${history.length})` },
              { id: "positions", label: isVi ? `Vị thế đang mở (${positions.length})` : `Open Positions (${positions.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryTab(tab.id as CategoryTab)}
                className={cn(
                  "px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer border",
                  categoryTab === tab.id
                    ? "bg-primary/15 text-primary border-primary/50 font-bold shadow-[0_0_8px_-2px_color-mix(in_oklab,var(--primary)_35%,transparent)]"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/50"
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
                placeholder={isVi ? "Tìm ticket, cặp, ghi chú, tag..." : "Search ticket, pair, notes, tags..."}
                className="w-full h-8 pl-8 pr-3 text-xs bg-muted/40 border border-border/40 rounded-lg text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-primary/50"
              />
            </div>

            <div className="flex items-center bg-muted/40 border border-border/40 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                  className={cn(
                    "p-1.5 rounded-md transition-all cursor-pointer border",
                    viewMode === "cards"
                      ? "bg-primary/15 text-primary border-primary/50 shadow-[0_0_8px_-2px_color-mix(in_oklab,var(--primary)_35%,transparent)] font-bold"
                      : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  )}
                title={isVi ? "Dạng thẻ (Cards View)" : "Cards View"}
              >
                <LayoutGridIcon className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                  className={cn(
                    "p-1.5 rounded-md transition-all cursor-pointer border",
                    viewMode === "table"
                      ? "bg-primary/15 text-primary border-primary/50 shadow-[0_0_8px_-2px_color-mix(in_oklab,var(--primary)_35%,transparent)] font-bold"
                      : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  )}
                title={isVi ? "Dạng bảng (Table View)" : "Table View"}
              >
                <TableIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Secondary Filter Chips */}
        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
          {/* Time Filter */}
          <div className="flex items-center bg-muted/40 rounded-lg border border-border/40 p-0.5">
            {[
              { id: "all", label: isVi ? "Mọi lúc" : "All time" },
              { id: "today", label: isVi ? "Hôm nay" : "Today" },
              { id: "7d", label: isVi ? "7 ngày" : "7 days" },
              { id: "month", label: isVi ? "30 ngày" : "30 days" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTimeFilter(t.id as TimeFilter)}
                className={cn(
                  "px-2.5 py-0.5 rounded-md text-[11px] cursor-pointer transition-all border",
                  timeFilter === t.id
                    ? "bg-primary/15 text-primary border-primary/50 font-semibold shadow-[0_0_8px_-2px_color-mix(in_oklab,var(--primary)_35%,transparent)]"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/50"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Outcome Filter */}
          <div className="flex items-center bg-muted/40 rounded-lg border border-border/40 p-0.5">
            {[
              { id: "all", label: isVi ? "Tất cả kết quả" : "All outcomes" },
              { id: "win", label: isVi ? "Lãi" : "Winners" },
              { id: "loss", label: isVi ? "Lỗ" : "Losers" },
            ].map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => setOutcomeFilter(o.id as OutcomeFilter)}
                className={cn(
                  "px-2.5 py-0.5 rounded-md text-[11px] cursor-pointer transition-all border",
                  outcomeFilter === o.id
                    ? "bg-primary/15 text-primary border-primary/50 font-semibold shadow-[0_0_8px_-2px_color-mix(in_oklab,var(--primary)_35%,transparent)]"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/50"
                )}
              >
                {o.label}
              </button>
            ))}
          </div>

          {/* Direction Filter */}
          <div className="flex items-center bg-muted/40 rounded-lg border border-border/40 p-0.5">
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
                  "px-2.5 py-0.5 rounded-md text-[11px] cursor-pointer transition-all border",
                  directionFilter === d.id
                    ? "bg-primary/15 text-primary border-primary/50 font-semibold shadow-[0_0_8px_-2px_color-mix(in_oklab,var(--primary)_35%,transparent)]"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/50"
                )}
              >
                {d.label}
              </button>
            ))}
          </div>

          {/* Symbol Selector */}
          <Select value={symbolFilter} onValueChange={setSymbolFilter}>
            <SelectTrigger className="h-7.5 px-3 text-[11px] font-mono rounded-lg border border-border/40 bg-muted/40 hover:bg-muted/70 text-foreground w-auto min-w-[130px] gap-1.5 shadow-2xs">
              <SelectValue placeholder={isVi ? "Chọn cặp" : "Select Pair"} />
            </SelectTrigger>
            <SelectContent align="start" className="bg-popover border border-border/60 text-popover-foreground rounded-xl shadow-xl font-mono text-xs max-h-[280px]">
              <SelectItem value="all">
                {isVi ? `Tất cả cặp (${availableSymbols.length})` : `All Pairs (${availableSymbols.length})`}
              </SelectItem>
              {availableSymbols.map((sym) => (
                <SelectItem key={sym} value={sym}>
                  {sym}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Tag Selector */}
          <Select value={tagFilter} onValueChange={setTagFilter}>
            <SelectTrigger className="h-7.5 px-3 text-[11px] font-mono rounded-lg border border-border/40 bg-muted/40 hover:bg-muted/70 text-foreground w-auto min-w-[150px] gap-1.5 shadow-2xs">
              <SelectValue placeholder={isVi ? "Chọn Setup Tag" : "Select Setup Tag"} />
            </SelectTrigger>
            <SelectContent align="start" className="bg-popover border border-border/60 text-popover-foreground rounded-xl shadow-xl font-mono text-xs max-h-[300px]">
              <SelectItem value="all">{isVi ? "Tất cả Setup Tags" : "All Setup Tags"}</SelectItem>
              {COMMON_SMC_TAGS.map((tag) => (
                <SelectItem key={tag} value={tag}>
                  {tag}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Trades List Section */}
      {filteredTrades.length === 0 ? (
        <div className="glass-surface p-12 text-center rounded-2xl border border-dashed border-border/40 space-y-3">
          <BookOpenIcon className="w-8 h-8 text-muted-foreground/60 mx-auto" />
          <div className="text-sm font-medium text-foreground">
            {isVi ? "Không tìm thấy lệnh nào phù hợp" : "No matching trades found"}
          </div>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            {isVi
              ? "Thử thay đổi bộ lọc thời gian, cặp tiền hoặc kết nối MT5 terminal để nạp lịch sử giao dịch."
              : "Try adjusting time or symbol filters, or connect MT5 terminal to load trade history."}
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
              isClosed ? (trade as Mt5HistoryTrade).closeTime : undefined,
              isVi
            );

            return (
              <div
                key={trade.ticket}
                data-trade-card="true"
                onClick={() => handleOpenTradeReview(trade)}
                className="glass-surface relative overflow-hidden rounded-xl border border-border/40 hover:border-primary/50 transition-all p-3.5 sm:p-4 cursor-pointer shadow-[var(--glass-hairline-specular)] hover:shadow-[0_0_16px_-4px_color-mix(in_oklab,var(--primary)_25%,transparent)] space-y-3 group"
              >
                {/* Header line */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider font-mono",
                        trade.type === "BUY"
                          ? "bg-bull/15 text-bull border border-bull/30"
                          : "bg-bear/15 text-bear border border-bear/30"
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
                      isProfit ? "text-bull" : "text-bear"
                    )}
                  >
                    {isProfit ? "+" : ""}
                    {trade.profit.toFixed(2)} USD
                  </div>
                </div>

                {/* Price Journey & Pips */}
                <div className="flex items-center justify-between text-xs font-mono bg-muted/30 p-2.5 rounded-lg border border-border/25">
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground">{trade.openPrice}</span>
                    <ArrowRightIcon className="w-3 h-3 text-muted-foreground/60" />
                    <span className="text-foreground font-semibold">{currentOrClosePrice}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "font-semibold",
                        pips >= 0 ? "text-bull" : "text-bear"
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
                      <span className="px-1.5 py-0.5 rounded bg-bull/15 text-bull font-bold border border-bull/30 font-mono text-[10px]">
                        Grade {entry.grade}
                      </span>
                    )}
                    {entry?.tags?.slice(0, 2).map((t) => (
                      <span
                        key={t}
                        className="px-1.5 py-0.5 rounded bg-warn/15 text-warn border border-warn/30 font-mono text-[10px]"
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
                <div className="pt-2 border-t border-border/25 flex items-center justify-between">
                  <span className="text-[11px] text-muted-foreground group-hover:text-primary transition-colors flex items-center gap-1.5 font-medium">
                    <BarChart3Icon className="w-3.5 h-3.5" />
                    {isVi ? "Xem biểu đồ M30 & phản tư" : "Inspect M30 chart & reflections"}
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted/50 text-muted-foreground font-mono border border-border/30">
                    {isVi ? "Khung M30" : "M30 Frame"}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* TABLE VIEW */
        <div className="glass-surface relative overflow-hidden rounded-2xl border border-border/40 shadow-xs transition-all duration-300 hover:border-border/80">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/40 text-muted-foreground font-mono uppercase text-[10px] border-b border-border/40">
                <tr>
                  <th className="py-2.5 px-3">Ticket</th>
                  <th className="py-2.5 px-3">{isVi ? "Cặp" : "Symbol"}</th>
                  <th className="py-2.5 px-3">{isVi ? "Loại" : "Type"}</th>
                  <th className="py-2.5 px-3">Lot</th>
                  <th className="py-2.5 px-3">{isVi ? "Giá Vào" : "Entry"}</th>
                  <th className="py-2.5 px-3">{isVi ? "Giá Thoát" : "Exit"}</th>
                  <th className="py-2.5 px-3">Pips</th>
                  <th className="py-2.5 px-3 text-right">{isVi ? "Lãi/Lỗ ($)" : "P/L ($)"}</th>
                  <th className="py-2.5 px-3">{isVi ? "Thời Lượng" : "Duration"}</th>
                  <th className="py-2.5 px-3">Grade</th>
                  <th className="py-2.5 px-3">Setup Tags</th>
                  <th className="py-2.5 px-3 text-center">{isVi ? "Biểu Đồ" : "Chart"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/25 font-mono">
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
                    isClosed ? (trade as Mt5HistoryTrade).closeTime : undefined,
                    isVi
                  );
                  return (
                    <tr
                      key={trade.ticket}
                      data-trade-row="true"
                      onClick={() => handleOpenTradeReview(trade)}
                      className="hover:bg-muted/30 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 px-3 text-muted-foreground">#{trade.ticket}</td>
                      <td className="py-2.5 px-3 font-bold text-foreground">{trade.symbol}</td>
                      <td className="py-2.5 px-3">
                        <span
                          className={cn(
                            "px-1.5 py-0.5 rounded text-[10px] font-bold",
                            trade.type === "BUY"
                              ? "bg-bull/15 text-bull border border-bull/30"
                              : "bg-bear/15 text-bear border border-bear/30"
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
                          pips >= 0 ? "text-bull" : "text-bear"
                        )}
                      >
                        {pips > 0 ? "+" : ""}
                        {pips}
                      </td>
                      <td
                        className={cn(
                          "py-2.5 px-3 text-right font-bold",
                          isProfit ? "text-bull" : "text-bear"
                        )}
                      >
                        {isProfit ? "+" : ""}
                        {trade.profit.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-3 text-muted-foreground text-[11px]">{duration || "-"}</td>
                      <td className="py-2.5 px-3">
                        {entry?.grade ? (
                          <span className="px-1.5 py-0.5 rounded bg-bull/15 text-bull font-bold border border-bull/30 text-[10px]">
                            {entry.grade}
                          </span>
                        ) : (
                          <span className="text-muted-foreground/40">-</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        {entry?.tags?.length ? (
                          <span className="text-[10px] text-warn bg-warn/15 px-1.5 py-0.5 rounded border border-warn/30">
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
