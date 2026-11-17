"use client";

import { memo } from "react";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/panelui/badge";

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
      badgeClass: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
      textClass: "text-emerald-400",
    },
    sell: {
      label: isVi ? "BÁN (SELL)" : "SELL",
      badgeClass: "bg-rose-500/15 text-rose-400 border-rose-500/30",
      textClass: "text-rose-400",
    },
    wait: {
      label: isVi ? "QUAN SÁT (WAIT)" : "WAIT",
      badgeClass: "bg-amber-500/15 text-amber-400 border-amber-500/30",
      textClass: "text-amber-400",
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
      ? "text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
      : score >= 50
        ? "text-sky-400 border-sky-500/30 bg-sky-500/10"
        : "text-amber-400 border-amber-500/30 bg-amber-500/10";

  return (
    <div
      className={cn(
        "glass-surface flex w-full flex-col gap-3 rounded-xl border border-border/40 shadow-[var(--glass-hairline-specular)] p-3.5 text-xs text-foreground",
        className,
      )}
    >
      {/* Top Banner: Signal, Score, Tier, Regime */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-3">
        <div className="flex items-center gap-2">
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

        <div className="flex items-center gap-3">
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
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-black/30">
            <div
              className={cn(
                "h-full rounded-full transition-all",
                score >= 70 ? "bg-emerald-400" : score >= 50 ? "bg-sky-400" : "bg-amber-400",
              )}
              style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
            />
          </div>
        </div>

        {familyAlignment && (
          <div className="flex flex-col justify-between rounded-lg border border-border/40 bg-background/40 p-2.5 sm:col-span-2">
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>{isVi ? "Hội tụ họ tín hiệu Price Action" : "Price Action Family Alignment"}</span>
              <span className="font-mono">
                <span className="text-emerald-400 font-semibold">{familyAlignment.alignedBull} Bull</span>
                {" vs "}
                <span className="text-rose-400 font-semibold">{familyAlignment.alignedBear} Bear</span>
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
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                        : net < 0
                          ? "border-rose-500/30 bg-rose-500/10 text-rose-400"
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
        <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-amber-500/20 bg-amber-500/5 px-2.5 py-1.5">
          <span className="text-[11px] font-medium text-amber-400">
            {isVi ? "Kích hoạt Phản ứng POI:" : "POI Rejection Triggers:"}
          </span>
          {poiRejections.map((poi, idx) => (
            <Badge
              key={idx}
              variant="outline"
              size="sm"
              className="border-amber-500/30 bg-amber-500/10 text-amber-300"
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
          <div className="divide-y divide-border/20 rounded-lg border border-border/40 bg-background/30 overflow-hidden">
            {factors.map((f, i) => {
              const sideBadge = {
                bull: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
                bear: "text-rose-400 bg-rose-500/10 border-rose-500/20",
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
