"use client";

import { DemoOrders } from "@/components/gate/demo-orders";
import { useDemo } from "@/lib/gate/use-demo";
import { useState, useMemo, useEffect, useRef, useCallback, memo } from "react";
import {
  ActivityIcon,
  HistoryIcon,
  LayersIcon,
  ListOrderedIcon,
  LockIcon,
  NewspaperIcon,
  Rows3Icon,
  SearchIcon,
  SlidersHorizontalIcon,
  Table2Icon,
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
import { resolveProprPositionValue } from "@/lib/propr/metrics";
import { toChartermDisplaySymbol } from "@/lib/propr/mt5-adapter";
import { emitProprOrdersChanged } from "@/lib/propr/optimistic-sync";
import { unlockTradingAudio } from "@/lib/audio/trading-sound";
import { isProprAccount, summarizeVenueVolume } from "@/lib/propr/volume-unit";
import type { DeskCalendarEvent } from "@/lib/desk/types";
import type { NewsPriorityFilter, TradeOverlayConfig } from "@/lib/desk/trade-overlays";
import type { PositionsViewMode } from "@/components/mt5/open-positions-table";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Input } from "@/components/panelui/input";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { Switch } from "@/components/panelui/switch";
import { Tabs } from "@/components/panelui/tabs";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/panelui/popover";
import {
  FROSTED_COCKPIT_ISLAND,
  FROSTED_PANEL_CARD_INTERACTIVE,
  FROSTED_PANEL_CHROME,
  FROSTED_PANEL_CHIP,
  FROSTED_PANEL_CHIP_ACTIVE,
  FROSTED_PANEL_SUBCARD,
} from "@/components/panelui/frosted-surface";
import { cn } from "@/lib/utils";
import { IconMorph } from "@/components/ui/icon-morph";
import {
  isPhoneLayoutViewport,
  PHONE_CHROME_H,
  PHONE_CHROME_H_SM,
  PHONE_CHROME_MIN0,
  PHONE_CHROME_SIZE_SM,
} from "@/lib/desk/chart-viewport";
import { resolveDefaultSingleOrderDockPx } from "./use-terminal-layout";
import { PositionsTab } from "./bottom-dock/positions-tab";
import { OrdersTab } from "./bottom-dock/orders-tab";
import { HistoryTab } from "./bottom-dock/history-tab";
import { NewsTab } from "./bottom-dock/news-tab";
import { SignalsTab } from "./bottom-dock/signals-tab";
import { SignalDetailDrawer } from "./bottom-dock/signal-detail-drawer";
import {
  EMPTY_EXECUTION_SPLIT,
  fetchDeskSignalDetail,
  fetchDeskSignals,
  type ExecutionSplitStats,
  type SignalStateEvent,
  type TrackedSignalView,
} from "@/lib/desk/signals-client";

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
  disableInnerScroll?: boolean;
  onLockedContentHeightChange?: (heightPx: number | null) => void;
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
  onMeasuredDefaultHeightChange,
}: TerminalBottomDockProps) {
  const isVi = locale === "vi";
  const demo=useDemo();
  const isDemoMode = Boolean(demo);
  const prevDemoModeRef = useRef(isDemoMode);
  const [modeEnterTick, setModeEnterTick] = useState(0);
  useEffect(() => {
    if (prevDemoModeRef.current !== isDemoMode) {
      prevDemoModeRef.current = isDemoMode;
      const reduced =
        typeof window !== "undefined" &&
        Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
      if (!reduced) {
        setModeEnterTick((n) => n + 1);
      }
    }
  }, [isDemoMode]);
  const isPropr = isProprAccount(account) || Boolean(proprAccountId);
  const [positionsViewMode, setPositionsViewMode] = useState<PositionsViewMode>("deck");
  const [historyOutcomeFilter, setHistoryOutcomeFilter] = useState<"all" | "win" | "loss">("all");
  const [newsNowMs, setNewsNowMs] = useState<number>(0);
  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(null);
  const [orderCancelError, setOrderCancelError] = useState<string | null>(null);
  const [signals, setSignals] = useState<TrackedSignalView[]>([]);
  const [executionSplit, setExecutionSplit] = useState<ExecutionSplitStats>(EMPTY_EXECUTION_SPLIT);
  const [signalsLoading, setSignalsLoading] = useState(false);
  const [signalsError, setSignalsError] = useState<string | null>(null);
  const [signalsRefreshTick, setSignalsRefreshTick] = useState(0);
  const [selectedSignal, setSelectedSignal] = useState<TrackedSignalView | null>(null);
  const [signalDetailOpen, setSignalDetailOpen] = useState(false);
  const [signalEvents, setSignalEvents] = useState<SignalStateEvent[]>([]);
  const [signalDetailLoading, setSignalDetailLoading] = useState(false);
  const [signalDetailError, setSignalDetailError] = useState<string | null>(null);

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

  useEffect(() => {
    if (!onLockedContentHeightChange && !onMeasuredDefaultHeightChange) return;
    const isLockEligible = !isChartMaximized && activeTab === "positions" && positions.length > 0;
    if (!isLockEligible) {
      onLockedContentHeightChange?.(null);
    }
    if (isChartMaximized) return;

    let rafId: number | null = null;
    const measureCardHeight = (el: HTMLElement): number => {
      const parent = el.parentElement;
      const cs = parent && typeof window !== "undefined" ? window.getComputedStyle(parent) : null;
      const padTop = cs ? parseFloat(cs.paddingTop) || 0 : 0;
      const padBottom = cs ? parseFloat(cs.paddingBottom) || 0 : 0;
      const firstCard = el.firstElementChild as HTMLElement | null;
      const singleCardH = firstCard
        ? firstCard.getBoundingClientRect().height
        : el.getBoundingClientRect().height;
      return padTop + singleCardH + padBottom;
    };

    const reportHeight = () => {
      const headerEl = dockHeaderRef.current;
      const bodyEl = dockBodyRef.current;
      if (!headerEl || !bodyEl) return;

      const dockEl = headerEl.parentElement;
      const dockBorderY = dockEl ? Math.max(0, dockEl.offsetHeight - dockEl.clientHeight) : 2;
      const headerH = headerEl.getBoundingClientRect().height;
      const isPhone =
        typeof window !== "undefined" &&
        isPhoneLayoutViewport(window.innerWidth, window.innerHeight);
      const bucketKey = `${isPhone ? "phone" : "desk"}:1`;
      const measureEl = bodyEl.querySelector<HTMLElement>('[data-dock-measure="true"]');
      const probeEl = bodyEl.querySelector<HTMLElement>('[data-dock-probe="true"]');

      // Always keep default empty dock height synced to the live card probe when empty.
      if (!measureEl && probeEl && onMeasuredDefaultHeightChange) {
        const innerProbeH = measureCardHeight(probeEl);
        if (innerProbeH > 0) {
          const probeTotalH = Math.ceil(dockBorderY + headerH + innerProbeH);
          const cachedDeckH = lastDeckHeightByCountRef.current.get(bucketKey);
          const stableH =
            cachedDeckH && Math.abs(cachedDeckH - probeTotalH) <= 2
              ? cachedDeckH
              : probeTotalH;
          lastDeckHeightByCountRef.current.set(bucketKey, stableH);
          onMeasuredDefaultHeightChange(stableH);
        }
        return;
      }

      if (!isLockEligible || !onLockedContentHeightChange) return;

      let innerH = 0;
      if (measureEl) {
        const cachedDeckH = lastDeckHeightByCountRef.current.get(bucketKey);
        // Keep dock height strictly stationary once locked for this viewport bucket
        // so adding/updating multiple orders never shifts the dock.
        if (measureEl.children.length > 1 && cachedDeckH) {
          onLockedContentHeightChange(cachedDeckH);
          return;
        }
        innerH = measureCardHeight(measureEl);
        if (innerH > 0) {
          const deckTotalH = Math.ceil(dockBorderY + headerH + innerH);
          const stableH =
            cachedDeckH && Math.abs(cachedDeckH - deckTotalH) <= 2
              ? cachedDeckH
              : deckTotalH;
          lastDeckHeightByCountRef.current.set(bucketKey, stableH);
          onMeasuredDefaultHeightChange?.(stableH);
          onLockedContentHeightChange(stableH);
        }
        return;
      }

      const tableEl = bodyEl.querySelector<HTMLElement>("table");
      if (tableEl) {
        const theadH = tableEl.querySelector<HTMLElement>("thead")?.getBoundingClientRect().height ?? 0;
        const firstRowH = tableEl.querySelector<HTMLElement>("tbody tr")?.getBoundingClientRect().height ?? 0;
        innerH = firstRowH > 0 ? theadH + firstRowH + 2 : tableEl.getBoundingClientRect().height + 2;
      }
      const cachedDeckH =
        lastDeckHeightByCountRef.current.get(bucketKey) ??
        resolveDefaultSingleOrderDockPx(isPhone);
      const tableTotalH = innerH > 0 ? Math.ceil(dockBorderY + headerH + innerH + 6) : 0;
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
      const probeEl = dockBodyRef.current.querySelector<HTMLElement>('[data-dock-probe="true"]');
      const tableEl = dockBodyRef.current.querySelector<HTMLElement>("table");
      if (measureEl) ro.observe(measureEl);
      else if (probeEl) ro.observe(probeEl);
      else if (tableEl) ro.observe(tableEl);
    }

    return () => {
      ro.disconnect();
      if (rafId !== null && typeof window !== "undefined") window.cancelAnimationFrame(rafId);
    };
  }, [
    activeTab,
    isChartMaximized,
    isDemoMode,
    onLockedContentHeightChange,
    onMeasuredDefaultHeightChange,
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

  // Lazily fetch tracked signals only when the Signals tab is active and dock is open
  useEffect(() => {
    if (activeTab !== "signals" || isChartMaximized) return;
    const ac = new AbortController();
    let timedOut = false;
    const timeoutId = setTimeout(() => {
      timedOut = true;
      ac.abort();
    }, 10_000);
    setSignalsLoading(true);
    setSignalsError(null);
    void fetchDeskSignals({ limit: 100 }, ac.signal)
      .then((res) => {
        if (ac.signal.aborted) return;
        setSignals(res.signals);
        setExecutionSplit(res.executionSplit);
      })
      .catch((err: unknown) => {
        if (timedOut) {
          setSignalsError(
            isVi
              ? "Hết thời gian tải tín hiệu (10s). Bấm thử lại."
              : "Signal request timed out (10s). Click retry.",
          );
          return;
        }
        if (ac.signal.aborted) return;
        setSignalsError(err instanceof Error ? err.message : "Failed to load signals");
      })
      .finally(() => {
        clearTimeout(timeoutId);
        if (!ac.signal.aborted || timedOut) setSignalsLoading(false);
      });
    return () => {
      clearTimeout(timeoutId);
      ac.abort();
    };
  }, [activeTab, isChartMaximized, signalsRefreshTick, isVi]);

  // Fetch immutable signal detail + events when drawer opens for a row
  const selectedSignalId = selectedSignal?.id ?? null;
  const selectedSignalIdRef = useRef<string | null>(selectedSignalId);
  selectedSignalIdRef.current = selectedSignalId;
  useEffect(() => {
    if (!signalDetailOpen || !selectedSignalId) return;
    const ac = new AbortController();
    setSignalDetailLoading(true);
    setSignalDetailError(null);
    setSignalEvents([]);
    void fetchDeskSignalDetail(selectedSignalId, ac.signal)
      .then((res) => {
        if (ac.signal.aborted) return;
        if (res.signal) {
          const detail = res.signal;
          setSelectedSignal((prev) =>
            prev && prev.id === detail.id
              ? {
                  ...detail,
                  comparableStats: detail.comparableStats ?? prev.comparableStats,
                  snapshotCandles: detail.snapshotCandles ?? prev.snapshotCandles,
                }
              : detail,
          );
        }
        setSignalEvents(res.events);
      })
      .catch((err: unknown) => {
        if (ac.signal.aborted) return;
        setSignalDetailError(err instanceof Error ? err.message : "Failed to load signal detail");
      })
      .finally(() => {
        if (!ac.signal.aborted) setSignalDetailLoading(false);
      });
    return () => ac.abort();
  }, [signalDetailOpen, selectedSignalId]);

  const handleOpenSignalDetail = useCallback((sig: TrackedSignalView) => {
    setSelectedSignal(sig);
    setSignalDetailOpen(true);
  }, []);

  const handleRefreshSignals = useCallback(() => {
    setSignalsRefreshTick((n) => n + 1);
  }, []);

  const handleSignalExecutionLinked = useCallback(
    (linked: TrackedSignalView, event: SignalStateEvent | null) => {
      setSelectedSignal((prev) =>
        prev && prev.id === linked.id
          ? {
              ...linked,
              comparableStats: linked.comparableStats ?? prev.comparableStats,
              snapshotCandles: linked.snapshotCandles ?? prev.snapshotCandles,
            }
          : prev,
      );
      if (event && selectedSignalIdRef.current === linked.id) {
        setSignalEvents((prev) => (prev.some((e) => e.id === event.id) ? prev : [...prev, event]));
      }
      setSignalsRefreshTick((n) => n + 1);
    },
    [],
  );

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

  const tabs = useMemo(
    () =>
      [
        {
          id: "positions" as const,
          Icon: LayersIcon,
          labelFull: isVi ? "Vị thế đang mở" : "Open positions",
          labelShort: isVi ? "Vị thế" : "Positions",
          count: positions.length,
        },
        ...(hasOpenOrdersTab
          ? [
              {
                id: "orders" as const,
                Icon: ListOrderedIcon,
                labelFull: demo ? (isVi ? "Lệnh chờ (Demo)" : "Demo orders") : isVi ? "Lệnh chờ (Propr)" : "Open orders",
                labelShort: isVi ? "Lệnh chờ" : "Orders",
                count: openOrders?.length ?? 0,
              },
            ]
          : []),
        {
          id: "history" as const,
          Icon: HistoryIcon,
          labelFull: isVi ? "Lịch sử Vị thế" : "Trade history",
          labelShort: isVi ? "Lịch sử" : "History",
          count: history.length,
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
    [demo, isVi, positions.length, hasOpenOrdersTab, openOrders?.length, history.length, filteredNewsEvents.length, signals.length],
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
                  "h-full w-fit max-w-full gap-0.5 shadow-none overflow-x-auto scrollbar-none",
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
                          ? "h-6 min-h-0 shrink-0 px-1 max-[359px]:px-0.5 sm:px-2 rounded-lg text-micro font-medium text-muted-foreground hover:text-foreground hover:bg-accent/70 dark:hover:bg-white/[0.06] before:hidden gap-1 sm:gap-1.5 transition-colors"
                          : `h-full shrink-0 px-1 max-[359px]:px-0.5 sm:px-2 min-h-9 pointer-fine:min-h-0 ${PHONE_CHROME_MIN0} text-micro gap-1 sm:gap-1.5`,
                        isActive && "font-semibold",
                      )}
                    >
                      <TabIcon
                        className={cn(
                          "hidden min-[520px]:inline-block size-3.5 shrink-0 transition-colors",
                          isActive
                            ? "text-primary"
                            : isChartMaximized
                              ? "text-muted-foreground/70"
                              : "text-muted-foreground/75",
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
                  title={isVi ? "Mở bảng Vị thế đang mở" : "Open positions dock"}
                  className={cn(
                    "hidden sm:inline-flex items-center gap-1.5 h-6 px-2.5 rounded-lg border text-micro font-mono font-semibold tabular-nums shrink-0 transition-colors cursor-pointer",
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
                  className="inline-flex h-5 items-center gap-1 px-2 font-mono text-micro leading-none font-semibold tabular-nums shrink-0"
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
                    <span className="hidden lg:inline text-micro leading-none font-medium opacity-80">
                      ({dockPositionsEquityPct >= 0 ? "+" : ""}
                      {dockPositionsEquityPct.toFixed(2)}%)
                    </span>
                  )}
                </Badge>

                <div
                  aria-hidden="true"
                  className="hidden lg:block h-3 w-px bg-border/55 shrink-0"
                />
                <span className={cn("hidden lg:inline-flex h-5 items-center gap-1.5 rounded-md px-2 text-micro leading-none font-mono tabular-nums shrink-0 whitespace-nowrap", FROSTED_PANEL_SUBCARD)}>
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
                      className="hidden md:inline-flex h-5 items-center gap-1.5 text-micro leading-none font-mono tabular-nums text-muted-foreground shrink-0 whitespace-nowrap"
                      title={isVi ? "Tổng giá trị vị thế Propr đang mở" : "Total open Propr position value"}
                    >
                      <span className="font-sans text-micro leading-none text-muted-foreground/80">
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
              <div className="hidden sm:flex items-center gap-2 min-w-0 shrink-0 h-full">
                <div className="h-3.5 w-px bg-border/60 shrink-0" aria-hidden="true" />
                {filteredOpenOrders.length > 0 && (
                  <span className="inline-flex h-5 items-center gap-1.5 rounded-md border border-border/55 bg-background/45 px-2 font-mono text-micro leading-none tabular-nums text-muted-foreground shrink-0 whitespace-nowrap">
                    <span>
                      Limit <strong className="text-foreground font-semibold">{openOrdersLimitCount}</strong>
                    </span>
                    <span className="text-muted-foreground/45" aria-hidden="true">·</span>
                    <span>
                      {demo?"Stop":"TP/SL"} <strong className="text-foreground font-semibold">{openOrdersConditionalCount}</strong>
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
                  <span className="text-bear text-micro font-medium truncate max-w-[180px]">
                    {orderCancelError}
                  </span>
                )}
              </div>
            )}

            {!isChartMaximized && activeTab === "history" && (filteredHistory.length > 0 || historyOutcomeFilter !== "all") && (
              <div className="hidden sm:flex items-center gap-2 shrink-0 whitespace-nowrap h-full">
                <div className="h-3.5 w-px bg-border/60 shrink-0" aria-hidden="true" />
                {historyOutcomeFilter !== "all" && (
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() => setHistoryOutcomeFilter("all")}
                    title={isVi ? "Xóa lọc kết quả" : "Clear outcome filter"}
                    className={cn(
                      "h-5 px-1.5 gap-1 text-micro font-semibold rounded-sm",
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
                      className="px-2 font-mono text-micro font-semibold tabular-nums"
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
                    <span className="hidden lg:inline-flex h-5 items-center gap-1 font-mono text-micro leading-none tabular-nums text-muted-foreground">
                      <span className="font-sans text-micro leading-none text-muted-foreground/80">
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
                        : `size-7 pointer-fine:size-5 ${PHONE_CHROME_SIZE_SM} rounded-md`,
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
                  <span className="text-xs font-medium text-foreground">
                    {isVi ? "Hiển thị & bộ lọc" : "Display & filters"}
                  </span>
                  <button
                    type="button"
                    onClick={onOpenOverlaySettings}
                    className="text-micro text-primary hover:underline cursor-pointer"
                  >
                    {isVi ? "Nâng cao" : "Advanced"}
                  </button>
                </div>

                {/* History Outcome Filter */}
                {activeTab === "history" && (
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-border-subtle">
                    <span className="text-micro font-semibold text-foreground">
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
                              "h-6 px-2 text-micro font-medium",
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
                    <span className="text-micro font-semibold text-foreground">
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
                            "h-7 gap-1 px-1.5 text-micro",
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
                    <span className="text-micro text-foreground">
                      {isVi ? "Vị thế đang mở (MT5)" : "Open positions"}
                    </span>
                    <Switch
                      label={isVi ? "Vị thế đang mở (MT5)" : "Open positions"}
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
                    <span className="text-micro text-foreground">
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
                    <span className="text-micro text-foreground">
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
                    <span className="text-micro text-foreground">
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
                      "h-6 min-h-0 w-6 min-w-6 sm:w-auto sm:px-2 gap-1.5 rounded-lg text-micro font-medium hover:not-disabled:border-primary/45 hover:not-disabled:bg-primary/10 hover:not-disabled:text-primary",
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

        {/* Mobile-only Compact Telemetry Strip (stays open on every tab for uniform dock height) */}
        <CollapsibleContent
          open={!isChartMaximized}
          className="sm:hidden"
          innerClassName={cn(
            "flex items-center justify-between gap-2 px-2.5 py-0.5 min-h-[32px] border-t border-border-subtle dark:border-white/[0.08] text-micro text-muted-foreground",
            FROSTED_PANEL_CHROME,
          )}
        >
            {activeTab === "signals" ? (
              <>
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  <span className="text-foreground font-semibold truncate">
                    {isVi ? "Tín hiệu" : "Signals"}
                  </span>
                  <span className="font-mono tabular-nums text-muted-foreground shrink-0">
                    {signals.length}
                  </span>
                  <span className="text-border/60 shrink-0">·</span>
                  <span className="font-mono tabular-nums truncate">{symbol}</span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-pressed={showMobileSearch}
                  aria-label={isVi ? "Tìm tín hiệu" : "Search signals"}
                  onClick={() => setMobileSearchOpen((prev) => !prev)}
                  className={cn(
                    "size-7 rounded-md shrink-0 text-muted-foreground",
                    showMobileSearch && "bg-primary/10 text-primary",
                  )}
                >
                  <SearchIcon className="size-3.5" />
                </Button>
              </>
            ) : activeTab === "news" ? (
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
                    className="h-5 px-1.5 font-mono text-micro font-semibold tabular-nums shrink-0"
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
                <span className="inline-flex items-center gap-1.5 font-mono text-micro tabular-nums min-w-0 truncate">
                  <span>
                    {isVi ? "Limit" : "Limit"} {openOrdersLimitCount}
                  </span>
                  <span className="text-muted-foreground/50">·</span>
                  <span>
                    {demo ? "Stop" : isVi ? "TP / SL" : "TP / SL"} {openOrdersConditionalCount}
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
                            "h-full px-1.5 text-micro font-medium rounded-sm!",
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
                  <span className="hidden min-[380px]:inline font-mono tabular-nums text-micro shrink-0">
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
                    className="px-2 font-mono text-micro font-semibold tabular-nums shrink-0"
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
              proprAccountId={proprAccountId}
              proprPositions={proprPositions}
              openOrders={openOrders}
              proprAccount={proprAccount}
              proprDailyMetrics={proprDailyMetrics}
              onRefreshPropr={onRefreshPropr}
              onSelectSymbol={onSelectSymbol}
              disableInnerScroll={disableInnerScroll}
            />
          )}

          {activeTab === "orders" && (
            demo ? (
              <DemoOrders
                vi={isVi}
                select={onSelectSymbol}
                deck={positionsViewMode === "deck"}
                ids={filteredOpenOrders.map((o) => o.orderId)}
                orderCardClassName={FROSTED_PANEL_CARD_INTERACTIVE}
                disableInnerScroll={disableInnerScroll}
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
              disableInnerScroll={disableInnerScroll}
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
              mobileSearchOpen={showMobileSearch}
              onToggleMobileSearch={() => setMobileSearchOpen((prev) => !prev)}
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
    </div>
  );
});
