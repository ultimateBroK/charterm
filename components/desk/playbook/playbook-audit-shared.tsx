"use client";

import type { ReactNode } from "react";
import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon } from "lucide-react";
import type { ExecutionModel, PriceActionSetupType } from "@/lib/signals/price-action-engine";
import { Button } from "@/components/panelui/button";
import { Kpi } from "@/components/panelui/kpi";
import { TableHead } from "@/components/panelui/table";
import { cn } from "@/lib/utils";

export const SETUPS: Array<Exclude<PriceActionSetupType, "none">> = [
  "trend_pullback",
  "breakout_retest",
  "liquidity_sweep_reversal",
  "range_fade",
  "false_breakout",
  "smc_a_sequence",
];

export interface PlaybookAuditModelOption {
  id: ExecutionModel;
  vi: string;
  en: string;
}

export function priceDecimalsFor(symbol: string): number {
  const s = symbol.toUpperCase();
  if (s.includes("JPY")) return 3;
  if (s.includes("XAU") || s.includes("BTC") || s.includes("ETH")) return 2;
  return 5;
}

export function MiniPill({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      variant="ghost"
      size="xs"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "h-6 px-2 text-xs font-medium rounded-md border transition-colors",
        active
          ? "border-primary/40 bg-primary/15 text-primary font-semibold"
          : "border-transparent text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </Button>
  );
}

export function MetricCell({
  label,
  value,
  detail,
  className,
}: {
  label: string;
  value: ReactNode;
  detail: string;
  className?: string;
}) {
  return (
    <Kpi className={cn("gap-0.5 min-w-0 lg:px-3 lg:first:ps-0 lg:last:pe-0", className)}>
      <Kpi.Header>
        <Kpi.Title className="text-xs uppercase tracking-wider whitespace-normal leading-tight">
          {label}
        </Kpi.Title>
      </Kpi.Header>
      <Kpi.Content>
        <Kpi.Value className="font-sans text-base leading-tight">{value}</Kpi.Value>
      </Kpi.Content>
      <Kpi.Footer className="block text-xs leading-snug whitespace-normal break-words lg:truncate" title={detail}>
        {detail}
      </Kpi.Footer>
    </Kpi>
  );
}

export function SortableHead({
  label,
  align = "start",
  active,
  dir,
  onClick,
  className,
}: {
  label: string;
  align?: "start" | "end";
  active: boolean;
  dir: "asc" | "desc";
  onClick: () => void;
  className?: string;
}) {
  return (
    <TableHead
      align={align}
      aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : "none"}
      className={cn("h-7 py-1 pr-2 font-medium", className)}
    >
      <button
        type="button"
        onClick={onClick}
        className={cn(
          "inline-flex items-center gap-1 cursor-pointer transition-colors hover:text-foreground",
          align === "end" && "flex-row-reverse",
          active ? "text-foreground font-semibold" : "text-muted-foreground",
        )}
      >
        <span>{label}</span>
        {active ? (
          dir === "asc" ? (
            <ArrowUpIcon className="size-3 shrink-0" aria-hidden="true" />
          ) : (
            <ArrowDownIcon className="size-3 shrink-0" aria-hidden="true" />
          )
        ) : (
          <ArrowUpDownIcon className="size-2.5 opacity-50 shrink-0" aria-hidden="true" />
        )}
      </button>
    </TableHead>
  );
}
