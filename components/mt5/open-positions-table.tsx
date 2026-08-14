"use client";

import { useState } from "react";
import {
  ArrowUpDownIcon,
  SearchIcon,
  LayersIcon,
  CheckCircle2Icon,
  AlertCircleIcon,
} from "lucide-react";
import type { Mt5Position } from "@/lib/mt5/types";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type OpenPositionsTableProps = {
  positions: Mt5Position[];
};

export function OpenPositionsTable({ positions }: OpenPositionsTableProps) {
  const { locale, t } = useI18n();
  const m = t.mt5Monitor;

  const [searchTerm, setSearchTerm] = useState("");
  const [sortField, setSortField] = useState<keyof Mt5Position>("profit");
  const [sortAsc, setSortAsc] = useState(false);

  const filteredPositions = positions.filter((p) =>
    p.symbol.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.ticket.toString().includes(searchTerm)
  );

  const sortedPositions = [...filteredPositions].sort((a, b) => {
    const valA = a[sortField] ?? 0;
    const valB = b[sortField] ?? 0;
    if (valA < valB) return sortAsc ? -1 : 1;
    if (valA > valB) return sortAsc ? 1 : -1;
    return 0;
  });

  const totalVolume = positions.reduce((acc, p) => acc + p.volume, 0);
  const totalProfit = positions.reduce((acc, p) => acc + p.profit, 0);
  const isTotalProfitable = totalProfit >= 0;

  const toggleSort = (field: keyof Mt5Position) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(false);
    }
  };

  return (
    <div className="glass-surface rounded-2xl p-5 shadow-xs transition-all duration-300">
      {/* Header & Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pb-4 border-b glass-hairline">
        <div className="flex items-center gap-2.5">
          <div className="glass-chip rounded-xl p-2 text-primary">
            <LayersIcon className="size-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-foreground">
              {m.openPositionsTitle}
            </h3>
            <p className="text-xs text-muted-foreground">
              {positions.length} {locale === "vi" ? "vị thế" : "position(s)"} | {m.totalLots}:{" "}
              <span className="font-semibold text-foreground font-mono">
                {totalVolume.toFixed(2)} Lot
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Search Bar */}
          <div className="relative">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <input
              type="text"
              placeholder={m.searchPlaceholder}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="glass-inset h-9 w-44 sm:w-56 rounded-xl pl-9 pr-3 text-xs text-foreground focus:outline-none focus:glass-accent-ring"
            />
          </div>

          {/* Floating Total PnL Badge */}
          <div
            className={cn(
              "px-3 py-1.5 rounded-xl border text-xs font-bold font-mono flex items-center gap-1.5 glass-chip",
              isTotalProfitable
                ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-400"
                : "bg-rose-500/10 border-rose-500/25 text-rose-400"
            )}
          >
            <span className="font-sans font-medium text-muted-foreground">{m.totalPnl}:</span>
            <span>
              {isTotalProfitable ? "+" : ""}${totalProfit.toFixed(2)}
            </span>
          </div>
        </div>
      </div>

      {/* Table Content */}
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b glass-hairline text-muted-foreground uppercase tracking-wider font-semibold">
              <th className="py-2.5 px-3">{m.ticket}</th>
              <th
                className="py-2.5 px-3 cursor-pointer hover:text-foreground"
                onClick={() => toggleSort("symbol")}
              >
                <div className="flex items-center gap-1">
                  {m.symbol} <ArrowUpDownIcon className="size-3" />
                </div>
              </th>
              <th className="py-2.5 px-3">{m.type}</th>
              <th
                className="py-2.5 px-3 cursor-pointer hover:text-foreground"
                onClick={() => toggleSort("volume")}
              >
                <div className="flex items-center gap-1">
                  {m.volume} <ArrowUpDownIcon className="size-3" />
                </div>
              </th>
              <th className="py-2.5 px-3">{m.openPrice}</th>
              <th className="py-2.5 px-3">{m.currentPrice}</th>
              <th className="py-2.5 px-3">{m.sl}</th>
              <th className="py-2.5 px-3">{m.tp}</th>
              <th
                className="py-2.5 px-3 text-right cursor-pointer hover:text-foreground"
                onClick={() => toggleSort("profit")}
              >
                <div className="flex items-center justify-end gap-1">
                  {m.floatingPnl} <ArrowUpDownIcon className="size-3" />
                </div>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/20 font-medium">
            {sortedPositions.length === 0 ? (
              <tr>
                <td
                  colSpan={9}
                  className="py-8 text-center text-muted-foreground"
                >
                  {m.noPositions}
                </td>
              </tr>
            ) : (
              sortedPositions.map((pos, idx) => {
                const isBuy = pos.type === "BUY";
                const isProfitablePos = pos.profit >= 0;
                const uniqueKey = pos.ticket ? `ticket-${pos.ticket}-${idx}` : `pos-${idx}`;
                return (
                  <tr
                    key={uniqueKey}
                    className="hover:bg-muted/30 transition-colors duration-200"
                  >
                    <td className="py-3 px-3 font-mono text-muted-foreground">
                      #{pos.ticket}
                    </td>
                    <td className="py-3 px-3 font-bold text-foreground">
                      {pos.symbol}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={cn(
                          "px-2 py-0.5 rounded-md font-bold text-[10px] uppercase tracking-wider",
                          isBuy
                            ? "bg-emerald-500/15 text-emerald-500 border border-emerald-500/20"
                            : "bg-rose-500/15 text-rose-500 border border-rose-500/20"
                        )}
                      >
                        {pos.type}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono font-semibold">
                      {pos.volume} Lot
                    </td>
                    <td className="py-3 px-3 font-mono text-muted-foreground">
                      {pos.openPrice}
                    </td>
                    <td className="py-3 px-3 font-mono font-semibold text-foreground">
                      {pos.currentPrice}
                    </td>
                    <td className="py-3 px-3 font-mono text-rose-500/80">
                      {pos.sl > 0 ? pos.sl : "—"}
                    </td>
                    <td className="py-3 px-3 font-mono text-emerald-500/80">
                      {pos.tp > 0 ? pos.tp : "—"}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold">
                      <span
                        className={cn(
                          isProfitablePos ? "text-emerald-500" : "text-rose-500"
                        )}
                      >
                        {isProfitablePos ? "+" : ""}${pos.profit.toFixed(2)}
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
