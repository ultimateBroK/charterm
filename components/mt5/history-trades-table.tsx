"use client";

import { useEffect, useState, useMemo, memo } from "react";
import {
  SearchIcon,
  ClockIcon,
  LayoutGridIcon,
  TableIcon,
  ArrowRightIcon,
  CalendarIcon,
  HashIcon,
  XIcon,
} from "lucide-react";
import type { Mt5HistoryTrade, Mt5AccountSummary } from "@/lib/mt5/types";
import { formatCurrency, formatSymbolPrice } from "@/lib/common/formatting";
import { formatDemoSymbol } from "@/lib/gate/demo";
import { getInstrumentMeta } from "@/lib/forex/instruments";
import { resolveProprPositionValue } from "@/lib/propr/metrics";
import { getProprBaseUnit, isProprAccount } from "@/lib/propr/volume-unit";
import { formatToLocalDateTime, formatTradeDuration } from "@/lib/telegram/formatters";
import type { PositionsViewMode } from "@/components/mt5/open-positions-table";
import { AccountGrowthChart } from "@/components/mt5/account-growth-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Frame } from "@/components/panelui/frame";
import {
  FROSTED_CARD_SURFACE,
  FROSTED_PANEL_CARD_INTERACTIVE,
} from "@/components/panelui/frosted-surface";
import { Input } from "@/components/panelui/input";
import { Pagination } from "@/components/panelui/pagination";
import { Progress } from "@/components/panelui/progress";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { Select } from "@/components/panelui/select";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { TradingTable, type ColumnDef } from "@/components/trading/trading-table";
import {
  DirectionBadge,
  PnlDisplay,
  VolumeDisplay,
} from "@/components/trading/trading-atoms";
import { TradeChronometer } from "@/components/trading/trade-chronometer";
import { DockViewTransition } from "@/components/panels/terminal-canvas/dock-view-transition";
import { useDeckStepScroll } from "@/components/panels/terminal-canvas/bottom-dock/use-deck-step-scroll";

type HistoryTradesTableProps = {
  history: Mt5HistoryTrade[];
  account?: Mt5AccountSummary;
  serverOffsetHours?: number;
  variant?: "card" | "terminal";
  viewMode?: PositionsViewMode;
  className?: string;
  onSelectSymbol?: (symbol: string) => void;
  searchTerm?: string;
  outcomeFilter?: "all" | "win" | "loss";
  hideToolbar?: boolean;
  hideGrowthChart?: boolean;
  compact?: boolean;
};

type SortableHistoryField = keyof Mt5HistoryTrade;

function formatHistoryPrice(symbol: string, price: number): string {
  if (!Number.isFinite(price) || price <= 0) return "-";
  return formatSymbolPrice(price, symbol, getInstrumentMeta(symbol).decimals);
}

type HistoryPageSize = 10 | 25 | 50 | 100 | "all";
const HISTORY_PAGE_SIZE_KEY = "charterm:history-page-size";
const HISTORY_PAGE_SIZE_OPTIONS: readonly HistoryPageSize[] = [10, 25, 50, 100, "all"];

function loadSavedHistoryPageSize(): HistoryPageSize {
  if (typeof window === "undefined") return 10;
  try {
    const raw = window.localStorage.getItem(HISTORY_PAGE_SIZE_KEY);
    if (raw === "all") return "all";
    const parsed = Number(raw);
    if (parsed === 10 || parsed === 25 || parsed === 50 || parsed === 100) return parsed;
  } catch {
    // ignore storage access issues
  }
  return 10;
}

function renderExitReasonCell(comment: string | undefined, isVi: boolean) {
  // Separate Propr's execution context from the exit reason.
  const context = comment?.match(/^Propr (\S+) (\S+x) · (\S+)(?: \((.+)\))?$/i);
  const reason = (context ? context[4] ?? "closed" : comment ?? "").toLowerCase();
  if (!reason) return <span className="text-micro text-muted-foreground">—</span>;
  const label =
    reason === "tp"
      ? isVi ? "Chốt lời" : "Take Profit"
      : reason === "sl"
        ? isVi ? "Cắt lỗ" : "Stop Loss"
        : reason === "liquidation"
          ? isVi ? "Thanh lý" : "Liquidation"
          : reason === "manual" || reason === "user_requested"
            ? isVi ? "Đóng tay" : "Manual"
            : reason === "partial"
              ? isVi ? "Đóng một phần" : "Partial"
              : reason === "closed"
                ? isVi ? "Đã đóng" : "Closed"
                : context ? reason.replaceAll("_", " ") : comment;
  const variant =
    reason === "tp"
      ? "success"
      : reason === "sl" || reason === "liquidation"
        ? "destructive"
        : "secondary";
  return (
    <div className="flex max-w-48 flex-col items-start gap-0.5 leading-tight" title={comment}>
      {variant === "secondary" ? (
        <span className="text-caption font-medium whitespace-normal [overflow-wrap:anywhere]">{label}</span>
      ) : (
        <Badge variant={variant} size="sm">{label}</Badge>
      )}
      {context && (
        <span className="text-micro text-muted-foreground whitespace-nowrap">
          {context[1]} {context[2]} · {context[3]}
        </span>
      )}
    </div>
  );
}

export const HistoryTradesTable = memo(function HistoryTradesTable({
  history,
  account,
  serverOffsetHours,
  variant = "card",
  viewMode: terminalViewMode,
  className,
  onSelectSymbol,
  searchTerm: externalSearchTerm,
  outcomeFilter: externalOutcomeFilter,
  hideToolbar = false,
  hideGrowthChart = false,
  compact = false,
}: HistoryTradesTableProps) {
  const { locale, t } = useI18n();
  const m = t.mt5Monitor;
  const isVi = locale === "vi";
  const isPropr = isProprAccount(account);
  const effectiveTerminalViewMode: PositionsViewMode =
    variant === "terminal" ? (terminalViewMode ?? "deck") : "table";

  const [internalSearchTerm, setInternalSearchTerm] = useState("");
  const effectiveSearchTerm = externalSearchTerm !== undefined ? externalSearchTerm : internalSearchTerm;
  const [sortField, setSortField] = useState<SortableHistoryField>("closeTime");
  const [sortAsc, setSortAsc] = useState(false);
  const [internalOutcomeFilter, setOutcomeFilter] = useState<"all" | "win" | "loss">("all");
  const outcomeFilter = externalOutcomeFilter ?? internalOutcomeFilter;
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<HistoryPageSize>(10);
  const [viewMode, setViewMode] = useState<"cards" | "table">("table");
  useEffect(() => {
    setPageSize(loadSavedHistoryPageSize());
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setViewMode("cards");
    }
  }, []);
  useEffect(() => {
    setCurrentPage(1);
  }, [effectiveSearchTerm, outcomeFilter, sortField, sortAsc, pageSize]);

  const handlePageSizeChange = (next: HistoryPageSize) => {
    setPageSize(next);
    setCurrentPage(1);
    try {
      window.localStorage.setItem(HISTORY_PAGE_SIZE_KEY, String(next));
    } catch {
      // ignore storage access issues
    }
  };

  const filteredHistory = useMemo(() => {
    const term = effectiveSearchTerm.trim().toLowerCase();
    return history.filter((h) => {
      if (outcomeFilter !== "all") {
        const netPnl = h.profit + h.swap + h.commission;
        if (outcomeFilter === "win" && netPnl < 0) return false;
        if (outcomeFilter === "loss" && netPnl >= 0) return false;
      }
      if (!term) return true;
      return (
        h.symbol.toLowerCase().includes(term) ||
        h.ticket.toString().includes(effectiveSearchTerm.trim())
      );
    });
  }, [history, effectiveSearchTerm, outcomeFilter]);

  const sortedHistory = useMemo(() => {
    if (sortField === "closeTime" || sortField === "openTime") {
      const timeMap = new Map<Mt5HistoryTrade, number>();
      for (const h of filteredHistory) {
        const raw = h[sortField];
        timeMap.set(h, raw ? new Date(typeof raw === "string" ? raw.replace(/\./g, "-") : raw).getTime() : 0);
      }
      return [...filteredHistory].sort((a, b) => {
        const valA = timeMap.get(a) ?? 0;
        const valB = timeMap.get(b) ?? 0;
        if (valA < valB) return sortAsc ? -1 : 1;
        if (valA > valB) return sortAsc ? 1 : -1;
        return 0;
      });
    }

      return [...filteredHistory].sort((a, b) => {
        const valA = (a[sortField] ?? 0) as string | number;
        const valB = (b[sortField] ?? 0) as string | number;
        if (valA < valB) return sortAsc ? -1 : 1;
        if (valA > valB) return sortAsc ? 1 : -1;
        return 0;
      });
  }, [filteredHistory, sortField, sortAsc]);

  const maxAbsMoveBySymbol = useMemo(() => {
    const map = new Map<string, number>();
    for (const h of history) {
      if (
        !Number.isFinite(h.openPrice) ||
        h.openPrice <= 0 ||
        !Number.isFinite(h.closePrice) ||
        h.closePrice <= 0
      ) {
        continue;
      }
      const absMove = Math.abs(h.closePrice - h.openPrice);
      const prev = map.get(h.symbol) ?? 0;
      if (absMove > prev) map.set(h.symbol, absMove);
    }
    return map;
  }, [history]);

  const {
    scrollRef: historyDeckScrollRef,
    isMulti: hasMultipleDeckHistory,
    onKeyDown: handleHistoryDeckKeyDown,
  } = useDeckStepScroll({
    enabled: variant === "terminal" && effectiveTerminalViewMode === "deck",
    itemSelector: '[data-slot="history-deck-row"]',
    itemCount: sortedHistory.length,
  });

  const {
    totalTrades,
    winRate,
    totalWins,
    totalLosses,
    avgWin,
    avgLoss,
    profitFactor,
    expectancy,
    bestTrade,
    worstTrade,
    totalProfit,
    filteredProfit,
    filteredWins,
    filteredLosses,
    validBase,
  } = useMemo(() => {
    const total = history.length;
    let totalAllProfit = 0;
    let totalAllWins = 0;
    let totalAllLosses = 0;
    let grossWin = 0;
    let grossLossAbs = 0;
    let best = Number.NEGATIVE_INFINITY;
    let worst = Number.POSITIVE_INFINITY;
    for (const h of history) {
      const net = h.profit + h.swap + h.commission;
      totalAllProfit += net;
      if (net >= 0) {
        totalAllWins++;
        grossWin += net;
      } else {
        totalAllLosses++;
        grossLossAbs += Math.abs(net);
      }
      if (net > best) best = net;
      if (net < worst) worst = net;
    }
    let fProfit = 0;
    let fWins = 0;
    let fLosses = 0;
    for (const h of filteredHistory) {
      const net = h.profit + h.swap + h.commission;
      fProfit += net;
      if (net >= 0) fWins++;
      else fLosses++;
    }
    const baseBalance = account?.initialBalance || (account ? account.balance - totalAllProfit : 0);
    const base = baseBalance > 0 ? baseBalance : (account?.balance || 10000);
    return {
      totalTrades: total,
      winRate: total > 0 ? (totalAllWins / total) * 100 : 0,
      totalWins: totalAllWins,
      totalLosses: totalAllLosses,
      avgWin: totalAllWins > 0 ? grossWin / totalAllWins : 0,
      avgLoss: totalAllLosses > 0 ? -(grossLossAbs / totalAllLosses) : 0,
      profitFactor: grossLossAbs > 0 ? grossWin / grossLossAbs : grossWin > 0 ? Infinity : 0,
      expectancy: total > 0 ? totalAllProfit / total : 0,
      bestTrade: total > 0 ? best : 0,
      worstTrade: total > 0 ? worst : 0,
      totalProfit: totalAllProfit,
      filteredProfit: fProfit,
      filteredWins: fWins,
      filteredLosses: fLosses,
      validBase: base,
    };
  }, [history, filteredHistory, account]);

  const terminalColumns = useMemo<ColumnDef<Mt5HistoryTrade>[]>(() => [
    {
      id: "ticket",
      header: m.ticket,
      accessorKey: "ticket",
      sortable: true,
      cell: (h) => (
        <span className="font-mono text-muted-foreground text-micro">
          #{h.ticket}
        </span>
      ),
    },
    {
      id: "symbol",
      header: m.symbol,
      accessorKey: "symbol",
      sortable: true,
      cell: (h) =>
        onSelectSymbol ? (
          <Button
            type="button"
            variant="link"
            size="sm"
            onClick={() => onSelectSymbol(h.symbol)}
            className="h-auto p-0 font-mono font-bold text-foreground hover:not-disabled:text-primary"
          >
            {formatDemoSymbol(h.symbol)}
          </Button>
        ) : (
          <span className="font-mono font-bold text-foreground">{formatDemoSymbol(h.symbol)}</span>
        ),
    },
    {
      id: "type",
      header: m.type,
      accessorKey: "type",
      sortable: true,
      cell: (h) => <DirectionBadge type={h.type} size="sm" />,
    },
    {
      id: "volume",
      header: isPropr ? (isVi ? "Khối lượng" : "Size") : (isVi ? "Khối lượng" : "Volume"),
      accessorKey: "volume",
      sortable: true,
      cell: (h) => (
        <VolumeDisplay
          volume={h.volume}
          unit={isPropr ? getProprBaseUnit(h.symbol) : "Lots"}
          size="sm"
          className="font-semibold"
        />
      ),
    },
    {
      id: "priceRange",
      header: isVi ? "Vào → Đóng" : "Open → Close",
      compactLayout: "full",
      accessorKey: "openPrice",
      cell: (h) => (
        <div className="inline-flex items-center gap-1 font-mono text-micro tabular-nums whitespace-nowrap">
          <span className="text-muted-foreground">{formatHistoryPrice(h.symbol, h.openPrice)}</span>
          <ArrowRightIcon className="size-2.5 text-muted-foreground/80 shrink-0" />
          <span className="font-semibold text-foreground">
            {h.closePrice ? formatHistoryPrice(h.symbol, h.closePrice) : "-"}
          </span>
        </div>
      ),
    },
    {
      id: "closeTime",
      header: m.closeTime,
      compactLayout: "full",
      accessorKey: "closeTime",
      sortable: true,
      cell: (h) => (
        <span className="font-mono text-muted-foreground text-micro tabular-nums whitespace-nowrap">
          {formatToLocalDateTime(h.closeTime, false, serverOffsetHours)}
        </span>
      ),
    },
    {
      id: "duration",
      header: m.duration,
      headerClassName: "whitespace-nowrap",
      cell: (h) => (
        <TradeChronometer
          openTime={h.openTime}
          endTime={h.closeTime}
          serverOffsetHours={serverOffsetHours}
          mode="closed"
          locale={locale}
          compact
        />
      ),
    },
    {
      id: "swap",
      header: isVi ? "Phí qua đêm" : "Swap",
      accessorKey: "swap",
      cell: (h) => (
        <span className="font-mono text-muted-foreground text-micro tabular-nums">
          {formatCurrency(h.swap, { currencySymbol: "$" })}
        </span>
      ),
    },
    {
      id: "status",
      header: isVi ? "Trạng thái" : "Status",
      compactLayout: "full",
      cell: (h) => renderExitReasonCell(h.comment, isVi),
    },
    {
      id: "profit",
      header: m.totalRealizedPnl,
      accessorKey: "profit",
      sortable: true,
      align: "right",
      cell: (h) => {
        const netPnl = h.profit + h.swap + h.commission;
        const tradePct = account && validBase > 0 ? (netPnl / validBase) * 100 : null;
        return <PnlDisplay value={netPnl} percent={tradePct} size="sm" className="flex-col items-end gap-0.5 leading-tight" />;
      },
    },
  ], [m, onSelectSymbol, isVi, locale, account, validBase, serverOffsetHours, isPropr]);

  const cardColumns = useMemo<ColumnDef<Mt5HistoryTrade>[]>(() => [
    {
      id: "symbol",
      header: isVi ? "Mã lệnh" : "Instrument",
      accessorKey: "symbol",
      sortable: true,
      headerClassName: "whitespace-nowrap",
      cell: (h) => (
        <div className="flex flex-col items-start gap-0.5 leading-tight whitespace-nowrap">
          {onSelectSymbol ? (
            <Button
              type="button"
              variant="link"
              size="sm"
              onClick={() => onSelectSymbol(h.symbol)}
              className="h-auto p-0 font-mono font-bold text-xs text-foreground hover:not-disabled:text-primary"
            >
              {formatDemoSymbol(h.symbol)}
            </Button>
          ) : (
            <span className="font-mono font-bold text-xs text-foreground">{formatDemoSymbol(h.symbol)}</span>
          )}
          <span className="font-mono text-micro text-muted-foreground tabular-nums">
            #{h.ticket}
          </span>
        </div>
      ),
    },
    {
      id: "type",
      header: isVi ? "Hướng & Khối lượng" : "Side & Size",
      accessorKey: "type",
      sortable: true,
      headerClassName: "whitespace-nowrap",
      cell: (h) => (
        <div className="inline-flex items-center gap-2 whitespace-nowrap">
          <DirectionBadge type={h.type} size="sm" />
          <VolumeDisplay
            volume={h.volume}
            unit={isPropr ? getProprBaseUnit(h.symbol) : "Lots"}
            size="sm"
            className="font-mono font-medium text-xs"
          />
        </div>
      ),
    },
    {
      id: "priceRange",
      header: isVi ? "Giá vào → Đóng" : "Entry → Exit",
      accessorKey: "openPrice",
      align: "right",
      headerClassName: "whitespace-nowrap",
      className: "whitespace-nowrap",
      cell: (h) => {
        const isLong =
          String(h.type).toUpperCase().includes("BUY") ||
          String(h.type).toUpperCase().includes("LONG");
        const decimals = getInstrumentMeta(h.symbol).decimals;
        const movePts =
          Number.isFinite(h.openPrice) &&
          h.openPrice > 0 &&
          Number.isFinite(h.closePrice) &&
          h.closePrice > 0
            ? isLong
              ? h.closePrice - h.openPrice
              : h.openPrice - h.closePrice
            : null;
        return (
          <div className="inline-flex flex-col items-end gap-0.5 leading-tight whitespace-nowrap">
            <div className="inline-flex items-center justify-end gap-1.5 font-mono text-xs tabular-nums">
              <span className="text-muted-foreground">{formatHistoryPrice(h.symbol, h.openPrice)}</span>
              <ArrowRightIcon className="size-3 text-muted-foreground/55 shrink-0" aria-hidden="true" />
              <span className="text-foreground font-semibold">
                {h.closePrice ? formatHistoryPrice(h.symbol, h.closePrice) : "—"}
              </span>
            </div>
            {movePts !== null && (
              <span
                className={cn(
                  "font-mono text-micro tabular-nums",
                  movePts > 0 ? "text-bull/85" : movePts < 0 ? "text-bear/85" : "text-muted-foreground",
                )}
              >
                {movePts > 0 ? "+" : ""}
                {movePts.toFixed(decimals)} {isVi ? "điểm" : "points"}
              </span>
            )}
          </div>
        );
      },
    },
    {
      id: "closeTime",
      header: `${m.closeTime} (UTC+7)`,
      accessorKey: "closeTime",
      sortable: true,
      align: "right",
      headerClassName: "whitespace-nowrap",
      className: "whitespace-nowrap",
      cell: (h) => (
        <span className="text-micro font-mono tabular-nums text-muted-foreground whitespace-nowrap">
          {formatToLocalDateTime(h.closeTime, false, serverOffsetHours)}
        </span>
      ),
    },
    {
      id: "duration",
      header: m.duration,
      align: "right",
      headerClassName: "whitespace-nowrap",
      className: "whitespace-nowrap",
      cell: (h) => {
        const durationText = formatTradeDuration(h.openTime, h.closeTime, isVi, serverOffsetHours);
        return (
          <span className="font-mono tabular-nums text-micro text-muted-foreground whitespace-nowrap">
            {durationText || "00:00:00"}
          </span>
        );
      },
    },
    {
      id: "fees",
      header: isVi ? "Phí" : "Fees",
      align: "right",
      headerClassName: "hidden xl:table-cell whitespace-nowrap",
      className: "hidden xl:table-cell whitespace-nowrap",
      cell: (h) => {
        const fees = h.swap + h.commission;
        if (Math.abs(fees) < 0.005) {
          return <span className="font-mono text-micro text-muted-foreground/70">$0.00</span>;
        }
        return (
          <span
            className={cn(
              "font-mono text-micro tabular-nums",
              fees < 0 ? "text-bear/85" : "text-bull/85",
            )}
          >
            {formatCurrency(fees, { showSign: true, currencySymbol: "$" })}
          </span>
        );
      },
    },
    {
      id: "status",
      header: isVi ? "Lý do đóng" : "Exit Reason",
      align: "left",
      headerClassName: "hidden lg:table-cell whitespace-nowrap",
      className: "hidden lg:table-cell whitespace-nowrap",
      cell: (h) => renderExitReasonCell(h.comment, isVi),
    },
    {
      id: "profit",
      header: m.totalRealizedPnl,
      accessorKey: "profit",
      sortable: true,
      align: "right",
      headerClassName: "whitespace-nowrap",
      className: "whitespace-nowrap",
      cell: (h) => {
        const netPnl = h.profit + h.swap + h.commission;
        const tradePct = (netPnl / validBase) * 100;
        return (
          <div className="inline-flex flex-col items-end gap-0.5 font-mono tabular-nums leading-none whitespace-nowrap">
            <PnlDisplay value={netPnl} size="sm" showIcon={false} className="font-semibold" />
            <span
              className={cn(
                "text-micro leading-none",
                netPnl > 0 ? "text-bull/80" : netPnl < 0 ? "text-bear/80" : "text-muted-foreground",
              )}
            >
              {tradePct >= 0 ? "+" : ""}
              {tradePct.toFixed(2)}%
            </span>
          </div>
        );
      },
    },
  ], [m, isVi, validBase, serverOffsetHours, isPropr, onSelectSymbol]);

  const renderHistorySpectrumCard = (
    h: Mt5HistoryTrade,
    idx: number,
    keyPrefix: string,
  ) => {
    const netPnl = h.profit + h.swap + h.commission;
    const feesTotal = h.swap + h.commission;
    const isWin = netPnl >= 0;
    const isLong =
      String(h.type).toUpperCase().includes("BUY") ||
      String(h.type).toUpperCase().includes("LONG");
    const tradePct = account && validBase > 0 ? (netPnl / validBase) * 100 : null;
    const decimals = getInstrumentMeta(h.symbol).decimals;
    const openPriceStr = formatHistoryPrice(h.symbol, h.openPrice);
    const closePriceStr = h.closePrice ? formatHistoryPrice(h.symbol, h.closePrice) : "-";
    const priceMovePoints =
      Number.isFinite(h.openPrice) &&
      h.openPrice > 0 &&
      Number.isFinite(h.closePrice) &&
      h.closePrice > 0
        ? isLong
          ? h.closePrice - h.openPrice
          : h.openPrice - h.closePrice
        : null;
    const pointSign = priceMovePoints !== null && priceMovePoints > 0 ? "+" : "";
    const closeMarkPrice =
      Number.isFinite(h.closePrice) && h.closePrice > 0 ? h.closePrice : h.openPrice;
    const rawClosedValue = isPropr
      ? resolveProprPositionValue({
          quantity: h.volume,
          markPrice: closeMarkPrice,
          entryPrice: h.openPrice,
        })
      : 0;
    const closedValue = rawClosedValue > 0 ? rawClosedValue : null;
    const openTimeStr = h.openTime
      ? formatToLocalDateTime(h.openTime, false, serverOffsetHours)
      : null;
    const closeTimeStr = formatToLocalDateTime(h.closeTime, false, serverOffsetHours);
    const closeShortMatch = closeTimeStr.match(/^(\d{2}\/\d{2})\/\d{4}\s+(\d{2}:\d{2})/);
    const closeShort = closeShortMatch
      ? `${closeShortMatch[1]} ${closeShortMatch[2]}`
      : closeTimeStr || "—";
    const openShortMatch = openTimeStr?.match(/^(\d{2}\/\d{2})\/\d{4}\s+(\d{2}:\d{2})/);
    const openShort = openShortMatch
      ? `${openShortMatch[1]} ${openShortMatch[2]}`
      : openTimeStr;
    const grossPnl = h.profit;
    const outcomeLabel = isWin
      ? isVi
        ? "Lệnh Thắng"
        : "Winning Trade"
      : isVi
        ? "Lệnh Thua"
        : "Losing Trade";

    // Center Entry at 50%: losses extend LEFT (red), profits extend RIGHT (green), scaled per symbol
    const maxAbsMove = maxAbsMoveBySymbol.get(h.symbol) ?? 0;
    const hasMove = priceMovePoints !== null && Math.abs(priceMovePoints) > 1e-9;
    const isPositiveMove = priceMovePoints !== null ? priceMovePoints >= 0 : isWin;
    const halfSpanPct =
      hasMove && maxAbsMove > 1e-9
        ? Math.max(4, Math.min(48, (Math.abs(priceMovePoints!) / maxAbsMove) * 48))
        : 0;
    const fillLeftPct = isPositiveMove ? 50 : 50 - halfSpanPct;
    const closeMarkerPct = isPositiveMove ? 50 + halfSpanPct : 50 - halfSpanPct;
    const barToneClass = hasMove
      ? isPositiveMove
        ? isWin
          ? "bg-bull"
          : "bg-muted-foreground/70"
        : "bg-bear/85"
      : "bg-muted-foreground/50";
    const markerToneClass = hasMove
      ? isPositiveMove
        ? isWin
          ? "bg-bull"
          : "bg-muted-foreground"
        : "bg-bear"
      : "bg-muted-foreground";

    return (
      <article
        key={`${keyPrefix}-${h.ticket || idx}-${idx}`}
        data-slot="history-deck-row"
        data-layout="two-tier"
        data-outcome={isWin ? "win" : "loss"}
        onClick={onSelectSymbol ? () => onSelectSymbol(h.symbol) : undefined}
        className={cn(
          "group relative shrink-0 snap-start snap-always overflow-hidden rounded-xl border border-border/70 bg-card/85 transition-[background-color,border-color] duration-150",
          onSelectSymbol && "cursor-pointer hover:border-border-strong hover:bg-card",
          "flex flex-col h-[var(--dock-card-h,auto)]",
        )}
      >
        {/* Tier 1: Command Header (matches Position card) */}
        <div
          data-slot="history-tier-header"
          className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-2 gap-y-0.5 sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-4 sm:gap-y-1 px-2.5 py-1.5 sm:px-4 sm:py-2 border-b border-border/60 min-w-0 shrink-0"
        >
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
            {onSelectSymbol ? (
              <Button
                type="button"
                variant="link"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectSymbol(h.symbol);
                }}
                className="min-h-6 sm:min-h-0 h-auto p-0 font-mono text-sm font-bold tracking-tight text-foreground hover:not-disabled:text-primary touch-manipulation"
              >
                {formatDemoSymbol(h.symbol)}
              </Button>
            ) : (
              <span className="font-mono text-sm font-bold tracking-tight text-foreground min-h-6 sm:min-h-0 inline-flex items-center">
                {formatDemoSymbol(h.symbol)}
              </span>
            )}
            <DirectionBadge type={h.type} variant="outline" size="sm" />
            <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-xs tabular-nums text-muted-foreground">
              <VolumeDisplay
                volume={h.volume}
                unit={isPropr ? getProprBaseUnit(h.symbol) : "L"}
                size="xs"
                className="font-semibold text-foreground"
              />
              {h.openTime && (
                <TradeChronometer
                  inline
                  openTime={h.openTime}
                  endTime={h.closeTime}
                  serverOffsetHours={serverOffsetHours}
                  mode="closed"
                  locale={locale}
                />
              )}
              {h.ticket ? (
                <span className="hidden sm:inline text-muted-foreground">
                  #{h.ticket}
                </span>
              ) : null}
            </span>
          </div>

          <div className="text-right leading-tight sm:ml-auto shrink-0">
            <div className="flex flex-col items-end gap-0.5 sm:flex-row sm:items-baseline sm:justify-end sm:gap-2 font-mono tabular-nums">
              <PnlDisplay
                value={netPnl}
                size="md"
                showIcon={false}
                animated={false}
                className="font-bold leading-none"
              />
              {tradePct !== null && (
                <span
                  className={cn(
                    "text-xs leading-none font-medium",
                    tradePct >= 0 ? "text-bull/85" : "text-bear/85",
                  )}
                >
                  {tradePct >= 0 ? "+" : ""}
                  {tradePct.toFixed(2)}% {isVi ? "TK" : "eq"}
                </span>
              )}
            </div>
            {Math.abs(feesTotal) >= 0.01 && (
              <div className="hidden sm:block mt-1 font-mono text-xs tabular-nums text-muted-foreground">
                {isVi ? "Gộp" : "Gross"} {formatCurrency(grossPnl, { showSign: true, currencySymbol: "$" })},{" "}
                {isVi ? "Phí" : "Fees"} {formatCurrency(feesTotal, { showSign: true, currencySymbol: "$" })}
              </div>
            )}
          </div>
        </div>

        {/* Tier 2: Closed Price Travel Ruler (left, 8 cols) | Outcome Matrix (right, 4 cols) */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-border/60">
          <div className="md:col-span-8 min-w-0 flex items-center px-2.5 py-1.5 sm:px-4 sm:py-2.5">
            <div className="flex flex-col gap-1.5 sm:gap-2 min-w-0 w-full select-none">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-micro sm:text-xs font-mono tabular-nums leading-none">
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <span className="font-sans text-muted-foreground">
                    {isVi ? "Giá vào → Giá đóng:" : "Entry → Close:"}
                  </span>
                  <span className="font-medium text-foreground">{openPriceStr}</span>
                  <ArrowRightIcon className="size-3 text-muted-foreground/80 shrink-0" />
                  <span className="font-bold text-foreground">{closePriceStr}</span>
                </span>

                <div className="inline-flex items-center gap-2 shrink-0 ml-auto">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-semibold",
                      isWin ? "bg-bull/12 text-bull" : "bg-bear/12 text-bear",
                    )}
                  >
                    <span
                      className={cn("size-1.5 rounded-full shrink-0", isWin ? "bg-bull" : "bg-bear")}
                      aria-hidden="true"
                    />
                    {outcomeLabel}
                  </span>
                  {priceMovePoints !== null && (
                    <span
                      className={cn(
                        "font-medium",
                        priceMovePoints >= 0 ? "text-bull/90" : "text-bear/90",
                      )}
                    >
                      {pointSign}
                      {priceMovePoints.toFixed(decimals)} {isVi ? "điểm" : "points"}
                    </span>
                  )}
                </div>
              </div>

              {/* Centered Entry Ruler: Loss (left) ← Entry (50%) → Profit (right) */}
              <div className="relative w-full h-4 sm:h-5 flex items-center" aria-hidden="true">
                <div className="relative w-full h-1.5 rounded-full overflow-hidden bg-muted/65 border border-border/55">
                  {/* Subtle loss-side tint left of Entry */}
                  <div className="absolute inset-y-0 left-0 w-1/2 bg-bear/[0.08]" />
                  {halfSpanPct > 0 && (
                    <div
                      className={cn("absolute inset-y-0", barToneClass)}
                      style={{ left: `${fillLeftPct}%`, width: `${halfSpanPct}%` }}
                    />
                  )}
                </div>
                <span className="absolute left-0 w-[2px] h-2.5 rounded-full bg-bear/45 pointer-events-none" />
                <span className="absolute right-0 w-[2px] h-2.5 rounded-full bg-bull/45 pointer-events-none" />
                <span className="absolute left-1/2 -translate-x-1/2 w-[2px] h-4 rounded-full bg-foreground/90 pointer-events-none" />
                <span
                  className={cn(
                    "absolute -translate-x-1/2 size-3 rotate-45 rounded-[2px] border-2 border-card ring-1 ring-foreground/20 pointer-events-none",
                    markerToneClass,
                  )}
                  style={{ left: `${closeMarkerPct}%` }}
                />
              </div>

              <div className="grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_auto_1fr] items-center gap-x-2 text-micro sm:text-xs font-mono tabular-nums leading-none text-muted-foreground">
                <span className="truncate">
                  <span className="font-sans">{isVi ? "Mở:" : "Opened:"}</span>{" "}
                  <span className="text-foreground/85">{openTimeStr ?? "—"}</span>
                </span>
                <span className="hidden sm:inline text-center text-muted-foreground/85">
                  <span className="font-sans">{isVi ? "Vào" : "Entry"}</span> {openPriceStr}
                </span>
                <span className="text-right truncate">
                  <span className="font-sans">{isVi ? "Đóng:" : "Closed:"}</span>{" "}
                  <span className="text-foreground/85">{closeTimeStr}</span>
                </span>
              </div>
            </div>
          </div>

          <div
            data-slot="history-exposure-matrix"
            className="md:col-span-4 min-w-0 grid grid-cols-2 content-center gap-x-4 md:gap-x-6 gap-y-1 sm:gap-y-2 px-2.5 py-1.5 sm:px-4 sm:py-2.5 text-micro sm:text-xs leading-tight"
          >
            <div className="min-w-0 flex flex-col gap-0.5">
              <div className="font-sans text-muted-foreground truncate">
                {closedValue !== null
                  ? isVi
                    ? "Giá trị đóng"
                    : "Closed Value"
                  : isVi
                    ? "Lãi/lỗ gộp"
                    : "Gross PnL"}
              </div>
              <div className="font-mono text-micro sm:text-xs tabular-nums font-semibold text-foreground truncate">
                {closedValue !== null
                  ? `$${closedValue.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                  : formatCurrency(grossPnl, { showSign: true, currencySymbol: "$" })}
              </div>
            </div>

            <div className="min-w-0 flex flex-col gap-0.5">
              <div className="font-sans text-muted-foreground truncate">
                {isVi ? "Thời gian giữ:" : "Hold duration:"}
              </div>
              <div className="font-mono text-micro sm:text-xs tabular-nums font-semibold text-foreground truncate">
                {h.openTime ? (
                  <TradeChronometer
                    inline
                    openTime={h.openTime}
                    endTime={h.closeTime}
                    serverOffsetHours={serverOffsetHours}
                    mode="closed"
                    locale={locale}
                  />
                ) : (
                  "—"
                )}
              </div>
            </div>

            <div className="min-w-0 flex flex-col gap-0.5">
              <div className="font-sans text-muted-foreground truncate">
                {isVi ? "Phí giao dịch:" : "Trading fees:"}
              </div>
              <div
                className={cn(
                  "font-mono text-micro sm:text-xs tabular-nums font-semibold truncate",
                  feesTotal < -0.005
                    ? "text-bear/90"
                    : feesTotal > 0.005
                      ? "text-bull/90"
                      : "text-muted-foreground",
                )}
              >
                {Math.abs(feesTotal) >= 0.01
                  ? formatCurrency(feesTotal, { showSign: true, currencySymbol: "$" })
                  : "$0.00"}
              </div>
            </div>

            <div className="min-w-0 flex flex-col gap-0.5" title={openShort ? `${openShort} → ${closeShort}` : closeShort}>
              <div className="font-sans text-muted-foreground truncate">
                {isVi ? "Đóng lúc" : "Closed"}
              </div>
              <div className="font-mono text-micro sm:text-xs tabular-nums font-semibold text-foreground truncate">
                {closeShort}
              </div>
            </div>
          </div>
        </div>
      </article>
    );
  };

  if (variant === "terminal") {
    return (
      <div className={cn("flex flex-col h-full min-h-0 w-full bg-transparent select-none", className)}>
        {!hideToolbar && (
          <div className="h-8.5 shrink-0 px-3 border-b border-border/40 bg-card/25 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 sm:gap-3 text-micro text-muted-foreground">
              <span className="font-semibold text-foreground">
                {filteredHistory.length}{" "}
                <span className="font-normal text-muted-foreground">
                  {isVi ? "lệnh đóng" : "closed"}
                </span>
              </span>
              <span className="text-border/80">|</span>
              <span className="inline-flex items-baseline gap-1">
                <span>{m.winRate}:</span>
                <span className="font-semibold text-bull font-mono">
                  <RollingNumber
                    value={winRate / 100}
                    format={{ style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }}
                    duration={300}
                  />
                </span>
              </span>
              <span className="text-border/80">|</span>
              <div className="px-2 py-0.5 rounded-md text-micro font-bold font-mono flex items-center gap-1 bg-card/60 border border-border/40">
                <PnlDisplay value={totalProfit} size="sm" showIcon={false} animated />
              </div>
            </div>

            <div className="relative">
              <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3 text-muted-foreground" />
              <input
                type="text"
                aria-label={m.searchPlaceholder}
                placeholder={m.searchPlaceholder}
                value={effectiveSearchTerm}
                onChange={(e) => setInternalSearchTerm(e.target.value)}
                className="h-6 w-36 sm:w-48 text-micro rounded-md border border-border/40 bg-background/50 pl-7 pr-2 text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:border-border-strong"
              />
            </div>
          </div>
        )}
        <DockViewTransition viewKey={effectiveTerminalViewMode}>
          {effectiveTerminalViewMode === "deck" ? (
            <div
              data-slot="history-execution-deck"
              className="flex flex-1 min-h-0 flex-col overflow-hidden"
            >
              {sortedHistory.length === 0 ? (
                <div className="flex-1 min-h-[120px] flex items-center justify-center px-3 py-6 text-center text-xs text-muted-foreground">
                  {m.noHistory}
                </div>
              ) : (
                <div
                  ref={historyDeckScrollRef}
                  role="region"
                  aria-label={m.tabHistory}
                  tabIndex={hasMultipleDeckHistory ? 0 : -1}
                  onKeyDown={handleHistoryDeckKeyDown}
                  className={cn(
                    "flex-1 min-h-0 overscroll-contain p-1.5",
                    hasMultipleDeckHistory
                      ? "overflow-y-auto snap-y snap-mandatory scroll-pt-1.5 scrollbar-thin sm:[scrollbar-gutter:stable]"
                      : "overflow-y-hidden",
                  )}
                >
                  <div className="flex flex-col gap-2">
                    {sortedHistory.map((h, idx) =>
                      renderHistorySpectrumCard(h, idx, "d-hist-deck"),
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <TradingTable
              variant="terminal"
              stickyHeader
              maxHeight="100%"
              scrollLabel={m.tabHistory}
              data={sortedHistory}
              columns={terminalColumns}
              compact={{ fields: ["symbol", "profit"], below: 880, isVi, fitContent: true, summaryFields: ["type", "priceRange", "closeTime"] }}
              className="[&_td]:py-2 [&_td]:px-2 [&_th>button]:px-2 [&_td]:border-b [&_td]:border-border/35"
              rowKey={(h, idx) => (h.ticket ? `hist-t-${h.ticket}-${idx}` : `hist-${idx}`)}
              emptyText={m.noHistory}
              containerClassName="flex flex-1 min-h-0 border-0 rounded-none bg-transparent"
            />
          )}
        </DockViewTransition>
      </div>
    );
  }

  const showGrowthChart = !hideGrowthChart && !compact;
  const filteredProfitPct = validBase > 0 ? (filteredProfit / validBase) * 100 : 0;
  const effectivePageSize =
    pageSize === "all" ? Math.max(1, sortedHistory.length) : pageSize;
  const totalPages =
    pageSize === "all" ? 1 : Math.max(1, Math.ceil(sortedHistory.length / effectivePageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pagedHistory =
    showGrowthChart && pageSize !== "all"
      ? sortedHistory.slice((safePage - 1) * effectivePageSize, safePage * effectivePageSize)
      : sortedHistory;
  const pageSizeItems = useMemo(
    () =>
      HISTORY_PAGE_SIZE_OPTIONS.map((opt) => ({
        value: String(opt),
        label: opt === "all" ? (isVi ? "Tất cả" : "All") : `${opt} / ${isVi ? "trang" : "page"}`,
      })),
    [isVi],
  );
  const winSharePct = totalTrades > 0 ? (totalWins / totalTrades) * 100 : 0;
  const lossSharePct = totalTrades > 0 ? (totalLosses / totalTrades) * 100 : 0;

  return (
    <div
      className={cn(
        showGrowthChart
          ? "flex flex-col gap-2.5 min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-hidden pb-1"
          : "space-y-3 min-w-0",
        className,
      )}
    >
      {showGrowthChart && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-stretch shrink-0 min-w-0">
          <AccountGrowthChart
            history={history}
            account={account}
            serverOffsetHours={serverOffsetHours}
            className="xl:col-span-8 h-full"
          />

          <Frame variant="band" className="xl:col-span-4 min-w-0 flex flex-col">
            <Frame.Header className="px-3.5 py-2 flex items-center justify-between gap-2">
              <Frame.Title className="text-xs font-bold text-foreground">
                {isVi ? "Tổng quan hiệu suất" : "Outcome Summary"}
              </Frame.Title>
              <Frame.Action>
                <Badge
                  variant={winRate >= 50 ? "success" : "warning"}
                  size="sm"
                  className="font-mono tabular-nums"
                >
                  {winRate.toFixed(1)}% {isVi ? "thắng" : "wins"}
                </Badge>
              </Frame.Action>
            </Frame.Header>

            <Frame.Panel className="p-3.5 flex flex-col justify-between gap-3 flex-1">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                  <span className="text-bull font-semibold">
                    {totalWins} {isVi ? "thắng" : totalWins === 1 ? "win" : "wins"}
                  </span>
                  <span className="text-bear font-semibold">
                    {totalLosses} {isVi ? "thua" : totalLosses === 1 ? "loss" : "losses"}
                  </span>
                </div>
                <Progress
                  size="sm"
                  aria-label={isVi ? "Tỷ lệ thắng và thua" : "Wins versus losses"}
                  segments={
                    totalTrades > 0
                      ? [
                          { value: winSharePct, color: "success", label: isVi ? "Thắng" : "Wins" },
                          { value: lossSharePct, color: "destructive", label: isVi ? "Thua" : "Losses" },
                        ]
                      : [{ value: 0, color: "muted" }]
                  }
                />
              </div>

              <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-border/60 pt-3 text-xs">
                <div className="space-y-0.5">
                  <div className="text-micro text-muted-foreground">
                    {isVi ? "Trung bình thắng" : "Average Win"}
                  </div>
                  <div className="font-mono font-semibold text-bull tabular-nums truncate">
                    {formatCurrency(avgWin, { showSign: true, currencySymbol: "$" })}
                  </div>
                </div>

                <div className="space-y-0.5">
                  <div className="text-micro text-muted-foreground">
                    {isVi ? "Trung bình thua" : "Average Loss"}
                  </div>
                  <div className="font-mono font-semibold text-bear tabular-nums truncate">
                    {avgLoss < 0 ? formatCurrency(avgLoss, { currencySymbol: "$" }) : "$0.00"}
                  </div>
                </div>

                <div className="space-y-0.5">
                  <div className="text-micro text-muted-foreground">
                    {isVi ? "Hệ số lợi nhuận" : "Profit Factor"}
                  </div>
                  <div className="font-mono font-semibold text-foreground tabular-nums">
                    {profitFactor === Infinity ? "∞" : profitFactor.toFixed(2)}
                  </div>
                </div>

                <div className="space-y-0.5">
                  <div className="text-micro text-muted-foreground">
                    {isVi ? "Kỳ vọng mỗi lệnh" : "Expectancy"}
                  </div>
                  <div
                    className={cn(
                      "font-mono font-semibold tabular-nums truncate",
                      expectancy >= 0 ? "text-bull" : "text-bear",
                    )}
                  >
                    {formatCurrency(expectancy, { showSign: true, currencySymbol: "$" })}
                  </div>
                </div>

                <div className="space-y-0.5">
                  <div className="text-micro text-muted-foreground">
                    {isVi ? "Lệnh tốt nhất" : "Best Trade"}
                  </div>
                  <div className="font-mono font-semibold text-bull tabular-nums truncate">
                    {formatCurrency(bestTrade, { showSign: true, currencySymbol: "$" })}
                  </div>
                </div>

                <div className="space-y-0.5">
                  <div className="text-micro text-muted-foreground">
                    {isVi ? "Lệnh xấu nhất" : "Worst Trade"}
                  </div>
                  <div className="font-mono font-semibold text-bear tabular-nums truncate">
                    {formatCurrency(worstTrade, { showSign: true, currencySymbol: "$" })}
                  </div>
                </div>
              </div>
            </Frame.Panel>
          </Frame>
        </div>
      )}

      <div className="min-w-0 flex flex-col lg:flex-1 lg:min-h-0">
      <Frame
        variant="band"
        className="flex flex-col min-w-0 rounded-2xl lg:flex-1 lg:min-h-0 min-h-[280px]"
      >
        {/* Adaptive Header: wraps cleanly across breakpoints without grid/flex collision */}
        <Frame.Header
          className="!flex flex-wrap items-center justify-between gap-2.5 shrink-0 px-3 py-2"
        >
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            <Frame.Title className="text-xs font-bold text-foreground">
              {m.tabHistory}
            </Frame.Title>
            <Badge variant="secondary" size="sm" className="font-mono tabular-nums">
              <RollingNumber value={filteredHistory.length} format={{ maximumFractionDigits: 0 }} className="font-mono" />
              {filteredHistory.length !== totalTrades ? (
                <span className="text-muted-foreground">/ {totalTrades}</span>
              ) : null}
            </Badge>

            {/* Outcome Quick Filter */}
            <ButtonGroup aria-label={isVi ? "Lọc kết quả" : "Outcome filter"}>
              {(
                [
                  { id: "all", label: isVi ? "Tất cả" : "All" },
                  { id: "win", label: isVi ? "Thắng" : "Wins" },
                  { id: "loss", label: isVi ? "Thua" : "Losses" },
                ] as const
              ).map((opt) => (
                <Button
                  key={opt.id}
                  variant="ghost"
                  size="xs"
                  aria-pressed={outcomeFilter === opt.id}
                  onClick={() => setOutcomeFilter(opt.id)}
                  className="h-6 px-2.5 text-micro font-medium"
                >
                  {opt.label}
                </Button>
              ))}
            </ButtonGroup>
          </div>

          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 min-w-0 w-full sm:w-auto">
            <Input.Group className="flex-1 min-w-[160px] sm:flex-none sm:w-52">
              <Input.Addon align="start" className="ps-2">
                <SearchIcon className="size-3.5 text-muted-foreground" />
              </Input.Addon>
              <Input
                size="sm"
                type="text"
                aria-label={m.searchPlaceholder}
                placeholder={isVi ? "Tìm mã hoặc số lệnh..." : "Search symbol or ticket..."}
                value={effectiveSearchTerm}
                onChange={(e) => setInternalSearchTerm(e.target.value)}
                className="h-7 text-micro"
              />
              {externalSearchTerm === undefined && internalSearchTerm.length > 0 && (
                <Input.Addon align="end" className="pe-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => setInternalSearchTerm("")}
                    aria-label={isVi ? "Xóa tìm kiếm" : "Clear search"}
                    className="size-5 text-muted-foreground hover:not-disabled:text-foreground"
                  >
                    <XIcon className="size-3" />
                  </Button>
                </Input.Addon>
              )}
            </Input.Group>

            <ButtonGroup aria-label={isVi ? "Chế độ hiển thị" : "View mode"} className="shrink-0">
              <Button
                type="button"
                variant="ghost"
                size="xs"
                aria-pressed={viewMode === "table"}
                onClick={() => setViewMode("table")}
                className="h-6 gap-1 px-2.5 text-micro font-medium"
              >
                <TableIcon className="size-3" />
                <span>{isVi ? "Bảng" : "Table"}</span>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                aria-pressed={viewMode === "cards"}
                onClick={() => setViewMode("cards")}
                className="h-6 gap-1 px-2.5 text-micro font-medium"
              >
                <LayoutGridIcon className="size-3" />
                <span>{isVi ? "Thẻ" : "Cards"}</span>
              </Button>
            </ButtonGroup>
          </div>
        </Frame.Header>

        {/* Scrollable Panel: vertical + horizontal scroll inside frame, sticky table header */}
        <Frame.Panel
          className={cn(
            "min-w-0 flex-1 min-h-0 flex flex-col divide-y-0 overflow-hidden",
            compact ? "max-h-[420px] rounded-xl" : "rounded-xl",
          )}
        >
          {viewMode === "cards" ? (
            <div
              tabIndex={0}
              role="region"
              aria-label={m.tabHistory}
              className="flex-1 min-h-0 p-3 overflow-y-auto overscroll-contain scrollbar-thin"
            >
              {pagedHistory.length === 0 ? (
                <div className="py-10 text-center text-xs text-muted-foreground">
                  {m.noHistory}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 content-start">
                  {pagedHistory.map((h, idx) => {
                    const netPnl = h.profit + h.swap + h.commission;
                    const durationText = formatTradeDuration(h.openTime, h.closeTime, isVi, serverOffsetHours);
                    const openTimeStr = h.openTime ? formatToLocalDateTime(h.openTime, false, serverOffsetHours) : "-";
                    const closeTimeStr = formatToLocalDateTime(h.closeTime, false, serverOffsetHours);
                    const tradePct = (netPnl / validBase) * 100;

                    return (
                      <div
                        key={`card-trade-${h.ticket}-${idx}`}
                        data-history-card=""
                        className={cn("rounded-xl p-3 space-y-2 hover:border-border transition-colors", FROSTED_CARD_SURFACE)}
                      >
                        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-border/60">
                          <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                            <DirectionBadge type={h.type} size="sm" />
                            <span className="font-bold text-foreground text-xs tracking-tight">
                              {formatDemoSymbol(h.symbol)}
                            </span>
                            <span className="inline-flex items-center gap-0.5 font-mono text-micro text-muted-foreground">
                              <HashIcon className="size-2.5" />
                              {h.ticket}
                            </span>
                            <VolumeDisplay
                              volume={h.volume}
                              unit={isPropr ? getProprBaseUnit(h.symbol) : "L"}
                              size="sm"
                              className="text-micro text-primary"
                            />
                          </div>
                          <PnlDisplay value={netPnl} percent={tradePct} showIcon={false} size="sm" className="font-semibold" />
                        </div>

                        <div className="space-y-1.5 text-micro">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1 font-mono text-foreground truncate">
                              <span className="text-muted-foreground">
                                {formatHistoryPrice(h.symbol, h.openPrice)}
                              </span>
                              <ArrowRightIcon className="size-2.5 text-muted-foreground/60 shrink-0" />
                              <span className="font-semibold">
                                {h.closePrice ? formatHistoryPrice(h.symbol, h.closePrice) : "—"}
                              </span>
                            </div>
                            <div className="flex items-center justify-end gap-1 font-mono text-muted-foreground shrink-0">
                              <ClockIcon className="size-3 shrink-0" />
                              <span>{durationText || "00:00:00"}</span>
                            </div>
                          </div>
                          <div className="flex items-center justify-between gap-2 font-mono text-muted-foreground tabular-nums">
                            <span className="inline-flex items-center gap-1 whitespace-nowrap">
                              <CalendarIcon className="size-3 shrink-0" />
                              <span>{openTimeStr}</span>
                            </span>
                            <span className="whitespace-nowrap">{closeTimeStr}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <TradingTable
              variant="surface"
              flushPadding
              stickyHeader
              maxHeight="100%"
              scrollLabel={m.tabHistory}
              compact={{ fields: ["symbol", "profit"], below: 720, isVi }}
              data={pagedHistory}
              columns={cardColumns}
              rowKey={(h, idx) => `history-table-${h.ticket}-${idx}`}
              emptyText={m.noHistory}
              className="[&_tbody_td]:py-2"
              containerClassName="flex-1 min-h-0 border-0 rounded-none bg-transparent"
            />
          )}
        </Frame.Panel>

        {/* Summary & Pagination Footer */}
        {!compact && (
          <Frame.Footer className="shrink-0 px-3 py-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-micro font-sans">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
              <span className="inline-flex items-baseline gap-1.5 tabular-nums">
                <span className="font-semibold text-bull">
                  <span className="font-mono tabular-nums">
                    <RollingNumber value={filteredWins} format={{ maximumFractionDigits: 0 }} duration={240} />
                  </span>
                  {isVi ? " thắng" : filteredWins === 1 ? " win" : " wins"}
                </span>
                <span className="text-border/80">·</span>
                <span className="font-semibold text-bear">
                  <span className="font-mono tabular-nums">
                    <RollingNumber value={filteredLosses} format={{ maximumFractionDigits: 0 }} duration={240} />
                  </span>
                  {isVi ? " thua" : filteredLosses === 1 ? " loss" : " losses"}
                </span>
              </span>
              <span className="hidden sm:inline-block h-3 w-px bg-border/60" aria-hidden="true" />
              <span className="inline-flex items-center gap-1.5">
                <span>{isVi ? "Tổng lọc:" : "Filtered Net:"}</span>
                <PnlDisplay value={filteredProfit} percent={filteredProfitPct} size="sm" animated />
              </span>
            </div>

            {showGrowthChart && sortedHistory.length > 10 ? (
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0 ml-auto">
                {pageSize !== "all" && totalPages > 1 ? (
                  <Pagination
                    size="sm"
                    count={totalPages}
                    page={safePage}
                    onPageChange={setCurrentPage}
                    aria-label={isVi ? "Phân trang lịch sử lệnh" : "Trade history pagination"}
                    className="w-auto flex-nowrap gap-2.5"
                  >
                    <Pagination.Status
                      page={safePage}
                      pageSize={effectivePageSize}
                      total={sortedHistory.length}
                      className="font-mono tabular-nums whitespace-nowrap shrink-0"
                    />
                  </Pagination>
                ) : (
                  <span className="text-muted-foreground whitespace-nowrap shrink-0">
                    <span className="font-mono tabular-nums">{sortedHistory.length}</span>{" "}
                    {isVi ? "lệnh" : sortedHistory.length === 1 ? "trade" : "trades"}
                  </span>
                )}

                <span className="hidden sm:inline-block h-3.5 w-px bg-border/60 shrink-0" aria-hidden="true" />

                <Select
                  value={String(pageSize)}
                  onValueChange={(val) => {
                    if (!val) return;
                    handlePageSizeChange(val === "all" ? "all" : (Number(val) as HistoryPageSize));
                  }}
                  items={pageSizeItems}
                >
                  <Select.Trigger
                    size="sm"
                    aria-label={isVi ? "Số lệnh mỗi trang" : "Rows per page"}
                    className="h-7 w-auto! min-w-[5.75rem] shrink-0 rounded-full px-2.5 text-micro font-sans tabular-nums shadow-none dark:bg-black dark:border-white/[0.12]"
                  >
                    <Select.Value />
                  </Select.Trigger>
                  <Select.Content align="end" positionerClassName="z-[110]">
                    {pageSizeItems.map((item) => (
                      <Select.Item key={item.value} value={item.value} className="text-micro font-sans tabular-nums">
                        {item.label}
                      </Select.Item>
                    ))}
                  </Select.Content>
                </Select>
              </div>
            ) : (
              <span className="text-muted-foreground whitespace-nowrap">
                <span className="font-mono tabular-nums">{sortedHistory.length}</span>{" "}
                {isVi ? "lệnh" : sortedHistory.length === 1 ? "trade" : "trades"}
              </span>
            )}
          </Frame.Footer>
        )}
      </Frame>
      </div>
    </div>
  );
});
