"use client";

import { EditDemoOrder } from "@/components/gate/demo-orders";
import { useDemo } from "@/lib/gate/use-demo";
import {
  contractCents,
  demoSpecFor,
  digits as demoDigits,
  estimateDemoLiqPrice,
  leverage as resolveDemoLeverage,
} from "@/lib/gate/demo";
import { useState, useMemo, useEffect, useRef, useCallback, memo } from "react";
import { SearchIcon, LayersIcon, ArrowRightIcon, ScissorsIcon } from "lucide-react";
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
import { Popover, PopoverContent, PopoverTrigger } from "@/components/panelui/popover";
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

export function resolveDeckStepScrollTop(params: {
  snapTops: number[];
  currentTop: number;
  maxScroll: number;
  direction: 1 | -1;
}): number | null {
  const { snapTops, currentTop, maxScroll, direction } = params;
  if (maxScroll <= 1 || snapTops.length < 2) return null;
  const clamped = snapTops.map((t) => Math.min(maxScroll, Math.max(0, t)));
  let currentIdx = 0;
  for (let i = 0; i < clamped.length; i++) {
    if (clamped[i] <= currentTop + 4) {
      currentIdx = i;
    } else {
      break;
    }
  }
  const targetIdx =
    direction > 0
      ? clamped.findIndex((t, i) => i > currentIdx && t > currentTop + 2)
      : (() => {
          for (let i = currentIdx; i >= 0; i--) {
            if (clamped[i] < currentTop - 2) return i;
          }
          return -1;
        })();
  if (targetIdx === -1) {
    return direction > 0 ? maxScroll : 0;
  }
  return clamped[targetIdx];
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
  const deckScrollRef = useRef<HTMLDivElement | null>(null);
  const deckWheelLockRef = useRef<{ until: number; lastDir: 1 | -1 | 0 }>({
    until: 0,
    lastDir: 0,
  });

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

  const hasMultipleDeckPositions = sortedPositions.length >= 2;

  const stepDeckScroll = useCallback((direction: 1 | -1): boolean => {
    const el = deckScrollRef.current;
    if (!el) return false;
    const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
    if (maxScroll <= 1) return false;
    const cards = Array.from(el.querySelectorAll<HTMLElement>('[data-slot="position-deck-row"]'));
    if (cards.length < 2) return false;
    const containerTop = el.getBoundingClientRect().top;
    const padTop = Number.parseFloat(getComputedStyle(el).paddingTop) || 0;
    const snapTops = cards.map((card) => card.getBoundingClientRect().top - containerTop + el.scrollTop - padTop);
    const nextTop = resolveDeckStepScrollTop({
      snapTops,
      currentTop: el.scrollTop,
      maxScroll,
      direction,
    });
    if (nextTop === null) return false;
    const reduced =
      typeof window !== "undefined" &&
      Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
    el.scrollTo({ top: nextTop, behavior: reduced ? "auto" : "smooth" });
    return true;
  }, []);

  useEffect(() => {
    if (variant !== "terminal" || effectiveViewMode !== "deck") return;
    const el = deckScrollRef.current;
    if (!el) return;
    if (!hasMultipleDeckPositions) {
      el.scrollTop = 0;
      deckWheelLockRef.current = { until: 0, lastDir: 0 };
      return;
    }
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
      if (maxScroll <= 1) return;
      const dy =
        e.deltaMode === 1
          ? e.deltaY * 16
          : e.deltaMode === 2
            ? e.deltaY * el.clientHeight
            : e.deltaY;
      if (Math.abs(dy) < 2) return;
      e.preventDefault();
      const direction: 1 | -1 = dy > 0 ? 1 : -1;
      const now = performance.now();
      const lock = deckWheelLockRef.current;
      if (now < lock.until && direction === lock.lastDir) return;
      lock.until = now + 260;
      lock.lastDir = direction;
      stepDeckScroll(direction);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", onWheel);
    };
  }, [variant, effectiveViewMode, hasMultipleDeckPositions, stepDeckScroll]);

  const handleDeckKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (!hasMultipleDeckPositions || e.target !== e.currentTarget) return;
      const el = deckScrollRef.current;
      if (!el) return;
      if (e.key === "ArrowDown" || e.key === "PageDown") {
        if (stepDeckScroll(1)) e.preventDefault();
      } else if (e.key === "ArrowUp" || e.key === "PageUp") {
        if (stepDeckScroll(-1)) e.preventDefault();
      } else if (e.key === "Home") {
        e.preventDefault();
        el.scrollTo({ top: 0, behavior: "smooth" });
      } else if (e.key === "End") {
        e.preventDefault();
        el.scrollTo({ top: Math.max(0, el.scrollHeight - el.clientHeight), behavior: "smooth" });
      }
    },
    [hasMultipleDeckPositions, stepDeckScroll],
  );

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
      swap: pos.swap,
      feesNet: pos.swap + pos.commission,
    };
  };

  const columns = useMemo<ColumnDef<Mt5Position>[]>(() => {
    const isTerminal = variant === "terminal";

    const baseCols: ColumnDef<Mt5Position>[] = [
      ...(!demo
        ? [
            {
              id: "ticket",
              header: m.ticket,
              accessorKey: "ticket" as const,
              sortable: true,
              cell: (pos: Mt5Position) => (
                <span className="font-mono text-muted-foreground text-micro tabular-nums">
                  #{pos.ticket}
                </span>
              ),
            },
          ]
        : []),
      {
        id: "symbol",
        header: m.symbol,
        accessorKey: "symbol",
        sortable: true,
        cell: (pos) => (
          <div className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
            {onSelectSymbol ? (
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
            )}
            {demo && (
              <span className="font-mono text-micro text-muted-foreground tabular-nums">
                #{pos.ticket}
              </span>
            )}
          </div>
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
        header: demo ? (isVi ? "Khối lg" : "Size") : isPropr ? (isVi ? "Khối lượng" : "Size") : m.volume,
        accessorKey: "volume",
        sortable: true,
        headerClassName: "whitespace-nowrap",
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
                        ? `${isVi ? "Ký quỹ" : "Margin"} $${margin.toFixed(2)}, ${lev}x`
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
                      <span className="text-micro text-muted-foreground">
                        {margin > 0 ? `${isVi ? "Ký quỹ" : "Margin"} $${margin.toFixed(2)}` : ""}
                        {margin > 0 && lev > 0 ? ", " : ""}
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
        header: demo ? (isVi ? "Vào" : "Entry") : m.openPrice,
        accessorKey: "openPrice",
        headerClassName: isTerminal ? "whitespace-nowrap" : "hidden sm:table-cell",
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
        header: demo ? (isVi ? "Giá TT" : "Mark") : m.currentPrice,
        accessorKey: "currentPrice",
        headerClassName: demo ? "whitespace-nowrap" : undefined,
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
      ...(demo
        ? [
            {
              id: "sltp",
              header: "SL / TP",
              headerClassName: "whitespace-nowrap",
              cell: (pos: Mt5Position) => {
                const dec = precision(pos, pos.openPrice);
                return (
                  <div className="inline-flex flex-col font-mono tabular-nums leading-tight text-micro whitespace-nowrap">
                    <span className="text-bear/85">
                      {pos.sl > 0 ? pos.sl.toFixed(dec) : "—"}
                    </span>
                    <span className="text-bull/85">
                      {pos.tp > 0 ? pos.tp.toFixed(dec) : "—"}
                    </span>
                  </div>
                );
              },
            } satisfies ColumnDef<Mt5Position>,
          ]
        : [
            {
              id: "sl",
              header: m.sl,
              accessorKey: "sl" as const,
              headerClassName: isTerminal ? undefined : "hidden md:table-cell",
              className: isTerminal ? undefined : "hidden md:table-cell",
              cell: (pos: Mt5Position) => {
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
              accessorKey: "tp" as const,
              headerClassName: isTerminal ? undefined : "hidden md:table-cell",
              className: isTerminal ? undefined : "hidden md:table-cell",
              cell: (pos: Mt5Position) => {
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
          ]),
    ];

    if (isTerminal && !demo) {
      baseCols.push({
        id: "corridor",
        header: isVi ? "SL / TP" : "Corridor",
        compactLayout: "full",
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
        compactLayout: "full",
        headerClassName: demo ? "hidden 2xl:table-cell whitespace-nowrap" : "whitespace-nowrap",
        className: demo ? "hidden 2xl:table-cell" : undefined,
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
        header: demo ? (isVi ? "Lãi/Lỗ" : "PnL") : m.floatingPnl,
        accessorKey: "profit",
        sortable: true,
        align: "right",
        headerClassName: "whitespace-nowrap",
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
          headerClassName: "whitespace-nowrap",
          cell: (pos) => {
            const dm = resolveDemoMetrics(pos);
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
          header: isVi ? "Thanh lý" : "Est. Liq.",
          headerClassName: "whitespace-nowrap",
          cell: (pos) => {
            const dm = resolveDemoMetrics(pos);
            return (
              <span
                className="font-mono text-micro tabular-nums text-bear whitespace-nowrap"
                title={isVi ? "Mức giá ước tính khi mức ký quỹ chạm 50% (Stop-Out)" : "Estimated counterparty price at 50% Stop-Out"}
              >
                {dm?.liqPrice ?? "—"}
              </span>
            );
          },
        },
        {
          id: "swapFees",
          header: isVi ? "Swap / Phí" : "Swap / Fees",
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
          header: isVi ? "Thao tác" : "Action",
          align: "right",
          compactLayout: "actions",
          headerClassName: "sticky right-0 z-30 bg-background border-l border-border/40 whitespace-nowrap",
          className: "sticky right-0 z-10 bg-background border-l border-border/40 whitespace-nowrap",
          cell: (pos) => <DemoClose id={pos.ticket} vi={isVi} />,
        },
      );
    }
    if (canManageProprPositions && proprAccountId) {
      baseCols.push({
        id: "actions",
        header: isVi ? "Thao tác" : "Actions",
        align: "right",
        compactLayout: "actions",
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
              stretch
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
                aria-label={m.searchPlaceholder}
                placeholder={m.searchPlaceholder}
                value={effectiveSearchTerm}
                onChange={(e) => setInternalSearchTerm(e.target.value)}
                className="h-6 w-36 sm:w-48 text-micro rounded-md border border-border/40 bg-background/50 pl-7 pr-2 text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-primary/50"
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
            ) => {
              const isProbe = keyPrefix === "p";
              const dec = precision(pos, pos.currentPrice);
              const isBuy = pos.type.toUpperCase() === "BUY";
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
              const ptsUnit = isVi ? "điểm" : "pts";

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

              return (
                <article
                  key={
                    isProbe
                      ? "p-pos-probe"
                      : pos.ticket
                        ? `${keyPrefix}-pos-${pos.ticket}-${idx}`
                        : `${keyPrefix}-pos-${idx}`
                  }
                  data-slot={isProbe ? undefined : "position-deck-row"}
                  data-dock-probe-card={isProbe ? "true" : undefined}
                  data-layout="two-tier"
                  onClick={!isProbe && onSelectSymbol ? () => onSelectSymbol(pos.symbol) : undefined}
                  className={cn(
                    "group relative shrink-0 overflow-hidden rounded-xl border border-border/70 bg-card/85 transition-[background-color,border-color] duration-150",
                    !isProbe && "snap-start snap-always",
                    !isProbe && onSelectSymbol && "cursor-pointer hover:border-border-strong hover:bg-card",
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
                          {pos.symbol}
                        </Button>
                      ) : (
                        <span className="font-mono text-sm font-bold tracking-tight text-foreground min-h-6 sm:min-h-0 inline-flex items-center">
                          {pos.symbol}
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
                      ) : demo ? (
                        <div className="hidden sm:block shrink-0">
                          <DemoClose id={pos.ticket} vi={isVi} />
                        </div>
                      ) : null}
                      {!isProbe && canManageProprPositions && proprAccountId && matchedProprPos && (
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

                  {/* Tier 2: R-Multiple Ruler Corridor (left, 2/3) | Exposure Matrix (right, 1/3) */}
                  <div className="grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-border/60">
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
                              swap: 0,
                              feesNet: -0.6,
                            }
                          : demo
                            ? resolveDemoMetrics(pos)
                            : null;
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
                                    className="font-mono text-xs tabular-nums font-semibold text-bear truncate"
                                    title={
                                      demoMetrics.liqPrice
                                        ? isVi
                                          ? "Mức giá ước tính khi mức ký quỹ chạm 50% (Stop-Out)"
                                          : "Estimated counterparty price at 50% Stop-Out"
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
                  ) : demo ? (
                    <div className="sm:hidden border-t border-border/60 px-2.5 py-1.5">
                      <DemoClose id={pos.ticket} vi={isVi} />
                    </div>
                  ) : null}
                  {!isProbe && canManageProprPositions && proprAccountId && matchedProprPos && (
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
                        stretch
                        short
                        onUpdated={onRefreshPropr}
                      />
                    </div>
                  )}
                </article>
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
                      {sortedPositions.length === 0 ? (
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
                          <div className="flex flex-col gap-2">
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
                      compact={{ fields: ["symbol", "profit"], below: 760, isVi }}
                      data={sortedPositions}
                      columns={columns}
                      rowKey={(p, idx) => (p.ticket ? `t-${p.ticket}-${idx}` : `pos-${idx}`)}
                      onRowClick={onSelectSymbol ? (p) => onSelectSymbol(p.symbol) : undefined}
                      emptyText={m.noPositions}
                      containerClassName="flex flex-1 min-h-0 border-0 rounded-none bg-transparent"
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
              className="bg-muted/50 border border-border h-8 w-full sm:w-52 rounded-xl pl-8 pr-3 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
          compact={{ fields: ["symbol", "profit"], below: 760, isVi }}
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
  const [partialOpen, setPartialOpen] = useState(false);
  if (!demo) return null;
  const snap = demo.snapshot;
  const pos = snap?.account.positions.find((p) => p.id === id);
  const spec = pos ? demoSpecFor(snap, pos.symbol) : null;
  const mark = snap?.marks?.[id];
  const isLive = Boolean(mark?.live ?? snap?.live);
  const canAct = !demo.pending && !demo.offline && isLive;

  const isBuy = pos?.side === "buy";
  const minDist = Math.max(1, spec?.distance ?? 1);
  const canBreakEven = Boolean(
    canAct &&
      pos &&
      mark &&
      pos.sl !== pos.entry &&
      (mark.exit - pos.entry) * (isBuy ? 1 : -1) >= minDist,
  );
  const canPartial = Boolean(canAct && pos && spec && pos.size >= spec.min * 2);
  const partialSizes = (pct: number) => {
    if (!pos || !spec) return 0;
    const raw = Math.floor((pos.size * pct) / 100);
    const stepped = spec.min + Math.floor((raw - spec.min) / spec.step) * spec.step;
    if (stepped < spec.min || pos.size - stepped < spec.min) return 0;
    return stepped;
  };

  return (
    <span className="inline-flex items-center gap-1">
      <EditDemoOrder vi={vi} id={id} />
      <Button
        type="button"
        variant="outline"
        size="xs"
        disabled={!canBreakEven}
        title={
          canBreakEven
            ? vi
              ? "Dời SL về hoà vốn (Entry)"
              : "Move SL to Break-even (Entry)"
            : vi
              ? "Chỉ khả dụng khi lệnh đang lãi đủ khoảng cách"
              : "Available once trade is in profit past min distance"
        }
        className="h-6 px-1.5 font-mono text-micro font-semibold border-border/70 text-muted-foreground hover:not-disabled:text-foreground"
        onClick={(event) => {
          event.stopPropagation();
          if (!pos) return;
          void demo.send({
            action: "modify",
            id,
            limit: null,
            sl: pos.entry,
            tp: pos.tp,
          });
        }}
      >
        BE
      </Button>
      {canPartial && (
        <Popover open={partialOpen} onOpenChange={setPartialOpen}>
          <PopoverTrigger
            render={
              <Button
                type="button"
                variant="outline"
                size="icon-xs"
                disabled={!canPartial}
                aria-label={vi ? "Đóng 1 phần" : "Partial close"}
                title={vi ? "Đóng 1 phần" : "Partial close"}
                onClick={(event) => event.stopPropagation()}
                className="size-6 border-border/70 text-muted-foreground hover:not-disabled:text-foreground"
              />
            }
          >
            <ScissorsIcon className="size-3" />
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
      )}
      <Button
        type="button"
        variant="outline"
        size="xs"
        disabled={!canAct}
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
