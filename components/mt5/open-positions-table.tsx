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
import { resolveProprPositionValue, toFiniteNumber } from "@/lib/propr/metrics";
import { hashProprIdToNumber, toChartermDisplaySymbol } from "@/lib/propr/mt5-adapter";
import { getProprBaseUnit, isProprAccount, summarizeVenueVolume } from "@/lib/propr/volume-unit";
import { parseTimeToUtcMs } from "@/lib/telegram/formatters";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/panelui/button";
import { FROSTED_CARD_SURFACE } from "@/components/panelui/frosted-surface";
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
import {
  computeEstimatedSlTpPnl,
  formatEstimatedPnlUsd,
  PositionRangeCorridor,
} from "@/components/trading/position-range-corridor";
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

  const totalPositionValue = useMemo(() => {
    if (!isPropr) return 0;
    let total = 0;
    for (const p of positions) {
      const matched = proprMatchByTicket.get(p.ticket);
      total += resolveProprPositionValue({
        quantity: p.volume,
        markPrice: p.currentPrice,
        entryPrice: p.openPrice,
        fallbackNotional: matched?.notionalValue,
      });
    }
    return total;
  }, [isPropr, positions, proprMatchByTicket]);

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
      ...(isPropr
        ? [
            {
              id: "positionValue",
              header: isVi ? "Giá trị vị thế" : "Position Value",
              headerClassName: "whitespace-nowrap",
              cell: (pos: Mt5Position) => {
                const proprPos = proprMatchByTicket.get(pos.ticket);
                const val = resolveProprPositionValue({
                  quantity: pos.volume,
                  markPrice: pos.currentPrice,
                  entryPrice: pos.openPrice,
                  fallbackNotional: proprPos?.notionalValue,
                });
                const lev = proprPos ? toFiniteNumber(proprPos.leverage, 0) : 0;
                const margin = proprPos ? toFiniteNumber(proprPos.marginUsed, 0) : 0;
                return (
                  <div
                    className="inline-flex flex-col items-start font-mono tabular-nums leading-tight"
                    title={
                      margin > 0 && lev > 0
                        ? `${isVi ? "Ký quỹ" : "Margin"} $${margin.toFixed(2)} · ${lev}x`
                        : undefined
                    }
                  >
                    <span className="font-semibold text-foreground text-[11px]">
                      <RollingNumber
                        value={val}
                        format={{
                          style: "currency",
                          currency: "USD",
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        }}
                        duration={260}
                      />
                    </span>
                    {(margin > 0 || lev > 0) && (
                      <span className="text-[10px] text-muted-foreground/80">
                        {margin > 0 ? `${isVi ? "Ký quỹ" : "Margin"} $${margin.toFixed(2)}` : ""}
                        {margin > 0 && lev > 0 ? " · " : ""}
                        {lev > 0 ? `${lev}x` : ""}
                      </span>
                    )}
                  </div>
                );
              },
            } satisfies ColumnDef<Mt5Position>,
          ]
        : []),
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
          const { estSlPnl } = isPropr ? computeEstimatedSlTpPnl(pos) : { estSlPnl: null };
          return (
            <div className="inline-flex flex-col font-mono tabular-nums leading-tight">
              <span className="text-bear/85 text-[11px]">
                {pos.sl > 0 ? pos.sl.toFixed(dec) : "—"}
              </span>
              {estSlPnl !== null && (
                <span className={cn("text-[10px]", estSlPnl >= 0 ? "text-bull/80" : "text-bear/75")}>
                  {formatEstimatedPnlUsd(estSlPnl)}
                </span>
              )}
            </div>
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
          const { estTpPnl } = isPropr ? computeEstimatedSlTpPnl(pos) : { estTpPnl: null };
          return (
            <div className="inline-flex flex-col font-mono tabular-nums leading-tight">
              <span className="text-bull/85 text-[11px]">
                {pos.tp > 0 ? pos.tp.toFixed(dec) : "—"}
              </span>
              {estTpPnl !== null && (
                <span className={cn("text-[10px]", estTpPnl >= 0 ? "text-bull/80" : "text-bear/75")}>
                  {formatEstimatedPnlUsd(estTpPnl)}
                </span>
              )}
            </div>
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
                  {isVi ? "vị thế" : "positions"}
                </span>
              </span>
              <span className="text-border/80">|</span>
              <span>
                {isPropr ? (isVi ? "Tổng khối lượng" : "Total Size") : m.totalLots}:{" "}
                <VolumeDisplay
                  volume={totalVolume}
                  unit={volumeSummary.unitLabel || "none"}
                  trimZeros={isPropr}
                  size="sm"
                  animated
                  className="font-semibold text-foreground"
                />
              </span>
              {isPropr && positions.length > 0 && (
                <>
                  <span className="text-border/80">|</span>
                  <span>
                    {isVi ? "Giá trị vị thế" : "Position Value"}:{" "}
                    <span className="font-mono font-semibold text-foreground tabular-nums">
                      <RollingNumber
                        value={totalPositionValue}
                        format={{
                          style: "currency",
                          currency: "USD",
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        }}
                        duration={260}
                      />
                    </span>
                  </span>
                </>
              )}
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
          {(() => {
            const renderPositionSpectrumCard = (
              pos: Mt5Position,
              idx: number,
              keyPrefix: "m" | "d",
            ) => {
              const dec = getPositionDecimals(pos.symbol, pos.currentPrice);
              const isBuy = pos.type.toUpperCase() === "BUY";
              const delta = getSignedPriceDelta(pos);
              const equityPct = equityBase ? (pos.profit / equityBase) * 100 : null;
              const netFees = (pos.swap || 0) + (pos.commission || 0);
              const hasFees = Math.abs(netFees) >= 0.01;
              const matchedProprPos = proprMatchByTicket.get(pos.ticket);
              const posValue = isPropr
                ? resolveProprPositionValue({
                    quantity: pos.volume,
                    markPrice: pos.currentPrice,
                    entryPrice: pos.openPrice,
                    fallbackNotional: matchedProprPos?.notionalValue,
                  })
                : 0;
              const posLev = matchedProprPos ? toFiniteNumber(matchedProprPos.leverage, 0) : 0;
              const posMargin = matchedProprPos ? toFiniteNumber(matchedProprPos.marginUsed, 0) : 0;

              const entryMarkLead = (
                <span className="inline-flex items-center gap-1.5 flex-wrap font-mono text-[11px] tabular-nums leading-none">
                  <span className="font-sans text-muted-foreground/85">
                    {isVi ? "Giá vào → Hiện tại:" : "Entry → Current:"}
                  </span>
                  <span className="text-muted-foreground/85">{pos.openPrice.toFixed(dec)}</span>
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
                  <span
                    className={cn(
                      "text-[10.5px] font-medium",
                      delta > 0
                        ? "text-bull/90"
                        : delta < 0
                          ? "text-bear/90"
                          : "text-muted-foreground",
                    )}
                  >
                    ({delta >= 0 ? "+" : ""}
                    {delta.toFixed(dec)} {isVi ? "điểm" : "points"})
                  </span>
                </span>
              );

              return (
                <article
                  key={
                    pos.ticket
                      ? `${keyPrefix}-pos-${pos.ticket}-${idx}`
                      : `${keyPrefix}-pos-${idx}`
                  }
                  data-slot={keyPrefix === "d" ? "position-deck-row" : undefined}
                  onClick={onSelectSymbol ? () => onSelectSymbol(pos.symbol) : undefined}
                  className={cn(
                    "group relative overflow-hidden rounded-lg border border-border/55 bg-card/55 transition-[background-color,border-color] duration-150",
                    "flex flex-col divide-y divide-border/40",
                    "hover:bg-card/90 hover:border-border-strong/80",
                    onSelectSymbol && "cursor-pointer",
                  )}
                >
                  {/* Semantic Directional Left Rail */}
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute inset-y-2 left-0 w-[3px] rounded-r-full opacity-85 group-hover:opacity-100 transition-opacity",
                      isBuy ? "bg-bull" : "bg-bear",
                    )}
                  />

                  {/* Band 1: Identity + Hero PnL + Execution Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-3 py-1.5 pl-4 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      {onSelectSymbol ? (
                        <Button
                          type="button"
                          variant="link"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectSymbol(pos.symbol);
                          }}
                          className="min-h-5 sm:min-h-0 h-auto p-0 font-mono text-[13.5px] font-bold tracking-tight text-foreground hover:not-disabled:text-primary touch-manipulation"
                        >
                          {pos.symbol}
                        </Button>
                      ) : (
                        <span className="font-mono text-[13.5px] font-bold tracking-tight text-foreground">
                          {pos.symbol}
                        </span>
                      )}
                      <DirectionBadge type={pos.type} size="xs" />
                      <VolumeDisplay
                        volume={pos.volume}
                        unit={isPropr ? getProprBaseUnit(pos.symbol) : "Lot"}
                        size="xs"
                        className="font-mono font-semibold text-foreground"
                      />
                      {isPropr && posLev > 0 && (
                        <span
                          className="px-1.5 py-0.5 rounded bg-muted/40 border border-border/50 font-mono text-[10px] tabular-nums leading-none text-muted-foreground"
                          title={isVi ? "Đòn bẩy" : "Leverage"}
                        >
                          {posLev}x
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 ml-auto shrink-0">
                      <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
                        <PnlDisplay
                          value={pos.profit}
                          size="sm"
                          animated
                          className="font-bold leading-none"
                        />
                        {equityPct !== null && (
                          <span
                            className={cn(
                              "text-[10.5px] leading-none font-medium",
                              equityPct > 0
                                ? "text-bull/85"
                                : equityPct < 0
                                  ? "text-bear/85"
                                  : "text-muted-foreground",
                            )}
                          >
                            {equityPct >= 0 ? "+" : ""}
                            {equityPct.toFixed(2)}% {isVi ? "tài khoản" : "equity"}
                          </span>
                        )}
                      </div>

                      {canManageProprPositions && proprAccountId && matchedProprPos && (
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
                          onUpdated={onRefreshPropr}
                        />
                      )}
                    </div>
                  </div>

                  {/* Band 2: Full-Width Spatial Price Ladder */}
                  <div className="px-3 py-2 pl-4 min-w-0">
                    <PositionRangeCorridor
                      position={pos}
                      decimals={dec}
                      locale={locale}
                      showEstimatedPnl={isPropr}
                      fullLabels
                      headerLead={entryMarkLead}
                    />
                  </div>

                  {/* Band 3: Quiet Tabular Footer Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-1.5 pl-4 bg-muted/20 text-[10.5px] font-mono tabular-nums text-muted-foreground">
                    <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 min-w-0">
                      {isPropr && posValue > 0 && (
                        <span
                          data-slot={keyPrefix === "d" ? "propr-position-value" : undefined}
                          className="inline-flex items-center gap-1"
                        >
                          <span className="font-sans text-muted-foreground/85">
                            {isVi ? "Giá trị vị thế" : "Position Value"}:
                          </span>
                          <strong className="font-semibold text-foreground">
                            <RollingNumber
                              value={posValue}
                              format={{
                                style: "currency",
                                currency: "USD",
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              }}
                              duration={260}
                            />
                          </strong>
                        </span>
                      )}
                      {isPropr && posMargin > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <span className="font-sans text-muted-foreground/85">
                            {isVi ? "Ký quỹ" : "Margin"}:
                          </span>
                          <strong className="font-medium text-foreground">
                            ${posMargin.toFixed(2)}
                          </strong>
                        </span>
                      )}
                      {hasFees && (
                        <span
                          className="inline-flex items-center gap-1"
                          title={isVi ? "Phí Swap + Hoa hồng" : "Swap + Commission"}
                        >
                          <span className="font-sans text-muted-foreground/85">
                            {isVi ? "Phí" : "Fees"}:
                          </span>
                          <strong className="font-medium text-foreground">
                            {netFees >= 0 ? "+" : "-"}${Math.abs(netFees).toFixed(2)}
                          </strong>
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 ml-auto shrink-0">
                      <div title={m.openTime} aria-label={m.openTime}>
                        <TradeChronometer
                          openTime={pos.openTime}
                          endTime={nowMs}
                          serverOffsetHours={serverOffsetHours}
                          mode="live"
                          locale={locale}
                          showOpenTime
                          className="flex-row items-center gap-1.5 [&>div]:py-0.5 [&>div]:px-1.5 [&>div]:text-[10.5px]"
                        />
                      </div>
                      <span className="text-muted-foreground/75">#{pos.ticket}</span>
                    </div>
                  </div>
                </article>
              );
            };

            return (
              <>
                {/* Mobile Spatial Spectrum Cards (< sm) */}
                <div className="sm:hidden flex-1 min-h-0 overflow-auto scrollbar-thin p-1.5 space-y-1.5">
                  {sortedPositions.length === 0 ? (
                    <TerminalEmptyPositions
                      hasFilter={effectiveSearchTerm.trim().length > 0}
                      emptyText={m.noPositions}
                      isVi={isVi}
                    />
                  ) : (
                    sortedPositions.map((pos, idx) => renderPositionSpectrumCard(pos, idx, "m"))
                  )}
                </div>

                {/* Desktop Spatial Price Spectrum Deck (Default Non-Table Mode) */}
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
                      <div
                        role="region"
                        aria-label={m.openPositionsTitle}
                        tabIndex={0}
                        className="flex-1 min-h-0 overflow-y-auto overscroll-contain scrollbar-thin p-2 space-y-1.5"
                      >
                        {sortedPositions.map((pos, idx) =>
                          renderPositionSpectrumCard(pos, idx, "d"),
                        )}
                      </div>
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
              </>
            );
          })()}
        </div>
      </div>
    );
  }

  /* Portfolio / MT5 Dashboard Card Variant */
  return (
    <div
      className={cn(
        "rounded-2xl p-3 sm:p-4 transition-colors duration-200 flex flex-col min-w-0 lg:min-h-0 lg:overflow-hidden",
        FROSTED_CARD_SURFACE,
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
              {isVi ? "vị thế" : "positions"} | {isPropr ? (isVi ? "Tổng khối lượng" : "Total Size") : m.totalLots}:{" "}
              <VolumeDisplay
                volume={totalVolume}
                unit={volumeSummary.unitLabel || "none"}
                trimZeros={isPropr}
                size="sm"
                animated
                className="font-semibold text-foreground"
              />
              {isPropr && positions.length > 0 && (
                <>
                  {" "}
                  | {isVi ? "Giá trị vị thế" : "Position Value"}:{" "}
                  <span className="font-mono font-semibold text-foreground tabular-nums">
                    <RollingNumber
                      value={totalPositionValue}
                      format={{
                        style: "currency",
                        currency: "USD",
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      }}
                      duration={260}
                    />
                  </span>
                </>
              )}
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
