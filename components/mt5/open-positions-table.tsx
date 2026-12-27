"use client";

import { EditDemoOrder } from "@/components/gate/demo-orders";
import { useDemo } from "@/lib/gate/use-demo";
import {
  contractCents,
  digits as demoDigits,
  estimateDemoLiqPrice,
  leverage as resolveDemoLeverage,
} from "@/lib/gate/demo";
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
import { formatToLocalDateTime, parseTimeToUtcMs } from "@/lib/telegram/formatters";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/panelui/button";
import {
  FROSTED_CARD_SURFACE,
  FROSTED_PANEL_CARD,
  FROSTED_PANEL_CARD_INTERACTIVE,
} from "@/components/panelui/frosted-surface";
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
import { DockViewTransition } from "@/components/panels/terminal-canvas/dock-view-transition";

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
  disableInnerScroll?: boolean;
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
  disableInnerScroll = false,
}: OpenPositionsTableProps) {
  const { locale: hookLocale, t } = useI18n();
  const locale = externalLocale ?? hookLocale;
  const m = t.mt5Monitor;
  const isVi = locale === "vi";
  const demo=useDemo();
  const precision=(pos:Mt5Position,price:number)=>demo?.snapshot?.account.positions.find(p=>p.id===pos.ticket)?.digits??getPositionDecimals(pos.symbol,price);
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
          <span className="font-mono text-muted-foreground text-micro tabular-nums">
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
        header: isPropr ? (isVi ? "Khối lượng" : "Size") : m.volume,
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
                    <span className="font-semibold text-foreground text-micro">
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
                      <span className="text-micro text-muted-foreground/80">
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
          const dec = precision(pos, pos.openPrice);
          return (
            <span className="font-mono text-muted-foreground text-micro tabular-nums">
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
          const dec = precision(pos, pos.currentPrice);
          return (
            <span className="font-mono font-semibold text-foreground text-micro tabular-nums">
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
          const dec = precision(pos, pos.openPrice);
          const { estSlPnl } = isPropr ? computeEstimatedSlTpPnl(pos) : { estSlPnl: null };
          return (
            <div className="inline-flex flex-col font-mono tabular-nums leading-tight">
              <span className="text-bear/85 text-micro">
                {pos.sl > 0 ? pos.sl.toFixed(dec) : "—"}
              </span>
              {estSlPnl !== null && (
                <span className={cn("text-micro", estSlPnl >= 0 ? "text-bull/80" : "text-bear/75")}>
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
          const dec = precision(pos, pos.openPrice);
          const { estTpPnl } = isPropr ? computeEstimatedSlTpPnl(pos) : { estTpPnl: null };
          return (
            <div className="inline-flex flex-col font-mono tabular-nums leading-tight">
              <span className="text-bull/85 text-micro">
                {pos.tp > 0 ? pos.tp.toFixed(dec) : "—"}
              </span>
              {estTpPnl !== null && (
                <span className={cn("text-micro", estTpPnl >= 0 ? "text-bull/80" : "text-bear/75")}>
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
        header: isVi ? "SL / TP" : "Corridor",
        headerClassName: "hidden lg:table-cell whitespace-nowrap",
        className: "hidden lg:table-cell",
        cell: (pos) => {
          const dec = precision(pos, pos.currentPrice);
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

    if (demo) {
      baseCols.push(
        {
          id: "margin",
          header: isVi ? "Ký quỹ" : "Margin",
          headerClassName: "hidden lg:table-cell whitespace-nowrap",
          className: "hidden lg:table-cell",
          cell: (pos) => {
            const snap = demo.snapshot;
            const rawPos = snap?.account.positions.find((p) => p.id === pos.ticket);
            const spec = snap?.spec?.symbol === pos.symbol ? snap.spec : null;
            if (!rawPos || !spec || !snap) return <span className="text-micro text-muted-foreground">—</span>;
            const lev = resolveDemoLeverage(snap.account, spec);
            const marginCents = contractCents(spec, rawPos.entry, rawPos.size, lev);
            return (
              <div className="inline-flex flex-col font-mono tabular-nums leading-tight">
                <span className="text-micro font-semibold text-foreground">
                  ${(marginCents / 100).toFixed(2)}
                </span>
                <span className="text-micro text-muted-foreground">1:{lev}</span>
              </div>
            );
          },
        },
        {
          id: "liqPrice",
          header: isVi ? "Giá thanh lý" : "Est. Liq. Price",
          headerClassName: "hidden xl:table-cell whitespace-nowrap",
          className: "hidden xl:table-cell",
          cell: (pos) => {
            const snap = demo.snapshot;
            const rawPos = snap?.account.positions.find((p) => p.id === pos.ticket);
            const spec = snap?.spec?.symbol === pos.symbol ? snap.spec : null;
            const totals = snap?.totals;
            if (!rawPos || !spec || !totals || totals.used <= 0) {
              return <span className="text-micro text-muted-foreground">—</span>;
            }
            const d = rawPos.digits ?? demoDigits(rawPos.symbol);
            const markTicks = snap.marks?.[pos.ticket]?.exit ?? Math.round(pos.currentPrice * 10 ** d);
            const liq = estimateDemoLiqPrice(
              spec,
              rawPos.side === "buy",
              rawPos.entry,
              markTicks,
              rawPos.size,
              totals.equity,
              totals.used,
            );
            return (
              <span
                className="font-mono text-micro tabular-nums text-bear"
                title={isVi ? "Mức giá ước tính khi mức ký quỹ chạm 50% (Stop-Out)" : "Estimated counterparty price at 50% Stop-Out"}
              >
                {liq !== null ? (liq / 10 ** d).toFixed(d) : "—"}
              </span>
            );
          },
        },
        {
          id: "swapFees",
          header: isVi ? "Swap / Phí" : "Swap / Realized",
          headerClassName: "hidden lg:table-cell whitespace-nowrap",
          className: "hidden lg:table-cell",
          cell: (pos) => {
            const realizedPos = pos.swap + pos.commission;
            return (
              <div className="inline-flex flex-col font-mono tabular-nums leading-tight text-micro">
                <span className="text-muted-foreground">
                  {pos.swap >= 0 ? "+" : "-"}${Math.abs(pos.swap).toFixed(2)}
                </span>
                <span className={realizedPos < 0 ? "text-bear/85" : realizedPos > 0 ? "text-bull/85" : "text-muted-foreground"}>
                  {realizedPos >= 0 ? "+" : "-"}${Math.abs(realizedPos).toFixed(2)}
                </span>
              </div>
            );
          },
        },
        {
          id: "actions",
          header: isVi ? "Thao tác" : "Actions",
          align: "right",
          cell: (pos) => <DemoClose id={pos.ticket} vi={isVi} />,
        },
      );
    }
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
    demo,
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
            <div className="flex items-center gap-2 sm:gap-3 text-micro text-muted-foreground">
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
              <div className="px-2 py-0.5 rounded-md text-micro font-bold font-mono flex items-center gap-1 bg-card/60 border border-border/40">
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
                className="h-6 w-36 sm:w-48 text-micro rounded-md border border-border/40 bg-background/50 pl-7 pr-2 text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/50"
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
              const dec = precision(pos, pos.currentPrice);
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

              const { estSlPnl: riskAtSl } = isPropr
                ? computeEstimatedSlTpPnl(pos)
                : { estSlPnl: null };
              const riskAtSlPct =
                riskAtSl !== null && equityBase
                  ? (Math.abs(riskAtSl) / equityBase) * 100
                  : null;

              const netPnl = pos.profit + netFees;
              const openedFull = formatToLocalDateTime(pos.openTime, false, serverOffsetHours);
              const openedShortMatch = openedFull.match(/^(\d{2}\/\d{2})\/\d{4}\s+(\d{2}:\d{2})/);
              const openedShort = openedShortMatch
                ? `${openedShortMatch[1]} ${openedShortMatch[2]}`
                : openedFull || "—";
              const ptsUnit = isVi ? "điểm" : "pts";

              const entryMarkLead = (
                <span className="inline-flex items-center gap-1.5 flex-wrap font-mono text-xs tabular-nums leading-none">
                  <span className="font-sans text-muted-foreground">
                    {isVi ? "Vào" : "Entry"}
                  </span>
                  <span className="font-medium text-foreground">{pos.openPrice.toFixed(dec)}</span>
                  <ArrowRightIcon className="size-3 text-muted-foreground/60 shrink-0" />
                  <span className="font-bold text-foreground">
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
                      "font-medium",
                      delta > 0
                        ? "text-bull/90"
                        : delta < 0
                          ? "text-bear/90"
                          : "text-muted-foreground",
                    )}
                  >
                    ({delta >= 0 ? "+" : ""}
                    {delta.toFixed(dec)} {ptsUnit})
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
                  data-slot="position-deck-row"
                  data-layout="two-tier"
                  onClick={onSelectSymbol ? () => onSelectSymbol(pos.symbol) : undefined}
                  className={cn(
                    "group relative shrink-0 overflow-hidden rounded-xl transition-[background-color,border-color,box-shadow] duration-150 shadow-[inset_0_1px_0_rgb(255_255_255/0.4)] dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.07)]",
                    onSelectSymbol ? cn("cursor-pointer", FROSTED_PANEL_CARD_INTERACTIVE) : FROSTED_PANEL_CARD,
                  )}
                >
                  {/* Tier 1: Command Header (identity · hero PnL · actions) */}
                  <div
                    data-slot="position-tier-header"
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-0.5 sm:flex sm:flex-wrap sm:justify-between sm:gap-x-4 sm:gap-y-1 px-2.5 py-1 pl-3 sm:px-3 sm:py-1.5 sm:pl-4 border-b border-border/40 dark:border-white/[0.08] min-w-0"
                  >
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 min-w-0">
                      {onSelectSymbol ? (
                        <Button
                          type="button"
                          variant="link"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectSymbol(pos.symbol);
                          }}
                          className="min-h-6 sm:min-h-0 h-auto p-0 font-mono text-sm font-bold tracking-tight text-foreground hover:not-disabled:text-primary touch-manipulation"
                        >
                          {pos.symbol}
                        </Button>
                      ) : (
                        <span className="font-mono text-sm font-bold tracking-tight text-foreground">
                          {pos.symbol}
                        </span>
                      )}
                      <DirectionBadge type={pos.type} variant="outline" size="sm" />
                      <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono text-xs tabular-nums text-muted-foreground">
                        <VolumeDisplay
                          volume={pos.volume}
                          unit={isPropr ? getProprBaseUnit(pos.symbol) : "Lot"}
                          size="xs"
                          className="font-semibold text-foreground"
                        />
                        {isPropr && posLev > 0 && (
                          <>
                            <span className="text-border-strong" aria-hidden="true">
                              ·
                            </span>
                            <strong
                              className="font-semibold text-foreground"
                              title={isVi ? "Đòn bẩy" : "Leverage"}
                            >
                              {posLev}x
                            </strong>
                          </>
                        )}
                        <span className="text-border-strong" aria-hidden="true">
                          ·
                        </span>
                        <TradeChronometer
                          inline
                          openTime={pos.openTime}
                          endTime={nowMs}
                          serverOffsetHours={serverOffsetHours}
                          mode="live"
                          locale={locale}
                        />
                        <span className="hidden sm:inline text-border-strong" aria-hidden="true">
                          ·
                        </span>
                        <span className="hidden sm:inline text-muted-foreground/75">
                          #{pos.ticket}
                        </span>
                      </span>
                    </div>

                    <div className="contents sm:ml-auto sm:flex sm:flex-wrap sm:items-center sm:justify-end sm:gap-x-4 sm:gap-y-2.5">
                      <div className="text-right leading-tight">
                        <div className="flex flex-col items-end gap-1 sm:flex-row sm:items-baseline sm:justify-end sm:gap-2 font-mono tabular-nums">
                          <PnlDisplay
                            value={pos.profit}
                            size="md"
                            animated
                            className="font-bold leading-none"
                          />
                          {equityPct !== null && (
                            <span
                              className={cn(
                                "text-xs leading-none font-medium",
                                equityPct > 0
                                  ? "text-bull/85"
                                  : equityPct < 0
                                    ? "text-bear/85"
                                    : "text-muted-foreground",
                              )}
                            >
                              {equityPct >= 0 ? "+" : ""}
                              {equityPct.toFixed(2)}% {isVi ? "TK" : "eq"}
                            </span>
                          )}
                        </div>
                        {hasFees && (
                          <div
                            className="hidden sm:block mt-1 font-mono text-xs tabular-nums text-muted-foreground"
                            title={
                              isVi
                                ? "Ròng = PnL + Swap + Hoa hồng"
                                : "Net = PnL + Swap + Commission"
                            }
                          >
                            {isVi ? "Ròng" : "Net"} {formatEstimatedPnlUsd(netPnl)} ·{" "}
                            {isVi ? "Phí" : "Fees"} {netFees >= 0 ? "+" : "-"}$
                            {Math.abs(netFees).toFixed(2)}
                          </div>
                        )}
                      </div>

                      {demo && (
                        <div className="hidden sm:block shrink-0">
                          <DemoClose id={pos.ticket} vi={isVi} />
                        </div>
                      )}
                  {canManageProprPositions && proprAccountId && matchedProprPos && (
                        <div className="hidden sm:block">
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
                            stretch
                            short
                            onUpdated={onRefreshPropr}
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Tier 2: Price Ladder (left, 2/3) | Exposure Matrix (right, 1/3); stacked on phones */}
                  <div className="grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-border/40 dark:divide-white/[0.08]">
                    <div className="md:col-span-8 min-w-0 px-2.5 py-1 pl-3 sm:px-3 sm:py-1.5 sm:pl-4">
                      <PositionRangeCorridor
                        position={pos}
                        decimals={dec}
                        locale={locale}
                        showEstimatedPnl={isPropr}
                        layout="pro"
                        headerLead={entryMarkLead}
                      />
                    </div>

                    <div
                      data-slot="position-exposure-matrix"
                      className="md:col-span-4 min-w-0 grid grid-cols-2 sm:grid-cols-4 md:grid-cols-2 content-center gap-x-3 sm:gap-x-4 md:gap-x-5 gap-y-0.5 sm:gap-y-1 px-2.5 py-1 pl-3 sm:px-3 sm:py-1.5 md:pl-4 text-micro sm:text-xs"
                    >
                      {isPropr && posValue > 0 && (
                        <div
                          data-slot={keyPrefix === "d" ? "propr-position-value" : undefined}
                          className="min-w-0 flex items-baseline justify-between gap-1.5 sm:block"
                        >
                          <div className="font-sans text-muted-foreground truncate">
                            {isVi ? "Giá trị vị thế" : "Position Value"}
                          </div>
                          <div className="sm:mt-0.5 font-mono text-micro sm:text-xs tabular-nums font-semibold text-foreground shrink-0 sm:truncate">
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
                          </div>
                        </div>
                      )}
                      {isPropr && posMargin > 0 && (
                        <div className="min-w-0 flex items-baseline justify-between gap-1.5 sm:block">
                          <div className="font-sans text-muted-foreground truncate">
                            {isVi ? "Ký quỹ" : "Margin Used"}
                          </div>
                          <div className="sm:mt-0.5 font-mono text-micro sm:text-xs tabular-nums font-semibold text-foreground shrink-0 sm:truncate">
                            ${posMargin.toFixed(2)}
                          </div>
                        </div>
                      )}
                      {riskAtSl !== null && (
                        <div className="min-w-0 flex items-baseline justify-between gap-1.5 sm:block">
                          <div className="font-sans text-muted-foreground truncate">
                            {isVi ? "Rủi ro tại SL" : "Risk at SL"}
                          </div>
                          <div
                            className={cn(
                              "sm:mt-0.5 font-mono text-micro sm:text-xs tabular-nums font-semibold shrink-0 sm:truncate",
                              riskAtSl >= 0 ? "text-bull/90" : "text-bear/90",
                            )}
                          >
                            {formatEstimatedPnlUsd(riskAtSl)}
                            {riskAtSlPct !== null && (
                              <span className="hidden sm:inline"> ({riskAtSlPct.toFixed(2)}%)</span>
                            )}
                          </div>
                        </div>
                      )}
                      <div
                        className="min-w-0 flex items-baseline justify-between gap-1.5 sm:block"
                        title={`${m.openTime}: ${openedFull}`}
                      >
                        <div className="font-sans text-muted-foreground truncate">
                          {isVi ? "Mở lúc" : "Opened"}
                        </div>
                        <div className="sm:mt-0.5 font-mono text-micro sm:text-xs tabular-nums font-semibold text-foreground shrink-0 sm:truncate">
                          {openedShort}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Mobile Action Footer (below metrics so symbol, PnL, and price ladder read first) */}
                  {demo && (
                    <div className="sm:hidden border-t border-border/40 px-2.5 py-1 pl-3">
                      <DemoClose id={pos.ticket} vi={isVi} />
                    </div>
                  )}
                  {canManageProprPositions && proprAccountId && matchedProprPos && (
                    <div className="sm:hidden border-t border-border/40 px-2.5 py-1 pl-3">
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
                        stretch
                        short
                        onUpdated={onRefreshPropr}
                      />
                    </div>
                  )}
                </article>
              );
            };

            return (
              <DockViewTransition viewKey={effectiveViewMode}>
                {effectiveViewMode === "deck" ? (
                  <div
                    data-slot="positions-execution-deck"
                    className="flex flex-1 min-h-0 flex-col overflow-hidden"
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
                        className={cn(
                          "flex-1 min-h-0 overscroll-contain scrollbar-thin p-1 sm:p-1.5",
                          disableInnerScroll ? "overflow-y-hidden" : "overflow-y-auto",
                        )}
                      >
                        <div data-dock-measure="true" className="flex flex-col gap-1">
                          {sortedPositions.map((pos, idx) =>
                            renderPositionSpectrumCard(pos, idx, "d"),
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  /* Compact Table Mode (responsive scroll on narrow viewports) */
                  <TradingTable
                    variant="terminal"
                    stickyHeader
                    maxHeight="100%"
                    scrollLabel={m.openPositionsTitle}
          compact={{ fields: ["symbol", "profit"], below: 1100, isVi }}
                    data={sortedPositions}
                    columns={columns}
                    rowKey={(p, idx) => (p.ticket ? `t-${p.ticket}-${idx}` : `pos-${idx}`)}
                    onRowClick={onSelectSymbol ? (p) => onSelectSymbol(p.symbol) : undefined}
                    emptyText={m.noPositions}
                    containerClassName="flex flex-1 min-h-0 border-0 rounded-none bg-transparent"
                  />
                )}
              </DockViewTransition>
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
          <div className="hidden sm:block text-muted-foreground">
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

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative max-sm:w-full sm:flex-none">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
            <input
              type="text"
              aria-label={m.searchPlaceholder}
              placeholder={m.searchPlaceholder}
              value={effectiveSearchTerm}
              onChange={(e) => setInternalSearchTerm(e.target.value)}
              className="bg-muted/50 border border-border h-8 w-full sm:w-52 rounded-xl pl-8 pr-3 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary/35"
            />
          </div>

          <div className="max-sm:w-full max-sm:justify-between sm:px-2 py-1 text-xs font-semibold font-mono flex items-center gap-1.5 shrink-0">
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
          compact={{ fields: ["symbol", "profit"], below: 1100, isVi }}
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
      <p className="m-auto text-xs text-muted-foreground">
        {hasFilter ? emptyText : isVi ? "Không có vị thế mở" : "No open positions"}
      </p>
    </div>
  );
}

function DemoClose({ id, vi }: { id: number; vi: boolean }) {
  const demo = useDemo();
  if (!demo) return null;
  const canClose =
    !demo.pending &&
    !demo.offline &&
    Boolean(demo.snapshot?.marks?.[id]?.live ?? demo.snapshot?.live);
  return (
    <span className="inline-flex items-center gap-1.5">
      <EditDemoOrder vi={vi} id={id} />
      <Button
        type="button"
        variant="outline"
        size="xs"
        disabled={!canClose}
        className="h-6 px-2.5 text-micro font-semibold border-bear/35 bg-bear/10 text-bear hover:not-disabled:bg-bear/20 hover:not-disabled:border-bear/60"
        onClick={(event) => {
          event.stopPropagation();
          void demo.send({ action: "close", id });
        }}
      >
        {vi ? "Đóng" : "Close"}
      </Button>
    </span>
  );
}
