"use client";

import { DockDesktopTelemetry } from "./dock-desktop-telemetry";
import { DockDisplayMenu } from "./dock-display-menu";
import { DockMobileTelemetry } from "./dock-mobile-telemetry";

import { ClearHistoryDialog } from "@/components/gate/demo-desk";
import { DemoStatsDialog } from "@/components/gate/demo-stats-dialog";
import { DemoOrders } from "@/components/gate/demo-orders";
import { useDemo } from "@/lib/gate/use-demo";
import { ExnessOrdersDock } from "@/components/exness/exness-dock-panels";
import {
  adaptExnessAccount,
  adaptExnessDeals,
  adaptExnessPendingOrders,
  adaptExnessPositions,
} from "@/components/exness/exness-dock-adapters";
import { useExness } from "@/lib/exness/use-exness";
import { useExnessDeals } from "@/lib/exness/history-query";
import { useState, useMemo, useEffect, useRef, useCallback, memo } from "react";
import {
  ActivityIcon,
  ListXIcon,
  HistoryIcon,
  LayersIcon,
  ListOrderedIcon,
  NewspaperIcon,
  Rows3Icon,
  SearchIcon,
  Table2Icon,
  Trash2Icon,
  TrendingUpIcon,
  XIcon,
} from "lucide-react";
import { CollapsibleContent, ToggleChevron, useSlidingDoor } from "@/components/panelui/collapsible-motion";
import type { Mt5AccountSummary, Mt5HistoryTrade, Mt5Position } from "@/lib/mt5/types";
import type { ProprAccountSummary, ProprDailyMetrics, ProprOrder, ProprPosition } from "@/lib/propr/types";
import { resolveProprPositionValue } from "@/lib/propr/metrics";
import { toChartermDisplaySymbol } from "@/lib/propr/mt5-adapter";
import { emitProprOrdersChanged } from "@/lib/propr/optimistic-sync";
import { unlockTradingAudio } from "@/lib/audio/trading-sound";
import { isProprAccount, summarizeVenueVolume } from "@/lib/propr/volume-unit";
import type { DeskCalendarEvent } from "@/lib/desk/types";
import type { TradeOverlayConfig } from "@/lib/desk/trade-overlays";
import type { PositionsViewMode } from "@/components/mt5/open-positions-table";
import { ActionIcon } from "@/components/trading/action-icon";
import { Button } from "@/components/panelui/button";
import { Dialog } from "@/components/panelui/dialog";
import { Input } from "@/components/panelui/input";
import { Tabs } from "@/components/panelui/tabs";
import {
  FROSTED_COCKPIT_ISLAND,
  FROSTED_PANEL_CARD_INTERACTIVE,
  FROSTED_PANEL_CHROME,
  FROSTED_PANEL_CHIP,
  FROSTED_PANEL_SUBCARD,
} from "@/components/panelui/frosted-surface";
import { cn } from "@/lib/utils";
import { IconMorph } from "@/components/ui/icon-morph";
import { PHONE_CHROME_H, PHONE_CHROME_MIN0, PHONE_CHROME_SIZE_SM } from "@/lib/desk/chart-viewport";
import { PositionsTab } from "./bottom-dock/positions-tab";
import { OrdersTab } from "./bottom-dock/orders-tab";
import { HistoryTab } from "./bottom-dock/history-tab";
import { NewsTab } from "./bottom-dock/news-tab";
import { SignalsTab } from "./bottom-dock/signals-tab";
import { SignalDetailDrawer } from "./bottom-dock/signal-detail-drawer";
import { useDockMeasurement } from "./bottom-dock/use-dock-measurement";
import { useDockSignals } from "./bottom-dock/use-dock-signals";

const VIEW_MODE_STORAGE_KEY = "charterm:dock-positions-view";

export type BottomDockTab = "positions" | "orders" | "history" | "news" | "signals";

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
  onMeasuredDefaultHeightChange?: (heightPx: number) => void;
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

function useDockModel({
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
  onMeasuredDefaultHeightChange,
}: TerminalBottomDockProps) {
  const isVi = locale === "vi";
  const demo=useDemo();
  const exness = useExness();
  const exnessPosCount = exness?.snapshot?.positions?.length ?? 0;
  const exnessDeals = useExnessDeals({
    enabled: Boolean(exness?.configured),
    limit: 50,
    positionsCount: exnessPosCount,
    refreshKey: activeTab === "history" ? "history" : "other",
  });
  const exnessAccount = useMemo(
    () => (exness ? adaptExnessAccount(exness.snapshot) : undefined),
    [exness?.snapshot],
  );
  const exnessPositions = useMemo(
    () => (exness ? adaptExnessPositions(exness.snapshot, exness.liveTick, exness.liveTicks) : []),
    [exness?.snapshot, exness?.liveTick, exness?.liveTicks],
  );
  const exnessHistory = useMemo(
    () => (exness ? adaptExnessDeals(exnessDeals) : []),
    [exness, exnessDeals],
  );
  const exnessPendingOrders = useMemo(
    () => (exness ? adaptExnessPendingOrders(exness.snapshot?.orders) : []),
    [exness, exness?.snapshot?.orders],
  );
  const effPositions = exness ? exnessPositions : positions;
  const effHistory = exness ? exnessHistory : history;
  const effAccount = exness ? exnessAccount : account;
  const isDemoMode = Boolean(demo) || Boolean(exness);
  const tradingModeKey = exness ? "exness" : demo ? "demo" : "live";
  const [demoClearHistoryOpen, setDemoClearHistoryOpen] = useState(false);
  const [demoStatsOpen, setDemoStatsOpen] = useState(false);
  const [demoBulkAction, setDemoBulkAction] = useState<"close_all" | "cancel_all" | null>(null);
  const prevTradingModeRef = useRef(tradingModeKey);
  const [modeEnterTick, setModeEnterTick] = useState(0);
  useEffect(() => {
    if (prevTradingModeRef.current !== tradingModeKey) {
      prevTradingModeRef.current = tradingModeKey;
      const reduced =
        typeof window !== "undefined" &&
        Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
      if (!reduced) {
        setModeEnterTick((n) => n + 1);
      }
    }
  }, [tradingModeKey]);
  const isPropr = isProprAccount(account) || Boolean(proprAccountId);
  const [positionsViewMode, setPositionsViewMode] = useState<PositionsViewMode>("deck");
  const [historyOutcomeFilter, setHistoryOutcomeFilter] = useState<"all" | "win" | "loss">("all");
  const [newsNowMs, setNewsNowMs] = useState<number>(0);
  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(null);
  const [orderCancelError, setOrderCancelError] = useState<string | null>(null);
  const {
    signals, executionSplit, signalsLoading, signalsError,
    selectedSignal, signalDetailOpen, setSignalDetailOpen,
    signalEvents, signalDetailLoading, signalDetailError,
    handleRefreshSignals, handleOpenSignalDetail, handleSignalExecutionLinked,
  } = useDockSignals(activeTab, isChartMaximized, isVi);

  useEffect(() => {
    setPositionsViewMode(loadSavedViewMode());
    setNewsNowMs(Date.now());
  }, []);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [desktopSearchOpen, setDesktopSearchOpen] = useState(false);
  const desktopSearchInputRef = useRef<HTMLInputElement>(null);
  const dockHeaderRef = useRef<HTMLDivElement>(null);
  const dockBodyRef = useRef<HTMLDivElement>(null);
  const showMobileSearch = mobileSearchOpen || searchTerm.trim().length > 0;
  const showDesktopSearch = desktopSearchOpen || searchTerm.trim().length > 0;
  const searchLabel = activeTab === "signals"
    ? (isVi ? "Tìm tín hiệu" : "Search signals")
    : activeTab === "news"
      ? (isVi ? "Tìm tin tức" : "Search news")
      : (isVi ? "Lọc mã hoặc ticket" : "Filter symbol or ticket");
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

  useDockMeasurement({
    dockHeaderRef, dockBodyRef, activeTab, hasMountedBody, isChartMaximized,
    isHeightLocked, onMeasuredDefaultHeightChange,
    orderCount: exness ? (exness.snapshot?.orders?.length ?? 0) : openOrders?.length,
  });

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
    if (!term) return effPositions;
    return effPositions.filter(
      (p) => p.symbol.toLowerCase().includes(term) || p.ticket.toString().includes(term),
    );
  }, [effPositions, searchTerm]);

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
    effAccount && Number.isFinite(effAccount.equity) && effAccount.equity > 0
      ? effAccount.equity
      : effAccount && Number.isFinite(effAccount.balance) && effAccount.balance > 0
        ? effAccount.balance
        : null;
  const dockPositionsEquityPct =
    equityBase && filteredPositions.length > 0
      ? (dockPositionsProfit / equityBase) * 100
      : null;

  const filteredHistory = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return effHistory.filter((h) => {
      if (historyOutcomeFilter !== "all") {
        const net = h.profit + h.swap + h.commission;
        if (historyOutcomeFilter === "win" && net < 0) return false;
        if (historyOutcomeFilter === "loss" && net >= 0) return false;
      }
      if (!term) return true;
      return h.symbol.toLowerCase().includes(term) || h.ticket.toString().includes(term);
    });
  }, [effHistory, searchTerm, historyOutcomeFilter]);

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

  const hasOpenOrdersTab = openOrders !== undefined || Boolean(exness);
  const filteredExnessOrders = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return exnessPendingOrders;
    return exnessPendingOrders.filter(
      (ord) =>
        ord.symbol.toLowerCase().includes(term) ||
        ord.id.toLowerCase().includes(term) ||
        ord.orderType.toLowerCase().includes(term) ||
        ord.side.toLowerCase().includes(term),
    );
  }, [exnessPendingOrders, searchTerm]);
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
    if (exness) {
      for (const ord of filteredExnessOrders) {
        if (ord.orderType === "limit") limitCount++;
        else condCount++;
      }
      return { openOrdersLimitCount: limitCount, openOrdersConditionalCount: condCount };
    }
    for (const ord of filteredOpenOrders) {
      if (ord.type === "limit" || ord.type === "market") limitCount++;
      else condCount++;
    }
    return { openOrdersLimitCount: limitCount, openOrdersConditionalCount: condCount };
  }, [exness, filteredExnessOrders, filteredOpenOrders]);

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

  const tabs = useMemo(
    () =>
      [
        {
          id: "positions" as const,
          Icon: LayersIcon,
          labelFull: isVi ? "Vị thế đang mở" : "Open positions",
          labelShort: isVi ? "Vị thế" : "Positions",
          count: effPositions.length,
        },
        ...(hasOpenOrdersTab || exness
          ? [
              {
                id: "orders" as const,
                Icon: ListOrderedIcon,
                labelFull: exness
                  ? isVi
                    ? "Lệnh chờ (Exness)"
                    : "Exness orders"
                  : demo
                    ? isVi
                      ? "Lệnh chờ (Demo)"
                      : "Demo orders"
                    : isVi
                      ? "Lệnh chờ (Propr)"
                      : "Open orders",
                labelShort: isVi ? "Lệnh chờ" : "Orders",
                count: exness ? (exness.snapshot?.orders?.length ?? 0) : (openOrders?.length ?? 0),
              },
            ]
          : []),
        {
          id: "history" as const,
          Icon: HistoryIcon,
          labelFull: isVi ? "Lịch sử Vị thế" : "Trade history",
          labelShort: isVi ? "Lịch sử" : "History",
          count: effHistory.length,
        },
        {
          id: "news" as const,
          Icon: NewspaperIcon,
          labelFull: isVi ? "Tin tức" : "News",
          labelShort: isVi ? "Tin tức" : "News",
          count: filteredNewsEvents.length,
        },
        {
          id: "signals" as const,
          Icon: ActivityIcon,
          labelFull: isVi ? "Tín hiệu" : "Signals",
          labelShort: isVi ? "Tín hiệu" : "Signals",
          count: signals.length,
        },
      ] as const,
    [demo, exness, isVi, effPositions.length, hasOpenOrdersTab, openOrders?.length, effHistory.length, filteredNewsEvents.length, signals.length],
  );

  return {
    isChartMaximized, positions: effPositions, onTabChange, onToggleMaximizeChart, isVi, dockPositionsProfit,
    dockVolumeSummary, activeTab, filteredPositions, longCount, shortCount, isPropr,
    dockPositionsValue, dockPositionsEquityPct, isHeightLocked, filteredOpenOrders,
    filteredExnessOrders,
    orderCancelError, openOrdersLimitCount, demo, exness, openOrdersConditionalCount, filteredHistory,
    historyOutcomeFilter, setHistoryOutcomeFilter, dockHistoryNetPnl, dockHistoryWinRate,
    onOpenOverlaySettings, tradeOverlayConfig, onTradeOverlayConfigChange, signals, symbol,
    showMobileSearch, setMobileSearchOpen, handleViewModeChange, positionsViewMode, dockHeaderRef,
    tabs, setDemoStatsOpen, setDemoClearHistoryOpen, showDesktopSearch, desktopSearchInputRef,
    searchLabel, searchTerm, onSearchTermChange, setDesktopSearchOpen, hasMountedBody, dockBodyRef,
    dockDoor, modeEnterTick, isBodyVisible, setModeEnterTick, account: effAccount, serverOffsetHours, locale,
    proprAccountId, proprPositions, openOrders, proprAccount, proprDailyMetrics, onRefreshPropr,
    onSelectSymbol, proprMarks, cancellingOrderId, handleCancelProprOrder, history: effHistory, shownNews,
    newsNowMs, executionSplit, signalsLoading, signalsError, handleRefreshSignals,
    handleOpenSignalDetail, signalDetailOpen, setSignalDetailOpen, selectedSignal, signalEvents,
    signalDetailLoading, signalDetailError, handleSignalExecutionLinked, demoStatsOpen,
    demoClearHistoryOpen, demoBulkAction, setDemoBulkAction,
  } as const;
}

export type DockModel = ReturnType<typeof useDockModel>;

export const TerminalBottomDock = memo(function TerminalBottomDock(props: TerminalBottomDockProps) {
  const model = useDockModel(props);
  const {
    isChartMaximized, dockHeaderRef, activeTab, onTabChange, onToggleMaximizeChart, isVi, tabs,
    demo, exness, setDemoStatsOpen, setDemoClearHistoryOpen, handleViewModeChange, positionsViewMode,
    showDesktopSearch, desktopSearchInputRef, searchLabel, searchTerm, onSearchTermChange,
    setDesktopSearchOpen, showMobileSearch, setMobileSearchOpen, hasMountedBody, dockBodyRef,
    dockDoor, modeEnterTick, isBodyVisible, setModeEnterTick, positions, account,
    serverOffsetHours, locale, proprAccountId, proprPositions, openOrders, proprAccount,
    proprDailyMetrics, onRefreshPropr, onSelectSymbol, filteredOpenOrders, proprMarks,
    cancellingOrderId, orderCancelError, handleCancelProprOrder, history, historyOutcomeFilter,
    symbol, shownNews, newsNowMs, tradeOverlayConfig, onTradeOverlayConfigChange, signals,
    executionSplit, signalsLoading, signalsError, handleRefreshSignals, handleOpenSignalDetail,
    signalDetailOpen, setSignalDetailOpen, selectedSignal, signalEvents, signalDetailLoading,
    signalDetailError, handleSignalExecutionLinked, demoStatsOpen, demoClearHistoryOpen,
    demoBulkAction, setDemoBulkAction,
  } = model;

  return (
    <div
      data-slot="terminal-bottom-dock"
      data-dock-state={isChartMaximized ? "collapsed" : "open"}
      className={cn(
        "flex flex-col h-full w-full min-h-0 overflow-hidden pb-[env(safe-area-inset-bottom,0px)] transition-[background-color,border-color,border-radius,box-shadow] duration-200",
        isChartMaximized ? "rounded-lg" : "rounded-2xl",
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
            : cn("border-b border-border/70 dark:border-white/[0.11]", FROSTED_PANEL_CHROME),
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
                  "h-full w-fit max-w-full gap-0.5 shadow-none data-[orientation=horizontal]:shadow-none! overflow-x-auto scrollbar-none",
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
                          ? "h-6 min-h-0 shrink-0 px-1 max-[359px]:px-0.5 sm:px-2 rounded-md text-micro font-medium text-muted-foreground hover:text-foreground hover:bg-accent/70 dark:hover:bg-white/[0.06] before:hidden gap-1 sm:gap-1.5 transition-colors"
                          : `h-full shrink-0 rounded-md px-1 max-[359px]:px-0.5 sm:px-2 min-h-9 pointer-fine:min-h-0 ${PHONE_CHROME_MIN0} text-micro gap-1 sm:gap-1.5`,
                        isActive && "font-semibold",
                      )}
                    >
                      <TabIcon
                        className={cn(
                          "hidden min-[520px]:inline-block size-3.5 shrink-0 transition-colors",
                          isActive
                            ? "text-foreground"
                            : "text-muted-foreground",
                        )}
                      />
                      <span>{tab.labelShort}</span>
                      {tab.count > 0 && (
                        <span
                          className={cn(
                            "hidden min-[520px]:inline font-mono tabular-nums text-micro font-normal text-muted-foreground",
                            isChartMaximized &&
                              (tab.id === "positions" || tab.id === "orders") &&
                              "text-primary",
                          )}
                        >
                          {tab.count}
                        </span>
                      )}
                    </Tabs.Trigger>
                  );
                })}
              </Tabs.List>
            </Tabs>

            <DockDesktopTelemetry model={model} />
          </div>

          {/* Right: Expandable Search (open only), Quick View Toggle, Display/Filters Popover & Collapse/Expand */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {!isChartMaximized &&
              (demo?.snapshot || exness?.snapshot) &&
              activeTab === "positions" &&
              (exness
                ? (exness.snapshot?.positions?.length ?? 0) > 1
                : (demo?.snapshot?.account.positions.length ?? 0) > 1) && (
                <ActionIcon
                  label={isVi ? "Đóng toàn bộ vị thế mở" : "Close all open positions"}
                  disabled={exness ? (exness.pending || exness.offline) : (demo!.pending || demo!.offline)}
                  onClick={() => setDemoBulkAction("close_all")}
                  className="size-6 hover:text-destructive"
                >
                  <ListXIcon />
                </ActionIcon>
              )}
            {!isChartMaximized &&
              (demo?.snapshot || exness?.snapshot) &&
              activeTab === "orders" &&
              (exness
                ? (exness.snapshot?.orders?.length ?? 0) > 1
                : (demo?.snapshot?.account.pending.length ?? 0) > 1) && (
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  disabled={exness ? (exness.pending || exness.offline) : (demo!.pending || demo!.offline)}
                  onClick={() => setDemoBulkAction("cancel_all")}
                  className="inline-flex h-5 px-1.5 text-micro font-semibold border-border/75 text-muted-foreground hover:not-disabled:border-bear/50 hover:not-disabled:bg-bear/12 hover:not-disabled:text-bear shrink-0"
                  title={isVi ? "Huỷ toàn bộ lệnh chờ" : "Cancel all pending orders"}
                >
                  {isVi ? "Huỷ hết" : "Cancel all"}
                </Button>
              )}
            {!isChartMaximized &&
              demo?.snapshot &&
              activeTab === "history" && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => setDemoStatsOpen(true)}
                  className="inline-flex size-7 pointer-fine:size-5 rounded-md text-muted-foreground hover:not-disabled:text-foreground active:scale-[0.92] transition-[transform,color,background-color] duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/50"
                  title={isVi ? "Thống kê & Shadow Audit Demo" : "Demo Analytics & Shadow Audit"}
                  aria-label={isVi ? "Thống kê & Shadow Audit Demo" : "Demo Analytics & Shadow Audit"}
                >
                  <TrendingUpIcon className="size-3.5" />
                </Button>
              )}
            {!isChartMaximized &&
              demo?.snapshot &&
              activeTab === "history" &&
              demo.snapshot.account.history.length > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => setDemoClearHistoryOpen(true)}
                  className="inline-flex size-7 pointer-fine:size-5 rounded-md text-muted-foreground hover:not-disabled:text-bear active:scale-[0.92] transition-[transform,color,background-color] duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-bear/50"
                  title={isVi ? "Xoá lịch sử trade demo" : "Reset demo trade history"}
                  aria-label={isVi ? "Xoá lịch sử trade demo" : "Reset demo trade history"}
                >
                  <Trash2Icon className="size-3.5" />
                </Button>
              )}
            {!isChartMaximized && activeTab !== "news" && activeTab !== "signals" && (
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
                  "hidden sm:inline-flex size-7 pointer-fine:size-5 rounded-md text-muted-foreground hover:not-disabled:text-foreground active:scale-[0.92] transition-[transform,color,background-color,border-color] duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/50",
                  positionsViewMode === "table" &&
                    "bg-card text-foreground ring-1 ring-border/75 dark:bg-white/[0.10] dark:ring-white/[0.12]",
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
                  "hidden sm:flex w-36 md:w-44 h-7 pointer-fine:h-5 rounded-md",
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
                  aria-label={searchLabel}
                  placeholder={searchLabel}
                  value={searchTerm}
                  onChange={(e) => onSearchTermChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      onSearchTermChange("");
                      setDesktopSearchOpen(false);
                    }
                  }}
                  className="h-full ps-0! pe-1.5! text-micro leading-none font-mono placeholder:font-sans placeholder:text-micro"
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
                    className="size-4 rounded-sm text-muted-foreground hover:text-foreground"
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
                className="hidden sm:inline-flex size-7 pointer-fine:size-5 rounded-md text-muted-foreground hover:not-disabled:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/75"
                title={searchLabel}
                aria-label={searchLabel}
              >
                <SearchIcon className="size-3.5" />
              </Button>
            ))}

            <DockDisplayMenu model={model} />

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
                      "h-6 min-h-0 w-6 min-w-6 sm:w-auto sm:px-2 gap-1.5 rounded-md text-micro font-medium hover:not-disabled:border-primary/45 hover:not-disabled:bg-primary/10 hover:not-disabled:text-primary",
                      FROSTED_PANEL_CHIP,
                    )
                  : `size-7 pointer-fine:size-5 ${PHONE_CHROME_SIZE_SM} rounded-md text-muted-foreground hover:not-disabled:text-foreground`,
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

        <DockMobileTelemetry model={model} />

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
                aria-label={searchLabel}
                placeholder={searchLabel}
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
            data-mode-entering={modeEnterTick > 0 ? "true" : undefined}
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
            <div
              onAnimationEnd={(e) => {
                if (e.target === e.currentTarget) setModeEnterTick(0);
              }}
              className={cn(
                "flex flex-col flex-1 min-h-0 h-full w-full overflow-hidden",
                modeEnterTick > 0 &&
                  "animate-[charterm-mode-enter_240ms_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:animate-none",
              )}
            >
          {activeTab === "positions" && (
            <PositionsTab
              positions={positions}
              account={account}
              serverOffsetHours={serverOffsetHours}
              locale={locale}
              searchTerm={searchTerm}
              viewMode={positionsViewMode}
              proprAccountId={exness ? undefined : proprAccountId}
              proprPositions={exness ? undefined : proprPositions}
              openOrders={exness ? undefined : openOrders}
              proprAccount={exness ? undefined : proprAccount}
              proprDailyMetrics={exness ? undefined : proprDailyMetrics}
              onRefreshPropr={exness ? undefined : onRefreshPropr}
              onSelectSymbol={onSelectSymbol}
            />
          )}

          {activeTab === "orders" && (
            exness ? (
              <ExnessOrdersDock
                isVi={isVi}
                deck={positionsViewMode === "deck"}
                searchTerm={searchTerm}
                onSelectSymbol={onSelectSymbol}
              />
            ) : demo ? (
              <DemoOrders
                vi={isVi}
                select={onSelectSymbol}
                deck={positionsViewMode === "deck"}
                ids={filteredOpenOrders.map((o) => o.orderId)}
                orderCardClassName={FROSTED_PANEL_CARD_INTERACTIVE}
              />
            ) : <OrdersTab
              isVi={isVi}
              positions={positions}
              filteredOpenOrders={filteredOpenOrders}
              proprMarks={proprMarks}
              proprAccountId={proprAccountId}
              serverOffsetHours={serverOffsetHours}
              viewMode={positionsViewMode}
              cancellingOrderId={cancellingOrderId}
              orderCancelError={orderCancelError}
              onCancelOrder={handleCancelProprOrder}
              onSelectSymbol={onSelectSymbol}
              orderCardClassName={FROSTED_PANEL_CARD_INTERACTIVE}
            />
          )}

          {activeTab === "history" && (
            <HistoryTab
              isVi={isVi}
              history={history}
              account={account}
              serverOffsetHours={serverOffsetHours}
              searchTerm={searchTerm}
              outcomeFilter={historyOutcomeFilter}
              viewMode={positionsViewMode}
              onSelectSymbol={onSelectSymbol}
            />
          )}

          {activeTab === "news" && (
            <NewsTab
              isVi={isVi}
              locale={locale}
              symbol={symbol}
              searchTerm={searchTerm}
              onSearchTermChange={onSearchTermChange}
              shownNews={shownNews}
              newsNowMs={newsNowMs}
              tradeOverlayConfig={tradeOverlayConfig}
              onTradeOverlayConfigChange={onTradeOverlayConfigChange}
            />
          )}

          {activeTab === "signals" && (
            <SignalsTab
              isVi={isVi}
              symbol={symbol}
              signals={signals}
              executionSplit={executionSplit}
              loading={signalsLoading}
              error={signalsError}
              searchTerm={searchTerm}
              onRefresh={handleRefreshSignals}
              onSelectSignal={handleOpenSignalDetail}
              onSelectSymbol={onSelectSymbol}
            />
          )}
            </div>
          </div>
        )}
      </div>
      <SignalDetailDrawer
        open={signalDetailOpen}
        onOpenChange={setSignalDetailOpen}
        signal={selectedSignal}
        events={signalEvents}
        loading={signalDetailLoading}
        error={signalDetailError}
        isVi={isVi}
        onSelectSymbol={onSelectSymbol}
        onExecutionLinked={handleSignalExecutionLinked}
      />
      {(demo?.snapshot || exness?.snapshot) && (
        <>
          {demo?.snapshot && (
            <>
              <DemoStatsDialog
                open={demoStatsOpen}
                onOpenChange={setDemoStatsOpen}
                data={demo.snapshot}
                vi={isVi}
              />
              <ClearHistoryDialog
                open={demoClearHistoryOpen}
                onOpenChange={setDemoClearHistoryOpen}
                data={demo.snapshot}
                vi={isVi}
              />
            </>
          )}
          <Dialog
            open={demoBulkAction !== null}
            onOpenChange={(open) => {
              if (!open) setDemoBulkAction(null);
            }}
          >
            <Dialog.Content
              variant="inset"
              size="sm"
              aria-label={
                demoBulkAction === "close_all"
                  ? isVi
                    ? "Xác nhận đóng toàn bộ vị thế"
                    : "Confirm close all positions"
                  : isVi
                    ? "Xác nhận huỷ toàn bộ lệnh chờ"
                    : "Confirm cancel all orders"
              }
            >
              <Dialog.Header
                title={
                  demoBulkAction === "close_all"
                    ? isVi
                      ? `Đóng toàn bộ ${exness ? (exness.snapshot?.positions?.length ?? 0) : (demo?.snapshot?.account.positions.length ?? 0)} vị thế?`
                      : `Close all ${exness ? (exness.snapshot?.positions?.length ?? 0) : (demo?.snapshot?.account.positions.length ?? 0)} open positions?`
                    : isVi
                      ? `Huỷ toàn bộ ${exness ? (exness.snapshot?.orders?.length ?? 0) : (demo?.snapshot?.account.pending.length ?? 0)} lệnh chờ?`
                      : `Cancel all ${exness ? (exness.snapshot?.orders?.length ?? 0) : (demo?.snapshot?.account.pending.length ?? 0)} pending orders?`
                }
                description={
                  demoBulkAction === "close_all"
                    ? isVi
                      ? "Các vị thế đang ở phiên mở sẽ được đóng ngay theo giá thị trường. Mã đang đóng phiên/giá cũ sẽ được giữ nguyên."
                      : "Positions with live quotes will close immediately at market. Closed/stale symbols remain open."
                    : isVi
                      ? "Toàn bộ lệnh Limit và Stop đang chờ khớp sẽ bị huỷ."
                      : "All open Limit and Stop pending orders will be cancelled."
                }
              />
              <Dialog.Footer>
                <Dialog.Close render={<Button variant="secondary" />}>
                  {isVi ? "Không" : "Cancel"}
                </Dialog.Close>
                <Button
                  variant="destructive"
                  loading={exness ? exness.pending : Boolean(demo?.pending)}
                  onClick={async () => {
                    const action = demoBulkAction;
                    if (!action) return;
                    if (exness) {
                      const res = await exness.sendOrder({ action });
                      if (res.ok) setDemoBulkAction(null);
                    } else if (demo) {
                      const ok = await demo.send({ action });
                      if (ok) setDemoBulkAction(null);
                    }
                  }}
                >
                  {demoBulkAction === "close_all"
                    ? isVi
                      ? "Đóng hết"
                      : "Close all"
                    : isVi
                      ? "Huỷ hết"
                      : "Cancel all"}
                </Button>
              </Dialog.Footer>
            </Dialog.Content>
          </Dialog>
        </>
      )}
    </div>
  );
});
