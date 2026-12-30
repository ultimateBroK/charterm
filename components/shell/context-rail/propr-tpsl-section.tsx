"use client";

import { memo, useEffect, useRef } from "react";
import { CollapsibleContent } from "@/components/panelui/collapsible-motion";
import { type ProprConditionalLegInput } from "@/lib/propr/order-builder";
import type { ProprOrderSide } from "@/lib/propr/types";
import { ProprTpSlEditor, useProprTpSlState, type ProprTpSlAssetMeta } from "@/components/trading/propr-tpsl-editor";

export function areConditionalLegsEqual(
  a: readonly ProprConditionalLegInput[],
  b: readonly ProprConditionalLegInput[],
): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const x = a[i]!;
    const y = b[i]!;
    if (
      x.kind !== y.kind ||
      x.triggerPrice !== y.triggerPrice ||
      (x.limitPrice ?? null) !== (y.limitPrice ?? null) ||
      x.quantity !== y.quantity
    ) {
      return false;
    }
  }
  return true;
}

export const ProprTpSlSection = memo(function ProprTpSlSection({
  enabled,
  side,
  refPrice,
  quantityBase,
  assetMeta,
  isVi,
  onLegsChange,
}: {
  enabled: boolean;
  side: ProprOrderSide;
  refPrice: number;
  quantityBase: number;
  assetMeta: ProprTpSlAssetMeta;
  isVi: boolean;
  onLegsChange: (legs: ProprConditionalLegInput[]) => void;
}) {
  const tpSlState = useProprTpSlState({
    enabled,
    side,
    refPrice,
    quantityBase,
    priceDecimals: assetMeta.priceDecimals,
    qtyStep: assetMeta.qtyStep,
  });

  const prevLegsRef = useRef<ProprConditionalLegInput[]>([]);
  useEffect(() => {
    if (areConditionalLegsEqual(prevLegsRef.current, tpSlState.activeConditionalLegs)) {
      return;
    }
    prevLegsRef.current = tpSlState.activeConditionalLegs;
    onLegsChange(tpSlState.activeConditionalLegs);
  }, [tpSlState.activeConditionalLegs, onLegsChange]);

  return (
    <CollapsibleContent
      open={enabled}
      keepMountedAfterOpen
      fast
      innerClassName="px-2 pb-2 pt-1 flex flex-col gap-1.5"
    >
      <ProprTpSlEditor
        state={tpSlState}
        variant="order"
        side={side}
        refPrice={refPrice}
        quantityBase={quantityBase}
        assetMeta={assetMeta}
        isVi={isVi}
      />
    </CollapsibleContent>
  );
});
