"use client";

import { useState, useMemo, useEffect, memo } from "react";
import {
  SearchIcon,
  ClockIcon,
  LayoutGridIcon,
  TableIcon,
  ArrowRightIcon,
  CalendarIcon,
  HashIcon,
} from "lucide-react";
import type { Mt5HistoryTrade, Mt5AccountSummary } from "@/lib/mt5/types";
import { formatToLocalDateTime, formatTradeDuration } from "@/lib/telegram/formatters";
import { AccountGrowthChart } from "@/components/mt5/account-growth-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Frame } from "@/components/panelui/frame";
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
  className?: string;
  onSelectSymbol?: (symbol: string) => void;
  searchTerm?: string;
  outcomeFilter?: "all" | "win" | "loss";
  hideToolbar?: boolean;
  hideGrowthChart?: boolean;
  compact?: boolean;
};

type SortableHistoryField = keyof Mt5HistoryTrade;

export const HistoryTradesTable = memo(function HistoryTradesTable({
  history,
  account,
  serverOffsetHours,
  variant = "card",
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

  const [internalSearchTerm, setInternalSearchTerm] = useState("");
  const effectiveSearchTerm = externalSearchTerm !== undefined ? externalSearchTerm : internalSearchTerm;
  const [sortField, setSortField] = useState<SortableHistoryField>("closeTime");
  const [sortAsc, setSortAsc] = useState(false);
  const [internalOutcomeFilter, setOutcomeFilter] = useState<"all" | "win" | "loss">("all");
  const outcomeFilter = externalOutcomeFilter ?? internalOutcomeFilter;
  const [viewMode, setViewMode] = useState<"cards" | "table">("table");
  const PAGE_SIZE = 25;
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [effectiveSearchTerm, outcomeFilter]);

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
      header: "VOL",
      accessorKey: "volume",
      sortable: true,
      cell: (h) => <VolumeDisplay volume={h.volume} unit="L" size="sm" className="font-semibold" />,
    },
    {
      id: "priceRange",
      header: isVi ? "Vào → Đóng" : "Open → Close",
      accessorKey: "openPrice",
      cell: (h) => (
        <div className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums whitespace-nowrap">
          <span className="text-muted-foreground">{h.openPrice}</span>
          <ArrowRightIcon className="size-2.5 text-muted-foreground/55 shrink-0" />
          <span className="font-semibold text-foreground">{h.closePrice || "-"}</span>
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
  ], [m, onSelectSymbol, isVi, locale, account, validBase, serverOffsetHours]);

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
      header: "VOL (LOT)",
      accessorKey: "volume",
      align: "right",
      cell: (h) => <VolumeDisplay volume={h.volume} unit="none" size="sm" className="font-mono text-[11px]" />,
    },
    {
      id: "priceRange",
      header: isVi ? "GIÁ VÀO → ĐÓNG" : "OPEN → CLOSE",
      accessorKey: "openPrice",
      align: "right",
      cell: (h) => (
        <div className="inline-flex items-center justify-end gap-1 font-mono text-[11px] whitespace-nowrap">
          <span className="text-muted-foreground">{h.openPrice}</span>
          <ArrowRightIcon className="size-2.5 text-primary/70 shrink-0" />
          <span className="text-foreground font-semibold">{h.closePrice || "-"}</span>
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
          <div className="sm:hidden flex-1 min-h-0 overflow-auto scrollbar-thin divide-y divide-border/30">
            {sortedHistory.length === 0 ? (
              <div className="px-3 py-6 text-center text-xs text-muted-foreground">
                {m.noHistory}
              </div>
            ) : (
              sortedHistory.map((h, idx) => (
                <div
                  key={h.ticket ? `m-hist-${h.ticket}-${idx}` : `m-hist-${idx}`}
                  className="flex flex-col gap-1 px-3 py-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {onSelectSymbol ? (
                        <Button
                          type="button"
                          variant="link"
                          size="sm"
                          onClick={() => onSelectSymbol(h.symbol)}
                          className="min-h-8 h-auto p-0 font-bold text-foreground hover:not-disabled:text-primary touch-manipulation"
                        >
                          {h.symbol}
                        </Button>
                      ) : (
                        <span className="font-bold text-foreground">{h.symbol}</span>
                      )}
                      <DirectionBadge type={h.type} size="sm" />
                      <VolumeDisplay volume={h.volume} unit="L" size="sm" className="font-semibold text-muted-foreground" />
                    </div>
                    <PnlDisplay value={h.profit + h.swap + h.commission} size="sm" />
                  </div>
                  <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-muted-foreground">
                    <span className="truncate">
                      {h.openPrice} <span className="opacity-60">→</span>{" "}
                      <span className="font-semibold text-foreground">{h.closePrice || "-"}</span>
                    </span>
                    <span className="shrink-0 truncate">
                      {formatToLocalDateTime(h.closeTime, false, serverOffsetHours)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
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
        </div>
      </div>
    );
  }

  const showSplitGrowth = !hideGrowthChart && !compact;
  const filteredProfitPct = validBase > 0 ? (filteredProfit / validBase) * 100 : 0;
  const totalPages = Math.max(1, Math.ceil(sortedHistory.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedHistory = useMemo(() => {
    if (compact || sortedHistory.length <= PAGE_SIZE) return sortedHistory;
    const start = (safePage - 1) * PAGE_SIZE;
    return sortedHistory.slice(start, start + PAGE_SIZE);
  }, [compact, safePage, sortedHistory]);

  return (
    <div
      className={cn(
        showSplitGrowth
          ? "flex flex-col lg:grid lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)] lg:flex-1 lg:min-h-0 lg:overflow-hidden gap-2.5"
          : "space-y-3",
        className,
      )}
    >
      {showSplitGrowth && (
        <div className="lg:col-span-5 xl:col-span-4 lg:min-h-0 lg:h-full flex flex-col">
          <AccountGrowthChart history={history} account={account} compact className="lg:h-full" />
        </div>
      )}

      <Frame
        variant={compact ? "band" : "default"}
        className={cn(
          "flex flex-col min-w-0",
          showSplitGrowth
            ? "lg:col-span-7 xl:col-span-8 lg:min-h-0 lg:h-full rounded-2xl"
            : compact
              ? "rounded-2xl"
              : "rounded-2xl",
        )}
      >
        {/* Pinned Workbench Header synced with Left Growth Panel */}
        <Frame.Header
          className={cn(
            "flex flex-wrap items-center justify-between gap-2 shrink-0",
            compact ? "px-3 py-2" : "px-3.5 py-2.5 min-h-[42px]",
          )}
        >
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            <Frame.Title className="text-[11px] font-bold uppercase tracking-[0.06em] text-foreground">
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
                  className="h-6 px-2 text-[11px] font-medium"
                >
                  {opt.label}
                </Button>
              ))}
            </ButtonGroup>
          </div>

          <Frame.Action className="flex items-center gap-2 shrink-0">
            <Input.Group className="w-36 sm:w-44">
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
            </Input.Group>

            <ButtonGroup aria-label={isVi ? "Chế độ hiển thị" : "View mode"}>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                aria-pressed={viewMode === "table"}
                onClick={() => setViewMode("table")}
                className="h-6 gap-1 px-2 text-[11px] font-medium"
              >
                <TableIcon className="size-3" />
                <span className="hidden sm:inline">{isVi ? "Bảng" : "Table"}</span>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                aria-pressed={viewMode === "cards"}
                onClick={() => setViewMode("cards")}
                className="h-6 gap-1 px-2 text-[11px] font-medium"
              >
                <LayoutGridIcon className="size-3" />
                <span className="hidden sm:inline">{isVi ? "Thẻ" : "Cards"}</span>
              </Button>
            </ButtonGroup>
          </Frame.Action>
        </Frame.Header>

        {/* Internal Scrollable Region (keeps outer page lock at 100dvh on desktop) */}
        <Frame.Panel
          className={cn(
            "min-h-0 flex flex-col divide-y-0",
            compact ? "max-h-[420px] rounded-xl" : "flex-1 overflow-hidden",
          )}
        >
          {viewMode === "cards" ? (
            <div
              tabIndex={0}
              role="region"
              aria-label={m.tabHistory}
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain [scrollbar-gutter:stable] p-2.5 scrollbar-thin"
            >
              {paginatedHistory.length === 0 ? (
                <div className="py-12 text-center text-xs text-muted-foreground">
                  {m.noHistory}
                </div>
              ) : (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-2 content-start">
                  {paginatedHistory.map((h, idx) => {
                    const netPnl = h.profit + h.swap + h.commission;
                    const durationText = formatTradeDuration(h.openTime, h.closeTime, isVi, serverOffsetHours);
                    const openTimeStr = h.openTime ? formatToLocalDateTime(h.openTime, false, serverOffsetHours) : "-";
                    const closeTimeStr = formatToLocalDateTime(h.closeTime, false, serverOffsetHours);
                    const tradePct = (netPnl / validBase) * 100;

                    return (
                      <div
                        key={`card-trade-${h.ticket}-${idx}`}
                        className="rounded-xl border border-border/80 bg-card/60 p-3 space-y-2 hover:border-border transition-colors"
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
                            <VolumeDisplay volume={h.volume} unit="L" size="sm" className="text-[11px] text-primary" />
                          </div>
                          <PnlDisplay value={netPnl} percent={tradePct} showIcon size="sm" />
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-[11px]">
                          <div className="flex items-center gap-1 font-mono text-foreground truncate">
                            <span className="text-muted-foreground">{h.openPrice}</span>
                            <ArrowRightIcon className="size-2.5 text-primary shrink-0" />
                            <span className="font-semibold">{h.closePrice || "-"}</span>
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
              maxHeight="100%"
              scrollLabel={m.tabHistory}
              data={paginatedHistory}
              columns={cardColumns}
              rowKey={(h, idx) => `history-table-${h.ticket}-${idx}`}
              emptyText={m.noHistory}
              containerClassName="flex-1 min-h-0 h-full border-0 rounded-none bg-transparent"
            />
          )}
        </Frame.Panel>

        {/* Pinned Summary + Pagination Footer */}
        {!compact && (
          <Frame.Footer className="shrink-0 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
            <div className="flex items-center gap-3 text-muted-foreground">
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

            {sortedHistory.length > PAGE_SIZE && (
              <Pagination
                count={totalPages}
                page={safePage}
                onPageChange={setPage}
                size="sm"
                className="w-auto"
              >
                <Pagination.Status
                  page={safePage}
                  pageSize={PAGE_SIZE}
                  total={sortedHistory.length}
                />
              </Pagination>
            )}
          </Frame.Footer>
        )}
      </Frame>
    </div>
  );
});
