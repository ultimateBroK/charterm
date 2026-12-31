"use client";

import { EntirePositionEditor } from "./entire-position-editor";
import { RiskRewardEditor } from "./risk-reward-editor";
import { PartialPositionEditor } from "./partial-position-editor";

import { memo, useEffect, useMemo, useState } from "react";
import { useReducedMotion } from "motion/react";
import type { ProprTpSlMode } from "@/lib/propr/order-builder";
import { proprNetPnl, type ProprExitCosts } from "@/lib/propr/position-actions";
import type { ProprOrderSide } from "@/lib/propr/types";
import { computeTpSlEstimatedPnl } from "@/components/shell/context-rail/propr-order-math";
import { Badge } from "@/components/panelui/badge";
import { Tabs } from "@/components/panelui/tabs";
import { Tooltip } from "@/components/panelui/tooltip";
import { formatPrice } from "@charterm/ui/format";
import { cn } from "@/lib/utils";
import type { PartialDraftState, ProprTpSlState } from "./use-propr-tpsl-state";
export { useProprTpSlState, type ProprTpSlState, type ExtendedPartialRow } from "./use-propr-tpsl-state";

export interface ProprTpSlAssetMeta {
  base: string;
  quote: string;
  priceDecimals: number;
  qtyStep: number;
}

/** Shared dotted-underline label with PanelUI tooltip explanation. */
export const DottedMetricLabel = memo(function DottedMetricLabel({
  label,
  tooltip,
  className,
  side = "left",
}: {
  label: string;
  tooltip: string;
  className?: string;
  side?: "top" | "bottom" | "left" | "right";
}) {
  return (
    <Tooltip>
      <Tooltip.Trigger
        render={
          <span
            className={cn(
              "text-muted-foreground underline decoration-dotted decoration-muted-foreground/50 underline-offset-4 cursor-help",
              className,
            )}
          >
            {label}
          </span>
        }
      />
      <Tooltip.Content side={side} arrow={false} sideOffset={6} className="max-w-[240px]">
        <Tooltip.Description>{tooltip}</Tooltip.Description>
      </Tooltip.Content>
    </Tooltip>
  );
});

export { StackedInputBox } from "./stacked-input-box";

/**
 * Shared 3-tab PanelUI TP/SL editor supporting Entire, Risk/Reward, and Partial positions.
 */
function useTpSlEditorModel({
  state,
  variant = "order",
  side,
  refPrice,
  quantityBase,
  assetMeta,
  equityUsd = 0,
  breakEvenPrice = null,
  breakEvenHint,
  onBreakEven,
  exitCosts,
  isVi = false,
}: {
  state: ProprTpSlState;
  variant?: "order" | "position";
  side: ProprOrderSide;
  refPrice: number;
  quantityBase: number;
  assetMeta: ProprTpSlAssetMeta;
  equityUsd?: number;
  breakEvenPrice?: number | null;
  breakEvenHint?: string;
  onBreakEven?: (price: number) => void;
  exitCosts?: ProprExitCosts | null;
  isVi?: boolean;
}) {
  const isBuy = side === "buy";
  const dir = isBuy ? 1 : -1;
  const isPos = variant === "position";
  const isCompact = !isPos;
  const numericInputClass = isCompact
    ? "h-5! px-0! font-sans text-body font-semibold tabular-nums tracking-tight text-foreground placeholder:font-sans placeholder:font-normal placeholder:text-muted-foreground/75"
    : "h-5! px-0! font-mono text-xs font-semibold tabular-nums text-foreground placeholder:font-sans placeholder:font-normal placeholder:text-muted-foreground/75";
  const shouldReduceMotion = useReducedMotion();
  const smoothEase: [number, number, number, number] = [0.22, 1, 0.36, 1];

  const entireTpMetrics = useMemo(
    () =>
      computeTpSlEstimatedPnl({
        side,
        entryPrice: refPrice,
        triggerPrice: Number(state.tpTriggerInput),
        quantityBase,
      }),
    [side, refPrice, state.tpTriggerInput, quantityBase],
  );

  const entireSlMetrics = useMemo(
    () =>
      computeTpSlEstimatedPnl({
        side,
        entryPrice: refPrice,
        triggerPrice: Number(state.slTriggerInput),
        quantityBase,
      }),
    [side, refPrice, state.slTriggerInput, quantityBase],
  );

  const activeSlNum = Number(state.slTriggerInput);
  const activeTpNum = Number(state.tpTriggerInput);
  const hasValidSlRisk =
    refPrice > 0 &&
    Number.isFinite(activeSlNum) &&
    activeSlNum > 0 &&
    (refPrice - activeSlNum) * dir > 0;
  const estimatedNetSl = entireSlMetrics && exitCosts
    ? proprNetPnl(entireSlMetrics.estPnl, activeSlNum * quantityBase, exitCosts)
    : null;

  const entireRrRatio =
    entireSlMetrics &&
    entireTpMetrics &&
    entireSlMetrics.estPnl < 0 &&
    entireTpMetrics.estPnl > 0
      ? entireTpMetrics.estPnl / -entireSlMetrics.estPnl
      : null;

  const applyEquityPreset = (kind: "sl" | "tp", equityPct: number) => {
    if (refPrice <= 0 || quantityBase <= 0 || equityUsd <= 0) return;
    const budgetUsd = (equityUsd * equityPct) / 100;
    const deltaPx = budgetUsd / quantityBase;
    const target = refPrice + (kind === "tp" ? dir : -dir) * deltaPx;
    if (!Number.isFinite(target) || target <= 0) return;
    const formatted = target.toFixed(assetMeta.priceDecimals);
    if (kind === "sl") state.handleSlTriggerChange(formatted);
    else state.handleTpTriggerChange(formatted);
  };

  const applyRMultiplePreset = (multiple: number) => {
    if (!hasValidSlRisk) return;
    const riskDist = (refPrice - activeSlNum) * dir;
    const target = refPrice + dir * riskDist * multiple;
    if (!Number.isFinite(target) || target <= 0) return;
    state.handleTpTriggerChange(target.toFixed(assetMeta.priceDecimals));
  };

  const renderRiskRewardLadder = (
    slPx: number | null,
    tpPx: number | null,
    rr: number | null,
  ) => {
    const validSl = slPx !== null && Number.isFinite(slPx) && slPx > 0 ? slPx : null;
    const validTp = tpPx !== null && Number.isFinite(tpPx) && tpPx > 0 ? tpPx : null;
    if (refPrice <= 0 || (validSl === null && validTp === null)) return null;
    const pts = [refPrice];
    if (validSl !== null) pts.push(validSl);
    if (validTp !== null) pts.push(validTp);
    const min = Math.min(...pts);
    const max = Math.max(...pts);
    const span = Math.max(max - min, Math.pow(10, -assetMeta.priceDecimals) * 10);
    const pad = span * 0.08;
    const lo = min - pad;
    const hi = max + pad;
    const pct = (v: number) => Math.max(2, Math.min(98, ((v - lo) / (hi - lo)) * 100));
    const entryPct = pct(refPrice);
    const slPct = validSl !== null ? pct(validSl) : null;
    const tpPct = validTp !== null ? pct(validTp) : null;
    const rrRounded = rr !== null && Number.isFinite(rr) ? Math.round(rr * 100) : null;
    return (
      <div className="space-y-1.5 rounded-xl border border-border/60 bg-muted/25 dark:bg-white/[0.02] px-3 py-2.5">
        <div className="flex items-center justify-between gap-2 text-micro">
          <span className="font-sans font-medium text-muted-foreground">
            {isVi ? "Tỷ lệ Rủi ro / Lợi nhuận" : "Risk / Reward"}
          </span>
          {rr !== null && rrRounded !== null ? (
            <Badge
              variant={
                rrRounded >= 200
                  ? "success"
                  : rrRounded >= 100
                    ? "secondary"
                    : "warning"
              }
              size="sm"
              className="h-4.5 px-1.5 font-mono tabular-nums text-micro"
            >
              1:{rr.toFixed(2)}
            </Badge>
          ) : (
            <span className="font-mono text-muted-foreground">—</span>
          )}
        </div>
        <div className="relative flex h-3 items-center" aria-hidden="true">
          <div className="relative h-1.5 w-full rounded-full bg-border/60 overflow-hidden">
            {slPct !== null && (
              <div
                className="absolute inset-y-0 bg-bear/70"
                style={{
                  left: `${Math.min(slPct, entryPct)}%`,
                  width: `${Math.abs(entryPct - slPct)}%`,
                }}
              />
            )}
            {tpPct !== null && (
              <div
                className="absolute inset-y-0 bg-bull/75"
                style={{
                  left: `${Math.min(tpPct, entryPct)}%`,
                  width: `${Math.abs(tpPct - entryPct)}%`,
                }}
              />
            )}
          </div>
          <span
            className="absolute h-3 w-0.5 -translate-x-1/2 rounded-full bg-foreground/80"
            style={{ left: `${entryPct}%` }}
            title="Entry"
          />
          {slPct !== null && (
            <span
              className="absolute size-2.5 -translate-x-1/2 rounded-full border-2 border-card bg-bear"
              style={{ left: `${slPct}%` }}
            />
          )}
          {tpPct !== null && (
            <span
              className="absolute size-2.5 -translate-x-1/2 rounded-full border-2 border-card bg-bull"
              style={{ left: `${tpPct}%` }}
            />
          )}
        </div>
        <div className="flex items-center justify-between gap-2 font-mono text-micro tabular-nums text-muted-foreground">
          {isBuy ? (
            <>
              <span className={cn(validSl !== null && "text-bear/90")}>
                SL {validSl !== null ? formatPrice(validSl, assetMeta.priceDecimals) : "—"}
              </span>
              <span className="text-foreground/75">
                {isVi ? "Vào" : "Entry"} {formatPrice(refPrice, assetMeta.priceDecimals)}
              </span>
              <span className={cn(validTp !== null && "text-bull/90")}>
                TP {validTp !== null ? formatPrice(validTp, assetMeta.priceDecimals) : "—"}
              </span>
            </>
          ) : (
            <>
              <span className={cn(validTp !== null && "text-bull/90")}>
                TP {validTp !== null ? formatPrice(validTp, assetMeta.priceDecimals) : "—"}
              </span>
              <span className="text-foreground/75">
                {isVi ? "Vào" : "Entry"} {formatPrice(refPrice, assetMeta.priceDecimals)}
              </span>
              <span className={cn(validSl !== null && "text-bear/90")}>
                SL {validSl !== null ? formatPrice(validSl, assetMeta.priceDecimals) : "—"}
              </span>
            </>
          )}
        </div>
      </div>
    );
  };
  const [cachedPartialDrafts, setCachedPartialDrafts] = useState<{
    tp: PartialDraftState | null;
    sl: PartialDraftState | null;
  }>({ tp: null, sl: null });

  useEffect(() => {
    if (!state.partialDraft) return;
    const d = state.partialDraft;
    setCachedPartialDrafts((prev) =>
      prev[d.kind] === d ? prev : { ...prev, [d.kind]: d },
    );
  }, [state.partialDraft]);

  const tabContentClass = cn(
    "flex flex-col focus-visible:ring-0! focus-visible:ring-offset-0! outline-none!",
    "duration-[180ms]! ease-[cubic-bezier(0.22,1,0.36,1)]!",
    "data-[activation-direction=right]:data-starting-style:translate-x-2! data-[activation-direction=left]:data-starting-style:-translate-x-2!",
    isCompact ? "gap-1.5" : "gap-2.5",
  );

  return {
    tabContentClass, isCompact, state, assetMeta, numericInputClass, entireTpMetrics, isPos,
    hasValidSlRisk, entireRrRatio, applyRMultiplePreset, refPrice, quantityBase, equityUsd,
    applyEquityPreset, entireSlMetrics, estimatedNetSl, breakEvenPrice, breakEvenHint, isVi, renderRiskRewardLadder, activeSlNum,
    activeTpNum, cachedPartialDrafts, side, isBuy, shouldReduceMotion, smoothEase, onBreakEven,
  } as const;
}

export type TpSlEditorModel = ReturnType<typeof useTpSlEditorModel>;

export const ProprTpSlEditor = memo(function ProprTpSlEditor(props: Parameters<typeof useTpSlEditorModel>[0]) {
  const model = useTpSlEditorModel(props);
  const {
    state, isCompact, isPos, isVi,
  } = model;

  return (
    <Tabs
      variant="segmented"
      value={state.mode}
      onValueChange={(v) => state.setMode(v as ProprTpSlMode)}
      className={cn("w-full min-w-0", isCompact ? "gap-1.5" : "gap-3")}
    >
      <Tabs.List
        className={cn(
          "grid w-full grid-cols-3 overflow-x-visible! [mask-image:none]!",
          isCompact
            ? "gap-0.5 p-0.5 rounded-lg border-0! shadow-none! bg-muted/45 [&_[data-slot=tabs-indicator]]:bg-foreground! [&_[data-slot=tabs-indicator]]:ring-0! [&_[data-slot=tabs-indicator]]:duration-[180ms]! [&_[data-slot=tabs-indicator]]:ease-[cubic-bezier(0.22,1,0.36,1)]!"
            : "rounded-xl",
        )}
      >
        <Tabs.Trigger
          value="entire"
          className={cn(
            "w-full min-w-0 px-2 truncate transition-colors duration-150",
            isCompact
              ? "h-6 text-micro font-semibold rounded-md text-foreground/70 hover:text-foreground data-active:text-background!"
              : "h-7 rounded-lg font-sans text-caption font-medium",
          )}
        >
          {isPos ? (isVi ? "Toàn bộ" : "Entire") : "Entire"}
        </Tabs.Trigger>
        <Tabs.Trigger
          value="risk_reward"
          className={cn(
            "w-full min-w-0 px-2 truncate transition-colors duration-150",
            isCompact
              ? "h-6 text-micro font-semibold rounded-md text-foreground/70 hover:text-foreground data-active:text-background!"
              : "h-7 rounded-lg font-sans text-caption font-medium",
          )}
        >
          Risk/Reward
        </Tabs.Trigger>
        <Tabs.Trigger
          value="partial"
          className={cn(
            "w-full min-w-0 px-2 truncate transition-colors duration-150",
            isCompact
              ? "h-6 text-micro font-semibold rounded-md text-foreground/70 hover:text-foreground data-active:text-background!"
              : "h-7 rounded-lg font-sans text-caption font-medium",
          )}
        >
          {isPos ? (isVi ? "Từng phần" : "Partial") : "Partial"}
        </Tabs.Trigger>
      </Tabs.List>

      <EntirePositionEditor model={model} />

      <RiskRewardEditor model={model} />

      <PartialPositionEditor model={model} />
    </Tabs>
  );
});
