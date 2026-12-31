"use client";

import { PencilIcon } from "lucide-react";
import { CollapsibleContent } from "@/components/panelui/collapsible-motion";
import { Button } from "@/components/panelui/button";
import { Input } from "@/components/panelui/input";
import { DottedMetricLabel } from "@/components/trading/propr-tpsl-editor";
import { sanitizeDecimalInput } from "./propr-order-math";
import { formatUsd, formatPrice } from "@charterm/ui/format";
import type { ProprOrderModel } from "./propr-order-space";

export function ProprOrderSummary({ model }: { model: ProprOrderModel }) {
  const {
    isVi, estimatedBreachPrice, assetMeta, sizing, leverage, orderKind, editingSlippage,
    slippageDraft, setSlippageDraft, setMaxSlippagePct, setEditingSlippage, maxSlippagePct,
    feeRates,
  } = model;

  return (
    <>
      {/* 7. Order Telemetry Summary (Compact 4-row grid) */}
      <div className="flex flex-col gap-0.5 px-0.5 pt-0.5 text-micro leading-4 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <DottedMetricLabel
            label="Estimated Breach Price"
            tooltip={
              isVi
                ? "Mức giá ước tính chạm giới hạn Daily Loss hoặc Max Drawdown với khối lượng lệnh này."
                : "Estimated mark price where account equity breaches your tighter daily or max drawdown rule."
            }
          />
          <span className="font-sans font-semibold tabular-nums lining-nums text-foreground">
            {estimatedBreachPrice != null
              ? formatPrice(estimatedBreachPrice, assetMeta.priceDecimals)
              : "—"}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-x-3">
          <div className="flex items-center justify-between gap-1 min-w-0">
            <DottedMetricLabel
              label="Order Value"
              side="bottom"
              className="truncate"
              tooltip={
                isVi
                  ? "Tổng giá trị danh nghĩa (Notional) của lệnh theo giá hiện tại hoặc giá Limit."
                  : "Total notional USD value of this order at mark or limit price."
              }
            />
            <span className="font-sans font-semibold tabular-nums lining-nums text-foreground shrink-0">
              {sizing.orderValueUsd > 0 ? formatUsd(sizing.orderValueUsd) : "—"}
            </span>
          </div>

          <div className="flex items-center justify-between gap-1 min-w-0">
            <DottedMetricLabel
              label="Margin Required"
              side="bottom"
              className="truncate"
              tooltip={
                isVi
                  ? `Số tiền ký quỹ ban đầu cần thiết (= Order Value / ${leverage}x).`
                  : `Initial margin required for this position (= Order Value / ${leverage}x).`
              }
            />
            <span className="font-sans font-semibold tabular-nums lining-nums text-foreground shrink-0">
              {sizing.marginRequiredUsd > 0 ? formatUsd(sizing.marginRequiredUsd) : "—"}
            </span>
          </div>
        </div>

        <CollapsibleContent open={orderKind === "market"} keepMountedAfterOpen fast>
          <div className="flex items-center justify-between gap-2">
            <DottedMetricLabel
              label="Slippage"
              tooltip={
                isVi
                  ? "Mức trượt giá tối đa cho phép khi khớp lệnh Market."
                  : "Maximum price slippage tolerated when executing this market order."
              }
            />
            <div className="flex items-center gap-1.5 font-sans font-semibold text-micro tabular-nums lining-nums">
              {editingSlippage ? (
                <Input.Group size="sm" className="w-20 h-5.5 rounded-md border-0! shadow-none! bg-muted/40">
                  <Input
                    type="text"
                    inputMode="decimal"
                    value={slippageDraft}
                    onChange={(e) => setSlippageDraft(sanitizeDecimalInput(e.target.value, 2))}
                    onBlur={() => {
                      const n = Number(slippageDraft);
                      if (Number.isFinite(n) && n >= 0.1 && n <= 50) setMaxSlippagePct(n);
                      setEditingSlippage(false);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        const n = Number(slippageDraft);
                        if (Number.isFinite(n) && n >= 0.1 && n <= 50) setMaxSlippagePct(n);
                        setEditingSlippage(false);
                      }
                    }}
                    className="ps-1.5! pe-0.5! text-right text-micro font-sans font-semibold tabular-nums"
                    autoFocus
                  />
                  <Input.Addon align="end" className="ms-0! ps-0! pe-1.5! text-micro">
                    %
                  </Input.Addon>
                </Input.Group>
              ) : (
                <>
                  <span className="text-muted-foreground font-normal">Est: —</span>
                  <span className="w-px h-3 bg-border-subtle" aria-hidden="true" />
                  <span className="text-foreground">Max: {maxSlippagePct.toFixed(2)}%</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => {
                      setSlippageDraft(maxSlippagePct.toFixed(2));
                      setEditingSlippage(true);
                    }}
                    aria-label={isVi ? "Sửa Max Slippage" : "Edit max slippage"}
                    className="size-4.5 text-muted-foreground hover:text-foreground backdrop-blur-none"
                  >
                    <PencilIcon className="size-2.5" />
                  </Button>
                </>
              )}
            </div>
          </div>
        </CollapsibleContent>

        <div className="flex items-center justify-between gap-2">
          <DottedMetricLabel
            label="Fees"
            tooltip={
              isVi
                ? "Phí khớp lệnh Taker / Maker trên tài sản đang chọn."
                : "Taker / Maker execution fee rates for this market."
            }
          />
          <span className="font-sans font-semibold tabular-nums lining-nums text-foreground">
            {(feeRates.taker * 100).toFixed(4)}% / {(feeRates.maker * 100).toFixed(4)}%
          </span>
        </div>
      </div>
    </>
  );
}
