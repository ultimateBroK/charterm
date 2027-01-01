"use client";

import { MinusIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/panelui/button";
import { Input } from "@/components/panelui/input";
import { Label } from "@/components/panelui/label";
import { Tabs } from "@/components/panelui/tabs";
import { type OrderSizeUnit } from "@/lib/gate/demo";
import type { DemoTicketModel } from "./demo-desk";

export function DemoOrderSize({ model }: { model: DemoTicketModel }) {
  const {
    sizeUnit, isFutures, vi, switchSizeUnit, size, spec, setLots, setNotice, lots, maximum, presets, usdInput,
    setUsdInput, validSize, marginPercents, freeMargin, entry, applyFreeMarginPct,
  } = model;

  return (
    <>
      {/* Order Size & Unit Selector */}
      <div className="grid gap-1.5">
        <div className="flex items-center justify-between gap-2 text-caption">
          <Label htmlFor="demo-lots" className="text-caption font-medium text-foreground/90">
            {sizeUnit === "lots"
              ? vi
                ? "Khối lượng"
                : "Size"
              : sizeUnit === "value"
                ? vi
                  ? "Giá trị lệnh"
                  : "Value"
                : vi
                  ? "Ký quỹ"
                  : "Cost"}
          </Label>
          <Tabs
            variant="segmented"
            value={sizeUnit}
            onValueChange={(next) => next && switchSizeUnit(next as OrderSizeUnit)}
            className="gap-0"
          >
            <Tabs.List aria-label={vi ? "Đơn vị khối lượng" : "Order unit"} className="rounded-lg p-0.5">
              {(
                [
                  ["lots", isFutures ? (vi ? "Đơn vị" : "Unit") : "Lot"],
                  ["value", vi ? "Giá trị" : "Value"],
                  ["cost", vi ? "Ký quỹ" : "Cost"],
                ] as const
              ).map(([u, text]) => (
                <Tabs.Trigger key={u} value={u} className="h-5.5 rounded-md px-2 font-sans text-micro font-medium">
                  {text}
                </Tabs.Trigger>
              ))}
            </Tabs.List>
          </Tabs>
        </div>

        {sizeUnit === "lots" ? (
          <>
            <Input.Group size="md" className="rounded-xl">
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                aria-label={vi ? "Giảm" : "Decrease"}
                disabled={size <= spec.min}
                className="ms-1 size-7 rounded-lg text-muted-foreground hover:text-foreground"
                onClick={() => {
                  setLots(
                    (Math.max(spec.min, size - spec.step) / 100).toFixed(2),
                  );
                  setNotice("");
                }}
              >
                <MinusIcon className="size-3.5" />
              </Button>
              <Input
                id="demo-lots"
                inputMode="decimal"
                className="text-center font-mono text-sm font-semibold tabular-nums placeholder:font-sans"
                value={lots}
                onChange={(e) => setLots(e.target.value)}
              />
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                aria-label={vi ? "Tăng" : "Increase"}
                disabled={size >= maximum}
                className="me-1 size-7 rounded-lg text-muted-foreground hover:text-foreground"
                onClick={() => {
                  setLots(
                    (
                      Math.min(maximum, Math.max(spec.min, size + spec.step)) /
                      100
                    ).toFixed(2),
                  );
                  setNotice("");
                }}
              >
                <PlusIcon className="size-3.5" />
              </Button>
            </Input.Group>
            <div className="grid grid-cols-4 gap-1">
              {presets.map((n) => (
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  key={n}
                  aria-pressed={size === n}
                  className={
                    "h-6 rounded-lg font-mono text-micro tabular-nums " +
                    (size === n
                      ? "border-primary/45 bg-primary/12 text-primary font-semibold"
                      : "border-border/60 text-muted-foreground hover:text-foreground")
                  }
                  onClick={() => {
                    setLots((n / 100).toFixed(2));
                    setNotice("");
                  }}
                >
                  {(n / 100).toFixed(2)}
                </Button>
              ))}
            </div>
          </>
        ) : (
          <>
            <Input.Group size="md" className="rounded-xl">
              <Input.Addon align="start" className="font-mono text-caption text-muted-foreground">
                $
              </Input.Addon>
              <Input
                id="demo-lots"
                inputMode="decimal"
                placeholder={sizeUnit === "cost" ? "100.00" : "10000.00"}
                className="font-mono text-sm font-semibold tabular-nums placeholder:font-sans placeholder:font-normal"
                value={usdInput}
                onChange={(e) => setUsdInput(e.target.value)}
              />
              <Input.Addon align="end" className="font-mono text-micro tabular-nums text-muted-foreground">
                ≈ {validSize ? (size / 100).toFixed(2) : "0.00"} lot
              </Input.Addon>
            </Input.Group>
            <div className="grid grid-cols-4 gap-1">
              {marginPercents.map((pct) => (
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  key={pct}
                  disabled={freeMargin <= 0 || !entry}
                  title={
                    vi
                      ? `Dùng ${pct}% ký quỹ khả dụng (chuyển sang đơn vị Ký quỹ)`
                      : `Use ${pct}% of free margin (switches to Cost unit)`
                  }
                  className="h-6 rounded-lg border-border/60 font-mono text-micro tabular-nums text-muted-foreground hover:text-foreground"
                  onClick={() => applyFreeMarginPct(pct)}
                >
                  {pct}%
                </Button>
              ))}
            </div>
          </>
        )}

        <div className="flex justify-between font-mono text-micro tabular-nums text-muted-foreground">
          <span>
            {spec.min / 100}–{maximum / 100} lot
          </span>
          <span>
            {vi ? "Bước" : "Step"} {spec.step / 100}
          </span>
        </div>
      </div>

    </>
  );
}
