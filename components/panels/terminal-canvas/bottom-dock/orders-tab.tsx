"use client";

import { useMemo } from "react";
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
}: OrdersTabProps) {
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
              <Badge
                variant={isBuyOrd ? "success" : "destructive"}
                size="sm"
                className="mr-1.5 h-4 px-1 text-micro font-mono font-bold uppercase"
              >
                {ord.side}
              </Badge>
              <span className="font-mono text-[11px] text-muted-foreground">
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
            <span className="font-mono text-[11px] text-muted-foreground">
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
            className="h-6 px-2 gap-1 text-[11px] text-muted-foreground hover:text-bear"
          >
            <Trash2Icon className="size-3" />
            <span>{isVi ? "Hủy" : "Cancel"}</span>
          </Button>
        ),
      },
    ],
    [isVi, cancellingOrderId, proprAccountId, onSelectSymbol, onCancelOrder],
  );

  const renderOrderSpectrumCard = (ord: ProprOrder, keyPrefix: "m" | "d") => {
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

    const trackFillPct = hasLinkedEntry
      ? Math.max(0, Math.min(100, linkedProgressPct))
      : hasDistance
        ? Math.max(6, Math.min(96, 100 / (1 + Math.abs(diffPct) * 2.2)))
        : hasPartial && qtyNum > 0
          ? Math.max(8, Math.min(100, (filledNum / qtyNum) * 100))
          : 24;
    const dotPosPct = Math.max(2, Math.min(98, trackFillPct));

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

    const railStripeColor = isStopLoss
      ? "bg-bear"
      : isTakeProfit
        ? "bg-bull"
        : isBuyOrd
          ? "bg-bull"
          : "bg-bear";

    const barFillColor = isStopLoss
      ? hasLinkedEntry && linkedProgressPct <= 0
        ? "bg-muted-foreground/45"
        : "bg-bear/80"
      : isTakeProfit
        ? "bg-bull/80"
        : "bg-primary/80";

    const dotColor = isStopLoss
      ? hasLinkedEntry && linkedProgressPct <= 0
        ? "bg-muted-foreground"
        : "bg-bear"
      : isTakeProfit
        ? "bg-bull"
        : "bg-primary";

    const formattedTargetPx =
      targetPxNum > 0
        ? `$${targetPxNum.toFixed(dec)}`
        : targetPxRaw
          ? `$${targetPxRaw}`
          : isVi
            ? "Thị trường"
            : "Market";

    const closedPositionSide =
      ord.positionSide === "short" || ord.positionSide === "long"
        ? ord.positionSide
        : isBuyOrd
          ? "short"
          : "long";

    const kindLabel = formatOrderKindLabel(ord.type, isVi);
    const tifLabel = formatTimeInForceLabel(ord.timeInForce, isVi);
    const createdStr = ord.createdAt
      ? formatToLocalDateTime(ord.createdAt, false, serverOffsetHours)
      : "—";

    return (
      <article
        key={`${keyPrefix}-ord-${ord.orderId}`}
        data-slot={keyPrefix === "d" ? "order-deck-row" : undefined}
        onClick={() => onSelectSymbol(displaySym)}
        className={cn(
          "group relative shrink-0 overflow-hidden rounded-xl p-2 sm:p-2.5 transition-[background-color,border-color,box-shadow] duration-150 cursor-pointer shadow-[inset_0_1px_0_rgb(255_255_255/0.35)] dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.07)]",
          "flex flex-col gap-1.5 xl:grid xl:grid-cols-[minmax(220px,265px)_minmax(300px,1fr)_minmax(245px,285px)] xl:items-stretch xl:gap-2.5",
          orderCardClassName,
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "absolute inset-y-2 left-0 w-[3px] rounded-r-full opacity-85 group-hover:opacity-100 transition-opacity",
            railStripeColor,
          )}
        />

        {/* Mobile / Tablet Balanced Layout (< xl) — matches Position card height & rhythm */}
        <div className="xl:hidden pl-1.5 min-h-[172px] flex flex-col justify-between gap-2 min-w-0">
          {/* Row 1: Identity + Hero Outcome/Target */}
          <div className="flex items-start justify-between gap-2 pb-1.5 border-b border-border/40 dark:border-white/[0.08] min-w-0">
            <div className="flex flex-col gap-1 min-w-0">
              <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectSymbol(displaySym);
                  }}
                  className="font-mono text-sm font-bold tracking-tight text-foreground hover:text-primary transition-colors cursor-pointer"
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
                {ord.reduceOnly && (
                  <Badge variant="outline" size="sm" className="h-4.5 px-1.5 text-[10px] font-medium">
                    {isVi ? "Giảm VT" : "Reduce"}
                  </Badge>
                )}
              </div>
              <span className="text-[11px] font-semibold text-foreground/85 leading-none">
                {kindLabel}
              </span>
            </div>

            <div className="flex flex-col items-end gap-0.5 shrink-0 text-right">
              <span
                className={cn(
                  "font-mono text-sm font-bold tabular-nums leading-tight",
                  estOutcomeUsd !== null
                    ? estOutcomeUsd >= 0
                      ? "text-bull"
                      : "text-bear"
                    : "text-foreground",
                )}
              >
                {estOutcomeUsd !== null ? formatEstimatedPnlUsd(estOutcomeUsd) : formattedTargetPx}
              </span>
              <span className="text-[10.5px] font-mono text-muted-foreground leading-none tabular-nums">
                {estOutcomeUsd !== null
                  ? isStopLoss
                    ? isVi ? "Lỗ dự kiến" : "Est. Loss"
                    : isVi ? "Lãi dự kiến" : "Est. Profit"
                  : isTriggerType
                    ? isVi ? "Chờ kích hoạt" : "Waiting trigger"
                    : isVi ? "Chờ khớp Limit" : "Pending fill"}
              </span>
            </div>
          </div>

          {/* Row 2: Distance Readout + Progress Track */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px] leading-none min-w-0">
              <span className="text-muted-foreground font-sans">
                {hasPartial
                  ? `${isVi ? "Đã khớp" : "Filled"} ${formatProprQuantity(filledNum)}/${formatProprQuantity(qtyNum)}`
                  : isTriggerType
                    ? isVi ? "Tiến độ kích hoạt" : "Trigger distance"
                    : isVi ? "Khoảng cách Limit" : "Limit distance"}
              </span>
              <span className="font-mono font-semibold tabular-nums text-foreground/90 shrink-0">
                {hasDistance
                  ? hasLinkedEntry
                    ? isStopLoss
                      ? `${absDiffPrice.toFixed(dec)} pts`
                      : `${linkedProgressPct >= 0 ? `${Math.round(Math.min(100, linkedProgressPct))}% · ` : ""}${absDiffPrice.toFixed(dec)} pts`
                    : `${diffPrice >= 0 ? "+" : ""}${diffPrice.toFixed(dec)} (${diffPct >= 0 ? "+" : ""}${diffPct.toFixed(2)}%)`
                  : isVi ? "Đang chờ" : "Waiting"}
              </span>
            </div>

            <div className="relative w-full h-2.5 flex items-center" aria-hidden="true">
              <div className="relative w-full h-[5px] rounded-full overflow-hidden border border-border/45 bg-card">
                <div
                  className={cn(
                    "absolute inset-y-0 left-0 rounded-full transition-[width] duration-300",
                    barFillColor,
                  )}
                  style={{ width: `${trackFillPct}%` }}
                />
              </div>
              <span
                className={cn(
                  "absolute -translate-x-1/2 size-2.5 rounded-full border-2 border-card",
                  dotColor,
                )}
                style={{ left: `${dotPosPct}%` }}
              />
            </div>
          </div>

          {/* Row 3: 2x2 Metrics Grid (matches Position card) */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] font-mono tabular-nums leading-tight">
            <div className="flex items-center justify-between gap-2 min-w-0">
              <span className="font-sans text-muted-foreground">
                {isTriggerType ? (isVi ? "Kích hoạt" : "Trigger Price") : "Limit Price"}
              </span>
              <strong className="text-foreground">{formattedTargetPx}</strong>
            </div>
            <div className="flex items-center justify-between gap-2 min-w-0">
              <span className="font-sans text-muted-foreground">
                {isVi ? "Giá TT" : "Current Mark"}
              </span>
              <strong className="text-foreground">
                {markPxNum > 0 ? `$${markPxNum.toFixed(dec)}` : "—"}
              </strong>
            </div>
            <div className="flex items-center justify-between gap-2 min-w-0">
              <span className="font-sans text-muted-foreground">
                {isVi ? "Giá trị lệnh" : "Order Value"}
              </span>
              <strong className="text-foreground">
                {orderValueUsd > 0
                  ? `$${orderValueUsd.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                  : "—"}
              </strong>
            </div>
            <div className="flex items-center justify-between gap-2 min-w-0">
              <span className="font-sans text-muted-foreground">
                {isVi ? "Hiệu lực" : "TIF"}
              </span>
              <strong className="text-foreground">{ord.timeInForce || "GTC"}</strong>
            </div>
          </div>

          {/* Row 4: Timestamp + Balanced Action Button */}
          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-border/40">
            <span className="text-[10.5px] font-mono text-muted-foreground tabular-nums truncate">
              {createdStr}
            </span>
            <Button
              type="button"
              variant="outline"
              size="xs"
              disabled={cancellingOrderId === ord.orderId || !proprAccountId}
              onClick={(e) => {
                e.stopPropagation();
                void onCancelOrder(ord.orderId);
              }}
              className="h-7 min-w-[116px] px-3 gap-1.5 text-[11px] font-semibold border-bear/35 bg-bear/10 text-bear hover:not-disabled:bg-bear/20 hover:not-disabled:border-bear/60 shrink-0"
            >
              <Trash2Icon className="size-3" />
              <span>{isVi ? "Hủy lệnh" : "Cancel Order"}</span>
            </Button>
          </div>
        </div>

        {/* Module 1 (Left): Identity + Order Value (Desktop xl+) */}
        <div className="hidden xl:flex pl-1.5 lg:order-1 flex-col justify-between gap-2.5 min-w-0 xl:pr-3.5 xl:border-r xl:border-border/45">
          <div className="flex flex-col gap-1.5 min-w-0">
            <div className="flex items-center gap-2 flex-wrap min-w-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectSymbol(displaySym);
                }}
                className="font-mono text-[13.5px] font-bold tracking-tight text-foreground hover:text-primary transition-colors cursor-pointer"
              >
                {displaySym}
              </button>
              <DirectionBadge
                type={isBuyOrd ? (isVi ? "MUA" : "BUY") : isVi ? "BÁN" : "SELL"}
                size="xs"
              />
              {ord.reduceOnly && (
                <Badge variant="outline" size="sm" className="h-5 px-1.5 text-[10px] font-medium">
                  {isVi
                    ? closedPositionSide === "short"
                      ? "Chỉ giảm vị thế (Đóng Bán)"
                      : "Chỉ giảm vị thế (Đóng Mua)"
                    : closedPositionSide === "short"
                      ? "Reduce Only (Close Short)"
                      : "Reduce Only (Close Long)"}
                </Badge>
              )}
            </div>

            <div className="flex items-center gap-1.5 flex-wrap text-[11px] font-mono tabular-nums text-muted-foreground">
              <span className="font-sans">{isVi ? "Khối lượng:" : "Size:"}</span>
              <VolumeDisplay
                volume={qtyNum}
                unit={ord.base}
                size="xs"
                className="font-semibold text-foreground"
              />
              {hasPartial && (
                <span className="font-sans font-medium text-primary">
                  ({isVi ? "Đã khớp" : "Filled"} {formatProprQuantity(filledNum)})
                </span>
              )}
            </div>
          </div>

          <div className="rounded-lg border border-border/50 bg-muted/35 px-2.5 py-2 flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums leading-none">
            <span className="font-sans text-muted-foreground">
              {isVi ? "Giá trị lệnh" : "Order Value"}
            </span>
            <span className="font-semibold text-foreground">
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
            </span>
          </div>
        </div>

        {/* Module 2 (Center): Trigger/Limit vs Live Market Distance Spectrum (Desktop xl+) */}
        <div className="hidden xl:flex min-w-0 lg:col-span-2 lg:order-3 xl:col-span-1 xl:order-2 rounded-lg border border-border/45 bg-muted/30 px-3.5 py-2.5 flex-col justify-between gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-foreground">{kindLabel}</span>
            <span className="font-mono tabular-nums text-muted-foreground">
              {hasDistance ? (
                hasLinkedEntry ? (
                  isStopLoss ? (
                    linkedProgressPct <= 0 ? (
                      <span className="text-muted-foreground">
                        <span className="font-sans">
                          {isVi ? "Vùng an toàn · Cách " : "Safe buffer · "}
                        </span>
                        <strong className="text-foreground">
                          {absDiffPrice.toFixed(dec)} {isVi ? "điểm" : "points"}
                        </strong>
                      </span>
                    ) : (
                      <span className="text-bear">
                        <strong className="font-semibold">
                          {Math.round(Math.min(100, linkedProgressPct))}%
                        </strong>{" "}
                        <span className="font-sans">
                          {isVi ? "tới Cắt lỗ · Còn" : "to Stop Loss ·"}{" "}
                          {absDiffPrice.toFixed(dec)} {isVi ? "điểm" : "points"}
                        </span>
                      </span>
                    )
                  ) : (
                    <span className={linkedProgressPct >= 0 ? "text-bull" : "text-muted-foreground"}>
                      {linkedProgressPct >= 0 ? (
                        <>
                          <strong className="font-semibold">
                            {Math.round(Math.min(100, linkedProgressPct))}%
                          </strong>{" "}
                          <span className="font-sans">
                            {isVi ? "tới Chốt lời · Còn" : "to Take Profit ·"}{" "}
                            {absDiffPrice.toFixed(dec)} {isVi ? "điểm" : "points"}
                          </span>
                        </>
                      ) : (
                        <span className="font-sans">
                          {isVi ? "Cách Chốt lời " : "Away from target · "}
                          <strong className="font-mono text-foreground">
                            {absDiffPrice.toFixed(dec)} {isVi ? "điểm" : "points"}
                          </strong>
                        </span>
                      )}
                    </span>
                  )
                ) : (
                  <>
                    <span className="font-sans">
                      {isVi ? "Cách giá hiện tại:" : "From current price:"}
                    </span>{" "}
                    <strong className="text-foreground">
                      {diffPrice >= 0 ? "+" : ""}
                      {diffPrice.toFixed(dec)} {isVi ? "điểm" : "points"} ({diffPct >= 0 ? "+" : ""}
                      {diffPct.toFixed(2)}%)
                    </strong>
                  </>
                )
              ) : (
                <span className="font-sans">
                  {hasPartial
                    ? `${isVi ? "Đã khớp" : "Filled"} ${formatProprQuantity(filledNum)} / ${formatProprQuantity(qtyNum)} ${ord.base}`
                    : isTriggerType
                      ? isVi
                        ? "Đang chờ kích hoạt"
                        : "Waiting for trigger"
                      : isVi
                        ? "Chờ khớp lệnh Limit"
                        : "Waiting for Limit fill"}
                </span>
              )}
            </span>
          </div>

          <div className="relative w-full h-2.5 flex items-center" aria-hidden="true">
            <div className="relative w-full h-[5px] rounded-full overflow-hidden border border-border/45 bg-card">
              <div
                className={cn(
                  "absolute inset-y-0 left-0 rounded-full transition-[width] duration-300",
                  barFillColor,
                )}
                style={{ width: `${trackFillPct}%` }}
              />
            </div>
            <span
              className={cn(
                "absolute -translate-x-1/2 size-2.5 rounded-full border-2 border-card",
                dotColor,
              )}
              style={{ left: `${dotPosPct}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10.5px] tabular-nums text-muted-foreground leading-none">
            <span>
              <span className="font-sans">
                {isTriggerType
                  ? isVi
                    ? "Giá kích hoạt:"
                    : "Trigger Price:"
                  : isVi
                    ? "Giá đặt Limit:"
                    : "Limit Price:"}
              </span>{" "}
              <strong className="text-foreground">{formattedTargetPx}</strong>
            </span>
            {markPxNum > 0 && (
              <span>
                <span className="font-sans">{isVi ? "Giá thị trường:" : "Current Mark:"}</span>{" "}
                <strong className="text-foreground">${markPxNum.toFixed(dec)}</strong>
              </span>
            )}
          </div>
        </div>

        {/* Module 3 (Right): Estimated Outcome / Target Price + TIF + Cancel Action (Desktop xl+) */}
        <div className="hidden xl:flex min-w-0 lg:order-2 xl:order-3 flex-col justify-between gap-2.5 xl:pl-3.5 xl:border-l xl:border-border/45">
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-col gap-0.5 min-w-0">
              {estOutcomeUsd !== null ? (
                <>
                  <span className="text-[10.5px] text-muted-foreground leading-none">
                    {isStopLoss
                      ? isVi
                        ? "Lỗ dự kiến nếu cắt lỗ"
                        : "Estimated Loss at Stop"
                      : isVi
                        ? "Lãi dự kiến nếu chốt lời"
                        : "Estimated Profit at Target"}
                  </span>
                  <span
                    className={cn(
                      "font-mono text-sm font-bold tabular-nums leading-tight",
                      estOutcomeUsd >= 0 ? "text-bull" : "text-bear",
                    )}
                  >
                    {formatEstimatedPnlUsd(estOutcomeUsd)}
                  </span>
                  <span className="text-[10.5px] text-muted-foreground leading-none">
                    {isVi ? "Đang chờ kích hoạt" : "Waiting for trigger"}
                  </span>
                </>
              ) : (
                <>
                  <span className="font-mono text-sm font-bold text-foreground tabular-nums leading-tight">
                    {formattedTargetPx}
                  </span>
                  <span
                    className={cn(
                      "text-[10.5px] leading-none",
                      hasPartial ? "text-primary font-medium" : "text-muted-foreground",
                    )}
                  >
                    {hasPartial
                      ? `${isVi ? "Đã khớp" : "Filled"} ${formatProprQuantity(filledNum)} / ${formatProprQuantity(qtyNum)} ${ord.base}`
                      : isTriggerType
                        ? isVi
                          ? "Đang chờ kích hoạt"
                          : "Waiting for trigger"
                        : isVi
                          ? "Chờ khớp lệnh Limit"
                          : "Waiting for Limit fill"}
                  </span>
                </>
              )}
            </div>
            <span className="font-mono text-micro text-muted-foreground tabular-nums text-right shrink-0">
              {createdStr}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-border/45 flex-wrap">
            <span className="text-[10.5px] text-muted-foreground truncate">
              {tifLabel}
            </span>
            <Button
              type="button"
              variant="outline"
              size="xs"
              disabled={cancellingOrderId === ord.orderId || !proprAccountId}
              onClick={(e) => {
                e.stopPropagation();
                void onCancelOrder(ord.orderId);
              }}
              className="h-6 px-2 gap-1 text-[10.5px] font-semibold border-bear/35 bg-bear/10 text-bear hover:not-disabled:bg-bear/20 hover:not-disabled:border-bear/60 shrink-0 ml-auto"
            >
              <Trash2Icon className="size-3" />
              <span>{isVi ? "Hủy lệnh" : "Cancel Order"}</span>
            </Button>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div
      data-slot="open-orders-table"
      className="flex-1 min-h-0 flex flex-col overflow-hidden"
    >
      {orderCancelError && (
        <div className="shrink-0 px-2.5 pt-2">
          <Alert variant="plain" tone="destructive" className="text-[11px]">
            <Alert.Description className="text-[11px]">{orderCancelError}</Alert.Description>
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
            {filteredOpenOrders.length === 0 ? (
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
                role="region"
                aria-label={isVi ? "Lệnh chờ đang mở" : "Open orders"}
                tabIndex={0}
                className={cn(
                  "flex-1 min-h-0 overscroll-contain scrollbar-thin p-1 sm:p-1.5 overflow-y-auto",
                )}
              >
                <div data-dock-measure="true" className="flex flex-col gap-1">
                  {filteredOpenOrders.map((ord) => renderOrderSpectrumCard(ord, "d"))}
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
            data={filteredOpenOrders}
            columns={openOrderColumns}
            rowKey={(ord) => ord.orderId}
            onRowClick={(ord) => onSelectSymbol(toChartermDisplaySymbol(ord.asset, ord.base))}
            emptyText={isVi ? "Không có lệnh chờ nào đang mở" : "No open orders"}
            containerClassName="flex flex-1 min-h-0 border-0 rounded-none bg-transparent"
          />
        )}
      </DockViewTransition>
    </div>
  );
}
