"use client";

import {
  formatBrokerDelta,
  formatFeedAge,
  formatFeedBasisLabel,
} from "@/lib/desk/data-quality-store";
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
  slot?: string;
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
  slot = "data-quality-hud",
  className,
}: DataQualityHudProps) {
  const isVi = locale === "vi";
  const variant = statusBadgeVariant(status);
  const ageText = formatFeedAge(ageMs);
  const basisText = formatFeedBasisLabel(ageBasis);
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
      data-slot={slot}
      data-symbol={symbol}
      data-status={status}
      className={cn(
        "h-auto min-h-7 max-w-full flex-wrap rounded-lg border border-border/75 bg-card px-2 py-0.5 shadow-none ring-0 dark:border-white/[0.09] dark:bg-black/90 pointer-fine:h-auto pointer-fine:min-h-7",
        className,
      )}
    >
      {status === "LIVE" || status === "MARKET_CLOSED" || status === "REPLAY" ? (
        <span
          className={cn(
            "inline-flex items-center gap-1 font-mono text-[10px] font-medium",
            status === "LIVE" ? "text-bull" : "text-muted-foreground",
          )}
        >
          {status === "LIVE" && (
            <span className="size-1.5 rounded-full bg-bull" aria-hidden="true" />
          )}
          {status}
        </span>
      ) : (
        <Badge variant={variant} size="sm" className="h-4 px-1.5 font-mono text-[10px]">
          {status}
        </Badge>
      )}

      <Micro.Label className="text-[10px]">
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
          isComplete ? "text-muted-foreground" : "text-warn",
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
