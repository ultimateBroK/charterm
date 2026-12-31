"use client";

import { memo, useMemo, type CSSProperties } from "react";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
  TOOL_RADIUS,
  ToolAnimatedBar,
  ToolBarStyles,
  ToolReveal,
  ToolStaggerRow,
} from "./tool-motion";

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

type FamilySummary = {
  family: string;
  label: string;
  net: number;
};

function familyLabel(raw: string, isVi: boolean): string {
  const map: Record<string, [string, string]> = {
    structure: ["Cấu trúc", "Structure"],
    sr_location: ["Vùng S/R", "S/R zone"],
    location: ["Vị trí giá", "Location"],
    pivot: ["Pivot Fib", "Pivot"],
    price_action: ["Hành động giá", "Price action"],
    timing: ["Phiên", "Session"],
    poi_liquidity: ["POI / Thanh khoản", "POI / Liquidity"],
  };
  return map[raw]?.[isVi ? 0 : 1] ?? raw.replace(/_/g, " ");
}

/**
 * Translates legacy Vietnamese factor strings persisted in older tool results
 * (or emitted before server restart) when rendering in English.
 */
function localizeFactorDetail(detail: string, isVi: boolean): string {
  if (isVi) return detail;
  return detail
    .replace(/^Cấu trúc đi ngang \(([^)]+)\)$/, "Sideways structure ($1)")
    .replace(/^Cấu trúc ([^(]+) \(([^)]+)\)$/, "$1 structure ($2)")
    .replace(/^HTF (\S+) đồng pha LTF$/, "HTF $1 aligned with LTF")
    .replace(/^HTF (\S+) tăng, LTF chưa đồng pha$/, "Bullish HTF $1, LTF not aligned")
    .replace(/^HTF (\S+) giảm, LTF chưa đồng pha$/, "Bearish HTF $1, LTF not aligned")
    .replace(/^HTF (\S+) trung tính$/, "Neutral HTF $1")
    .replace(/^Gần hỗ trợ /, "Near support ")
    .replace(/^Gần kháng cự /, "Near resistance ")
    .replace(/^Sát hỗ trợ /, "At support ")
    .replace(/^Sát kháng cự /, "At resistance ")
    .replace(/^Giá ở khoảng giữa hai cản S\/R$/, "Price between S/R levels")
    .replace(/^Trên Pivot /, "Above Pivot ")
    .replace(/^Dưới Pivot /, "Below Pivot ")
    .replace(/^Đóng 1\/3 trên /, "Top-third close ")
    .replace(/^Đóng 1\/3 dưới /, "Bottom-third close ")
    .replace(/^Đóng giữa thân /, "Mid-range close ")
    .replace(/^Trong phiên thanh khoản chính$/, "Active liquid session");
}

function deriveFamilySummaries(
  familyAlignment: InterpretPanelProps["familyAlignment"],
  factors: NonNullable<InterpretPanelProps["factors"]>,
  isVi: boolean,
): FamilySummary[] {
  const explicitNets = familyAlignment?.nets;
  if (explicitNets && Object.keys(explicitNets).length > 0) {
    return Object.entries(explicitNets).map(([family, net]) => ({
      family,
      label: familyLabel(family, isVi),
      net,
    }));
  }

  // Backend payloads omit `nets`; derive real per-family net weight from `factors`.
  const totals = new Map<string, number>();
  for (const f of factors) {
    const prev = totals.get(f.family) ?? 0;
    const delta =
      f.side === "bull" ? Math.abs(f.weight) : f.side === "bear" ? -Math.abs(f.weight) : 0;
    totals.set(f.family, prev + delta);
  }
  return Array.from(totals.entries())
    .map(([family, net]) => ({
      family,
      label: familyLabel(family, isVi),
      net: Number(net.toFixed(2)),
    }))
    .sort((a, b) => Math.abs(b.net) - Math.abs(a.net));
}

function FamilyBar({
  summary,
  maxAbs,
  index,
}: {
  summary: FamilySummary;
  maxAbs: number;
  index: number;
}) {
  const ratio = maxAbs > 0 ? Math.min(1, Math.abs(summary.net) / maxAbs) : 0;
  const isBull = summary.net > 0;
  const isBear = summary.net < 0;
  const barWidthPct = ratio * 50;
  const delayMs = 80 + index * 45;

  return (
    <div className="flex items-center gap-2.5 text-micro">
      <span className="w-20 shrink-0 truncate font-medium text-foreground/85 sm:w-24" title={summary.label}>
        {summary.label}
      </span>

      <div className="relative flex h-2 min-w-0 flex-1 items-center overflow-hidden rounded-full bg-muted/70 dark:bg-white/[0.08]">
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-border-strong/70"
        />
        {summary.net !== 0 ? (
          <span
            className={cn(
              "charterm-bar-grow absolute inset-y-0 rounded-full",
              isBull ? "left-1/2 origin-left bg-bull" : "right-1/2 origin-right bg-bear",
            )}
            style={{ width: `${barWidthPct}%`, animationDelay: `${delayMs}ms` } as CSSProperties}
          />
        ) : (
          <span
            aria-hidden="true"
            className="absolute left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-muted-foreground/45"
          />
        )}
      </div>

      <span
        className={cn(
          "w-10 shrink-0 text-right font-mono font-semibold tabular-nums",
          isBull ? "text-bull" : isBear ? "text-bear" : "text-muted-foreground",
        )}
      >
        {summary.net > 0 ? `+${summary.net.toFixed(1)}` : summary.net.toFixed(1)}
      </span>
    </div>
  );
}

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

  const familySummaries = useMemo(
    () => deriveFamilySummaries(familyAlignment, factors, isVi),
    [familyAlignment, factors, isVi],
  );
  const maxAbsNet = useMemo(
    () => familySummaries.reduce((acc, s) => Math.max(acc, Math.abs(s.net)), 1),
    [familySummaries],
  );

  const bullCount =
    familyAlignment?.alignedBull ?? factors.filter((f) => f.side === "bull").length;
  const bearCount =
    familyAlignment?.alignedBear ?? factors.filter((f) => f.side === "bear").length;

  const signalConfig = {
    buy: {
      label: isVi ? "MUA" : "BUY",
      badgeClass: "border-bull/30 bg-bull/10 text-bull",
    },
    sell: {
      label: isVi ? "BÁN" : "SELL",
      badgeClass: "border-bear/30 bg-bear/10 text-bear",
    },
    wait: {
      label: isVi ? "QUAN SÁT" : "WAIT",
      badgeClass: "border-warn/30 bg-warn/10 text-warn",
    },
  }[signal] ?? {
    label: signal.toUpperCase(),
    badgeClass: "border-border/60 bg-muted/50 text-muted-foreground",
  };

  const regimeLabel = {
    trending: isVi ? "Có xu hướng" : "Trending",
    ranging: isVi ? "Đi ngang" : "Ranging",
    mixed: isVi ? "Hỗn hợp" : "Mixed",
  }[regime];

  const confidenceLabel = {
    high: isVi ? "Cao" : "High",
    medium: isVi ? "Trung bình" : "Medium",
    low: isVi ? "Thấp" : "Low",
  }[confidence];

  const scoreBarTone =
    score >= 70 ? "bg-bull" : score >= 50 ? "bg-primary" : "bg-warn";
  const scoreValueTone =
    score >= 70 ? "text-bull" : score >= 50 ? "text-foreground" : "text-warn";

  return (
    <ToolReveal className={cn("flex w-full flex-col gap-3 text-xs text-foreground", className)}>
      {/* Top Signal & Context Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "inline-flex items-center border px-2.5 py-0.5 text-micro font-bold tracking-wide",
              TOOL_RADIUS.chip,
              signalConfig.badgeClass,
            )}
          >
            {signalConfig.label}
          </span>
          <span
            className={cn(
              "inline-flex items-center border border-border/60 bg-muted/40 px-2 py-0.5 font-mono text-micro font-medium text-foreground/85",
              TOOL_RADIUS.chip,
            )}
          >
            {tierLabel}
          </span>
          <span className="font-mono text-micro text-muted-foreground tabular-nums">
            {symbol.toUpperCase()} {timeframe.toUpperCase()} @ {last}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-micro">
          <div className="flex items-center gap-1.5">
            <span className="text-muted-foreground">{isVi ? "Độ tin cậy" : "Confidence"}</span>
            <span className="font-semibold text-foreground">{confidenceLabel}</span>
          </div>
          <span aria-hidden="true" className="h-3 w-px bg-border/60" />
          <div className="flex items-center gap-1.5">
            <span className="text-muted-foreground">{isVi ? "Trạng thái" : "Regime"}</span>
            <span className="font-semibold text-foreground">{regimeLabel}</span>
          </div>
        </div>
      </div>

      {/* Hero Row: Confluence Score + Family Alignment Bars */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <div
          className={cn(
            "flex flex-col justify-between gap-2.5 border border-border/65 bg-muted/25 p-3.5 dark:bg-white/[0.025]",
            TOOL_RADIUS.card,
          )}
        >
          <div className="text-micro font-medium text-muted-foreground">
            {isVi ? "Điểm hợp lưu đa lớp" : "Multi-layer Confluence"}
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className={cn("font-mono text-2xl font-bold leading-none tabular-nums", scoreValueTone)}>
              {score}
            </span>
            <span className="font-mono text-caption text-muted-foreground tabular-nums">/ 100</span>
          </div>
          <ToolAnimatedBar pct={score} className={scoreBarTone} />
        </div>

        {(familyAlignment || familySummaries.length > 0) && (
          <div
            className={cn(
              "flex flex-col justify-between gap-2.5 border border-border/65 bg-muted/25 p-3.5 sm:col-span-2 dark:bg-white/[0.025]",
              TOOL_RADIUS.card,
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-micro">
              <span className="font-medium text-muted-foreground">
                {isVi ? "Cân bằng họ tín hiệu Price Action" : "Price Action Family Alignment"}
              </span>
              <span className="font-mono tabular-nums">
                <span className="font-semibold text-bull">{bullCount} Bull</span>
                <span className="mx-1.5 text-muted-foreground">vs</span>
                <span className="font-semibold text-bear">{bearCount} Bear</span>
              </span>
            </div>

            {familySummaries.length > 0 ? (
              <div className="space-y-1.5">
                <ToolBarStyles />
                {familySummaries.map((summary, idx) => (
                  <FamilyBar
                    key={summary.family}
                    summary={summary}
                    maxAbs={maxAbsNet}
                    index={idx}
                  />
                ))}
              </div>
            ) : (
              <p className="text-micro text-muted-foreground">
                {isVi ? "Chưa đủ yếu tố để tách nhóm tín hiệu." : "No factor families available."}
              </p>
            )}
          </div>
        )}
      </div>

      {/* POI Rejections / Triggers if present */}
      {poiRejections.length > 0 && (
        <div
          className={cn(
            "flex flex-wrap items-center gap-1.5 border border-warn/25 bg-warn/10 px-3 py-2",
            TOOL_RADIUS.card,
          )}
        >
          <span className="text-micro font-medium text-warn">
            {isVi ? "Kích hoạt phản ứng POI:" : "POI rejection triggers:"}
          </span>
          {poiRejections.map((poi, idx) => (
            <span
              key={idx}
              className={cn(
                "border border-warn/30 bg-background/60 px-2 py-0.5 text-micro font-medium text-warn",
                TOOL_RADIUS.chip,
              )}
            >
              {poi}
            </span>
          ))}
        </div>
      )}

      {/* Factor Breakdown Rows */}
      {factors.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between px-1 text-micro font-medium text-muted-foreground">
            <span>{isVi ? "Chi tiết yếu tố hội tụ" : "Confluence Factor Breakdown"}</span>
            <span className="font-mono tabular-nums">
              {factors.length} {isVi ? "yếu tố" : "factors"}
            </span>
          </div>

          <div
            className={cn(
              "divide-y divide-border/40 overflow-hidden border border-border/60 bg-background/40 dark:bg-black/30",
              TOOL_RADIUS.card,
            )}
          >
            {factors.map((f, i) => {
              const sideBadge = {
                bull: "border-bull/25 bg-bull/10 text-bull",
                bear: "border-bear/25 bg-bear/10 text-bear",
                neutral: "border-border/50 bg-muted/45 text-muted-foreground",
              }[f.side];

              return (
                <ToolStaggerRow
                  key={`${f.id}-${i}`}
                  index={i}
                  className="flex items-center justify-between gap-3 px-3 py-2 transition-colors duration-150 hover:bg-muted/35"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={cn(
                        "w-[4.25rem] shrink-0 border py-0.5 text-center font-mono text-[10px] font-semibold uppercase tracking-wide",
                        TOOL_RADIUS.chip,
                        sideBadge,
                      )}
                    >
                      {f.side}
                    </span>
                    <div className="flex min-w-0 flex-col">
                      <span className="text-xs font-medium text-foreground [overflow-wrap:anywhere]">
                        {localizeFactorDetail(f.detail, isVi)}
                      </span>
                      <span className="text-micro text-muted-foreground">
                        {familyLabel(f.family, isVi)} · {f.id}
                      </span>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-micro font-semibold text-muted-foreground tabular-nums">
                    {Math.abs(f.weight).toFixed(1)} pt
                  </span>
                </ToolStaggerRow>
              );
            })}
          </div>
        </div>
      )}

      {disclaimer && (
        <p className="px-1 pt-0.5 text-micro italic text-muted-foreground">
          {disclaimer}
        </p>
      )}
    </ToolReveal>
  );
});
