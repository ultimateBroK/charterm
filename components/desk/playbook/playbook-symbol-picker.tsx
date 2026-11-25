"use client";

import { DeskSymbolPicker } from "@/components/desk/desk-symbol-picker";

export function PlaybookSymbolPicker({
  symbol,
  isVi,
  onSelect,
  stanceTone = null,
  className,
}: {
  symbol: string;
  isVi: boolean;
  onSelect: (nextSymbol: string) => void;
  stanceTone?: "buy" | "sell" | "wait" | null;
  className?: string;
}) {
  return (
    <DeskSymbolPicker
      symbol={symbol}
      isVi={isVi}
      onSelect={onSelect}
      variant="playbook"
      stanceTone={stanceTone}
      triggerTestId="playbook-symbol-picker-trigger"
      className={className}
    />
  );
}
