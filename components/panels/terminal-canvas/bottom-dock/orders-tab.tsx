"use client";

import { useCallback, useMemo } from "react";
import { ListOrderedIcon, Trash2Icon } from "lucide-react";
import type { Mt5Position } from "@/lib/mt5/types";
import type { ProprOrder } from "@/lib/propr/types";
import { resolveProprPositionValue, toFiniteNumber } from "@/lib/propr/metrics";
import { toChartermDisplaySymbol } from "@/lib/propr/mt5-adapter";
import { resolveProprAsset } from "@/lib/propr/symbol-map";
import { formatProprQuantity } from "@/lib/propr/volume-unit";
import { formatToLocalDateTime } from "@/lib/telegram/formatters";
import type { PositionsViewMode } from "@/components/mt5/open-positions-table";
import {
  computeEstimatedSlTpPnl,
  formatEstimatedPnlUsd,
} from "@/components/trading/position-range-corridor";
import { DirectionBadge, VolumeDisplay } from "@/components/trading/trading-atoms";
import { Alert } from "@/components/panelui/alert";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { TradingTable, type ColumnDef } from "@/components/trading/trading-table";
import { cn } from "@/lib/utils";
import { DockViewTransition } from "../dock-view-transition";
import { useDeckStepScroll } from "./use-deck-step-scroll";
import {
  useAnimatedOrderList,
  type OrderMotionPhase,
} from "@/hooks/use-animated-order-list";

function formatOrderKindLabel(rawType: string, isVi: boolean): string {
  const t = String(rawType || "").toLowerCase();
  if (t === "limit") return isVi ? "Lệnh Limit" : "Limit Order";
  if (t === "market") return isVi ? "Lệnh Thị trường" : "Market Order";
  if (t === "stop_market") return isVi ? "Cắt lỗ Thị trường" : "Stop Loss Market";
  if (t === "stop_limit") return isVi ? "Cắt lỗ Limit" : "Stop Loss Limit";
  if (t === "take_profit_market") return isVi ? "Chốt lời Thị trường" : "Take Profit Market";
  if (t === "take_profit_limit") return isVi ? "Chốt lời Limit" : "Take Profit Limit";
  return rawType;
}

function formatTimeInForceLabel(tif: string | undefined, isVi: boolean): string {
  const norm = String(tif || "").toUpperCase();
  if (norm === "GTC") return isVi ? "Hiệu lực: Đến khi hủy (GTC)" : "Good Till Cancel (GTC)";
  if (norm === "IOC") return isVi ? "Hiệu lực: Khớp ngay hoặc hủy (IOC)" : "Immediate or Cancel (IOC)";
  if (norm === "FOK") return isVi ? "Hiệu lực: Khớp toàn bộ (FOK)" : "Fill or Kill (FOK)";
  if (norm === "GTX") return isVi ? "Hiệu lực: Chỉ tạo thanh khoản (GTX)" : "Post Only (GTX)";
  return norm || "—";
}

export interface OrdersTabProps {
  isVi: boolean;
  positions: Mt5Position[];
  filteredOpenOrders: ProprOrder[];
  proprMarks?: Record<string, number>;
  proprAccountId?: string | null;
  serverOffsetHours?: number;
  viewMode: PositionsViewMode;
  cancellingOrderId: string | null;
  orderCancelError: string | null;
  onCancelOrder: (orderId: string) => Promise<void>;
  onSelectSymbol: (symbol: string) => void;
  orderCardClassName: string;
  disableInnerScroll?: boolean;
}

export function OrdersTab({
  isVi,
  positions,
  filteredOpenOrders,
  proprMarks,
  proprAccountId,
  serverOffsetHours,
  viewMode,
  cancellingOrderId,
  orderCancelError,
  onCancelOrder,
  onSelectSymbol,
  orderCardClassName,
  disableInnerScroll = false,
}: OrdersTabProps) {
  const getOrderKey = useCallback((ord: ProprOrder) => ord.orderId, []);
  const animatedOrders = useAnimatedOrderList({
    items: filteredOpenOrders,
    getKey: getOrderKey,
    resetKey: viewMode,
    enterMs: 680,
    exitMs: 460,
  });
  const renderedOrders = useMemo(
    () => animatedOrders.entries.map((e) => e.item),
    [animatedOrders.entries],
  );
  const getOrderRowMeta = useCallback(
    (ord: ProprOrder) => {
      const entry = animatedOrders.metaByKey.get(getOrderKey(ord));
      if (!entry || entry.phase === "idle") return undefined;
      return {
        phase: entry.phase,
        tone: "pending" as const,
        exitTone: "neutral" as const,
        delayMs: entry.delayMs,
      };
    },
    [animatedOrders.metaByKey, getOrderKey],
  );
  const {
    scrollRef: deckScrollRef,
    isMulti: hasMultipleDeckOrders,
    onKeyDown: handleDeckKeyDown,
  } = useDeckStepScroll({
    enabled: viewMode === "deck" && !disableInnerScroll,
    itemSelector: '[data-slot="order-deck-row"]',
    itemCount: animatedOrders.entries.length,
  });

  const openOrderColumns = useMemo<ColumnDef<ProprOrder>[]>(
    () => [
      {
        id: "symbol",
        header: "Symbol",
        accessorKey: "asset",
        sortable: true,
        cell: (ord) => {
          const displaySym = toChartermDisplaySymbol(ord.asset, ord.base);
          return (
            <div className="font-mono font-semibold whitespace-nowrap">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectSymbol(displaySym);
                }}
                className="hover:text-primary transition-colors cursor-pointer"
              >
                {displaySym}
              </button>
              <span className="ml-1.5 text-micro font-normal text-muted-foreground">
                {ord.base}
              </span>
            </div>
          );
        },
      },
      {
        id: "side",
        header: "Side / Type",
        accessorKey: "type",
        sortable: true,
        cell: (ord) => {
          const isBuyOrd = ord.side === "buy";
          return (
            <div className="whitespace-nowrap">
              <span
                className={cn(
                  "mr-1.5 font-mono text-micro font-semibold uppercase",
                  isBuyOrd ? "text-bull" : "text-bear",
                )}
              >
                {ord.side}
              </span>
              <span className="font-mono text-micro text-muted-foreground">
                {ord.type}
              </span>
            </div>
          );
        },
      },
      {
        id: "qty",
        header: "Qty",
        align: "right",
        cell: (ord) => (
          <span className="font-mono whitespace-nowrap tabular-nums">
            {ord.quantity} {ord.base}
          </span>
        ),
      },
      {
        id: "price",
        header: "Price / Trigger",
        align: "right",
        cell: (ord) => {
          const targetPx = ord.triggerPrice ?? ord.price;
          return (
            <span className="font-mono whitespace-nowrap tabular-nums">
              {targetPx ? `$${targetPx}` : "Market"}
            </span>
          );
        },
      },
      {
        id: "tif",
        header: "TIF",
        cell: (ord) => (
          <div className="whitespace-nowrap">
            <span className="font-mono text-micro text-muted-foreground">
              {ord.timeInForce}
            </span>
            {ord.reduceOnly && (
              <Badge variant="outline" size="sm" className="ml-1.5 h-4 px-1 text-micro">
                Reduce
              </Badge>
            )}
          </div>
        ),
      },
      {
        id: "action",
        header: isVi ? "Hành động" : "Action",
        align: "right",
        cell: (ord) => (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            disabled={cancellingOrderId === ord.orderId || !proprAccountId}
            onClick={(e) => {
              e.stopPropagation();
              void onCancelOrder(ord.orderId);
            }}
            className="h-6 px-2 gap-1 text-micro text-muted-foreground hover:text-bear"
          >
            <Trash2Icon className="size-3" />
            <span>{isVi ? "Hủy" : "Cancel"}</span>
          </Button>
        ),
      },
    ],
    [isVi, cancellingOrderId, proprAccountId, onSelectSymbol, onCancelOrder],
  );

  const renderOrderSpectrumCard = (
    ord: ProprOrder,
    keyPrefix: "m" | "d",
    phase: OrderMotionPhase = "idle",
    delayMs = 0,
  ) => {
    const isExiting = phase === "exiting";
    const displaySym = toChartermDisplaySymbol(ord.asset, ord.base);
    const assetMeta = resolveProprAsset(ord.asset || displaySym);
    const dec = assetMeta.priceDecimals;
    const isBuyOrd = ord.side === "buy";
    const targetPxRaw = ord.triggerPrice ?? ord.price;
    const targetPxNum = toFiniteNumber(targetPxRaw, 0);
    const qtyNum = Math.abs(toFiniteNumber(ord.quantity, 0));
    const filledNum = Math.max(0, toFiniteNumber(ord.cumulativeQuantity, 0));
    const hasPartial = filledNum > 0;
    const orderValueUsd =
      targetPxNum > 0
        ? resolveProprPositionValue({ quantity: qtyNum, markPrice: targetPxNum })
        : 0;

    const liveMarkFromMap =
      proprMarks?.[ord.asset] ?? proprMarks?.[ord.base] ?? 0;
    const liveMarkFromPos =
      positions.find((p) => p.symbol === displaySym)?.currentPrice ?? 0;
    const markPxNum =
      liveMarkFromMap > 0
        ? liveMarkFromMap
        : liveMarkFromPos > 0
          ? liveMarkFromPos
          : 0;

    const isStopLoss = ord.type.includes("stop");
    const isTakeProfit = ord.type.includes("take_profit");
    const isTriggerType = isStopLoss || isTakeProfit;
    const isTpSlOrder = Boolean(ord.reduceOnly && isTriggerType);
    const matchingPos = isTpSlOrder
      ? positions.find((p) => p.symbol === displaySym)
      : undefined;

    const hasDistance = markPxNum > 0 && targetPxNum > 0;
    const diffPrice = hasDistance ? targetPxNum - markPxNum : 0;
    const diffPct = hasDistance ? (diffPrice / markPxNum) * 100 : 0;
    const absDiffPrice = Math.abs(diffPrice);

    const hasLinkedEntry = Boolean(
      matchingPos &&
        matchingPos.openPrice > 0 &&
        hasDistance &&
        Math.abs(targetPxNum - matchingPos.openPrice) > 1e-9,
    );
    const linkedProgressPct =
      hasLinkedEntry && matchingPos
        ? ((markPxNum - matchingPos.openPrice) /
            (targetPxNum - matchingPos.openPrice)) *
          100
        : 0;

    const estOutcomeUsd = (() => {
      if (!isTpSlOrder || !matchingPos || matchingPos.openPrice <= 0 || targetPxNum <= 0) {
        return null;
      }
      const { estSlPnl, estTpPnl } = computeEstimatedSlTpPnl({
        type: matchingPos.type,
        openPrice: matchingPos.openPrice,
        volume: qtyNum,
        sl: isStopLoss ? targetPxNum : 0,
        tp: isTakeProfit ? targetPxNum : 0,
      });
      return isStopLoss ? estSlPnl : estTpPnl;
    })();

    const isProfitLockedSl = Boolean(
      isStopLoss && estOutcomeUsd !== null && estOutcomeUsd >= 0,
    );
    const isExactBeSl = Boolean(
      isStopLoss && estOutcomeUsd !== null && Math.abs(estOutcomeUsd) < 0.005,
    );

    // Normalize progress bar: 0 = safe/far, 100 = at trigger price
    const trackFillPct = hasLinkedEntry
      ? isProfitLockedSl
        ? Math.max(4, Math.min(96, 100 - Math.min(100, Math.abs(diffPct) * 14)))
        : Math.max(0, Math.min(100, linkedProgressPct))
      : hasDistance
        ? Math.max(6, Math.min(96, 100 / (1 + Math.abs(diffPct) * 2.2)))
        : hasPartial && qtyNum > 0
          ? Math.max(8, Math.min(100, (filledNum / qtyNum) * 100))
          : 24;
    const dotPosPct = Math.max(2, Math.min(98, trackFillPct));

    const tone: "bull" | "bear" | "neutral" = isProfitLockedSl
      ? "bull"
      : isStopLoss
        ? hasLinkedEntry && linkedProgressPct <= 0
          ? "neutral"
          : "bear"
        : isTakeProfit
          ? "bull"
          : "neutral";

    const barFillColor =
      tone === "bull"
        ? "bg-bull"
        : tone === "bear"
          ? "bg-bear/85"
          : "bg-primary/80";

    const dotColor =
      tone === "bull"
        ? "bg-bull"
        : tone === "bear"
          ? "bg-bear"
          : "bg-primary";

    const capColor =
      tone === "bull"
        ? "bg-bull/80"
        : tone === "bear"
          ? "bg-bear/80"
          : "bg-foreground/55";

    const formattedTargetPx =
      targetPxNum > 0
        ? `$${targetPxNum.toFixed(dec)}`
        : targetPxRaw
          ? `$${targetPxRaw}`
          : isVi
            ? "Thị trường"
            : "Market";

    // Derive closed side from matching live position first to avoid stale venue metadata
    const closedPositionSide: "short" | "long" = matchingPos
      ? matchingPos.type.toUpperCase() === "SELL"
        ? "short"
        : "long"
      : isBuyOrd
        ? "short"
        : "long";

    const kindLabel = formatOrderKindLabel(ord.type, isVi);
    const tifLabel = formatTimeInForceLabel(ord.timeInForce, isVi);
    const createdStr = ord.createdAt
      ? formatToLocalDateTime(ord.createdAt, false, serverOffsetHours)
      : "—";
    const createdShortMatch = createdStr.match(/^(\d{2}\/\d{2})\/\d{4}\s+(\d{2}:\d{2})/);
    const createdShort = createdShortMatch
      ? `${createdShortMatch[1]} ${createdShortMatch[2]}`
      : createdStr;

    const reduceOnlyLabel = isVi
      ? closedPositionSide === "short"
        ? "Chỉ giảm vị thế (Đóng Bán)"
        : "Chỉ giảm vị thế (Đóng Mua)"
      : closedPositionSide === "short"
        ? "Reduce Only (Close Short)"
        : "Reduce Only (Close Long)";

    const outcomeLabel = isExactBeSl
      ? isVi
        ? "Hòa vốn khi cắt lỗ"
        : "Break-Even at Stop"
      : isProfitLockedSl
        ? isVi
          ? "Lãi khóa tại cắt lỗ (BE+)"
          : "Locked Profit at Stop"
        : isStopLoss
          ? isVi
            ? "Lỗ dự kiến nếu cắt lỗ"
            : "Estimated Loss at Stop"
          : isVi
            ? "Lãi dự kiến nếu chốt lời"
            : "Estimated Profit at Target";

    const statusBadgeText = isExactBeSl
      ? "BE"
      : isProfitLockedSl
        ? "BE+"
        : hasDistance && hasLinkedEntry
          ? isStopLoss
            ? linkedProgressPct <= 0
              ? isVi
                ? "Vùng an toàn"
                : "Safe buffer"
              : `${Math.round(Math.min(100, linkedProgressPct))}% ${isVi ? "tới SL" : "to SL"}`
            : linkedProgressPct >= 0
              ? `${Math.round(Math.min(100, linkedProgressPct))}% ${isVi ? "tới TP" : "to Take Profit"}`
              : isVi
                ? "Chờ TP"
                : "Target"
          : hasPartial
            ? `${Math.round((filledNum / Math.max(qtyNum, 1e-9)) * 100)}%`
            : isTriggerType
              ? isVi
                ? "Chờ kích hoạt"
                : "Waiting"
              : isVi
                ? "Chờ khớp"
                : "Pending";

    const distText = hasDistance
      ? isStopLoss || isTakeProfit
        ? `${absDiffPrice.toFixed(dec)} ${isVi ? "điểm" : "pts"}`
        : `${diffPrice >= 0 ? "+" : ""}${diffPrice.toFixed(dec)} (${diffPct >= 0 ? "+" : ""}${diffPct.toFixed(2)}%)`
      : null;

    const statusBadgeClass =
      tone === "bull"
        ? "bg-bull/12 text-bull"
        : tone === "bear"
          ? "bg-bear/12 text-bear"
          : "bg-muted/60 text-muted-foreground";

    const statusDotClass =
      tone === "bull" ? "bg-bull" : tone === "bear" ? "bg-bear" : "bg-muted-foreground/70";

    return (
      <div
        key={`${keyPrefix}-ord-slot-${ord.orderId}`}
        data-slot="order-ticket-slot"
        data-order-phase={phase !== "idle" ? phase : undefined}
        data-order-tone={phase === "entering" ? "pending" : undefined}
        data-order-exit-tone={phase === "exiting" ? "neutral" : undefined}
        style={
          phase !== "idle" && delayMs > 0
            ? ({ "--ticket-delay": `${delayMs}ms` } as React.CSSProperties)
            : undefined
        }
        aria-hidden={isExiting || undefined}
        inert={isExiting || undefined}
        className="order-ticket-slot"
      >
        <div className="order-ticket-slot-inner">
          <article
            key={`${keyPrefix}-ord-${ord.orderId}`}
            data-slot={keyPrefix === "d" ? "order-deck-row" : undefined}
            data-layout="two-tier"
            onClick={isExiting ? undefined : () => onSelectSymbol(displaySym)}
            className={cn(
              "order-ticket-card group relative shrink-0 overflow-hidden rounded-xl border border-border/70 bg-card/85 transition-[background-color,border-color] duration-150",
              !isExiting && "snap-start snap-always cursor-pointer hover:border-border-strong hover:bg-card",
              "flex flex-col h-[var(--dock-card-h,auto)]",
            )}
          >
            {/* Tier 1: Command Header (matches Position card) */}
        <div
          data-slot="order-tier-header"
          className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-2 gap-y-0.5 sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-4 sm:gap-y-1 px-2.5 py-1.5 sm:px-4 sm:py-2 border-b border-border/60 min-w-0 shrink-0"
        >
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectSymbol(displaySym);
              }}
              className="min-h-6 sm:min-h-0 h-auto p-0 font-mono text-sm font-bold tracking-tight text-foreground hover:text-primary transition-colors cursor-pointer touch-manipulation"
            >
              {displaySym}
            </button>
            <DirectionBadge
              type={isBuyOrd ? (isVi ? "MUA" : "BUY") : isVi ? "BÁN" : "SELL"}
              variant="outline"
              size="sm"
            />
            <VolumeDisplay
              volume={qtyNum}
              unit={ord.base}
              size="xs"
              className="font-semibold text-foreground"
            />
            <span className="text-xs font-medium text-foreground/85 truncate">
              {kindLabel}
            </span>
            {ord.reduceOnly && (
              <Badge
                variant="outline"
                size="sm"
                className="hidden md:inline-flex h-5 px-1.5 text-micro font-medium text-muted-foreground border-border/70"
              >
                {reduceOnlyLabel}
              </Badge>
            )}
          </div>

          <div className="contents sm:ml-auto sm:flex sm:items-center sm:justify-end sm:gap-x-4">
            <div className="text-right leading-tight">
              <div className="flex flex-col items-end gap-0.5 sm:flex-row sm:items-baseline sm:justify-end sm:gap-2 font-mono tabular-nums">
                {estOutcomeUsd !== null ? (
                  <>
                    <span
                      className={cn(
                        "text-sm sm:text-base font-bold leading-none",
                        estOutcomeUsd >= 0 ? "text-bull" : "text-bear",
                      )}
                    >
                      {formatEstimatedPnlUsd(estOutcomeUsd)}
                    </span>
                    <span className="hidden sm:inline font-sans text-xs text-muted-foreground leading-none">
                      {outcomeLabel}
                    </span>
                  </>
                ) : (
                  <span className="text-sm sm:text-base font-bold leading-none text-foreground">
                    {formattedTargetPx}
                  </span>
                )}
              </div>
              <div className="mt-1 font-sans text-micro sm:text-xs text-muted-foreground leading-none">
                {hasPartial
                  ? `${isVi ? "Đã khớp" : "Filled"} ${formatProprQuantity(filledNum)}/${formatProprQuantity(qtyNum)} ${ord.base}`
                  : isTriggerType
                    ? isVi
                      ? "Đang chờ kích hoạt"
                      : "Waiting for trigger"
                    : isVi
                      ? "Chờ khớp lệnh Limit"
                      : "Waiting for Limit fill"}
              </div>
            </div>

            {isExiting ? (
              <span
                aria-hidden="true"
                className="order-ticket-exit-stamp hidden sm:inline-flex h-7 shrink-0 items-center rounded-md px-2.5 font-mono text-micro font-semibold uppercase tracking-wide"
              >
                {isVi ? "Đã hủy" : "Cancelled"}
              </span>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="xs"
                disabled={cancellingOrderId === ord.orderId || !proprAccountId}
                onClick={(e) => {
                  e.stopPropagation();
                  void onCancelOrder(ord.orderId);
                }}
                className="hidden sm:inline-flex h-7 px-2.5 gap-1.5 text-xs font-medium border-border/70 text-muted-foreground hover:not-disabled:border-bear/45 hover:not-disabled:bg-bear/10 hover:not-disabled:text-bear shrink-0"
              >
                <Trash2Icon className="size-3.5" />
                <span>{isVi ? "Hủy lệnh" : "Cancel Order"}</span>
              </Button>
            )}
          </div>
        </div>

        {/* Tier 2: Machined Trigger Ruler (left, 8 cols) | Exposure Matrix (right, 4 cols) */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-border/60">
          <div className="md:col-span-8 min-w-0 flex items-center px-2.5 py-1.5 sm:px-4 sm:py-2.5">
            <div className="flex flex-col gap-1 sm:gap-2 min-w-0 w-full select-none">
              {/* Top Telemetry Row */}
              <div className="flex flex-wrap items-center justify-between gap-x-2 sm:gap-x-3 gap-y-0.5 text-micro sm:text-xs font-mono tabular-nums leading-none">
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <span className="font-sans text-muted-foreground">
                    {isVi ? "Giá TT" : "Mark"}
                  </span>
                  <span className="font-bold text-foreground">
                    {markPxNum > 0 ? `$${markPxNum.toFixed(dec)}` : "—"}
                  </span>
                  <span className="text-muted-foreground/70">→</span>
                  <span className="font-sans text-muted-foreground">
                    {isTriggerType ? (isVi ? "Kích hoạt" : "Trigger") : "Limit"}
                  </span>
                  <span
                    className={cn(
                      "font-semibold",
                      tone === "bull"
                        ? "text-bull"
                        : tone === "bear"
                          ? "text-bear"
                          : "text-foreground",
                    )}
                  >
                    {formattedTargetPx}
                  </span>
                </span>

                <div className="inline-flex items-center gap-2 shrink-0 ml-auto">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-semibold",
                      statusBadgeClass,
                    )}
                  >
                    <span
                      className={cn("size-1.5 rounded-full shrink-0", statusDotClass)}
                      aria-hidden="true"
                    />
                    {statusBadgeText}
                  </span>
                  {distText && (
                    <span className="text-muted-foreground">{distText}</span>
                  )}
                </div>
              </div>

              {/* Machined Ruler Track */}
              <div className="relative w-full h-3.5 sm:h-5 flex items-center" aria-hidden="true">
                <div className="relative w-full h-1.5 rounded-full overflow-hidden bg-muted/65 border border-border/55">
                  <div
                    className={cn(
                      "absolute inset-y-0 left-0 transition-[width] duration-300 ease-out",
                      barFillColor,
                    )}
                    style={{ width: `${trackFillPct}%` }}
                  />
                </div>
                <span className="absolute left-0 w-[2px] h-3 rounded-full bg-foreground/50 pointer-events-none" />
                <span
                  className={cn("absolute right-0 w-[2px] h-3 rounded-full pointer-events-none", capColor)}
                />
                <span
                  className={cn(
                    "absolute -translate-x-1/2 size-3 rotate-45 rounded-[2px] border-2 border-card ring-1 ring-foreground/20 pointer-events-none transition-[left] duration-300 ease-out",
                    dotColor,
                  )}
                  style={{ left: `${dotPosPct}%` }}
                />
              </div>

              {/* Bottom Anchor Row */}
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-micro sm:text-xs font-mono tabular-nums leading-none">
                <span className="inline-flex items-baseline gap-1 min-w-0 text-muted-foreground">
                  <span className="font-sans">
                    {isTriggerType
                      ? isVi
                        ? "Giá kích hoạt:"
                        : "Trigger Price:"
                      : isVi
                        ? "Giá đặt Limit:"
                        : "Limit Price:"}
                  </span>
                  <span
                    className={cn(
                      "font-semibold",
                      tone === "bull"
                        ? "text-bull"
                        : tone === "bear"
                          ? "text-bear"
                          : "text-foreground",
                    )}
                  >
                    {formattedTargetPx}
                  </span>
                </span>
                <span
                  className="hidden sm:inline-flex items-baseline gap-1 min-w-0 ml-auto text-muted-foreground"
                  title={tifLabel}
                >
                  <span className="font-sans">{isVi ? "Hiệu lực:" : "TIF:"}</span>
                  <span className="font-medium text-foreground/85">{tifLabel}</span>
                </span>
              </div>
            </div>
          </div>

          <div
            data-slot="order-exposure-matrix"
            className="md:col-span-4 min-w-0 grid grid-cols-2 content-center gap-x-4 md:gap-x-6 gap-y-1 sm:gap-y-2 px-2.5 py-1.5 sm:px-4 sm:py-2.5 text-micro sm:text-xs leading-tight"
          >
            <div className="min-w-0 flex flex-col gap-0.5">
              <div className="font-sans text-muted-foreground truncate">
                {isVi ? "Giá trị lệnh" : "Order Value"}
              </div>
              <div className="font-mono text-micro sm:text-xs tabular-nums font-semibold text-foreground truncate">
                {orderValueUsd > 0 ? (
                  <RollingNumber
                    value={orderValueUsd}
                    format={{
                      style: "currency",
                      currency: "USD",
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    }}
                    duration={260}
                  />
                ) : (
                  "—"
                )}
              </div>
            </div>

            <div className="min-w-0 flex flex-col gap-0.5">
              <div className="font-sans text-muted-foreground truncate">
                {isVi ? "Hiệu lực" : "Time in Force"}
              </div>
              <div
                className="font-mono text-micro sm:text-xs tabular-nums font-semibold text-foreground truncate"
                title={tifLabel}
              >
                {String(ord.timeInForce || "GTC").toUpperCase()}
              </div>
            </div>

            <div className="min-w-0 flex flex-col gap-0.5">
              <div className="font-sans text-muted-foreground truncate">
                {isTriggerType
                  ? isVi
                    ? "Trạng thái SL/TP"
                    : "Outcome"
                  : isVi
                    ? "Đã khớp"
                    : "Filled"}
              </div>
              <div
                className={cn(
                  "font-mono text-micro sm:text-xs tabular-nums font-semibold truncate",
                  estOutcomeUsd !== null
                    ? estOutcomeUsd >= 0
                      ? "text-bull"
                      : "text-bear"
                    : "text-foreground",
                )}
              >
                {estOutcomeUsd !== null
                  ? formatEstimatedPnlUsd(estOutcomeUsd)
                  : `${formatProprQuantity(filledNum)} / ${formatProprQuantity(qtyNum)}`}
              </div>
            </div>

            <div className="min-w-0 flex flex-col gap-0.5" title={createdStr}>
              <div className="font-sans text-muted-foreground truncate">
                {isVi ? "Đặt lúc" : "Placed"}
              </div>
              <div className="font-mono text-micro sm:text-xs tabular-nums font-semibold text-foreground truncate">
                {createdShort}
              </div>
            </div>
          </div>
        </div>

        {/* Mobile Action Footer */}
        <div className="sm:hidden border-t border-border/60 px-2.5 py-1.5 flex items-center justify-between gap-2 shrink-0">
          <span className="font-mono text-micro text-muted-foreground tabular-nums truncate">
            {ord.reduceOnly ? reduceOnlyLabel : tifLabel}
          </span>
          {isExiting ? (
            <span
              aria-hidden="true"
              className="order-ticket-exit-stamp inline-flex h-7 shrink-0 items-center rounded-md px-2.5 font-mono text-micro font-semibold uppercase tracking-wide"
            >
              {isVi ? "Đã hủy" : "Cancelled"}
            </span>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="xs"
              disabled={cancellingOrderId === ord.orderId || !proprAccountId}
              onClick={(e) => {
                e.stopPropagation();
                void onCancelOrder(ord.orderId);
              }}
              className="h-7 px-3 gap-1.5 text-micro font-medium border-bear/35 bg-bear/10 text-bear hover:not-disabled:bg-bear/20 shrink-0"
            >
              <Trash2Icon className="size-3" />
              <span>{isVi ? "Hủy lệnh" : "Cancel Order"}</span>
            </Button>
          )}
        </div>
          </article>
        </div>
      </div>
    );
  };

  return (
    <div
      data-slot="open-orders-table"
      className="flex-1 min-h-0 flex flex-col overflow-hidden"
    >
      {orderCancelError && (
        <div className="shrink-0 px-2.5 pt-2">
          <Alert variant="plain" tone="destructive" className="text-micro">
            <Alert.Description className="text-micro">{orderCancelError}</Alert.Description>
          </Alert>
        </div>
      )}

      {/* Responsive Order Spectrum Deck vs Compact Table (all viewports) */}
      <DockViewTransition viewKey={viewMode}>
        {viewMode === "deck" ? (
          <div
            data-slot="orders-execution-deck"
            className="flex flex-1 min-h-0 flex-col overflow-hidden"
          >
            {animatedOrders.entries.length === 0 ? (
              <div className="flex flex-1 min-h-0 flex-col overflow-y-auto overscroll-contain scrollbar-thin px-4 py-2.5 text-center">
                <div className="m-auto flex flex-col items-center gap-1.5 max-w-md shrink-0">
                  <div className="size-7 rounded-lg border border-border/60 bg-card/70 flex items-center justify-center text-muted-foreground/75 shrink-0">
                    <ListOrderedIcon className="size-3.5" />
                  </div>
                  <p className="text-xs font-semibold text-foreground/90 leading-tight">
                    {isVi ? "Không có lệnh chờ nào đang mở" : "No open orders"}
                  </p>
                </div>
              </div>
            ) : (
              <div
                ref={deckScrollRef}
                role="region"
                aria-label={isVi ? "Lệnh chờ đang mở" : "Open orders"}
                tabIndex={hasMultipleDeckOrders ? 0 : -1}
                onKeyDown={handleDeckKeyDown}
                className={cn(
                  "flex-1 min-h-0 overscroll-contain p-1.5",
                  hasMultipleDeckOrders && !disableInnerScroll
                    ? "overflow-y-auto snap-y snap-mandatory scroll-pt-1.5 scrollbar-thin sm:[scrollbar-gutter:stable]"
                    : "overflow-y-hidden",
                )}
              >
                <div data-dock-measure="true" className="flex flex-col">
                  {animatedOrders.entries.map((entry) =>
                    renderOrderSpectrumCard(entry.item, "d", entry.phase, entry.delayMs),
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          <TradingTable
            variant="terminal"
            stickyHeader
            maxHeight="100%"
            scrollLabel={isVi ? "Lệnh chờ đang mở" : "Open orders"}
            data={renderedOrders}
            columns={openOrderColumns}
            rowKey={(ord) => ord.orderId}
            getRowMeta={getOrderRowMeta}
            onRowClick={(ord) => onSelectSymbol(toChartermDisplaySymbol(ord.asset, ord.base))}
            emptyText={isVi ? "Không có lệnh chờ nào đang mở" : "No open orders"}
            containerClassName="flex flex-1 min-h-0 border-0 rounded-none bg-transparent"
          />
        )}
      </DockViewTransition>
    </div>
  );
}
