"use client";

import { useState, useMemo, useEffect, lazy, Suspense, memo } from "react";
import { motion } from "motion/react";
import {
  ChevronDownIcon,
  ChevronUpIcon,
  HistoryIcon,
  LayersIcon,
  NewspaperIcon,
  Rows3Icon,
  SearchIcon,
  Table2Icon,
  XIcon,
} from "lucide-react";
import { ARC_SPRING, SPRING_SNAPPY } from "@/lib/motion";
import type { Mt5AccountSummary, Mt5HistoryTrade, Mt5Position } from "@/lib/mt5/types";
import type { DeskCalendarEvent } from "@/lib/desk/types";
import type { NewsPriorityFilter, TradeOverlayConfig } from "@/lib/desk/trade-overlays";
import { OpenPositionsTable, type PositionsViewMode } from "@/components/mt5/open-positions-table";
import { Button } from "@/components/panelui/button";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { Switch } from "@/components/panelui/switch";
import { DurationFlow } from "@/components/desk/rolling-time";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { PHONE_CHROME_H, PHONE_CHROME_MIN0 } from "@/lib/desk/chart-viewport";

const HistoryTradesTable = lazy(() =>
  import("@/components/mt5/history-trades-table").then((m) => ({
    default: m.HistoryTradesTable,
  })),
);

const VIEW_MODE_STORAGE_KEY = "charterm:dock-positions-view";

export type BottomDockTab = "positions" | "history" | "news";

export interface TerminalBottomDockProps {
  activeTab: BottomDockTab;
  onTabChange: (tab: BottomDockTab) => void;
  searchTerm: string;
  onSearchTermChange: (term: string) => void;
  isChartMaximized: boolean;
  onToggleMaximizeChart: () => void;
  symbol: string;
  locale: "vi" | "en";
  positions: Mt5Position[];
  history: Mt5HistoryTrade[];
  account?: Mt5AccountSummary;
  serverOffsetHours?: number;
  filteredNewsEvents: DeskCalendarEvent[];
  tradeOverlayConfig: TradeOverlayConfig;
  onTradeOverlayConfigChange: (next: TradeOverlayConfig) => void;
  onOpenOverlaySettings: () => void;
  onSelectSymbol: (symbol: string) => void;
}

function loadSavedViewMode(): PositionsViewMode {
  if (typeof window === "undefined") return "deck";
  try {
    const raw = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);
    if (raw === "deck" || raw === "table") return raw;
  } catch {
    // ignore storage access issues
  }
  return "deck";
}

export const TerminalBottomDock = memo(function TerminalBottomDock({
  activeTab,
  onTabChange,
  searchTerm,
  onSearchTermChange,
  isChartMaximized,
  onToggleMaximizeChart,
  symbol,
  locale,
  positions,
  history,
  account,
  serverOffsetHours,
  filteredNewsEvents,
  tradeOverlayConfig,
  onTradeOverlayConfigChange,
  onOpenOverlaySettings,
  onSelectSymbol,
}: TerminalBottomDockProps) {
  const isVi = locale === "vi";
  const [positionsViewMode, setPositionsViewMode] = useState<PositionsViewMode>(() =>
    loadSavedViewMode(),
  );
  const [historyOutcomeFilter, setHistoryOutcomeFilter] = useState<"all" | "win" | "loss">("all");
  const [newsNowMs, setNewsNowMs] = useState(() => Date.now());

  const handleViewModeChange = (mode: PositionsViewMode) => {
    setPositionsViewMode(mode);
    try {
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, mode);
    } catch {
      // ignore storage errors
    }
  };

  // Refresh news countdown every 30s while on News tab
  useEffect(() => {
    if (activeTab !== "news" || isChartMaximized) return;
    setNewsNowMs(Date.now());
    const id = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      setNewsNowMs(Date.now());
    }, 30_000);
    return () => clearInterval(id);
  }, [activeTab, isChartMaximized]);

  const filteredPositions = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return positions;
    return positions.filter(
      (p) => p.symbol.toLowerCase().includes(term) || p.ticket.toString().includes(term),
    );
  }, [positions, searchTerm]);

  const { longCount, shortCount, dockPositionsVolume, dockPositionsProfit } = useMemo(() => {
    let longs = 0;
    let shorts = 0;
    let vol = 0;
    let prof = 0;
    for (const p of filteredPositions) {
      if (p.type.toUpperCase() === "BUY") longs++;
      else shorts++;
      vol += p.volume;
      prof += p.profit;
    }
    return {
      longCount: longs,
      shortCount: shorts,
      dockPositionsVolume: vol,
      dockPositionsProfit: prof,
    };
  }, [filteredPositions]);

  const equityBase =
    account && Number.isFinite(account.equity) && account.equity > 0
      ? account.equity
      : account && Number.isFinite(account.balance) && account.balance > 0
        ? account.balance
        : null;
  const dockPositionsEquityPct =
    equityBase && filteredPositions.length > 0
      ? (dockPositionsProfit / equityBase) * 100
      : null;

  const filteredHistory = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return history.filter((h) => {
      if (historyOutcomeFilter !== "all") {
        const net = h.profit + h.swap + h.commission;
        if (historyOutcomeFilter === "win" && net < 0) return false;
        if (historyOutcomeFilter === "loss" && net >= 0) return false;
      }
      if (!term) return true;
      return h.symbol.toLowerCase().includes(term) || h.ticket.toString().includes(term);
    });
  }, [history, searchTerm, historyOutcomeFilter]);

  const { dockHistoryWinRate, dockHistoryNetPnl } = useMemo(() => {
    if (filteredHistory.length === 0) {
      return { dockHistoryWinRate: 0, dockHistoryNetPnl: 0 };
    }
    let wins = 0;
    let netTotal = 0;
    for (const h of filteredHistory) {
      const net = h.profit + h.swap + h.commission;
      netTotal += net;
      if (net >= 0) wins++;
    }
    return {
      dockHistoryWinRate: (wins / filteredHistory.length) * 100,
      dockHistoryNetPnl: netTotal,
    };
  }, [filteredHistory]);

  const shownNews = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return filteredNewsEvents;
    return filteredNewsEvents.filter(
      (ev) => ev.title.toLowerCase().includes(q) || ev.currency.toLowerCase().includes(q),
    );
  }, [filteredNewsEvents, searchTerm]);

  const tabs = useMemo(
    () =>
      [
        {
          id: "positions" as const,
          Icon: LayersIcon,
          labelFull: isVi ? "Vị Thế Đang Mở" : "Open Positions",
          labelShort: isVi ? "Vị Thế" : "Positions",
          count: positions.length,
        },
        {
          id: "history" as const,
          Icon: HistoryIcon,
          labelFull: isVi ? "Lịch Sử Vị Thế" : "Trade History",
          labelShort: isVi ? "Lịch Sử" : "History",
          count: history.length,
        },
        {
          id: "news" as const,
          Icon: NewspaperIcon,
          labelFull: isVi ? "Tin Tức" : "News",
          labelShort: isVi ? "Tin Tức" : "News",
          count: filteredNewsEvents.length,
        },
      ] as const,
    [isVi, positions.length, history.length, filteredNewsEvents.length],
  );

  return (
    <div
      data-slot="terminal-bottom-dock"
      className="flex flex-col h-full w-full min-h-0 bg-background/60 dark:bg-black/90"
    >
      {/* Unified Machined Dock Header */}
      <div className="flex flex-col border-b border-border/55 shrink-0 bg-card/35 dark:bg-black/85 backdrop-blur-md text-xs select-none">
        <div
          className={`flex items-center justify-between px-2 sm:px-3 h-11 pointer-fine:h-9 ${PHONE_CHROME_H} gap-1.5 sm:gap-2.5`}
        >
          {/* Left: Architectural Under-Rail Tabs + Live Exposure Ribbon */}
          <div className="flex items-center gap-2.5 min-w-0 flex-1 h-full">
            <div
              role="tablist"
              aria-label={isVi ? "Mục bảng điều khiển lệnh" : "Dock tabs"}
              className="inline-flex items-stretch gap-0.5 h-full min-w-0 max-w-full overflow-x-auto scrollbar-none"
            >
              {tabs.map((tab) => {
                const isActive = activeTab === tab.id;
                const TabIcon = tab.Icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={(e) => {
                      onTabChange(tab.id);
                      e.currentTarget.scrollIntoView({
                        behavior: "smooth",
                        inline: "nearest",
                        block: "nearest",
                      });
                      if (isChartMaximized) onToggleMaximizeChart();
                    }}
                    className={cn(
                      `relative inline-flex items-center gap-1.5 px-2 sm:px-2.5 min-h-9 pointer-fine:min-h-0 ${PHONE_CHROME_MIN0} text-[11px] font-medium transition-colors shrink-0 touch-manipulation cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/80 focus-visible:ring-inset`,
                      isActive
                        ? "text-foreground font-semibold"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <TabIcon
                      className={cn(
                        "size-3.5 shrink-0 transition-colors",
                        isActive ? "text-primary" : "text-muted-foreground/75",
                      )}
                    />
                    {tab.labelShort !== tab.labelFull ? (
                      <>
                        <span className="hidden sm:inline">{tab.labelFull}</span>
                        <span className="sm:hidden">{tab.labelShort}</span>
                      </>
                    ) : (
                      <span>{tab.labelFull}</span>
                    )}
                    <span
                      className={cn(
                        "px-1.5 py-px rounded-[4px] font-mono text-[10px] tabular-nums leading-tight transition-colors",
                        isActive
                          ? "bg-primary/15 text-primary border border-primary/25"
                          : "bg-muted/45 text-muted-foreground/85 border border-transparent",
                      )}
                    >
                      {tab.count}
                    </span>

                    {isActive && (
                      <motion.span
                        layoutId="terminal-dock-tab-rail"
                        initial={false}
                        transition={ARC_SPRING.morph}
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-1.5 bottom-0 h-[2px] rounded-t-full bg-primary"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Hairline Vertical Divider */}
            <div className="hidden sm:block h-4 w-px bg-border/60 shrink-0" />

            {/* Desktop Live Telemetry Ribbon */}
            {activeTab === "news" ? (
              <div className="hidden sm:flex items-center gap-2 text-[11px] leading-none text-muted-foreground shrink-0 whitespace-nowrap">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className={cn(
                      "size-1.5 rounded-full",
                      tradeOverlayConfig.newsPriorityFilter === "high"
                        ? "bg-rose-500"
                        : tradeOverlayConfig.newsPriorityFilter === "medium_high"
                          ? "bg-amber-400"
                          : "bg-sky-400",
                    )}
                  />
                  <span className="text-foreground font-semibold">
                    {tradeOverlayConfig.newsPriorityFilter === "high"
                      ? isVi
                        ? "Tin đỏ"
                        : "High Impact"
                      : tradeOverlayConfig.newsPriorityFilter === "medium_high"
                        ? isVi
                          ? "Đỏ + Cam"
                          : "Med+"
                        : isVi
                          ? "Tất cả tin"
                          : "All Impact"}
                  </span>
                </span>
                <span className="text-border-strong">·</span>
                <span className="font-mono tabular-nums text-muted-foreground/85">
                  {symbol} / USD
                </span>
              </div>
            ) : activeTab === "positions" ? (
              <div className="hidden sm:flex items-center gap-2 text-[11px] leading-none text-muted-foreground shrink-0 whitespace-nowrap">
                {/* Directional Side Split */}
                {filteredPositions.length > 0 && (
                  <span
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] border border-border/55 bg-muted/25 font-mono text-[10.5px] font-semibold tabular-nums"
                    title={isVi ? "Tỷ lệ lệnh Mua / Bán" : "Long / Short split"}
                  >
                    {longCount > 0 && <span className="text-bull">{longCount}L</span>}
                    {longCount > 0 && shortCount > 0 && (
                      <span className="text-border-strong">/</span>
                    )}
                    {shortCount > 0 && <span className="text-bear">{shortCount}S</span>}
                  </span>
                )}

                <span className="inline-flex items-baseline gap-1">
                  <span className="text-[10px] uppercase tracking-wider text-muted-foreground/70">
                    Vol
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-foreground">
                    <RollingNumber
                      value={dockPositionsVolume}
                      format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }}
                      duration={260}
                    />
                    L
                  </span>
                </span>

                <div
                  className={cn(
                    "px-2 py-0.5 rounded-[5px] text-[11px] font-semibold font-mono tabular-nums inline-flex items-center gap-1.5 border",
                    dockPositionsProfit > 0
                      ? "bg-bull/12 text-bull border-bull/25"
                      : dockPositionsProfit < 0
                        ? "bg-bear/12 text-bear border-bear/25"
                        : "bg-muted/30 text-muted-foreground border-border/50",
                  )}
                >
                  <RollingNumber
                    value={dockPositionsProfit}
                    format={{
                      style: "currency",
                      currency: "USD",
                      signDisplay: "exceptZero",
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    }}
                    duration={320}
                  />
                  {dockPositionsEquityPct !== null && (
                    <span className="text-[10px] opacity-80 font-medium hidden lg:inline">
                      ({dockPositionsEquityPct >= 0 ? "+" : ""}
                      {dockPositionsEquityPct.toFixed(2)}%)
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className="hidden sm:flex items-center gap-2 text-[11px] leading-none text-muted-foreground shrink-0 whitespace-nowrap">
                {/* Outcome Quick Filter */}
                <div
                  role="group"
                  aria-label={isVi ? "Lọc kết quả lệnh" : "Outcome filter"}
                  className="inline-flex items-center rounded-[5px] border border-border/55 bg-muted/20 p-0.5"
                >
                  {(
                    [
                      { id: "all", label: isVi ? "Tất cả" : "All" },
                      { id: "win", label: isVi ? "Thắng" : "Win" },
                      { id: "loss", label: isVi ? "Thua" : "Loss" },
                    ] as const
                  ).map((opt) => {
                    const active = historyOutcomeFilter === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setHistoryOutcomeFilter(opt.id)}
                        className={cn(
                          "px-1.5 py-0.5 rounded-[4px] text-[10px] font-medium transition-colors cursor-pointer",
                          active
                            ? opt.id === "win"
                              ? "bg-bull/15 text-bull font-semibold"
                              : opt.id === "loss"
                                ? "bg-bear/15 text-bear font-semibold"
                                : "bg-foreground/12 text-foreground font-semibold"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                <span className="hidden lg:inline-flex items-baseline gap-1">
                  <span className="text-[10px] uppercase tracking-wider text-muted-foreground/70">
                    WR
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-bull">
                    <RollingNumber
                      value={dockHistoryWinRate / 100}
                      format={{
                        style: "percent",
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 1,
                      }}
                      duration={280}
                    />
                  </span>
                </span>

                <div
                  className={cn(
                    "px-2 py-0.5 rounded-[5px] text-[11px] font-semibold font-mono tabular-nums inline-flex items-center border",
                    dockHistoryNetPnl >= 0
                      ? "bg-bull/12 text-bull border-bull/25"
                      : "bg-bear/12 text-bear border-bear/25",
                  )}
                >
                  <RollingNumber
                    value={dockHistoryNetPnl}
                    format={{
                      style: "currency",
                      currency: "USD",
                      signDisplay: "exceptZero",
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    }}
                    duration={320}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Right: View Switcher, Overlays Popover, Search & Collapse */}
          <div className="flex items-center gap-1.5 shrink-0 pr-0.5">
            {/* Deck / Table Switcher (Open Positions desktop only) */}
            {activeTab === "positions" && !isChartMaximized && (
              <div
                role="group"
                aria-label={isVi ? "Chế độ hiển thị vị thế" : "Positions view mode"}
                className="hidden sm:inline-flex items-center rounded-[6px] border border-border/60 bg-card/70 p-0.5"
              >
                <button
                  type="button"
                  aria-pressed={positionsViewMode === "deck"}
                  onClick={() => handleViewModeChange("deck")}
                  title={isVi ? "Chế độ Execution Deck (SL↔TP trực quan)" : "Execution Deck view (SL↔TP corridor)"}
                  className={cn(
                    "inline-flex items-center gap-1 h-5 px-1.5 rounded-[4px] text-[10px] transition-colors cursor-pointer",
                    positionsViewMode === "deck"
                      ? "bg-primary/15 text-primary font-semibold"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Rows3Icon className="size-3" />
                  <span className="hidden xl:inline">Deck</span>
                </button>
                <button
                  type="button"
                  aria-pressed={positionsViewMode === "table"}
                  onClick={() => handleViewModeChange("table")}
                  title={isVi ? "Chế độ Bảng gọn" : "Compact Table view"}
                  className={cn(
                    "inline-flex items-center gap-1 h-5 px-1.5 rounded-[4px] text-[10px] transition-colors cursor-pointer",
                    positionsViewMode === "table"
                      ? "bg-primary/15 text-primary font-semibold"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Table2Icon className="size-3" />
                  <span className="hidden xl:inline">{isVi ? "Bảng" : "Table"}</span>
                </button>
              </div>
            )}

            {/* Quick News & Trade Display Filter Popover */}
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  size="xs"
                  className="h-9 pointer-fine:h-6 gap-1.5 px-2 rounded-[6px] border-border/70 bg-card/70 text-[10.5px] text-foreground hover:not-disabled:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/75 touch-manipulation"
                  title={isVi ? "Bật/tắt hiển thị Lệnh & Tin tức" : "Toggle Trades & News overlays"}
                >
                  <span
                    className={cn(
                      "size-1.5 rounded-full shrink-0",
                      !tradeOverlayConfig.showTimelineNews
                        ? "bg-muted-foreground/40"
                        : tradeOverlayConfig.newsPriorityFilter === "high"
                          ? "bg-rose-500"
                          : tradeOverlayConfig.newsPriorityFilter === "medium_high"
                            ? "bg-amber-400"
                            : "bg-sky-400",
                    )}
                  />
                  <span className="hidden md:inline">
                    News:{" "}
                    {!tradeOverlayConfig.showTimelineNews
                      ? isVi
                        ? "Tắt"
                        : "Off"
                      : tradeOverlayConfig.newsPriorityFilter === "high"
                        ? isVi
                          ? "Đỏ"
                          : "High"
                        : tradeOverlayConfig.newsPriorityFilter === "medium_high"
                          ? isVi
                            ? "Đỏ+Cam"
                            : "Med+"
                          : isVi
                            ? "Tất cả"
                            : "All"}
                  </span>
                  <span className="text-border/60 hidden md:inline">·</span>
                  <span className="hidden md:inline text-muted-foreground">
                    {isVi ? "Lệnh" : "Trades"}:{" "}
                    <span
                      className={cn(
                        "font-semibold",
                        tradeOverlayConfig.showHistory || tradeOverlayConfig.showTimelineTrades
                          ? "text-bull"
                          : "text-muted-foreground",
                      )}
                    >
                      {tradeOverlayConfig.showHistory || tradeOverlayConfig.showTimelineTrades
                        ? "ON"
                        : "OFF"}
                    </span>
                  </span>
                  <ChevronDownIcon className="size-3 text-muted-foreground shrink-0" />
                </Button>
              </PopoverTrigger>
              <PopoverContent
                align="end"
                className="w-72 p-3 rounded-xl border border-border-strong bg-background/95 dark:bg-black/95 backdrop-blur-2xl shadow-[0_20px_60px_rgba(0,0,0,0.85)] z-50 space-y-3 text-xs"
              >
                <div className="flex items-center justify-between border-b border-border-subtle pb-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-foreground">
                    {isVi ? "Hiển thị Lệnh & Tin Tức" : "Trades & News Filter"}
                  </span>
                  <button
                    type="button"
                    onClick={onOpenOverlaySettings}
                    className="text-[10px] text-primary hover:underline cursor-pointer"
                  >
                    {isVi ? "Nâng cao →" : "Advanced →"}
                  </button>
                </div>

                {/* News Priority Selector */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-foreground">
                      {isVi ? "Tin tức dưới biểu đồ (News)" : "Economic News Rail"}
                    </span>
                    <Switch
                      label={isVi ? "Tin tức dưới biểu đồ (News)" : "Economic News Rail"}
                      checked={tradeOverlayConfig.showTimelineNews}
                      onCheckedChange={(checked) =>
                        onTradeOverlayConfigChange({
                          ...tradeOverlayConfig,
                          showTimelineNews: checked,
                        })
                      }
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-1 pt-0.5">
                    {(
                      [
                        {
                          id: "high",
                          label: isVi ? "Tin đỏ" : "Red",
                          dot: "bg-rose-500",
                          activeCls: "border-rose-500/50 bg-rose-500/15 text-rose-300 font-bold",
                        },
                        {
                          id: "medium_high",
                          label: isVi ? "Đỏ+Cam" : "Med+",
                          dot: "bg-amber-400",
                          activeCls: "border-amber-500/50 bg-amber-500/15 text-amber-300 font-bold",
                        },
                        {
                          id: "all",
                          label: isVi ? "Tất cả" : "All",
                          dot: "bg-sky-400",
                          activeCls: "border-sky-500/50 bg-sky-500/15 text-sky-300 font-bold",
                        },
                      ] as Array<{
                        id: NewsPriorityFilter;
                        label: string;
                        dot: string;
                        activeCls: string;
                      }>
                    ).map((opt) => {
                      const selected = tradeOverlayConfig.newsPriorityFilter === opt.id;
                      return (
                        <Button
                          key={opt.id}
                          variant="outline"
                          size="xs"
                          disabled={!tradeOverlayConfig.showTimelineNews}
                          onClick={() =>
                            onTradeOverlayConfigChange({
                              ...tradeOverlayConfig,
                              newsPriorityFilter: opt.id,
                            })
                          }
                          className={cn(
                            "h-7 gap-1 px-1.5 text-[11px]",
                            selected
                              ? opt.activeCls
                              : "border-border-subtle bg-muted/25 text-muted-foreground hover:text-foreground",
                          )}
                        >
                          <span className={cn("size-1.5 rounded-full shrink-0", opt.dot)} />
                          <span>{opt.label}</span>
                        </Button>
                      );
                    })}
                  </div>
                </div>

                {/* Trade Toggles */}
                <div className="space-y-2 pt-2 border-t border-border-subtle">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-foreground">
                      {isVi ? "Vị thế đang mở (MT5)" : "Open Positions"}
                    </span>
                    <Switch
                      label={isVi ? "Vị thế đang mở (MT5)" : "Open Positions"}
                      checked={tradeOverlayConfig.showPositions}
                      onCheckedChange={(checked) =>
                        onTradeOverlayConfigChange({
                          ...tradeOverlayConfig,
                          showPositions: checked,
                        })
                      }
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-foreground">
                      {isVi ? "Lịch sử lệnh trên nến" : "Chart Trade Segments"}
                    </span>
                    <Switch
                      label={isVi ? "Lịch sử lệnh trên nến" : "Chart Trade Segments"}
                      checked={tradeOverlayConfig.showHistory}
                      onCheckedChange={(checked) =>
                        onTradeOverlayConfigChange({
                          ...tradeOverlayConfig,
                          showHistory: checked,
                        })
                      }
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-foreground">
                      {isVi ? "Lịch sử lệnh dưới Timeline" : "Timeline Trade Pins"}
                    </span>
                    <Switch
                      label={isVi ? "Lịch sử lệnh dưới Timeline" : "Timeline Trade Pins"}
                      checked={tradeOverlayConfig.showTimelineTrades}
                      onCheckedChange={(checked) =>
                        onTradeOverlayConfigChange({
                          ...tradeOverlayConfig,
                          showTimelineTrades: checked,
                        })
                      }
                    />
                  </div>
                </div>
              </PopoverContent>
            </Popover>

            {/* Quick Search */}
            <div className="relative hidden sm:flex items-center">
              <SearchIcon className="absolute left-2 size-3 text-muted-foreground/70 pointer-events-none" />
              <input
                type="text"
                placeholder={isVi ? "Lọc mã / ticket..." : "Filter symbol..."}
                value={searchTerm}
                onChange={(e) => onSearchTermChange(e.target.value)}
                className="w-32 md:w-40 h-8 pointer-fine:h-6 text-[11px] font-mono rounded-[6px] border border-border/70 bg-card/70 pl-6.5 pr-5.5 text-foreground placeholder:font-sans placeholder:text-muted-foreground/65 focus:outline-none focus:border-primary/60 transition-colors"
              />
              {searchTerm && (
                <Button
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => onSearchTermChange("")}
                  className="absolute right-0.5 size-5 rounded-[4px] text-muted-foreground"
                  title={isVi ? "Xóa tìm kiếm" : "Clear search"}
                >
                  <XIcon className="size-2.5" />
                </Button>
              )}
            </div>

            {/* Collapse / Expand Toggle */}
            <Button
              variant="outline"
              size="icon-xs"
              onClick={onToggleMaximizeChart}
              className="size-9 pointer-fine:size-6 rounded-[6px] border-border/70 bg-card/70 text-muted-foreground hover:not-disabled:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/75 touch-manipulation"
              title={
                isChartMaximized
                  ? isVi
                    ? "Mở rộng bảng dưới (Ctrl+M)"
                    : "Expand dock (Ctrl+M)"
                  : isVi
                    ? "Thu gọn bảng dưới (Ctrl+M)"
                    : "Collapse dock (Ctrl+M)"
              }
              aria-label={isChartMaximized ? "Mở rộng bảng dưới" : "Thu gọn bảng dưới"}
            >
              <motion.div
                key={isChartMaximized ? "collapsed" : "expanded"}
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={SPRING_SNAPPY}
              >
                {isChartMaximized ? (
                  <ChevronUpIcon className="size-3.5" />
                ) : (
                  <ChevronDownIcon className="size-3.5" />
                )}
              </motion.div>
            </Button>
          </div>
        </div>

        {/* Mobile-only Compact Telemetry Strip */}
        {!isChartMaximized && (
          <div className="flex sm:hidden items-center justify-between gap-2 px-2.5 py-1 border-t border-border-subtle bg-muted/15 text-[11px] text-muted-foreground">
            {activeTab === "news" ? (
              <>
                <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                  <span
                    className={cn(
                      "size-1.5 rounded-full shrink-0",
                      tradeOverlayConfig.newsPriorityFilter === "high"
                        ? "bg-rose-500"
                        : tradeOverlayConfig.newsPriorityFilter === "medium_high"
                          ? "bg-amber-400"
                          : "bg-sky-400",
                    )}
                  />
                  <span className="text-foreground font-semibold truncate">
                    {tradeOverlayConfig.newsPriorityFilter === "high"
                      ? isVi
                        ? "Ưu tiên: Tin đỏ"
                        : "Priority: High"
                      : tradeOverlayConfig.newsPriorityFilter === "medium_high"
                        ? isVi
                          ? "Đỏ + Cam"
                          : "Med+"
                        : isVi
                          ? "Tất cả tin"
                          : "All Impact"}
                  </span>
                </span>
                <span className="font-mono tabular-nums shrink-0">{symbol} / USD</span>
              </>
            ) : activeTab === "positions" ? (
              <>
                <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                  {filteredPositions.length > 0 && (
                    <span className="font-mono tabular-nums font-semibold">
                      {longCount > 0 && <span className="text-bull">{longCount}L</span>}
                      {longCount > 0 && shortCount > 0 && "/"}
                      {shortCount > 0 && <span className="text-bear">{shortCount}S</span>}
                    </span>
                  )}
                  <span className="text-border/60">·</span>
                  <span>
                    Vol <span className="font-mono tabular-nums">{dockPositionsVolume.toFixed(2)}L</span>
                  </span>
                </span>
                <div
                  className={cn(
                    "px-2 py-0.5 rounded-[5px] text-[11px] font-mono font-semibold tabular-nums inline-flex items-center shrink-0 border",
                    dockPositionsProfit >= 0
                      ? "bg-bull/15 text-bull border-bull/25"
                      : "bg-bear/15 text-bear border-bear/25",
                  )}
                >
                  <RollingNumber
                    value={dockPositionsProfit}
                    format={{
                      style: "currency",
                      currency: "USD",
                      signDisplay: "exceptZero",
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    }}
                    duration={320}
                  />
                </div>
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                  <span className="font-mono tabular-nums font-semibold text-foreground">
                    {filteredHistory.length !== history.length
                      ? `${filteredHistory.length}/${history.length}`
                      : history.length}
                  </span>
                  <span>{isVi ? "đóng" : "closed"}</span>
                  <span className="text-border/60">·</span>
                  <span>
                    WR <span className="font-mono tabular-nums font-semibold text-bull">{dockHistoryWinRate.toFixed(1)}%</span>
                  </span>
                </span>
                <div
                  className={cn(
                    "px-2 py-0.5 rounded-[5px] text-[11px] font-mono font-semibold tabular-nums inline-flex items-center shrink-0 border",
                    dockHistoryNetPnl >= 0
                      ? "bg-bull/15 text-bull border-bull/25"
                      : "bg-bear/15 text-bear border-bear/25",
                  )}
                >
                  <RollingNumber
                    value={dockHistoryNetPnl}
                    format={{
                      style: "currency",
                      currency: "USD",
                      signDisplay: "exceptZero",
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    }}
                    duration={320}
                  />
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Tab Content Area */}
      {!isChartMaximized && activeTab === "positions" && (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <OpenPositionsTable
            positions={positions}
            account={account}
            serverOffsetHours={serverOffsetHours}
            searchTerm={searchTerm}
            viewMode={positionsViewMode}
            hideToolbar
            variant="terminal"
            onSelectSymbol={onSelectSymbol}
          />
        </div>
      )}

      {!isChartMaximized && activeTab === "history" && (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <Suspense
            fallback={
              <div className="flex-1 flex items-center justify-center text-xs text-muted-foreground">
                {isVi ? "Đang tải lịch sử giao dịch..." : "Loading trade history..."}
              </div>
            }
          >
            <HistoryTradesTable
              history={history}
              account={account}
              serverOffsetHours={serverOffsetHours}
              searchTerm={searchTerm}
              outcomeFilter={historyOutcomeFilter}
              hideToolbar
              variant="terminal"
              onSelectSymbol={onSelectSymbol}
            />
          </Suspense>
        </div>
      )}

      {!isChartMaximized && activeTab === "news" && (
        <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin p-2.5 space-y-1.5">
          {shownNews.length === 0 ? (
            <div className="flex h-full min-h-[116px] flex-col items-center justify-center gap-2.5 px-4 py-5 text-center">
              <div className="size-8 rounded-lg border border-border/60 bg-card/60 flex items-center justify-center text-muted-foreground/70">
                <NewspaperIcon className="size-4" />
              </div>
              <div className="space-y-0.5">
                <p className="text-xs font-medium text-foreground/85">
                  {isVi
                    ? "Không có sự kiện tin tức khớp bộ lọc hiện tại"
                    : "No economic events matching current filter"}
                </p>
                <p className="text-[10.5px] text-muted-foreground/75">
                  <span className="font-mono">{symbol} / USD</span> ·{" "}
                  {tradeOverlayConfig.newsPriorityFilter === "high"
                    ? isVi
                      ? "Đang lọc chỉ Tin đỏ"
                      : "Filtering High Impact only"
                    : tradeOverlayConfig.newsPriorityFilter === "medium_high"
                      ? isVi
                        ? "Đang lọc Đỏ + Cam"
                        : "Filtering Med+ Impact"
                      : isVi
                        ? "Đang hiển thị tất cả mức độ"
                        : "Showing all impact levels"}
                </p>
              </div>

              {/* Actionable Quick Filter Buttons */}
              <div className="flex items-center gap-1.5">
                {searchTerm.trim().length > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() => onSearchTermChange("")}
                    className="h-6 px-2.5 text-[11px]"
                  >
                    {isVi ? "Xóa tìm kiếm" : "Clear filter"}
                  </Button>
                )}
                {tradeOverlayConfig.newsPriorityFilter === "high" && (
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() =>
                      onTradeOverlayConfigChange({
                        ...tradeOverlayConfig,
                        newsPriorityFilter: "medium_high",
                      })
                    }
                    className="h-6 px-2.5 text-[11px] border-amber-500/35 text-amber-300 hover:bg-amber-500/10"
                  >
                    {isVi ? "Mở Đỏ + Cam" : "Show Med+"}
                  </Button>
                )}
                {tradeOverlayConfig.newsPriorityFilter !== "all" && (
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() =>
                      onTradeOverlayConfigChange({
                        ...tradeOverlayConfig,
                        newsPriorityFilter: "all",
                      })
                    }
                    className="h-6 px-2.5 text-[11px]"
                  >
                    {isVi ? "Xem tất cả tin" : "Show All"}
                  </Button>
                )}
              </div>
            </div>
          ) : (
            shownNews.map((ev, idx) => {
              const isHigh = ev.impact === "high";
              const isMed = ev.impact === "medium";
              const stripeCls = isHigh
                ? "bg-rose-500"
                : isMed
                  ? "bg-amber-400"
                  : "bg-sky-400";
              const badgeCls = isHigh
                ? "text-rose-400 border-rose-500/35 bg-rose-500/10"
                : isMed
                  ? "text-amber-400 border-amber-500/35 bg-amber-500/10"
                  : "text-sky-400 border-sky-500/35 bg-sky-500/10";
              const eventMs = new Date(ev.at).getTime();
              const minutesUntil = Number.isFinite(eventMs)
                ? Math.round((eventMs - newsNowMs) / 60_000)
                : null;
              const isUpcoming = minutesUntil !== null && minutesUntil > 0;
              const timeStr = new Date(ev.at).toLocaleString(isVi ? "vi-VN" : "en-US", {
                month: "2-digit",
                day: "2-digit",
                hour: "2-digit",
                minute: "2-digit",
              });

              return (
                <div
                  key={`${ev.currency}-${ev.title}-${ev.at}-${idx}`}
                  className="relative overflow-hidden flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 rounded-lg border border-border/50 bg-card/45 pl-3.5 pr-3 py-2 text-xs hover:bg-card/80 hover:border-border-strong/70 transition-colors"
                >
                  <span
                    aria-hidden="true"
                    className={cn("absolute inset-y-1.5 left-0 w-[2.5px] rounded-r-full", stripeCls)}
                  />
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span
                      className={cn(
                        "px-1.5 py-0.5 rounded-[4px] text-[10px] font-mono font-bold uppercase border shrink-0",
                        badgeCls,
                      )}
                    >
                      {ev.currency}
                    </span>
                    <span className="font-medium text-foreground truncate">{ev.title}</span>
                  </div>

                  <div className="flex items-center gap-3 text-[11px] shrink-0">
                    {isUpcoming && minutesUntil !== null ? (
                      <DurationFlow
                        totalMinutes={minutesUntil}
                        locale={locale}
                        prefix={isVi ? "Còn " : "in "}
                        className="px-1.5 py-0.5 rounded-[4px] border border-primary/25 bg-primary/10 font-mono tabular-nums text-[10px] font-semibold text-primary"
                      />
                    ) : (
                      <span className="font-mono tabular-nums text-[10.5px] text-muted-foreground/80">{timeStr}</span>
                    )}

                    <div className="flex items-center gap-2.5 text-[10.5px]">
                      {ev.actual && (
                        <span className="text-bull font-semibold">
                          <span className="text-muted-foreground/60 font-normal mr-1">Act</span>
                          <span className="font-mono tabular-nums">{ev.actual}</span>
                        </span>
                      )}
                      {ev.forecast && (
                        <span className="text-foreground/85">
                          <span className="text-muted-foreground/60 mr-1">Fcst</span>
                          <span className="font-mono tabular-nums">{ev.forecast}</span>
                        </span>
                      )}
                      {ev.previous && (
                        <span className="hidden md:inline text-muted-foreground">
                          <span className="text-muted-foreground/55 mr-1">Prev</span>
                          <span className="font-mono tabular-nums">{ev.previous}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
});
