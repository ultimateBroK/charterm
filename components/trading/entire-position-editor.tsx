"use client";

import { ChevronsUpDownIcon, XIcon } from "lucide-react";
import { CollapsibleContent } from "@/components/panelui/collapsible-motion";
import { sanitizeDecimalInput } from "@/components/shell/context-rail/propr-order-math";
import { Button } from "@/components/panelui/button";
import { Input } from "@/components/panelui/input";
import { Tabs } from "@/components/panelui/tabs";
import { formatSignedUsd } from "@charterm/ui/format";
import { cn } from "@/lib/utils";
import type { TpSlEditorModel } from "./propr-tpsl-editor";
import { StackedInputBox } from "./stacked-input-box";

export function EntirePositionEditor({ model }: { model: TpSlEditorModel }) {
  const {
    tabContentClass, isCompact, state, assetMeta, numericInputClass, entireTpMetrics, isPos,
    hasValidSlRisk, entireRrRatio, applyRMultiplePreset, refPrice, quantityBase, equityUsd,
    applyEquityPreset, entireSlMetrics, estimatedNetSl, breakEvenPrice, breakEvenHint, isVi, renderRiskRewardLadder, activeSlNum,
    activeTpNum,
  } = model;
  const displayedSlPnl = estimatedNetSl ?? entireSlMetrics?.estPnl ?? 0;

  return (
    <>
      {/* Tab 1: Entire / Entire Position */}
      <Tabs.Content
        keepMounted
        value="entire"
        className={tabContentClass}
      >
        <div className="flex flex-col">
          <div className={cn("flex items-center justify-between gap-2", isCompact ? "mb-1" : "mb-1.5")}>
            <span className="text-micro font-semibold text-bull">Take Profit</span>
            <div className="inline-flex items-center gap-1.5">
              {state.tpTriggerInput && (
                <button
                  type="button"
                  onClick={() => state.handleTpTriggerChange("")}
                  aria-label="Clear Take Profit"
                  className="rounded-sm text-muted-foreground hover:text-foreground cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <XIcon className="size-3" />
                </button>
              )}
              {!state.tpAddLimit && (
                <button
                  type="button"
                  onClick={() => state.setTpAddLimit(true)}
                  className="rounded-sm text-micro font-medium text-muted-foreground hover:text-foreground cursor-pointer transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  + Limit
                </button>
              )}
            </div>
          </div>
          <div className={cn("grid grid-cols-2 min-w-0", isCompact ? "gap-1.5" : "gap-2")}>
            <StackedInputBox
              compact={isCompact}
              label="Trigger"
              addonEnd={
                <span className="shrink-0 text-micro font-medium text-muted-foreground select-none">
                  {assetMeta.quote}
                </span>
              }
            >
              <Input
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                value={state.tpTriggerInput}
                onChange={(e) =>
                  state.handleTpTriggerChange(
                    sanitizeDecimalInput(e.target.value, assetMeta.priceDecimals + 2),
                  )
                }
                aria-label="Take profit trigger price"
                className={numericInputClass}
              />
            </StackedInputBox>

            <StackedInputBox
              compact={isCompact}
              label="Gain"
              hint="Offset"
              headerAction={
                entireTpMetrics ? (
                  <span
                    data-slot="tp-est-pnl"
                    className={cn(
                      "text-micro font-semibold tabular-nums leading-none",
                      entireTpMetrics.estPnl >= 0 ? "text-bull" : "text-bear",
                    )}
                  >
                    {state.tpOffsetUnit === "percent"
                      ? formatSignedUsd(entireTpMetrics.estPnl)
                      : `${entireTpMetrics.distancePct >= 0 ? "+" : ""}${entireTpMetrics.distancePct.toFixed(2)}%`}
                  </span>
                ) : undefined
              }
              addonEnd={
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={state.toggleTpOffsetUnit}
                  className="h-5 px-1 gap-0.5 text-micro font-semibold text-muted-foreground shrink-0"
                  title="Toggle % / $"
                >
                  <span>{state.tpOffsetUnit === "percent" ? "%" : "$"}</span>
                  <ChevronsUpDownIcon className="size-2.5" />
                </Button>
              }
            >
              <Input
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                value={state.tpOffsetInput}
                onFocus={() => state.setTpOffsetFocused(true)}
                onBlur={() => state.setTpOffsetFocused(false)}
                onChange={(e) => state.handleTpOffsetChange(sanitizeDecimalInput(e.target.value, 2))}
                aria-label="Take profit offset"
                className={numericInputClass}
              />
            </StackedInputBox>
          </div>
          <CollapsibleContent open={state.tpAddLimit} keepMountedAfterOpen fast innerClassName="pt-1.5 pb-0.5">
            <StackedInputBox
              compact={isCompact}
              label="Limit"
              hint="(optional)"
              headerAction={
                <button
                  type="button"
                  onClick={() => {
                    state.setTpAddLimit(false);
                    state.setTpLimitInput("");
                  }}
                  className="rounded-sm text-micro font-medium text-muted-foreground hover:text-foreground cursor-pointer transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Remove
                </button>
              }
              addonEnd={
                <span className="shrink-0 text-micro font-medium text-muted-foreground select-none">
                  {assetMeta.quote}
                </span>
              }
            >
              <Input
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                value={state.tpLimitInput}
                onChange={(e) =>
                  state.setTpLimitInput(
                    sanitizeDecimalInput(e.target.value, assetMeta.priceDecimals + 2),
                  )
                }
                aria-label="Take profit limit price"
                className={numericInputClass}
              />
            </StackedInputBox>
          </CollapsibleContent>
          {isPos && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1">
              {hasValidSlRisk
                ? [1, 2, 3].map((r) => {
                    const matches =
                      entireRrRatio !== null && Math.abs(entireRrRatio - r) < 0.03;
                    return (
                      <Button
                        key={`propr-tp-${r}r`}
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => applyRMultiplePreset(r)}
                        className={cn(
                          "h-6 rounded-md px-2 font-mono text-micro tabular-nums",
                          matches
                            ? "border-bull/50 bg-bull/12 text-bull font-semibold"
                            : "text-muted-foreground hover:text-bull hover:border-bull/40",
                        )}
                      >
                        {r}R
                      </Button>
                    );
                  })
                : [1, 2, 3].map((pct) => (
                    <Button
                      key={`propr-tp-${pct}p`}
                      type="button"
                      size="xs"
                      variant="outline"
                      disabled={refPrice <= 0 || quantityBase <= 0 || equityUsd <= 0}
                      onClick={() => applyEquityPreset("tp", pct)}
                      className="h-6 rounded-md px-2 font-mono text-micro tabular-nums text-muted-foreground hover:text-bull hover:border-bull/40"
                    >
                      +{pct}%
                    </Button>
                  ))}
            </div>
          )}
        </div>

        <div className="flex flex-col">
          <div className={cn("flex items-center justify-between gap-2", isCompact ? "mb-1" : "mb-1.5")}>
            <span className="text-micro font-semibold text-bear">Stop Loss</span>
            <div className="inline-flex items-center gap-1.5">
              {state.slTriggerInput && (
                <button
                  type="button"
                  onClick={() => state.handleSlTriggerChange("")}
                  aria-label="Clear Stop Loss"
                  className="rounded-sm text-muted-foreground hover:text-foreground cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <XIcon className="size-3" />
                </button>
              )}
              {!state.slAddLimit && (
                <button
                  type="button"
                  onClick={() => state.setSlAddLimit(true)}
                  className="rounded-sm text-micro font-medium text-muted-foreground hover:text-foreground cursor-pointer transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  + Limit
                </button>
              )}
            </div>
          </div>
          <div className={cn("grid grid-cols-2 min-w-0", isCompact ? "gap-1.5" : "gap-2")}>
            <StackedInputBox
              compact={isCompact}
              label="Trigger"
              addonEnd={
                <span className="shrink-0 text-micro font-medium text-muted-foreground select-none">
                  {assetMeta.quote}
                </span>
              }
            >
              <Input
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                value={state.slTriggerInput}
                onChange={(e) =>
                  state.handleSlTriggerChange(
                    sanitizeDecimalInput(e.target.value, assetMeta.priceDecimals + 2),
                  )
                }
                aria-label="Stop loss trigger price"
                className={numericInputClass}
              />
            </StackedInputBox>

            <StackedInputBox
              compact={isCompact}
              label="Loss"
              hint="Offset"
              headerAction={
                entireSlMetrics ? (
                  <span
                    data-slot="sl-est-pnl"
                    className={cn(
                      "text-micro font-semibold tabular-nums leading-none",
                      Math.abs(displayedSlPnl) < 0.005 ? "text-muted-foreground" : displayedSlPnl > 0 ? "text-bull" : "text-bear",
                    )}
                  >
                    {state.slOffsetUnit === "percent"
                      ? `${estimatedNetSl == null ? "" : isVi ? "Ròng " : "Net "}${formatSignedUsd(displayedSlPnl)}`
                      : `${entireSlMetrics.distancePct >= 0 ? "+" : ""}${entireSlMetrics.distancePct.toFixed(2)}%`}
                  </span>
                ) : undefined
              }
              addonEnd={
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={state.toggleSlOffsetUnit}
                  className="h-5 px-1 gap-0.5 text-micro font-semibold text-muted-foreground shrink-0"
                  title="Toggle % / $"
                >
                  <span>{state.slOffsetUnit === "percent" ? "%" : "$"}</span>
                  <ChevronsUpDownIcon className="size-2.5" />
                </Button>
              }
            >
              <Input
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                value={state.slOffsetInput}
                onFocus={() => state.setSlOffsetFocused(true)}
                onBlur={() => state.setSlOffsetFocused(false)}
                onChange={(e) => state.handleSlOffsetChange(sanitizeDecimalInput(e.target.value, 2))}
                aria-label="Stop loss offset"
                className={numericInputClass}
              />
            </StackedInputBox>
          </div>
          <CollapsibleContent open={state.slAddLimit} keepMountedAfterOpen fast innerClassName="pt-1.5 pb-0.5">
            <StackedInputBox
              compact={isCompact}
              label="Limit"
              hint="(optional)"
              headerAction={
                <button
                  type="button"
                  onClick={() => {
                    state.setSlAddLimit(false);
                    state.setSlLimitInput("");
                  }}
                  className="rounded-sm text-micro font-medium text-muted-foreground hover:text-foreground cursor-pointer transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Remove
                </button>
              }
              addonEnd={
                <span className="shrink-0 text-micro font-medium text-muted-foreground select-none">
                  {assetMeta.quote}
                </span>
              }
            >
              <Input
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                value={state.slLimitInput}
                onChange={(e) =>
                  state.setSlLimitInput(
                    sanitizeDecimalInput(e.target.value, assetMeta.priceDecimals + 2),
                  )
                }
                aria-label="Stop loss limit price"
                className={numericInputClass}
              />
            </StackedInputBox>
          </CollapsibleContent>
          {isPos && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1">
              <Button
                type="button"
                size="xs"
                variant="outline"
                disabled={breakEvenPrice === null}
                onClick={() => {
                  if (breakEvenPrice === null) return;
                  model.onBreakEven?.(breakEvenPrice);
                  state.setSlAddLimit(false);
                  state.setSlLimitInput("");
                  state.handleSlTriggerChange(breakEvenPrice.toFixed(assetMeta.priceDecimals));
                }}
                title={breakEvenHint}
                className="h-6 rounded-md px-2 font-mono text-micro text-muted-foreground hover:text-foreground"
              >
                BE
              </Button>
              {[0.5, 1, 2].map((pct) => {
                const matches =
                  equityUsd > 0 &&
                  entireSlMetrics !== null &&
                  entireSlMetrics.estPnl < 0 &&
                  Math.abs(((-entireSlMetrics.estPnl / equityUsd) * 100) - pct) < 0.04;
                return (
                  <Button
                    key={`propr-sl-${pct}`}
                    type="button"
                    size="xs"
                    variant="outline"
                    disabled={refPrice <= 0 || quantityBase <= 0 || equityUsd <= 0}
                    onClick={() => applyEquityPreset("sl", pct)}
                    className={cn(
                      "h-6 rounded-md px-2 font-mono text-micro tabular-nums",
                      matches
                        ? "border-bear/50 bg-bear/12 text-bear font-semibold"
                        : "text-muted-foreground hover:text-bear hover:border-bear/40",
                    )}
                  >
                    -{pct}%
                  </Button>
                );
              })}
            </div>
          )}
        </div>
        {isPos &&
          renderRiskRewardLadder(
            Number.isFinite(activeSlNum) && activeSlNum > 0 ? activeSlNum : null,
            Number.isFinite(activeTpNum) && activeTpNum > 0 ? activeTpNum : null,
            entireRrRatio,
          )}
      </Tabs.Content>
    </>
  );
}
