"use client";

import { useState, useMemo, useEffect, memo } from "react";
import { SearchIcon, LayersIcon } from "lucide-react";
import type { Mt5Position } from "@/lib/mt5/types";
import { formatToLocalDateTime, formatTradeDuration, parseTimeToUtcMs } from "@/lib/telegram/formatters";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/panelui/button";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { FOREX_PAIRS, resolveForexSymbol } from "@/lib/forex/instruments";
import { cn } from "@/lib/utils";
import { TradingTable, type ColumnDef } from "@/components/trading/trading-table";
import {
  DirectionBadge,
  PnlDisplay,
  VolumeDisplay,
} from "@/components/trading/trading-atoms";

type OpenPositionsTableProps = {
  positions: Mt5Position[];
  variant?: "card" | "terminal";
  className?: string;
  onSelectSymbol?: (symbol: string) => void;
  searchTerm?: string;
  hideToolbar?: boolean;
};

function getPositionDecimals(symbol: string, fallbackPrice: number): number {
  const resolved = resolveForexSymbol(symbol);
  if (resolved) return FOREX_PAIRS[resolved].decimals;
  if (Math.abs(fallbackPrice) >= 100) return 2;
  return 5;
}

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
      if (typeof document !== "undefined" && document.hidden) return;
      setNowMs(Date.now());
    }, 15_000);
    const onVisibility = () => {
      if (typeof document !== "undefined" && !document.hidden) {
        setNowMs(Date.now());
      }
    };
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", onVisibility);
    }
    return () => {
      clearInterval(interval);
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onVisibility);
      }
    };
  }, [positions.length]);

  const filteredPositions = useMemo(() => {
    const term = effectiveSearchTerm.toLowerCase();
    if (!term) return positions;
    return positions.filter(
      (p) =>
        p.symbol.toLowerCase().includes(term) ||
        p.ticket.toString().includes(effectiveSearchTerm),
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

  const columns = useMemo<ColumnDef<Mt5Position>[]>(() => {
    const isTerminal = variant === "terminal";

    return [
      {
        id: "ticket",
        header: m.ticket,
        accessorKey: "ticket",
        sortable: true,
        cell: (pos) => (
          <span className="font-mono text-muted-foreground text-[11px]">
            #{pos.ticket}
          </span>
        ),
      },
      {
        id: "symbol",
        header: m.symbol,
        accessorKey: "symbol",
        sortable: true,
        cell: (pos) =>
          onSelectSymbol ? (
            <Button
              type="button"
              variant="link"
              size="sm"
              onClick={() => onSelectSymbol(pos.symbol)}
              className="h-auto p-0 font-mono font-bold text-foreground hover:not-disabled:text-primary"
            >
              {pos.symbol}
            </Button>
          ) : (
            <span className="font-mono font-bold text-foreground">{pos.symbol}</span>
          ),
      },
      {
        id: "type",
        header: m.type,
        accessorKey: "type",
        sortable: true,
        cell: (pos) => <DirectionBadge type={pos.type} size="sm" />,
      },
      {
        id: "volume",
        header: m.volume,
        accessorKey: "volume",
        sortable: true,
        cell: (pos) => (
          <VolumeDisplay
            volume={pos.volume}
            unit={isTerminal ? "L" : "Lot"}
            size="sm"
            className="font-semibold"
          />
        ),
      },
      {
        id: "openPrice",
        header: m.openPrice,
        accessorKey: "openPrice",
        headerClassName: isTerminal ? undefined : "hidden sm:table-cell",
        className: isTerminal ? undefined : "hidden sm:table-cell",
        cell: (pos) => (
          <span className="font-mono text-muted-foreground text-[11px]">
            {pos.openPrice}
          </span>
        ),
      },
      {
        id: "currentPrice",
        header: m.currentPrice,
        accessorKey: "currentPrice",
        cell: (pos) => {
          const dec = getPositionDecimals(pos.symbol, pos.currentPrice);
          return (
            <span className="font-mono font-semibold text-foreground text-[11px]">
              <RollingNumber
                value={pos.currentPrice}
                format={{
                  minimumFractionDigits: dec,
                  maximumFractionDigits: dec,
                  useGrouping: false,
                }}
                duration={280}
              />
            </span>
          );
        },
      },
      {
        id: "sl",
        header: m.sl,
        accessorKey: "sl",
        headerClassName: isTerminal ? undefined : "hidden md:table-cell",
        className: isTerminal ? undefined : "hidden md:table-cell",
        cell: (pos) => (
          <span className="font-mono text-bear/80 text-[11px]">
            {pos.sl > 0 ? pos.sl : "—"}
          </span>
        ),
      },
      {
        id: "tp",
        header: m.tp,
        accessorKey: "tp",
        headerClassName: isTerminal ? undefined : "hidden md:table-cell",
        className: isTerminal ? undefined : "hidden md:table-cell",
        cell: (pos) => (
          <span className="font-mono text-bull/80 text-[11px]">
            {pos.tp > 0 ? pos.tp : "—"}
          </span>
        ),
      },
      {
        id: "openTime",
        header: m.openTime,
        accessorKey: "openTime",
        sortable: true,
        headerClassName: "whitespace-nowrap",
        cell: (pos) => {
          const openTimeStr = pos.openTime
            ? formatToLocalDateTime(pos.openTime, false)
            : "—";
          const durationStr = pos.openTime
            ? formatTradeDuration(
                pos.openTime,
                new Date(nowMs).toISOString(),
                locale === "vi",
              )
            : "";
          return (
            <div className="flex flex-col leading-tight whitespace-nowrap">
              <span className="font-mono tabular-nums text-[11px] text-foreground/90">{openTimeStr}</span>
              {durationStr ? (
                <span
                  className="text-[11px] text-muted-foreground/80 font-mono tabular-nums tracking-tight"
                  title={
                    locale === "vi"
                      ? `Đã giữ lệnh ${durationStr}`
                      : `Holding for ${durationStr}`
                  }
                >
                  ⏱️ {durationStr}
                </span>
              ) : null}
            </div>
          );
        },
      },
      {
        id: "profit",
        header: m.floatingPnl,
        accessorKey: "profit",
        sortable: true,
        align: "right",
        cell: (pos) => <PnlDisplay value={pos.profit} size="sm" animated />,
      },
    ];
  }, [m, onSelectSymbol, variant, nowMs, locale]);

  if (variant === "terminal") {
    return (
      <div className={cn("flex flex-col h-full min-h-0 w-full bg-transparent select-none", className)}>
        {!hideToolbar && (
          <div className="h-8.5 shrink-0 px-3 border-b border-border/40 bg-card/25 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 sm:gap-3 text-[11px] text-muted-foreground">
              <span className="font-semibold text-foreground inline-flex items-baseline gap-1">
                <RollingNumber value={filteredPositions.length} format={{ maximumFractionDigits: 0 }} duration={240} />
                <span className="font-normal text-muted-foreground">
                  {locale === "vi" ? "vị thế" : "pos"}
                </span>
              </span>
              <span className="text-border/80">|</span>
              <span>
                {m.totalLots}:{" "}
                <VolumeDisplay volume={totalVolume} unit="L" size="sm" animated className="font-semibold text-foreground" />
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
            {sortedPositions.length === 0 ? (
              <div className="px-3 py-6 text-center text-xs text-muted-foreground">
                {m.noPositions}
              </div>
            ) : (
              sortedPositions.map((pos, idx) => (
                <div
                  key={pos.ticket ? `m-pos-${pos.ticket}-${idx}` : `m-pos-${idx}`}
                  className="flex flex-col gap-1 px-3 py-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {onSelectSymbol ? (
                        <Button
                          type="button"
                          variant="link"
                          size="sm"
                          onClick={() => onSelectSymbol(pos.symbol)}
                          className="min-h-8 h-auto p-0 font-bold text-foreground hover:not-disabled:text-primary touch-manipulation"
                        >
                          {pos.symbol}
                        </Button>
                      ) : (
                        <span className="font-bold text-foreground">{pos.symbol}</span>
                      )}
                      <DirectionBadge type={pos.type} size="sm" />
                      <VolumeDisplay volume={pos.volume} unit="L" size="sm" className="font-semibold text-muted-foreground" />
                    </div>
                    <PnlDisplay value={pos.profit} size="sm" animated />
                  </div>
                  <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-muted-foreground">
                    <span className="truncate">
                      {pos.openPrice} <span className="opacity-60">→</span>{" "}
                      <span className="font-semibold text-foreground">
                        <RollingNumber
                          value={pos.currentPrice}
                          format={{
                            minimumFractionDigits: getPositionDecimals(pos.symbol, pos.currentPrice),
                            maximumFractionDigits: getPositionDecimals(pos.symbol, pos.currentPrice),
                            useGrouping: false,
                          }}
                          duration={280}
                        />
                      </span>
                    </span>
                    <span className="shrink-0">
                      SL <span className="text-bear/90">{pos.sl > 0 ? pos.sl : "—"}</span> · TP{" "}
                      <span className="text-bull/90">{pos.tp > 0 ? pos.tp : "—"}</span>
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
            scrollLabel={m.openPositionsTitle}
            data={sortedPositions}
            columns={columns}
            rowKey={(p, idx) => (p.ticket ? `t-${p.ticket}-${idx}` : `pos-${idx}`)}
            emptyText={m.noPositions}
            containerClassName="hidden sm:flex flex-1 min-h-0 border-0 rounded-none bg-transparent"
          />
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "bg-card border border-border rounded-2xl p-3 sm:p-4 shadow-xs transition-all duration-300 flex flex-col min-w-0 lg:min-h-0 lg:overflow-hidden",
        className,
      )}
    >
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-border shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="bg-muted/60 border border-border rounded-xl p-1.5 sm:p-2 text-primary">
            <LayersIcon className="size-4 sm:size-5" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-semibold text-foreground">
              {m.openPositionsTitle}
            </h3>
            <p className="text-xs text-muted-foreground">
              <RollingNumber value={positions.length} format={{ maximumFractionDigits: 0 }} duration={240} />{" "}
              {locale === "vi" ? "vị thế" : "position(s)"} | {m.totalLots}:{" "}
              <VolumeDisplay volume={totalVolume} unit="Lot" size="sm" animated className="font-semibold text-foreground" />
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:flex-none">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
            <input
              type="text"
              placeholder={m.searchPlaceholder}
              value={effectiveSearchTerm}
              onChange={(e) => setInternalSearchTerm(e.target.value)}
              className="bg-muted/50 border border-border h-8 w-full sm:w-52 rounded-xl pl-8 pr-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary/35"
            />
          </div>

          <div className="px-2.5 py-1 rounded-xl border text-xs font-bold font-mono flex items-center gap-1.5 bg-muted/60 border border-border bg-card/60 border-border/80 shrink-0">
            <span className="font-sans font-medium text-muted-foreground">{m.totalPnl}:</span>
            <PnlDisplay value={totalProfit} size="sm" showIcon={false} animated />
          </div>
        </div>
      </div>

      <div className="mt-2.5 flex-1 min-h-0 flex flex-col">
        <TradingTable
          variant="surface"
          stickyHeader
          maxHeight="480px"
          scrollLabel={m.openPositionsTitle}
          data={sortedPositions}
          columns={columns}
          rowKey={(p, idx) => (p.ticket ? `ticket-${p.ticket}-${idx}` : `pos-${idx}`)}
          emptyText={m.noPositions}
          containerClassName="lg:flex-1 lg:min-h-0 [&>[data-slot=table-container]]:lg:max-h-full!"
        />
      </div>
    </div>
  );
});
