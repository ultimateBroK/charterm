"use client";

import { useState, useMemo, useEffect, useRef, useCallback, lazy, Suspense, memo } from "react";
import {
  HistoryIcon,
  LayersIcon,
  ListOrderedIcon,
  LockIcon,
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
import { resolveProprPositionValue, toFiniteNumber } from "@/lib/propr/metrics";
import { toChartermDisplaySymbol } from "@/lib/propr/mt5-adapter";
import { resolveProprAsset } from "@/lib/propr/symbol-map";
import { emitProprOrdersChanged } from "@/lib/propr/optimistic-sync";
import { unlockTradingAudio } from "@/lib/audio/trading-sound";
import { formatProprQuantity, isProprAccount, summarizeVenueVolume } from "@/lib/propr/volume-unit";
import { formatToLocalDateTime } from "@/lib/telegram/formatters";
import type { DeskCalendarEvent } from "@/lib/desk/types";
import type { NewsPriorityFilter, TradeOverlayConfig } from "@/lib/desk/trade-overlays";
import { OpenPositionsTable, type PositionsViewMode } from "@/components/mt5/open-positions-table";
import {
  computeEstimatedSlTpPnl,
  formatEstimatedPnlUsd,
} from "@/components/trading/position-range-corridor";
import { DirectionBadge, VolumeDisplay } from "@/components/trading/trading-atoms";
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
import {
  FROSTED_COCKPIT_ISLAND,
  FROSTED_PANEL_CARD,
  FROSTED_PANEL_CARD_INTERACTIVE,
  FROSTED_PANEL_CHROME,
  FROSTED_PANEL_CHIP,
  FROSTED_PANEL_CHIP_ACTIVE,
  FROSTED_PANEL_SUBCARD,
} from "@/components/panelui/frosted-surface";
import { cn } from "@/lib/utils";
import { IconMorph } from "@/components/ui/icon-morph";
import { DockViewTransition } from "./dock-view-transition";
import {
  isPhoneLayoutViewport,
  PHONE_CHROME_H,
  PHONE_CHROME_H_SM,
  PHONE_CHROME_MIN0,
  PHONE_CHROME_SIZE_SM,
} from "@/lib/desk/chart-viewport";
import { resolveDefaultSingleOrderDockPx } from "./use-terminal-layout";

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
  proprMarks?: Record<string, number>;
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
  isHeightLocked?: boolean;
  disableInnerScroll?: boolean;
  onLockedContentHeightChange?: (heightPx: number | null) => void;
}

function formatOrderKindLabel(rawType: string, isVi: boolean): string {
  const t = String(rawType || "").toLowerCase();
  if (t === "limit") return isVi ? "Lệnh Limit" : "Limit Order";
  if (t === "market") return isVi ? "Lệnh Thị trường" : "Market Order";
  if (t === "stop_market") return isVi ? "Cắt lỗ Thị trường" : "Stop Loss Market";
  if (t === "stop_limit") return isVi ? "Cắt lỗ Limit" : "Stop Loss Limit";
  if (t === "take_profit_market") return isVi ? "Chốt lời Thị trường" : "Take Profit Market";
  if (t === "take_profit_limit") return isVi ? "Chốt lời Limit" : "Take Profit Limit";
  return rawType;
}

function formatTimeInForceLabel(tif: string | undefined, isVi: boolean): string {
  const norm = String(tif || "").toUpperCase();
  if (norm === "GTC") return isVi ? "Hiệu lực: Đến khi hủy (GTC)" : "Good Till Cancel (GTC)";
  if (norm === "IOC") return isVi ? "Hiệu lực: Khớp ngay hoặc hủy (IOC)" : "Immediate or Cancel (IOC)";
  if (norm === "FOK") return isVi ? "Hiệu lực: Khớp toàn bộ (FOK)" : "Fill or Kill (FOK)";
  if (norm === "GTX") return isVi ? "Hiệu lực: Chỉ tạo thanh khoản (GTX)" : "Post Only (GTX)";
  return norm || "—";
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
  proprMarks,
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
  isHeightLocked = false,
  disableInnerScroll = false,
  onLockedContentHeightChange,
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
  const dockHeaderRef = useRef<HTMLDivElement>(null);
  const dockBodyRef = useRef<HTMLDivElement>(null);
  const lastDeckHeightByCountRef = useRef<Map<string, number>>(new Map());
  const showMobileSearch = mobileSearchOpen || searchTerm.trim().length > 0;
  const showDesktopSearch = desktopSearchOpen || searchTerm.trim().length > 0;
  const dockDoor = useSlidingDoor(!isChartMaximized, { durationMs: 220 });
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

  useEffect(() => {
    if (!onLockedContentHeightChange) return;
    if (isChartMaximized || activeTab !== "positions" || positions.length === 0) {
      onLockedContentHeightChange(null);
      return;
    }

    let rafId: number | null = null;
    const reportHeight = () => {
      const headerEl = dockHeaderRef.current;
      const bodyEl = dockBodyRef.current;
      if (!headerEl || !bodyEl) return;

      const headerH = headerEl.getBoundingClientRect().height;
      const isPhone =
        typeof window !== "undefined" &&
        isPhoneLayoutViewport(window.innerWidth, window.innerHeight);
      const bucketKey = `${isPhone ? "phone" : "desk"}:${positions.length}`;
      const measureEl = bodyEl.querySelector<HTMLElement>('[data-dock-measure="true"]');
      let innerH = 0;
      if (measureEl) {
        const parent = measureEl.parentElement;
        const cs = parent && typeof window !== "undefined" ? window.getComputedStyle(parent) : null;
        const padY = cs ? (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0) : 0;
        innerH = measureEl.getBoundingClientRect().height + padY;
        if (innerH > 0) {
          const deckTotalH = Math.ceil(headerH + innerH + 8);
          lastDeckHeightByCountRef.current.set(bucketKey, deckTotalH);
          onLockedContentHeightChange(deckTotalH);
        }
        return;
      }

      const tableEl = bodyEl.querySelector<HTMLElement>("table");
      if (tableEl) {
        innerH = tableEl.getBoundingClientRect().height + 2;
      }
      const cachedDeckH =
        lastDeckHeightByCountRef.current.get(bucketKey) ??
        resolveDefaultSingleOrderDockPx(isPhone);
      const tableTotalH = innerH > 0 ? Math.ceil(headerH + innerH + 8) : 0;
      const targetH = Math.max(tableTotalH, cachedDeckH);
      if (targetH > 0) {
        onLockedContentHeightChange(targetH);
      }
    };

    const scheduleReport = () => {
      if (typeof window === "undefined") return;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        reportHeight();
      });
    };

    reportHeight();
    if (typeof ResizeObserver === "undefined") {
      return () => {
        if (rafId !== null && typeof window !== "undefined") window.cancelAnimationFrame(rafId);
      };
    }

    const ro = new ResizeObserver(scheduleReport);
    if (dockHeaderRef.current) ro.observe(dockHeaderRef.current);
    if (dockBodyRef.current) {
      ro.observe(dockBodyRef.current);
      const measureEl = dockBodyRef.current.querySelector<HTMLElement>('[data-dock-measure="true"]');
      const tableEl = dockBodyRef.current.querySelector<HTMLElement>("table");
      if (measureEl) ro.observe(measureEl);
      else if (tableEl) ro.observe(tableEl);
    }

    return () => {
      ro.disconnect();
      if (rafId !== null && typeof window !== "undefined") window.cancelAnimationFrame(rafId);
    };
  }, [
    activeTab,
    isChartMaximized,
    onLockedContentHeightChange,
    openOrders?.length,
    positions.length,
    positionsViewMode,
    searchTerm,
  ]);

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

  const dockPositionsValue = useMemo(() => {
    if (!isPropr) return 0;
    let total = 0;
    for (const p of filteredPositions) {
      total += resolveProprPositionValue({
        quantity: p.volume,
        markPrice: p.currentPrice,
        entryPrice: p.openPrice,
      });
    }
    return total;
  }, [filteredPositions, isPropr]);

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
              <span className="ml-1.5 text-micro font-normal text-muted-foreground">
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
                className="mr-1.5 h-4 px-1 text-micro font-mono font-bold uppercase"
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
              <Badge variant="outline" size="sm" className="ml-1.5 h-4 px-1 text-micro">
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
      data-dock-state={isChartMaximized ? "collapsed" : "open"}
      className={cn(
        "flex flex-col h-full w-full min-h-0 rounded-xl overflow-hidden pb-[env(safe-area-inset-bottom,0px)] transition-[background-color,border-color,box-shadow] duration-200",
        FROSTED_COCKPIT_ISLAND,
      )}
    >
      {/* Unified Machined Dock Header */}
      <div
        ref={dockHeaderRef}
        className={cn(
          "flex flex-col shrink-0 text-xs select-none transition-colors duration-200",
          isChartMaximized
            ? "h-full bg-transparent"
            : cn("border-b border-border/65 dark:border-white/[0.08]", FROSTED_PANEL_CHROME),
        )}
      >
        <div
          className={cn(
            "flex items-center justify-between gap-1.5 sm:gap-2.5",
            isChartMaximized
              ? "h-full px-2 sm:px-3"
              : `h-11 pointer-fine:h-7 px-1.5 sm:px-3 ${PHONE_CHROME_H}`,
          )}
        >
          {/* Left: PanelUI Tabs (calm launcher pills when collapsed, underline tabs when open) */}
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1 h-full">
            <Tabs
              variant="underline"
              value={isChartMaximized ? null : activeTab}
              onValueChange={(next) => {
                if (!next) return;
                onTabChange(next as BottomDockTab);
                if (isChartMaximized) onToggleMaximizeChart();
              }}
              className="gap-0 h-full min-w-0 max-w-full flex-1 sm:flex-initial"
            >
              <Tabs.List
                aria-label={isVi ? "Mục bảng điều khiển lệnh" : "Dock tabs"}
                className={cn(
                  "h-full w-fit max-w-full gap-0.5 shadow-none overflow-x-auto desk-scroll-x",
                  isChartMaximized &&
                    "shadow-none! items-center gap-1 [&_[data-slot=tabs-indicator]]:hidden",
                )}
              >
                {tabs.map((tab) => {
                  const isActive = !isChartMaximized && activeTab === tab.id;
                  const TabIcon = tab.Icon;
                  return (
                    <Tabs.Trigger
                      key={tab.id}
                      value={tab.id}
                      title={
                        isChartMaximized
                          ? isVi
                            ? `Mở ${tab.labelFull}`
                            : `Open ${tab.labelFull}`
                          : tab.labelFull
                      }
                      className={cn(
                        isChartMaximized
                          ? "h-6 min-h-0 shrink-0 px-1.5 sm:px-2 rounded-lg text-micro font-medium text-muted-foreground hover:text-foreground hover:bg-accent/70 dark:hover:bg-white/[0.06] before:hidden gap-1 sm:gap-1.5 transition-colors"
                          : `h-full shrink-0 px-1 sm:px-2 min-h-9 pointer-fine:min-h-0 ${PHONE_CHROME_MIN0} text-[10px] sm:text-[11px] gap-0.5 sm:gap-1.5`,
                        isActive && "font-semibold",
                      )}
                    >
                      <TabIcon
                        className={cn(
                          "hidden min-[420px]:inline-block size-3.5 shrink-0 transition-colors",
                          isActive
                            ? "text-primary"
                            : isChartMaximized
                              ? "text-muted-foreground/70"
                              : "text-muted-foreground/75",
                        )}
                      />
                      <span>{tab.labelShort}</span>
                      {tab.count > 0 && (
                        <Tabs.Badge
                          className={cn(
                            "h-3.5 sm:h-4 min-w-3.5 sm:min-w-4 px-1 text-[9.5px] sm:text-micro font-mono tabular-nums",
                            isChartMaximized &&
                              (tab.id === "positions" || tab.id === "orders") &&
                              "bg-primary/12 text-primary",
                          )}
                        >
                          {tab.count}
                        </Tabs.Badge>
                      )}
                    </Tabs.Trigger>
                  );
                })}
              </Tabs.List>
            </Tabs>

            {/* Collapsed Live Summary Chip (always surfaces open position PnL + exposure even when minimized) */}
            {isChartMaximized && positions.length > 0 && (
              <>
                <div className="hidden sm:block h-3.5 w-px bg-border/55 dark:bg-white/[0.09] shrink-0" />
                <button
                  type="button"
                  data-slot="dock-collapsed-pnl"
                  onClick={() => {
                    onTabChange("positions");
                    onToggleMaximizeChart();
                  }}
                  title={isVi ? "Mở bảng Vị thế đang mở" : "Open Positions dock"}
                  className={cn(
                    "hidden sm:inline-flex items-center gap-1.5 h-6 px-2.5 rounded-lg border text-[11px] font-mono font-semibold tabular-nums shrink-0 transition-colors cursor-pointer",
                    dockPositionsProfit > 0
                      ? "border-bull/30 bg-bull/10 text-bull hover:bg-bull/15"
                      : dockPositionsProfit < 0
                        ? "border-bear/30 bg-bear/10 text-bear hover:bg-bear/15"
                        : "border-border/70 bg-muted/40 text-foreground hover:bg-muted/70",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "size-1.5 rounded-full shrink-0",
                      dockPositionsProfit > 0
                        ? "bg-bull"
                        : dockPositionsProfit < 0
                          ? "bg-bear"
                          : "bg-muted-foreground",
                    )}
                  />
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
                  {dockVolumeSummary.formatted && (
                    <span className="hidden lg:inline-flex items-center gap-1.5 font-sans text-micro font-medium text-muted-foreground/90">
                      <span className="opacity-45" aria-hidden="true">·</span>
                      <span className="font-mono">{dockVolumeSummary.formatted}</span>
                    </span>
                  )}
                </button>
              </>
            )}

            {/* Structured Desktop Telemetry (when expanded) */}
            {!isChartMaximized && activeTab === "positions" && filteredPositions.length > 0 && (
              <div
                data-slot="dock-positions-telemetry"
                className="hidden sm:flex items-center gap-2 min-w-0 shrink-0 h-full"
              >
                <div className="h-3.5 w-px bg-border/60 shrink-0" aria-hidden="true" />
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
                      longCount > 0 ? `${longCount} ${isVi ? "Mua" : "Long"}` : null,
                      shortCount > 0 ? `${shortCount} ${isVi ? "Bán" : "Short"}` : null,
                    ]
                      .filter(Boolean)
                      .join(" · "),
                    `${isPropr ? (isVi ? "Khối lượng" : "Size") : (isVi ? "Khối lượng" : "Volume")} ${dockVolumeSummary.formatted}`,
                    isPropr && dockPositionsValue > 0
                      ? `${isVi ? "Giá trị vị thế" : "Position Value"} $${dockPositionsValue.toLocaleString("en-US", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}`
                      : null,
                    dockPositionsEquityPct !== null
                      ? `${dockPositionsEquityPct >= 0 ? "+" : ""}${dockPositionsEquityPct.toFixed(2)}% ${isVi ? "tài khoản" : "equity"}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  className="inline-flex h-5 items-center gap-1 px-2 font-mono text-[11px] leading-none font-semibold tabular-nums shrink-0"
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
                    <span className="hidden lg:inline text-[9.5px] leading-none font-medium opacity-80">
                      ({dockPositionsEquityPct >= 0 ? "+" : ""}
                      {dockPositionsEquityPct.toFixed(2)}%)
                    </span>
                  )}
                </Badge>

                <div
                  aria-hidden="true"
                  className="hidden lg:block h-3 w-px bg-border/55 shrink-0"
                />
                <span className={cn("hidden lg:inline-flex h-5 items-center gap-1.5 rounded-md px-2 text-[10.5px] leading-none font-mono tabular-nums shrink-0 whitespace-nowrap", FROSTED_PANEL_SUBCARD)}>
                  {(longCount > 0 || shortCount > 0) && (
                    <>
                      <span className="inline-flex items-center gap-1 font-sans leading-none">
                        {longCount > 0 && (
                          <span className="text-bull font-semibold">
                            {longCount} {isVi ? "Mua" : "Long"}
                          </span>
                        )}
                        {longCount > 0 && shortCount > 0 && (
                          <span className="text-muted-foreground/45">/</span>
                        )}
                        {shortCount > 0 && (
                          <span className="text-bear font-semibold">
                            {shortCount} {isVi ? "Bán" : "Short"}
                          </span>
                        )}
                      </span>
                      <span className="text-muted-foreground/45" aria-hidden="true">·</span>
                    </>
                  )}
                  <span className="font-medium leading-none text-foreground/90">{dockVolumeSummary.formatted}</span>
                </span>

                {isPropr && dockPositionsValue > 0 && (
                  <>
                    <div
                      aria-hidden="true"
                      className="hidden md:block h-3 w-px bg-border/55 shrink-0"
                    />
                    <span
                      data-slot="dock-propr-position-value"
                      className="hidden md:inline-flex h-5 items-center gap-1.5 text-[10.5px] leading-none font-mono tabular-nums text-muted-foreground shrink-0 whitespace-nowrap"
                      title={isVi ? "Tổng giá trị vị thế Propr đang mở" : "Total open Propr position value"}
                    >
                      <span className="font-sans text-[10px] leading-none text-muted-foreground/80">
                        {isVi ? "Giá trị vị thế:" : "Position Value:"}
                      </span>
                      <span className="inline-flex items-center font-semibold leading-none text-foreground">
                        <RollingNumber
                          value={dockPositionsValue}
                          format={{
                            style: "currency",
                            currency: "USD",
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          }}
                          duration={280}
                        />
                      </span>
                    </span>
                  </>
                )}

                {isHeightLocked && (
                  <span
                    data-slot="dock-height-lock-indicator"
                    title={
                      isVi
                        ? "Khoá chiều cao theo lệnh đang mở để không cần cuộn dọc"
                        : "Dock height locked to open trades"
                    }
                    className="hidden sm:inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-micro font-medium text-primary/85 bg-primary/10 border border-primary/25 shrink-0"
                  >
                    <LockIcon className="size-2.5 shrink-0" aria-hidden="true" />
                  </span>
                )}
              </div>
            )}

            {!isChartMaximized && activeTab === "orders" && (filteredOpenOrders.length > 0 || orderCancelError || isHeightLocked) && (
              <div className="hidden sm:flex items-center gap-2 min-w-0 shrink-0">
                <div className="h-3.5 w-px bg-border/60 shrink-0" aria-hidden="true" />
                {filteredOpenOrders.length > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-border/55 bg-background/45 px-2 py-0.5 font-mono text-[10.5px] tabular-nums text-muted-foreground shrink-0 whitespace-nowrap">
                    <span>
                      Limit <strong className="text-foreground font-semibold">{openOrdersLimitCount}</strong>
                    </span>
                    <span className="text-muted-foreground/45" aria-hidden="true">·</span>
                    <span>
                      TP/SL <strong className="text-foreground font-semibold">{openOrdersConditionalCount}</strong>
                    </span>
                  </span>
                )}
                {isHeightLocked && (
                  <span
                    data-slot="dock-height-lock-indicator"
                    title={
                      isVi
                        ? "Khoá chiều cao theo lệnh chờ để không cần cuộn dọc"
                        : "Dock height locked to open orders"
                    }
                    className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-micro font-medium text-primary/85 bg-primary/10 border border-primary/25 shrink-0"
                  >
                    <LockIcon className="size-2.5 shrink-0" aria-hidden="true" />
                  </span>
                )}
                {orderCancelError && (
                  <span className="text-bear text-[10.5px] font-medium truncate max-w-[180px]">
                    {orderCancelError}
                  </span>
                )}
              </div>
            )}

            {!isChartMaximized && activeTab === "history" && (filteredHistory.length > 0 || historyOutcomeFilter !== "all") && (
              <div className="hidden sm:flex items-center gap-2 shrink-0 whitespace-nowrap">
                <div className="h-3.5 w-px bg-border/60 shrink-0" aria-hidden="true" />
                {historyOutcomeFilter !== "all" && (
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() => setHistoryOutcomeFilter("all")}
                    title={isVi ? "Xóa lọc kết quả" : "Clear outcome filter"}
                    className={cn(
                      "h-5 px-1.5 gap-1 text-micro font-semibold rounded-[5px]",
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
                  <>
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
                    <span className="hidden lg:inline-flex h-5 items-center gap-1 font-mono text-[10.5px] leading-none tabular-nums text-muted-foreground">
                      <span className="font-sans text-[10px] leading-none text-muted-foreground/80">
                        {isVi ? "Thắng" : "Win Rate"}
                      </span>
                      <span className={cn("font-semibold leading-none", dockHistoryWinRate >= 50 ? "text-bull" : "text-foreground")}>
                        {dockHistoryWinRate.toFixed(1)}%
                      </span>
                    </span>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Right: Expandable Search (open only), Quick View Toggle, Display/Filters Popover & Collapse/Expand */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {!isChartMaximized && activeTab !== "news" && (
              <Button
                data-slot="dock-view-mode-toggle"
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() =>
                  handleViewModeChange(positionsViewMode === "deck" ? "table" : "deck")
                }
                aria-pressed={positionsViewMode === "table"}
                className={cn(
                  "hidden sm:inline-flex size-7 pointer-fine:size-5 rounded-[6px] text-muted-foreground hover:not-disabled:text-foreground active:scale-[0.92] transition-[transform,color,background-color,border-color] duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/50",
                  positionsViewMode === "table" && "bg-muted/70 text-foreground",
                )}
                title={
                  positionsViewMode === "deck"
                    ? isVi
                      ? "Chuyển sang dạng Bảng"
                      : "Switch to Table view"
                    : isVi
                      ? "Chuyển sang dạng Deck"
                      : "Switch to Deck view"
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
              >
                <IconMorph
                  active={positionsViewMode === "table"}
                  iconOn={<Rows3Icon className="size-3.5" />}
                  iconOff={<Table2Icon className="size-3.5" />}
                />
              </Button>
            )}
            {/* Desktop Collapsible Search (only shown when dock is expanded) */}
            {!isChartMaximized && (showDesktopSearch ? (
              <Input.Group
                size="sm"
                className={cn(
                  "hidden sm:flex w-36 md:w-44 h-7 pointer-fine:h-5 rounded-[6px]",
                  FROSTED_PANEL_SUBCARD,
                )}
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
            ))}

            {/* Unified Display, View Mode & Overlays Popover */}
            <Popover>
              <PopoverTrigger
                render={
                  <Button
                    data-slot="dock-display-trigger"
                    variant="ghost"
                    size="icon-xs"
                    className={cn(
                      "relative text-muted-foreground hover:not-disabled:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/60 touch-manipulation",
                      isChartMaximized
                        ? "size-6 min-h-0 min-w-0 rounded-lg hover:not-disabled:bg-accent/70 dark:hover:not-disabled:bg-white/[0.06]"
                        : `size-7 pointer-fine:size-5 ${PHONE_CHROME_SIZE_SM} rounded-[6px]`,
                    )}
                    title={isVi ? "Hiển thị, chế độ xem & bộ lọc" : "Display, layout & filters"}
                    aria-label={isVi ? "Hiển thị, chế độ xem & bộ lọc" : "Display, layout & filters"}
                  >
                    <SlidersHorizontalIcon className="size-3.5" />
                    {historyOutcomeFilter !== "all" && (
                      <span
                        aria-hidden="true"
                        className="absolute top-1 right-1 pointer-fine:top-0.5 pointer-fine:right-0.5 size-1.5 rounded-full bg-primary"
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

                {/* Positions, Orders & History Layout Switcher */}
                {(activeTab === "positions" || activeTab === "orders" || activeTab === "history") && (
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-border-subtle">
                    <span className="text-[11px] font-semibold text-foreground">
                      {activeTab === "orders"
                        ? isVi
                          ? "Chế độ lệnh chờ"
                          : "Orders View"
                        : activeTab === "history"
                          ? isVi
                            ? "Chế độ lịch sử"
                            : "History View"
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

            {isChartMaximized && (
              <div
                aria-hidden="true"
                className="hidden sm:block h-3.5 w-px bg-border/55 dark:bg-white/[0.09] shrink-0"
              />
            )}

            {/* Collapse / Expand Toggle */}
            <Button
              data-slot="dock-toggle"
              variant="ghost"
              size={isChartMaximized ? "xs" : "icon-xs"}
              aria-expanded={!isChartMaximized}
              onClick={onToggleMaximizeChart}
              className={cn(
                "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/60 touch-manipulation transition-[color,background-color,border-color] duration-150",
                isChartMaximized
                  ? cn(
                      "h-6 min-h-0 w-6 min-w-6 sm:w-auto sm:px-2 gap-1.5 rounded-lg text-[11px] font-medium hover:not-disabled:border-primary/45 hover:not-disabled:bg-primary/10 hover:not-disabled:text-primary",
                      FROSTED_PANEL_CHIP,
                    )
                  : `size-7 pointer-fine:size-5 ${PHONE_CHROME_SIZE_SM} rounded-[6px] text-muted-foreground hover:not-disabled:text-foreground`,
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
              <ToggleChevron open={!isChartMaximized} direction="up" className="size-3.5 shrink-0" />
              {isChartMaximized && (
                <>
                  <span className="hidden sm:inline leading-none">
                    {isVi ? "Mở dock" : "Expand"}
                  </span>
                  <kbd className="hidden md:inline-flex items-center rounded bg-foreground/[0.06] dark:bg-white/[0.08] px-1 py-0.5 font-mono text-micro leading-none text-muted-foreground/85">
                    ⌘M
                  </kbd>
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Mobile-only Compact Telemetry Strip */}
        <CollapsibleContent
          open={!isChartMaximized}
          className="sm:hidden"
          innerClassName={cn(
            "flex items-center justify-between gap-2 px-2.5 py-0.5 min-h-[26px] border-t border-border-subtle dark:border-white/[0.08] text-[10.5px] text-muted-foreground",
            FROSTED_PANEL_CHROME,
          )}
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
                        {longCount > 0 && (
                          <span className="text-bull">
                            {longCount} {isVi ? "Mua" : "Long"}
                          </span>
                        )}
                        {longCount > 0 && shortCount > 0 && " · "}
                        {shortCount > 0 && (
                          <span className="text-bear">
                            {shortCount} {isVi ? "Bán" : "Short"}
                          </span>
                        )}
                      </span>
                      <span className="text-muted-foreground/50">·</span>
                    </span>
                  )}
                  {filteredPositions.length === 0 ? (
                    <span className="text-muted-foreground">
                      {isVi ? "0 vị thế đang mở" : "0 open positions"}
                    </span>
                  ) : (
                    <span>
                      <span className="font-mono tabular-nums">{dockVolumeSummary.formatted}</span>
                    </span>
                  )}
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
                      className={cn(
                        "size-7 rounded-md active:scale-[0.92] transition-[transform,color,background-color,border-color] duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/50",
                        positionsViewMode === "table" ? FROSTED_PANEL_CHIP_ACTIVE : FROSTED_PANEL_CHIP,
                      )}
                    >
                      <IconMorph
                        active={positionsViewMode === "table"}
                        iconOn={<Rows3Icon className="size-3.5" />}
                        iconOff={<Table2Icon className="size-3.5" />}
                      />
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
                    className="h-5 px-1.5 font-mono text-[10.5px] font-semibold tabular-nums shrink-0"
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
                <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] tabular-nums min-w-0 truncate">
                  <span>
                    {isVi ? "Limit" : "Limit"} {openOrdersLimitCount}
                  </span>
                  <span className="text-muted-foreground/50">·</span>
                  <span>
                    {isVi ? "TP / SL" : "TP / SL"} {openOrdersConditionalCount}
                  </span>
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  {filteredOpenOrders.length > 0 && (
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
                      className={cn(
                        "size-7 rounded-md active:scale-[0.92] transition-[transform,color,background-color,border-color] duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/50",
                        positionsViewMode === "table" ? FROSTED_PANEL_CHIP_ACTIVE : FROSTED_PANEL_CHIP,
                      )}
                    >
                      <IconMorph
                        active={positionsViewMode === "table"}
                        iconOn={<Rows3Icon className="size-3.5" />}
                        iconOff={<Table2Icon className="size-3.5" />}
                      />
                    </Button>
                  )}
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
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-1.5 min-w-0">
                  <ButtonGroup
                    aria-label={isVi ? "Lọc kết quả lệnh" : "Outcome filter"}
                    className={cn("h-6 p-0.5 rounded-md shrink-0", FROSTED_PANEL_SUBCARD)}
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
                        <Button
                          key={opt.id}
                          type="button"
                          variant="ghost"
                          size="xs"
                          aria-pressed={active}
                          onClick={() => setHistoryOutcomeFilter(opt.id)}
                          className={cn(
                            "h-full px-1.5 text-micro font-medium rounded-[4px]!",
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
                    {isVi ? "Tỷ lệ thắng" : "Win Rate"}{" "}
                    <span className="font-semibold text-bull">{dockHistoryWinRate.toFixed(1)}%</span>
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {filteredHistory.length > 0 && (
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
                      className={cn(
                        "size-7 rounded-md active:scale-[0.92] transition-[transform,color,background-color,border-color] duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/50",
                        positionsViewMode === "table" ? FROSTED_PANEL_CHIP_ACTIVE : FROSTED_PANEL_CHIP,
                      )}
                    >
                      <IconMorph
                        active={positionsViewMode === "table"}
                        iconOn={<Rows3Icon className="size-3.5" />}
                        iconOff={<Table2Icon className="size-3.5" />}
                      />
                    </Button>
                  )}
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
          innerClassName={cn(
            "flex items-center gap-1.5 px-2.5 py-1.5 border-t border-border-subtle/70 dark:border-white/[0.08]",
            FROSTED_PANEL_CHROME,
          )}
        >
            <Input.Group
              size="sm"
              className={cn("flex-1 h-8 rounded-lg", FROSTED_PANEL_SUBCARD)}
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
            ref={dockBodyRef}
            data-slot="dock-body"
            data-phase={dockDoor.phase}
            onTransitionEnd={dockDoor.onTransitionEnd}
            aria-hidden={dockDoor.phase === "closed" || undefined}
            inert={dockDoor.phase === "closed" ? true : undefined}
            className={cn(
              "flex flex-col h-full w-full overflow-hidden [contain:layout_style_paint] transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
              isBodyVisible
                ? "translate-y-0 opacity-100"
                : "translate-y-2 opacity-0 pointer-events-none",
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
                disableInnerScroll={disableInnerScroll}
              />
            </div>
          )}

          {activeTab === "orders" && (() => {
            const renderOrderSpectrumCard = (ord: ProprOrder, keyPrefix: "m" | "d") => {
              const displaySym = toChartermDisplaySymbol(ord.asset, ord.base);
              const assetMeta = resolveProprAsset(ord.asset || displaySym);
              const dec = assetMeta.priceDecimals;
              const isBuyOrd = ord.side === "buy";
              const targetPxRaw = ord.triggerPrice ?? ord.price;
              const targetPxNum = toFiniteNumber(targetPxRaw, 0);
              const qtyNum = Math.abs(toFiniteNumber(ord.quantity, 0));
              const filledNum = Math.max(0, toFiniteNumber(ord.cumulativeQuantity, 0));
              const hasPartial = filledNum > 0;
              const orderValueUsd =
                targetPxNum > 0
                  ? resolveProprPositionValue({ quantity: qtyNum, markPrice: targetPxNum })
                  : 0;

              const liveMarkFromMap =
                proprMarks?.[ord.asset] ?? proprMarks?.[ord.base] ?? 0;
              const liveMarkFromPos =
                positions.find((p) => p.symbol === displaySym)?.currentPrice ?? 0;
              const markPxNum =
                liveMarkFromMap > 0
                  ? liveMarkFromMap
                  : liveMarkFromPos > 0
                    ? liveMarkFromPos
                    : 0;

              const isStopLoss = ord.type.includes("stop");
              const isTakeProfit = ord.type.includes("take_profit");
              const isTriggerType = isStopLoss || isTakeProfit;
              const isTpSlOrder = Boolean(ord.reduceOnly && isTriggerType);
              const matchingPos = isTpSlOrder
                ? positions.find((p) => p.symbol === displaySym)
                : undefined;

              const hasDistance = markPxNum > 0 && targetPxNum > 0;
              const diffPrice = hasDistance ? targetPxNum - markPxNum : 0;
              const diffPct = hasDistance ? (diffPrice / markPxNum) * 100 : 0;
              const absDiffPrice = Math.abs(diffPrice);

              const hasLinkedEntry = Boolean(
                matchingPos &&
                  matchingPos.openPrice > 0 &&
                  hasDistance &&
                  Math.abs(targetPxNum - matchingPos.openPrice) > 1e-9,
              );
              const linkedProgressPct =
                hasLinkedEntry && matchingPos
                  ? ((markPxNum - matchingPos.openPrice) /
                      (targetPxNum - matchingPos.openPrice)) *
                    100
                  : 0;

              const trackFillPct = hasLinkedEntry
                ? Math.max(0, Math.min(100, linkedProgressPct))
                : hasDistance
                  ? Math.max(6, Math.min(96, 100 / (1 + Math.abs(diffPct) * 2.2)))
                  : hasPartial && qtyNum > 0
                    ? Math.max(8, Math.min(100, (filledNum / qtyNum) * 100))
                    : 24;
              const dotPosPct = Math.max(2, Math.min(98, trackFillPct));

              const estOutcomeUsd = (() => {
                if (!isTpSlOrder || !matchingPos || matchingPos.openPrice <= 0 || targetPxNum <= 0) {
                  return null;
                }
                const { estSlPnl, estTpPnl } = computeEstimatedSlTpPnl({
                  type: matchingPos.type,
                  openPrice: matchingPos.openPrice,
                  volume: qtyNum,
                  sl: isStopLoss ? targetPxNum : 0,
                  tp: isTakeProfit ? targetPxNum : 0,
                });
                return isStopLoss ? estSlPnl : estTpPnl;
              })();

              const railStripeColor = isStopLoss
                ? "bg-bear"
                : isTakeProfit
                  ? "bg-bull"
                  : isBuyOrd
                    ? "bg-bull"
                    : "bg-bear";

              const barFillColor = isStopLoss
                ? hasLinkedEntry && linkedProgressPct <= 0
                  ? "bg-muted-foreground/45"
                  : "bg-bear/80"
                : isTakeProfit
                  ? "bg-bull/80"
                  : "bg-primary/80";

              const dotColor = isStopLoss
                ? hasLinkedEntry && linkedProgressPct <= 0
                  ? "bg-muted-foreground"
                  : "bg-bear"
                : isTakeProfit
                  ? "bg-bull"
                  : "bg-primary";

              const formattedTargetPx =
                targetPxNum > 0
                  ? `$${targetPxNum.toFixed(dec)}`
                  : targetPxRaw
                    ? `$${targetPxRaw}`
                    : isVi
                      ? "Thị trường"
                      : "Market";

              const closedPositionSide =
                ord.positionSide === "short" || ord.positionSide === "long"
                  ? ord.positionSide
                  : isBuyOrd
                    ? "short"
                    : "long";

              const kindLabel = formatOrderKindLabel(ord.type, isVi);
              const tifLabel = formatTimeInForceLabel(ord.timeInForce, isVi);
              const createdStr = ord.createdAt
                ? formatToLocalDateTime(ord.createdAt, false, serverOffsetHours)
                : "—";

              return (
                <article
                  key={`${keyPrefix}-ord-${ord.orderId}`}
                  data-slot={keyPrefix === "d" ? "order-deck-row" : undefined}
                  onClick={() => onSelectSymbol(displaySym)}
                  className={cn(
                    "group relative shrink-0 overflow-hidden rounded-xl p-2 sm:p-2.5 transition-[background-color,border-color,box-shadow] duration-150 cursor-pointer shadow-[inset_0_1px_0_rgb(255_255_255/0.35)] dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.07)]",
                    "flex flex-col gap-1.5 xl:grid xl:grid-cols-[minmax(220px,265px)_minmax(300px,1fr)_minmax(245px,285px)] xl:items-stretch xl:gap-2.5",
                    FROSTED_PANEL_CARD_INTERACTIVE,
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute inset-y-2 left-0 w-[3px] rounded-r-full opacity-85 group-hover:opacity-100 transition-opacity",
                      railStripeColor,
                    )}
                  />

                  {/* Mobile / Tablet Balanced Layout (< xl) — matches Position card height & rhythm */}
                  <div className="xl:hidden pl-1.5 min-h-[172px] flex flex-col justify-between gap-2 min-w-0">
                    {/* Row 1: Identity + Hero Outcome/Target */}
                    <div className="flex items-start justify-between gap-2 pb-1.5 border-b border-border/40 dark:border-white/[0.08] min-w-0">
                      <div className="flex flex-col gap-1 min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectSymbol(displaySym);
                            }}
                            className="font-mono text-sm font-bold tracking-tight text-foreground hover:text-primary transition-colors cursor-pointer"
                          >
                            {displaySym}
                          </button>
                          <DirectionBadge
                            type={isBuyOrd ? (isVi ? "MUA" : "BUY") : isVi ? "BÁN" : "SELL"}
                            variant="outline"
                            size="sm"
                          />
                          <VolumeDisplay
                            volume={qtyNum}
                            unit={ord.base}
                            size="xs"
                            className="font-semibold text-foreground"
                          />
                          {ord.reduceOnly && (
                            <Badge variant="outline" size="sm" className="h-4.5 px-1.5 text-[10px] font-medium">
                              {isVi ? "Giảm VT" : "Reduce"}
                            </Badge>
                          )}
                        </div>
                        <span className="text-[11px] font-semibold text-foreground/85 leading-none">
                          {kindLabel}
                        </span>
                      </div>

                      <div className="flex flex-col items-end gap-0.5 shrink-0 text-right">
                        <span
                          className={cn(
                            "font-mono text-sm font-bold tabular-nums leading-tight",
                            estOutcomeUsd !== null
                              ? estOutcomeUsd >= 0
                                ? "text-bull"
                                : "text-bear"
                              : "text-foreground",
                          )}
                        >
                          {estOutcomeUsd !== null ? formatEstimatedPnlUsd(estOutcomeUsd) : formattedTargetPx}
                        </span>
                        <span className="text-[10.5px] font-mono text-muted-foreground leading-none tabular-nums">
                          {estOutcomeUsd !== null
                            ? isStopLoss
                              ? isVi ? "Lỗ dự kiến" : "Est. Loss"
                              : isVi ? "Lãi dự kiến" : "Est. Profit"
                            : isTriggerType
                              ? isVi ? "Chờ kích hoạt" : "Waiting trigger"
                              : isVi ? "Chờ khớp Limit" : "Pending fill"}
                        </span>
                      </div>
                    </div>

                    {/* Row 2: Distance Readout + Progress Track */}
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2 text-[11px] leading-none min-w-0">
                        <span className="text-muted-foreground font-sans">
                          {hasPartial
                            ? `${isVi ? "Đã khớp" : "Filled"} ${formatProprQuantity(filledNum)}/${formatProprQuantity(qtyNum)}`
                            : isTriggerType
                              ? isVi ? "Tiến độ kích hoạt" : "Trigger distance"
                              : isVi ? "Khoảng cách Limit" : "Limit distance"}
                        </span>
                        <span className="font-mono font-semibold tabular-nums text-foreground/90 shrink-0">
                          {hasDistance
                            ? hasLinkedEntry
                              ? isStopLoss
                                ? `${absDiffPrice.toFixed(dec)} pts`
                                : `${linkedProgressPct >= 0 ? `${Math.round(Math.min(100, linkedProgressPct))}% · ` : ""}${absDiffPrice.toFixed(dec)} pts`
                              : `${diffPrice >= 0 ? "+" : ""}${diffPrice.toFixed(dec)} (${diffPct >= 0 ? "+" : ""}${diffPct.toFixed(2)}%)`
                            : isVi ? "Đang chờ" : "Waiting"}
                        </span>
                      </div>

                      <div className="relative w-full h-2.5 flex items-center" aria-hidden="true">
                        <div className="relative w-full h-[5px] rounded-full overflow-hidden border border-border/45 bg-card">
                          <div
                            className={cn(
                              "absolute inset-y-0 left-0 rounded-full transition-[width] duration-300",
                              barFillColor,
                            )}
                            style={{ width: `${trackFillPct}%` }}
                          />
                        </div>
                        <span
                          className={cn(
                            "absolute -translate-x-1/2 size-2.5 rounded-full border-2 border-card",
                            dotColor,
                          )}
                          style={{ left: `${dotPosPct}%` }}
                        />
                      </div>
                    </div>

                    {/* Row 3: 2x2 Metrics Grid (matches Position card) */}
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] font-mono tabular-nums leading-tight">
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <span className="font-sans text-muted-foreground">
                          {isTriggerType ? (isVi ? "Kích hoạt" : "Trigger Price") : "Limit Price"}
                        </span>
                        <strong className="text-foreground">{formattedTargetPx}</strong>
                      </div>
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <span className="font-sans text-muted-foreground">
                          {isVi ? "Giá TT" : "Current Mark"}
                        </span>
                        <strong className="text-foreground">
                          {markPxNum > 0 ? `$${markPxNum.toFixed(dec)}` : "—"}
                        </strong>
                      </div>
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <span className="font-sans text-muted-foreground">
                          {isVi ? "Giá trị lệnh" : "Order Value"}
                        </span>
                        <strong className="text-foreground">
                          {orderValueUsd > 0
                            ? `$${orderValueUsd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                            : "—"}
                        </strong>
                      </div>
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <span className="font-sans text-muted-foreground">
                          {isVi ? "Hiệu lực" : "TIF"}
                        </span>
                        <strong className="text-foreground">{ord.timeInForce || "GTC"}</strong>
                      </div>
                    </div>

                    {/* Row 4: Timestamp + Balanced Action Button */}
                    <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-border/40">
                      <span className="text-[10.5px] font-mono text-muted-foreground tabular-nums truncate">
                        {createdStr}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        disabled={cancellingOrderId === ord.orderId || !proprAccountId}
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleCancelProprOrder(ord.orderId);
                        }}
                        className="h-7 min-w-[116px] px-3 gap-1.5 text-[11px] font-semibold border-bear/35 bg-bear/10 text-bear hover:not-disabled:bg-bear/20 hover:not-disabled:border-bear/60 shrink-0"
                      >
                        <Trash2Icon className="size-3" />
                        <span>{isVi ? "Hủy lệnh" : "Cancel Order"}</span>
                      </Button>
                    </div>
                  </div>

                  {/* Module 1 (Left): Identity + Order Value (Desktop xl+) */}
                  <div className="hidden xl:flex pl-1.5 lg:order-1 flex-col justify-between gap-2.5 min-w-0 xl:pr-3.5 xl:border-r xl:border-border/45">
                    <div className="flex flex-col gap-1.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap min-w-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectSymbol(displaySym);
                          }}
                          className="font-mono text-[13.5px] font-bold tracking-tight text-foreground hover:text-primary transition-colors cursor-pointer"
                        >
                          {displaySym}
                        </button>
                        <DirectionBadge
                          type={isBuyOrd ? (isVi ? "MUA" : "BUY") : isVi ? "BÁN" : "SELL"}
                          size="xs"
                        />
                        {ord.reduceOnly && (
                          <Badge variant="outline" size="sm" className="h-5 px-1.5 text-[10px] font-medium">
                            {isVi
                              ? closedPositionSide === "short"
                                ? "Chỉ giảm vị thế (Đóng Bán)"
                                : "Chỉ giảm vị thế (Đóng Mua)"
                              : closedPositionSide === "short"
                                ? "Reduce Only (Close Short)"
                                : "Reduce Only (Close Long)"}
                          </Badge>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap text-[11px] font-mono tabular-nums text-muted-foreground">
                        <span className="font-sans">{isVi ? "Khối lượng:" : "Size:"}</span>
                        <VolumeDisplay
                          volume={qtyNum}
                          unit={ord.base}
                          size="xs"
                          className="font-semibold text-foreground"
                        />
                        {hasPartial && (
                          <span className="font-sans font-medium text-primary">
                            ({isVi ? "Đã khớp" : "Filled"} {formatProprQuantity(filledNum)})
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="rounded-lg border border-border/50 bg-muted/35 px-2.5 py-2 flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums leading-none">
                      <span className="font-sans text-muted-foreground">
                        {isVi ? "Giá trị lệnh" : "Order Value"}
                      </span>
                      <span className="font-semibold text-foreground">
                        {orderValueUsd > 0 ? (
                          <RollingNumber
                            value={orderValueUsd}
                            format={{
                              style: "currency",
                              currency: "USD",
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            }}
                            duration={260}
                          />
                        ) : (
                          "—"
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Module 2 (Center): Trigger/Limit vs Live Market Distance Spectrum (Desktop xl+) */}
                  <div className="hidden xl:flex min-w-0 lg:col-span-2 lg:order-3 xl:col-span-1 xl:order-2 rounded-lg border border-border/45 bg-muted/30 px-3.5 py-2.5 flex-col justify-between gap-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-foreground">{kindLabel}</span>
                      <span className="font-mono tabular-nums text-muted-foreground">
                        {hasDistance ? (
                          hasLinkedEntry ? (
                            isStopLoss ? (
                              linkedProgressPct <= 0 ? (
                                <span className="text-muted-foreground">
                                  <span className="font-sans">
                                    {isVi ? "Vùng an toàn · Cách " : "Safe buffer · "}
                                  </span>
                                  <strong className="text-foreground">
                                    {absDiffPrice.toFixed(dec)} {isVi ? "điểm" : "points"}
                                  </strong>
                                </span>
                              ) : (
                                <span className="text-bear">
                                  <strong className="font-semibold">
                                    {Math.round(Math.min(100, linkedProgressPct))}%
                                  </strong>{" "}
                                  <span className="font-sans">
                                    {isVi ? "tới Cắt lỗ · Còn" : "to Stop Loss ·"}{" "}
                                    {absDiffPrice.toFixed(dec)} {isVi ? "điểm" : "points"}
                                  </span>
                                </span>
                              )
                            ) : (
                              <span className={linkedProgressPct >= 0 ? "text-bull" : "text-muted-foreground"}>
                                {linkedProgressPct >= 0 ? (
                                  <>
                                    <strong className="font-semibold">
                                      {Math.round(Math.min(100, linkedProgressPct))}%
                                    </strong>{" "}
                                    <span className="font-sans">
                                      {isVi ? "tới Chốt lời · Còn" : "to Take Profit ·"}{" "}
                                      {absDiffPrice.toFixed(dec)} {isVi ? "điểm" : "points"}
                                    </span>
                                  </>
                                ) : (
                                  <span className="font-sans">
                                    {isVi ? "Cách Chốt lời " : "Away from target · "}
                                    <strong className="font-mono text-foreground">
                                      {absDiffPrice.toFixed(dec)} {isVi ? "điểm" : "points"}
                                    </strong>
                                  </span>
                                )}
                              </span>
                            )
                          ) : (
                            <>
                              <span className="font-sans">
                                {isVi ? "Cách giá hiện tại:" : "From current price:"}
                              </span>{" "}
                              <strong className="text-foreground">
                                {diffPrice >= 0 ? "+" : ""}
                                {diffPrice.toFixed(dec)} {isVi ? "điểm" : "points"} ({diffPct >= 0 ? "+" : ""}
                                {diffPct.toFixed(2)}%)
                              </strong>
                            </>
                          )
                        ) : (
                          <span className="font-sans">
                            {hasPartial
                              ? `${isVi ? "Đã khớp" : "Filled"} ${formatProprQuantity(filledNum)} / ${formatProprQuantity(qtyNum)} ${ord.base}`
                              : isTriggerType
                                ? isVi
                                  ? "Đang chờ kích hoạt"
                                  : "Waiting for trigger"
                                : isVi
                                  ? "Chờ khớp lệnh Limit"
                                  : "Waiting for Limit fill"}
                          </span>
                        )}
                      </span>
                    </div>

                    <div className="relative w-full h-2.5 flex items-center" aria-hidden="true">
                      <div className="relative w-full h-[5px] rounded-full overflow-hidden border border-border/45 bg-card">
                        <div
                          className={cn(
                            "absolute inset-y-0 left-0 rounded-full transition-[width] duration-300",
                            barFillColor,
                          )}
                          style={{ width: `${trackFillPct}%` }}
                        />
                      </div>
                      <span
                        className={cn(
                          "absolute -translate-x-1/2 size-2.5 rounded-full border-2 border-card",
                          dotColor,
                        )}
                        style={{ left: `${dotPosPct}%` }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10.5px] tabular-nums text-muted-foreground leading-none">
                      <span>
                        <span className="font-sans">
                          {isTriggerType
                            ? isVi
                              ? "Giá kích hoạt:"
                              : "Trigger Price:"
                            : isVi
                              ? "Giá đặt Limit:"
                              : "Limit Price:"}
                        </span>{" "}
                        <strong className="text-foreground">{formattedTargetPx}</strong>
                      </span>
                      {markPxNum > 0 && (
                        <span>
                          <span className="font-sans">{isVi ? "Giá thị trường:" : "Current Mark:"}</span>{" "}
                          <strong className="text-foreground">${markPxNum.toFixed(dec)}</strong>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Module 3 (Right): Estimated Outcome / Target Price + TIF + Cancel Action (Desktop xl+) */}
                  <div className="hidden xl:flex min-w-0 lg:order-2 xl:order-3 flex-col justify-between gap-2.5 xl:pl-3.5 xl:border-l xl:border-border/45">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-col gap-0.5 min-w-0">
                        {estOutcomeUsd !== null ? (
                          <>
                            <span className="text-[10.5px] text-muted-foreground leading-none">
                              {isStopLoss
                                ? isVi
                                  ? "Lỗ dự kiến nếu cắt lỗ"
                                  : "Estimated Loss at Stop"
                                : isVi
                                  ? "Lãi dự kiến nếu chốt lời"
                                  : "Estimated Profit at Target"}
                            </span>
                            <span
                              className={cn(
                                "font-mono text-sm font-bold tabular-nums leading-tight",
                                estOutcomeUsd >= 0 ? "text-bull" : "text-bear",
                              )}
                            >
                              {formatEstimatedPnlUsd(estOutcomeUsd)}
                            </span>
                            <span className="text-[10.5px] text-muted-foreground leading-none">
                              {isVi ? "Đang chờ kích hoạt" : "Waiting for trigger"}
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="font-mono text-sm font-bold text-foreground tabular-nums leading-tight">
                              {formattedTargetPx}
                            </span>
                            <span
                              className={cn(
                                "text-[10.5px] leading-none",
                                hasPartial ? "text-primary font-medium" : "text-muted-foreground",
                              )}
                            >
                              {hasPartial
                                ? `${isVi ? "Đã khớp" : "Filled"} ${formatProprQuantity(filledNum)} / ${formatProprQuantity(qtyNum)} ${ord.base}`
                                : isTriggerType
                                  ? isVi
                                    ? "Đang chờ kích hoạt"
                                    : "Waiting for trigger"
                                  : isVi
                                    ? "Chờ khớp lệnh Limit"
                                    : "Waiting for Limit fill"}
                            </span>
                          </>
                        )}
                      </div>
                      <span className="font-mono text-micro text-muted-foreground tabular-nums text-right shrink-0">
                        {createdStr}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-border/45 flex-wrap">
                      <span className="text-[10.5px] text-muted-foreground truncate">
                        {tifLabel}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        disabled={cancellingOrderId === ord.orderId || !proprAccountId}
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleCancelProprOrder(ord.orderId);
                        }}
                        className="h-6 px-2 gap-1 text-[10.5px] font-semibold border-bear/35 bg-bear/10 text-bear hover:not-disabled:bg-bear/20 hover:not-disabled:border-bear/60 shrink-0 ml-auto"
                      >
                        <Trash2Icon className="size-3" />
                        <span>{isVi ? "Hủy lệnh" : "Cancel Order"}</span>
                      </Button>
                    </div>
                  </div>
                </article>
              );
            };

            return (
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

              {/* Responsive Order Spectrum Deck vs Compact Table (all viewports) */}
              <DockViewTransition viewKey={positionsViewMode}>
                {positionsViewMode === "deck" ? (
                  <div
                    data-slot="orders-execution-deck"
                    className="flex flex-1 min-h-0 flex-col overflow-hidden"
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
                      <div
                        role="region"
                        aria-label={isVi ? "Lệnh chờ đang mở" : "Open orders"}
                        tabIndex={0}
                        className={cn(
                          "flex-1 min-h-0 overscroll-contain scrollbar-thin p-1 sm:p-1.5 overflow-y-auto",
                        )}
                      >
                        <div data-dock-measure="true" className="flex flex-col gap-1">
                          {filteredOpenOrders.map((ord) => renderOrderSpectrumCard(ord, "d"))}
                        </div>
                      </div>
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
                    containerClassName="flex flex-1 min-h-0 border-0 rounded-none bg-transparent"
                  />
                )}
              </DockViewTransition>
            </div>
            );
          })()}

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
                  viewMode={positionsViewMode}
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
                    <span className="font-mono tabular-nums text-micro text-muted-foreground/75">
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
                          className={cn(
                            "rounded-xl overflow-hidden flex items-stretch shadow-[inset_0_1px_0_rgb(255_255_255/0.35)] dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.07)]",
                            FROSTED_PANEL_CARD,
                          )}
                        >
                          <div className={cn("min-w-[84px] sm:min-w-[96px] shrink-0 border-r border-border/40 dark:border-white/[0.08] px-2 py-2 flex flex-col items-start justify-center gap-1", FROSTED_PANEL_CHROME)}>
                            <span className="font-mono tabular-nums text-[11px] font-semibold text-foreground/90 leading-none whitespace-nowrap">
                              {slot.time}
                            </span>
                            {isUpcoming && minutesUntil !== null && (
                              <DurationFlow
                                totalMinutes={minutesUntil}
                                locale={locale}
                                prefix={isVi ? "Còn " : "in "}
                                className="px-1 py-0.5 rounded-[4px] border border-primary/25 bg-primary/10 font-mono tabular-nums text-micro font-semibold text-primary leading-none"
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
                                      className="text-micro font-mono font-bold uppercase shrink-0"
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
