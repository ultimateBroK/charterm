"use client";

import { ArrowUpDownIcon } from "lucide-react";
import { FROSTED_PANEL_CARD, FROSTED_PANEL_SUBCARD } from "@/components/panelui/frosted-surface";
import { cn } from "@/lib/utils";
import { Button } from "@/components/panelui/button";
import { Input } from "@/components/panelui/input";
import { Slider } from "@/components/panelui/slider";
import { sanitizeDecimalInput, sanitizeIntegerInput } from "./propr-order-math";
import { formatUsd } from "@charterm/ui/format";
import type { ProprOrderModel } from "./propr-order-space";

export function ProprAmount({ model }: { model: ProprOrderModel }) {
  const {
    orderKind, amountInput, setAmountInput, isVi, handleToggleDenomination, denomination,
    assetMeta, sizing, applyBuyingPowerPct, displayedPct, setPctDraft, setPctFocused,
  } = model;

  return (
    <>
      {/* 3. Crisp Amount Card + Slider (borderless tonal surface, anti-blur tabular numerals) */}
      <div className={cn("flex flex-col gap-1.5 rounded-xl px-2.5 py-1.5 transition-colors shrink-0 focus-within:ring-2 focus-within:ring-ring", FROSTED_PANEL_CARD)}>
        {orderKind === "chase" ? (
          <Input.Group size="sm" className={cn("h-8 rounded-lg border-0! shadow-none!", FROSTED_PANEL_SUBCARD)}>
            <Input.Addon align="start" className="me-0! ps-2.5! pe-2! text-xs font-medium text-muted-foreground">
              Value
            </Input.Addon>
            <Input
              type="text"
              inputMode="decimal"
              placeholder="0"
              value={amountInput}
              onChange={(e) => setAmountInput(sanitizeDecimalInput(e.target.value, 6))}
              aria-label={isVi ? "Khối lượng lệnh" : "Order amount"}
              className="px-2! text-right font-sans text-sm font-bold tabular-nums lining-nums text-foreground"
            />
            <Input.Addon align="end" className="ms-0! ps-0! pe-1.5!">
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={handleToggleDenomination}
                aria-label={isVi ? "Đổi đơn vị USDC / Base" : "Toggle USDC / Base unit"}
                title={
                  denomination === "quote"
                    ? `Switch to ${assetMeta.base}`
                    : `Switch to ${assetMeta.quote}`
                }
                className="h-6 px-1.5 gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
              >
                <span>{denomination === "quote" ? assetMeta.quote : assetMeta.base}</span>
                <ArrowUpDownIcon className="size-3" />
              </Button>
            </Input.Addon>
          </Input.Group>
        ) : (
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2 leading-none">
              <span className="text-micro font-medium text-muted-foreground">
                {isVi ? "Khối lượng" : "Order Size"}
              </span>
              <button
                type="button"
                onClick={handleToggleDenomination}
                className="inline-flex items-center gap-1 rounded-sm text-micro font-sans font-semibold tabular-nums lining-nums text-muted-foreground hover:text-foreground transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring"
                title={
                  denomination === "quote"
                    ? `Switch to ${assetMeta.base}`
                    : `Switch to ${assetMeta.quote}`
                }
              >
                <span>
                  {denomination === "quote"
                    ? `≈ ${sizing.quantityBase > 0 ? sizing.quantityBase : 0} ${assetMeta.base}`
                    : `≈ ${sizing.orderValueUsd > 0 ? formatUsd(sizing.orderValueUsd) : "$0.00"} ${assetMeta.quote}`}
                </span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 min-w-0">
              <input
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                value={amountInput}
                onChange={(e) => setAmountInput(sanitizeDecimalInput(e.target.value, 6))}
                aria-label={isVi ? "Khối lượng lệnh" : "Order amount"}
                className="min-w-0 flex-1 bg-transparent p-0 border-0 outline-none font-sans text-[22px] leading-7 font-bold tabular-nums lining-nums tracking-tight text-foreground placeholder:text-muted-foreground/45"
              />
              <button
                type="button"
                onClick={handleToggleDenomination}
                aria-label={isVi ? "Đổi đơn vị USDC / Base" : "Toggle USDC / Base unit"}
                title={
                  denomination === "quote"
                    ? `Switch to ${assetMeta.base}`
                    : `Switch to ${assetMeta.quote}`
                }
                className="inline-flex items-center gap-1 h-7 px-2 rounded-lg bg-background/70 hover:bg-background text-xs font-bold tracking-tight text-foreground transition-colors cursor-pointer select-none shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span>{denomination === "quote" ? assetMeta.quote : assetMeta.base}</span>
                <ArrowUpDownIcon className="size-3 text-muted-foreground" />
              </button>
            </div>
          </div>
        )}

        {/* Percentage Slider + Crisp % Input + MAX */}
        <div className="flex items-center gap-1.5 min-w-0 pt-0.5">
          <div className="relative flex-1 min-w-0 px-1.5 flex items-center">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-1.5 flex items-center justify-between"
            >
              {[0, 25, 50, 75, 100].map((stop) => (
                <span
                  key={stop}
                  className={cn(
                    "size-1.5 rounded-full transition-colors",
                    sizing.utilizationPct >= stop
                      ? "bg-foreground/75"
                      : "bg-muted-foreground/55",
                  )}
                />
              ))}
            </div>
            <Slider
              variant="line"
              color="neutral"
              min={0}
              max={100}
              step={1}
              value={Math.round(sizing.utilizationPct)}
              label={isVi ? "Phần trăm sức mua" : "Buying power percent"}
              onValueChange={(val) => {
                const next = Array.isArray(val) ? val[0] : val;
                if (typeof next === "number") applyBuyingPowerPct(next);
              }}
            />
          </div>

          <Input.Group size="sm" className="w-[62px] h-6 shrink-0 rounded-md border-0! shadow-none! bg-background/65">
            <Input
              type="text"
              inputMode="numeric"
              value={displayedPct}
              onFocus={() => {
                setPctDraft(String(Math.round(sizing.utilizationPct)));
                setPctFocused(true);
              }}
              onBlur={() => setPctFocused(false)}
              onChange={(e) => {
                const clean = sanitizeIntegerInput(e.target.value, 100);
                setPctDraft(clean);
                const n = Number(clean);
                if (clean !== "" && Number.isFinite(n)) {
                  applyBuyingPowerPct(n);
                } else if (clean === "") {
                  applyBuyingPowerPct(0);
                }
              }}
              aria-label={isVi ? "Phần trăm vị thế" : "Position percentage"}
              className="ps-1.5! pe-0.5! text-right font-sans text-xs font-semibold tabular-nums lining-nums"
            />
            <Input.Addon align="end" className="ms-0! ps-0! pe-1.5! text-micro font-semibold">
              %
            </Input.Addon>
          </Input.Group>

          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => applyBuyingPowerPct(100)}
            className="h-6 px-2 text-micro font-bold shrink-0 backdrop-blur-none"
          >
            MAX
          </Button>
        </div>
      </div>

    </>
  );
}
