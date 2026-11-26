"use client";

import { DeskSymbolPicker } from "@/components/desk/desk-symbol-picker";

export function PlaybookSymbolPicker({
  symbol,
  isVi,
  onSelect,
  selectedSymbols,
  onToggleSymbol,
  onResetSymbols,
  stanceTone = null,
  className,
}: {
  symbol: string;
  isVi: boolean;
  onSelect: (nextSymbol: string) => void;
  selectedSymbols?: string[];
  onToggleSymbol?: (targetSymbol: string) => void;
  onResetSymbols?: () => void;
  stanceTone?: "buy" | "sell" | "wait" | null;
  className?: string;
}) {
  return (
    <DeskSymbolPicker
      symbol={symbol}
      isVi={isVi}
      onSelect={onSelect}
      selectedSymbols={selectedSymbols}
      onToggleSymbol={onToggleSymbol}
      onResetSymbols={onResetSymbols}
      variant="playbook"
      stanceTone={stanceTone}
      triggerTestId="playbook-symbol-picker-trigger"
      className={className}
    />
  );
}
