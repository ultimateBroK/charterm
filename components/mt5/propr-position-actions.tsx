"use client";

import React, { useEffect, useMemo, useState } from "react";
import { SlidersHorizontalIcon } from "lucide-react";
import type { Mt5AccountSummary, Mt5Position } from "@/lib/mt5/types";
import type {
  ProprAccountSummary,
  ProprDailyMetrics,
  ProprOrder,
  ProprOrderSide,
  ProprPosition,
} from "@/lib/propr/types";
import { deriveProprLiveMetrics, resolveProprPositionValue, toFiniteNumber } from "@/lib/propr/metrics";
import { resolveProprAsset } from "@/lib/propr/symbol-map";
import { emitProprOrdersChanged } from "@/lib/propr/optimistic-sync";
import { unlockTradingAudio } from "@/lib/audio/trading-sound";
import { formatProprQuantity } from "@/lib/propr/volume-unit";
import { computePositionPassAndBreachPrices } from "@/components/shell/context-rail/propr-order-math";
import {
  DottedMetricLabel,
  ProprTpSlEditor,
  useProprTpSlState,
} from "@/components/trading/propr-tpsl-editor";
import { DirectionBadge, VolumeDisplay } from "@/components/trading/trading-atoms";
import { Alert } from "@/components/panelui/alert";
import { Button } from "@/components/panelui/button";
import { Dialog } from "@/components/panelui/dialog";
import { TooltipProvider } from "@/components/panelui/tooltip";
import { cn } from "@/lib/utils";

export interface ProprPositionActionsProps {
  position: Mt5Position;
  proprPosition: ProprPosition;
  proprAccountId: string;
  proprOpenOrders?: readonly ProprOrder[];
  proprAccount?: ProprAccountSummary | null;
  proprDailyMetrics?: ProprDailyMetrics | null;
  allProprPositions?: readonly ProprPosition[];
  account?: Mt5AccountSummary | null;
  isVi: boolean;
  compact?: boolean;
  /** Phones: fill the row with two equal, 32px-tall touch targets; `sm+` falls back to inline compact buttons. */
  stretch?: boolean;
  /** Terse labels (`Edit TP/SL`, `Close`) for the two-tier position card. */
  short?: boolean;
  onUpdated?: () => void;
}

/**
 * Inline Propr-only execution actions on open positions: full 3-tab TP/SL configurator or Market Close.
 */
export function ProprPositionActions({
  position,
  proprPosition,
  proprAccountId,
  proprOpenOrders,
  proprAccount,
  proprDailyMetrics,
  allProprPositions,
  account,
  isVi,
  compact = false,
  stretch = false,
  short = false,
  onUpdated,
}: ProprPositionActionsProps) {
  const [tpSlOpen, setTpSlOpen] = useState(false);
  const [savingTpSl, setSavingTpSl] = useState(false);
  const [closing, setClosing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const assetMeta = resolveProprAsset(position.symbol || proprPosition.asset);
  const qty = Math.abs(toFiniteNumber(proprPosition.quantity, position.volume));
  const entryPrice = toFiniteNumber(proprPosition.entryPrice, position.openPrice);
  const markPrice =
    position.currentPrice > 0
      ? position.currentPrice
      : toFiniteNumber(proprPosition.markPrice, entryPrice);
  const positionValue = resolveProprPositionValue({
    quantity: qty,
    markPrice,
    entryPrice,
    fallbackNotional: proprPosition.notionalValue,
  });
  const isLong = proprPosition.positionSide === "long";
  const side: ProprOrderSide = isLong ? "buy" : "sell";

  const matchingOrders = useMemo(() => {
    if (!proprOpenOrders || proprOpenOrders.length === 0) return [];
    return proprOpenOrders.filter((ord) => {
      const st = String(ord.status || "").toLowerCase();
      if (st !== "open" && st !== "pending" && st !== "partially_filled") return false;
      if (!ord.reduceOnly) return false;
      if (ord.positionId && ord.positionId !== proprPosition.positionId) return false;
      if (!ord.positionId && ord.asset.toUpperCase() !== assetMeta.asset.toUpperCase()) return false;
      const t = String(ord.type || "").toLowerCase();
      return (
        t === "take_profit_market" ||
        t === "take_profit_limit" ||
        t === "stop_market" ||
        t === "stop_limit"
      );
    });
  }, [proprOpenOrders, proprPosition.positionId, assetMeta.asset]);

  const tpSlState = useProprTpSlState({
    enabled: tpSlOpen,
    side,
    refPrice: entryPrice > 0 ? entryPrice : markPrice,
    quantityBase: qty,
    priceDecimals: assetMeta.priceDecimals,
    qtyStep: assetMeta.qtyStep,
  });

  useEffect(() => {
    if (!tpSlOpen) return;
    setActionError(null);
    tpSlState.resetFromOrders(matchingOrders, position.tp, position.sl);
    // Re-hydrate only when dialog opens or underlying matching orders change while opening
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tpSlOpen]);

  const { estimatedPassPrice, estimatedBreachPrice, positionEquity } = useMemo(() => {
    if (proprAccount) {
      const derived = deriveProprLiveMetrics({
        account: proprAccount,
        positions: allProprPositions ?? [proprPosition],
        dailyMetrics: proprDailyMetrics ?? null,
      });
      const derivedPos = derived.positions.find(
        (p) => p.positionId === proprPosition.positionId,
      );
      return {
        ...computePositionPassAndBreachPrices({
          side,
          entryPrice,
          quantityBase: qty,
          equity: derived.risk.equity,
          positionUnrealizedPnl: derivedPos?.unrealizedPnl ?? position.profit,
          dailyLimit: derived.risk.dailyLimit,
          ddLimit: derived.risk.ddLimit,
          profitTargetEquity: derived.risk.profitTargetEquity,
        }),
        positionEquity: derived.risk.equity,
      };
    }
    const equity = account?.equity ?? 0;
    const initBal = account?.initialBalance ?? equity;
    return {
      ...computePositionPassAndBreachPrices({
        side,
        entryPrice,
        quantityBase: qty,
        equity,
        positionUnrealizedPnl: position.profit,
        dailyLimit: (account?.dailyStartingEquity ?? initBal) * 0.97,
        ddLimit: initBal * 0.94,
        profitTargetEquity: initBal > 0 ? initBal * 1.1 : null,
      }),
      positionEquity: equity,
    };
  }, [
    proprAccount,
    allProprPositions,
    proprPosition,
    proprDailyMetrics,
    side,
    entryPrice,
    qty,
    position.profit,
    account,
  ]);

  const handleConfirmTpSl = async () => {
    unlockTradingAudio();
    setActionError(null);
    const legs = tpSlState.activeConditionalLegs;

    if (markPrice > 0) {
      for (const leg of legs) {
        if (leg.kind === "tp") {
          const ok = isLong ? leg.triggerPrice > markPrice : leg.triggerPrice < markPrice;
          if (!ok) {
            setActionError(
              isVi
                ? `Take Profit (${leg.triggerPrice}) phải ${isLong ? "lớn hơn" : "nhỏ hơn"} Mark Price (${markPrice.toFixed(assetMeta.priceDecimals)}).`
                : `Take Profit (${leg.triggerPrice}) must be ${isLong ? "above" : "below"} Mark Price (${markPrice.toFixed(assetMeta.priceDecimals)}).`,
            );
            return;
          }
        } else {
          const ok = isLong ? leg.triggerPrice < markPrice : leg.triggerPrice > markPrice;
          if (!ok) {
            setActionError(
              isVi
                ? `Stop Loss (${leg.triggerPrice}) phải ${isLong ? "nhỏ hơn" : "lớn hơn"} Mark Price (${markPrice.toFixed(assetMeta.priceDecimals)}).`
                : `Stop Loss (${leg.triggerPrice}) must be ${isLong ? "below" : "above"} Mark Price (${markPrice.toFixed(assetMeta.priceDecimals)}).`,
            );
            return;
          }
        }
      }
    }

    setSavingTpSl(true);
    try {
      const res = await fetch("/api/propr/orders", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountId: proprAccountId,
          symbol: position.symbol || proprPosition.asset,
          positionId: proprPosition.positionId,
          positionSide: proprPosition.positionSide,
          quantity: qty,
          conditionalLegs: legs,
          markPrice: markPrice > 0 ? markPrice : null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || `HTTP ${res.status}`);
      }
      emitProprOrdersChanged({
        kind: "tpsl_updated",
        accountId: proprAccountId,
        positionId: proprPosition.positionId,
        cancelledOrderIds: Array.isArray(json.cancelledOrderIds) ? json.cancelledOrderIds : [],
        createdOrders: Array.isArray(json.orders) ? json.orders : [],
        symbol: position.symbol || assetMeta.base,
        positionSide: proprPosition.positionSide,
        quantity: qty,
        markPrice: markPrice > 0 ? markPrice : undefined,
      });
      setTpSlOpen(false);
      onUpdated?.();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to update TP/SL");
    } finally {
      setSavingTpSl(false);
    }
  };

  const handleClosePosition = async () => {
    unlockTradingAudio();
    setActionError(null);
    setClosing(true);
    try {
      const res = await fetch("/api/propr/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountId: proprAccountId,
          symbol: position.symbol || proprPosition.asset,
          orderKind: "market",
          side: isLong ? "sell" : "buy",
          quantity: qty,
          markPrice: markPrice > 0 ? markPrice : null,
          timeInForce: "IOC",
          reduceOnly: true,
          closePosition: true,
          positionId: proprPosition.positionId,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || `HTTP ${res.status}`);
      }
      emitProprOrdersChanged({
        kind: "orders_created",
        accountId: proprAccountId,
        createdOrders: Array.isArray(json.orders) ? json.orders : [],
        reduceOnly: true,
        closePosition: true,
        positionId: proprPosition.positionId,
        symbol: position.symbol || assetMeta.base,
        quantity: qty,
        markPrice: markPrice > 0 ? markPrice : undefined,
        estimatedPnl: position.profit,
      });
      onUpdated?.();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to close position");
    } finally {
      setClosing(false);
    }
  };

  const dec = assetMeta.priceDecimals;
  const formatPx = (value: number) =>
    value.toLocaleString("en-US", {
      minimumFractionDigits: dec,
      maximumFractionDigits: dec,
    });

  return (
    <>
      <div
        className={cn(
          "items-center gap-1 shrink-0",
          stretch ? "flex w-full gap-2 sm:inline-flex sm:w-auto sm:gap-1" : "inline-flex",
        )}
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <Button
          type="button"
          variant="outline"
          size="xs"
          onClick={() => setTpSlOpen(true)}
          title={isVi ? "Chỉnh sửa Chốt lời / Cắt lỗ lệnh Propr" : "Edit Take Profit / Stop Loss for Propr position"}
          className={cn(
            "h-6 px-2 gap-1 text-micro font-medium border-border/70 bg-card/70 hover:bg-card whitespace-nowrap",
            compact && "h-6 px-1.5 text-micro",
            stretch && "flex-1 h-8 rounded-lg text-xs sm:flex-none sm:h-7 sm:rounded-md sm:text-xs",
            short && "bg-background hover:bg-muted/60",
          )}
        >
          <SlidersHorizontalIcon className="size-3 text-muted-foreground" />
          <span>
            {compact ? "TP/SL" : short ? (isVi ? "Sửa TP/SL" : "Edit TP/SL") : isVi ? "Chỉnh TP / SL" : "Edit TP / SL"}
          </span>
        </Button>

        <Button
          type="button"
          variant="outline"
          size="xs"
          loading={closing}
          disabled={closing}
          onClick={() => void handleClosePosition()}
          title={
            actionError
              ? actionError
              : isVi
                ? `Đóng vị thế ${formatProprQuantity(qty)} ${assetMeta.base} theo giá Market`
                : `Market close ${formatProprQuantity(qty)} ${assetMeta.base}`
          }
          className={cn(
            "h-6 px-2 text-micro font-semibold border-bear/35 bg-bear/10 text-bear hover:not-disabled:bg-bear/20 hover:not-disabled:border-bear/60 whitespace-nowrap",
            compact && "h-6 px-1.5 text-micro",
            stretch && "flex-1 h-8 rounded-lg text-xs sm:flex-none sm:h-7 sm:rounded-md sm:text-xs",
            short && "bg-transparent",
          )}
        >
          {closing
            ? "..."
            : compact || short
              ? isVi
                ? "Đóng"
                : "Close"
              : isVi
                ? "Đóng vị thế"
                : "Close Position"}
        </Button>
      </div>

      <Dialog open={tpSlOpen} onOpenChange={setTpSlOpen}>
        <Dialog.Content
          size="md"
          variant="inset"
          onClick={(e) => e.stopPropagation()}
          className="sm:max-w-[460px]"
        >
          <TooltipProvider>
            <Dialog.Header
              title={
                <span className="inline-flex items-center gap-2 font-sans text-kpi-sm font-semibold tracking-tight text-foreground">
                  <span>{isVi ? "Quản trị TP / SL" : "TP / SL"}</span>
                  {position.ticket > 0 && (
                    <span className="font-mono text-caption font-medium text-muted-foreground tabular-nums">
                      #{position.ticket}
                    </span>
                  )}
                </span>
              }
              description={
                <span className="mt-1 inline-flex flex-wrap items-center gap-1.5 text-caption">
                  <span className="font-mono font-semibold text-foreground">
                    {position.symbol || assetMeta.base}
                  </span>
                  <DirectionBadge type={isLong ? "LONG" : "SHORT"} size="xs" />
                  <VolumeDisplay
                    volume={qty}
                    unit={assetMeta.base}
                    size="xs"
                    className="font-mono font-medium text-muted-foreground"
                  />
                </span>
              }
            />

            <Dialog.Body>
              {/* 2-Row PanelUI Crosshair Telemetry Strip */}
              <div className="rounded-xl border border-border/65 bg-muted/35 dark:bg-white/[0.025] overflow-hidden">
                <div className="grid grid-cols-3 divide-x divide-border/55 border-b border-border/55">
                  <div className="flex flex-col gap-0.5 px-3 py-2 min-w-0">
                    <span className="font-sans text-micro text-muted-foreground truncate">
                      {isVi ? "Giá vào" : "Entry"}
                    </span>
                    <span className="font-mono text-caption font-semibold tabular-nums text-foreground truncate">
                      {entryPrice > 0 ? formatPx(entryPrice) : "—"}
                    </span>
                  </div>
                  <div className="flex flex-col gap-0.5 px-3 py-2 min-w-0">
                    <span className="font-sans text-micro text-muted-foreground truncate">
                      {isVi ? "Giá TT" : "Mark"}
                    </span>
                    <span className="font-mono text-caption font-semibold tabular-nums text-foreground truncate">
                      {markPrice > 0 ? formatPx(markPrice) : "—"}
                    </span>
                  </div>
                  <div className="flex flex-col gap-0.5 px-3 py-2 min-w-0">
                    <span className="font-sans text-micro text-muted-foreground truncate">
                      {isVi ? "Giá trị" : "Value"}
                    </span>
                    <span className="font-mono text-caption font-semibold tabular-nums text-foreground truncate">
                      {positionValue > 0
                        ? `$${positionValue.toLocaleString("en-US", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}`
                        : "—"}
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-2 divide-x divide-border/55">
                  <div className="flex items-center justify-between gap-2 px-3 py-1.5 min-w-0 text-micro">
                    <DottedMetricLabel
                      label={isVi ? "Giá đạt mục tiêu" : "Est. Pass"}
                      className="text-muted-foreground truncate"
                      tooltip={
                        isVi
                          ? "Mức giá ước tính giúp tài khoản chạm mục tiêu lợi nhuận (Profit Target)."
                          : "Estimated price where your account equity reaches the challenge profit target."
                      }
                    />
                    <span className="font-mono font-semibold tabular-nums text-bull shrink-0">
                      {estimatedPassPrice != null ? formatPx(estimatedPassPrice) : "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 px-3 py-1.5 min-w-0 text-micro">
                    <DottedMetricLabel
                      label={isVi ? "Giá vi phạm" : "Est. Breach"}
                      className="text-muted-foreground truncate"
                      tooltip={
                        isVi
                          ? "Mức giá ước tính chạm giới hạn Daily Loss hoặc Max Drawdown."
                          : "Estimated mark price where account equity breaches your tighter daily or max drawdown limit."
                      }
                    />
                    <span className="font-mono font-semibold tabular-nums text-bear shrink-0">
                      {estimatedBreachPrice != null ? formatPx(estimatedBreachPrice) : "—"}
                    </span>
                  </div>
                </div>
              </div>

              {actionError && (
                <Alert variant="plain" tone="destructive">
                  <Alert.Icon />
                  <Alert.Description className="text-caption">{actionError}</Alert.Description>
                </Alert>
              )}

              {/* Shared 3-Tab TP/SL Configurator */}
              <ProprTpSlEditor
                state={tpSlState}
                variant="position"
                side={side}
                refPrice={entryPrice > 0 ? entryPrice : markPrice}
                quantityBase={qty}
                assetMeta={assetMeta}
                equityUsd={positionEquity}
                markPrice={markPrice}
                isVi={isVi}
              />
            </Dialog.Body>

            <Dialog.Footer>
              <Dialog.Close render={<Button variant="secondary" />}>
                {isVi ? "Hủy" : "Cancel"}
              </Dialog.Close>
              <Button
                type="button"
                loading={savingTpSl}
                disabled={savingTpSl}
                onClick={() => void handleConfirmTpSl()}
              >
                {savingTpSl
                  ? isVi
                    ? "Đang lưu..."
                    : "Saving..."
                  : isVi
                    ? "Lưu thay đổi"
                    : "Save changes"}
              </Button>
            </Dialog.Footer>
          </TooltipProvider>
        </Dialog.Content>
      </Dialog>
    </>
  );
}
