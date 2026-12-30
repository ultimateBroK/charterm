"use client";

import { ChevronsUpDownIcon } from "lucide-react";
import { sanitizeDecimalInput } from "@/components/shell/context-rail/propr-order-math";
import { Button } from "@/components/panelui/button";
import { Input } from "@/components/panelui/input";
import { Tabs } from "@/components/panelui/tabs";
import { formatPrice, formatUsd } from "@charterm/ui/format";
import { cn } from "@/lib/utils";
import type { TpSlEditorModel } from "./propr-tpsl-editor";
import { StackedInputBox } from "./stacked-input-box";

export function RiskRewardEditor({ model }: { model: TpSlEditorModel }) {
  const {
    tabContentClass, quantityBase, isVi, isCompact, assetMeta, state, numericInputClass, isPos,
    renderRiskRewardLadder,
  } = model;

  return (
    <>
      {/* Tab 2: Risk/Reward */}
      <Tabs.Content
        keepMounted
        value="risk_reward"
        className={tabContentClass}
      >
        {quantityBase <= 0 && (
          <p className="text-micro font-medium text-warn">
            {isVi ? "Hãy nhập khối lượng lệnh trước" : "Set a trade quantity first"}
          </p>
        )}
        <div className={cn("grid grid-cols-2", isCompact ? "gap-1.5" : "gap-2")}>
          <StackedInputBox
            compact={isCompact}
            label="Stop Loss"
            addonEnd={
              <span className="shrink-0 text-micro font-medium text-muted-foreground select-none">
                {assetMeta.quote}
              </span>
            }
          >
            <Input
              type="text"
              inputMode="decimal"
              placeholder="0"
              value={state.rrSlUsdInput}
              onChange={(e) => state.setRrSlUsdInput(sanitizeDecimalInput(e.target.value, 2))}
              aria-label="Stop loss risk USDC"
              className={cn(numericInputClass, "text-right")}
            />
          </StackedInputBox>

          <StackedInputBox
            compact={isCompact}
            label="Take Profit"
            addonEnd={
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => state.setRrRewardUnit((u) => (u === "usd" ? "rr" : "usd"))}
                className="h-5 px-1 gap-0.5 text-micro font-semibold text-muted-foreground shrink-0"
                title="Toggle USDC / R:R"
              >
                <span>{state.rrRewardUnit === "usd" ? assetMeta.quote : "R"}</span>
                <ChevronsUpDownIcon className="size-2.5" />
              </Button>
            }
          >
            <Input
              type="text"
              inputMode="decimal"
              placeholder="0"
              value={state.rrTpInput}
              onChange={(e) => state.setRrTpInput(sanitizeDecimalInput(e.target.value, 2))}
              aria-label="Take profit reward"
              className={cn(numericInputClass, "text-right")}
            />
          </StackedInputBox>
        </div>

        <div className={cn("grid grid-cols-2 gap-x-3 text-micro pt-0.5", isCompact ? "gap-y-1" : "gap-y-1.5")}>
          <div className="flex items-center justify-between gap-1">
            <span className="text-muted-foreground">TP Trig</span>
            <span className="font-mono font-semibold tabular-nums text-foreground">
              {state.rrComputed.tpTrigger
                ? formatPrice(state.rrComputed.tpTrigger, assetMeta.priceDecimals)
                : "—"}
            </span>
          </div>
          <div className="flex items-center justify-between gap-1">
            <span className="text-muted-foreground">TP PnL</span>
            <span className="font-mono font-semibold tabular-nums text-bull">
              {state.rrComputed.tpGainUsd ? `+${formatUsd(state.rrComputed.tpGainUsd)}` : "—"}
            </span>
          </div>
          <div className="flex items-center justify-between gap-1">
            <span className="text-muted-foreground">SL Trig</span>
            <span className="font-mono font-semibold tabular-nums text-foreground">
              {state.rrComputed.slTrigger
                ? formatPrice(state.rrComputed.slTrigger, assetMeta.priceDecimals)
                : "—"}
            </span>
          </div>
          <div className="flex items-center justify-between gap-1">
            <span className="text-muted-foreground">SL Loss</span>
            <span className="font-mono font-semibold tabular-nums text-bear">
              {state.rrComputed.slLossUsd ? `-${formatUsd(state.rrComputed.slLossUsd)}` : "—"}
            </span>
          </div>
        </div>
        {isPos &&
          renderRiskRewardLadder(
            state.rrComputed.slTrigger ?? null,
            state.rrComputed.tpTrigger ?? null,
            state.rrComputed.slLossUsd != null &&
              state.rrComputed.tpGainUsd != null &&
              state.rrComputed.slLossUsd > 0 &&
              state.rrComputed.tpGainUsd > 0
              ? state.rrComputed.tpGainUsd / state.rrComputed.slLossUsd
              : null,
          )}
      </Tabs.Content>
    </>
  );
}
