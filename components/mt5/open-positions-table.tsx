"use client";

import { EditDemoOrder } from "@/components/gate/demo-orders";
import { useDemo } from "@/lib/gate/use-demo";
import { useExness } from "@/lib/exness/use-exness";
import {
  decimalPlaces,
  exnessMargin,
  exnessStopOutPrice,
  numOr,
  snapVolume,
} from "@/components/exness/exness-calc";
import {
  canSetDemoBreakEven,
  contractCents,
  demoBreakEvenTicks,
  demoSpecFor,
  digits as demoDigits,
  estimateDemoLiqPrice,
  formatDemoSymbol,
  leverage as resolveDemoLeverage,
} from "@/lib/gate/demo";
import { useState, useMemo, useEffect, useCallback, memo } from "react";
import { SearchIcon, LayersIcon, ArrowRightIcon, CircleXIcon, ScissorsIcon, ScaleIcon, ShieldCheckIcon } from "lucide-react";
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
import { Badge } from "@/components/panelui/badge";
import { ActionIcon } from "@/components/trading/action-icon";
import { Button } from "@/components/panelui/button";
import { Frame } from "@/components/panelui/frame";
import { Input } from "@/components/panelui/input";
import { Kpi } from "@/components/panelui/kpi";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/panelui/popover";
import { Progress } from "@/components/panelui/progress";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { StatBandCard } from "@/components/panelui/stat-band-card";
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
import {
  resolveDeckStepScrollTop,
  useDeckStepScroll,
} from "@/components/panels/terminal-canvas/bottom-dock/use-deck-step-scroll";
import {
  useAnimatedOrderList,
  type OrderMotionPhase,
} from "@/hooks/use-animated-order-list";

export { resolveDeckStepScrollTop };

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
  const demo = useDemo();
  const exness = useExness();
  const precision=(pos:Mt5Position,price:number)=>demo?.snapshot?.account.positions.find(p=>p.id===pos.ticket)?.digits??(exness ? (exness.snapshot?.positionConditions?.[pos.symbol.toUpperCase()]?.pointDigits ?? (exness.snapshot?.exnessSymbol?.toUpperCase()===pos.symbol.toUpperCase() ? exness.snapshot.conditions?.pointDigits : undefined)) : undefined)??getPositionDecimals(pos.symbol,price);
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

  const getPositionKey = useCallback(
    (p: Mt5Position) => (p.ticket ? String(p.ticket) : `${p.symbol}-${p.type}-${p.openTime}`),
    [],
  );

  const animatedPositions = useAnimatedOrderList({
    items: sortedPositions,
    getKey: getPositionKey,
    resetKey: `${effectiveSearchTerm.trim().toLowerCase()}|${effectiveViewMode}|${variant}`,
    enterMs: 680,
    exitMs: 460,
  });

  const renderedPositions = useMemo(
    () => animatedPositions.entries.map((e) => e.item),
    [animatedPositions.entries],
  );

  const getPositionRowMeta = useCallback(
    (pos: Mt5Position) => {
      const entry = animatedPositions.metaByKey.get(getPositionKey(pos));
      if (!entry || entry.phase === "idle") return undefined;
      return {
        phase: entry.phase,
        tone: (pos.type.toUpperCase() === "BUY" ? "buy" : "sell") as "buy" | "sell",
        exitTone: (pos.profit > 0 ? "profit" : pos.profit < 0 ? "loss" : "neutral") as
          | "profit"
          | "loss"
          | "neutral",
        delayMs: entry.delayMs,
      };
    },
    [animatedPositions.metaByKey, getPositionKey],
  );

  const {
    scrollRef: deckScrollRef,
    isMulti: hasMultipleDeckPositions,
    onKeyDown: handleDeckKeyDown,
  } = useDeckStepScroll({
    enabled: variant === "terminal" && effectiveViewMode === "deck",
    itemSelector: '[data-slot="position-deck-row"]',
    itemCount: animatedPositions.entries.length,
  });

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

  const resolveDemoMetrics = (pos: Mt5Position) => {
    const snap = demo?.snapshot;
    if (!snap) return null;
    const rawPos = snap.account.positions.find((p) => p.id === pos.ticket);
    const spec = demoSpecFor(snap, pos.symbol);
    if (!rawPos || !spec) return null;
    const lev = resolveDemoLeverage(snap.account, spec);
    const marginUsd = contractCents(spec, rawPos.entry, rawPos.size, lev) / 100;
    const d = rawPos.digits ?? demoDigits(rawPos.symbol);
    const totals = snap.totals;
    const markTicks =
      snap.marks?.[pos.ticket]?.exit ?? Math.round(pos.currentPrice * 10 ** d);
    const liqTicks =
      totals && totals.used > 0
        ? estimateDemoLiqPrice(
            spec,
            rawPos.side === "buy",
            rawPos.entry,
            markTicks,
            rawPos.size,
            totals.equity,
            totals.used,
          )
        : null;
    return {
      lev,
      marginUsd,
      liqPrice: liqTicks !== null ? (liqTicks / 10 ** d).toFixed(d) : null,
      stopoutPct: 50,
      swap: pos.swap,
      feesNet: pos.swap + pos.commission,
    };
  };

  const resolveExnessMetrics = (pos: Mt5Position) => {
    const snap = exness?.snapshot;
    if (!snap) return null;
    const inst = pos.symbol.toUpperCase();
    const cond =
      snap.positionConditions?.[inst] ??
      (snap.conditions?.instrument?.toUpperCase() === inst ? snap.conditions : undefined);
    const lev = Math.max(
      1,
      numOr(snap.accountState?.leverage || snap.account?.leverage, 100),
    );
    const equity = numOr(snap.accountState?.equity, 0);
    const usedMargin = numOr(snap.accountState?.usedMargin, 0);
    const stopoutPct = numOr(snap.account?.stopoutLevel, 0);
    const currency = snap.account?.currency || "USD";
    const ticks = { ...(snap.ticks ?? {}), ...(exness?.liveTicks ?? {}) };
    const marginCalc = cond
      ? exnessMargin(cond, pos.openPrice, pos.volume, lev, currency, ticks)
      : null;
    const marginUsd =
      marginCalc !== null && Number.isFinite(marginCalc)
        ? marginCalc
        : (snap.positions?.length ?? 0) === 1
          ? usedMargin
          : 0;
    const side = pos.type.toUpperCase() === "BUY" ? "buy" : "sell";
    const estLiq = cond
      ? exnessStopOutPrice(
          cond,
          pos.currentPrice > 0 ? pos.currentPrice : pos.openPrice,
          pos.volume,
          side,
          equity,
          usedMargin,
          stopoutPct,
          currency,
          ticks,
        )
      : null;
    const d = cond?.pointDigits ?? getPositionDecimals(pos.symbol, pos.currentPrice || pos.openPrice);
    return {
      lev,
      marginUsd,
      liqPrice: estLiq !== null ? estLiq.toFixed(d) : null,
      stopoutPct,
      swap: pos.swap,
      feesNet: pos.swap + pos.commission,
    };
  };

  const resolveVenueMetrics = (pos: Mt5Position) =>
    demo ? resolveDemoMetrics(pos) : exness ? resolveExnessMetrics(pos) : null;

  const columns = useMemo<ColumnDef<Mt5Position>[]>(() => {
    const isTerminal = variant === "terminal";
    const sizeUnitFor = (symbol: string) =>
      isPropr ? getProprBaseUnit(symbol) : "Lots";

    const baseCols: ColumnDef<Mt5Position>[] = [
      {
        id: "symbol",
        header: isVi ? "Mã lệnh" : "Instrument",
        accessorKey: "symbol",
        sortable: true,
        width: "11%",
        headerClassName: "whitespace-nowrap",
        cell: (pos) => (
          <div className="flex flex-col items-start gap-0.5 leading-tight whitespace-nowrap">
            {onSelectSymbol ? (
              <Button
                type="button"
                variant="link"
                size="sm"
                onClick={() => onSelectSymbol(pos.symbol)}
                className="h-auto p-0 font-mono text-xs font-bold text-foreground hover:not-disabled:text-primary"
              >
                {formatDemoSymbol(pos.symbol)}
              </Button>
            ) : (
              <span className="font-mono text-xs font-bold text-foreground">{formatDemoSymbol(pos.symbol)}</span>
            )}
            <span className="font-mono text-micro text-muted-foreground tabular-nums">
              #{pos.ticket}
            </span>
          </div>
        ),
      },
      {
        id: "type",
        header: isVi ? "Hướng & Khối lượng" : "Side & Size",
        accessorKey: "volume",
        sortable: true,
        width: "11%",
        headerClassName: "whitespace-nowrap",
        cell: (pos) => (
          <div className="inline-flex items-center gap-2 whitespace-nowrap @max-[72rem]/positions:flex-col @max-[72rem]/positions:gap-1">
            <DirectionBadge type={pos.type} size="sm" />
            <VolumeDisplay
              volume={pos.volume}
              unit={sizeUnitFor(pos.symbol)}
              size="sm"
              className="font-semibold"
            />
          </div>
        ),
      },
      ...(isPropr
        ? [
            {
              id: "positionValue",
              header: isVi ? "Giá trị vị thế" : "Position Value",
              width: "11%",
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
                  <div className="inline-flex flex-col items-start font-mono tabular-nums leading-tight whitespace-nowrap">
                    <span className="font-semibold text-foreground text-xs">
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
                      <span className="text-micro text-muted-foreground">
                        {margin > 0 ? `$${margin.toFixed(2)}` : ""}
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
        id: "priceLadder",
        header: isVi ? "Giá vào → Hiện tại" : "Entry → Mark",
        accessorKey: "openPrice",
        compactLayout: "full",
        width: "13%",
        headerClassName: "whitespace-nowrap",
        className: "whitespace-nowrap",
        cell: (pos) => {
          const openDec = precision(pos, pos.openPrice);
          const markDec = precision(pos, pos.currentPrice);
          return (
            <div className="inline-flex items-center gap-1.5 font-mono text-micro tabular-nums whitespace-nowrap @max-[72rem]/positions:flex-col @max-[72rem]/positions:items-start @max-[72rem]/positions:gap-0.5 @max-[72rem]/positions:[&>svg]:hidden">
              <span className="text-muted-foreground">{pos.openPrice.toFixed(openDec)}</span>
              <ArrowRightIcon className="size-3 text-muted-foreground/60 shrink-0" aria-hidden="true" />
              <span className="font-semibold text-foreground text-xs">
                <RollingNumber
                  value={pos.currentPrice}
                  format={{
                    minimumFractionDigits: markDec,
                    maximumFractionDigits: markDec,
                    useGrouping: false,
                  }}
                  duration={280}
                />
              </span>
            </div>
          );
        },
      },
      {
        id: "targets",
        header: isVi ? "Cắt lỗ & Chốt lời" : "Price Targets",
        compactLayout: "full",
        headerClassName: "whitespace-nowrap",
        cell: (pos) => {
          const dec = precision(pos, pos.currentPrice);
          const { estSlPnl, estTpPnl } = isPropr
            ? computeEstimatedSlTpPnl(pos)
            : { estSlPnl: null, estTpPnl: null };
          return (
            <div className="flex w-full min-w-[160px] flex-col gap-1">
              <PositionRangeCorridor
                className="max-w-none"
                position={pos}
                decimals={dec}
                locale={locale}
                compact
              />
              <div className="flex items-center justify-between gap-2 font-mono text-micro tabular-nums leading-none whitespace-nowrap">
                <span className={pos.sl > 0 ? "text-bear/90" : "text-muted-foreground/60"}>
                  {pos.sl > 0 ? pos.sl.toFixed(dec) : "—"}
                </span>
                <span className={pos.tp > 0 ? "text-bull/90" : "text-muted-foreground/60"}>
                  {pos.tp > 0 ? pos.tp.toFixed(dec) : "—"}
                </span>
              </div>
              {(estSlPnl !== null || estTpPnl !== null) && (
                <div className="flex items-center justify-between gap-2 font-mono text-micro tabular-nums leading-none whitespace-nowrap opacity-85">
                  <span className={estSlPnl !== null && estSlPnl >= 0 ? "text-bull/85" : "text-bear/85"}>
                    {estSlPnl !== null ? formatEstimatedPnlUsd(estSlPnl) : ""}
                  </span>
                  <span className={estTpPnl !== null && estTpPnl >= 0 ? "text-bull/85" : "text-bear/85"}>
                    {estTpPnl !== null ? formatEstimatedPnlUsd(estTpPnl) : ""}
                  </span>
                </div>
              )}
            </div>
          );
        },
      },
    ];

    baseCols.push(
      {
        id: "openTime",
        header: m.openTime,
        accessorKey: "openTime",
        sortable: true,
        compactLayout: "full",
        width: "12%",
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
            compact
          />
        ),
      },
      {
        id: "profit",
        header: demo ? (isVi ? "Lãi tạm tính" : "Profit") : m.floatingPnl,
        accessorKey: "profit",
        sortable: true,
        align: "right",
        width: "11%",
        headerClassName: "whitespace-nowrap",
        cell: (pos) => {
          const pct = equityBase ? (pos.profit / equityBase) * 100 : null;
          return (
            <div className="inline-flex flex-col items-end gap-0.5 font-mono tabular-nums leading-none whitespace-nowrap">
              <PnlDisplay value={pos.profit} size="sm" showIcon={false} animated />
              {pct !== null && (
                <span
                  className={cn(
                    "text-micro leading-none",
                    pos.profit > 0 ? "text-bull/85" : pos.profit < 0 ? "text-bear/85" : "text-muted-foreground",
                  )}
                >
                  {pct >= 0 ? "+" : ""}
                  {pct.toFixed(2)}%
                </span>
              )}
            </div>
          );
        },
      },
    );

    if (demo || exness) {
      baseCols.push(
        {
          id: "margin",
          header: isVi ? "Ký quỹ" : "Margin",
          width: "8%",
          headerClassName: "whitespace-nowrap",
          cell: (pos) => {
            const dm = resolveVenueMetrics(pos);
            if (!dm) return <span className="text-micro text-muted-foreground">—</span>;
            return (
              <div className="inline-flex flex-col font-mono tabular-nums leading-tight whitespace-nowrap">
                <span className="text-micro font-semibold text-foreground">
                  ${dm.marginUsd.toFixed(2)}
                </span>
                <span className="text-micro text-muted-foreground">1:{dm.lev}</span>
              </div>
            );
          },
        },
        {
          id: "liqPrice",
          header: isVi ? "Thanh lý" : "Liquidation",
          width: "8%",
          headerClassName: "whitespace-nowrap",
          cell: (pos) => {
            const dm = resolveVenueMetrics(pos);
            const hasLiq = Boolean(dm?.liqPrice);
            const soPct = dm?.stopoutPct ?? (exness ? 0 : 50);
            return (
              <span
                className={cn(
                  "font-mono text-micro tabular-nums whitespace-nowrap",
                  hasLiq ? "text-bear" : "text-muted-foreground/50",
                )}
                title={
                  hasLiq
                    ? isVi
                      ? `Mức giá ước tính khi mức ký quỹ chạm ${soPct}% (Stop-Out)`
                      : `Estimated counterparty price at ${soPct}% Stop-Out`
                    : isVi
                      ? "Không có mức thanh lý thực tế ở khối lượng/vốn hiện tại (giá lý thuyết ≤ 0)"
                      : "No realistic liquidation price at current size/equity (theoretical price ≤ 0)"
                }
              >
                {dm?.liqPrice ?? "—"}
              </span>
            );
          },
        },
        {
          id: "swapFees",
          header: isVi ? "Phí qua đêm & Phí" : "Swap & Fees",
          width: "8%",
          headerClassName: "whitespace-nowrap",
          cell: (pos) => {
            const realizedPos = pos.swap + pos.commission;
            return (
              <div className="inline-flex flex-col font-mono tabular-nums leading-tight text-micro whitespace-nowrap">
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
          width: "9%",
          compactLayout: "actions",
          headerClassName: "whitespace-nowrap",
          cell: (pos) =>
            demo ? <DemoClose id={pos.ticket} vi={isVi} /> : <ExnessClose position={pos} vi={isVi} />,
        },
      );
    }
    if (canManageProprPositions && proprAccountId) {
      baseCols.push({
        id: "actions",
        header: isVi ? "Thao tác" : "Actions",
        align: "right",
        width: "9%",
        compactLayout: "actions",
        headerClassName: "whitespace-nowrap",
        className: "whitespace-nowrap",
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
    exness,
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
                aria-label={m.searchPlaceholder}
                placeholder={m.searchPlaceholder}
                value={effectiveSearchTerm}
                onChange={(e) => setInternalSearchTerm(e.target.value)}
                className="h-6 w-36 sm:w-48 text-micro rounded-md border border-border/40 bg-background/50 pl-7 pr-2 text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:border-border-strong"
              />
            </div>
          </div>
        )}

        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {(() => {
            const renderPositionSpectrumCard = (
              pos: Mt5Position,
              idx: number,
              keyPrefix: "m" | "d" | "p",
              phase: OrderMotionPhase = "idle",
              delayMs = 0,
            ) => {
              const isProbe = keyPrefix === "p";
              const isExiting = phase === "exiting";
              const dec = precision(pos, pos.currentPrice);
              const isBuy = pos.type.toUpperCase() === "BUY";
              const exitTone: "profit" | "loss" | "neutral" =
                pos.profit > 0 ? "profit" : pos.profit < 0 ? "loss" : "neutral";
              const enterTone: "buy" | "sell" = isBuy ? "buy" : "sell";
              const delta = getSignedPriceDelta(pos);
              const equityPct = equityBase ? (pos.profit / equityBase) : isProbe ? 0.002 : null;
              const equityPctDisplay = equityPct !== null ? equityPct * 100 : null;
              const netFees = (pos.swap || 0) + (pos.commission || 0);
              const hasFees = isProbe || Math.abs(netFees) >= 0.01;
              const matchedProprPos = isProbe ? undefined : proprMatchByTicket.get(pos.ticket);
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
              const ptsUnit = isVi ? "điểm" : "points";

              const entryMarkLead = (
                <span className="flex w-full sm:w-auto sm:inline-flex items-center justify-between sm:justify-start gap-1.5 font-mono text-micro sm:text-xs tabular-nums leading-none">
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <span className="font-sans text-muted-foreground">
                      {isVi ? "Vào" : "Entry"}
                    </span>
                    <span className="font-medium text-foreground">{pos.openPrice.toFixed(dec)}</span>
                    <ArrowRightIcon className="size-3 text-muted-foreground/80 shrink-0" />
                    <span className="font-bold text-foreground">
                      {isProbe ? (
                        pos.currentPrice.toFixed(dec)
                      ) : (
                        <RollingNumber
                          value={pos.currentPrice}
                          format={{
                            minimumFractionDigits: dec,
                            maximumFractionDigits: dec,
                            useGrouping: false,
                          }}
                          duration={260}
                        />
                      )}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "font-medium shrink-0",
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

              const cardElement = (
                <article
                  key={
                    isProbe
                      ? "p-pos-probe"
                      : pos.ticket
                        ? `${keyPrefix}-pos-${pos.ticket}`
                        : `${keyPrefix}-pos-${idx}`
                  }
                  data-slot={isProbe ? undefined : "position-deck-row"}
                  data-dock-probe-card={isProbe ? "true" : undefined}
                  data-layout="two-tier"
                  onClick={!isProbe && !isExiting && onSelectSymbol ? () => onSelectSymbol(pos.symbol) : undefined}
                  className={cn(
                    "group relative shrink-0 overflow-hidden rounded-xl border border-border/70 bg-card/85 transition-[background-color,border-color] duration-150",
                    !isProbe && "flex flex-col h-[var(--dock-card-h,auto)] order-ticket-card",
                    !isProbe && !isExiting && "snap-start snap-always",
                    !isProbe && !isExiting && onSelectSymbol && "cursor-pointer hover:border-border-strong hover:bg-card",
                  )}
                >
                  {/* Tier 1: Command Header */}
                  <div
                    data-slot="position-tier-header"
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-2 gap-y-0.5 sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-4 sm:gap-y-1 px-2.5 py-1.5 sm:px-4 sm:py-2 border-b border-border/60 min-w-0"
                  >
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 min-w-0">
                      {!isProbe && onSelectSymbol ? (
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
                          {formatDemoSymbol(pos.symbol)}
                        </Button>
                      ) : (
                        <span className="font-mono text-sm font-bold tracking-tight text-foreground min-h-6 sm:min-h-0 inline-flex items-center">
                          {formatDemoSymbol(pos.symbol)}
                        </span>
                      )}
                      <DirectionBadge type={pos.type} variant="outline" size="sm" />
                      <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-xs tabular-nums text-muted-foreground">
                        <VolumeDisplay
                          volume={pos.volume}
                          unit={isPropr ? getProprBaseUnit(pos.symbol) : "Lot"}
                          size="xs"
                          className="font-semibold text-foreground"
                        />
                        {isPropr && posLev > 0 && (
                          <strong
                            className="font-semibold text-foreground"
                            title={isVi ? "Đòn bẩy" : "Leverage"}
                          >
                            {posLev}x
                          </strong>
                        )}
                        {isProbe ? (
                          <span className="inline-flex items-center gap-1.5 whitespace-nowrap leading-none">
                            <span>01:00:00</span>
                            <span className="font-sans font-semibold text-bull">Intraday</span>
                          </span>
                        ) : (
                          <TradeChronometer
                            inline
                            openTime={pos.openTime}
                            endTime={nowMs}
                            serverOffsetHours={serverOffsetHours}
                            mode="live"
                            locale={locale}
                          />
                        )}
                        <span className="hidden sm:inline text-muted-foreground">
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
                            animated={!isProbe}
                            className="font-bold leading-none"
                          />
                          {equityPctDisplay !== null && (
                            <span
                              className={cn(
                                "text-xs leading-none font-medium",
                                equityPctDisplay > 0
                                  ? "text-bull/85"
                                  : equityPctDisplay < 0
                                    ? "text-bear/85"
                                    : "text-muted-foreground",
                              )}
                            >
                              {equityPctDisplay >= 0 ? "+" : ""}
                              {equityPctDisplay.toFixed(2)}% {isVi ? "TK" : "eq"}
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
                            {isVi ? "Ròng" : "Net"} {formatEstimatedPnlUsd(netPnl)},{" "}
                            {isVi ? "Phí" : "Fees"} {netFees >= 0 ? "+" : "-"}$
                            {Math.abs(netFees).toFixed(2)}
                          </div>
                        )}
                      </div>

                      {isProbe ? (
                        <div className="hidden sm:block shrink-0">
                          <span className="inline-flex items-center gap-1">
                            <span className="inline-flex h-6 sm:h-7 items-center rounded-md border border-border/60 px-2 text-xs font-medium">
                              TP/SL
                            </span>
                            <span className="inline-flex h-6 sm:h-7 items-center rounded-md border border-bear/35 bg-bear/10 px-2.5 text-xs font-semibold text-bear">
                              {isVi ? "Đóng" : "Close"}
                            </span>
                          </span>
                        </div>
                      ) : isExiting ? (
                        <span
                          aria-hidden="true"
                          className="order-ticket-exit-stamp hidden sm:inline-flex h-7 shrink-0 items-center rounded-md px-2.5 font-mono text-micro font-semibold uppercase tracking-wide"
                        >
                          {isVi ? "Đã đóng" : "Closed"}
                        </span>
                      ) : demo ? (
                        <div className="hidden sm:block shrink-0">
                          <DemoClose id={pos.ticket} vi={isVi} />
                        </div>
                      ) : exness ? (
                        <div className="hidden sm:block shrink-0">
                          <ExnessClose position={pos} vi={isVi} />
                        </div>
                      ) : null}
                      {!isProbe && !isExiting && canManageProprPositions && proprAccountId && matchedProprPos && (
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
                            onUpdated={onRefreshPropr}
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Tier 2: R-Multiple Ruler Corridor (left, 2/3) | Exposure Matrix (right, 1/3) */}
                  <div className="flex-1 grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-border/60">
                    <div data-slot="position-corridor" className="md:col-span-8 min-w-0 flex items-center px-2.5 py-1.5 sm:px-4 sm:py-3">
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
                      className="md:col-span-4 min-w-0 grid grid-cols-2 sm:grid-cols-4 md:grid-cols-2 content-center gap-x-4 md:gap-x-6 gap-y-1 sm:gap-y-2 px-2.5 py-1.5 sm:px-4 sm:py-2.5 text-micro sm:text-xs leading-tight"
                    >
                      {!isProbe && isPropr && posValue > 0 && (
                        <div
                          data-slot={keyPrefix === "d" ? "propr-position-value" : undefined}
                          className="min-w-0 flex flex-col gap-0.5"
                        >
                          <div className="font-sans text-muted-foreground truncate">
                            {isVi ? "Giá trị vị thế" : "Position Value"}
                          </div>
                          <div className="font-mono text-micro sm:text-xs tabular-nums font-semibold text-foreground truncate">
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
                      {!isProbe && isPropr && posMargin > 0 && (
                        <div className="min-w-0 flex flex-col gap-0.5">
                          <div className="font-sans text-muted-foreground truncate">
                            {isVi ? "Ký quỹ" : "Margin Used"}
                          </div>
                          <div className="font-mono text-micro sm:text-xs tabular-nums font-semibold text-foreground truncate">
                            ${posMargin.toFixed(2)}
                          </div>
                        </div>
                      )}
                      {!isProbe && riskAtSl !== null && (
                        <div className="min-w-0 flex flex-col gap-0.5">
                          <div className="font-sans text-muted-foreground truncate">
                            {isVi ? "Rủi ro tại SL" : "Risk at SL"}
                          </div>
                          <div
                            className={cn(
                              "font-mono text-micro sm:text-xs tabular-nums font-semibold truncate",
                              riskAtSl >= 0 ? "text-bull/90" : "text-bear/90",
                            )}
                          >
                            {formatEstimatedPnlUsd(riskAtSl)}
                            {riskAtSlPct !== null && (
                              <span className="text-muted-foreground font-normal"> ({riskAtSlPct.toFixed(2)}%)</span>
                            )}
                          </div>
                        </div>
                      )}
                      {(() => {
                        const demoMetrics = isProbe
                          ? {
                              lev: 500,
                              marginUsd: 59.96,
                              liqPrice: "2028.75",
                              stopoutPct: 50,
                              swap: 0,
                              feesNet: -0.6,
                            }
                          : resolveVenueMetrics(pos);
                        const soPct = demoMetrics?.stopoutPct ?? (exness ? 0 : 50);
                        return (
                          <>
                            {demoMetrics && (
                              <>
                                <div className="min-w-0 flex flex-col gap-0.5">
                                  <div className="font-sans text-muted-foreground truncate">
                                    {isVi ? "Ký quỹ" : "Margin"}
                                  </div>
                                  <div className="font-mono text-xs tabular-nums font-semibold text-foreground truncate">
                                    ${demoMetrics.marginUsd.toFixed(2)}{" "}
                                    <span className="text-muted-foreground font-normal">
                                      1:{demoMetrics.lev}
                                    </span>
                                  </div>
                                </div>
                                <div className="min-w-0 flex flex-col gap-0.5">
                                  <div className="font-sans text-muted-foreground truncate">
                                    {isVi ? "Thanh lý" : "Est. Liq."}
                                  </div>
                                  <div
                                    className={cn(
                                      "font-mono text-xs tabular-nums font-semibold truncate",
                                      demoMetrics.liqPrice ? "text-bear" : "text-muted-foreground/50",
                                    )}
                                    title={
                                      demoMetrics.liqPrice
                                        ? isVi
                                          ? `Mức giá ước tính khi mức ký quỹ chạm ${soPct}% (Stop-Out)`
                                          : `Estimated counterparty price at ${soPct}% Stop-Out`
                                        : isVi
                                          ? "Vốn hiện tại lớn hơn giá trị vị thế (chưa có mức thanh lý > 0)"
                                          : "Equity covers notional (no liquidation price above 0)"
                                    }
                                  >
                                    {demoMetrics.liqPrice ?? "—"}
                                  </div>
                                </div>
                                <div className="min-w-0 flex flex-col gap-0.5">
                                  <div className="font-sans text-muted-foreground truncate">
                                    {isVi ? "Swap / Phí" : "Swap / Fees"}
                                  </div>
                                  <div className="font-mono text-xs tabular-nums font-semibold text-foreground truncate">
                                    <span className="text-muted-foreground font-normal">
                                      {demoMetrics.swap >= 0 ? "+" : "-"}${Math.abs(demoMetrics.swap).toFixed(2)}
                                    </span>
                                    {" / "}
                                    <span
                                      className={
                                        demoMetrics.feesNet < 0
                                          ? "text-bear/90"
                                          : demoMetrics.feesNet > 0
                                            ? "text-bull/90"
                                            : "text-muted-foreground"
                                      }
                                    >
                                      {demoMetrics.feesNet >= 0 ? "+" : "-"}${Math.abs(demoMetrics.feesNet).toFixed(2)}
                                    </span>
                                  </div>
                                </div>
                              </>
                            )}
                            <div
                              className="min-w-0 flex flex-col gap-0.5"
                              title={`${m.openTime}: ${openedFull}`}
                            >
                              <div className="font-sans text-muted-foreground truncate">
                                {isVi ? "Mở lúc" : "Opened"}
                              </div>
                              <div className="font-mono text-micro sm:text-xs tabular-nums font-semibold text-foreground truncate">
                                {openedShort}
                              </div>
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Mobile Action Footer (below metrics so symbol, PnL, and price ladder read first) */}
                  {isProbe ? (
                    <div className="sm:hidden border-t border-border/60 px-2.5 py-1.5">
                      <span className="flex w-full items-center gap-2">
                        <span className="flex-1 inline-flex h-8 items-center justify-center rounded-lg border border-border/70 text-xs font-medium">
                          TP/SL
                        </span>
                        <span className="flex-1 inline-flex h-8 items-center justify-center rounded-lg border border-bear/35 bg-bear/10 text-xs font-semibold text-bear">
                          {isVi ? "Đóng" : "Close"}
                        </span>
                      </span>
                    </div>
                  ) : isExiting ? (
                    <div className="sm:hidden border-t border-border/60 px-2.5 py-1.5 flex justify-end">
                      <span
                        aria-hidden="true"
                        className="order-ticket-exit-stamp inline-flex h-7 items-center rounded-md px-2.5 font-mono text-micro font-semibold uppercase tracking-wide"
                      >
                        {isVi ? "Đã đóng" : "Closed"}
                      </span>
                    </div>
                  ) : demo ? (
                    <div className="sm:hidden border-t border-border/60 px-2.5 py-1.5">
                      <DemoClose id={pos.ticket} vi={isVi} />
                    </div>
                  ) : exness ? (
                    <div className="sm:hidden border-t border-border/60 px-2.5 py-1.5">
                      <ExnessClose position={pos} vi={isVi} />
                    </div>
                  ) : null}
                  {!isProbe && !isExiting && canManageProprPositions && proprAccountId && matchedProprPos && (
                    <div className="sm:hidden border-t border-border/60 px-2.5 py-1.5">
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
                    </div>
                  )}
                </article>
              );

              if (isProbe) return cardElement;

              return (
                <div
                  key={`${keyPrefix}-slot-${getPositionKey(pos)}`}
                  data-slot="order-ticket-slot"
                  data-order-phase={phase !== "idle" ? phase : undefined}
                  data-order-tone={phase === "entering" ? enterTone : undefined}
                  data-order-exit-tone={phase === "exiting" ? exitTone : undefined}
                  style={
                    phase !== "idle" && delayMs > 0
                      ? ({ "--ticket-delay": `${delayMs}ms` } as React.CSSProperties)
                      : undefined
                  }
                  aria-hidden={isExiting || undefined}
                  inert={isExiting || undefined}
                  className="order-ticket-slot"
                >
                  <div className="order-ticket-slot-inner">{cardElement}</div>
                </div>
              );
            };

            const probePosition: Mt5Position = {
              ticket: 1,
              symbol: "XAUUSD",
              type: "BUY",
              volume: 0.1,
              openPrice: 2998,
              currentPrice: 3000,
              sl: 2990,
              tp: 3015,
              profit: 20,
              swap: 0,
              commission: -0.6,
              openTime: "2026-12-28 13:51",
            };

            return (
              <div className="relative flex flex-1 min-h-0 flex-col overflow-hidden">
                <div
                  data-dock-probe="true"
                  aria-hidden="true"
                  inert={true}
                  className={cn(
                    "pointer-events-none invisible absolute inset-x-0 top-0 -z-10 p-1.5",
                    hasMultipleDeckPositions && "overflow-y-auto sm:[scrollbar-gutter:stable]",
                  )}
                >
                  {renderPositionSpectrumCard(probePosition, 0, "p")}
                </div>
                <DockViewTransition viewKey={effectiveViewMode}>
                  {effectiveViewMode === "deck" ? (
                    <div
                      data-slot="positions-execution-deck"
                      className="relative flex flex-1 min-h-0 flex-col overflow-hidden md:[container:positions/size]"
                    >
                      {animatedPositions.entries.length === 0 ? (
                        <TerminalEmptyPositions
                          hasFilter={effectiveSearchTerm.trim().length > 0}
                          emptyText={m.noPositions}
                          isVi={isVi}
                        />
                      ) : (
                        <div
                          ref={deckScrollRef}
                          role="region"
                          aria-label={m.openPositionsTitle}
                          tabIndex={hasMultipleDeckPositions ? 0 : -1}
                          onKeyDown={handleDeckKeyDown}
                          className={cn(
                            "flex-1 min-h-0 overscroll-contain p-1.5",
                            hasMultipleDeckPositions
                              ? "overflow-y-auto snap-y snap-mandatory scroll-pt-1.5 scrollbar-thin sm:[scrollbar-gutter:stable]"
                              : "overflow-y-hidden",
                          )}
                        >
                          <div className="flex flex-col">
                            {animatedPositions.entries.map((entry, idx) =>
                              renderPositionSpectrumCard(
                                entry.item,
                                idx,
                                "d",
                                entry.phase,
                                entry.delayMs,
                              ),
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    /* Table and expandable summaries share the available dock width. */
                    <TradingTable
                      variant="terminal"
                      stickyHeader
                      flushPadding
                      maxHeight="100%"
                      scrollLabel={m.openPositionsTitle}
                      compact={{ fields: ["symbol", "profit"], below: 900, isVi, fitContent: true, summaryFields: ["type", "priceLadder"] }}
                      data={renderedPositions}
                      columns={columns}
                      rowKey={(p, idx) => (p.ticket ? `t-${p.ticket}` : `pos-${idx}`)}
                      getRowMeta={getPositionRowMeta}
                      onRowClick={onSelectSymbol ? (p) => onSelectSymbol(p.symbol) : undefined}
                      emptyText={m.noPositions}
                      className="@max-[72rem]/positions:[&_th]:whitespace-normal @max-[72rem]/positions:[&_th>button]:whitespace-normal [&_td]:px-2 [&_th]:px-2 [&_th>button]:px-2"
                      containerClassName="@container/positions flex flex-1 min-h-0 border-0 rounded-none bg-transparent"
                    />
                  )}
                </DockViewTransition>
              </div>
            );
          })()}
        </div>
      </div>
    );
  }

  /* Portfolio / MT5 Dashboard Card Variant — PanelUI Frame + KPI + Complementary Analytical Row */
  const totalRiskAtSl = (() => {
    let sum = 0;
    let count = 0;
    for (const p of positions) {
      if (p.sl <= 0) continue;
      const { estSlPnl } = computeEstimatedSlTpPnl(p);
      if (estSlPnl !== null) {
        sum += estSlPnl;
        count++;
      }
    }
    return count > 0 ? sum : null;
  })();

  const totalMarginUsed = (() => {
    if (isPropr) {
      let sum = 0;
      for (const p of positions) {
        const matched = proprMatchByTicket.get(p.ticket);
        sum += matched ? toFiniteNumber(matched.marginUsed, 0) : 0;
      }
      if (sum > 0) return sum;
    }
    return account && Number.isFinite(account.margin) && account.margin > 0 ? account.margin : 0;
  })();

  const marginUsedPct =
    equityBase && totalMarginUsed > 0 ? Math.min(100, (totalMarginUsed / equityBase) * 100) : 0;
  const freeMarginVal =
    account && Number.isFinite(account.freeMargin) && account.freeMargin > 0
      ? account.freeMargin
      : equityBase
        ? Math.max(0, equityBase - totalMarginUsed)
        : 0;
  const floatingPct = equityBase ? (totalProfit / equityBase) * 100 : 0;
  const showComplementaryRow = sortedPositions.length > 0 && sortedPositions.length < 6;
  const positionWord = isVi
    ? "vị thế"
    : positions.length === 1
      ? "position"
      : "positions";

  const exposureRows = positions.map((p) => {
    const matched = proprMatchByTicket.get(p.ticket);
    const val = isPropr
      ? resolveProprPositionValue({
          quantity: p.volume,
          markPrice: p.currentPrice,
          entryPrice: p.openPrice,
          fallbackNotional: matched?.notionalValue,
        })
      : p.volume;
    return { pos: p, val };
  });
  const totalExposureUnit = exposureRows.reduce((acc, item) => acc + item.val, 0) || 1;

  return (
    <div
      className={cn(
        "flex flex-col gap-3 min-w-0 lg:overflow-y-auto scrollbar-thin pb-1",
        className,
      )}
    >
      {/* 4-Cell Executive Positions KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 shrink-0 [&_[data-slot=frame-title]]:whitespace-normal">
        <StatBandCard
          compact
          title={isVi ? "Quy mô đang mở" : "Open Exposure"}
          action={`${positions.length} ${positionWord}`}
          label={isPropr ? (isVi ? "Giá trị vị thế" : "Position Value") : m.totalLots}
          value={
            isPropr ? (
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
            ) : (
              <span className="font-mono tabular-nums">
                {totalVolume.toFixed(2)}{" "}
                <span className="text-sm font-sans font-medium text-muted-foreground">
                  {volumeSummary.unitLabel || "Lots"}
                </span>
              </span>
            )
          }
          footer={
            <>
              <span>{isVi ? "Số vị thế mở" : "Active Tickets"}</span>
              <span className="font-mono font-semibold text-foreground tabular-nums">
                {positions.length}
              </span>
            </>
          }
        />

        <StatBandCard
          compact
          title={isVi ? "Lợi nhuận tạm tính" : "Floating Profit"}
          action={<Kpi.Trend value={floatingPct} variant="badge" />}
          label={isVi ? "Lãi lỗ chưa chốt" : "Unrealized Return"}
          value={<PnlDisplay value={totalProfit} size="md" showIcon={false} animated />}
          valueClassName={totalProfit > 0 ? "text-bull" : totalProfit < 0 ? "text-bear" : "text-foreground"}
          footer={
            <>
              <span>{isVi ? "So với tài sản ròng" : "Share of Equity"}</span>
              <span className="font-mono font-semibold text-foreground">
                {equityBase ? `${floatingPct >= 0 ? "+" : ""}${floatingPct.toFixed(2)}%` : "—"}
              </span>
            </>
          }
        />

        <StatBandCard
          compact
          title={isVi ? "Rủi ro tại cắt lỗ" : "Risk at Stop Loss"}
          action={
            <Badge
              variant={totalRiskAtSl === null ? "secondary" : totalRiskAtSl < 0 ? "warning" : "success"}
              size="sm"
            >
              {totalRiskAtSl === null
                ? isVi
                  ? "Chưa đặt"
                  : "Not set"
                : equityBase
                  ? `${((Math.abs(totalRiskAtSl) / equityBase) * 100).toFixed(2)}%`
                  : "—"}
            </Badge>
          }
          label={isVi ? "Ước tính khi chạm cắt lỗ" : "Estimated at Stop Loss"}
          value={totalRiskAtSl !== null ? formatEstimatedPnlUsd(totalRiskAtSl) : "—"}
          valueClassName={
            totalRiskAtSl === null
              ? "text-muted-foreground"
              : totalRiskAtSl >= 0
                ? "text-bull"
                : "text-bear"
          }
          footer={
            <>
              <span>{isVi ? "Số lệnh có cắt lỗ" : "Protected Positions"}</span>
              <span className="font-mono font-semibold text-foreground">
                {positions.filter((p) => p.sl > 0).length}/{positions.length}
              </span>
            </>
          }
        />

        <StatBandCard
          compact
          title={isVi ? "Ký quỹ sử dụng" : "Margin Used"}
          action={account?.leverage ? `1:${account.leverage}` : undefined}
          label={isVi ? "Đang khóa ký quỹ" : "Locked Margin"}
          value={
            <RollingNumber
              value={totalMarginUsed}
              format={{
                style: "currency",
                currency: "USD",
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              }}
              duration={260}
            />
          }
          footer={
            <>
              <span>{isVi ? "Ký quỹ trống" : "Free Margin"}</span>
              <span className="font-mono font-semibold text-foreground">
                ${freeMarginVal.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </>
          }
        >
          <Progress
            size="xs"
            value={marginUsedPct}
            color={marginUsedPct > 70 ? "destructive" : marginUsedPct > 40 ? "warning" : "info"}
            aria-label={isVi ? "Tỷ lệ ký quỹ sử dụng" : "Margin utilization"}
          />
        </StatBandCard>
      </div>

      {/* Primary Open Positions Table — self-sizing height (no empty white box) */}
      <Frame variant="band" className="min-w-0 shrink-0">
        <Frame.Header className="!flex flex-wrap items-center justify-between gap-2.5 px-3 py-2">
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            <LayersIcon className="size-4 shrink-0" />
            <Frame.Title className="text-sm font-semibold text-foreground">
              {m.openPositionsTitle}
            </Frame.Title>
            <Badge variant="secondary" size="sm" className="font-mono tabular-nums">
              {positions.length}
            </Badge>
            <span className="text-micro text-muted-foreground hidden sm:inline">
              {positions.length} {positionWord}
              {isPropr && positions.length > 0
                ? ` · ${isVi ? "Tổng giá trị" : "Total Value"} $${totalPositionValue.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                : ""}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <Input.Group className="flex-1 min-w-[160px] sm:flex-none sm:w-52">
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
                className="h-7 text-micro"
              />
            </Input.Group>
          </div>
        </Frame.Header>

        <Frame.Panel className="p-0 overflow-hidden">
          <TradingTable
            variant="surface"
            flushPadding
            className="[&_td]:px-2 [&_th:not(:has(button))]:px-2 [&_th>button]:px-2 @max-[72rem]/positions:[&_th]:whitespace-normal @max-[72rem]/positions:[&_th>button]:whitespace-normal"
            stickyHeader={positions.length > 5}
            maxHeight={positions.length > 5 ? "420px" : undefined}
            scrollLabel={m.openPositionsTitle}
            compact={{ fields: ["symbol", "profit"], below: 900, isVi, fitContent: true, summaryFields: ["type", "priceLadder"] }}
            data={renderedPositions}
            columns={columns}
            rowKey={(p, idx) =>
              p.ticket ? `ticket-${p.ticket}` : `pos-${idx}`
            }
            getRowMeta={getPositionRowMeta}
            emptyText={
              effectiveSearchTerm.trim().length > 0
                ? m.noPositions
                : isVi
                  ? "Hiện chưa có vị thế đang mở. Quay lại biểu đồ Terminal để đặt hoặc theo dõi lệnh."
                  : "No open positions right now. Return to the Terminal chart to place or monitor trades."
            }
            containerClassName="@container/positions border-0 rounded-none bg-transparent"
          />
        </Frame.Panel>
      </Frame>

      {/* Complementary 2-Column Analytical Row when few positions are open */}
      {showComplementaryRow && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-stretch min-w-0 shrink-0">
          <Frame variant="band" className="xl:col-span-7 min-w-0 flex flex-col">
            <Frame.Header className="px-3.5 py-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <ScaleIcon className="size-4 shrink-0" />
                <Frame.Title className="text-sm font-semibold text-foreground">
                  {isVi ? "Thang giá và Mục tiêu Rủi ro" : "Price Targets and Risk Ladder"}
                </Frame.Title>
              </div>
              <Frame.Action className="text-micro font-mono">
                {sortedPositions.length} {positionWord}
              </Frame.Action>
            </Frame.Header>

            <Frame.Panel className="p-3 flex flex-col gap-3">
              {sortedPositions.map((pos, idx) => {
                const dec = precision(pos, pos.currentPrice);
                const delta = getSignedPriceDelta(pos);
                const ptsLabel = isVi ? "điểm" : "points";
                return (
                  <div
                    key={`ladder-${pos.ticket || idx}-${idx}`}
                    className="rounded-xl border border-border/60 bg-muted/20 p-3 flex flex-col gap-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold text-foreground">
                          {formatDemoSymbol(pos.symbol)}
                        </span>
                        <DirectionBadge type={pos.type} size="sm" />
                        <span className="font-mono text-micro text-muted-foreground">
                          #{pos.ticket}
                        </span>
                      </div>
                      <PnlDisplay
                        value={pos.profit}
                        percent={equityBase ? (pos.profit / equityBase) * 100 : null}
                        size="sm"
                      />
                    </div>
                    <PositionRangeCorridor
                      position={pos}
                      decimals={dec}
                      locale={locale}
                      showEstimatedPnl={isPropr}
                      layout="pro"
                      headerLead={
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums">
                          <span className="font-sans text-muted-foreground">
                            {isVi ? "Giá vào" : "Entry"}
                          </span>
                          <span className="font-medium text-foreground">
                            {pos.openPrice.toFixed(dec)}
                          </span>
                          <ArrowRightIcon className="size-3 text-muted-foreground/70" aria-hidden="true" />
                          <span className="font-bold text-foreground">
                            {pos.currentPrice.toFixed(dec)}
                          </span>
                          <span className={cn("font-medium", delta > 0 ? "text-bull" : delta < 0 ? "text-bear" : "text-muted-foreground")}>
                            ({delta >= 0 ? "+" : ""}
                            {delta.toFixed(dec)} {ptsLabel})
                          </span>
                        </span>
                      }
                    />
                  </div>
                );
              })}
            </Frame.Panel>
          </Frame>

          <Frame variant="band" className="xl:col-span-5 min-w-0 flex flex-col">
            <Frame.Header className="px-3.5 py-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <ShieldCheckIcon className="size-4 shrink-0" />
                <Frame.Title className="text-sm font-semibold text-foreground">
                  {isVi ? "Phân bổ & Ký quỹ" : "Exposure and Margin Usage"}
                </Frame.Title>
              </div>
              <Frame.Action className="text-micro font-mono tabular-nums">
                {marginUsedPct.toFixed(1)}% {isVi ? "đã dùng" : "used"}
              </Frame.Action>
            </Frame.Header>

            <Frame.Panel className="p-3.5 flex flex-col justify-between gap-4 flex-1">
              <div className="space-y-2.5">
                <div className="text-micro font-medium text-muted-foreground">
                  {isVi ? "Tỷ trọng theo từng mã" : "Concentration by Instrument"}
                </div>
                {exposureRows.map(({ pos, val }) => {
                  const sharePct = Math.min(100, (val / totalExposureUnit) * 100);
                  return (
                    <div key={`exp-${pos.ticket}-${pos.symbol}`} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs font-mono tabular-nums">
                        <span className="font-semibold text-foreground">
                          {formatDemoSymbol(pos.symbol)}{" "}
                          <span className="font-sans font-normal text-muted-foreground">
                            ({pos.type === "BUY" ? (isVi ? "Mua" : "Buy") : (isVi ? "Bán" : "Sell")})
                          </span>
                        </span>
                        <span className="text-muted-foreground">
                          {isPropr
                            ? `$${val.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                            : `${pos.volume.toFixed(2)} ${isVi ? "lô" : "lots"}`}{" "}
                          · {sharePct.toFixed(1)}%
                        </span>
                      </div>
                      <Progress
                        size="sm"
                        value={sharePct}
                        color={pos.type === "BUY" ? "success" : "destructive"}
                        aria-label={`${pos.symbol} exposure`}
                      />
                    </div>
                  );
                })}
              </div>

              <div className="space-y-2 border-t border-border/60 pt-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">
                    {isVi ? "Tài sản ròng" : "Account Equity"}
                  </span>
                  <span className="font-mono font-semibold text-foreground tabular-nums">
                    {equityBase ? `$${equityBase.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">
                    {isVi ? "Ký quỹ đang khóa" : "Margin Used"}
                  </span>
                  <span className="font-mono font-semibold text-foreground tabular-nums">
                    ${totalMarginUsed.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">
                    {isVi ? "Ký quỹ khả dụng" : "Free Margin"}
                  </span>
                  <span className="font-mono font-semibold text-bull tabular-nums">
                    ${freeMarginVal.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
                <Progress
                  size="sm"
                  value={marginUsedPct}
                  color={marginUsedPct > 70 ? "destructive" : marginUsedPct > 40 ? "warning" : "info"}
                  aria-label={isVi ? "Tỷ lệ ký quỹ đang dùng" : "Margin utilization"}
                />
              </div>
            </Frame.Panel>
          </Frame>
        </div>
      )}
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
  const [partialOpen, setPartialOpen] = useState(false);
  if (!demo) return null;
  const snap = demo.snapshot;
  const pos = snap?.account.positions.find((p) => p.id === id);
  const spec = pos ? demoSpecFor(snap, pos.symbol) : null;
  const mark = snap?.marks?.[id];
  const isLive = Boolean(mark?.live ?? snap?.live);
  const canAct = !demo.pending && !demo.offline && isLive;

  const breakEven = pos && spec ? demoBreakEvenTicks(spec, pos) : null;
  const canBreakEven = canAct && pos && mark && spec &&
    canSetDemoBreakEven(pos, breakEven, mark.exit, spec.distance);
  const decimals = spec?.digits ?? pos?.digits ?? demoDigits(pos?.symbol ?? "");
  const canPartial = Boolean(canAct && pos && spec && pos.size >= spec.min * 2);
  const partialSizes = (pct: number) => {
    if (!pos || !spec) return 0;
    const raw = Math.floor((pos.size * pct) / 100);
    const stepped = spec.min + Math.floor((raw - spec.min) / spec.step) * spec.step;
    if (stepped < spec.min || pos.size - stepped < spec.min) return 0;
    return stepped;
  };

  return (
    <span className="inline-flex items-center gap-0.5" onClick={(event) => event.stopPropagation()}>
      <EditDemoOrder vi={vi} id={id} />
      <ActionIcon
        label={vi ? "Hòa vốn" : "Break-even"}
        tone="protect"
        disabled={!canBreakEven}
        hint={pos?.be_swap != null && !canBreakEven
          ? vi ? "Đang tự điều chỉnh SL theo swap" : "Auto-adjusting SL for swap"
          : canBreakEven
          ? `SL → ${(breakEven / 10 ** decimals).toFixed(decimals)} · ${vi ? "Đã tính phí và swap" : "Includes fees and swap"}`
          : vi ? "Chưa đủ khoảng cách hoặc SL đã tốt hơn" : "Too close to market or already protected"}
        onClick={(event) => {
          event.stopPropagation();
          if (!canBreakEven) return;
          void demo.send({
            action: "modify",
            id,
            limit: null,
            sl: breakEven,
            tp: pos.tp,
          });
        }}
      >
        <ShieldCheckIcon />
      </ActionIcon>
      <Popover open={partialOpen} onOpenChange={setPartialOpen}>
        <PopoverTrigger
          render={
            <ActionIcon
              tone="reduce"
              disabled={!canPartial}
              label={vi ? "Đóng một phần" : "Partial close"}
            />
          }
        >
          <ScissorsIcon />
        </PopoverTrigger>
        <PopoverContent
          align="end"
          className="w-auto p-1.5 flex items-center gap-1"
          onClick={(event) => event.stopPropagation()}
        >
          {([25, 50, 75] as const).map((pct) => {
            const sz = partialSizes(pct);
            return (
              <Button
                key={pct}
                type="button"
                size="xs"
                variant="outline"
                disabled={!sz || !canAct}
                className="h-6 px-2 font-mono text-micro tabular-nums"
                onClick={() => {
                  if (!sz) return;
                  setPartialOpen(false);
                  void demo.send({ action: "partial_close", id, size: sz });
                }}
              >
                {pct}%
              </Button>
            );
          })}
        </PopoverContent>
      </Popover>
      <ActionIcon
        tone="close"
        label={vi ? "Đóng" : "Close"}
        hint={vi ? "Đóng toàn bộ vị thế" : "Close entire position"}
        disabled={!canAct}
        onClick={() => void demo.send({ action: "close", id })}
      >
        <CircleXIcon />
      </ActionIcon>
    </span>
  );
}

function ExnessClose({ position, vi }: { position: Mt5Position; vi: boolean }) {
  const exness = useExness();
  const [partialOpen, setPartialOpen] = useState(false);
  if (!exness) return null;
  const inst = position.symbol.toUpperCase();
  const cond =
    exness.snapshot?.positionConditions?.[inst] ??
    (exness.snapshot?.conditions?.instrument?.toUpperCase() === inst
      ? exness.snapshot.conditions
      : undefined);
  const step = Math.max(0.01, numOr(cond?.volumeStep, 0.01));
  const minVol = Math.max(0.01, numOr(cond?.volumeMin, 0.01));
  const maxVol = Math.max(minVol, numOr(cond?.volumeMax, 200));
  const volDigits = decimalPlaces(step);
  const canAct = !exness.pending && !exness.offline;
  const canPartial = canAct && position.volume >= minVol * 2;
  const partialVol = (pct: number) => snapVolume((position.volume * pct) / 100, step, minVol, maxVol);

  return (
    <span className="inline-flex items-center justify-end gap-1 whitespace-nowrap">
      <Popover open={partialOpen} onOpenChange={setPartialOpen}>
        <PopoverTrigger
          render={
            <ActionIcon
              tone="reduce"
              disabled={!canPartial}
              label={vi ? "Đóng một phần" : "Partial close"}
            />
          }
        >
          <ScissorsIcon />
        </PopoverTrigger>
        <PopoverContent
          align="end"
          className="w-auto p-1.5 flex items-center gap-1"
          onClick={(event) => event.stopPropagation()}
        >
          {([25, 50, 75] as const).map((pct) => {
            const vol = partialVol(pct);
            return (
              <Button
                key={pct}
                type="button"
                size="xs"
                variant="outline"
                disabled={vol <= 0 || !canAct}
                className="h-6 px-2 font-mono text-micro tabular-nums"
                onClick={() => {
                  if (vol <= 0) return;
                  setPartialOpen(false);
                  void exness.sendOrder({
                    action: "close_position",
                    position_id: String(position.ticket),
                    symbol: position.symbol,
                    volume: Number(vol.toFixed(volDigits)),
                  });
                }}
              >
                {pct}%
              </Button>
            );
          })}
        </PopoverContent>
      </Popover>
      <ActionIcon
        tone="close"
        label={vi ? "Đóng" : "Close"}
        hint={vi ? "Đóng toàn bộ vị thế" : "Close entire position"}
        disabled={!canAct}
        onClick={() =>
          void exness.sendOrder({
            action: "close_position",
            position_id: String(position.ticket),
            symbol: position.symbol,
          })
        }
      >
        <CircleXIcon />
      </ActionIcon>
    </span>
  );
}
