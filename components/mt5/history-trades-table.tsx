"use client";

import { useState, useMemo, useEffect, useRef, memo } from "react";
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
import { formatSymbolPrice } from "@/lib/common/formatting";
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
import { FROSTED_CARD_SURFACE } from "@/components/panelui/frosted-surface";
import { Input } from "@/components/panelui/input";
import { Pagination } from "@/components/panelui/pagination";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { TradingTable, type ColumnDef } from "@/components/trading/trading-table";
import {
  DirectionBadge,
  PnlDisplay,
  VolumeDisplay,
} from "@/components/trading/trading-atoms";
import { TradeChronometer } from "@/components/trading/trade-chronometer";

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
  const [viewMode, setViewMode] = useState<"cards" | "table">("table");
  const [autoPageSize, setAutoPageSize] = useState<number | null>(null);
  const effectivePageSize = autoPageSize ?? 10;
  const [page, setPage] = useState(1);

  const tableStageRef = useRef<HTMLDivElement>(null);
  const frameHeaderRef = useRef<HTMLDivElement>(null);
  const frameFooterRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPage(1);
  }, [effectiveSearchTerm, outcomeFilter, viewMode]);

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

  useEffect(() => {
    if (variant === "terminal" || compact) return;
    const stage = tableStageRef.current;
    if (!stage || typeof window === "undefined") return;

    const computeFit = () => {
      if (window.innerWidth < 1024) {
        setAutoPageSize((prev) => (prev === null ? prev : null));
        return;
      }

      const availH = stage.clientHeight;
      const availW = stage.clientWidth;
      if (availH <= 0) return;

      const headerH = frameHeaderRef.current?.offsetHeight ?? 44;
      const footerH = frameFooterRef.current?.offsetHeight ?? 40;

      if (viewMode === "cards") {
        const cols = availW >= 1280 ? 3 : availW >= 768 ? 2 : 1;
        const firstCard = stage.querySelector("[data-history-card]");
        const measuredCardH = firstCard ? firstCard.getBoundingClientRect().height : 0;
        const cardH = measuredCardH >= 60 && measuredCardH <= 160 ? measuredCardH : 94;
        const cardStep = cardH + 10;
        const bodyAvail = availH - headerH - footerH - 28;
        const fitRows = Math.max(1, Math.floor((bodyAvail + 10) / cardStep));
        const fit = fitRows * cols;
        setAutoPageSize((prev) => (prev === fit ? prev : fit));
        return;
      }

      const theadEl = stage.querySelector('[data-slot="table-header"]');
      const theadH = theadEl ? theadEl.getBoundingClientRect().height : 32;
      const firstRow = stage.querySelector('[data-slot="table-body"] tr');
      const measuredRowH = firstRow ? firstRow.getBoundingClientRect().height : 0;
      const rowH = measuredRowH >= 24 && measuredRowH <= 48 ? measuredRowH : 33;
      const bodyAvail = availH - headerH - footerH - theadH - 8;
      const fit = Math.max(3, Math.floor(bodyAvail / rowH));
      setAutoPageSize((prev) => (prev === fit ? prev : fit));
    };

    computeFit();
    const ro = new ResizeObserver(computeFit);
    ro.observe(stage);
    window.addEventListener("resize", computeFit);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", computeFit);
    };
  }, [variant, compact, viewMode, sortedHistory.length]);

  const {
    totalTrades,
    winRate,
    totalProfit,
    filteredProfit,
    filteredWins,
    filteredLosses,
    validBase,
  } = useMemo(() => {
    const total = history.length;
    let totalAllProfit = 0;
    let totalAllWins = 0;
    for (const h of history) {
      const net = h.profit + h.swap + h.commission;
      totalAllProfit += net;
      if (h.profit >= 0) totalAllWins++;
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
        <span className="font-mono text-muted-foreground text-[11px]">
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
            {h.symbol}
          </Button>
        ) : (
          <span className="font-mono font-bold text-foreground">{h.symbol}</span>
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
      header: isPropr ? (isVi ? "KHỐI LƯỢNG" : "SIZE") : "VOL",
      accessorKey: "volume",
      sortable: true,
      cell: (h) => (
        <VolumeDisplay
          volume={h.volume}
          unit={isPropr ? getProprBaseUnit(h.symbol) : "L"}
          size="sm"
          className="font-semibold"
        />
      ),
    },
    {
      id: "priceRange",
      header: isVi ? "Vào → Đóng" : "Open → Close",
      accessorKey: "openPrice",
      cell: (h) => (
        <div className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums whitespace-nowrap">
          <span className="text-muted-foreground">{formatHistoryPrice(h.symbol, h.openPrice)}</span>
          <ArrowRightIcon className="size-2.5 text-muted-foreground/55 shrink-0" />
          <span className="font-semibold text-foreground">
            {h.closePrice ? formatHistoryPrice(h.symbol, h.closePrice) : "-"}
          </span>
        </div>
      ),
    },
    {
      id: "closeTime",
      header: m.closeTime,
      accessorKey: "closeTime",
      sortable: true,
      cell: (h) => (
        <span className="font-mono text-muted-foreground text-[11px] tabular-nums whitespace-nowrap">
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
      header: "SWAP",
      accessorKey: "swap",
      headerClassName: "hidden lg:table-cell",
      className: "hidden lg:table-cell",
      cell: (h) => (
        <span className="font-mono text-muted-foreground text-[11px] tabular-nums">
          ${h.swap.toFixed(2)}
        </span>
      ),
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
        return <PnlDisplay value={netPnl} percent={tradePct} size="sm" />;
      },
    },
  ], [m, onSelectSymbol, isVi, locale, account, validBase, serverOffsetHours, isPropr]);

  const cardColumns = useMemo<ColumnDef<Mt5HistoryTrade>[]>(() => [
    {
      id: "ticket",
      header: m.ticket,
      accessorKey: "ticket",
      sortable: true,
      cell: (h) => (
        <span className="font-mono text-muted-foreground text-[11px]">
          #{h.ticket}
        </span>
      ),
    },
    {
      id: "symbol",
      header: m.symbol,
      accessorKey: "symbol",
      sortable: true,
      cell: (h) => <span className="font-bold text-foreground text-xs">{h.symbol}</span>,
    },
    {
      id: "type",
      header: m.type,
      accessorKey: "type",
      align: "center",
      cell: (h) => <DirectionBadge type={h.type} size="sm" />,
    },
    {
      id: "volume",
      header: isPropr ? "SIZE" : "VOL (LOT)",
      accessorKey: "volume",
      align: "right",
      cell: (h) => (
        <VolumeDisplay
          volume={h.volume}
          unit={isPropr ? getProprBaseUnit(h.symbol) : "none"}
          size="sm"
          className="font-mono text-[11px]"
        />
      ),
    },
    {
      id: "priceRange",
      header: isVi ? "GIÁ VÀO → ĐÓNG" : "OPEN → CLOSE",
      accessorKey: "openPrice",
      align: "right",
      cell: (h) => (
        <div className="inline-flex items-center justify-end gap-1 font-mono text-[11px] whitespace-nowrap">
          <span className="text-muted-foreground">{formatHistoryPrice(h.symbol, h.openPrice)}</span>
          <ArrowRightIcon className="size-2.5 text-primary/70 shrink-0" />
          <span className="text-foreground font-semibold">
            {h.closePrice ? formatHistoryPrice(h.symbol, h.closePrice) : "-"}
          </span>
        </div>
      ),
    },
    {
      id: "closeTime",
      header: `${m.closeTime} (UTC+7)`,
      accessorKey: "closeTime",
      sortable: true,
      align: "center",
      cell: (h) => (
        <span className="text-[11px] font-mono text-muted-foreground whitespace-nowrap">
          {formatToLocalDateTime(h.closeTime, false, serverOffsetHours)}
        </span>
      ),
    },
    {
      id: "duration",
      header: m.duration,
      align: "center",
      cell: (h) => {
        const durationText = formatTradeDuration(h.openTime, h.closeTime, isVi, serverOffsetHours);
        return (
          <span className="font-mono text-[11px] text-foreground whitespace-nowrap">
            {durationText || "00:00:00"}
          </span>
        );
      },
    },
    {
      id: "profit",
      header: m.totalRealizedPnl,
      accessorKey: "profit",
      sortable: true,
      align: "right",
      cell: (h) => {
        const netPnl = h.profit + h.swap + h.commission;
        const tradePct = (netPnl / validBase) * 100;
        return <PnlDisplay value={netPnl} percent={tradePct} showIcon size="sm" />;
      },
    },
  ], [m, isVi, validBase, serverOffsetHours]);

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

    return (
      <div
        key={`${keyPrefix}-${h.ticket || idx}-${idx}`}
        data-slot="history-deck-row"
        data-outcome={isWin ? "win" : "loss"}
        className={cn(
          "group relative shrink-0 overflow-hidden rounded-[var(--radius-md)] border border-border/55 bg-card/85 px-3 py-2.5",
          "grid grid-cols-1 lg:grid-cols-[minmax(200px,1.05fr)_minmax(280px,1.5fr)_minmax(230px,1.05fr)] items-stretch gap-3",
          "transition-colors hover:border-border-strong/70 hover:bg-card",
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "absolute inset-y-2 left-0 w-[3px] rounded-r-full",
            isWin ? "bg-bull" : "bg-bear",
          )}
        />

        {/* Module 1: Identity, Size & Closed Value */}
        <div className="min-w-0 pl-1.5 flex flex-col justify-between gap-2">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              {onSelectSymbol ? (
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  onClick={() => onSelectSymbol(h.symbol)}
                  className="h-auto p-0 font-mono text-sm font-bold tracking-tight text-foreground hover:not-disabled:text-primary"
                >
                  {h.symbol}
                </Button>
              ) : (
                <span className="font-mono text-sm font-bold tracking-tight text-foreground">
                  {h.symbol}
                </span>
              )}
              <DirectionBadge type={h.type} size="sm" />
              <span
                className={cn(
                  "inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium border",
                  isWin
                    ? "bg-bull/10 text-bull border-bull/25"
                    : "bg-bear/10 text-bear border-bear/25",
                )}
              >
                {isWin
                  ? (isVi ? "Lệnh Thắng" : "Winning Trade")
                  : (isVi ? "Lệnh Thua" : "Losing Trade")}
              </span>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap text-[11px] text-muted-foreground">
              <span>{isVi ? "Khối lượng" : "Size"}</span>
              <VolumeDisplay
                volume={h.volume}
                unit={isPropr ? getProprBaseUnit(h.symbol) : "L"}
                size="sm"
                className="font-semibold text-foreground"
              />
              {h.ticket ? (
                <>
                  <span className="opacity-45">·</span>
                  <span className="font-mono">#{h.ticket}</span>
                </>
              ) : null}
            </div>
          </div>

          {closedValue !== null && (
            <div className="flex items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-border/45 bg-muted/25 px-2 py-1 text-[11px]">
              <span className="text-muted-foreground">
                {isVi ? "Giá trị đóng" : "Closed Value"}
              </span>
              <span className="font-mono font-semibold text-foreground tabular-nums">
                ${closedValue.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
          )}
        </div>

        {/* Module 2: Entry -> Close Spectrum Box */}
        <div className="min-w-0 rounded-[var(--radius-sm)] border border-border/50 bg-muted/30 px-2.5 py-2 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2 flex-wrap text-[11px]">
            <div className="inline-flex items-center gap-1.5 flex-wrap font-mono tabular-nums">
              <span className="font-sans text-muted-foreground">
                {isVi ? "Giá vào → Giá đóng:" : "Entry → Close:"}
              </span>
              <span className="text-muted-foreground">{openPriceStr}</span>
              <ArrowRightIcon className="size-3 text-muted-foreground/60 shrink-0" />
              <span className="font-semibold text-foreground">{closePriceStr}</span>
            </div>

            {priceMovePoints !== null && (
              <span
                className={cn(
                  "font-mono text-[11px] font-semibold tabular-nums",
                  priceMovePoints >= 0 ? "text-bull" : "text-bear",
                )}
              >
                {pointSign}
                {priceMovePoints.toFixed(decimals)} {isVi ? "điểm" : "points"}
              </span>
            )}
          </div>

          <div className="relative h-1.5 rounded-full bg-background/80 border border-border/40 overflow-hidden">
            <div
              className={cn(
                "h-full w-full rounded-full",
                isWin ? "bg-bull/65" : "bg-bear/65",
              )}
            />
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] text-muted-foreground font-mono tabular-nums">
            <span>
              {openTimeStr
                ? `${isVi ? "Mở" : "Opened"}: ${openTimeStr}`
                : (isVi ? "Đã khớp lệnh" : "Executed trade")}
            </span>
            <span>
              {isVi ? "Đóng" : "Closed"}: {closeTimeStr}
            </span>
          </div>
        </div>

        {/* Module 3: Realized Result, Hold Duration & Fees */}
        <div className="min-w-0 flex flex-col justify-between gap-2 lg:items-end lg:text-right">
          <div className="flex flex-wrap items-baseline justify-between lg:justify-end gap-x-2 gap-y-1 w-full">
            <span className="text-[11px] text-muted-foreground">
              {isVi ? "Lãi/lỗ ròng" : "Net Profit/Loss"}
            </span>
            <div className="inline-flex items-baseline gap-1.5 flex-wrap">
              <PnlDisplay
                value={netPnl}
                size="md"
                showIcon={false}
                animated={false}
                className="font-mono font-bold tracking-tight"
              />
              {tradePct !== null && (
                <span
                  className={cn(
                    "font-mono text-[11px] font-medium tabular-nums",
                    tradePct >= 0 ? "text-bull" : "text-bear",
                  )}
                >
                  ({tradePct >= 0 ? "+" : ""}
                  {tradePct.toFixed(2)}% {isVi ? "tài khoản" : "equity"})
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-1 items-start lg:items-end text-[11px] text-muted-foreground">
            {h.openTime && (
              <div className="inline-flex items-center gap-1.5 flex-wrap">
                <span>{isVi ? "Thời gian giữ:" : "Hold duration:"}</span>
                <TradeChronometer
                  openTime={h.openTime}
                  endTime={h.closeTime}
                  serverOffsetHours={serverOffsetHours}
                  mode="closed"
                  locale={locale}
                  compact
                />
              </div>
            )}

            {Math.abs(feesTotal) >= 0.01 && (
              <div className="inline-flex items-center gap-1 font-mono tabular-nums">
                <span className="font-sans">{isVi ? "Phí giao dịch:" : "Trading fees:"}</span>
                <span className="text-foreground/85">
                  {feesTotal >= 0 ? `+$${feesTotal.toFixed(2)}` : `-$${Math.abs(feesTotal).toFixed(2)}`}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  if (variant === "terminal") {
    return (
      <div className={cn("flex flex-col h-full min-h-0 w-full bg-transparent select-none", className)}>
        {!hideToolbar && (
          <div className="h-8.5 shrink-0 px-3 border-b border-border/40 bg-card/25 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 sm:gap-3 text-[11px] text-muted-foreground">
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
              <div className="px-2 py-0.5 rounded-md text-[11px] font-bold font-mono flex items-center gap-1 bg-card/60 border border-border/40">
                <PnlDisplay value={totalProfit} size="sm" showIcon={false} animated />
              </div>
            </div>

            <div className="relative">
              <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3 text-muted-foreground" />
              <input
                type="text"
                placeholder={m.searchPlaceholder}
                value={effectiveSearchTerm}
                onChange={(e) => setInternalSearchTerm(e.target.value)}
                className="h-6 w-36 sm:w-48 text-[11px] rounded-md border border-border/40 bg-background/50 pl-7 pr-2 text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/50"
              />
            </div>
          </div>
        )}
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="sm:hidden flex-1 min-h-0 overflow-y-auto overscroll-contain scrollbar-thin p-2 space-y-2">
            {sortedHistory.length === 0 ? (
              <div className="px-3 py-6 text-center text-xs text-muted-foreground">
                {m.noHistory}
              </div>
            ) : (
              sortedHistory.map((h, idx) =>
                renderHistorySpectrumCard(h, idx, "m-hist-deck"),
              )
            )}
          </div>
          {effectiveTerminalViewMode === "deck" ? (
            <div
              data-slot="history-execution-deck"
              className="hidden sm:flex flex-1 min-h-0 flex-col overflow-hidden"
            >
              {sortedHistory.length === 0 ? (
                <div className="flex-1 min-h-[120px] flex items-center justify-center px-3 py-6 text-center text-xs text-muted-foreground">
                  {m.noHistory}
                </div>
              ) : (
                <div
                  role="region"
                  aria-label={m.tabHistory}
                  tabIndex={0}
                  className="flex-1 min-h-0 overflow-y-auto overscroll-contain scrollbar-thin p-2.5 space-y-2"
                >
                  {sortedHistory.map((h, idx) =>
                    renderHistorySpectrumCard(h, idx, "d-hist-deck"),
                  )}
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
              rowKey={(h, idx) => (h.ticket ? `hist-t-${h.ticket}-${idx}` : `hist-${idx}`)}
              emptyText={m.noHistory}
              containerClassName="hidden sm:flex flex-1 min-h-0 border-0 rounded-none bg-transparent"
            />
          )}
        </div>
      </div>
    );
  }

  const showGrowthChart = !hideGrowthChart && !compact;
  const filteredProfitPct = validBase > 0 ? (filteredProfit / validBase) * 100 : 0;
  const totalPages = Math.max(1, Math.ceil(sortedHistory.length / effectivePageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedHistory = useMemo(() => {
    if (compact || sortedHistory.length <= effectivePageSize) return sortedHistory;
    const start = (safePage - 1) * effectivePageSize;
    return sortedHistory.slice(start, start + effectivePageSize);
  }, [compact, effectivePageSize, safePage, sortedHistory]);

  return (
    <div
      className={cn(
        showGrowthChart
          ? "flex flex-col gap-2.5 min-w-0 lg:flex-1 lg:min-h-0 lg:overflow-hidden"
          : "space-y-3 min-w-0",
        className,
      )}
    >
      {showGrowthChart && (
        <AccountGrowthChart
          history={history}
          account={account}
          serverOffsetHours={serverOffsetHours}
          className="shrink-0"
        />
      )}

      <div
        ref={tableStageRef}
        className={cn(
          "min-w-0 flex flex-col",
          showGrowthChart && "lg:flex-1 lg:min-h-0",
        )}
      >
      <Frame
        variant={compact ? "band" : "default"}
        className="flex flex-col min-w-0 max-h-full rounded-2xl"
      >
        {/* Adaptive Header: wraps cleanly across breakpoints without grid/flex collision */}
        <Frame.Header
          ref={frameHeaderRef}
          className={cn(
            "!flex flex-wrap items-center justify-between gap-2.5 shrink-0",
            compact ? "px-3 py-2" : "px-3.5 py-2",
          )}
        >
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            <Frame.Title className="text-xs font-bold uppercase tracking-[0.06em] text-foreground">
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
                  className="h-6 px-2.5 text-[11px] font-medium"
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
                placeholder={m.searchPlaceholder}
                value={effectiveSearchTerm}
                onChange={(e) => setInternalSearchTerm(e.target.value)}
                className="h-7 text-[11px]"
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
                className="h-6 gap-1 px-2.5 text-[11px] font-medium"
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
                className="h-6 gap-1 px-2.5 text-[11px] font-medium"
              >
                <LayoutGridIcon className="size-3" />
                <span>{isVi ? "Thẻ" : "Cards"}</span>
              </Button>
            </ButtonGroup>
          </div>
        </Frame.Header>

        {/* Unclipped Fluid Panel: grows naturally with current page rows, horizontal scroll only when needed */}
        <Frame.Panel
          className={cn(
            "min-w-0 flex flex-col divide-y-0",
            compact ? "max-h-[420px] rounded-xl" : "border-b border-border/60",
          )}
        >
          {viewMode === "cards" ? (
            <div
              tabIndex={0}
              role="region"
              aria-label={m.tabHistory}
              className={cn(
                "p-3",
                compact && "flex-1 min-h-0 overflow-y-auto overscroll-contain [scrollbar-gutter:stable] scrollbar-thin",
              )}
            >
              {paginatedHistory.length === 0 ? (
                <div className="py-10 text-center text-xs text-muted-foreground">
                  {m.noHistory}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 content-start">
                  {paginatedHistory.map((h, idx) => {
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
                              {h.symbol}
                            </span>
                            <span className="inline-flex items-center gap-0.5 font-mono text-[11px] text-muted-foreground">
                              <HashIcon className="size-2.5" />
                              {h.ticket}
                            </span>
                            <VolumeDisplay
                              volume={h.volume}
                              unit={isPropr ? getProprBaseUnit(h.symbol) : "L"}
                              size="sm"
                              className="text-[11px] text-primary"
                            />
                          </div>
                          <PnlDisplay value={netPnl} percent={tradePct} showIcon size="sm" />
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-[11px]">
                          <div className="flex items-center gap-1 font-mono text-foreground truncate">
                            <span className="text-muted-foreground">
                              {formatHistoryPrice(h.symbol, h.openPrice)}
                            </span>
                            <ArrowRightIcon className="size-2.5 text-primary shrink-0" />
                            <span className="font-semibold">
                              {h.closePrice ? formatHistoryPrice(h.symbol, h.closePrice) : "-"}
                            </span>
                          </div>
                          <div className="flex items-center justify-end gap-1 font-mono text-foreground">
                            <ClockIcon className="size-3 text-info shrink-0" />
                            <span>{durationText || "00:00:00"}</span>
                          </div>
                          <div className="flex items-center gap-1 font-mono text-muted-foreground truncate">
                            <CalendarIcon className="size-3 shrink-0" />
                            <span>{openTimeStr}</span>
                          </div>
                          <div className="flex items-center justify-end gap-1 font-mono text-muted-foreground truncate">
                            <span>{closeTimeStr}</span>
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
              stickyHeader
              maxHeight={compact ? "100%" : "none"}
              scrollLabel={m.tabHistory}
              data={paginatedHistory}
              columns={cardColumns}
              rowKey={(h, idx) => `history-table-${h.ticket}-${idx}`}
              emptyText={m.noHistory}
              containerClassName={cn(
                "border-0 rounded-none bg-transparent",
                compact && "flex-1 min-h-0 h-full",
              )}
            />
          )}
        </Frame.Panel>

        {/* Summary + Viewport-Fitted Pagination Footer */}
        {!compact && (
          <Frame.Footer
            ref={frameFooterRef}
            className="shrink-0 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2.5 text-[11px] font-mono"
          >
            <div className="flex flex-wrap items-center gap-3 text-muted-foreground">
              <span className="inline-flex items-baseline gap-1">
                <RollingNumber value={filteredWins} format={{ maximumFractionDigits: 0 }} duration={240} />
                <span>{isVi ? "thắng" : "W"} ·</span>
                <RollingNumber value={filteredLosses} format={{ maximumFractionDigits: 0 }} duration={240} />
                <span>{isVi ? "thua" : "L"}</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span>{isVi ? "Tổng lọc:" : "Filtered Net:"}</span>
                <PnlDisplay value={filteredProfit} percent={filteredProfitPct} size="sm" animated />
              </span>
            </div>

            {sortedHistory.length > effectivePageSize && (
              <Pagination
                count={totalPages}
                page={safePage}
                onPageChange={setPage}
                size="sm"
                className="w-auto"
              >
                <Pagination.Status
                  page={safePage}
                  pageSize={effectivePageSize}
                  total={sortedHistory.length}
                />
              </Pagination>
            )}
          </Frame.Footer>
        )}
      </Frame>
      </div>
    </div>
  );
});
