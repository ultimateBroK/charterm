"use client";

import { memo } from "react";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/panelui/badge";
import { FROSTED_CARD_SURFACE, FROSTED_PANEL_SUBCARD } from "@/components/panelui/frosted-surface";

export type InterpretPanelProps = {
  symbol: string;
  timeframe: string;
  last: number;
  score: number;
  signal: "buy" | "sell" | "wait";
  confidence: "low" | "medium" | "high";
  tierLabel: string;
  regime: "trending" | "ranging" | "mixed";
  familyAlignment?: {
    alignedBull: number;
    alignedBear: number;
    nets?: Record<string, number>;
  };
  factors?: Array<{
    id: string;
    side: "bull" | "bear" | "neutral";
    weight: number;
    family: string;
    detail: string;
  }>;
  poiRejections?: string[];
  available?: string[];
  missing?: string[];
  modelBrief?: string;
  disclaimer?: string;
  className?: string;
};

export const InterpretPanel = memo(function InterpretPanel({
  symbol,
  timeframe,
  last,
  score,
  signal,
  confidence,
  tierLabel,
  regime,
  familyAlignment,
  factors = [],
  poiRejections = [],
  disclaimer,
  className,
}: InterpretPanelProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";

  const signalConfig = {
    buy: {
      label: isVi ? "MUA (BUY)" : "BUY",
      badgeClass: "bg-bull/15 text-bull border-bull/30",
      textClass: "text-bull",
    },
    sell: {
      label: isVi ? "BÁN (SELL)" : "SELL",
      badgeClass: "bg-bear/15 text-bear border-bear/30",
      textClass: "text-bear",
    },
    wait: {
      label: isVi ? "QUAN SÁT (WAIT)" : "WAIT",
      badgeClass: "bg-warn/15 text-warn border-warn/30",
      textClass: "text-warn",
    },
  }[signal] ?? {
    label: signal.toUpperCase(),
    badgeClass: "bg-muted text-muted-foreground border-border/40",
    textClass: "text-muted-foreground",
  };

  const regimeLabel = {
    trending: isVi ? "Có xu hướng (Trending)" : "Trending",
    ranging: isVi ? "Đi ngang (Ranging)" : "Ranging",
    mixed: isVi ? "Hỗn hợp (Mixed)" : "Mixed",
  }[regime];

  const confidenceLabel = {
    high: isVi ? "Cao" : "High",
    medium: isVi ? "Trung bình" : "Medium",
    low: isVi ? "Thấp" : "Low",
  }[confidence];

  const scoreColor =
    score >= 70
      ? "text-bull border-bull/30 bg-bull/10"
      : score >= 50
        ? "text-info border-info/30 bg-info/10"
        : "text-warn border-warn/30 bg-warn/10";

  return (
    <div
      className={cn(
        "flex w-full flex-col gap-3 rounded-xl p-3.5 text-xs text-foreground",
        FROSTED_CARD_SURFACE,
        className,
      )}
    >
      {/* Top Banner: Signal, Score, Tier, Regime */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant="outline"
            className={cn("px-2.5 py-1 text-xs font-bold tracking-wide", signalConfig.badgeClass)}
          >
            {signalConfig.label}
          </Badge>
          <Badge variant="outline" className="border-border/60 bg-background/50 font-mono text-xs">
            {tierLabel}
          </Badge>
          <span className="font-mono text-muted-foreground">
            {symbol.toUpperCase()} · {timeframe.toUpperCase()} @ {last}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="text-muted-foreground">{isVi ? "Độ tin cậy:" : "Confidence:"}</span>
            <span className="font-medium text-foreground">{confidenceLabel}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-muted-foreground">{isVi ? "Thị trường:" : "Regime:"}</span>
            <span className="font-medium text-foreground">{regimeLabel}</span>
          </div>
        </div>
      </div>

      {/* Confluence Score bar & Alignment Metrics */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <div className={cn("flex flex-col justify-center rounded-lg border p-2.5", scoreColor)}>
          <div className="text-[11px] font-medium opacity-80">
            {isVi ? "Điểm Confluence Đa Lớp" : "Multi-layer Confluence Score"}
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold">{score}</span>
            <span className="text-xs opacity-70">/ 100</span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted/60">
            <div
              className={cn(
                "h-full rounded-full transition-all",
                score >= 70 ? "bg-bull" : score >= 50 ? "bg-info" : "bg-warn",
              )}
              style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
            />
          </div>
        </div>

        {familyAlignment && (
          <div className={cn("flex flex-col justify-between rounded-lg p-2.5 sm:col-span-2", FROSTED_PANEL_SUBCARD)}>
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>{isVi ? "Hội tụ họ tín hiệu Price Action" : "Price Action Family Alignment"}</span>
              <span className="font-mono">
                <span className="text-bull font-semibold">{familyAlignment.alignedBull} Bull</span>
                {" vs "}
                <span className="text-bear font-semibold">{familyAlignment.alignedBear} Bear</span>
              </span>
            </div>
            {familyAlignment.nets && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {Object.entries(familyAlignment.nets).map(([family, net]) => (
                  <span
                    key={family}
                    className={cn(
                      "rounded border px-1.5 py-0.5 font-mono text-[10px]",
                      net > 0
                        ? "border-bull/30 bg-bull/10 text-bull"
                        : net < 0
                          ? "border-bear/30 bg-bear/10 text-bear"
                          : "border-border/40 bg-muted/40 text-muted-foreground",
                    )}
                  >
                    {family}: {net > 0 ? `+${net}` : net}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* POI Rejections / Triggers if present */}
      {poiRejections.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-warn/25 bg-warn/10 px-2.5 py-1.5">
          <span className="text-[11px] font-medium text-warn">
            {isVi ? "Kích hoạt Phản ứng POI:" : "POI Rejection Triggers:"}
          </span>
          {poiRejections.map((poi, idx) => (
            <Badge
              key={idx}
              variant="outline"
              size="sm"
              className="border-warn/30 bg-warn/10 text-warn"
            >
              {poi}
            </Badge>
          ))}
        </div>
      )}

      {/* Factors Table */}
      {factors.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <div className="text-[11px] font-medium text-muted-foreground">
            {isVi ? "Danh sách yếu tố hội tụ (Factors):" : "Confluence Factor Breakdown:"}
          </div>
          <div className={cn("divide-y divide-border/20 rounded-lg overflow-hidden", FROSTED_PANEL_SUBCARD)}>
            {factors.map((f, i) => {
              const sideBadge = {
                bull: "text-bull bg-bull/10 border-bull/25",
                bear: "text-bear bg-bear/10 border-bear/25",
                neutral: "text-muted-foreground bg-muted/30 border-border/30",
              }[f.side];

              return (
                <div key={i} className="flex items-start justify-between gap-2 p-2 hover:bg-muted/10">
                  <div className="flex items-start gap-2">
                    <span
                      className={cn(
                        "mt-0.5 rounded border px-1.5 py-0.2 font-mono text-[10px] font-semibold uppercase",
                        sideBadge,
                      )}
                    >
                      {f.side}
                    </span>
                    <div className="flex flex-col">
                      <span className="text-foreground">{f.detail}</span>
                      <span className="text-[10px] text-muted-foreground font-mono">
                        {f.family} · {f.id}
                      </span>
                    </div>
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-muted-foreground shrink-0">
                    {f.weight > 0 ? `+${f.weight}` : f.weight}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Educational Disclaimer */}
      {disclaimer && (
        <div className="border-t border-border/30 pt-2 text-[10px] italic text-muted-foreground">
          {disclaimer}
        </div>
      )}
    </div>
  );
});
