"use client";

import { useState, useMemo, useEffect, useRef, lazy, Suspense, memo } from "react";
import {
  ChevronDownIcon,
  HistoryIcon,
  LayersIcon,
  NewspaperIcon,
  Rows3Icon,
  SearchIcon,
  Table2Icon,
  XIcon,
} from "lucide-react";
import { CollapsibleContent, ToggleChevron, useSlidingDoor } from "@/components/ui/collapsible-motion";
import type { Mt5AccountSummary, Mt5HistoryTrade, Mt5Position } from "@/lib/mt5/types";
import type { DeskCalendarEvent } from "@/lib/desk/types";
import type { NewsPriorityFilter, TradeOverlayConfig } from "@/lib/desk/trade-overlays";
import { OpenPositionsTable, type PositionsViewMode } from "@/components/mt5/open-positions-table";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Input } from "@/components/panelui/input";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { ScrollArea } from "@/components/panelui/scroll-area";
import { Switch } from "@/components/panelui/switch";
import { Tabs } from "@/components/panelui/tabs";
import { DurationFlow } from "@/components/desk/rolling-time";
import { groupByDateAndTime } from "@/lib/time/display";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { PHONE_CHROME_H, PHONE_CHROME_MIN0, PHONE_CHROME_SIZE } from "@/lib/desk/chart-viewport";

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
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const showMobileSearch = mobileSearchOpen || searchTerm.trim().length > 0;
  const dockDoor = useSlidingDoor(!isChartMaximized, { durationMs: 280 });
  const dockBodyViewportRef = useRef<HTMLDivElement>(null);
  const frozenBodyHeightRef = useRef<number | null>(null);

  useEffect(() => {
    const el = dockBodyViewportRef.current;
    if (!el || isChartMaximized) return;
    const capture = () => {
      const h = el.getBoundingClientRect().height;
      if (h > 40) frozenBodyHeightRef.current = Math.round(h);
    };
    capture();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(capture);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isChartMaximized]);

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

  const groupedNews = useMemo(
    () => groupByDateAndTime(shownNews, (ev) => ev.at),
    [shownNews],
  );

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
      className="flex flex-col h-full w-full min-h-0 bg-card/85 pb-[env(safe-area-inset-bottom,0px)]"
    >
      {/* Unified Machined Dock Header */}
      <div className="flex flex-col border-b border-border/70 shrink-0 bg-muted/45 text-xs select-none">
        <div
          className={`flex items-center justify-between px-2 sm:px-3 h-11 pointer-fine:h-9 ${PHONE_CHROME_H} gap-1.5 sm:gap-2.5`}
        >
          {/* Left: PanelUI Underline Tabs + Live Exposure Ribbon */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1 h-full">
            <Tabs
              variant="underline"
              value={activeTab}
              onValueChange={(next) => {
                onTabChange(next as BottomDockTab);
                if (isChartMaximized) onToggleMaximizeChart();
              }}
              className="gap-0 h-full min-w-0 max-w-full"
            >
              <Tabs.List
                aria-label={isVi ? "Mục bảng điều khiển lệnh" : "Dock tabs"}
                className="h-full gap-0.5 shadow-none overflow-x-auto desk-scroll-x"
              >
                {tabs.map((tab) => {
                  const isActive = activeTab === tab.id;
                  const TabIcon = tab.Icon;
                  return (
                    <Tabs.Trigger
                      key={tab.id}
                      value={tab.id}
                      onClick={(e) => {
                        e.currentTarget.scrollIntoView({
                          behavior: "smooth",
                          inline: "nearest",
                          block: "nearest",
                        });
                        if (isChartMaximized) onToggleMaximizeChart();
                      }}
                      className={cn(
                        `h-full shrink-0 px-1.5 sm:px-2.5 min-h-9 pointer-fine:min-h-0 ${PHONE_CHROME_MIN0} text-[11px] gap-1 sm:gap-1.5`,
                        isActive && "font-semibold",
                      )}
                    >
                      <TabIcon
                        className={cn(
                          "hidden min-[400px]:inline-block size-3.5 shrink-0 transition-colors",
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
                      <Tabs.Badge className="h-4 min-w-4 px-1 text-[10px] font-mono tabular-nums">
                        {tab.count}
                      </Tabs.Badge>
                    </Tabs.Trigger>
                  );
                })}
              </Tabs.List>
            </Tabs>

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
                        ? "bg-bear"
                        : tradeOverlayConfig.newsPriorityFilter === "medium_high"
                          ? "bg-warn"
                          : "bg-info",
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
                  <Badge
                    variant="outline"
                    size="sm"
                    className="gap-1 px-1.5 font-mono text-[10.5px] font-semibold tabular-nums"
                    title={isVi ? "Tỷ lệ lệnh Mua / Bán" : "Long / Short split"}
                  >
                    {longCount > 0 && <span className="text-bull">{longCount}L</span>}
                    {longCount > 0 && shortCount > 0 && (
                      <span className="text-border-strong">/</span>
                    )}
                    {shortCount > 0 && <span className="text-bear">{shortCount}S</span>}
                  </Badge>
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

                <Badge
                  variant={
                    dockPositionsProfit > 0
                      ? "success"
                      : dockPositionsProfit < 0
                        ? "destructive"
                        : "outline"
                  }
                  size="sm"
                  className="px-2 font-mono text-[11px] font-semibold tabular-nums"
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
                </Badge>
              </div>
            ) : (
              <div className="hidden sm:flex items-center gap-2 text-[11px] leading-none text-muted-foreground shrink-0 whitespace-nowrap">
                {/* Outcome Quick Filter */}
                <ButtonGroup aria-label={isVi ? "Lọc kết quả lệnh" : "Outcome filter"}>
                  {(
                    [
                      { id: "all", label: isVi ? "Tất cả" : "All" },
                      { id: "win", label: isVi ? "Thắng" : "Win" },
                      { id: "loss", label: isVi ? "Thua" : "Loss" },
                    ] as const
                  ).map((opt) => {
                    const active = historyOutcomeFilter === opt.id;
                    return (
                      <Button
                        key={opt.id}
                        type="button"
                        variant="ghost"
                        size="xs"
                        aria-pressed={active}
                        onClick={() => setHistoryOutcomeFilter(opt.id)}
                        className={cn(
                          "h-5 px-1.5 text-[10px] font-medium",
                          active && opt.id === "win" && "text-bull",
                          active && opt.id === "loss" && "text-bear",
                        )}
                      >
                        {opt.label}
                      </Button>
                    );
                  })}
                </ButtonGroup>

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

                <Badge
                  variant={dockHistoryNetPnl >= 0 ? "success" : "destructive"}
                  size="sm"
                  className="px-2 font-mono text-[11px] font-semibold tabular-nums"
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
                </Badge>
              </div>
            )}
          </div>

          {/* Right: View Switcher, Overlays Popover, Search & Collapse */}
          <div className="flex items-center gap-1.5 shrink-0 pr-0.5">
            {/* Deck / Table Switcher (Open Positions desktop only) */}
            {activeTab === "positions" && dockDoor.isMounted && (
              <ButtonGroup
                aria-label={isVi ? "Chế độ hiển thị vị thế" : "Positions view mode"}
                className={cn(
                  "hidden sm:flex h-9 pointer-fine:h-6 p-0.5! rounded-lg! border border-border/70 bg-card/70 items-center transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
                  dockDoor.slidIn
                    ? "opacity-100 scale-100"
                    : "opacity-0 scale-95 pointer-events-none",
                )}
              >
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  aria-pressed={positionsViewMode === "deck"}
                  onClick={() => handleViewModeChange("deck")}
                  title={isVi ? "Chế độ Execution Deck (SL↔TP trực quan)" : "Execution Deck view (SL↔TP corridor)"}
                  className={cn(
                    "h-full px-1.5 gap-1 rounded-[6px]! text-[10.5px]",
                    positionsViewMode === "deck" && "text-primary font-semibold",
                  )}
                >
                  <Rows3Icon className="size-3" />
                  <span className="hidden xl:inline">Deck</span>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  aria-pressed={positionsViewMode === "table"}
                  onClick={() => handleViewModeChange("table")}
                  title={isVi ? "Chế độ Bảng gọn" : "Compact Table view"}
                  className={cn(
                    "h-full px-1.5 gap-1 rounded-[6px]! text-[10.5px]",
                    positionsViewMode === "table" && "text-primary font-semibold",
                  )}
                >
                  <Table2Icon className="size-3" />
                  <span className="hidden xl:inline">{isVi ? "Bảng" : "Table"}</span>
                </Button>
              </ButtonGroup>
            )}

            {/* Quick News & Trade Display Filter Popover */}
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  size="xs"
                  className={`h-9 pointer-fine:h-6 ${PHONE_CHROME_H} gap-1 sm:gap-1.5 px-1.5 sm:px-2 rounded-lg border-border/70 bg-card/70 text-[10.5px] text-foreground hover:not-disabled:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/75 touch-manipulation`}
                  title={isVi ? "Bật/tắt hiển thị Lệnh & Tin tức" : "Toggle Trades & News overlays"}
                  aria-label={isVi ? "Bộ lọc hiển thị Lệnh & Tin tức" : "Toggle Trades & News overlays"}
                >
                  <span
                    className={cn(
                      "size-1.5 rounded-full shrink-0",
                      !tradeOverlayConfig.showTimelineNews
                        ? "bg-muted-foreground/40"
                        : tradeOverlayConfig.newsPriorityFilter === "high"
                          ? "bg-bear"
                          : tradeOverlayConfig.newsPriorityFilter === "medium_high"
                            ? "bg-warn"
                            : "bg-info",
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
                className="w-72 p-3 rounded-xl border border-border bg-popover text-popover-foreground shadow-lg z-50 space-y-3 text-xs"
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
                          dot: "bg-bear",
                          activeCls: "border-bear/45 bg-bear/15 text-bear font-bold",
                        },
                        {
                          id: "medium_high",
                          label: isVi ? "Đỏ+Cam" : "Med+",
                          dot: "bg-warn",
                          activeCls: "border-warn/45 bg-warn/15 text-warn font-bold",
                        },
                        {
                          id: "all",
                          label: isVi ? "Tất cả" : "All",
                          dot: "bg-info",
                          activeCls: "border-info/45 bg-info/15 text-info font-bold",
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
            <Input.Group
              size="sm"
              className="hidden sm:flex w-36 md:w-44 h-9 pointer-fine:h-6 rounded-lg border-border/70 bg-card/70 shadow-none dark:bg-card/70"
            >
              <Input.Addon align="start" className="px-0 ps-2 pe-1.5 me-0">
                <SearchIcon className="size-3 text-muted-foreground/75" />
              </Input.Addon>
              <Input
                size="sm"
                type="text"
                aria-label={isVi ? "Lọc mã hoặc ticket" : "Filter symbol or ticket"}
                placeholder={isVi ? "Lọc mã / ticket..." : "Filter symbol..."}
                value={searchTerm}
                onChange={(e) => onSearchTermChange(e.target.value)}
                className="h-full ps-0! pe-2! text-[11px] leading-none font-mono placeholder:font-sans placeholder:text-[11px]"
              />
              {searchTerm && (
                <Input.Addon align="end" className="px-0 pe-1 ms-0">
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => onSearchTermChange("")}
                    className="size-4 rounded-[4px] text-muted-foreground"
                    title={isVi ? "Xóa tìm kiếm" : "Clear search"}
                    aria-label={isVi ? "Xóa tìm kiếm" : "Clear search"}
                  >
                    <XIcon className="size-2.5" />
                  </Button>
                </Input.Addon>
              )}
            </Input.Group>

            {/* Collapse / Expand Toggle */}
            <Button
              data-slot="dock-toggle"
              variant="outline"
              size="icon-xs"
              aria-expanded={!isChartMaximized}
              onClick={() => {
                if (!isChartMaximized && dockBodyViewportRef.current) {
                  const h = dockBodyViewportRef.current.getBoundingClientRect().height;
                  if (h > 40) frozenBodyHeightRef.current = Math.round(h);
                }
                onToggleMaximizeChart();
              }}
              className={cn(
                `size-9 pointer-fine:size-6 ${PHONE_CHROME_SIZE} rounded-lg border-border/70 bg-card/70 text-muted-foreground hover:not-disabled:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/75 touch-manipulation active:scale-95 transition-[color,background-color,transform] duration-150`,
                isChartMaximized &&
                  "border-primary/45 bg-primary/10 text-primary hover:not-disabled:bg-primary/15",
              )}
              title={
                isChartMaximized
                  ? isVi
                    ? "Mở rộng bảng dưới (Ctrl+M)"
                    : "Expand dock (Ctrl+M)"
                  : isVi
                    ? "Thu gọn bảng dưới (Ctrl+M)"
                    : "Collapse dock (Ctrl+M)"
              }
              aria-label={
                isChartMaximized
                  ? isVi
                    ? "Mở rộng bảng dưới"
                    : "Expand dock"
                  : isVi
                    ? "Thu gọn bảng dưới"
                    : "Collapse dock"
              }
            >
              <ToggleChevron open={!isChartMaximized} direction="up" className="size-3.5" />
            </Button>
          </div>
        </div>

        {/* Mobile-only Compact Telemetry Strip */}
        <CollapsibleContent
          open={!isChartMaximized}
          className="sm:hidden"
          innerClassName="flex items-center justify-between gap-2 px-2.5 py-1 border-t border-border-subtle bg-muted/15 text-[11px] text-muted-foreground"
        >
            {activeTab === "news" ? (
              <>
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  <span
                    className={cn(
                      "size-1.5 rounded-full shrink-0",
                      tradeOverlayConfig.newsPriorityFilter === "high"
                        ? "bg-bear"
                        : tradeOverlayConfig.newsPriorityFilter === "medium_high"
                          ? "bg-warn"
                          : "bg-info",
                    )}
                  />
                  <span className="text-foreground font-semibold truncate">
                    {tradeOverlayConfig.newsPriorityFilter === "high"
                      ? isVi
                        ? "Tin đỏ"
                        : "High"
                      : tradeOverlayConfig.newsPriorityFilter === "medium_high"
                        ? isVi
                          ? "Đỏ + Cam"
                          : "Med+"
                        : isVi
                          ? "Tất cả"
                          : "All"}
                  </span>
                  <span className="text-border/60 shrink-0">·</span>
                  <span className="font-mono tabular-nums truncate">{symbol}</span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-pressed={showMobileSearch}
                  aria-label={isVi ? "Tìm tin tức" : "Search news"}
                  onClick={() => setMobileSearchOpen((prev) => !prev)}
                  className={cn(
                    "size-7 rounded-md shrink-0 text-muted-foreground",
                    showMobileSearch && "bg-primary/10 text-primary",
                  )}
                >
                  <SearchIcon className="size-3.5" />
                </Button>
              </>
            ) : activeTab === "positions" ? (
              <>
                <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                  {filteredPositions.length > 0 && (
                    <span className="inline-flex items-center gap-1.5 shrink-0">
                      <span className="font-mono tabular-nums font-semibold">
                        {longCount > 0 && <span className="text-bull">{longCount}L</span>}
                        {longCount > 0 && shortCount > 0 && "/"}
                        {shortCount > 0 && <span className="text-bear">{shortCount}S</span>}
                      </span>
                      <span className="text-border/60">·</span>
                    </span>
                  )}
                  <span>
                    Vol <span className="font-mono tabular-nums">{dockPositionsVolume.toFixed(2)}L</span>
                  </span>
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-xs"
                    onClick={() =>
                      handleViewModeChange(positionsViewMode === "deck" ? "table" : "deck")
                    }
                    aria-label={
                      positionsViewMode === "deck"
                        ? isVi
                          ? "Chuyển sang dạng Bảng"
                          : "Switch to Table view"
                        : isVi
                          ? "Chuyển sang dạng Deck"
                          : "Switch to Deck view"
                    }
                    className="size-7 rounded-md border-border/60 bg-card/60 text-muted-foreground hover:text-foreground"
                  >
                    {positionsViewMode === "deck" ? (
                      <Table2Icon className="size-3.5" />
                    ) : (
                      <Rows3Icon className="size-3.5" />
                    )}
                  </Button>
                  <Badge
                    variant={dockPositionsProfit >= 0 ? "success" : "destructive"}
                    size="sm"
                    className="px-2 font-mono text-[11px] font-semibold tabular-nums shrink-0"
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
                  </Badge>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-pressed={showMobileSearch}
                    aria-label={isVi ? "Lọc mã / ticket" : "Filter symbol"}
                    onClick={() => setMobileSearchOpen((prev) => !prev)}
                    className={cn(
                      "size-7 rounded-md shrink-0 text-muted-foreground",
                      showMobileSearch && "bg-primary/10 text-primary",
                    )}
                  >
                    <SearchIcon className="size-3.5" />
                  </Button>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-1.5 min-w-0">
                  <ButtonGroup
                    aria-label={isVi ? "Lọc kết quả lệnh" : "Outcome filter"}
                    className="h-6 p-0.5 rounded-md border border-border/60 bg-card/60 shrink-0"
                  >
                    {(
                      [
                        { id: "all", label: isVi ? "Tất" : "All" },
                        { id: "win", label: isVi ? "Thắng" : "Win" },
                        { id: "loss", label: isVi ? "Thua" : "Loss" },
                      ] as const
                    ).map((opt) => {
                      const active = historyOutcomeFilter === opt.id;
                      return (
                        <Button
                          key={opt.id}
                          type="button"
                          variant="ghost"
                          size="xs"
                          aria-pressed={active}
                          onClick={() => setHistoryOutcomeFilter(opt.id)}
                          className={cn(
                            "h-full px-1.5 text-[10px] font-medium rounded-[4px]!",
                            active && "bg-muted/80 font-semibold",
                            active && opt.id === "win" && "text-bull",
                            active && opt.id === "loss" && "text-bear",
                          )}
                        >
                          {opt.label}
                        </Button>
                      );
                    })}
                  </ButtonGroup>
                  <span className="hidden min-[380px]:inline font-mono tabular-nums text-[10.5px] shrink-0">
                    WR <span className="font-semibold text-bull">{dockHistoryWinRate.toFixed(1)}%</span>
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Badge
                    variant={dockHistoryNetPnl >= 0 ? "success" : "destructive"}
                    size="sm"
                    className="px-2 font-mono text-[11px] font-semibold tabular-nums shrink-0"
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
                  </Badge>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-pressed={showMobileSearch}
                    aria-label={isVi ? "Lọc mã / ticket" : "Filter symbol"}
                    onClick={() => setMobileSearchOpen((prev) => !prev)}
                    className={cn(
                      "size-7 rounded-md shrink-0 text-muted-foreground",
                      showMobileSearch && "bg-primary/10 text-primary",
                    )}
                  >
                    <SearchIcon className="size-3.5" />
                  </Button>
                </div>
              </>
            )}
        </CollapsibleContent>

        {/* Expandable Mobile Filter Search Row */}
        <CollapsibleContent
          open={!isChartMaximized && showMobileSearch}
          className="sm:hidden"
          innerClassName="flex items-center gap-1.5 px-2.5 py-1.5 border-t border-border-subtle/70 bg-background/50"
        >
            <Input.Group
              size="sm"
              className="flex-1 h-8 rounded-lg border-border/70 bg-card/70 shadow-none"
            >
              <Input.Addon align="start" className="px-0 ps-2.5 pe-1.5 me-0">
                <SearchIcon className="size-3.5 text-muted-foreground/75" />
              </Input.Addon>
              <Input
                size="sm"
                type="text"
                aria-label={isVi ? "Lọc mã hoặc ticket (di động)" : "Filter symbol or ticket (mobile)"}
                placeholder={isVi ? "Lọc mã / ticket..." : "Filter symbol..."}
                value={searchTerm}
                onChange={(e) => onSearchTermChange(e.target.value)}
                className="h-full ps-0! pe-2! text-xs leading-none font-mono placeholder:font-sans placeholder:text-xs"
              />
              <Input.Addon align="end" className="px-0 pe-1 ms-0">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => {
                    onSearchTermChange("");
                    setMobileSearchOpen(false);
                  }}
                  className="size-6 rounded-md text-muted-foreground"
                  aria-label={isVi ? "Đóng tìm kiếm" : "Close search"}
                >
                  <XIcon className="size-3.5" />
                </Button>
              </Input.Addon>
            </Input.Group>
        </CollapsibleContent>
      </div>

      {/* Tab Content Area */}
      <div
        ref={dockBodyViewportRef}
        className="relative flex-1 min-h-0 overflow-hidden [contain:layout_style]"
      >
        {dockDoor.isMounted && (
          <div
            data-slot="dock-body"
            data-phase={dockDoor.phase}
            style={
              dockDoor.phase === "closing" && frozenBodyHeightRef.current
                ? { height: `${frozenBodyHeightRef.current}px` }
                : undefined
            }
            className={cn(
              "flex flex-col overflow-hidden transition-[transform,opacity] duration-[280ms] ease-[cubic-bezier(0.32,0.72,0,1)] will-change-[transform,opacity] motion-reduce:transition-none",
              dockDoor.phase === "closing" ? "absolute inset-x-0 top-0" : "h-full w-full",
              dockDoor.slidIn
                ? "translate-y-0 opacity-100"
                : "translate-y-2.5 opacity-0 pointer-events-none",
            )}
          >
          {activeTab === "positions" && (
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

          {activeTab === "history" && (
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

          {activeTab === "news" && (
            <ScrollArea className="flex-1 min-h-0" viewportClassName="p-2.5 space-y-1.5">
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
                    className="h-6 px-2.5 text-[11px] border-warn/35 text-warn hover:bg-warn/10"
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
            <div className="space-y-2.5">
              {groupedNews.map((group) => (
                <div key={group.date} className="space-y-1.5">
                  <div className="flex items-center gap-2 px-1 pt-0.5 first:pt-0">
                    <span className="font-mono tabular-nums text-[10.5px] font-semibold text-foreground/80 whitespace-nowrap">
                      {group.date}
                    </span>
                    <span className="h-px flex-1 bg-border/50" aria-hidden="true" />
                    <span className="font-mono tabular-nums text-[10px] text-muted-foreground/75">
                      {group.totalCount}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {group.slots.map((slot) => {
                      const slotMs = new Date(slot.items[0]!.at).getTime();
                      const minutesUntil = Number.isFinite(slotMs)
                        ? Math.round((slotMs - newsNowMs) / 60_000)
                        : null;
                      const isUpcoming = minutesUntil !== null && minutesUntil > 0;

                      return (
                        <div
                          key={`${group.date}-${slot.time}`}
                          className="rounded-lg border border-border/50 bg-card/45 overflow-hidden flex items-stretch"
                        >
                          <div className="min-w-[84px] sm:min-w-[96px] shrink-0 border-r border-border/40 bg-muted/20 px-2 py-2 flex flex-col items-start justify-center gap-1">
                            <span className="font-mono tabular-nums text-[11px] font-semibold text-foreground/90 leading-none whitespace-nowrap">
                              {slot.time}
                            </span>
                            {isUpcoming && minutesUntil !== null && (
                              <DurationFlow
                                totalMinutes={minutesUntil}
                                locale={locale}
                                prefix={isVi ? "Còn " : "in "}
                                className="px-1 py-0.5 rounded-[4px] border border-primary/25 bg-primary/10 font-mono tabular-nums text-[9.5px] font-semibold text-primary leading-none"
                              />
                            )}
                          </div>

                          <div className="flex-1 min-w-0 divide-y divide-border/35">
                            {slot.items.map((ev, idx) => {
                              const isHigh = ev.impact === "high";
                              const isMed = ev.impact === "medium";
                              const stripeCls = isHigh
                                ? "bg-bear"
                                : isMed
                                  ? "bg-warn"
                                  : "bg-info";
                              const badgeVariant = isHigh ? "destructive" : isMed ? "warning" : "info";

                              return (
                                <div
                                  key={`${ev.currency}-${ev.title}-${ev.at}-${idx}`}
                                  className="relative flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 pl-3 pr-3 py-2 text-xs hover:bg-card/80 transition-colors"
                                >
                                  <span
                                    aria-hidden="true"
                                    className={cn("absolute inset-y-1.5 left-0 w-[2.5px] rounded-r-full", stripeCls)}
                                  />
                                  <div className="flex items-center gap-2 min-w-0 flex-1">
                                    <Badge
                                      variant={badgeVariant}
                                      size="sm"
                                      className="text-[10px] font-mono font-bold uppercase shrink-0"
                                    >
                                      {ev.currency}
                                    </Badge>
                                    <span className="font-medium text-foreground truncate">{ev.title}</span>
                                  </div>

                                  <div className="flex items-center gap-2.5 text-[10.5px] shrink-0">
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
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
            </ScrollArea>
          )}
          </div>
        )}
      </div>
    </div>
  );
});
