"use client";

import { useState, useMemo, useEffect, memo } from "react";
import {
  ArrowUpDownIcon,
  SearchIcon,
  LayersIcon,
  CheckCircle2Icon,
  AlertCircleIcon,
} from "lucide-react";
import type { Mt5Position } from "@/lib/mt5/types";
import { formatToLocalDateTime, formatTradeDuration, parseTimeToUtcMs } from "@/lib/telegram/formatters";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type OpenPositionsTableProps = {
  positions: Mt5Position[];
  variant?: "card" | "terminal";
  className?: string;
  onSelectSymbol?: (symbol: string) => void;
  searchTerm?: string;
  hideToolbar?: boolean;
};

export const OpenPositionsTable = memo(function OpenPositionsTable({
  positions,
  variant = "card",
  className,
  onSelectSymbol,
  searchTerm: externalSearchTerm,
  hideToolbar = false,
}: OpenPositionsTableProps) {

  const { locale, t } = useI18n();
  const m = t.mt5Monitor;

  const [internalSearchTerm, setInternalSearchTerm] = useState("");
  const effectiveSearchTerm = externalSearchTerm !== undefined ? externalSearchTerm : internalSearchTerm;
  const [sortField, setSortField] = useState<keyof Mt5Position>("profit");
  const [sortAsc, setSortAsc] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (positions.length === 0) return;
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [positions.length]);


  const filteredPositions = useMemo(() => {
    const term = effectiveSearchTerm.toLowerCase();
    if (!term) return positions;
    return positions.filter(
      (p) =>
        p.symbol.toLowerCase().includes(term) ||
        p.ticket.toString().includes(effectiveSearchTerm)
    );
  }, [positions, effectiveSearchTerm]);

  const sortedPositions = useMemo(() => {
    return [...filteredPositions].sort((a, b) => {
      let valA: string | number = a[sortField] ?? 0;
      let valB: string | number = b[sortField] ?? 0;
      if (sortField === "openTime") {
        valA = a.openTime ? parseTimeToUtcMs(a.openTime) : 0;
        valB = b.openTime ? parseTimeToUtcMs(b.openTime) : 0;
      }
      if (valA < valB) return sortAsc ? -1 : 1;
      if (valA > valB) return sortAsc ? 1 : -1;
      return 0;
    });
  }, [filteredPositions, sortField, sortAsc]);

  const { totalVolume, totalProfit } = useMemo(() => {
    let vol = 0;
    let prof = 0;
    for (const p of positions) {
      vol += p.volume;
      prof += p.profit;
    }
    return { totalVolume: vol, totalProfit: prof };
  }, [positions]);
  const isTotalProfitable = totalProfit >= 0;
  const toggleSort = (field: keyof Mt5Position) => {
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
                {filteredPositions.length}{" "}
                <span className="font-normal text-muted-foreground">
                  {locale === "vi" ? "vị thế" : "pos"}
                </span>
              </span>
              <span className="text-border/80">|</span>
              <span>
                {m.totalLots}:{" "}
                <span className="font-semibold text-foreground font-mono">
                  {totalVolume.toFixed(2)}L
                </span>
              </span>
              <span className="text-border/80">|</span>
              <div
                className={cn(
                  "px-2 py-0.5 rounded-md text-[11px] font-bold font-mono flex items-center gap-1",
                  isTotalProfitable
                    ? "bg-bull/15 text-bull border border-bull/20"
                    : "bg-bear/15 text-bear border border-bear/20"
                )}
              >
                <span>{isTotalProfitable ? "+" : ""}${totalProfit.toFixed(2)}</span>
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
            <thead className="sticky top-0 z-10 bg-card/95 backdrop-blur-xs border-b border-border/50 text-[10.5px] uppercase tracking-wider font-semibold text-muted-foreground">
              <tr>
                <th className="py-1.5 px-2.5">{m.ticket}</th>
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
                    {m.volume} <ArrowUpDownIcon className="size-3" />
                  </div>
                </th>
                <th className="py-1.5 px-2.5">{m.openPrice}</th>
                <th className="py-1.5 px-2.5">{m.currentPrice}</th>
                <th className="py-1.5 px-2.5">{m.sl}</th>
                <th className="py-1.5 px-2.5">{m.tp}</th>
                <th
                  className="py-1.5 px-2.5 cursor-pointer hover:text-foreground whitespace-nowrap"
                  onClick={() => toggleSort("openTime")}
                >
                  <div className="flex items-center gap-1">
                    {m.openTime} <ArrowUpDownIcon className="size-3" />
                  </div>
                </th>
                <th
                  className="py-1.5 px-2.5 text-right cursor-pointer hover:text-foreground"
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
                    colSpan={10}
                    className="py-5 text-center text-xs text-muted-foreground"
                  >
                    {m.noPositions}
                  </td>
                </tr>
              ) : (
                sortedPositions.map((pos, idx) => {
                  const isBuy = pos.type === "BUY";
                  const isProfitablePos = pos.profit >= 0;
                  const openTimeStr = pos.openTime ? formatToLocalDateTime(pos.openTime, false) : "—";
                  const durationStr = pos.openTime ? formatTradeDuration(pos.openTime, new Date(nowMs).toISOString(), locale === "vi") : "";
                  const uniqueKey = pos.ticket ? `t-${pos.ticket}-${idx}` : `pos-${idx}`;
                  return (
                    <tr
                      key={uniqueKey}
                      className="hover:bg-muted/30 transition-colors duration-150"
                    >
                      <td className="py-1.5 px-2.5 font-mono text-muted-foreground text-[11px]">
                        #{pos.ticket}
                      </td>
                      <td className="py-1.5 px-2.5 font-bold text-foreground">
                        {onSelectSymbol ? (
                          <button
                            type="button"
                            onClick={() => onSelectSymbol(pos.symbol)}
                            className="font-bold text-foreground hover:text-primary hover:underline transition-colors"
                          >
                            {pos.symbol}
                          </button>
                        ) : (
                          pos.symbol
                        )}
                      </td>
                      <td className="py-1.5 px-2.5">
                        <span
                          className={cn(
                            "px-1.5 py-0.5 rounded font-bold text-[10px] uppercase tracking-wider",
                            isBuy
                              ? "bg-bull/15 text-bull border border-bull/20"
                              : "bg-bear/15 text-bear border border-bear/20"
                          )}
                        >
                          {pos.type}
                        </span>
                      </td>
                      <td className="py-1.5 px-2.5 font-mono font-semibold text-[11px]">
                        {pos.volume}L
                      </td>
                      <td className="py-1.5 px-2.5 font-mono text-muted-foreground text-[11px]">
                        {pos.openPrice}
                      </td>
                      <td className="py-1.5 px-2.5 font-mono font-semibold text-foreground text-[11px]">
                        {pos.currentPrice}
                      </td>
                      <td className="py-1.5 px-2.5 font-mono text-bear/80 text-[11px]">
                        {pos.sl > 0 ? pos.sl : "—"}
                      </td>
                      <td className="py-1.5 px-2.5 font-mono text-bull/80 text-[11px]">
                        {pos.tp > 0 ? pos.tp : "—"}
                      </td>
                      <td className="py-1.5 px-2.5 font-mono text-muted-foreground text-[11px] whitespace-nowrap">
                        <div className="flex flex-col leading-tight">
                          <span>{openTimeStr}</span>
                          {durationStr ? (
                            <span
                              className="text-[9.5px] text-muted-foreground/75 font-mono tracking-tight"
                              title={locale === "vi" ? `Đã giữ lệnh ${durationStr}` : `Holding for ${durationStr}`}
                            >
                              ⏱️ {durationStr}
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="py-1.5 px-2.5 text-right font-mono font-bold text-[11px]">
                        <span
                          className={cn(
                            isProfitablePos ? "text-bull" : "text-bear"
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

  return (
    <div className={cn("glass-surface rounded-2xl p-5 shadow-xs transition-all duration-300", className)}>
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
              value={effectiveSearchTerm}
              onChange={(e) => setInternalSearchTerm(e.target.value)}
              className="glass-inset h-9 w-44 sm:w-56 rounded-xl pl-9 pr-3 text-xs text-foreground focus:outline-none focus:glass-accent-ring"
            />
          </div>

          {/* Floating Total PnL Badge */}
          <div
            className={cn(
              "px-3 py-1.5 rounded-xl border text-xs font-bold font-mono flex items-center gap-1.5 glass-chip",
              isTotalProfitable
                ? "bg-bull/10 border-bull/25 text-bull"
                : "bg-bear/10 border-bear/25 text-bear"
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
                className="py-2.5 px-3 cursor-pointer hover:text-foreground whitespace-nowrap"
                onClick={() => toggleSort("openTime")}
              >
                <div className="flex items-center gap-1">
                  {m.openTime} <ArrowUpDownIcon className="size-3" />
                </div>
              </th>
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
                  colSpan={10}
                  className="py-8 text-center text-muted-foreground"
                >
                  {m.noPositions}
                </td>
              </tr>
            ) : (
              sortedPositions.map((pos, idx) => {
                const isBuy = pos.type === "BUY";
                const isProfitablePos = pos.profit >= 0;
                const openTimeStr = pos.openTime ? formatToLocalDateTime(pos.openTime, false) : "—";
                const durationStr = pos.openTime ? formatTradeDuration(pos.openTime, new Date(nowMs).toISOString(), locale === "vi") : "";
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
                            ? "bg-bull/15 text-bull border border-bull/20"
                            : "bg-bear/15 text-bear border border-bear/20"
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
                    <td className="py-3 px-3 font-mono text-bear/80">
                      {pos.sl > 0 ? pos.sl : "—"}
                    </td>
                    <td className="py-3 px-3 font-mono text-bull/80">
                      {pos.tp > 0 ? pos.tp : "—"}
                    </td>
                    <td className="py-3 px-3 font-mono text-muted-foreground whitespace-nowrap">
                      <div className="flex flex-col leading-tight">
                        <span className="text-[11px] text-foreground/90">{openTimeStr}</span>
                        {durationStr ? (
                          <span
                            className="text-[9.5px] text-muted-foreground/80 font-mono tracking-tight"
                            title={locale === "vi" ? `Đã giữ lệnh ${durationStr}` : `Holding for ${durationStr}`}
                          >
                            ⏱️ {durationStr}
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold">
                      <span
                        className={cn(
                          isProfitablePos ? "text-bull" : "text-bear"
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
});
