"use client";

import { useState } from "react";
import {
  ArrowUpDownIcon,
  SearchIcon,
  HistoryIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  AwardIcon,
  BarChart2Icon,
} from "lucide-react";
import type { Mt5HistoryTrade } from "@/lib/mt5/types";
import { formatToLocalDateTime, formatTradeDuration } from "@/lib/telegram/formatters";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type HistoryTradesTableProps = {
  history: Mt5HistoryTrade[];
};

type SortableHistoryField = keyof Mt5HistoryTrade;

export function HistoryTradesTable({ history }: HistoryTradesTableProps) {
  const { locale, t } = useI18n();
  const m = t.mt5Monitor;

  const [searchTerm, setSearchTerm] = useState("");
  const [sortField, setSortField] = useState<SortableHistoryField>("closeTime");
  const [sortAsc, setSortAsc] = useState(false);

  const filteredHistory = history.filter(
    (h) =>
      h.symbol.toLowerCase().includes(searchTerm.toLowerCase()) ||
      h.ticket.toString().includes(searchTerm)
  );

  const sortedHistory = [...filteredHistory].sort((a, b) => {
    let valA: any;
    let valB: any;

    if (sortField === "closeTime" || sortField === "openTime") {
      valA = new Date(a[sortField] || 0).getTime();
      valB = new Date(b[sortField] || 0).getTime();
    } else {
      valA = a[sortField as keyof Mt5HistoryTrade] ?? 0;
      valB = b[sortField as keyof Mt5HistoryTrade] ?? 0;
    }

    if (valA < valB) return sortAsc ? -1 : 1;
    if (valA > valB) return sortAsc ? 1 : -1;
    return 0;
  });

  const totalTrades = history.length;
  const winningTrades = history.filter((h) => h.profit >= 0);
  const winRate = totalTrades > 0 ? (winningTrades.length / totalTrades) * 100 : 0;
  const totalProfit = history.reduce((acc, h) => acc + h.profit + h.swap + h.commission, 0);

  const toggleSort = (field: SortableHistoryField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(false);
    }
  };

  return (
    <div className="rounded-2xl border border-border/50 bg-card/60 backdrop-blur-xl p-5 shadow-xs space-y-4">
      {/* Stats Header Grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-xl border border-border/40 bg-muted/20 p-3.5">
          <div className="rounded-lg bg-primary/10 p-2 text-primary">
            <HistoryIcon className="size-4" />
          </div>
          <div>
            <div className="text-xs text-muted-foreground">{m.totalTrades}</div>
            <div className="text-lg font-bold text-foreground">
              {totalTrades} {locale === "vi" ? "lệnh" : "trades"}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-border/40 bg-muted/20 p-3.5">
          <div className="rounded-lg bg-emerald-500/10 p-2 text-emerald-500">
            <AwardIcon className="size-4" />
          </div>
          <div>
            <div className="text-xs text-muted-foreground">{m.winRate}</div>
            <div className="text-lg font-bold text-emerald-500">{winRate.toFixed(1)}%</div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-border/40 bg-muted/20 p-3.5">
          <div className={cn("rounded-lg p-2", totalProfit >= 0 ? "bg-emerald-500/10 text-emerald-500" : "bg-rose-500/10 text-rose-500")}>
            <BarChart2Icon className="size-4" />
          </div>
          <div>
            <div className="text-xs text-muted-foreground">{m.totalRealizedPnl}</div>
            <div className={cn("text-lg font-bold", totalProfit >= 0 ? "text-emerald-500" : "text-rose-500")}>
              {totalProfit >= 0 ? "+" : ""}${totalProfit.toFixed(2)}
            </div>
          </div>
        </div>
      </div>

      {/* Header & Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pt-2 border-t border-border/40">
        <div className="flex items-center gap-2.5">
          <h3 className="text-base font-semibold text-foreground">
            {m.tabHistory}
          </h3>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <input
            type="text"
            placeholder={m.searchPlaceholder}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="h-9 w-44 sm:w-56 rounded-xl border border-border/60 bg-muted/40 pl-9 pr-3 text-xs focus:border-primary focus:outline-none"
          />
        </div>
      </div>

      {/* Table Content */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-border/30 text-muted-foreground uppercase tracking-wider font-semibold">
              <th
                className="py-2.5 px-3 cursor-pointer hover:text-foreground"
                onClick={() => toggleSort("ticket")}
              >
                <div className="flex items-center gap-1">
                  {m.ticket} <ArrowUpDownIcon className="size-3" />
                </div>
              </th>
              <th
                className="py-2.5 px-3 cursor-pointer hover:text-foreground"
                onClick={() => toggleSort("symbol")}
              >
                <div className="flex items-center gap-1">
                  {m.symbol} <ArrowUpDownIcon className="size-3" />
                </div>
              </th>
              <th className="py-2.5 px-3">{m.type}</th>
              <th className="py-2.5 px-3">{m.volume}</th>
              <th className="py-2.5 px-3">{m.openPrice}</th>
              <th className="py-2.5 px-3">{m.closePrice}</th>
              <th
                className="py-2.5 px-3 cursor-pointer hover:text-foreground"
                onClick={() => toggleSort("openTime")}
              >
                <div className="flex items-center gap-1">
                  {m.openTime} <ArrowUpDownIcon className="size-3" />
                </div>
              </th>
              <th
                className="py-2.5 px-3 cursor-pointer hover:text-foreground"
                onClick={() => toggleSort("closeTime")}
              >
                <div className="flex items-center gap-1">
                  {m.closeTime} <ArrowUpDownIcon className="size-3" />
                </div>
              </th>
              <th className="py-2.5 px-3">{m.duration}</th>
              <th
                className="py-2.5 px-3 text-right cursor-pointer hover:text-foreground"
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
                  className="py-8 text-center text-muted-foreground"
                >
                  {m.noHistory}
                </td>
              </tr>
            ) : (
              sortedHistory.map((h, idx) => {
                const netPnl = h.profit + h.swap + h.commission;
                const isWin = netPnl >= 0;
                const durationText = formatTradeDuration(h.openTime, h.closeTime, locale === "vi");

                return (
                  <tr
                    key={`history-${h.ticket}-${idx}`}
                    className="hover:bg-muted/30 transition-colors"
                  >
                    <td className="py-3 px-3 font-mono text-muted-foreground">
                      #{h.ticket}
                    </td>
                    <td className="py-3 px-3 font-bold text-foreground">
                      {h.symbol}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={cn(
                          "px-2 py-0.5 rounded-md text-[10px] font-bold uppercase",
                          h.type === "BUY"
                            ? "bg-emerald-500/15 text-emerald-500"
                            : "bg-rose-500/15 text-rose-500"
                        )}
                      >
                        {h.type}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-foreground">
                      {h.volume.toFixed(2)} Lot
                    </td>
                    <td className="py-3 px-3 text-muted-foreground">
                      {h.openPrice}
                    </td>
                    <td className="py-3 px-3 text-foreground font-medium">
                      {h.closePrice || "-"}
                    </td>
                    <td className="py-3 px-3 text-muted-foreground text-[11px]">
                      {h.openTime ? formatToLocalDateTime(h.openTime) : "-"}
                    </td>
                    <td className="py-3 px-3 text-muted-foreground text-[11px]">
                      {formatToLocalDateTime(h.closeTime)}
                    </td>
                    <td className="py-3 px-3 text-foreground font-mono text-[11px]">
                      {durationText || "0s"}
                    </td>
                    <td className="py-3 px-3 text-right font-bold">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1",
                          isWin ? "text-emerald-500" : "text-rose-500"
                        )}
                      >
                        {isWin ? (
                          <TrendingUpIcon className="size-3" />
                        ) : (
                          <TrendingDownIcon className="size-3" />
                        )}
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
