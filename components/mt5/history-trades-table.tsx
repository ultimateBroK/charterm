"use client";

import { useState, useMemo, memo } from "react";
import {
  ArrowUpDownIcon,
  SearchIcon,
  HistoryIcon,
  TrendingUpIcon,
  TrendingDownIcon,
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
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type HistoryTradesTableProps = {
  history: Mt5HistoryTrade[];
  account?: Mt5AccountSummary;
  variant?: "card" | "terminal";
  className?: string;
  onSelectSymbol?: (symbol: string) => void;
  searchTerm?: string;
  hideToolbar?: boolean;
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
}: HistoryTradesTableProps) {

  const { locale, t } = useI18n();
  const m = t.mt5Monitor;
  const isVi = locale === "vi";

  const [internalSearchTerm, setInternalSearchTerm] = useState("");
  const effectiveSearchTerm = externalSearchTerm !== undefined ? externalSearchTerm : internalSearchTerm;
  const [sortField, setSortField] = useState<SortableHistoryField>("closeTime");
  const [sortAsc, setSortAsc] = useState(false);
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");

  const filteredHistory = useMemo(() => {
    const term = effectiveSearchTerm.toLowerCase();
    if (!term) return history;
    return history.filter(
      (h) =>
        h.symbol.toLowerCase().includes(term) ||
        h.ticket.toString().includes(effectiveSearchTerm)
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

  const toggleSort = (field: SortableHistoryField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(false);
    }
  };

  if (variant === "terminal") {
    return (
      <div className={cn("flex flex-col h-full min-h-0 w-full bg-transparent select-none", className)}>
        {/* Compact Dock Toolbar (hidden when dock header is unified) */}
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
              <div
                className={cn(
                  "px-2 py-0.5 rounded-md text-[11px] font-bold font-mono flex items-center gap-1",
                  totalProfit >= 0
                    ? "bg-bull/15 text-bull border border-bull/20"
                    : "bg-bear/15 text-bear border border-bear/20"
                )}
              >
                <span>{totalProfit >= 0 ? "+" : ""}${totalProfit.toFixed(2)}</span>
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
        {/* Scrollable table container with sticky header */}
        <div className="flex-1 min-h-0 overflow-auto scrollbar-thin">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="sticky top-0 z-10 bg-card/95 backdrop-blur-xs border-b border-border/50 text-[10.5px] uppercase tracking-wider font-semibold text-muted-foreground whitespace-nowrap">
              <tr>
                <th
                  className="py-1.5 px-2.5 cursor-pointer hover:text-foreground"
                  onClick={() => toggleSort("ticket")}
                >
                  <div className="flex items-center gap-1">
                    {m.ticket} <ArrowUpDownIcon className="size-3" />
                  </div>
                </th>
                <th
                  className="py-1.5 px-2.5 cursor-pointer hover:text-foreground"
                  onClick={() => toggleSort("symbol")}
                >
                  <div className="flex items-center gap-1">
                    {m.symbol} <ArrowUpDownIcon className="size-3" />
                  </div>
                </th>
                <th className="py-1.5 px-2.5">{m.type}</th>
                <th
                  className="py-1.5 px-2.5 cursor-pointer hover:text-foreground"
                  onClick={() => toggleSort("volume")}
                >
                  <div className="flex items-center gap-1">
                    VOL <ArrowUpDownIcon className="size-3" />
                  </div>
                </th>
                <th className="py-1.5 px-2.5">{m.openPrice}</th>
                <th className="py-1.5 px-2.5">{m.closePrice}</th>
                <th
                  className="py-1.5 px-2.5 cursor-pointer hover:text-foreground"
                  onClick={() => toggleSort("openTime")}
                >
                  <div className="flex items-center gap-1">
                    {m.openTime} <ArrowUpDownIcon className="size-3" />
                  </div>
                </th>
                <th
                  className="py-1.5 px-2.5 cursor-pointer hover:text-foreground"
                  onClick={() => toggleSort("closeTime")}
                >
                  <div className="flex items-center gap-1">
                    {m.closeTime} <ArrowUpDownIcon className="size-3" />
                  </div>
                </th>
                <th className="py-1.5 px-2.5">SWAP</th>
                <th
                  className="py-1.5 px-2.5 text-right cursor-pointer hover:text-foreground"
                  onClick={() => toggleSort("profit")}
                >
                  <div className="flex items-center justify-end gap-1">
                    {m.totalRealizedPnl} <ArrowUpDownIcon className="size-3" />
                  </div>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/20 font-medium">
              {sortedHistory.length === 0 ? (
                <tr>
                  <td
                    colSpan={10}
                    className="py-5 text-center text-xs text-muted-foreground"
                  >
                    {m.noHistory}
                  </td>
                </tr>
              ) : (
                sortedHistory.map((h, idx) => {
                  const netPnl = h.profit + h.swap + h.commission;
                  const isWin = netPnl >= 0;
                  const openTimeStr = h.openTime ? formatToLocalDateTime(h.openTime, false) : "-";
                  const closeTimeStr = formatToLocalDateTime(h.closeTime, false);
                  const uniqueKey = h.ticket ? `hist-t-${h.ticket}-${idx}` : `hist-${idx}`;

                  return (
                    <tr
                      key={uniqueKey}
                      className="hover:bg-muted/30 transition-colors duration-150 whitespace-nowrap"
                    >
                      <td className="py-1.5 px-2.5 font-mono text-muted-foreground text-[11px]">
                        #{h.ticket}
                      </td>
                      <td className="py-1.5 px-2.5 font-bold text-foreground">
                        {onSelectSymbol ? (
                          <button
                            type="button"
                            onClick={() => onSelectSymbol(h.symbol)}
                            className="font-bold text-foreground hover:text-primary hover:underline transition-colors"
                          >
                            {h.symbol}
                          </button>
                        ) : (
                          h.symbol
                        )}
                      </td>
                      <td className="py-1.5 px-2.5">
                        <span
                          className={cn(
                            "px-1.5 py-0.5 rounded font-bold text-[10px] uppercase tracking-wider",
                            h.type === "BUY"
                              ? "bg-bull/15 text-bull border border-bull/20"
                              : "bg-bear/15 text-bear border border-bear/20"
                          )}
                        >
                          {h.type}
                        </span>
                      </td>
                      <td className="py-1.5 px-2.5 font-mono font-semibold text-[11px]">
                        {h.volume.toFixed(2)}L
                      </td>
                      <td className="py-1.5 px-2.5 font-mono text-muted-foreground text-[11px]">
                        {h.openPrice}
                      </td>
                      <td className="py-1.5 px-2.5 font-mono font-semibold text-foreground text-[11px]">
                        {h.closePrice || "-"}
                      </td>
                      <td className="py-1.5 px-2.5 font-mono text-muted-foreground text-[11px]">
                        {openTimeStr}
                      </td>
                      <td className="py-1.5 px-2.5 font-mono text-muted-foreground text-[11px]">
                        {closeTimeStr}
                      </td>
                      <td className="py-1.5 px-2.5 font-mono text-muted-foreground text-[11px]">
                        ${h.swap.toFixed(2)}
                      </td>
                      <td className="py-1.5 px-2.5 text-right font-mono font-bold text-[11px]">
                        <span
                          className={cn(
                            isWin ? "text-bull" : "text-bear"
                          )}
                        >
                          {isWin ? "+" : ""}${netPnl.toFixed(2)}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("space-y-6", className)}>
      {/* Account Growth Curve Chart Component */}
      <AccountGrowthChart history={history} account={account} />

      {/* Main Trade History Panel */}
      <div className="glass-surface p-4 sm:p-5 rounded-2xl shadow-xs space-y-4 transition-all duration-300">
        {/* Themed Stats Cards Grid */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {/* Card 1: Closed Trades */}
          <div className="glass-inset p-3.5 rounded-xl flex items-center gap-3">
            <div className="glass-chip rounded-xl p-2.5 text-primary">
              <HistoryIcon className="size-5" />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                {m.totalTrades}
              </div>
              <div className="text-lg font-bold text-foreground">
                {totalTrades} {isVi ? "lệnh" : "trades"}
              </div>
            </div>
          </div>

          {/* Card 2: Win Rate */}
          <div className="glass-inset p-3.5 rounded-xl flex items-center gap-3">
            <div className="glass-chip rounded-xl p-2.5 text-bull">
              <AwardIcon className="size-5" />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                {m.winRate}
              </div>
              <div className="text-lg font-bold text-bull">{winRate.toFixed(1)}%</div>
            </div>
          </div>

          {/* Card 3: Total Realized PnL */}
          <div className="glass-inset p-3.5 rounded-xl flex items-center gap-3">
            <div
              className={cn(
                "glass-chip rounded-xl p-2.5 border",
                totalProfit >= 0
                  ? "text-bull border-bull/30"
                  : "text-bear border-bear/30"
              )}
            >
              {totalProfit >= 0 ? (
                <TrendingUpIcon className="size-5" />
              ) : (
                <TrendingDownIcon className="size-5" />
              )}
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                {m.totalRealizedPnl}
              </div>
              <div className={cn("text-lg font-bold font-mono flex items-baseline gap-1.5", totalProfit >= 0 ? "text-bull" : "text-bear")}>
                <span>{totalProfit >= 0 ? "+" : ""}${totalProfit.toFixed(2)}</span>
                <span className="text-xs font-semibold opacity-90">
                  ({totalProfit >= 0 ? "+" : ""}{totalProfitPct.toFixed(2)}%)
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Controls & View Switcher Bar */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pt-2 border-t glass-hairline">
          <div className="flex items-center gap-3">
            <h3 className="text-base font-bold text-foreground">
              {m.tabHistory}
            </h3>

            {/* Mode Switcher: Cards vs Table */}
            <div className="flex items-center glass-chip p-1 rounded-xl text-xs font-medium">
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1 rounded-lg transition-all cursor-pointer",
                  viewMode === "cards"
                    ? "bg-primary text-white font-bold shadow-xs glass-accent-ring"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <LayoutGridIcon className="size-3.5" />
                <span>{isVi ? "Thẻ Card" : "Cards"}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1 rounded-lg transition-all cursor-pointer",
                  viewMode === "table"
                    ? "bg-primary text-white font-bold shadow-xs glass-accent-ring"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <TableIcon className="size-3.5" />
                <span>{isVi ? "Bảng Table" : "Table"}</span>
              </button>
            </div>
          </div>

          {/* Search Bar */}
          <div className="relative">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <input
              type="text"
              placeholder={m.searchPlaceholder}
              value={effectiveSearchTerm}
              onChange={(e) => setInternalSearchTerm(e.target.value)}
              className="glass-inset h-9 w-full sm:w-56 rounded-xl pl-9 pr-3 text-xs text-foreground focus:outline-none focus:glass-accent-ring"
            />
          </div>
        </div>

        {/* ========================================================================= */}
        {/* MODE 1: REDESIGNED CARD-TABLE VIEW (Stunning on BOTH portrait & landscape)  */}
        {/* ========================================================================= */}
        {viewMode === "cards" ? (
          <div className="space-y-3">
            {sortedHistory.length === 0 ? (
              <div className="py-12 text-center text-muted-foreground text-xs rounded-xl border border-border/30 bg-card/20">
                {m.noHistory}
              </div>
            ) : (
              sortedHistory.map((h, idx) => {
                const netPnl = h.profit + h.swap + h.commission;
                const isWin = netPnl >= 0;
                const durationText = formatTradeDuration(h.openTime, h.closeTime, isVi);
                const openTimeStr = h.openTime ? formatToLocalDateTime(h.openTime, false) : "-";
                const closeTimeStr = formatToLocalDateTime(h.closeTime, false);
                const tradePct = (netPnl / validBase) * 100;

                return (
                  <div
                    key={`card-trade-${h.ticket}-${idx}`}
                    className="group relative overflow-hidden rounded-xl border border-border/40 bg-card/50 backdrop-blur-md p-4 space-y-3.5 hover:border-primary/40 hover:bg-card/70 transition-all duration-200 shadow-xs"
                  >
                    {/* Top Status & Main Profit Row */}
                    <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2.5 border-b border-border/30">
                      {/* Left: Direction Badge, Symbol, Ticket, Volume */}
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={cn(
                            "px-2.5 py-1 rounded-md text-[11px] font-bold uppercase tracking-wider border shadow-2xs",
                            h.type === "BUY"
                              ? "bg-bull/15 text-bull border-bull/30"
                              : "bg-bear/15 text-bear border-bear/30"
                          )}
                        >
                          {h.type}
                        </span>

                        <span className="font-extrabold text-foreground text-sm sm:text-base tracking-tight">
                          {h.symbol}
                        </span>

                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-muted/30 border border-border/40 font-mono text-xs text-muted-foreground">
                          <HashIcon className="size-3 text-muted-foreground" />
                          {h.ticket}
                        </span>

                        <span className="px-2 py-0.5 rounded-md bg-primary/10 border border-primary/20 text-primary font-mono text-xs font-semibold">
                          {h.volume.toFixed(2)} Lot
                        </span>
                      </div>

                      {/* Right: Net Realized Profit & Percentage */}
                      <div className="flex items-center gap-2">
                        <div
                          className={cn(
                            "inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border font-mono font-bold text-sm sm:text-base shadow-2xs",
                            isWin
                              ? "bg-bull/10 text-bull border-bull/25"
                              : "bg-bear/10 text-bear border-bear/25"
                          )}
                        >
                          {isWin ? (
                            <TrendingUpIcon className="size-4 shrink-0" />
                          ) : (
                            <TrendingDownIcon className="size-4 shrink-0" />
                          )}
                          <span>{isWin ? "+" : ""}${netPnl.toFixed(2)}</span>
                          <span className="text-xs font-semibold opacity-85">
                            ({isWin ? "+" : ""}{tradePct.toFixed(2)}%)
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Bottom Structured Card-Table Metrics (Responsive Grid: 4 cols on Desktop, 2 cols on Mobile) */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                      {/* Metric 1: Execution Price Delta */}
                      <div className="rounded-lg border border-border/30 bg-muted/20 p-2.5 flex flex-col justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                          {isVi ? "Giá Vào ➔ Giá Đóng" : "Open ➔ Close Price"}
                        </span>
                        <div className="mt-1 font-mono text-xs font-semibold text-foreground flex items-center gap-1.5 flex-wrap">
                          <span className="text-muted-foreground">{h.openPrice}</span>
                          <ArrowRightIcon className="size-3 text-primary shrink-0" />
                          <span className="text-foreground font-bold">{h.closePrice || "-"}</span>
                        </div>
                      </div>

                      {/* Metric 2: Trade Duration */}
                      <div className="rounded-lg border border-border/30 bg-muted/20 p-2.5 flex flex-col justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                          <ClockIcon className="size-3 text-info" />
                          {isVi ? "Thời Gian Giữ Lệnh" : "Holding Duration"}
                        </span>
                        <div className="mt-1 font-mono text-xs font-bold text-foreground">
                          {durationText || "00:00:00"}
                        </div>
                      </div>

                      {/* Metric 3: Open Timestamp */}
                      <div className="rounded-lg border border-border/30 bg-muted/20 p-2.5 flex flex-col justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                          <CalendarIcon className="size-3 text-muted-foreground" />
                          {isVi ? "Thời Gian Mở" : "Open Time"} (UTC+7)
                        </span>
                        <div className="mt-1 font-mono text-[11px] text-muted-foreground">
                          {openTimeStr}
                        </div>
                      </div>

                      {/* Metric 4: Close Timestamp */}
                      <div className="rounded-lg border border-border/30 bg-muted/20 p-2.5 flex flex-col justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                          <CalendarIcon className="size-3 text-muted-foreground" />
                          {isVi ? "Thời Gian Đóng" : "Close Time"} (UTC+7)
                        </span>
                        <div className="mt-1 font-mono text-[11px] text-muted-foreground">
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
          /* ========================================================================= */
          /* MODE 2: CLASSIC RESPONSIVE TABLE VIEW (Switchable anytime)                */
          /* ========================================================================= */
          <div className="overflow-x-auto rounded-xl border border-border/30 bg-card/20">
            <table className="w-full text-left text-xs whitespace-nowrap min-w-[880px]">
              <thead>
                <tr className="border-b border-border/30 text-muted-foreground uppercase tracking-wider font-semibold text-[10px] bg-muted/30">
                  <th
                    className="py-3 px-3.5 cursor-pointer hover:text-foreground text-left"
                    onClick={() => toggleSort("ticket")}
                  >
                    <div className="flex items-center gap-1">
                      {m.ticket} <ArrowUpDownIcon className="size-3" />
                    </div>
                  </th>
                  <th
                    className="py-3 px-3.5 cursor-pointer hover:text-foreground text-left"
                    onClick={() => toggleSort("symbol")}
                  >
                    <div className="flex items-center gap-1">
                      {m.symbol} <ArrowUpDownIcon className="size-3" />
                    </div>
                  </th>
                  <th className="py-3 px-2.5 text-center">{m.type}</th>
                  <th className="py-3 px-3.5 text-right">VOL (LOT)</th>
                  <th className="py-3 px-3.5 text-right">{m.openPrice}</th>
                  <th className="py-3 px-3.5 text-right">{m.closePrice}</th>
                  <th
                    className="py-3 px-3.5 cursor-pointer hover:text-foreground text-center"
                    onClick={() => toggleSort("openTime")}
                  >
                    <div className="flex items-center justify-center gap-1">
                      {m.openTime} (UTC+7) <ArrowUpDownIcon className="size-3" />
                    </div>
                  </th>
                  <th
                    className="py-3 px-3.5 cursor-pointer hover:text-foreground text-center"
                    onClick={() => toggleSort("closeTime")}
                  >
                    <div className="flex items-center justify-center gap-1">
                      {m.closeTime} (UTC+7) <ArrowUpDownIcon className="size-3" />
                    </div>
                  </th>
                  <th className="py-3 px-3.5 text-center">{m.duration}</th>
                  <th
                    className="py-3 px-3.5 text-right cursor-pointer hover:text-foreground"
                    onClick={() => toggleSort("profit")}
                  >
                    <div className="flex items-center justify-end gap-1">
                      {m.totalRealizedPnl} <ArrowUpDownIcon className="size-3" />
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/20 font-medium text-xs">
                {sortedHistory.length === 0 ? (
                  <tr>
                    <td
                      colSpan={10}
                      className="py-8 text-center text-muted-foreground whitespace-nowrap"
                    >
                      {m.noHistory}
                    </td>
                  </tr>
                ) : (
                  sortedHistory.map((h, idx) => {
                    const netPnl = h.profit + h.swap + h.commission;
                    const isWin = netPnl >= 0;
                    const durationText = formatTradeDuration(h.openTime, h.closeTime, isVi);
                    const openTimeStr = h.openTime ? formatToLocalDateTime(h.openTime, false) : "-";
                    const closeTimeStr = formatToLocalDateTime(h.closeTime, false);
                    const tradePct = (netPnl / validBase) * 100;

                    return (
                      <tr
                        key={`history-table-${h.ticket}-${idx}`}
                        className="hover:bg-muted/30 transition-colors h-11"
                      >
                        <td className="py-3 px-3.5 font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                          #{h.ticket}
                        </td>

                        <td className="py-3 px-3.5 font-bold text-foreground text-xs whitespace-nowrap">
                          {h.symbol}
                        </td>

                        <td className="py-3 px-2.5 text-center whitespace-nowrap">
                          <span
                            className={cn(
                              "px-2 py-0.5 rounded-md text-[10px] font-bold uppercase inline-block",
                              h.type === "BUY"
                                ? "bg-bull/15 text-bull"
                                : "bg-bear/15 text-bear"
                            )}
                          >
                            {h.type}
                          </span>
                        </td>

                        <td className="py-3 px-3.5 text-right font-mono text-[11px] text-foreground whitespace-nowrap">
                          {h.volume.toFixed(2)}
                        </td>

                        <td className="py-3 px-3.5 text-right font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                          {h.openPrice}
                        </td>

                        <td className="py-3 px-3.5 text-right font-mono text-[11px] text-foreground font-semibold whitespace-nowrap">
                          {h.closePrice || "-"}
                        </td>

                        <td className="py-3 px-3.5 text-center text-[11px] font-mono text-muted-foreground whitespace-nowrap">
                          {openTimeStr}
                        </td>

                        <td className="py-3 px-3.5 text-center text-[11px] font-mono text-muted-foreground whitespace-nowrap">
                          {closeTimeStr}
                        </td>

                        <td className="py-3 px-3.5 text-center font-mono text-[11px] text-foreground whitespace-nowrap">
                          {durationText || "00:00:00"}
                        </td>

                        <td className="py-3 px-3.5 text-right font-bold whitespace-nowrap">
                          <span
                            className={cn(
                              "inline-flex items-center justify-end gap-1 font-mono text-xs",
                              isWin ? "text-bull" : "text-bear"
                            )}
                          >
                            {isWin ? (
                              <TrendingUpIcon className="size-3.5 shrink-0" />
                            ) : (
                              <TrendingDownIcon className="size-3.5 shrink-0" />
                            )}
                            <span>{isWin ? "+" : ""}${netPnl.toFixed(2)}</span>
                            <span className="text-[10px] font-semibold opacity-75 font-mono">
                              ({isWin ? "+" : ""}{tradePct.toFixed(2)}%)
                            </span>
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
});
