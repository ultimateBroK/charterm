"use client";

import { useState, useMemo, useEffect, useRef, useCallback, lazy, Suspense, memo } from "react";
import {
  HistoryIcon,
  LayersIcon,
  ListOrderedIcon,
  NewspaperIcon,
  Rows3Icon,
  SearchIcon,
  SlidersHorizontalIcon,
  Table2Icon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import { CollapsibleContent, ToggleChevron, useSlidingDoor } from "@/components/panelui/collapsible-motion";
import type { Mt5AccountSummary, Mt5HistoryTrade, Mt5Position } from "@/lib/mt5/types";
import type {
  ProprAccountSummary,
  ProprDailyMetrics,
  ProprOrder,
  ProprPosition,
} from "@/lib/propr/types";
import { toChartermDisplaySymbol } from "@/lib/propr/mt5-adapter";
import { emitProprOrdersChanged } from "@/lib/propr/optimistic-sync";
import { unlockTradingAudio } from "@/lib/audio/trading-sound";
import { isProprAccount, summarizeVenueVolume } from "@/lib/propr/volume-unit";
import type { DeskCalendarEvent } from "@/lib/desk/types";
import type { NewsPriorityFilter, TradeOverlayConfig } from "@/lib/desk/trade-overlays";
import { OpenPositionsTable, type PositionsViewMode } from "@/components/mt5/open-positions-table";
import { Alert } from "@/components/panelui/alert";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Input } from "@/components/panelui/input";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { Switch } from "@/components/panelui/switch";
import { Tabs } from "@/components/panelui/tabs";
import { TradingTable, type ColumnDef } from "@/components/trading/trading-table";
import { DurationFlow } from "@/components/desk/rolling-time";
import { groupByDateAndTime } from "@/lib/time/display";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/panelui/popover";
import { cn } from "@/lib/utils";
import {
  PHONE_CHROME_H,
  PHONE_CHROME_H_SM,
  PHONE_CHROME_MIN0,
  PHONE_CHROME_SIZE_SM,
} from "@/lib/desk/chart-viewport";

const HistoryTradesTable = lazy(() =>
  import("@/components/mt5/history-trades-table").then((m) => ({
    default: m.HistoryTradesTable,
  })),
);

const VIEW_MODE_STORAGE_KEY = "charterm:dock-positions-view";

export type BottomDockTab = "positions" | "orders" | "history" | "news";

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
  proprPositions?: ProprPosition[];
  openOrders?: ProprOrder[];
  proprAccount?: ProprAccountSummary | null;
  proprDailyMetrics?: ProprDailyMetrics | null;
  proprAccountId?: string | null;
  onRefreshPropr?: () => void;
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
  proprPositions,
  openOrders,
  proprAccount,
  proprDailyMetrics,
  proprAccountId,
  onRefreshPropr,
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
  const isPropr = isProprAccount(account) || Boolean(proprAccountId);
  const [positionsViewMode, setPositionsViewMode] = useState<PositionsViewMode>("deck");
  const [historyOutcomeFilter, setHistoryOutcomeFilter] = useState<"all" | "win" | "loss">("all");
  const [newsNowMs, setNewsNowMs] = useState<number>(0);
  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(null);
  const [orderCancelError, setOrderCancelError] = useState<string | null>(null);

  useEffect(() => {
    setPositionsViewMode(loadSavedViewMode());
    setNewsNowMs(Date.now());
  }, []);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [desktopSearchOpen, setDesktopSearchOpen] = useState(false);
  const desktopSearchInputRef = useRef<HTMLInputElement>(null);
  const showMobileSearch = mobileSearchOpen || searchTerm.trim().length > 0;
  const showDesktopSearch = desktopSearchOpen || searchTerm.trim().length > 0;
  const dockDoor = useSlidingDoor(!isChartMaximized, { durationMs: 300 });
  const [hasMountedBody, setHasMountedBody] = useState(!isChartMaximized);
  const wasBodyMountedRef = useRef(!isChartMaximized);

  if (dockDoor.isMounted && !hasMountedBody) {
    setHasMountedBody(true);
  }

  useEffect(() => {
    wasBodyMountedRef.current = hasMountedBody;
  }, [hasMountedBody]);

  const isBodyVisible = wasBodyMountedRef.current ? !isChartMaximized : dockDoor.slidIn;

  const handleViewModeChange = (mode: PositionsViewMode) => {
    setPositionsViewMode(mode);
    try {
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, mode);
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    if (desktopSearchOpen) {
      desktopSearchInputRef.current?.focus();
    }
  }, [desktopSearchOpen]);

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

  const { longCount, shortCount, dockPositionsProfit } = useMemo(() => {
    let longs = 0;
    let shorts = 0;
    let prof = 0;
    for (const p of filteredPositions) {
      if (p.type.toUpperCase() === "BUY") longs++;
      else shorts++;
      prof += p.profit;
    }
    return {
      longCount: longs,
      shortCount: shorts,
      dockPositionsProfit: prof,
    };
  }, [filteredPositions]);

  const dockVolumeSummary = useMemo(
    () => summarizeVenueVolume(filteredPositions, isPropr, "L"),
    [filteredPositions, isPropr],
  );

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

  const hasOpenOrdersTab = openOrders !== undefined;
  const filteredOpenOrders = useMemo(() => {
    const list = openOrders ?? [];
    const term = searchTerm.trim().toLowerCase();
    if (!term) return list;
    return list.filter((ord) => {
      const displaySym = toChartermDisplaySymbol(ord.asset, ord.base).toLowerCase();
      return (
        displaySym.includes(term) ||
        ord.asset.toLowerCase().includes(term) ||
        ord.base.toLowerCase().includes(term) ||
        ord.type.toLowerCase().includes(term) ||
        ord.orderId.toLowerCase().includes(term)
      );
    });
  }, [openOrders, searchTerm]);

  const { openOrdersLimitCount, openOrdersConditionalCount } = useMemo(() => {
    let limitCount = 0;
    let condCount = 0;
    for (const ord of filteredOpenOrders) {
      if (ord.type === "limit" || ord.type === "market") limitCount++;
      else condCount++;
    }
    return { openOrdersLimitCount: limitCount, openOrdersConditionalCount: condCount };
  }, [filteredOpenOrders]);

  const handleCancelProprOrder = useCallback(async (orderId: string) => {
    if (!proprAccountId) return;
    unlockTradingAudio();
    setCancellingOrderId(orderId);
    setOrderCancelError(null);
    try {
      const targetOrder =
        openOrders?.find((o) => o.orderId === orderId) ?? null;
      const res = await fetch(
        `/api/propr/orders?accountId=${encodeURIComponent(proprAccountId)}&orderId=${encodeURIComponent(orderId)}`,
        { method: "DELETE" },
      );
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || `HTTP ${res.status}`);
      }
      const cancelledOrder = json.order ?? targetOrder;
      emitProprOrdersChanged({
        kind: "order_cancelled",
        accountId: proprAccountId,
        orderId,
        cancelledOrder,
        symbol: cancelledOrder
          ? toChartermDisplaySymbol(cancelledOrder.asset, cancelledOrder.base)
          : symbol,
      });
      onRefreshPropr?.();
    } catch (err) {
      setOrderCancelError(err instanceof Error ? err.message : "Cancel failed");
    } finally {
      setCancellingOrderId(null);
    }
  }, [proprAccountId, openOrders, symbol, onRefreshPropr]);

  const openOrderColumns = useMemo<ColumnDef<ProprOrder>[]>(
    () => [
      {
        id: "symbol",
        header: "Symbol",
        accessorKey: "asset",
        sortable: true,
        cell: (ord) => {
          const displaySym = toChartermDisplaySymbol(ord.asset, ord.base);
          return (
            <div className="font-mono font-semibold whitespace-nowrap">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectSymbol(displaySym);
                }}
                className="hover:text-primary transition-colors cursor-pointer"
              >
                {displaySym}
              </button>
              <span className="ml-1.5 text-[10px] font-normal text-muted-foreground">
                {ord.base}
              </span>
            </div>
          );
        },
      },
      {
        id: "side",
        header: "Side / Type",
        accessorKey: "type",
        sortable: true,
        cell: (ord) => {
          const isBuyOrd = ord.side === "buy";
          return (
            <div className="whitespace-nowrap">
              <Badge
                variant={isBuyOrd ? "success" : "destructive"}
                size="sm"
                className="mr-1.5 h-4 px-1 text-[10px] font-mono font-bold uppercase"
              >
                {ord.side}
              </Badge>
              <span className="font-mono text-[11px] text-muted-foreground">
                {ord.type}
              </span>
            </div>
          );
        },
      },
      {
        id: "qty",
        header: "Qty",
        align: "right",
        cell: (ord) => (
          <span className="font-mono whitespace-nowrap tabular-nums">
            {ord.quantity} {ord.base}
          </span>
        ),
      },
      {
        id: "price",
        header: "Price / Trigger",
        align: "right",
        cell: (ord) => {
          const targetPx = ord.triggerPrice ?? ord.price;
          return (
            <span className="font-mono whitespace-nowrap tabular-nums">
              {targetPx ? `$${targetPx}` : "Market"}
            </span>
          );
        },
      },
      {
        id: "tif",
        header: "TIF",
        cell: (ord) => (
          <div className="whitespace-nowrap">
            <span className="font-mono text-[11px] text-muted-foreground">
              {ord.timeInForce}
            </span>
            {ord.reduceOnly && (
              <Badge variant="outline" size="sm" className="ml-1.5 h-4 px-1 text-[9px]">
                Reduce
              </Badge>
            )}
          </div>
        ),
      },
      {
        id: "action",
        header: isVi ? "Hành động" : "Action",
        align: "right",
        cell: (ord) => (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            disabled={cancellingOrderId === ord.orderId || !proprAccountId}
            onClick={(e) => {
              e.stopPropagation();
              void handleCancelProprOrder(ord.orderId);
            }}
            className="h-6 px-2 gap-1 text-[11px] text-muted-foreground hover:text-bear"
          >
            <Trash2Icon className="size-3" />
            <span>{isVi ? "Hủy" : "Cancel"}</span>
          </Button>
        ),
      },
    ],
    [isVi, cancellingOrderId, proprAccountId, onSelectSymbol, handleCancelProprOrder],
  );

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
        ...(hasOpenOrdersTab
          ? [
              {
                id: "orders" as const,
                Icon: ListOrderedIcon,
                labelFull: isVi ? "Lệnh Chờ (Propr)" : "Open Orders",
                labelShort: isVi ? "Lệnh Chờ" : "Orders",
                count: openOrders?.length ?? 0,
              },
            ]
          : []),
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
    [isVi, positions.length, hasOpenOrdersTab, openOrders?.length, history.length, filteredNewsEvents.length],
  );

  return (
    <div
      data-slot="terminal-bottom-dock"
      className="flex flex-col h-full w-full min-h-0 bg-card/85 pb-[env(safe-area-inset-bottom,0px)]"
    >
      {/* Unified Machined Dock Header */}
      <div className="flex flex-col border-b border-border/70 shrink-0 bg-muted/45 text-xs select-none">
        <div
          className={`flex items-center justify-between px-2 sm:px-3 h-11 pointer-fine:h-7 ${PHONE_CHROME_H} gap-1.5 sm:gap-2.5`}
        >
          {/* Left: PanelUI Underline Tabs + Minimal Status Pill */}
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1 h-full">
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
                className="h-full w-fit max-w-full gap-0.5 shadow-none overflow-x-auto desk-scroll-x"
              >
                {tabs.map((tab) => {
                  const isActive = activeTab === tab.id;
                  const TabIcon = tab.Icon;
                  return (
                    <Tabs.Trigger
                      key={tab.id}
                      value={tab.id}
                      title={tab.labelFull}
                      onClick={(e) => {
                        e.currentTarget.scrollIntoView({
                          behavior: "smooth",
                          inline: "nearest",
                          block: "nearest",
                        });
                        if (isChartMaximized) onToggleMaximizeChart();
                      }}
                      className={cn(
                        `h-full shrink-0 px-1.5 sm:px-2 min-h-9 pointer-fine:min-h-0 ${PHONE_CHROME_MIN0} text-[11px] gap-1 sm:gap-1.5`,
                        isActive && "font-semibold",
                      )}
                    >
                      <TabIcon
                        className={cn(
                          "hidden min-[400px]:inline-block size-3.5 shrink-0 transition-colors",
                          isActive ? "text-primary" : "text-muted-foreground/75",
                        )}
                      />
                      <span>{tab.labelShort}</span>
                      {tab.count > 0 && (
                        <Tabs.Badge className="h-4 min-w-4 px-1 text-micro font-mono tabular-nums">
                          {tab.count}
                        </Tabs.Badge>
                      )}
                    </Tabs.Trigger>
                  );
                })}
              </Tabs.List>
            </Tabs>

            {/* Minimal Desktop Telemetry (only primary metric when populated) */}
            {activeTab === "positions" && filteredPositions.length > 0 && (
              <>
                <div className="hidden sm:block h-3.5 w-px bg-border/50 shrink-0" />
                <Badge
                  variant={
                    dockPositionsProfit > 0
                      ? "success"
                      : dockPositionsProfit < 0
                        ? "destructive"
                        : "outline"
                  }
                  size="sm"
                  title={[
                    [
                      longCount > 0 ? `${longCount}L` : null,
                      shortCount > 0 ? `${shortCount}S` : null,
                    ]
                      .filter(Boolean)
                      .join("/"),
                    `${isPropr ? (isVi ? "KL" : "Size") : "Vol"} ${dockVolumeSummary.formatted}`,
                    dockPositionsEquityPct !== null
                      ? `${dockPositionsEquityPct >= 0 ? "+" : ""}${dockPositionsEquityPct.toFixed(2)}%`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  className="hidden sm:inline-flex px-2 font-mono text-[11px] font-semibold tabular-nums shrink-0"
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
              </>
            )}

            {activeTab === "orders" && orderCancelError && (
              <>
                <div className="hidden sm:block h-3.5 w-px bg-border/50 shrink-0" />
                <span className="hidden sm:inline text-bear text-[10.5px] font-medium truncate max-w-[180px]">
                  {orderCancelError}
                </span>
              </>
            )}

            {activeTab === "history" && (filteredHistory.length > 0 || historyOutcomeFilter !== "all") && (
              <>
                <div className="hidden sm:block h-3.5 w-px bg-border/50 shrink-0" />
                <div className="hidden sm:flex items-center gap-1.5 shrink-0 whitespace-nowrap">
                  {historyOutcomeFilter !== "all" && (
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() => setHistoryOutcomeFilter("all")}
                      title={isVi ? "Xóa lọc kết quả" : "Clear outcome filter"}
                      className={cn(
                        "h-5 px-1.5 gap-1 text-[10px] font-semibold rounded-[5px]",
                        historyOutcomeFilter === "win" ? "text-bull border-bull/35" : "text-bear border-bear/35",
                      )}
                    >
                      <span>
                        {historyOutcomeFilter === "win"
                          ? isVi
                            ? "Thắng"
                            : "Win"
                          : isVi
                            ? "Thua"
                            : "Loss"}
                      </span>
                      <XIcon className="size-2.5 opacity-75" />
                    </Button>
                  )}
                  {filteredHistory.length > 0 && (
                    <Badge
                      variant={dockHistoryNetPnl >= 0 ? "success" : "destructive"}
                      size="sm"
                      title={`WR ${dockHistoryWinRate.toFixed(1)}%`}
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
                  )}
                </div>
              </>
            )}
          </div>

          {/* Right: Expandable Search, Display/Filters Popover & Collapse */}
          <div className="flex items-center gap-1 shrink-0 pr-0.5">
            {/* Desktop Collapsible Search */}
            {showDesktopSearch ? (
              <Input.Group
                size="sm"
                className="hidden sm:flex w-36 md:w-44 h-7 pointer-fine:h-5 rounded-[6px] border-border/70 bg-card/70 shadow-none dark:bg-card/70"
              >
                <Input.Addon align="start" className="px-0 ps-2 pe-1.5 me-0">
                  <SearchIcon className="size-3 text-muted-foreground/75" />
                </Input.Addon>
                <Input
                  ref={desktopSearchInputRef}
                  size="sm"
                  type="text"
                  aria-label={isVi ? "Lọc mã hoặc ticket" : "Filter symbol or ticket"}
                  placeholder={isVi ? "Lọc mã / ticket..." : "Filter symbol..."}
                  value={searchTerm}
                  onChange={(e) => onSearchTermChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      onSearchTermChange("");
                      setDesktopSearchOpen(false);
                    }
                  }}
                  className="h-full ps-0! pe-1.5! text-[11px] leading-none font-mono placeholder:font-sans placeholder:text-[11px]"
                />
                <Input.Addon align="end" className="px-0 pe-1 ms-0">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => {
                      onSearchTermChange("");
                      setDesktopSearchOpen(false);
                    }}
                    className="size-4 rounded-[4px] text-muted-foreground hover:text-foreground"
                    title={isVi ? "Đóng tìm kiếm" : "Close search"}
                    aria-label={isVi ? "Đóng tìm kiếm" : "Close search"}
                  >
                    <XIcon className="size-2.5" />
                  </Button>
                </Input.Addon>
              </Input.Group>
            ) : (
              <Button
                data-slot="dock-search-toggle"
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => setDesktopSearchOpen(true)}
                className="hidden sm:inline-flex size-7 pointer-fine:size-5 rounded-[6px] text-muted-foreground hover:not-disabled:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/75"
                title={isVi ? "Lọc mã hoặc ticket" : "Filter symbol or ticket"}
                aria-label={isVi ? "Lọc mã hoặc ticket" : "Filter symbol or ticket"}
              >
                <SearchIcon className="size-3.5" />
              </Button>
            )}

            {/* Unified Display, View Mode & Overlays Popover */}
            <Popover>
              <PopoverTrigger
                render={
                  <Button
                    data-slot="dock-display-trigger"
                    variant="ghost"
                    size="icon-xs"
                    className={`relative size-7 pointer-fine:size-5 ${PHONE_CHROME_SIZE_SM} rounded-[6px] text-muted-foreground hover:not-disabled:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/75 touch-manipulation`}
                    title={isVi ? "Hiển thị, chế độ xem & bộ lọc" : "Display, layout & filters"}
                    aria-label={isVi ? "Hiển thị, chế độ xem & bộ lọc" : "Display, layout & filters"}
                  >
                    <SlidersHorizontalIcon className="size-3.5" />
                    {(tradeOverlayConfig.showTimelineNews || historyOutcomeFilter !== "all") && (
                      <span
                        aria-hidden="true"
                        className={cn(
                          "absolute top-1 right-1 pointer-fine:top-0.5 pointer-fine:right-0.5 size-1.5 rounded-full",
                          !tradeOverlayConfig.showTimelineNews
                            ? "bg-primary"
                            : tradeOverlayConfig.newsPriorityFilter === "high"
                              ? "bg-bear"
                              : tradeOverlayConfig.newsPriorityFilter === "medium_high"
                                ? "bg-warn"
                                : "bg-info",
                        )}
                      />
                    )}
                  </Button>
                }
              />
              <PopoverContent
                align="end"
                className="w-72 p-3 rounded-xl z-50 space-y-3 text-xs"
              >
                <div className="flex items-center justify-between border-b border-border-subtle pb-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-foreground">
                    {isVi ? "Hiển thị & Bộ lọc" : "Display & Filters"}
                  </span>
                  <button
                    type="button"
                    onClick={onOpenOverlaySettings}
                    className="text-micro text-primary hover:underline cursor-pointer"
                  >
                    {isVi ? "Nâng cao →" : "Advanced →"}
                  </button>
                </div>

                {/* Positions & Orders Layout Switcher */}
                {(activeTab === "positions" || activeTab === "orders") && (
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-border-subtle">
                    <span className="text-[11px] font-semibold text-foreground">
                      {activeTab === "orders"
                        ? isVi
                          ? "Chế độ lệnh chờ"
                          : "Orders View"
                        : isVi
                          ? "Chế độ vị thế"
                          : "Positions View"}
                    </span>
                    <ButtonGroup aria-label={isVi ? "Chế độ hiển thị" : "Dock view mode"}>
                      <Button
                        type="button"
                        variant={positionsViewMode === "deck" ? "secondary" : "outline"}
                        size="xs"
                        aria-pressed={positionsViewMode === "deck"}
                        onClick={() => handleViewModeChange("deck")}
                        className={cn(
                          "h-6 px-2 gap-1 text-[11px]",
                          positionsViewMode === "deck" && "text-primary font-semibold",
                        )}
                      >
                        <Rows3Icon className="size-3" />
                        <span>Deck</span>
                      </Button>
                      <Button
                        type="button"
                        variant={positionsViewMode === "table" ? "secondary" : "outline"}
                        size="xs"
                        aria-pressed={positionsViewMode === "table"}
                        onClick={() => handleViewModeChange("table")}
                        className={cn(
                          "h-6 px-2 gap-1 text-[11px]",
                          positionsViewMode === "table" && "text-primary font-semibold",
                        )}
                      >
                        <Table2Icon className="size-3" />
                        <span>{isVi ? "Bảng" : "Table"}</span>
                      </Button>
                    </ButtonGroup>
                  </div>
                )}

                {/* History Outcome Filter */}
                {activeTab === "history" && (
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-border-subtle">
                    <span className="text-[11px] font-semibold text-foreground">
                      {isVi ? "Lọc kết quả" : "Outcome Filter"}
                    </span>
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
                            variant={active ? "secondary" : "outline"}
                            size="xs"
                            aria-pressed={active}
                            onClick={() => setHistoryOutcomeFilter(opt.id)}
                            className={cn(
                              "h-6 px-2 text-[11px] font-medium",
                              active && opt.id === "win" && "text-bull font-semibold",
                              active && opt.id === "loss" && "text-bear font-semibold",
                            )}
                          >
                            {opt.label}
                          </Button>
                        );
                      })}
                    </ButtonGroup>
                  </div>
                )}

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
                      {isVi ? "Lệnh chờ (Limit)" : "Limit Orders"}
                    </span>
                    <Switch
                      label={isVi ? "Lệnh chờ (Limit)" : "Limit Orders"}
                      checked={tradeOverlayConfig.showPendingOrders}
                      onCheckedChange={(checked) =>
                        onTradeOverlayConfigChange({
                          ...tradeOverlayConfig,
                          showPendingOrders: checked,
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

            {/* Collapse / Expand Toggle */}
            <Button
              data-slot="dock-toggle"
              variant="ghost"
              size="icon-xs"
              aria-expanded={!isChartMaximized}
              onClick={onToggleMaximizeChart}
              className={cn(
                `size-7 pointer-fine:size-5 ${PHONE_CHROME_SIZE_SM} rounded-[6px] text-muted-foreground hover:not-disabled:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/75 touch-manipulation transition-[color,background-color] duration-150`,
                isChartMaximized &&
                  "bg-primary/10 text-primary hover:not-disabled:bg-primary/15",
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
                    {isPropr ? (isVi ? "KL" : "Size") : "Vol"}{" "}
                    <span className="font-mono tabular-nums">{dockVolumeSummary.formatted}</span>
                  </span>
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  {filteredPositions.length > 0 && (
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
                  )}
                  <Badge
                    variant={
                      dockPositionsProfit > 0
                        ? "success"
                        : dockPositionsProfit < 0
                          ? "destructive"
                          : "outline"
                    }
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
            ) : activeTab === "orders" ? (
              <>
                <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] tabular-nums">
                  <span>Limit {openOrdersLimitCount}</span>
                  <span className="text-border/60">·</span>
                  <span>TP/SL {openOrdersConditionalCount}</span>
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-pressed={showMobileSearch}
                  aria-label={isVi ? "Lọc lệnh chờ" : "Filter open orders"}
                  onClick={() => setMobileSearchOpen((prev) => !prev)}
                  className={cn(
                    "size-7 rounded-md shrink-0 text-muted-foreground",
                    showMobileSearch && "bg-primary/10 text-primary",
                  )}
                >
                  <SearchIcon className="size-3.5" />
                </Button>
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
      <div className="relative flex-1 min-h-0 overflow-hidden [contain:layout_style_paint]">
        {hasMountedBody && (
          <div
            data-slot="dock-body"
            data-phase={dockDoor.phase}
            onTransitionEnd={dockDoor.onTransitionEnd}
            aria-hidden={dockDoor.phase === "closed" || undefined}
            inert={dockDoor.phase === "closed" ? true : undefined}
            className={cn(
              "flex flex-col h-full w-full overflow-hidden [contain:layout_style_paint] transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
              dockDoor.isOverlay && "will-change-[transform,opacity]",
              isBodyVisible
                ? "translate-y-0 opacity-100"
                : "translate-y-3 opacity-0 pointer-events-none",
              dockDoor.phase === "closed" && "invisible pointer-events-none",
            )}
          >
          {activeTab === "positions" && (
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <OpenPositionsTable
                positions={positions}
                account={account}
                serverOffsetHours={serverOffsetHours}
                locale={locale}
                searchTerm={searchTerm}
                viewMode={positionsViewMode}
                hideToolbar
                variant="terminal"
                proprAccountId={proprAccountId}
                proprPositions={proprPositions}
                proprOpenOrders={openOrders}
                proprAccount={proprAccount}
                proprDailyMetrics={proprDailyMetrics}
                onRefreshPropr={onRefreshPropr}
                onSelectSymbol={onSelectSymbol}
              />
            </div>
          )}

          {activeTab === "orders" && (
            <div
              data-slot="open-orders-table"
              className="flex-1 min-h-0 flex flex-col overflow-hidden"
            >
              {orderCancelError && (
                <div className="shrink-0 px-2.5 pt-2">
                  <Alert variant="plain" tone="destructive" className="text-[11px]">
                    <Alert.Description className="text-[11px]">{orderCancelError}</Alert.Description>
                  </Alert>
                </div>
              )}

              {/* Mobile Compact Order Cards (< sm) */}
              <div className="sm:hidden flex-1 min-h-0 flex flex-col overflow-y-auto overscroll-contain scrollbar-thin p-2 space-y-2">
                {filteredOpenOrders.length === 0 ? (
                  <div className="m-auto flex flex-col items-center gap-1.5 max-w-md px-4 py-2.5 text-center shrink-0">
                    <div className="size-7 rounded-lg border border-border/60 bg-card/70 flex items-center justify-center text-muted-foreground/75 shrink-0">
                      <ListOrderedIcon className="size-3.5" />
                    </div>
                    <p className="text-xs font-semibold text-foreground/90 leading-tight">
                      {isVi ? "Không có lệnh chờ nào đang mở" : "No open orders"}
                    </p>
                  </div>
                ) : (
                  filteredOpenOrders.map((ord) => {
                    const displaySym = toChartermDisplaySymbol(ord.asset, ord.base);
                    const isBuyOrd = ord.side === "buy";
                    const targetPx = ord.triggerPrice ?? ord.price;
                    return (
                      <div
                        key={`m-ord-${ord.orderId}`}
                        className="relative overflow-hidden rounded-lg border border-border/60 bg-card/55 px-3 py-2 flex flex-col gap-1.5"
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            "absolute inset-y-0 left-0 w-[2.5px]",
                            isBuyOrd ? "bg-bull" : "bg-bear",
                          )}
                        />
                        <div className="flex items-center justify-between gap-2 pl-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <button
                              type="button"
                              onClick={() => onSelectSymbol(displaySym)}
                              className="font-mono font-bold text-foreground hover:text-primary transition-colors cursor-pointer truncate"
                            >
                              {displaySym}
                            </button>
                            <Badge
                              variant={isBuyOrd ? "success" : "destructive"}
                              size="sm"
                              className="h-4 px-1 text-[10px] font-mono font-bold uppercase shrink-0"
                            >
                              {ord.side}
                            </Badge>
                            <span className="font-mono text-[10.5px] text-muted-foreground truncate">
                              {ord.type}
                            </span>
                          </div>
                          <span className="font-mono text-xs font-semibold text-foreground tabular-nums shrink-0">
                            {targetPx ? `$${targetPx}` : "Market"}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 pl-1 text-[11px] font-mono text-muted-foreground">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="tabular-nums text-foreground/85">
                              {ord.quantity} {ord.base}
                            </span>
                            <span className="text-border-strong">·</span>
                            <span>{ord.timeInForce}</span>
                            {ord.reduceOnly && (
                              <Badge variant="outline" size="sm" className="h-4 px-1 text-[9px]">
                                Reduce
                              </Badge>
                            )}
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="xs"
                            disabled={cancellingOrderId === ord.orderId || !proprAccountId}
                            onClick={() => void handleCancelProprOrder(ord.orderId)}
                            className="h-6 px-2 gap-1 text-[11px] text-muted-foreground hover:text-bear shrink-0"
                          >
                            <Trash2Icon className="size-3" />
                            <span>{isVi ? "Hủy" : "Cancel"}</span>
                          </Button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Desktop Execution Deck / Table Mode */}
              {positionsViewMode === "deck" ? (
                <div
                  data-slot="orders-execution-deck"
                  className="hidden sm:flex flex-1 min-h-0 flex-col overflow-hidden"
                >
                  {filteredOpenOrders.length === 0 ? (
                    <div className="flex flex-1 min-h-0 flex-col overflow-y-auto overscroll-contain scrollbar-thin px-4 py-2.5 text-center">
                      <div className="m-auto flex flex-col items-center gap-1.5 max-w-md shrink-0">
                        <div className="size-7 rounded-lg border border-border/60 bg-card/70 flex items-center justify-center text-muted-foreground/75 shrink-0">
                          <ListOrderedIcon className="size-3.5" />
                        </div>
                        <p className="text-xs font-semibold text-foreground/90 leading-tight">
                          {isVi ? "Không có lệnh chờ nào đang mở" : "No open orders"}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="shrink-0 grid items-center gap-3 px-4 py-1.5 border-b border-border/35 bg-background/70 text-[10px] font-mono uppercase tracking-[0.08em] text-muted-foreground/75 grid-cols-[minmax(130px,1.1fr)_minmax(150px,1.2fr)_minmax(95px,0.85fr)_minmax(120px,1fr)_minmax(110px,0.9fr)_minmax(84px,auto)]">
                        <span>Symbol</span>
                        <span>Side / Type</span>
                        <span className="text-right">Qty</span>
                        <span className="text-right">Price / Trigger</span>
                        <span>TIF</span>
                        <span className="text-right">{isVi ? "Hành động" : "Action"}</span>
                      </div>

                      <div
                        role="region"
                        aria-label={isVi ? "Lệnh chờ đang mở" : "Open orders"}
                        tabIndex={0}
                        className="flex-1 min-h-0 overflow-y-auto overscroll-contain scrollbar-thin px-2.5 py-2 space-y-1.5"
                      >
                        {filteredOpenOrders.map((ord) => {
                          const displaySym = toChartermDisplaySymbol(ord.asset, ord.base);
                          const isBuyOrd = ord.side === "buy";
                          const targetPx = ord.triggerPrice ?? ord.price;
                          return (
                            <div
                              key={ord.orderId}
                              data-slot="order-deck-row"
                              onClick={() => onSelectSymbol(displaySym)}
                              className="group relative overflow-hidden rounded-lg border border-border/50 bg-card/45 px-3.5 py-2 grid items-center gap-3 grid-cols-[minmax(130px,1.1fr)_minmax(150px,1.2fr)_minmax(95px,0.85fr)_minmax(120px,1fr)_minmax(110px,0.9fr)_minmax(84px,auto)] hover:bg-card/85 hover:border-border-strong/75 transition-[background-color,border-color] duration-150 cursor-pointer"
                            >
                              <span
                                aria-hidden="true"
                                className={cn(
                                  "absolute inset-y-1.5 left-0 w-[2.5px] rounded-r-full transition-opacity",
                                  isBuyOrd
                                    ? "bg-bull/85 group-hover:bg-bull"
                                    : "bg-bear/85 group-hover:bg-bear",
                                )}
                              />

                              <div className="flex items-center gap-1.5 min-w-0 pl-1 font-mono whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onSelectSymbol(displaySym);
                                  }}
                                  className="text-[12.5px] font-bold tracking-tight text-foreground hover:text-primary transition-colors cursor-pointer truncate"
                                >
                                  {displaySym}
                                </button>
                                <span className="text-[10px] text-muted-foreground shrink-0">
                                  {ord.base}
                                </span>
                              </div>

                              <div className="flex items-center gap-1.5 min-w-0 whitespace-nowrap">
                                <Badge
                                  variant={isBuyOrd ? "success" : "destructive"}
                                  size="sm"
                                  className="h-4 px-1 text-[10px] font-mono font-bold uppercase shrink-0"
                                >
                                  {ord.side}
                                </Badge>
                                <span className="font-mono text-[11px] text-muted-foreground truncate">
                                  {ord.type}
                                </span>
                              </div>

                              <div className="text-right font-mono text-xs text-foreground/90 tabular-nums whitespace-nowrap">
                                {ord.quantity} {ord.base}
                              </div>

                              <div className="text-right font-mono text-xs font-semibold text-foreground tabular-nums whitespace-nowrap">
                                {targetPx ? `$${targetPx}` : "Market"}
                              </div>

                              <div className="flex items-center gap-1.5 min-w-0 whitespace-nowrap">
                                <span className="font-mono text-[11px] text-muted-foreground">
                                  {ord.timeInForce}
                                </span>
                                {ord.reduceOnly && (
                                  <Badge variant="outline" size="sm" className="h-4 px-1 text-[9px]">
                                    Reduce
                                  </Badge>
                                )}
                              </div>

                              <div className="flex items-center justify-end">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="xs"
                                  disabled={cancellingOrderId === ord.orderId || !proprAccountId}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handleCancelProprOrder(ord.orderId);
                                  }}
                                  className="h-6 px-2 gap-1 text-[11px] text-muted-foreground hover:text-bear"
                                >
                                  <Trash2Icon className="size-3" />
                                  <span>{isVi ? "Hủy" : "Cancel"}</span>
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <TradingTable
                  variant="terminal"
                  stickyHeader
                  maxHeight="100%"
                  scrollLabel={isVi ? "Lệnh chờ đang mở" : "Open orders"}
                  data={filteredOpenOrders}
                  columns={openOrderColumns}
                  rowKey={(ord) => ord.orderId}
                  onRowClick={(ord) => onSelectSymbol(toChartermDisplaySymbol(ord.asset, ord.base))}
                  emptyText={isVi ? "Không có lệnh chờ nào đang mở" : "No open orders"}
                  containerClassName="hidden sm:flex flex-1 min-h-0 border-0 rounded-none bg-transparent"
                />
              )}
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
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {shownNews.length === 0 ? (
            <div className="flex flex-1 min-h-0 flex-col overflow-y-auto overscroll-contain scrollbar-thin px-4 py-2.5 text-center">
              <div className="m-auto flex flex-col items-center gap-1.5 max-w-md shrink-0">
              <div className="size-7 rounded-lg border border-border/60 bg-card/70 flex items-center justify-center text-muted-foreground/75 shrink-0">
                <NewspaperIcon className="size-3.5" />
              </div>
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-foreground/90 leading-tight">
                  {isVi
                    ? "Không có sự kiện tin tức khớp bộ lọc hiện tại"
                    : "No economic events matching current filter"}
                </p>
                <p className="text-[11px] text-muted-foreground/85 leading-snug">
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
              <div className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5">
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
            </div>
          ) : (
            <div
              role="region"
              aria-label={isVi ? "Tin tức kinh tế" : "Economic news"}
              tabIndex={0}
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain scrollbar-thin px-2.5 py-2 space-y-2.5"
            >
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
                      const minutesUntil =
                        newsNowMs > 0 && Number.isFinite(slotMs)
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
            </div>
          )}
          </div>
        )}
      </div>
    </div>
  );
});
