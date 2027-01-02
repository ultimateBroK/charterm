"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ActionIcon } from "@/components/trading/action-icon";
import { formatSignedUsd } from "@charterm/ui/format";
import { canMoveToBreakEven, partialCloseQuantity, proprBreakEvenPrice, proprNetPnl } from "@/lib/propr/position-actions";
import { CircleXIcon, ScissorsIcon, ShieldCheckIcon, SlidersHorizontalIcon } from "lucide-react";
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
import { deskToast } from "@/lib/ui/toaster";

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
  onUpdated?: () => void;
}

type QuickAction = "breakEven" | "partial" | "close";

// A stop-market exit may have a different rate from the entry fill.
// Fetch the same symbol-specific schedule as the order ticket only on demand.
function useExitRate(enabled: boolean, accountId: string, symbol: string) {
  const [result, setResult] = useState<{ key: string; rate: number | null } | null>(null);
  const key = enabled ? new URLSearchParams({ accountId, symbol }).toString() : "";
  useEffect(() => {
    if (!key) {
      setResult(null);
      return;
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    let active = true;
    void fetch(`/api/propr/margin-config?${key}`, { signal: controller.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((data) => {
        const meta = data?.tradingMeta;
        const rate = meta?.takerFeeRateEstimated ? NaN : toFiniteNumber(meta?.takerFeeRate, NaN);
        if (active) setResult({ key, rate: rate >= 0 && rate < 1 ? rate : null });
      })
      .catch(() => { if (active) setResult({ key, rate: null }); })
      .finally(() => clearTimeout(timeout));
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [key]);
  return result?.key === key ? result.rate : undefined;
}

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
  onUpdated,
}: ProprPositionActionsProps) {
  const [tpSlOpen, setTpSlOpen] = useState(false);
  const [editorBe, setEditorBe] = useState<number | null>(null);
  const [savingTpSl, setSavingTpSl] = useState(false);
  const [review, setReview] = useState<{
    kind: QuickAction;
    quantity: number;
    positionId: string;
    accountId: string;
    entry: number;
  } | null>(null);
  const [percent, setPercent] = useState(50);
  const [closing, setClosing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const assetMeta = resolveProprAsset(position.symbol || proprPosition.asset);
  const qty = Math.abs(toFiniteNumber(proprPosition.quantity, position.volume));
  const entryPrice = toFiniteNumber(proprPosition.entryPrice, position.openPrice);
  const markPrice =
    position.currentPrice > 0
      ? position.currentPrice
      : toFiniteNumber(proprPosition.markPrice);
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
    setEditorBe(null);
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

  const busy = closing || savingTpSl;
  const stops = [
    position.sl || 0,
    ...matchingOrders
      .filter((order) => order.type.toLowerCase().startsWith("stop_"))
      .map((order) => Number(order.triggerPrice ?? order.price)),
  ];
  const marketStops = matchingOrders.filter((order) =>
    order.type === "stop_market" && order.positionId === proprPosition.positionId);
  const stopRates = marketStops.map((order) => toFiniteNumber(order.tradingFeeRate, NaN))
    .filter((rate) => rate >= 0 && rate < 1);
  const schedule = useExitRate(
    !stopRates.length && (tpSlOpen || review?.kind === "breakEven"), proprAccountId, position.symbol || proprPosition.asset,
  );
  const lastTaker = toFiniteNumber(proprPosition.lastTakerRate, NaN);
  const takerRate = stopRates.length ? Math.max(...stopRates)
    : schedule === null && lastTaker >= 0 && lastTaker < 1 ? lastTaker : schedule;
  // The display adapter substitutes 0 when a field is absent. Only a reported
  // zero can be used to set a stop without underestimating costs.
  const funding = toFiniteNumber(proprPosition.cumulativeFunding, NaN);
  const paidFees = Math.abs(toFiniteNumber(proprPosition.cumulativeTradingFees, NaN));
  const costs = takerRate != null && Number.isFinite(funding) && Number.isFinite(paidFees)
    ? { paidFees, funding, takerRate }
    : null;
  const breakEven = costs && proprBreakEvenPrice(isLong, entryPrice, qty, assetMeta.priceDecimals, costs);
  const canBreakEven = canMoveToBreakEven(isLong, breakEven, markPrice, stops);
  const watchOnly = !canBreakEven && !proprPosition.autoBreakEven && breakEven !== null &&
    marketStops.length === 1 && matchingOrders.filter(o => o.type.startsWith("stop_")).length === 1 &&
    Number(marketStops[0].quantity) === qty &&
    (Number(marketStops[0].triggerPrice) - breakEven) * (isLong ? 1 : -1) >= 0 &&
    canMoveToBreakEven(isLong, breakEven, markPrice, []);
  const autoHint = isVi ? "Tự siết SL khi funding thay đổi" : "Auto-tighten SL when funding changes";
  const beHint = takerRate === undefined
    ? isVi ? "Đang tải phí đóng lệnh…" : "Loading closing fee…"
    : breakEven == null
      ? isVi ? "Thiếu dữ liệu phí hoặc funding để tính hòa vốn." : "Fee data unavailable for break-even."
      : proprPosition.autoBreakEven && !canBreakEven ? autoHint
      : !canBreakEven
        ? isVi ? "Giá chưa vượt mức hòa vốn hoặc SL đã tốt hơn." : "Price has not cleared break-even or the stop is already protected."
        : autoHint;
  const presets = [25, 50, 75].map((pct) => ({
    pct,
    quantity: partialCloseQuantity(qty, pct, assetMeta),
  }));
  const partialQty = presets.find((option) => option.pct === percent)?.quantity;
  const labels = {
    breakEven: isVi ? "Hòa vốn" : "Break-even",
    partial: isVi ? "Đóng một phần" : "Partial close",
    close: isVi ? "Đóng vị thế" : "Close position",
  };
  const beginReview = (kind: QuickAction) => {
    setActionError(null);
    setPercent(50);
    setReview({ kind, entry: entryPrice, quantity: qty, positionId: proprPosition.positionId, accountId: proprAccountId });
  };
  const stale = review && (review.entry !== entryPrice || review.quantity !== qty || review.positionId !== proprPosition.positionId ||
    review.accountId !== proprAccountId);
  const canConfirm = !busy && !stale && qty > 0 && review &&
    (review.kind === "breakEven" ? canBreakEven || watchOnly : review.kind === "partial" ? !!partialQty : true);

  const handleConfirmTpSl = async (moveToBreakEven = false) => {
    if (busy || (moveToBreakEven && (!canConfirm || breakEven === null))) return;
    unlockTradingAudio();
    setActionError(null);
    const legs = moveToBreakEven ? [] : tpSlState.activeConditionalLegs;
    const editorTracking = tpSlState.mode === "entire" && editorBe !== null &&
      legs.some(leg => leg.kind === "sl" && !leg.limitPrice && leg.triggerPrice === editorBe);
    if (editorTracking && (!canBreakEven || editorBe !== breakEven)) {
      setActionError(isVi ? "Mức BE đã thay đổi. Hãy kiểm tra lại SL." : "Break-even changed. Review the stop again.");
      return;
    }
    const autoBreakEven = (moveToBreakEven || editorTracking) && costs
      ? { entry: entryPrice, funding, rate: costs.takerRate, watchOnly: moveToBreakEven && watchOnly }
      : undefined;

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
          // Explicit legs replace all targets. A standalone slPrice preserves every TP.
          ...(moveToBreakEven ? { slPrice: breakEven } : { conditionalLegs: legs }),
          autoBreakEven,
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
      deskToast.success(
        moveToBreakEven
          ? isVi
            ? `Đã dời SL về hòa vốn (${position.symbol || assetMeta.base})`
            : `Moved SL to break-even (${position.symbol || assetMeta.base})`
          : isVi
            ? `Đã lưu thay đổi TP/SL (${position.symbol || assetMeta.base})`
            : `Saved TP/SL changes (${position.symbol || assetMeta.base})`,
        { duration: 3000 },
      );
      setTpSlOpen(false);
      setReview(null);
      onUpdated?.();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to update TP/SL");
    } finally {
      setSavingTpSl(false);
    }
  };

  const handleClosePosition = async () => {
    if (!canConfirm || !review || review.kind === "breakEven") return;
    const full = review.kind === "close";
    const size = full ? qty : partialQty;
    if (!size || (!full && size >= qty)) return;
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
          quantity: size,
          markPrice: markPrice > 0 ? markPrice : null,
          timeInForce: "IOC",
          reduceOnly: true,
          closePosition: full,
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
        closePosition: full,
        positionId: proprPosition.positionId,
        symbol: position.symbol || assetMeta.base,
        quantity: size,
        markPrice: markPrice > 0 ? markPrice : undefined,
        estimatedPnl: position.profit * (size / qty),
      });
      setReview(null);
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
        className="inline-flex shrink-0 items-center gap-0.5"
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <ActionIcon
          tone="info"
          label={isVi ? "Mục tiêu" : "Targets"}
          hint="TP/SL"
          disabled={busy}
          onClick={() => setTpSlOpen(true)}
        >
          <SlidersHorizontalIcon />
        </ActionIcon>
        <ActionIcon
          tone="protect"
          label={labels.breakEven}
          hint={proprPosition.autoBreakEven ? autoHint : isVi ? "Tính SL sau phí và funding" : "Calculate stop after fees and funding"}
          disabled={busy || qty <= 0 || entryPrice <= 0 || markPrice <= 0}
          onClick={() => beginReview("breakEven")}
        >
          <ShieldCheckIcon />
        </ActionIcon>
        <ActionIcon
          tone="reduce"
          label={labels.partial}
          disabled={busy || !presets.some((option) => option.quantity)}
          onClick={() => beginReview("partial")}
        >
          <ScissorsIcon />
        </ActionIcon>
        <ActionIcon
          tone="close"
          label={labels.close}
          disabled={busy}
          onClick={() => beginReview("close")}
        >
          <CircleXIcon />
        </ActionIcon>
      </div>

      <Dialog open={!!review} onOpenChange={(open) => { if (!open && !busy) setReview(null); }}>
        {review && (
          <Dialog.Content size="sm" onClick={(event) => event.stopPropagation()}>
            <Dialog.Header
              title={labels[review.kind]}
              description={`${position.symbol} · #${position.ticket} · ${position.type} · ${formatProprQuantity(qty, 6)} ${assetMeta.base}`}
            />
            <Dialog.Body>
              {review.kind === "breakEven" ? (
                <>
                  {breakEven !== null && costs && (
                    <>
                      <div className="flex items-center justify-between gap-2 font-mono text-sm">
                        <span>{watchOnly || !canBreakEven ? "BE" : "SL →"} {formatPx(breakEven)}</span>
                        <span className="text-caption">
                          {isVi ? "Ròng dự kiến" : "Est. net"} {formatSignedUsd(proprNetPnl(
                            (breakEven - entryPrice) * (isLong ? qty : -qty), breakEven * qty, costs,
                          ))}
                        </span>
                      </div>
                      <dl className="grid grid-cols-[1fr_auto] gap-x-2 gap-y-1 text-caption tabular-nums">
                        <dt>{isVi ? "Phí đã trả" : "Fees paid"}</dt>
                        <dd className="text-right font-mono">{formatSignedUsd(-paidFees)}</dd>
                        <dt>Funding</dt>
                        <dd className="text-right font-mono">{formatSignedUsd(funding)}</dd>
                        <dt>{isVi ? "Phí đóng dự kiến" : "Est. closing fee"} ({Number((costs.takerRate * 100).toFixed(5))}%)</dt>
                        <dd className="text-right font-mono">{formatSignedUsd(-breakEven * qty * costs.takerRate)}</dd>
                      </dl>
                      <p className="text-caption text-muted-foreground">
                        {watchOnly
                          ? isVi ? "Giữ SL hiện tại và bật theo dõi funding." : "Keep the current stop and enable funding tracking."
                          : isVi ? "Giữ TP và tự siết SL theo funding. Giá khớp có thể trượt." : "Keep TP and auto-tighten SL for funding. Fills may slip."}
                        {!stopRates.length && schedule === null && (isVi ? " Phí theo lần khớp taker gần nhất." : " Fee based on the last taker fill.")}
                      </p>
                    </>
                  )}
                  {!canBreakEven && !watchOnly && <p role="status" className="text-caption">{beHint}</p>}
                </>
              ) : (
                <>
                  {review.kind === "partial" && (
                    <div className="grid grid-cols-3 gap-2">
                      {presets.map(({ pct, quantity }) => (
                        <Button
                          key={pct}
                          size="sm"
                          variant={pct === percent ? "default" : "outline"}
                          aria-pressed={pct === percent}
                          disabled={busy || !quantity}
                          onClick={() => setPercent(pct)}
                        >
                          {pct}%
                        </Button>
                      ))}
                    </div>
                  )}
                  <div className="flex justify-between gap-2 text-caption">
                    <span>{isVi ? "Đóng theo giá thị trường" : "Market close"}</span>
                    <strong className="font-mono">
                      {formatProprQuantity(review.kind === "close" ? qty : partialQty ?? 0, 6)} {assetMeta.base}
                    </strong>
                  </div>
                  <div className="flex justify-between gap-2 text-caption text-muted-foreground">
                    <span>{isVi ? "Còn lại nếu khớp đủ" : "Remaining if filled"}</span>
                    <span className="font-mono">
                      {formatProprQuantity(review.kind === "close" ? 0 : qty - (partialQty ?? 0), 6)} {assetMeta.base}
                    </span>
                  </div>
                </>
              )}
              {stale && <p role="alert">{isVi ? "Vị thế đã thay đổi. Hãy mở lại." : "Position changed. Reopen to review."}</p>}
              {actionError && <p role="alert" className="text-caption text-destructive">{actionError}</p>}
            </Dialog.Body>
            <Dialog.Footer>
              <Dialog.Close render={<Button variant="secondary" disabled={busy} />}>
                {isVi ? "Hủy" : "Cancel"}
              </Dialog.Close>
              <Button
                variant={review.kind === "breakEven" ? "default" : "destructive"}
                loading={busy}
                disabled={!canConfirm}
                onClick={() => review.kind === "breakEven" ? void handleConfirmTpSl(true) : void handleClosePosition()}
              >
                {isVi ? "Xác nhận" : "Confirm"}
              </Button>
            </Dialog.Footer>
          </Dialog.Content>
        )}
      </Dialog>

      <Dialog open={tpSlOpen} onOpenChange={setTpSlOpen}>
        <Dialog.Content
          size="md"
          variant="plain"
          onClick={(e) => e.stopPropagation()}
        >
          <TooltipProvider>
            <Dialog.Header
              title={
                <span className="inline-flex items-center gap-2 font-sans text-kpi-sm font-semibold tracking-tight text-foreground">
                  <span>{isVi ? "Quản trị mục tiêu" : "Price Targets"}</span>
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
                      {isVi ? "Giá thị trường" : "Mark Price"}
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
                breakEvenPrice={canBreakEven ? breakEven : null}
                breakEvenHint={beHint}
                onBreakEven={setEditorBe}
                exitCosts={costs}
                side={side}
                refPrice={entryPrice > 0 ? entryPrice : markPrice}
                quantityBase={qty}
                assetMeta={assetMeta}
                equityUsd={positionEquity}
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
