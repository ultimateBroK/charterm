"use client";

import { useState, useMemo, useEffect, memo } from "react";
import { SearchIcon, LayersIcon, ArrowRightIcon } from "lucide-react";
import type { Mt5AccountSummary, Mt5Position } from "@/lib/mt5/types";
import type {
  ProprAccountSummary,
  ProprDailyMetrics,
  ProprOrder,
  ProprPosition,
} from "@/lib/propr/types";
import { hashProprIdToNumber, toChartermDisplaySymbol } from "@/lib/propr/mt5-adapter";
import { getProprBaseUnit, isProprAccount, summarizeVenueVolume } from "@/lib/propr/volume-unit";
import { parseTimeToUtcMs } from "@/lib/telegram/formatters";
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
import { TradeChronometer } from "@/components/trading/trade-chronometer";
import { PositionRangeCorridor } from "@/components/trading/position-range-corridor";
import { ProprPositionActions } from "@/components/mt5/propr-position-actions";

export type PositionsViewMode = "deck" | "table";

type OpenPositionsTableProps = {
  positions: Mt5Position[];
  account?: Mt5AccountSummary;
  serverOffsetHours?: number;
  variant?: "card" | "terminal";
  viewMode?: PositionsViewMode;
  className?: string;
  onSelectSymbol?: (symbol: string) => void;
  searchTerm?: string;
  hideToolbar?: boolean;
  proprAccountId?: string | null;
  proprPositions?: ProprPosition[];
  proprOpenOrders?: readonly ProprOrder[];
  proprAccount?: ProprAccountSummary | null;
  proprDailyMetrics?: ProprDailyMetrics | null;
  onRefreshPropr?: () => void;
  locale?: "vi" | "en";
};

function getPositionDecimals(symbol: string, fallbackPrice: number): number {
  const resolved = resolveForexSymbol(symbol);
  if (resolved) return FOREX_PAIRS[resolved].decimals;
  if (Math.abs(fallbackPrice) >= 100) return 2;
  return 5;
}

function getSignedPriceDelta(pos: Mt5Position): number {
  const isBuy = pos.type.toUpperCase() === "BUY";
  return isBuy ? pos.currentPrice - pos.openPrice : pos.openPrice - pos.currentPrice;
}

export const OpenPositionsTable = memo(function OpenPositionsTable({
  positions,
  account,
  serverOffsetHours,
  variant = "card",
  viewMode,
  className,
  onSelectSymbol,
  searchTerm: externalSearchTerm,
  hideToolbar = false,
  proprAccountId,
  proprPositions,
  proprOpenOrders,
  proprAccount,
  proprDailyMetrics,
  onRefreshPropr,
  locale: externalLocale,
}: OpenPositionsTableProps) {
  const { locale: hookLocale, t } = useI18n();
  const locale = externalLocale ?? hookLocale;
  const m = t.mt5Monitor;
  const isVi = locale === "vi";
  const isPropr = isProprAccount(account) || Boolean(proprAccountId && proprPositions);
  const canManageProprPositions = Boolean(
    isPropr && proprAccountId && proprPositions && proprPositions.length > 0,
  );

  const proprMatchByTicket = useMemo(() => {
    const map = new Map<number, ProprPosition>();
    if (!proprPositions || proprPositions.length === 0) return map;
    for (const pos of positions) {
      const byHash = proprPositions.find((pp) => hashProprIdToNumber(pp.positionId) === pos.ticket);
      if (byHash) {
        map.set(pos.ticket, byHash);
        continue;
      }
      const posIsLong = pos.type.toUpperCase() === "BUY";
      const fallback = proprPositions.find(
        (pp) =>
          toChartermDisplaySymbol(pp.asset, pp.base) === pos.symbol &&
          (pp.positionSide === "long") === posIsLong,
      );
      if (fallback) map.set(pos.ticket, fallback);
    }
    return map;
  }, [positions, proprPositions]);

  const [internalSearchTerm, setInternalSearchTerm] = useState("");
  const effectiveSearchTerm =
    externalSearchTerm !== undefined ? externalSearchTerm : internalSearchTerm;
  const [sortField] = useState<keyof Mt5Position>("profit");
  const [sortAsc] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const effectiveViewMode: PositionsViewMode =
    variant === "terminal" ? (viewMode ?? "deck") : "table";

  // 1-second live chronometer tick; automatically pauses when tab is hidden
  useEffect(() => {
    if (positions.length === 0) return;
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      setNowMs(Date.now());
    }, 1_000);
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
    const term = effectiveSearchTerm.trim().toLowerCase();
    if (!term) return positions;
    return positions.filter(
      (p) =>
        p.symbol.toLowerCase().includes(term) ||
        p.ticket.toString().includes(effectiveSearchTerm.trim()),
    );
  }, [positions, effectiveSearchTerm]);

  const sortedPositions = useMemo(() => {
    return [...filteredPositions].sort((a, b) => {
      let valA: string | number = a[sortField] ?? 0;
      let valB: string | number = b[sortField] ?? 0;
      if (sortField === "openTime") {
        valA = a.openTime ? parseTimeToUtcMs(a.openTime, serverOffsetHours) : 0;
        valB = b.openTime ? parseTimeToUtcMs(b.openTime, serverOffsetHours) : 0;
      }
      if (valA < valB) return sortAsc ? -1 : 1;
      if (valA > valB) return sortAsc ? 1 : -1;
      return 0;
    });
  }, [filteredPositions, sortField, sortAsc, serverOffsetHours]);

  const { totalVolume, totalProfit } = useMemo(() => {
    let vol = 0;
    let prof = 0;
    for (const p of positions) {
      vol += p.volume;
      prof += p.profit;
    }
    return { totalVolume: vol, totalProfit: prof };
  }, [positions]);

  const volumeSummary = useMemo(
    () => summarizeVenueVolume(positions, isPropr, variant === "terminal" ? "L" : "Lot"),
    [positions, isPropr, variant],
  );

  const equityBase =
    account && Number.isFinite(account.equity) && account.equity > 0
      ? account.equity
      : account && Number.isFinite(account.balance) && account.balance > 0
        ? account.balance
        : null;

  const columns = useMemo<ColumnDef<Mt5Position>[]>(() => {
    const isTerminal = variant === "terminal";

    const baseCols: ColumnDef<Mt5Position>[] = [
      {
        id: "ticket",
        header: m.ticket,
        accessorKey: "ticket",
        sortable: true,
        cell: (pos) => (
          <span className="font-mono text-muted-foreground text-[11px] tabular-nums">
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
        header: isPropr ? (isVi ? "KHỐI LƯỢNG" : "SIZE") : m.volume,
        accessorKey: "volume",
        sortable: true,
        cell: (pos) => (
          <VolumeDisplay
            volume={pos.volume}
            unit={isPropr ? getProprBaseUnit(pos.symbol) : isTerminal ? "L" : "Lot"}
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
        cell: (pos) => {
          const dec = getPositionDecimals(pos.symbol, pos.openPrice);
          return (
            <span className="font-mono text-muted-foreground text-[11px] tabular-nums">
              {pos.openPrice.toFixed(dec)}
            </span>
          );
        },
      },
      {
        id: "currentPrice",
        header: m.currentPrice,
        accessorKey: "currentPrice",
        cell: (pos) => {
          const dec = getPositionDecimals(pos.symbol, pos.currentPrice);
          return (
            <span className="font-mono font-semibold text-foreground text-[11px] tabular-nums">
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
        cell: (pos) => {
          const dec = getPositionDecimals(pos.symbol, pos.openPrice);
          return (
            <span className="font-mono text-bear/80 text-[11px] tabular-nums">
              {pos.sl > 0 ? pos.sl.toFixed(dec) : "—"}
            </span>
          );
        },
      },
      {
        id: "tp",
        header: m.tp,
        accessorKey: "tp",
        headerClassName: isTerminal ? undefined : "hidden md:table-cell",
        className: isTerminal ? undefined : "hidden md:table-cell",
        cell: (pos) => {
          const dec = getPositionDecimals(pos.symbol, pos.openPrice);
          return (
            <span className="font-mono text-bull/80 text-[11px] tabular-nums">
              {pos.tp > 0 ? pos.tp.toFixed(dec) : "—"}
            </span>
          );
        },
      },
    ];

    if (isTerminal) {
      baseCols.push({
        id: "corridor",
        header: isVi ? "SL ↔ TP" : "Corridor",
        headerClassName: "hidden lg:table-cell whitespace-nowrap",
        className: "hidden lg:table-cell",
        cell: (pos) => {
          const dec = getPositionDecimals(pos.symbol, pos.currentPrice);
          return (
            <PositionRangeCorridor
              position={pos}
              decimals={dec}
              locale={locale}
              compact
            />
          );
        },
      });
    }

    baseCols.push(
      {
        id: "openTime",
        header: m.openTime,
        accessorKey: "openTime",
        sortable: true,
        headerClassName: "whitespace-nowrap",
        cell: (pos) => (
          <TradeChronometer
            openTime={pos.openTime}
            endTime={nowMs}
            serverOffsetHours={serverOffsetHours}
            mode="live"
            locale={locale}
            showOpenTime
            showPhase={!isTerminal}
            compact={isTerminal}
          />
        ),
      },
      {
        id: "profit",
        header: m.floatingPnl,
        accessorKey: "profit",
        sortable: true,
        align: "right",
        cell: (pos) => {
          const pct = equityBase ? (pos.profit / equityBase) * 100 : null;
          return <PnlDisplay value={pos.profit} percent={pct} size="sm" animated />;
        },
      },
    );

    if (canManageProprPositions && proprAccountId) {
      baseCols.push({
        id: "actions",
        header: isVi ? "Thao tác" : "Actions",
        align: "right",
        cell: (pos) => {
          const proprPos = proprMatchByTicket.get(pos.ticket);
          if (!proprPos) return null;
          return (
            <ProprPositionActions
              position={pos}
              proprPosition={proprPos}
              proprAccountId={proprAccountId}
              proprOpenOrders={proprOpenOrders}
              proprAccount={proprAccount}
              proprDailyMetrics={proprDailyMetrics}
              allProprPositions={proprPositions}
              account={account}
              isVi={isVi}
              compact
              onUpdated={onRefreshPropr}
            />
          );
        },
      });
    }

    return baseCols;
  }, [
    m,
    onSelectSymbol,
    variant,
    nowMs,
    locale,
    isVi,
    equityBase,
    serverOffsetHours,
    isPropr,
    canManageProprPositions,
    proprAccountId,
    proprMatchByTicket,
    onRefreshPropr,
    proprOpenOrders,
    proprAccount,
    proprDailyMetrics,
    proprPositions,
    account,
  ]);

  if (variant === "terminal") {
    return (
      <div
        className={cn(
          "flex flex-col h-full min-h-0 w-full bg-transparent select-none",
          className,
        )}
      >
        {!hideToolbar && (
          <div className="h-8.5 shrink-0 px-3 border-b border-border/40 bg-card/25 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 sm:gap-3 text-[11px] text-muted-foreground">
              <span className="font-semibold text-foreground inline-flex items-baseline gap-1">
                <RollingNumber
                  value={filteredPositions.length}
                  format={{ maximumFractionDigits: 0 }}
                  duration={240}
                />
                <span className="font-normal text-muted-foreground">
                  {isVi ? "vị thế" : "pos"}
                </span>
              </span>
              <span className="text-border/80">|</span>
              <span>
                {isPropr ? (isVi ? "Tổng KL" : "Total Size") : m.totalLots}:{" "}
                <VolumeDisplay
                  volume={totalVolume}
                  unit={volumeSummary.unitLabel || "none"}
                  trimZeros={isPropr}
                  size="sm"
                  animated
                  className="font-semibold text-foreground"
                />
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
          {/* Mobile Compact Deck Cards (< sm) */}
          <div className="sm:hidden flex-1 min-h-0 overflow-auto scrollbar-thin p-2 space-y-2">
            {sortedPositions.length === 0 ? (
              <TerminalEmptyPositions
                hasFilter={effectiveSearchTerm.trim().length > 0}
                emptyText={m.noPositions}
                isVi={isVi}
              />
            ) : (
              sortedPositions.map((pos, idx) => {
                const dec = getPositionDecimals(pos.symbol, pos.currentPrice);
                const isBuy = pos.type.toUpperCase() === "BUY";
                const equityPct = equityBase ? (pos.profit / equityBase) * 100 : null;
                return (
                  <div
                    key={pos.ticket ? `m-pos-${pos.ticket}-${idx}` : `m-pos-${idx}`}
                    className="relative overflow-hidden rounded-lg border border-border/60 bg-card/55 px-3 py-2.5 flex flex-col gap-2"
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute inset-y-0 left-0 w-[2.5px]",
                        isBuy ? "bg-bull" : "bg-bear",
                      )}
                    />
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {onSelectSymbol ? (
                          <Button
                            type="button"
                            variant="link"
                            size="sm"
                            onClick={() => onSelectSymbol(pos.symbol)}
                            className="min-h-7 h-auto p-0 font-mono font-bold text-foreground hover:not-disabled:text-primary touch-manipulation"
                          >
                            {pos.symbol}
                          </Button>
                        ) : (
                          <span className="font-mono font-bold text-foreground">
                            {pos.symbol}
                          </span>
                        )}
                        <DirectionBadge type={pos.type} size="xs" />
                        <VolumeDisplay
                          volume={pos.volume}
                          unit={isPropr ? getProprBaseUnit(pos.symbol) : "L"}
                          size="xs"
                          className="font-semibold text-muted-foreground"
                        />
                      </div>
                      <PnlDisplay value={pos.profit} percent={equityPct} size="sm" animated />
                    </div>

                    <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-muted-foreground tabular-nums">
                      <span className="inline-flex items-center gap-1 truncate">
                        <span>{pos.openPrice.toFixed(dec)}</span>
                        <ArrowRightIcon className="size-2.5 opacity-60 shrink-0" />
                        <span className="font-semibold text-foreground">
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
                      </span>
                      <TradeChronometer
                        openTime={pos.openTime}
                        endTime={nowMs}
                        serverOffsetHours={serverOffsetHours}
                        mode="live"
                        locale={locale}
                        compact
                      />
                    </div>

                    <PositionRangeCorridor
                      position={pos}
                      decimals={dec}
                      locale={locale}
                      compact
                      className="max-w-none w-full"
                    />
                    {canManageProprPositions && proprAccountId && (() => {
                      const proprPos = proprMatchByTicket.get(pos.ticket);
                      if (!proprPos) return null;
                      return (
                        <div className="flex items-center justify-end pt-0.5">
                          <ProprPositionActions
                            position={pos}
                            proprPosition={proprPos}
                            proprAccountId={proprAccountId}
                            proprOpenOrders={proprOpenOrders}
                            proprAccount={proprAccount}
                            proprDailyMetrics={proprDailyMetrics}
                            allProprPositions={proprPositions}
                            account={account}
                            isVi={isVi}
                            compact
                            onUpdated={onRefreshPropr}
                          />
                        </div>
                      );
                    })()}
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Execution Deck (Default Terminal Mode) */}
          {effectiveViewMode === "deck" ? (
            <div
              data-slot="positions-execution-deck"
              className="hidden sm:flex flex-1 min-h-0 flex-col overflow-hidden"
            >
              {sortedPositions.length === 0 ? (
                <TerminalEmptyPositions
                  hasFilter={effectiveSearchTerm.trim().length > 0}
                  emptyText={m.noPositions}
                  isVi={isVi}
                />
              ) : (
                <>
                  {/* Subtle Machined Column Guide */}
                  <div
                    className={cn(
                      "shrink-0 grid items-center gap-3 px-4 py-1.5 border-b border-border/35 bg-background/70 text-[10px] font-mono uppercase tracking-[0.08em] text-muted-foreground/75",
                      canManageProprPositions
                        ? "grid-cols-[minmax(145px,1.05fr)_minmax(140px,1fr)_minmax(185px,1.6fr)_minmax(150px,1fr)_minmax(110px,0.85fr)_minmax(122px,auto)]"
                        : "grid-cols-[minmax(150px,1.15fr)_minmax(145px,1.05fr)_minmax(195px,1.75fr)_minmax(168px,1.15fr)_minmax(118px,0.9fr)]",
                    )}
                  >
                    <span>{m.symbol}</span>
                    <span>{isVi ? "Giá vào → Hiện tại" : "Entry → Mark"}</span>
                    <span>{isVi ? "Hành lang SL ↔ TP" : "SL ↔ TP Corridor"}</span>
                    <span>{m.openTime}</span>
                    <span className="text-right">{m.floatingPnl}</span>
                    {canManageProprPositions && (
                      <span className="text-right">{isVi ? "Lệnh" : "Actions"}</span>
                    )}
                  </div>

                  {/* Scrollable Position Strips */}
                  <div
                    role="region"
                    aria-label={m.openPositionsTitle}
                    tabIndex={0}
                    className="flex-1 min-h-0 overflow-y-auto overscroll-contain scrollbar-thin px-2.5 py-2 space-y-1.5"
                  >
                    {sortedPositions.map((pos, idx) => {
                      const dec = getPositionDecimals(pos.symbol, pos.currentPrice);
                      const isBuy = pos.type.toUpperCase() === "BUY";
                      const delta = getSignedPriceDelta(pos);
                      const equityPct = equityBase ? (pos.profit / equityBase) * 100 : null;
                      const netFees = (pos.swap || 0) + (pos.commission || 0);
                      const hasFees = Math.abs(netFees) >= 0.01;
                      const matchedProprPos = proprMatchByTicket.get(pos.ticket);

                      return (
                        <div
                          key={pos.ticket ? `deck-pos-${pos.ticket}-${idx}` : `deck-pos-${idx}`}
                          data-slot="position-deck-row"
                          onClick={onSelectSymbol ? () => onSelectSymbol(pos.symbol) : undefined}
                          className={cn(
                            "group relative overflow-hidden rounded-lg border border-border/50 bg-card/45 px-3.5 py-2.5 transition-[background-color,border-color] duration-150",
                            "grid items-center gap-3",
                            canManageProprPositions
                              ? "grid-cols-[minmax(145px,1.05fr)_minmax(140px,1fr)_minmax(185px,1.6fr)_minmax(150px,1fr)_minmax(110px,0.85fr)_minmax(122px,auto)]"
                              : "grid-cols-[minmax(150px,1.15fr)_minmax(145px,1.05fr)_minmax(195px,1.75fr)_minmax(168px,1.15fr)_minmax(118px,0.9fr)]",
                            "hover:bg-card/85 hover:border-border-strong/75",
                            onSelectSymbol && "cursor-pointer",
                          )}
                        >
                          {/* Semantic Directional Left Rail */}
                          <span
                            aria-hidden="true"
                            className={cn(
                              "absolute inset-y-1.5 left-0 w-[2.5px] rounded-r-full transition-opacity",
                              isBuy ? "bg-bull/85 group-hover:bg-bull" : "bg-bear/85 group-hover:bg-bear",
                            )}
                          />

                          {/* Zone 1: Identity */}
                          <div className="flex flex-col gap-1 min-w-0 pl-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                              {onSelectSymbol ? (
                                <Button
                                  type="button"
                                  variant="link"
                                  size="sm"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onSelectSymbol(pos.symbol);
                                  }}
                                  className="h-auto p-0 font-mono text-[12.5px] font-bold tracking-tight text-foreground hover:not-disabled:text-primary truncate"
                                >
                                  {pos.symbol}
                                </Button>
                              ) : (
                                <span className="font-mono text-[12.5px] font-bold tracking-tight text-foreground truncate">
                                  {pos.symbol}
                                </span>
                              )}
                              <DirectionBadge type={pos.type} size="xs" />
                            </div>
                            <div className="flex items-center gap-1.5 font-mono text-[10.5px] text-muted-foreground/80 tabular-nums">
                              <VolumeDisplay
                                volume={pos.volume}
                                unit={isPropr ? getProprBaseUnit(pos.symbol) : "L"}
                                size="xs"
                                className="font-semibold text-foreground/85"
                              />
                              <span className="text-border-strong">·</span>
                              <span className="truncate">#{pos.ticket}</span>
                            </div>
                          </div>

                          {/* Zone 2: Entry -> Mark + Price Delta */}
                          <div className="flex flex-col gap-1 min-w-0 font-mono tabular-nums">
                            <div className="flex items-center gap-1.5 text-[11.5px] leading-none">
                              <span className="text-muted-foreground/80">
                                {pos.openPrice.toFixed(dec)}
                              </span>
                              <ArrowRightIcon className="size-2.5 text-muted-foreground/50 shrink-0" />
                              <span className="font-semibold text-foreground">
                                <RollingNumber
                                  value={pos.currentPrice}
                                  format={{
                                    minimumFractionDigits: dec,
                                    maximumFractionDigits: dec,
                                    useGrouping: false,
                                  }}
                                  duration={260}
                                />
                              </span>
                            </div>
                            <span
                              className={cn(
                                "text-[10.5px] leading-none font-medium",
                                delta > 0
                                  ? "text-bull/85"
                                  : delta < 0
                                    ? "text-bear/85"
                                    : "text-muted-foreground",
                              )}
                            >
                              {delta >= 0 ? "+" : ""}
                              {delta.toFixed(dec)} pts
                            </span>
                          </div>

                          {/* Zone 3: Live SL <-> TP Corridor */}
                          <PositionRangeCorridor
                            position={pos}
                            decimals={dec}
                            locale={locale}
                          />

                          {/* Zone 4: Machined Live Chronometer */}
                          <div className="min-w-0">
                            <TradeChronometer
                              openTime={pos.openTime}
                              endTime={nowMs}
                              serverOffsetHours={serverOffsetHours}
                              mode="live"
                              locale={locale}
                              showOpenTime
                            />
                          </div>

                          {/* Zone 5: Floating P/L + Equity % */}
                          <div className="flex flex-col items-end gap-0.5 text-right min-w-0">
                            <PnlDisplay
                              value={pos.profit}
                              size="md"
                              animated
                              className="font-semibold"
                            />
                            <div className="flex items-center justify-end gap-1.5 font-mono text-[10px] tabular-nums leading-none text-muted-foreground">
                              {equityPct !== null && (
                                <span
                                  className={cn(
                                    equityPct > 0
                                      ? "text-bull/80"
                                      : equityPct < 0
                                        ? "text-bear/80"
                                        : "text-muted-foreground",
                                  )}
                                >
                                  {equityPct >= 0 ? "+" : ""}
                                  {equityPct.toFixed(2)}% eq
                                </span>
                              )}
                              {hasFees && (
                                <>
                                  {equityPct !== null && (
                                    <span className="text-border-strong">·</span>
                                  )}
                                  <span title={isVi ? "Phí Swap + Hoa hồng" : "Swap + Commission"}>
                                    {netFees >= 0 ? "+" : "-"}${Math.abs(netFees).toFixed(2)}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          {/* Zone 6: Propr TP/SL Edit & Close Controls */}
                          {canManageProprPositions && proprAccountId && (
                            <div className="flex items-center justify-end">
                              {matchedProprPos ? (
                                <ProprPositionActions
                                  position={pos}
                                  proprPosition={matchedProprPos}
                                  proprAccountId={proprAccountId}
                                  proprOpenOrders={proprOpenOrders}
                                  proprAccount={proprAccount}
                                  proprDailyMetrics={proprDailyMetrics}
                                  allProprPositions={proprPositions}
                                  account={account}
                                  isVi={isVi}
                                  compact
                                  onUpdated={onRefreshPropr}
                                />
                              ) : null}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          ) : (
            /* Desktop Compact Table Mode */
            <TradingTable
              variant="terminal"
              stickyHeader
              maxHeight="100%"
              scrollLabel={m.openPositionsTitle}
              data={sortedPositions}
              columns={columns}
              rowKey={(p, idx) => (p.ticket ? `t-${p.ticket}-${idx}` : `pos-${idx}`)}
              onRowClick={onSelectSymbol ? (p) => onSelectSymbol(p.symbol) : undefined}
              emptyText={m.noPositions}
              containerClassName="hidden sm:flex flex-1 min-h-0 border-0 rounded-none bg-transparent"
            />
          )}
        </div>
      </div>
    );
  }

  /* Portfolio / MT5 Dashboard Card Variant */
  return (
    <div
      className={cn(
        "bg-card border border-border rounded-2xl p-3 sm:p-4 shadow-xs transition-colors duration-200 flex flex-col min-w-0 lg:min-h-0 lg:overflow-hidden",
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
              <RollingNumber
                value={positions.length}
                format={{ maximumFractionDigits: 0 }}
                duration={240}
              />{" "}
              {isVi ? "vị thế" : "position(s)"} | {isPropr ? (isVi ? "Tổng KL" : "Total Size") : m.totalLots}:{" "}
              <VolumeDisplay
                volume={totalVolume}
                unit={volumeSummary.unitLabel || "none"}
                trimZeros={isPropr}
                size="sm"
                animated
                className="font-semibold text-foreground"
              />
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

          <div className="px-2.5 py-1 rounded-xl border border-border/80 bg-card/60 text-xs font-bold font-mono flex items-center gap-1.5 shrink-0">
            <span className="font-sans font-medium text-muted-foreground">
              {m.totalPnl}:
            </span>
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
          rowKey={(p, idx) =>
            p.ticket ? `ticket-${p.ticket}-${idx}` : `pos-${idx}`
          }
          emptyText={m.noPositions}
          containerClassName="lg:flex-1 lg:min-h-0 [&>[data-slot=table-container]]:lg:max-h-full!"
        />
      </div>
    </div>
  );
});

function TerminalEmptyPositions({
  hasFilter,
  emptyText,
  isVi,
}: {
  hasFilter: boolean;
  emptyText: string;
  isVi: boolean;
}) {
  return (
    <div className="flex flex-1 min-h-0 flex-col overflow-y-auto overscroll-contain scrollbar-thin px-4 py-2.5 text-center">
      <div className="m-auto flex flex-col items-center gap-1.5 max-w-md shrink-0">
        <div className="size-7 rounded-lg border border-border/60 bg-card/70 flex items-center justify-center text-muted-foreground/75 shrink-0">
          <LayersIcon className="size-3.5" />
        </div>
        <p className="text-xs font-semibold text-foreground/90 leading-tight">
          {hasFilter
            ? emptyText
            : isVi
              ? "Chưa có vị thế nào đang mở"
              : "No active market exposure"}
        </p>
        <p className="font-sans text-[11px] text-muted-foreground/85 leading-snug">
          {hasFilter
            ? isVi
              ? "Xóa từ khóa tìm kiếm để xem toàn bộ vị thế."
              : "Clear search filter to view all open trades."
            : isVi
              ? "Các lệnh đang mở sẽ hiển thị trực tiếp kèm SL↔TP."
              : "Open trades appear here with live SL↔TP tracking."}
        </p>
      </div>
    </div>
  );
}
