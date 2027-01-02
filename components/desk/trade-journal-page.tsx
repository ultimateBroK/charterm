"use client";

import { isMt5Enabled, useMt5Enabled } from "@/lib/mt5/enabled";
import { useEffect, useState, useMemo, useCallback, useRef } from "react";
import { useActiveScrollIntoView } from "@/hooks/use-active-scroll-into-view";
import { useMt5AutoRefresh } from "@/lib/mt5/use-mt5-auto-refresh";
import type { Mt5AccountSummary, Mt5HistoryTrade, Mt5Position } from "@/lib/mt5/types";
import {
  getJournalEntries,
  hydrateJournalEntriesFromServer,
  exportJournalToCsv,
  exportJournalToMarkdown,
  type TradeJournalEntry,
  COMMON_SMC_TAGS,
} from "@/lib/desk/trade-journal-storage";
import { deskToast } from "@/lib/ui/toaster";
import {
  analyzeBehavioralBiases,
  getNetTradePnl,
  parseDateMs,
} from "@/lib/desk/behavioral-bias-engine";
import {
  JOURNAL_DISPLAY_OFFSET_HOURS,
  formatJournalShortTime,
  getJournalTradeDateKey,
  getJournalTradeTimeStr,
  formatJournalDayGroupLabel,
} from "@/lib/desk/trade-journal-time";
import { useDisplayTimezone } from "@/lib/time/use-display-timezone";
import { calculateCalendarMonth, toDateKey } from "@/lib/mt5/calendar-calc";
import { TradeChartReviewDialog } from "./trade-chart-review-dialog";
import { calculatePipDifference } from "@/lib/forex/instruments";
import { formatCurrency, formatTradePrice } from "@/lib/common/formatting";
import { formatTradeDuration } from "@/lib/telegram/formatters";
import { DirectionBadge } from "@/components/trading/trading-atoms";
import { useI18n } from "@/lib/i18n";
import { Spinner } from "@/components/panelui/spinner";
import { useOptionalPortfolioMt5Data } from "@/lib/mt5/use-mt5-portfolio-data";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { FROSTED_CARD_SURFACE } from "@/components/panelui/frosted-surface";
import { RollingNumber } from "@/components/panelui/rolling-number";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/panelui/table";
import {
  BookOpenIcon,
  RefreshCwIcon,
  DownloadIcon,
  SearchIcon,
  TableIcon,
  LayoutGridIcon,
  CalendarIcon,
  FileSpreadsheetIcon,
  FileTextIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  SlidersHorizontalIcon,
  XIcon,
  BookmarkIcon,
  CheckIcon,
  AlertTriangleIcon,
  Trash2Icon,
} from "lucide-react";
import { Menu } from "@/components/panelui/menu";
import { Select } from "@/components/panelui/select";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/panelui/popover";
import { cn } from "@/lib/utils";

type CategoryTab = "all" | "history" | "positions";
type TimeFilter = "all" | "today" | "7d" | "month";
type OutcomeFilter = "all" | "win" | "loss";
type DirectionFilter = "all" | "BUY" | "SELL";
type ViewMode = "table" | "cards" | "calendar";

type SavedJournalView = {
  id: string;
  name: string;
  categoryTab: CategoryTab;
  timeFilter: TimeFilter;
  outcomeFilter: OutcomeFilter;
  directionFilter: DirectionFilter;
  symbolFilter: string;
  tagFilter: string;
  viewMode: ViewMode;
};

const SAVED_VIEWS_KEY = "charterm:journal-saved-views";

export type JournalTradeRow = (Mt5HistoryTrade | Mt5Position) & { isClosedTrade: boolean };

export function computeJournalSummary(
  trades: readonly JournalTradeRow[],
  journalEntries: Record<number, TradeJournalEntry>,
) {
  let wins = 0;
  let losses = 0;
  let grossWin = 0;
  let grossLossAbs = 0;
  let netPnl = 0;
  let reviewed = 0;

  for (const trade of trades) {
    const net = trade.isClosedTrade ? getNetTradePnl(trade as Mt5HistoryTrade) : trade.profit;
    netPnl += net;
    if (net > 0) {
      wins++;
      grossWin += net;
    } else if (net < 0) {
      losses++;
      grossLossAbs += Math.abs(net);
    }
    const entry = journalEntries[trade.ticket];
    if (entry && (entry.notes?.trim() || entry.tags?.length || entry.grade)) {
      reviewed++;
    }
  }

  const total = trades.length;
  return {
    total,
    wins,
    losses,
    winRate: total > 0 ? (wins / total) * 100 : 0,
    netPnl,
    avgWin: wins > 0 ? grossWin / wins : 0,
    avgLoss: losses > 0 ? -(grossLossAbs / losses) : 0,
    reviewed,
  };
}

function computeRMultiple(trade: Mt5HistoryTrade | Mt5Position, _entry?: TradeJournalEntry): number | null {
  const sl = trade.sl;
  const exitPrice = "closePrice" in trade ? trade.closePrice : trade.currentPrice;
  if (sl && sl > 0 && Math.abs(trade.openPrice - sl) > 1e-6 && exitPrice != null) {
    const risk = Math.abs(trade.openPrice - sl);
    const move = trade.type === "BUY" ? exitPrice - trade.openPrice : trade.openPrice - exitPrice;
    return Number((move / risk).toFixed(1));
  }
  return null;
}

export function TradeJournalPage() {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const tz = useDisplayTimezone();
  const displayOffsetHours = tz.offsetHours;
  const shared = useOptionalPortfolioMt5Data();

  // Standalone fallback state when rendered outside PortfolioMt5Provider
  const { autoRefreshSec, refreshIntervalMs } = useMt5AutoRefresh();
  const mt5Enabled = useMt5Enabled();
  const [localAccount, setLocalAccount] = useState<Mt5AccountSummary | null>(null);
  const [localPositions, setLocalPositions] = useState<Mt5Position[]>([]);
  const [localHistory, setLocalHistory] = useState<Mt5HistoryTrade[]>([]);
  const [localServerOffsetHours, setLocalServerOffsetHours] = useState<number | undefined>(undefined);
  const [localLoading, setLocalLoading] = useState<boolean>(true);
  const [localEntries, setLocalEntries] = useState<Record<number, TradeJournalEntry>>({});

  const reloadLocalEntries = useCallback(() => {
    setLocalEntries(getJournalEntries());
  }, []);

  useEffect(() => {
    if (shared) return;
    reloadLocalEntries();
    void hydrateJournalEntriesFromServer();
    const handleUpdate = () => reloadLocalEntries();
    window.addEventListener("trade-journal-updated", handleUpdate);
    return () => window.removeEventListener("trade-journal-updated", handleUpdate);
  }, [shared, reloadLocalEntries]);

  const fetchLocalData = useCallback(
    async (isManual = false) => {
      if (!isMt5Enabled()) return;
      if (isManual) setLocalLoading(true);
      try {
        const res = await fetch(
          isManual ? `/api/mt5/account?autoRefreshSec=${autoRefreshSec}` : "/api/mt5/account"
        );
        if (res.ok) {
          const data = await res.json();
          if (!isMt5Enabled()) return;
          if (data.account) setLocalAccount(data.account);
          if (Array.isArray(data.positions)) setLocalPositions(data.positions);
          if (Array.isArray(data.history)) setLocalHistory(data.history);
          if (typeof data.serverOffsetHours === "number" && Number.isFinite(data.serverOffsetHours)) {
            setLocalServerOffsetHours(data.serverOffsetHours);
          }
        }
      } catch {
        // ignore transient network errors
      } finally {
        if (isManual) setLocalLoading(false);
      }
    },
    [autoRefreshSec]
  );

  useEffect(() => {
    if (shared) return;
    if (!mt5Enabled) {
      setLocalLoading(false);
      setLocalAccount(null);
      setLocalPositions([]);
      setLocalHistory([]);
      setLocalServerOffsetHours(undefined);
      return;
    }
    void fetchLocalData(true);
    if (refreshIntervalMs > 0) {
      const interval = setInterval(() => fetchLocalData(false), refreshIntervalMs);
      return () => clearInterval(interval);
    }
  }, [shared, mt5Enabled, fetchLocalData, refreshIntervalMs]);

  const account = shared ? shared.account : localAccount;
  const positions = shared ? shared.positions : localPositions;
  const history = shared ? shared.history : localHistory;
  const serverOffsetHours = shared ? shared.serverOffsetHours : localServerOffsetHours;
  const loading = shared ? shared.loading : localLoading;
  const journalEntries = shared ? shared.journalEntries : localEntries;

  const handleRefresh = () => {
    if (shared) {
      void shared.refresh(false);
    } else {
      void fetchLocalData(true);
    }
  };

  // Review panel state
  const [selectedTrade, setSelectedTrade] = useState<(Mt5HistoryTrade | Mt5Position) | null>(null);
  const [reviewDialogOpen, setReviewDialogOpen] = useState<boolean>(false);

  // Filters & View State (<= 5 controls in toolbar)
  const [categoryTab, setCategoryTab] = useState<CategoryTab>("all");
  const [timeFilter, setTimeFilter] = useState<TimeFilter>("all");
  const [outcomeFilter, setOutcomeFilter] = useState<OutcomeFilter>("all");
  const [directionFilter, setDirectionFilter] = useState<DirectionFilter>("all");
  const [symbolFilter, setSymbolFilter] = useState<string>("all");
  const [tagFilter, setTagFilter] = useState<string>("all");
  const [dayFilter, setDayFilter] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [viewMode, setViewMode] = useState<ViewMode>("table");
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(false);

  // Saved Views
  const [savedViews, setSavedViews] = useState<SavedJournalView[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = localStorage.getItem(SAVED_VIEWS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [newViewName, setNewViewName] = useState("");

  // Auto-default to cards on mobile < 768px, table on >= 768px
  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setViewMode("cards");
    }
  }, []);

  // Calendar Month State (follows global display timezone from Settings)
  const now = useMemo(() => new Date(), []);
  const [calYear, setCalYear] = useState<number>(() =>
    new Date(now.getTime() + displayOffsetHours * 3600 * 1000).getUTCFullYear()
  );
  const [calMonth, setCalMonth] = useState<number>(() =>
    new Date(now.getTime() + displayOffsetHours * 3600 * 1000).getUTCMonth()
  );

  // Unique symbols
  const availableSymbols = useMemo(() => {
    const set = new Set<string>();
    positions.forEach((p) => set.add(p.symbol));
    history.forEach((h) => set.add(h.symbol));
    return Array.from(set).sort();
  }, [positions, history]);

  const showSymbolColumn = availableSymbols.length > 1 || symbolFilter !== "all";

  // Filtered trades list
  const filteredTrades = useMemo(() => {
    const nowMs = Date.now();
    const todayKey = toDateKey(new Date(nowMs), displayOffsetHours);
    const query = searchQuery.trim().toLowerCase();

    const list: Array<(Mt5HistoryTrade | Mt5Position) & { isClosedTrade: boolean }> = [];
    if (categoryTab === "all" || categoryTab === "history") {
      list.push(...history.map((h) => ({ ...h, isClosedTrade: true })));
    }
    if (categoryTab === "all" || categoryTab === "positions") {
      list.push(...positions.map((p) => ({ ...p, isClosedTrade: false })));
    }

    return list
      .filter((trade) => {
        if (symbolFilter !== "all" && trade.symbol !== symbolFilter) return false;
        if (directionFilter !== "all" && trade.type !== directionFilter) return false;
        if (outcomeFilter === "win" && trade.profit <= 0) return false;
        if (outcomeFilter === "loss" && trade.profit >= 0) return false;

        if (dayFilter && getJournalTradeDateKey(trade, serverOffsetHours, displayOffsetHours) !== dayFilter) return false;

        const tradeTimeStr = getJournalTradeTimeStr(trade);
        if (timeFilter !== "all" && tradeTimeStr) {
          const tradeTs = parseDateMs(tradeTimeStr, serverOffsetHours);
          if (timeFilter === "today" && getJournalTradeDateKey(trade, serverOffsetHours, displayOffsetHours) !== todayKey) return false;
          if (timeFilter === "7d" && nowMs - tradeTs > 7 * 24 * 3600 * 1000) return false;
          if (timeFilter === "month" && nowMs - tradeTs > 30 * 24 * 3600 * 1000) return false;
        }

        const entry = journalEntries[trade.ticket];
        if (tagFilter !== "all" && !entry?.tags?.includes(tagFilter)) return false;

        if (query) {
          const matchTicket = trade.ticket.toString().includes(query);
          const matchSymbol = trade.symbol.toLowerCase().includes(query);
          const matchNotes = entry?.notes?.toLowerCase().includes(query);
          const matchTags = entry?.tags?.some((t) => t.toLowerCase().includes(query));
          const exitPriceForSearch = "closePrice" in trade ? trade.closePrice : trade.currentPrice;
          const matchPrice =
            String(trade.openPrice).includes(query) ||
            formatTradePrice(trade.openPrice, trade.symbol).includes(query) ||
            (exitPriceForSearch != null &&
              formatTradePrice(exitPriceForSearch, trade.symbol).includes(query));
          if (!matchTicket && !matchSymbol && !matchNotes && !matchTags && !matchPrice) return false;
        }

        return true;
      })
      .sort((a, b) => {
        const timeA = parseDateMs(getJournalTradeTimeStr(a), serverOffsetHours);
        const timeB = parseDateMs(getJournalTradeTimeStr(b), serverOffsetHours);
        return timeB - timeA;
      });
  }, [
    categoryTab,
    history,
    positions,
    symbolFilter,
    directionFilter,
    outcomeFilter,
    dayFilter,
    timeFilter,
    tagFilter,
    searchQuery,
    journalEntries,
    serverOffsetHours,
    displayOffsetHours,
  ]);

  const hasAnyTagsInView = useMemo(
    () =>
      filteredTrades.some((t) => {
        const entry = journalEntries[t.ticket];
        return Boolean(entry?.tags?.length || entry?.grade);
      }),
    [filteredTrades, journalEntries]
  );

  // Group trades by day + compute running cumulative P&L from oldest day to newest day
  const dayGroups = useMemo(() => {
    const map = new Map<
      string,
      {
        dateKey: string;
        trades: typeof filteredTrades;
        dayPnl: number;
        wins: number;
        losses: number;
      }
    >();

    for (const trade of filteredTrades) {
      const key = getJournalTradeDateKey(trade, serverOffsetHours, displayOffsetHours);
      const existing = map.get(key) || { dateKey: key, trades: [], dayPnl: 0, wins: 0, losses: 0 };
      const net = trade.isClosedTrade ? getNetTradePnl(trade as Mt5HistoryTrade) : trade.profit;
      existing.trades.push(trade);
      existing.dayPnl += net;
      if (net > 0) existing.wins++;
      else if (net < 0) existing.losses++;
      map.set(key, existing);
    }

    // Sort chronologically ascending to compute running cumulative PnL, then reverse for display
    const asc = Array.from(map.values()).sort((a, b) => a.dateKey.localeCompare(b.dateKey));
    let running = 0;
    const withCum = asc.map((g) => {
      running += g.dayPnl;
      return { ...g, cumulativePnl: running };
    });

    return withCum.reverse();
  }, [filteredTrades, serverOffsetHours, displayOffsetHours]);

  const journalSummary = useMemo(
    () => computeJournalSummary(filteredTrades, journalEntries),
    [filteredTrades, journalEntries],
  );

  // Calendar 4-state data (links P&L with rule violations per §6.7)
  const calendarData = useMemo(() => {
    if (!account) return null;
    const monthModel = calculateCalendarMonth(history, account, calYear, calMonth, now, {
      timeZoneOffsetHours: displayOffsetHours,
      serverOffsetHours,
    });
    const bias = analyzeBehavioralBiases(history, journalEntries, undefined, serverOffsetHours);
    const violationsByDay = new Map<string, number>();

    for (const c of bias.comparisons) {
      if (c.ruleViolated && c.ruleViolated !== "ProtectiveExit") {
        const ms = parseDateMs(c.closeTime || c.openTime, serverOffsetHours);
        if (ms) {
          const dk = toDateKey(new Date(ms), displayOffsetHours);
          violationsByDay.set(dk, (violationsByDay.get(dk) || 0) + 1);
        }
      }
    }

    return { monthModel, violationsByDay };
  }, [account, history, journalEntries, calYear, calMonth, now, serverOffsetHours, displayOffsetHours]);

  const handleOpenTradeReview = (trade: Mt5HistoryTrade | Mt5Position) => {
    setSelectedTrade(trade);
    setReviewDialogOpen(true);
  };

  const handleSaveView = () => {
    const trimmed = newViewName.trim();
    if (!trimmed) return;
    const nextView: SavedJournalView = {
      id: `${Date.now()}`,
      name: trimmed,
      categoryTab,
      timeFilter,
      outcomeFilter,
      directionFilter,
      symbolFilter,
      tagFilter,
      viewMode,
    };
    const next = [...savedViews, nextView];
    setSavedViews(next);
    setNewViewName("");
    try {
      localStorage.setItem(SAVED_VIEWS_KEY, JSON.stringify(next));
      deskToast.success(isVi ? `Đã lưu khung nhìn "${trimmed}"` : `Saved view "${trimmed}"`, {
        duration: 2400,
      });
    } catch {
      deskToast.error(isVi ? "Không thể lưu khung nhìn vào trình duyệt" : "Could not save view locally");
    }
  };

  const handleApplyView = (v: SavedJournalView) => {
    setCategoryTab(v.categoryTab);
    setTimeFilter(v.timeFilter);
    setOutcomeFilter(v.outcomeFilter);
    setDirectionFilter(v.directionFilter);
    setSymbolFilter(v.symbolFilter);
    setTagFilter(v.tagFilter);
    setViewMode(v.viewMode);
    setMoreFiltersOpen(false);
  };

  const handleDeleteView = (id: string) => {
    const next = savedViews.filter((v) => v.id !== id);
    setSavedViews(next);
    try {
      localStorage.setItem(SAVED_VIEWS_KEY, JSON.stringify(next));
      deskToast.success(isVi ? "Đã xóa khung nhìn" : "Deleted saved view", {
        duration: 2000,
      });
    } catch {
      deskToast.error(isVi ? "Không thể cập nhật khung nhìn đã lưu" : "Could not update saved views");
    }
  };

  const secondaryFilterCount =
    (directionFilter !== "all" ? 1 : 0) +
    (tagFilter !== "all" ? 1 : 0) +
    (symbolFilter !== "all" ? 1 : 0) +
    (dayFilter ? 1 : 0);

  const fmtUsd = (v: number, showSign = false) =>
    formatCurrency(v, { showSign, currencySymbol: "$" });

  const categoryStripRef = useRef<HTMLDivElement>(null);
  useActiveScrollIntoView(categoryStripRef, {
    activeSelector: '[aria-pressed="true"]',
    axis: "horizontal",
    align: "center",
  });

  const timeOptions = [
    { value: "all", label: isVi ? "Mọi lúc" : "All time" },
    { value: "today", label: isVi ? "Hôm nay" : "Today" },
    { value: "7d", label: isVi ? "7 ngày" : "7 days" },
    { value: "month", label: isVi ? "30 ngày" : "30 days" },
  ];
  const outcomeOptions = [
    { value: "all", label: isVi ? "Mọi kết quả" : "All outcomes" },
    { value: "win", label: isVi ? "Lệnh lãi" : "Winners only" },
    { value: "loss", label: isVi ? "Lệnh lỗ" : "Losers only" },
  ];
  const quickFilters = (
    <>
      {/* Control 3: Time Chip Select */}
      <Select
        value={timeFilter}
        onValueChange={(v) => {
          if (v !== null) setTimeFilter(v as TimeFilter);
        }}
        items={timeOptions}
      >
        <Select.Trigger size="sm" aria-label={isVi ? "Thời gian" : "Time range"} className="h-9 sm:h-8 px-2.5 text-xs w-full sm:w-auto gap-1">
          <Select.Value />
        </Select.Trigger>
        <Select.Content positionerClassName="z-[110]" align="end" className="text-xs">
          {timeOptions.map(({ value, label }) => (
            <Select.Item key={value} value={value}>{label}</Select.Item>
          ))}
        </Select.Content>
      </Select>

      {/* Control 4: Outcome Chip Select */}
      <Select
        value={outcomeFilter}
        onValueChange={(v) => {
          if (v !== null) setOutcomeFilter(v as OutcomeFilter);
        }}
        items={outcomeOptions}
      >
        <Select.Trigger size="sm" aria-label={isVi ? "Kết quả" : "Outcome"} className="h-9 sm:h-8 px-2.5 text-xs w-full sm:w-auto gap-1">
          <Select.Value />
        </Select.Trigger>
        <Select.Content positionerClassName="z-[110]" align="end" className="text-xs">
          {outcomeOptions.map(({ value, label }) => (
            <Select.Item key={value} value={value}>{label}</Select.Item>
          ))}
        </Select.Content>
      </Select>
    </>
  );

  return (
    <div className="w-full text-foreground flex flex-col gap-2 min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-hidden">
      {/* Compact Journal Toolbar (<= 5 filter controls) */}
      <div className={cn("shrink-0 rounded-2xl p-1.5 space-y-1.5 border border-foreground/[0.14] dark:border-white/[0.16] bg-card dark:bg-black shadow-none", FROSTED_CARD_SURFACE)}>
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Control 1: Category Segmented Pills */}
          <ButtonGroup
            ref={categoryStripRef}
            aria-label={isVi ? "Danh mục lệnh" : "Trade category"}
            className="max-sm:w-full max-sm:*:flex-1 max-w-full overflow-x-auto scrollbar-none"
          >
            {[
              { id: "all", label: isVi ? `Tất cả ${history.length + positions.length}` : `All ${history.length + positions.length}` },
              { id: "history", label: isVi ? `Đã đóng ${history.length}` : `Closed ${history.length}` },
              { id: "positions", label: isVi ? `Đang mở ${positions.length}` : `Open ${positions.length}` },
            ].map((tab) => (
              <Button
                key={tab.id}
                variant="ghost"
                size="xs"
                aria-pressed={categoryTab === tab.id}
                onClick={() => setCategoryTab(tab.id as CategoryTab)}
                className="h-9 sm:h-7 px-1 sm:px-2.5 text-micro sm:text-xs font-medium shrink-0"
              >
                {tab.label}
              </Button>
            ))}
          </ButtonGroup>

          <div className="hidden sm:block flex-1 min-w-[12px]" />

          {/* Control 2: Search */}
          <div className="relative min-w-0 max-sm:flex-1 sm:w-52">
            <SearchIcon className="size-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label={isVi ? "Tìm giao dịch" : "Search trades"}
              placeholder={isVi ? "Tìm ticket, giá, ghi chú…" : "Search ticket, price, notes…"}
              className="w-full h-9 sm:h-8 pl-8 pr-3 text-xs bg-background/70 dark:bg-black/45 border border-border/70 dark:border-white/[0.10] rounded-lg text-foreground placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:border-border-strong transition-colors"
            />
          </div>

          <div className="hidden sm:contents">{quickFilters}</div>

          {/* Control 5: More Filters + Saved Views Popover */}
          <Popover open={moreFiltersOpen} onOpenChange={setMoreFiltersOpen}>
            <PopoverTrigger
              render={
                <Button
                  variant="outline"
                  size="sm"
                  className={cn(
                    "max-sm:h-9 px-2.5 text-xs gap-1.5",
                    secondaryFilterCount > 0 && "border-foreground/[0.20] dark:border-white/[0.22] text-foreground bg-foreground/[0.08] dark:bg-white/[0.10] hover:not-disabled:bg-foreground/[0.12] dark:hover:not-disabled:bg-white/[0.14]"
                  )}
                >
                  <SlidersHorizontalIcon className="size-3.5" />
                  <span className="sm:hidden">{isVi ? "Bộ lọc" : "Filters"}</span>
                  <span className="hidden sm:inline">{isVi ? "Lọc thêm" : "More"}</span>
                  {secondaryFilterCount > 0 && (
                    <span className="px-1.5 rounded-full bg-foreground/[0.10] dark:bg-white/[0.14] text-foreground font-mono text-micro">
                      {secondaryFilterCount}
                    </span>
                  )}
                </Button>
              }
            />
            <PopoverContent align="end" className="w-72 max-w-[calc(100vw-1.5rem)] p-3 space-y-3 text-xs">
              <div className="grid gap-2 sm:hidden">{quickFilters}</div>
              <div className="space-y-1">
                <span className="text-micro font-semibold text-muted-foreground">
                  {isVi ? "Chiều lệnh" : "Direction"}
                </span>
                <ButtonGroup aria-label={isVi ? "Chiều lệnh" : "Direction"} className="w-full *:flex-1">
                  {(["all", "BUY", "SELL"] as const).map((dir) => (
                    <Button
                      key={dir}
                      variant="ghost"
                      size="xs"
                      aria-pressed={directionFilter === dir}
                      onClick={() => setDirectionFilter(dir)}
                      className="h-7 text-xs font-semibold"
                    >
                      {dir === "all" ? (isVi ? "Tất cả" : "All") : dir}
                    </Button>
                  ))}
                </ButtonGroup>
              </div>

              {availableSymbols.length > 1 && (
                <div className="space-y-1">
                  <span className="text-micro font-semibold text-muted-foreground">
                    Symbol
                  </span>
                  <Select
                    value={symbolFilter}
                    onValueChange={(v) => {
                      if (v !== null) setSymbolFilter(v);
                    }}
                    items={[
                      { value: "all", label: isVi ? `Tất cả (${availableSymbols.length})` : `All (${availableSymbols.length})` },
                      ...availableSymbols.map((sym) => ({ value: sym, label: sym })),
                    ]}
                  >
                    <Select.Trigger size="sm" aria-label={isVi ? "Mã giao dịch" : "Symbol"} className="h-8 text-xs w-full">
                      <Select.Value />
                    </Select.Trigger>
                    <Select.Content positionerClassName="z-[110]">
                      <Select.Item value="all">{isVi ? `Tất cả (${availableSymbols.length})` : `All (${availableSymbols.length})`}</Select.Item>
                      {availableSymbols.map((sym) => (
                        <Select.Item key={sym} value={sym}>{sym}</Select.Item>
                      ))}
                    </Select.Content>
                  </Select>
                </div>
              )}

              <div className="space-y-1">
                <span className="text-micro font-semibold text-muted-foreground">
                  Setup Tag
                </span>
                <Select
                  value={tagFilter}
                  onValueChange={(v) => {
                    if (v !== null) setTagFilter(v);
                  }}
                  items={[
                    { value: "all", label: isVi ? "Tất cả tags" : "All tags" },
                    ...COMMON_SMC_TAGS.map((tag) => ({ value: tag, label: tag })),
                  ]}
                >
                  <Select.Trigger size="sm" aria-label={isVi ? "Nhãn chiến thuật" : "Setup tag"} className="h-8 text-xs w-full">
                    <Select.Value />
                  </Select.Trigger>
                  <Select.Content positionerClassName="z-[110]" className="max-h-60">
                    <Select.Item value="all">{isVi ? "Tất cả tags" : "All tags"}</Select.Item>
                    {COMMON_SMC_TAGS.map((tag) => (
                      <Select.Item key={tag} value={tag}>{tag}</Select.Item>
                    ))}
                  </Select.Content>
                </Select>
              </div>

              {/* Saved Views */}
              <div className="pt-2 border-t border-border/50 space-y-2">
                <div className="flex items-center gap-1.5 text-micro font-semibold text-muted-foreground">
                  <BookmarkIcon className="size-3" />
                  <span>{isVi ? "Khung nhìn đã lưu" : "Saved views"}</span>
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newViewName}
                    onChange={(e) => setNewViewName(e.target.value)}
                    placeholder={isVi ? "Tên khung nhìn…" : "View name…"}
                    className="min-w-0 flex-1 h-8 px-2 text-xs rounded border border-border/50 bg-background/60 focus-visible:outline-none focus-visible:border-primary/50 focus-visible:ring-1 focus-visible:ring-ring"
                  />
                  <Button size="xs" variant="outline" onClick={handleSaveView}>
                    {isVi ? "Lưu" : "Save"}
                  </Button>
                </div>
                {savedViews.length > 0 && (
                  <div className="space-y-1 max-h-28 overflow-y-auto">
                    {savedViews.map((v) => (
                      <div key={v.id} className="flex items-center justify-between gap-1 px-2 py-1 rounded bg-slate-900/[0.045] dark:bg-black border border-transparent dark:border-white/[0.09] hover:border-border/50 dark:hover:border-primary/40 transition-colors">
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => handleApplyView(v)}
                          className="h-auto p-0 justify-start text-left text-xs hover:not-disabled:text-primary hover:not-disabled:bg-transparent truncate flex-1"
                        >
                          {v.name}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => handleDeleteView(v.id)}
                          className="size-6 text-muted-foreground hover:not-disabled:text-bear hover:not-disabled:bg-transparent"
                          aria-label="Delete view"
                        >
                          <Trash2Icon className="size-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </PopoverContent>
          </Popover>

          <div className="flex w-full items-center gap-2 sm:contents">
            {/* View Switcher: Table | Cards | Calendar (Theo ngày) */}
            <ButtonGroup aria-label={isVi ? "Chế độ hiển thị" : "View mode"} className="shrink-0 max-sm:mr-auto max-sm:*:h-9 max-sm:*:w-11">
              <Button
                variant="ghost"
                size="icon-xs"
                aria-pressed={viewMode === "table"}
                onClick={() => setViewMode("table")}
                aria-label={isVi ? "Bảng nhóm theo ngày" : "Grouped table"}
                title={isVi ? "Bảng nhóm theo ngày" : "Grouped table"}
              >
                <TableIcon className="size-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon-xs"
                aria-pressed={viewMode === "cards"}
                onClick={() => setViewMode("cards")}
                aria-label={isVi ? "Thẻ gọn (Mobile)" : "Compact cards"}
                title={isVi ? "Thẻ gọn (Mobile)" : "Compact cards"}
              >
                <LayoutGridIcon className="size-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="xs"
                aria-pressed={viewMode === "calendar"}
                onClick={() => setViewMode("calendar")}
                className="gap-1 px-2 font-medium"
                aria-label={isVi ? "Lịch theo ngày (4 trạng thái)" : "By Day Calendar"}
                title={isVi ? "Lịch theo ngày (4 trạng thái)" : "By Day Calendar"}
              >
                <CalendarIcon className="size-3.5" />
              </Button>
            </ButtonGroup>

            {/* Export + Refresh */}
            <Menu>
              <Menu.Trigger
                render={
                  <Button
                    variant="outline"
                    size="sm"
                    className="px-2 text-xs gap-1"
                    aria-label={isVi ? "Xuất nhật ký" : "Export journal"} title={isVi ? "Xuất nhật ký" : "Export journal"}
                  />
                }
              >
                <DownloadIcon className="size-3.5 text-muted-foreground" />
                <ChevronDownIcon className="size-3 text-muted-foreground" />
              </Menu.Trigger>
              <Menu.Content align="end" className="min-w-44">
                <Menu.Item onClick={() => exportJournalToCsv(history, journalEntries)}>
                  <FileSpreadsheetIcon  />
                  <span>{isVi ? "Xuất CSV" : "Export CSV"}</span>
                </Menu.Item>
                <Menu.Item onClick={() => exportJournalToMarkdown(history, journalEntries, isVi)}>
                  <FileTextIcon  />
                  <span>{isVi ? "Xuất Markdown" : "Export Markdown"}</span>
                </Menu.Item>
              </Menu.Content>
            </Menu>

            <Button
              variant="ghost"
              size="icon-sm"
              onClick={handleRefresh}
              disabled={loading}
              className="text-muted-foreground"
              aria-label={isVi ? "Làm mới" : "Refresh"} title={isVi ? "Làm mới" : "Refresh"}
            >
              {loading ? (
                <Spinner variant="dither" size="sm" aria-hidden="true" role={undefined} className="text-primary" />
              ) : (
                <RefreshCwIcon className="size-3.5" />
              )}
            </Button>
          </div>
        </div>

        {/* Explicit Active Filter Chips (always visible when active) */}
        {(secondaryFilterCount > 0 || timeFilter !== "all" || outcomeFilter !== "all") && (
          <div className="flex items-center gap-1.5 flex-wrap pt-1 border-t border-border/40 text-micro">
            <span className="text-muted-foreground font-medium">
              {isVi ? "Đang lọc:" : "Active:"}
            </span>
            {timeFilter !== "all" && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setTimeFilter("all")}
                className="h-auto gap-1 px-2 py-0.5 rounded-full bg-foreground/[0.06] dark:bg-white/[0.08] text-foreground border-foreground/[0.14] dark:border-white/[0.16] hover:not-disabled:bg-foreground/[0.10] dark:hover:not-disabled:bg-white/[0.12]"
              >
                <span>{timeOptions.find((item) => item.value === timeFilter)?.label}</span>
                <XIcon className="size-3" />
              </Button>
            )}
            {outcomeFilter !== "all" && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setOutcomeFilter("all")}
                className="h-auto gap-1 px-2 py-0.5 rounded-full bg-foreground/[0.06] dark:bg-white/[0.08] text-foreground border-foreground/[0.14] dark:border-white/[0.16] hover:not-disabled:bg-foreground/[0.10] dark:hover:not-disabled:bg-white/[0.12]"
              >
                <span>{outcomeFilter === "win" ? (isVi ? "Lãi" : "Win") : (isVi ? "Lỗ" : "Loss")}</span>
                <XIcon className="size-3" />
              </Button>
            )}
            {directionFilter !== "all" && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDirectionFilter("all")}
                className="h-auto gap-1 px-2 py-0.5 rounded-full bg-foreground/[0.06] dark:bg-white/[0.08] text-foreground border-foreground/[0.14] dark:border-white/[0.16] hover:not-disabled:bg-foreground/[0.10] dark:hover:not-disabled:bg-white/[0.12]"
              >
                <span>{directionFilter}</span>
                <XIcon className="size-3" />
              </Button>
            )}
            {symbolFilter !== "all" && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSymbolFilter("all")}
                className="h-auto gap-1 px-2 py-0.5 rounded-full bg-foreground/[0.06] dark:bg-white/[0.08] text-foreground border-foreground/[0.14] dark:border-white/[0.16] hover:not-disabled:bg-foreground/[0.10] dark:hover:not-disabled:bg-white/[0.12]"
              >
                <span>{symbolFilter}</span>
                <XIcon className="size-3" />
              </Button>
            )}
            {tagFilter !== "all" && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setTagFilter("all")}
                className="h-auto gap-1 px-2 py-0.5 rounded-full bg-foreground/[0.06] dark:bg-white/[0.08] text-foreground border-foreground/[0.14] dark:border-white/[0.16] hover:not-disabled:bg-foreground/[0.10] dark:hover:not-disabled:bg-white/[0.12]"
              >
                <span>Tag: {tagFilter}</span>
                <XIcon className="size-3" />
              </Button>
            )}
            {dayFilter && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDayFilter(null)}
                className="h-auto gap-1 px-2 py-0.5 rounded-full bg-foreground/[0.06] dark:bg-white/[0.08] text-foreground border-foreground/[0.14] dark:border-white/[0.16] hover:not-disabled:bg-foreground/[0.10] dark:hover:not-disabled:bg-white/[0.12]"
              >
                <span>{dayFilter}</span>
                <XIcon className="size-3" />
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Compact single-line summary strip */}
      {journalSummary.total > 0 && (
        <div
          data-slot="journal-summary-strip"
          className={cn(
            "shrink-0 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 rounded-2xl px-3 py-2 text-micro font-mono tabular-nums border border-foreground/[0.14] dark:border-white/[0.16] bg-card dark:bg-black shadow-none",
            FROSTED_CARD_SURFACE,
          )}
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-baseline gap-1 text-muted-foreground">
              <span className="font-sans">{isVi ? "Số lệnh" : "Trades"}</span>
              <strong className="text-foreground">{journalSummary.total}</strong>
            </span>
            <span className="hidden sm:inline-block h-3 w-px bg-border/60" aria-hidden="true" />
            <span className="inline-flex items-baseline gap-1 text-muted-foreground">
              <span className="font-sans">{isVi ? "Tỷ lệ thắng" : "Win rate"}</span>
              <strong className="text-foreground">{journalSummary.winRate.toFixed(1)}%</strong>
              <span className="text-muted-foreground/80">
                ({journalSummary.wins}W · {journalSummary.losses}L)
              </span>
            </span>
            <span className="hidden sm:inline-block h-3 w-px bg-border/60" aria-hidden="true" />
            <span className="inline-flex items-baseline gap-1 text-muted-foreground">
              <span className="font-sans">{isVi ? "Tổng ròng" : "Net P&L"}</span>
              <strong className={journalSummary.netPnl >= 0 ? "text-bull" : "text-bear"}>
                {fmtUsd(journalSummary.netPnl, true)}
              </strong>
            </span>
            <span className="hidden md:inline-block h-3 w-px bg-border/60" aria-hidden="true" />
            <span className="hidden md:inline-flex items-baseline gap-1 text-muted-foreground">
              <span className="font-sans">{isVi ? "TB W/L" : "Avg W/L"}</span>
              <span className="text-bull">+${journalSummary.avgWin.toFixed(2)}</span>
              <span>/</span>
              <span className="text-bear">
                {journalSummary.avgLoss < 0 ? `-$${Math.abs(journalSummary.avgLoss).toFixed(2)}` : "$0.00"}
              </span>
            </span>
          </div>
          <span className="inline-flex items-baseline gap-1 text-muted-foreground">
            <span className="font-sans">{isVi ? "Đã ghi chú" : "Reviewed"}</span>
            <strong className="text-foreground">
              {journalSummary.reviewed}/{journalSummary.total}
            </strong>
          </span>
        </div>
      )}

      {/* Main Surface Content */}
      {viewMode === "calendar" && calendarData ? (() => {
        const monthCells = calendarData.monthModel.calendarGrid.filter(
          (c): c is NonNullable<typeof c> => Boolean(c)
        );
        const activeCells = monthCells.filter((c) => c.tradesCount > 0);
        const monthNetPnl = activeCells.reduce((sum, c) => sum + c.netPnl, 0);
        const monthWinDays = activeCells.filter((c) => c.netPnl > 0).length;
        const monthLossDays = activeCells.filter((c) => c.netPnl < 0).length;
        const weekCount = Math.ceil(calendarData.monthModel.calendarGrid.length / 7);

        return (
          /* AMOLED Day Calendar View */
          <div className={cn("rounded-2xl p-3 sm:p-4 flex flex-col gap-3 border border-foreground/[0.14] dark:border-white/[0.16] bg-card dark:bg-black shadow-none lg:flex-1 lg:min-h-0 lg:overflow-hidden", FROSTED_CARD_SURFACE)}>
            <div className="flex flex-wrap items-center justify-between gap-2.5 shrink-0">
              <div className="flex flex-wrap items-center gap-3">
                <div className="inline-flex items-center gap-1 rounded-full border border-foreground/[0.10] dark:border-white/[0.12] bg-foreground/[0.03] dark:bg-white/[0.04] p-0.5">
                  <Button
                    type="button"
                    size="icon-xs"
                    variant="ghost"
                    onClick={() => {
                      if (calMonth === 0) {
                        setCalYear((y) => y - 1);
                        setCalMonth(11);
                      } else {
                        setCalMonth((m) => m - 1);
                      }
                    }}
                    aria-label={isVi ? "Tháng trước" : "Previous month"}
                    className="size-7 rounded-full cursor-pointer text-muted-foreground hover:text-foreground"
                  >
                    <ChevronLeftIcon className="size-3.5" />
                  </Button>
                  <span className="px-2.5 text-sm font-semibold tracking-tight text-foreground whitespace-nowrap">
                    {calendarData.monthModel.monthName}
                  </span>
                  <Button
                    type="button"
                    size="icon-xs"
                    variant="ghost"
                    onClick={() => {
                      if (calMonth === 11) {
                        setCalYear((y) => y + 1);
                        setCalMonth(0);
                      } else {
                        setCalMonth((m) => m + 1);
                      }
                    }}
                    aria-label={isVi ? "Tháng sau" : "Next month"}
                    className="size-7 rounded-full cursor-pointer text-muted-foreground hover:text-foreground"
                  >
                    <ChevronRightIcon className="size-3.5" />
                  </Button>
                </div>

                <div className="inline-flex items-center gap-2 rounded-full border border-foreground/[0.08] dark:border-white/[0.10] bg-foreground/[0.025] dark:bg-white/[0.03] px-3 py-1 text-micro font-mono tabular-nums">
                  <span className={cn("font-semibold", monthNetPnl > 0 ? "text-bull" : monthNetPnl < 0 ? "text-bear" : "text-muted-foreground")}>
                    {fmtUsd(monthNetPnl, true)}
                  </span>
                  <span className="h-3 w-px bg-foreground/[0.10] dark:bg-white/[0.12]" aria-hidden="true" />
                  <span className="text-muted-foreground font-sans">
                    {activeCells.length} {isVi ? "ngày" : activeCells.length === 1 ? "day" : "days"}
                  </span>
                  <span className="text-muted-foreground/80">
                    {monthWinDays}W · {monthLossDays}L
                  </span>
                </div>
              </div>

              {/* Clean monochrome legend pills */}
              <div className="flex items-center gap-2 flex-wrap text-micro text-muted-foreground">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-foreground/[0.04] dark:bg-white/[0.04] px-2.5 py-0.5">
                  <span className="size-1.5 rounded-full bg-bull shrink-0" />
                  {isVi ? "Lãi, đúng luật" : "Win"}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-foreground/[0.04] dark:bg-white/[0.04] px-2.5 py-0.5">
                  <span className="size-1.5 rounded-full bg-warn shrink-0" />
                  {isVi ? "Lãi, phạm luật" : "Violated"}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-foreground/[0.04] dark:bg-white/[0.04] px-2.5 py-0.5">
                  <span className="size-1.5 rounded-full bg-bear shrink-0" />
                  {isVi ? "Lỗ" : "Loss"}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-foreground/[0.04] dark:bg-white/[0.04] px-2.5 py-0.5">
                  <span className="size-1.5 rounded-full bg-muted-foreground/40 shrink-0" />
                  {isVi ? "Nghỉ" : "No trades"}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 sm:gap-2 shrink-0">
              {(isVi ? ["T2", "T3", "T4", "T5", "T6", "T7", "CN"] : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]).map((d) => (
                <div key={d} className="text-center text-micro font-medium text-muted-foreground/80 py-0.5">
                  {d}
                </div>
              ))}
            </div>

            <div
              className="grid grid-cols-7 gap-1 sm:gap-2 lg:flex-1 lg:min-h-0"
              style={{ gridTemplateRows: `repeat(${weekCount}, minmax(0, 1fr))` }}
            >
              {calendarData.monthModel.calendarGrid.map((cell, idx) => {
                if (!cell) {
                  return <div key={`empty-${idx}`} className="min-h-[58px] sm:min-h-[82px] lg:min-h-0 rounded-2xl border border-transparent" />;
                }

                const violations = calendarData.violationsByDay.get(cell.dateKey) || 0;
                const hasTrades = cell.tradesCount > 0;
                const isWin = cell.netPnl > 0;
                const isLoss = cell.netPnl < 0;

                const state: "win-clean" | "win-violated" | "loss" | "idle" = !hasTrades
                  ? "idle"
                  : isWin && violations > 0
                  ? "win-violated"
                  : isWin
                  ? "win-clean"
                  : isLoss
                  ? "loss"
                  : "idle";

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    aria-label={`${cell.dateKey}, ${fmtUsd(cell.netPnl, true)}, ${violations} ${isVi ? "vi phạm" : "violations"}`}
                    disabled={!hasTrades}
                    onClick={() => {
                      if (!hasTrades) return;
                      setDayFilter(cell.dateKey);
                      setViewMode(typeof window !== "undefined" && window.innerWidth < 768 ? "cards" : "table");
                    }}
                    className={cn(
                      "min-h-[58px] sm:min-h-[82px] lg:min-h-0 p-1.5 sm:p-2.5 rounded-2xl flex flex-col justify-between text-left transition-[background-color,border-color] duration-150",
                      state === "win-clean" && "bg-bull/[0.06] dark:bg-[#04110b] border border-bull/25 dark:border-bull/30 hover:bg-bull/[0.11] dark:hover:bg-[#071c12] cursor-pointer",
                      state === "win-violated" && "bg-warn/[0.08] dark:bg-[#140e04] border border-dashed border-warn/55 hover:bg-warn/[0.13] cursor-pointer",
                      state === "loss" && "bg-bear/[0.06] dark:bg-[#140608] border border-bear/25 dark:border-bear/30 hover:bg-bear/[0.11] dark:hover:bg-[#1f0a0d] cursor-pointer",
                      state === "idle" && "bg-transparent border border-foreground/[0.06] dark:border-white/[0.06] cursor-default",
                      cell.isToday && "ring-1 ring-foreground/45 dark:ring-white/45"
                    )}
                  >
                    <div className="flex items-center justify-between w-full text-micro font-mono">
                      <span
                        className={cn(
                          "font-semibold leading-none",
                          cell.isToday
                            ? "text-foreground"
                            : hasTrades
                              ? "text-foreground/85"
                              : "text-muted-foreground/50"
                        )}
                      >
                        {cell.dayNumber}
                      </span>
                      {state === "win-clean" && <span className="size-1.5 rounded-full bg-bull shrink-0" />}
                      {state === "win-violated" && <span className="size-1.5 rounded-full bg-warn shrink-0" />}
                      {state === "loss" && <span className="size-1.5 rounded-full bg-bear shrink-0" />}
                    </div>

                    <span className="sm:hidden w-full text-center font-mono text-micro text-muted-foreground">
                      {hasTrades ? cell.tradesCount : ""}
                    </span>
                    <div className="hidden sm:flex flex-col gap-0.5 w-full font-mono tabular-nums">
                      {state !== "idle" && (
                        <>
                          <span
                            className={cn(
                              "text-xs lg:text-sm font-semibold leading-tight tracking-tight truncate",
                              state === "win-clean"
                                ? "text-bull"
                                : state === "win-violated"
                                  ? "text-warn"
                                  : "text-bear"
                            )}
                          >
                            {fmtUsd(cell.netPnl, true)}
                          </span>
                          <span className="text-micro font-sans text-muted-foreground/85 leading-none truncate">
                            {cell.tradesCount} {isVi ? "lệnh" : cell.tradesCount === 1 ? "trade" : "trades"}
                            {state === "win-violated" ? ` · ${violations} ${isVi ? "vi phạm" : "viol"}` : ""}
                          </span>
                        </>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })() : filteredTrades.length === 0 ? (
        <div className={cn("border-dashed p-10 text-center rounded-2xl space-y-2 border border-foreground/[0.14] dark:border-white/[0.16] bg-card dark:bg-black shadow-none", FROSTED_CARD_SURFACE)}>
          <BookOpenIcon className="size-7 text-muted-foreground mx-auto" />
          <div className="text-sm font-medium text-foreground">
            {isVi ? "Không tìm thấy lệnh nào phù hợp" : "No matching trades found"}
          </div>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            {isVi
              ? "Thử thay đổi bộ lọc thời gian hoặc kết nối MT5 để nạp lịch sử giao dịch."
              : "Try adjusting time filters or connect MT5 terminal to load trade history."}
          </p>
        </div>
      ) : viewMode === "cards" ? (
        /* Responsive AMOLED Trade Cards Grid */
        <div className="space-y-3 pb-1 lg:flex-1 lg:min-h-0 lg:overflow-y-auto scrollbar-thin pr-0.5">
          {dayGroups.map((group) => (
            <section key={group.dateKey} className="space-y-2">
              <div className="sticky top-0 z-10 flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[rgb(244_246_249/0.96)] dark:bg-[#090909]/95 backdrop-blur-sm border border-foreground/[0.10] dark:border-white/[0.10] text-micro">
                <div className="flex items-center gap-2 min-w-0 font-sans">
                  <span
                    className={cn(
                      "size-1.5 rounded-full shrink-0",
                      group.dayPnl > 0 ? "bg-bull" : group.dayPnl < 0 ? "bg-bear" : "bg-muted-foreground/45"
                    )}
                    aria-hidden="true"
                  />
                  <strong className="font-semibold text-foreground tracking-tight">
                    {formatJournalDayGroupLabel(group.dateKey, isVi)}
                  </strong>
                  <span className="text-muted-foreground/80">
                    {group.trades.length} {isVi ? "lệnh" : group.trades.length === 1 ? "trade" : "trades"}
                  </span>
                  <span className="inline-flex items-center rounded-full bg-foreground/[0.05] dark:bg-white/[0.06] px-2 py-0.5 font-mono text-micro text-muted-foreground tabular-nums leading-none">
                    {group.wins}W · {group.losses}L
                  </span>
                </div>
                <span
                  className={cn(
                    "font-mono text-xs font-semibold tabular-nums shrink-0",
                    group.dayPnl > 0 ? "text-bull" : group.dayPnl < 0 ? "text-bear" : "text-muted-foreground"
                  )}
                  title={`${isVi ? "Luỹ kế" : "Cumulative"}: ${fmtUsd(group.cumulativePnl, true)}`}
                >
                  {fmtUsd(group.dayPnl, true)}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
                {group.trades.map((trade) => {
                  const entry = journalEntries[trade.ticket];
                  const isClosed = trade.isClosedTrade;
                  const exitPrice = isClosed
                    ? (trade as Mt5HistoryTrade).closePrice
                    : (trade as Mt5Position).currentPrice;
                  const diff =
                    trade.type === "BUY"
                      ? (exitPrice ?? trade.openPrice) - trade.openPrice
                      : trade.openPrice - (exitPrice ?? trade.openPrice);
                  const pips = calculatePipDifference(diff, trade.symbol);
                  const rMult = computeRMultiple(trade, entry);
                  const netPnl = isClosed ? getNetTradePnl(trade as Mt5HistoryTrade) : trade.profit;
                  const closeTimeStr = isClosed ? (trade as Mt5HistoryTrade).closeTime : undefined;
                  const timeStr = formatJournalShortTime(
                    closeTimeStr || trade.openTime,
                    serverOffsetHours,
                    displayOffsetHours
                  );
                  const durationText =
                    isClosed && trade.openTime && closeTimeStr
                      ? formatTradeDuration(trade.openTime, closeTimeStr, isVi, serverOffsetHours) || "—"
                      : !isClosed
                        ? (isVi ? "Đang mở" : "Open")
                        : "—";
                  const notePreview = entry?.notes?.trim() ?? "";

                  return (
                    <div
                      key={`${trade.ticket}-${isClosed ? (trade as Mt5HistoryTrade).closeTime : trade.openTime}-${trade.volume}`}
                      data-trade-card="true"
                      role="button"
                      tabIndex={0}
                      onClick={() => handleOpenTradeReview(trade)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleOpenTradeReview(trade);
                        }
                      }}
                      className={cn(
                        "group/card rounded-2xl border border-foreground/[0.12] dark:border-white/[0.14] bg-card dark:bg-black shadow-none hover:border-foreground/[0.24] dark:hover:border-white/[0.26] hover:bg-foreground/[0.015] dark:hover:bg-[#070707] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring p-3.5 cursor-pointer flex flex-col gap-2.5 transition-[background-color,border-color] duration-150",
                        FROSTED_CARD_SURFACE
                      )}
                    >
                      {/* Row 1: Identity + Net P&L */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <DirectionBadge type={trade.type} size="xs" className="shrink-0" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 leading-tight">
                              <span className="font-mono text-xs font-bold text-foreground truncate">{trade.symbol}</span>
                              <span className="font-mono text-micro text-muted-foreground tabular-nums shrink-0">{trade.volume}</span>
                            </div>
                            <span className="font-mono text-micro text-muted-foreground/75 tabular-nums">
                              #{trade.ticket}
                            </span>
                          </div>
                        </div>

                        <div className="text-right shrink-0 font-mono tabular-nums">
                          <div
                            className={cn(
                              "text-sm font-bold leading-tight",
                              netPnl > 0 ? "text-bull" : netPnl < 0 ? "text-bear" : "text-foreground"
                            )}
                          >
                            {fmtUsd(netPnl, true)}
                          </div>
                          <div className="text-micro leading-tight mt-0.5 flex items-center justify-end gap-1.5">
                            <span className={cn(pips > 0 ? "text-bull/85" : pips < 0 ? "text-bear/85" : "text-muted-foreground")}>
                              {pips > 0 ? "+" : ""}{pips}p
                            </span>
                            {rMult !== null && (
                              <span className="text-muted-foreground">
                                {rMult > 0 ? "+" : ""}{rMult}R
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Row 2: Entry → Exit price journey */}
                      <div className="flex items-center justify-between gap-2 rounded-xl bg-foreground/[0.03] dark:bg-white/[0.03] px-2.5 py-1.5 font-mono text-xs tabular-nums">
                        <span className="text-muted-foreground truncate">
                          {formatTradePrice(trade.openPrice, trade.symbol)}
                        </span>
                        <span className="text-muted-foreground/45 shrink-0">→</span>
                        <span className="font-semibold text-foreground truncate">
                          {formatTradePrice(exitPrice, trade.symbol)}
                        </span>
                      </div>

                      {/* Row 3: Timing + Review status */}
                      <div className="flex items-center justify-between gap-2 text-micro">
                        <span className="font-mono text-muted-foreground tabular-nums whitespace-nowrap inline-flex items-center gap-1.5">
                          <span>{timeStr}</span>
                          <span className="text-muted-foreground/40">·</span>
                          <span className={cn(!isClosed && "text-bull font-sans font-medium")}>
                            {durationText}
                          </span>
                        </span>

                        <div className="flex items-center gap-1 min-w-0 justify-end">
                          {entry?.grade && (
                            <span className="shrink-0 px-1.5 py-0.5 rounded-full bg-foreground/[0.07] dark:bg-white/[0.09] font-mono font-semibold text-foreground leading-none">
                              {entry.grade}
                            </span>
                          )}
                          {entry?.tags?.[0] && (
                            <span className="truncate max-w-[110px] px-2 py-0.5 rounded-full bg-foreground/[0.04] dark:bg-white/[0.05] text-muted-foreground leading-none">
                              {entry.tags[0]}
                            </span>
                          )}
                          {!entry?.grade && !entry?.tags?.[0] && (
                            <span className="text-micro text-muted-foreground/45 group-hover/card:text-muted-foreground transition-colors truncate max-w-[110px]">
                              {notePreview || (isVi ? "Thêm ghi chú" : "Add review")}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      ) : (
        /* Desktop grouped table view (>= 768px) */
        <div className={cn("rounded-2xl overflow-hidden flex flex-col border border-foreground/[0.14] dark:border-white/[0.16] bg-card dark:bg-black shadow-none lg:flex-1 lg:min-h-0", FROSTED_CARD_SURFACE)}>
          <Table
            density="compact"
            framed
            maxHeight="calc(100vh - 220px)"
            containerClassName="flex-1 min-h-0 lg:max-h-full! scrollbar-thin"
            containerProps={{
              tabIndex: 0,
              role: "region",
              "aria-label": isVi ? "Nhật ký giao dịch" : "Trade journal",
            }}
            className="table-fixed text-body border-separate border-spacing-0"
          >
            <colgroup>
              <col style={{ width: "116px" }} />
              <col style={{ width: "120px" }} />
              <col style={{ width: "112px" }} />
              <col style={{ width: "184px" }} />
              <col style={{ width: "96px" }} />
              <col />
              <col style={{ width: "104px" }} />
              <col style={{ width: "118px" }} />
            </colgroup>
            <TableHeader className="sticky top-0 z-30! bg-[rgb(241_245_250/0.96)]! dark:bg-black! text-xs font-medium text-foreground/75 dark:text-muted-foreground [&_tr]:shadow-none!">
              <TableRow className="border-0 hover:bg-transparent">
                <TableHead
                  className="sticky left-0 top-0 z-40! h-9! in-data-[density=compact]:h-9! py-0! box-border bg-muted! dark:bg-black! border-b border-border dark:border-white/[0.10] in-data-[framed]:first:ps-3 px-2 whitespace-nowrap leading-none"
                  title={tz.iana}
                >
                  {isVi ? `Giờ (${tz.label})` : `Time (${tz.label})`}
                </TableHead>
                <TableHead className="sticky top-0 z-30! h-9! in-data-[density=compact]:h-9! py-0! box-border bg-muted! dark:bg-black! border-b border-border dark:border-white/[0.10] px-2 whitespace-nowrap leading-none">
                  {isVi ? "Mã lệnh" : "Instrument"}
                </TableHead>
                <TableHead className="sticky top-0 z-30! h-9! in-data-[density=compact]:h-9! py-0! box-border bg-muted! dark:bg-black! border-b border-border dark:border-white/[0.10] px-2 whitespace-nowrap leading-none">
                  {isVi ? "Hướng & KL" : "Side & Size"}
                </TableHead>
                <TableHead className="sticky top-0 z-30! h-9! in-data-[density=compact]:h-9! py-0! box-border bg-muted! dark:bg-black! border-b border-border dark:border-white/[0.10] px-2 whitespace-nowrap leading-none">
                  {isVi ? "Vào → Ra" : "Entry → Exit"}
                </TableHead>
                <TableHead className="sticky top-0 z-30! h-9! in-data-[density=compact]:h-9! py-0! box-border bg-muted! dark:bg-black! border-b border-border dark:border-white/[0.10] px-2 whitespace-nowrap leading-none">
                  {isVi ? "Thời gian giữ" : "Duration"}
                </TableHead>
                <TableHead className="sticky top-0 z-30! h-9! in-data-[density=compact]:h-9! py-0! box-border bg-muted! dark:bg-black! border-b border-border dark:border-white/[0.10] px-2 whitespace-nowrap leading-none">
                  {isVi ? "Setup / Ghi chú" : "Setup / Notes"}
                </TableHead>
                <TableHead align="end" className="sticky top-0 z-30! h-9! in-data-[density=compact]:h-9! py-0! box-border bg-muted! dark:bg-black! border-b border-border dark:border-white/[0.10] px-2 whitespace-nowrap leading-none">
                  Pip / R
                </TableHead>
                <TableHead align="end" className="sticky top-0 max-md:right-0 max-md:bg-card! dark:max-md:bg-black! z-30! h-9! in-data-[density=compact]:h-9! py-0! box-border bg-muted! dark:bg-black! border-b border-border dark:border-white/[0.10] in-data-[framed]:last:pe-3 px-2 whitespace-nowrap leading-none">
                  {isVi ? "Lãi/lỗ ròng" : "Net P&L"}
                </TableHead>
              </TableRow>
            </TableHeader>

            <TableBody className="font-mono">
              {dayGroups.map((group) => (
                <JournalDayGroupRows
                  key={group.dateKey}
                  group={group}
                  journalEntries={journalEntries}
                  serverOffsetHours={serverOffsetHours}
                  displayOffsetHours={displayOffsetHours}
                  tzLabel={tz.label}
                  isVi={isVi}
                  fmtUsd={fmtUsd}
                  onRowClick={handleOpenTradeReview}
                />
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Slide-over Right Review Panel */}
      <TradeChartReviewDialog
        trade={selectedTrade}
        open={reviewDialogOpen}
        onOpenChange={setReviewDialogOpen}
        onTradeUpdated={(ticket, entry) => {
          if (shared) {
            shared.setJournalEntryLocal(ticket, entry);
          } else {
            setLocalEntries((prev) => ({ ...prev, [ticket]: entry }));
          }
        }}
      />
    </div>
  );
}

export function JournalDayGroupRows({
  group,
  journalEntries,
  serverOffsetHours,
  displayOffsetHours = JOURNAL_DISPLAY_OFFSET_HOURS,
  tzLabel = "UTC+7",
  isVi,
  fmtUsd,
  onRowClick,
}: {
  group: {
    dateKey: string;
    trades: JournalTradeRow[];
    dayPnl: number;
    cumulativePnl: number;
    wins: number;
    losses: number;
  };
  journalEntries: Record<number, TradeJournalEntry>;
  serverOffsetHours?: number;
  displayOffsetHours?: number;
  tzLabel?: string;
  isVi: boolean;
  fmtUsd: (v: number, showSign?: boolean) => string;
  onRowClick: (trade: Mt5HistoryTrade | Mt5Position) => void;
}) {
  return (
    <>
      <TableRow className="border-0 hover:bg-transparent">
        <TableCell
          colSpan={7}
          className="sticky top-[35px] z-20 bg-[rgb(244_246_249)] dark:bg-[#090909] border-y border-border/60 dark:border-white/[0.08] py-1.5 in-data-[framed]:first:ps-3 px-3"
        >
          <div className="flex items-center gap-2.5 text-micro font-sans">
            <span
              className={cn(
                "size-1.5 rounded-full shrink-0",
                group.dayPnl > 0
                  ? "bg-bull"
                  : group.dayPnl < 0
                    ? "bg-bear"
                    : "bg-muted-foreground/45"
              )}
              aria-hidden="true"
            />
            <strong className="font-semibold text-foreground tracking-tight">
              {formatJournalDayGroupLabel(group.dateKey, isVi)}
            </strong>
            <span className="text-muted-foreground/80">
              {group.trades.length} {isVi ? "lệnh" : group.trades.length === 1 ? "trade" : "trades"}
            </span>
            <span className="inline-flex items-center rounded-full bg-foreground/[0.05] dark:bg-white/[0.06] px-2 py-0.5 font-mono text-micro text-muted-foreground tabular-nums leading-none">
              {group.wins}W · {group.losses}L
            </span>
          </div>
        </TableCell>
        <TableCell
          align="end"
          className="sticky top-[35px] z-20 bg-[rgb(244_246_249)] dark:bg-[#090909] border-y border-border/60 dark:border-white/[0.08] py-1.5 in-data-[framed]:last:pe-3 px-2 whitespace-nowrap font-mono tabular-nums"
          title={`${isVi ? "Luỹ kế" : "Cumulative"}: ${fmtUsd(group.cumulativePnl, true)}`}
        >
          <span
            className={cn(
              "text-xs font-semibold",
              group.dayPnl > 0 ? "text-bull" : group.dayPnl < 0 ? "text-bear" : "text-muted-foreground"
            )}
          >
            <RollingNumber
              value={group.dayPnl}
              format={{ style: "currency", currency: "USD", signDisplay: "exceptZero", minimumFractionDigits: 2, maximumFractionDigits: 2 }}
              duration={300}
            />
          </span>
        </TableCell>
      </TableRow>

      {group.trades.map((trade) => {
        const entry = journalEntries[trade.ticket];
        const isClosed = trade.isClosedTrade;
        const exitPrice = isClosed
          ? (trade as Mt5HistoryTrade).closePrice
          : (trade as Mt5Position).currentPrice;
        const diff =
          trade.type === "BUY"
            ? (exitPrice ?? trade.openPrice) - trade.openPrice
            : trade.openPrice - (exitPrice ?? trade.openPrice);
        const pips = calculatePipDifference(diff, trade.symbol);
        const netPnl = isClosed ? getNetTradePnl(trade as Mt5HistoryTrade) : trade.profit;
        const rMult = computeRMultiple(trade, entry);
        const closeTimeStr = isClosed ? (trade as Mt5HistoryTrade).closeTime : undefined;
        const timeStr = formatJournalShortTime(
          closeTimeStr || trade.openTime,
          serverOffsetHours,
          displayOffsetHours
        );
        const openTimeStr = trade.openTime
          ? formatJournalShortTime(trade.openTime, serverOffsetHours, displayOffsetHours)
          : undefined;
        const timeTooltip = isClosed && openTimeStr && closeTimeStr
          ? `${openTimeStr} → ${timeStr} (${tzLabel})`
          : `${timeStr} (${tzLabel})`;
        const durationText =
          isClosed && trade.openTime && closeTimeStr
            ? formatTradeDuration(trade.openTime, closeTimeStr, isVi, serverOffsetHours) || "—"
            : !isClosed
              ? (isVi ? "Đang mở" : "Open")
              : "—";
        const tags = entry?.tags?.slice(0, 2) ?? [];
        const notePreview = entry?.notes?.trim() ?? "";
        const hasReview = Boolean(entry?.grade || tags.length > 0 || notePreview);

        return (
          <TableRow
            key={`${trade.ticket}-${isClosed ? (trade as Mt5HistoryTrade).closeTime : trade.openTime}-${trade.volume}`}
            data-trade-row="true"
            tabIndex={0}
            onClick={() => onRowClick(trade)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onRowClick(trade);
              }
            }}
            className="group/row border-0 [&>td]:border-b [&>td]:border-border/45 dark:[&>td]:border-white/[0.055] hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring cursor-pointer transition-colors"
          >
            <TableCell
              className="sticky left-0 z-10 bg-[rgb(248_250_252/0.96)] dark:bg-black group-hover/row:bg-[rgb(238_243_249/0.98)] dark:group-hover/row:bg-[#080808] py-2 in-data-[framed]:first:ps-3 px-2 text-muted-foreground tabular-nums whitespace-nowrap transition-colors"
              title={timeTooltip}
            >
              {timeStr}
            </TableCell>
            <TableCell className="py-1.5 px-2 whitespace-nowrap">
              <div className="flex flex-col leading-tight">
                <span className="font-mono text-xs font-bold text-foreground">{trade.symbol}</span>
                <span className="font-mono text-micro text-muted-foreground tabular-nums">#{trade.ticket}</span>
              </div>
            </TableCell>
            <TableCell className="py-1.5 px-2 whitespace-nowrap">
              <div className="inline-flex items-center gap-1.5">
                <DirectionBadge type={trade.type} size="sm" />
                <span className="font-mono text-xs text-foreground tabular-nums">{trade.volume}</span>
              </div>
            </TableCell>
            <TableCell className="py-1.5 px-2 text-xs text-muted-foreground/85 tabular-nums whitespace-nowrap">
              {formatTradePrice(trade.openPrice, trade.symbol)}{" "}
              <span className="text-muted-foreground/45">→</span>{" "}
              <span className="font-medium text-foreground">{formatTradePrice(exitPrice, trade.symbol)}</span>
            </TableCell>
            <TableCell className="py-1.5 px-2 text-micro text-muted-foreground tabular-nums whitespace-nowrap">
              {durationText}
            </TableCell>
            <TableCell className="py-1.5 px-2 min-w-0 font-sans">
              {hasReview ? (
                <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
                  {entry?.grade && (
                    <span className="shrink-0 px-1.5 py-0.5 rounded bg-foreground/[0.06] dark:bg-white/[0.07] border border-foreground/[0.10] dark:border-white/[0.12] font-mono text-micro font-semibold text-foreground leading-none">
                      {entry.grade}
                    </span>
                  )}
                  {tags.map((tag) => (
                    <span
                      key={tag}
                      className="shrink-0 px-1.5 py-0.5 rounded bg-slate-900/[0.04] dark:bg-black border border-border/60 dark:border-white/[0.11] text-micro text-muted-foreground leading-none"
                    >
                      {tag}
                    </span>
                  ))}
                  {notePreview && (
                    <span className="min-w-0 truncate text-micro text-muted-foreground" title={notePreview}>
                      {notePreview}
                    </span>
                  )}
                </div>
              ) : (
                <span className="inline-flex items-center rounded-full border border-dashed border-transparent group-hover/row:border-foreground/[0.14] dark:group-hover/row:border-white/[0.16] px-2 py-0.5 text-micro text-muted-foreground/40 group-hover/row:text-muted-foreground transition-colors">
                  {isVi ? "Thêm ghi chú" : "Add review"}
                </span>
              )}
            </TableCell>
            <TableCell align="end" className="py-1.5 px-2 whitespace-nowrap">
              <div className="inline-flex flex-col items-end leading-tight tabular-nums">
                <span className={cn("text-xs font-medium", pips >= 0 ? "text-bull" : "text-bear")}>
                  {pips > 0 ? "+" : ""}
                  {pips}
                </span>
                {rMult !== null && (
                  <span className="text-micro text-muted-foreground">
                    {rMult > 0 ? "+" : ""}{rMult}R
                  </span>
                )}
              </div>
            </TableCell>
            <TableCell
              align="end"
              className={cn(
                "py-1.5 in-data-[framed]:last:pe-3 px-2 font-semibold whitespace-nowrap max-md:sticky max-md:right-0 max-md:bg-card dark:max-md:bg-black",
                netPnl >= 0 ? "text-bull" : "text-bear"
              )}
            >
              {fmtUsd(netPnl, true)}
            </TableCell>
          </TableRow>
        );
      })}
    </>
  );
}
