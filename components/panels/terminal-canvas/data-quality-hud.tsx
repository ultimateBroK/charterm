"use client";

import type { FeedAgeBasis, FeedStatus } from "@/lib/desk/types";
import { Badge, type BadgeVariant } from "@/components/panelui/badge";
import { Micro } from "@/components/panelui/micro";
import { cn } from "@/lib/utils";

export interface DataQualityHudProps {
  symbol: string;
  feedSource: string;
  status: FeedStatus;
  ageMs: number | null;
  ageBasis: FeedAgeBasis;
  chartPrice: number;
  brokerPrice: number | null;
  decimals: number;
  barCount: number;
  expectedMinBars: number;
  uiRxLagMs: number | null;
  locale?: "vi" | "en";
  className?: string;
}

function statusBadgeVariant(status: FeedStatus): BadgeVariant {
  switch (status) {
    case "LIVE":
      return "success";
    case "DELAYED":
    case "FALLBACK":
      return "warning";
    case "STALE":
    case "DISCONNECTED":
      return "destructive";
    case "MARKET_CLOSED":
    case "REPLAY":
      return "default";
  }
}

function formatAge(ageMs: number | null): string {
  if (ageMs === null || !Number.isFinite(ageMs)) return "—";
  const clamped = Math.max(0, Math.round(ageMs));
  if (clamped < 1_000) return `${clamped}ms`;
  if (clamped < 60_000) return `${(clamped / 1_000).toFixed(1)}s`;
  return `${Math.round(clamped / 60_000)}m`;
}

function formatBasisLabel(basis: FeedAgeBasis): string {
  switch (basis) {
    case "vendor_ts":
      return "vendor";
    case "server_rx":
      return "server rx";
    case "none":
      return "no tick";
  }
}

function formatBrokerDelta(
  chartPrice: number,
  brokerPrice: number | null,
  decimals: number,
): string | null {
  if (
    brokerPrice === null ||
    !Number.isFinite(brokerPrice) ||
    brokerPrice <= 0 ||
    !Number.isFinite(chartPrice) ||
    chartPrice <= 0
  ) {
    return null;
  }
  const delta = brokerPrice - chartPrice;
  const sign = delta >= 0 ? "+" : "";
  return `${sign}${delta.toFixed(decimals)}`;
}

export function DataQualityHud({
  symbol,
  feedSource,
  status,
  ageMs,
  ageBasis,
  chartPrice,
  brokerPrice,
  decimals,
  barCount,
  expectedMinBars,
  uiRxLagMs,
  locale = "en",
  className,
}: DataQualityHudProps) {
  const isVi = locale === "vi";
  const variant = statusBadgeVariant(status);
  const ageText = formatAge(ageMs);
  const basisText = formatBasisLabel(ageBasis);
  const deltaText = formatBrokerDelta(chartPrice, brokerPrice, decimals);
  const isComplete = barCount >= expectedMinBars;
  const completenessLabel = isComplete
    ? isVi
      ? "Đủ nến"
      : "Complete"
    : isVi
      ? "Thiếu nến"
      : "Partial";

  return (
    <Micro
      size="compact"
      data-slot="data-quality-hud"
      data-symbol={symbol}
      data-status={status}
      className={cn(
        "h-auto min-h-7 max-w-full flex-wrap rounded-lg border border-border/75 bg-card px-2 py-0.5 shadow-none ring-0 dark:border-white/[0.09] dark:bg-black/90 pointer-fine:h-auto pointer-fine:min-h-7",
        className,
      )}
    >
      <Badge variant={variant} size="sm" dot={status === "LIVE"} className="h-4 px-1.5 font-mono text-[10px] tracking-wide">
        {status}
      </Badge>

      <Micro.Label className="text-[10px] uppercase tracking-wider">
        {feedSource}
      </Micro.Label>

      <Micro.Separator className="h-3" />

      <Micro.Mono className="text-[11px] text-foreground">
        {ageText}
      </Micro.Mono>
      <Micro.Label className="text-[10px]">
        {basisText}
      </Micro.Label>

      {uiRxLagMs !== null && Number.isFinite(uiRxLagMs) ? (
        <>
          <Micro.Separator className="hidden h-3 sm:inline-block" />
          <Micro.Mono muted className="hidden text-[10px] sm:inline">
            ui {Math.max(0, Math.round(uiRxLagMs))}ms
          </Micro.Mono>
        </>
      ) : null}

      {deltaText !== null ? (
        <>
          <Micro.Separator className="h-3" />
          <Micro.Label className="text-[10px]">Δ</Micro.Label>
          <Micro.Mono className="text-[11px] text-foreground">
            {deltaText}
          </Micro.Mono>
        </>
      ) : null}

      <Micro.Separator className="h-3" />

      <Micro.Label
        className={cn(
          "text-[10px]",
          isComplete ? "text-muted-foreground" : "text-warning-foreground",
        )}
      >
        {completenessLabel}
      </Micro.Label>
      <Micro.Mono muted className="text-[10px]">
        {barCount}
      </Micro.Mono>
    </Micro>
  );
}
