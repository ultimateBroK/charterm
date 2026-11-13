"use client";

import { useState, useMemo, memo } from "react";
import {
  SearchIcon,
  HistoryIcon,
  AwardIcon,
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
import { Button } from "@/components/panelui/button";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { TradingTable, type ColumnDef } from "@/components/trading/trading-table";
import {
  DirectionBadge,
  PnlDisplay,
  VolumeDisplay,
} from "@/components/trading/trading-atoms";

type HistoryTradesTableProps = {
  history: Mt5HistoryTrade[];
  account?: Mt5AccountSummary;
  variant?: "card" | "terminal";
  className?: string;
  onSelectSymbol?: (symbol: string) => void;
  searchTerm?: string;
  hideToolbar?: boolean;
  hideGrowthChart?: boolean;
  compact?: boolean;
};

type SortableHistoryField = keyof Mt5HistoryTrade;

export const HistoryTradesTable = memo(function HistoryTradesTable({
  history,
  account,
  variant = "card",
  className,
  onSelectSymbol,
  searchTerm: externalSearchTerm,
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
  const [viewMode, setViewMode] = useState<"cards" | "table">(compact ? "table" : "cards");

  const filteredHistory = useMemo(() => {
    const term = effectiveSearchTerm.toLowerCase();
    if (!term) return history;
    return history.filter(
      (h) =>
        h.symbol.toLowerCase().includes(term) ||
        h.ticket.toString().includes(effectiveSearchTerm),
    );
  }, [history, effectiveSearchTerm]);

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

  const { totalTrades, winRate, totalProfit, totalProfitPct, validBase } = useMemo(() => {
    const total = history.length;
    let wins = 0;
    let profit = 0;
    for (const h of history) {
      if (h.profit >= 0) wins++;
      profit += h.profit + h.swap + h.commission;
    }
    const rate = total > 0 ? (wins / total) * 100 : 0;
    const baseBalance = account?.initialBalance || (account ? account.balance - profit : 0);
    const base = baseBalance > 0 ? baseBalance : (account?.balance || 10000);
    const pct = (profit / base) * 100;
    return {
      totalTrades: total,
      winRate: rate,
      totalProfit: profit,
      totalProfitPct: pct,
      validBase: base,
    };
  }, [history, account]);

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
            className="h-auto p-0 font-bold text-foreground hover:not-disabled:text-primary"
          >
            {h.symbol}
          </Button>
        ) : (
          <span className="font-bold text-foreground">{h.symbol}</span>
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
      id: "openPrice",
      header: m.openPrice,
      accessorKey: "openPrice",
      cell: (h) => (
        <span className="font-mono text-muted-foreground text-[11px]">
          {h.openPrice}
        </span>
      ),
    },
    {
      id: "closePrice",
      header: m.closePrice,
      accessorKey: "closePrice",
      cell: (h) => (
        <span className="font-mono font-semibold text-foreground text-[11px]">
          {h.closePrice || "-"}
        </span>
      ),
    },
    {
      id: "openTime",
      header: m.openTime,
      accessorKey: "openTime",
      sortable: true,
      cell: (h) => (
        <span className="font-mono text-muted-foreground text-[11px]">
          {h.openTime ? formatToLocalDateTime(h.openTime, false) : "-"}
        </span>
      ),
    },
    {
      id: "closeTime",
      header: m.closeTime,
      accessorKey: "closeTime",
      sortable: true,
      cell: (h) => (
        <span className="font-mono text-muted-foreground text-[11px]">
          {formatToLocalDateTime(h.closeTime, false)}
        </span>
      ),
    },
    {
      id: "swap",
      header: "SWAP",
      accessorKey: "swap",
      cell: (h) => (
        <span className="font-mono text-muted-foreground text-[11px]">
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
      cell: (h) => <PnlDisplay value={h.profit + h.swap + h.commission} size="sm" />,
    },
  ], [m, onSelectSymbol]);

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
      id: "openPrice",
      header: m.openPrice,
      accessorKey: "openPrice",
      align: "right",
      cell: (h) => (
        <span className="font-mono text-muted-foreground text-[11px]">
          {h.openPrice}
        </span>
      ),
    },
    {
      id: "closePrice",
      header: m.closePrice,
      accessorKey: "closePrice",
      align: "right",
      cell: (h) => (
        <span className="font-mono text-foreground font-semibold text-[11px]">
          {h.closePrice || "-"}
        </span>
      ),
    },
    {
      id: "openTime",
      header: `${m.openTime} (UTC+7)`,
      accessorKey: "openTime",
      sortable: true,
      align: "center",
      cell: (h) => (
        <span className="text-[11px] font-mono text-muted-foreground">
          {h.openTime ? formatToLocalDateTime(h.openTime, false) : "-"}
        </span>
      ),
    },
    {
      id: "closeTime",
      header: `${m.closeTime} (UTC+7)`,
      accessorKey: "closeTime",
      sortable: true,
      align: "center",
      cell: (h) => (
        <span className="text-[11px] font-mono text-muted-foreground">
          {formatToLocalDateTime(h.closeTime, false)}
        </span>
      ),
    },
    {
      id: "duration",
      header: m.duration,
      align: "center",
      cell: (h) => {
        const durationText = formatTradeDuration(h.openTime, h.closeTime, isVi);
        return (
          <span className="font-mono text-[11px] text-foreground">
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
  ], [m, isVi, validBase]);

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
              <span>
                {m.winRate}:{" "}
                <span className="font-semibold text-bull font-mono">
                  {winRate.toFixed(1)}%
                </span>
              </span>
              <span className="text-border/80">|</span>
              <div className="px-2 py-0.5 rounded-md text-[11px] font-bold font-mono flex items-center gap-1 bg-card/60 border border-border/40">
                <PnlDisplay value={totalProfit} size="sm" showIcon={false} />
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
        <div className="flex-1 min-h-0 overflow-auto scrollbar-thin">
          <div className="sm:hidden divide-y divide-border/30">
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
                      {formatToLocalDateTime(h.closeTime, false)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
          <TradingTable
            variant="terminal"
            data={sortedHistory}
            columns={terminalColumns}
            rowKey={(h, idx) => (h.ticket ? `hist-t-${h.ticket}-${idx}` : `hist-${idx}`)}
            emptyText={m.noHistory}
            containerClassName="hidden sm:block border-0 rounded-none bg-transparent"
          />
        </div>
      </div>
    );
  }

  return (
    <div className={cn("space-y-3", className)}>
      {!hideGrowthChart && !compact && <AccountGrowthChart history={history} account={account} />}

      <div
        className={cn(
          "space-y-3 transition-all duration-300",
          compact
            ? "bg-card/80 border border-border rounded-xl p-3 sm:p-3.5"
            : "glass-surface border border-border p-3 sm:p-4 rounded-2xl shadow-xs"
        )}
      >
        {!compact && (
        <div className="grid grid-cols-3 gap-2">
          <div className="glass-inset p-2.5 rounded-xl flex items-center gap-2.5">
            <div className="hidden sm:flex glass-chip rounded-xl p-2 text-primary shrink-0">
              <HistoryIcon className="size-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground truncate">
                {m.totalTrades}
              </div>
              <div className="text-sm sm:text-base font-bold text-foreground truncate">
                {totalTrades} {isVi ? "lệnh" : "trades"}
              </div>
            </div>
          </div>

          <div className="glass-inset p-2.5 rounded-xl flex items-center gap-2.5">
            <div className="hidden sm:flex glass-chip rounded-xl p-2 text-bull shrink-0">
              <AwardIcon className="size-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground truncate">
                {m.winRate}
              </div>
              <div className="text-sm sm:text-base font-bold text-bull">{winRate.toFixed(1)}%</div>
            </div>
          </div>

          <div className="glass-inset p-2.5 rounded-xl flex items-center gap-2.5">
            <div className="hidden sm:flex glass-chip rounded-xl p-2 border border-border/40 shrink-0">
              <PnlDisplay value={totalProfit} showIcon size="sm" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground truncate">
                {m.totalRealizedPnl}
              </div>
              <div className="truncate">
                <PnlDisplay value={totalProfit} percent={totalProfitPct} size="sm" />
              </div>
            </div>
          </div>
        </div>
        )}

        <div className={cn("flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between", !compact && "pt-2 border-t glass-hairline")}>
          <div className="flex items-center gap-3">
            <h3 className="text-base font-bold text-foreground">
              {m.tabHistory}
            </h3>

            <div className="flex items-center glass-chip p-1 rounded-xl text-xs font-medium">
              <Button
                type="button"
                variant={viewMode === "cards" ? "default" : "ghost"}
                size="sm"
                onClick={() => setViewMode("cards")}
                className={cn(
                  "h-auto gap-1.5 px-3 py-1 rounded-lg",
                  viewMode === "cards"
                    ? "bg-primary text-white font-bold shadow-xs glass-accent-ring hover:not-disabled:bg-primary/90 hover:not-disabled:text-white"
                    : "text-muted-foreground hover:not-disabled:text-foreground",
                )}
              >
                <LayoutGridIcon className="size-3.5" />
                <span>{isVi ? "Thẻ Card" : "Cards"}</span>
              </Button>
              <Button
                type="button"
                variant={viewMode === "table" ? "default" : "ghost"}
                size="sm"
                onClick={() => setViewMode("table")}
                className={cn(
                  "h-auto gap-1.5 px-3 py-1 rounded-lg",
                  viewMode === "table"
                    ? "bg-primary text-white font-bold shadow-xs glass-accent-ring hover:not-disabled:bg-primary/90 hover:not-disabled:text-white"
                    : "text-muted-foreground hover:not-disabled:text-foreground",
                )}
              >
                <TableIcon className="size-3.5" />
                <span>{isVi ? "Bảng Table" : "Table"}</span>
              </Button>
            </div>
          </div>

          <div className="relative">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <input
              type="text"
              placeholder={m.searchPlaceholder}
              value={effectiveSearchTerm}
              onChange={(e) => setInternalSearchTerm(e.target.value)}
              className="glass-inset h-9 w-44 sm:w-56 rounded-xl pl-9 pr-3 text-xs text-foreground focus:outline-none focus:glass-accent-ring"
            />
          </div>
        </div>

        {viewMode === "cards" ? (
          <div className="space-y-3">
            {sortedHistory.length === 0 ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                {m.noHistory}
              </div>
            ) : (
              sortedHistory.map((h, idx) => {
                const netPnl = h.profit + h.swap + h.commission;
                const durationText = formatTradeDuration(h.openTime, h.closeTime, isVi);
                const openTimeStr = h.openTime ? formatToLocalDateTime(h.openTime, false) : "-";
                const closeTimeStr = formatToLocalDateTime(h.closeTime, false);
                const tradePct = (netPnl / validBase) * 100;

                return (
                  <div
                    key={`card-trade-${h.ticket}-${idx}`}
                    className="group relative overflow-hidden rounded-xl border border-border bg-card/50 backdrop-blur-md p-4 space-y-3.5 hover:border-primary/45 hover:bg-card/70 transition-all duration-200 shadow-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2.5 border-b border-border/75">
                      <div className="flex items-center gap-2 flex-wrap">
                        <DirectionBadge type={h.type} size="sm" />

                        <span className="font-extrabold text-foreground text-sm sm:text-base tracking-tight">
                          {h.symbol}
                        </span>

                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-muted/30 border border-border/80 font-mono text-xs text-muted-foreground">
                          <HashIcon className="size-3 text-muted-foreground" />
                          {h.ticket}
                        </span>

                        <VolumeDisplay volume={h.volume} unit="Lot" size="sm" className="px-2 py-0.5 rounded-md bg-primary/10 border border-primary/20 text-primary" />
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-border/80 bg-card/60 font-mono">
                          <PnlDisplay value={netPnl} percent={tradePct} showIcon size="sm" />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                      <div className="rounded-lg border border-border/75 bg-muted/20 p-2.5 flex flex-col justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                          {isVi ? "Giá Vào ➔ Giá Đóng" : "Open ➔ Close Price"}
                        </span>
                        <div className="mt-1 font-mono text-xs font-semibold text-foreground flex items-center gap-1.5 flex-wrap">
                          <span className="text-muted-foreground">{h.openPrice}</span>
                          <ArrowRightIcon className="size-3 text-primary shrink-0" />
                          <span className="text-foreground font-bold">{h.closePrice || "-"}</span>
                        </div>
                      </div>

                      <div className="rounded-lg border border-border/75 bg-muted/20 p-2.5 flex flex-col justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                          <ClockIcon className="size-3 text-info" />
                          {isVi ? "Thời Gian Giữ Lệnh" : "Holding Duration"}
                        </span>
                        <div className="mt-1 font-mono text-xs font-bold text-foreground">
                          {durationText || "00:00:00"}
                        </div>
                      </div>

                      <div className="rounded-lg border border-border/75 bg-muted/20 p-2.5 flex flex-col justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                          <CalendarIcon className="size-3 text-muted-foreground" />
                          {isVi ? "Thời Gian Vào Lệnh" : "Opened At"}
                        </span>
                        <div className="mt-1 font-mono text-xs text-muted-foreground">
                          {openTimeStr}
                        </div>
                      </div>

                      <div className="rounded-lg border border-border/75 bg-muted/20 p-2.5 flex flex-col justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                          <CalendarIcon className="size-3 text-muted-foreground" />
                          {isVi ? "Thời Gian Chốt Lệnh" : "Closed At"}
                        </span>
                        <div className="mt-1 font-mono text-xs text-muted-foreground">
                          {closeTimeStr}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl">
            <TradingTable
              variant="surface"
              data={sortedHistory}
              columns={cardColumns}
              rowKey={(h, idx) => `history-table-${h.ticket}-${idx}`}
              emptyText={m.noHistory}
            />
          </div>
        )}
      </div>
    </div>
  );
});
