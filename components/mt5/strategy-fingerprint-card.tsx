"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import {
  CompassIcon,
  RefreshCwIcon,
  CheckCircle2Icon,
  AlertTriangleIcon,
  LayersIcon,
  ClockIcon,
  CrosshairIcon,
} from "lucide-react";
import type {
  StrategyFingerprintReport,
  StrategyArchetypeId,
  DimensionBucket,
} from "@/lib/desk/strategy-fingerprint";
import { useI18n } from "@/lib/i18n";
import { formatFullDateTimeParts } from "@/lib/time/display";
import { cn } from "@/lib/utils";
import { Button } from "@/components/panelui/button";
import { Spinner } from "@/components/panelui/spinner";
import { FROSTED_CARD_SURFACE } from "@/components/panelui/frosted-surface";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/panelui/table";

type StrategyFingerprintCardProps = {
  historyCount?: number;
  className?: string;
};

function formatMoney(v: number): string {
  const sign = v > 0 ? "+" : v < 0 ? "-" : "";
  return `${sign}$${Math.abs(v).toFixed(2)}`;
}

function renderUtcSeparated(ms: number) {
  if (!ms) return <span>-</span>;
  const parts = formatFullDateTimeParts(ms);
  if (!parts) return <span>-</span>;
  return (
    <span className="inline-flex items-center gap-1 tabular-nums">
      <span className="text-muted-foreground/75">{parts.date}</span>
      <span className="opacity-40">·</span>
      <span className="text-foreground/90 font-medium">{parts.time}</span>
    </span>
  );
}

function DimensionList({
  title,
  buckets,
  isVi,
}: {
  title: string;
  buckets: DimensionBucket[];
  isVi: boolean;
}) {
  return (
    <div className={cn("rounded-xl p-3 flex flex-col gap-2", FROSTED_CARD_SURFACE)}>
      <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </div>
      <div className="flex flex-col gap-1.5">
        {buckets.map((b) => (
          <div
            key={b.key}
            className="flex items-center justify-between gap-2 text-xs py-1 border-b border-border/30 last:border-b-0"
          >
            <div className="min-w-0 text-foreground/90">
              {isVi ? b.labelVi : b.labelEn}
            </div>
            <div className="flex items-center gap-2.5 shrink-0 font-mono text-[11px] tabular-nums">
              <span className="text-muted-foreground">{b.trades}T</span>
              <span className="text-muted-foreground">{b.winRate}%</span>
              <span
                className={cn(
                  "font-semibold min-w-[68px] text-right",
                  b.netPnl > 0 ? "text-bull" : b.netPnl < 0 ? "text-bear" : "text-muted-foreground",
                )}
              >
                {formatMoney(b.netPnl)}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function StrategyFingerprintCard({
  historyCount = 0,
  className,
}: StrategyFingerprintCardProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";

  const [report, setReport] = useState<StrategyFingerprintReport | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [archFilter, setArchFilter] = useState<StrategyArchetypeId | "all">("all");

  const loadFingerprint = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/mt5/strategy-fingerprint");
      const json = await res.json();
      if (!res.ok || !json.success || !json.report) {
        throw new Error(json.error || "Failed to analyze strategy fingerprint");
      }
      setReport(json.report as StrategyFingerprintReport);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFingerprint();
  }, [loadFingerprint, historyCount]);

  const filteredTrades = useMemo(() => {
    if (!report) return [];
    const list =
      archFilter === "all"
        ? report.trades
        : report.trades.filter((t) => t.archetype === archFilter);
    return [...list].sort((a, b) => b.openTimeUtcMs - a.openTimeUtcMs);
  }, [report, archFilter]);

  if (loading && !report) {
    return (
      <div role="status" className={cn("rounded-xl p-6 text-xs text-muted-foreground", FROSTED_CARD_SURFACE, className)}>
        {isVi
          ? "Đang giải mã chiến thuật từ lịch sử lệnh MT5 & nến đa khung..."
          : "Reverse-engineering strategy fingerprint from MT5 history & multi-TF candles..."}
      </div>
    );
  }

  if (error && !report) {
    return (
      <div className={cn("rounded-xl border border-bear/40 bg-bear/10 p-4 text-xs text-bear flex items-center justify-between gap-3", className)}>
        <span>{error}</span>
        <Button variant="outline" size="sm" onClick={() => void loadFingerprint()} className="h-7 text-xs">
          {isVi ? "Thử lại" : "Retry"}
        </Button>
      </div>
    );
  }

  if (!report || report.totalTrades === 0) {
    return (
      <div className={cn("rounded-xl p-6 text-xs text-muted-foreground", FROSTED_CARD_SURFACE, className)}>
        {isVi
          ? "Chưa có lịch sử lệnh MT5 để nhận diện chiến thuật."
          : "No MT5 trade history available to fingerprint."}
      </div>
    );
  }

  const { dominantStrategy, sizingDna, clusters, dimensions, openPositions } = report;
  const strengths = isVi ? report.strengthsVi : report.strengthsEn;
  const leaks = isVi ? report.leaksVi : report.leaksEn;

  return (
    <div className={cn("flex flex-col gap-3 min-w-0", className)}>
      {/* 1. Primary Strategy Identity Banner */}
      <div className="rounded-xl border border-primary/35 bg-primary/[0.04] p-3.5 flex flex-col gap-2">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="mt-0.5 size-7 rounded-lg bg-primary/15 border border-primary/30 flex items-center justify-center shrink-0">
              <CompassIcon className="size-4 text-primary" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center flex-wrap gap-2">
                <span className="text-[11px] font-mono uppercase tracking-wider text-primary font-semibold">
                  {isVi ? "Chiến thuật nhận diện" : "Detected Strategy"}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-primary/15 text-primary font-mono text-[10px] font-semibold">
                  {dominantStrategy.styleCode}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-muted/60 text-muted-foreground font-mono text-[10px]">
                  {isVi ? "Độ khớp" : "Confidence"} {dominantStrategy.confidence}% · UTC+{report.brokerOffsetHours}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-muted/60 text-muted-foreground font-mono text-[10px]">
                  {report.candlesMatchedCount}/{report.totalTrades} {isVi ? "khớp nến" : "bars matched"}
                </span>
              </div>
              <h3 className="text-sm sm:text-base font-bold text-foreground mt-0.5">
                {isVi ? dominantStrategy.titleVi : dominantStrategy.titleEn}
              </h3>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                {isVi ? dominantStrategy.subtitleVi : dominantStrategy.subtitleEn}
              </p>
            </div>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => void loadFingerprint()}
            disabled={loading}
            className="h-7 w-7 p-0 shrink-0"
            title={isVi ? "Phân tích lại" : "Re-analyze"}
          >
            {loading ? (
              <Spinner variant="dither" size="sm" aria-hidden="true" role={undefined} className="text-primary" />
            ) : (
              <RefreshCwIcon className="size-3.5" />
            )}
          </Button>
        </div>

        {/* Sizing & Risk DNA Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-2 border-t border-border/40">
          <div className="rounded-lg bg-background/50 border border-border/40 px-2.5 py-1.5">
            <div className="text-[10px] text-muted-foreground uppercase">{isVi ? "Cặp chính" : "Focus"}</div>
            <div className="text-xs font-mono font-bold text-foreground">
              {sizingDna.dominantSymbol} ({sizingDna.singleSymbolPct}%)
            </div>
          </div>
          <div className="rounded-lg bg-background/50 border border-border/40 px-2.5 py-1.5">
            <div className="text-[10px] text-muted-foreground uppercase">{isVi ? "Lot chuẩn" : "Base Lot"}</div>
            <div className="text-xs font-mono font-bold text-foreground">
              {sizingDna.dominantLot}L ({sizingDna.fixedLotPct}%)
            </div>
          </div>
          <div className="rounded-lg bg-background/50 border border-border/40 px-2.5 py-1.5">
            <div className="text-[10px] text-muted-foreground uppercase">SL / TP / R:R</div>
            <div className="text-xs font-mono font-bold text-foreground">
              ${sizingDna.medianSlDistance} / ${sizingDna.medianTpDistance} (1:{sizingDna.medianPlannedRR})
            </div>
          </div>
          <div className="rounded-lg bg-background/50 border border-border/40 px-2.5 py-1.5">
            <div className="text-[10px] text-muted-foreground uppercase">Win Rate / PF</div>
            <div className="text-xs font-mono font-bold text-foreground">
              {report.winRate}% · PF {report.profitFactor}
            </div>
          </div>
          <div className="rounded-lg bg-background/50 border border-border/40 px-2.5 py-1.5">
            <div className="text-[10px] text-muted-foreground uppercase">Net PnL</div>
            <div className={cn("text-xs font-mono font-bold", report.netPnl >= 0 ? "text-bull" : "text-bear")}>
              {formatMoney(report.netPnl)}
            </div>
          </div>
          <div className="rounded-lg bg-background/50 border border-border/40 px-2.5 py-1.5">
            <div className="text-[10px] text-muted-foreground uppercase">{isVi ? "Lỗ từng +1R" : "Hit +1R -> Loss"}</div>
            <div className="text-xs font-mono font-bold text-warn">
              {sizingDna.losersReachedOneRCount} {isVi ? "lệnh" : "trades"}
            </div>
          </div>
        </div>
      </div>

      {/* 2. Setup Archetype Clusters */}
      <div className={cn("rounded-xl p-3", FROSTED_CARD_SURFACE)}>
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <LayersIcon className="size-3.5 text-primary" />
            <span>{isVi ? "Phân bố Mẫu hình Chiến thuật trên Biểu đồ" : "Chart Setup Archetype Breakdown"}</span>
          </div>
          <span className="text-[11px] font-mono text-muted-foreground">
            {report.totalTrades} {isVi ? "lệnh đã phân tích" : "trades analyzed"}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
          {clusters.map((c) => {
            const isSelected = archFilter === c.archetype;
            return (
            <Button
              key={c.archetype}
              variant={isSelected ? "secondary" : "outline"}
              fullWidth
              onClick={() => setArchFilter((prev) => (prev === c.archetype ? "all" : c.archetype))}
              className={cn(
                "h-auto flex-col items-stretch justify-start gap-1 p-2.5 text-left whitespace-normal",
                isSelected && "border border-primary/60 bg-primary/10 hover:not-disabled:bg-primary/15"
              )}
            >
              <div className="flex items-center justify-between gap-2 w-full">
                <span className="text-xs font-semibold text-foreground whitespace-normal">
                  {isVi ? c.labelVi : c.labelEn}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-muted/70 font-mono text-[10px] text-foreground shrink-0">
                  {c.count} ({c.sharePct}%)
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 w-full mt-0.5 font-mono text-[11px] tabular-nums">
                <span className="text-muted-foreground">
                  WR {c.winRate}% · PF {c.profitFactor}
                </span>
                <span className={cn("font-bold", c.netPnl >= 0 ? "text-bull" : "text-bear")}>
                  {formatMoney(c.netPnl)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 w-full font-mono text-[10px] text-muted-foreground">
                <span>MAE ${c.avgMae} · MFE ${c.avgMfe}</span>
                <span>{c.avgDurationMin}m avg</span>
              </div>
            </Button>
            );
          })}
        </div>
      </div>

      {/* 3. Multi-Dimensional Edge Matrix */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2.5">
        <DimensionList
          title={isVi ? "Theo Cấu trúc H1" : "H1 Structure Alignment"}
          buckets={dimensions.byH1Alignment}
          isVi={isVi}
        />
        <DimensionList
          title={isVi ? "Theo Phiên / Killzone" : "By ICT Killzone"}
          buckets={dimensions.byKillzone}
          isVi={isVi}
        />
        <DimensionList
          title={isVi ? "Theo Cách Thoát Lệnh" : "By Exit Geometry"}
          buckets={dimensions.byExitReason}
          isVi={isVi}
        />
        <DimensionList
          title={isVi ? "Chiều & Re-entry" : "Direction & Re-entry"}
          buckets={[...dimensions.byDirection, ...dimensions.byEntryType]}
          isVi={isVi}
        />
      </div>

      {/* 4. Strengths & Leaks */}
      {(strengths.length > 0 || leaks.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
          <div className="rounded-lg border border-bull/30 bg-bull/[0.04] p-3 flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-bull">
              <CheckCircle2Icon className="size-3.5" />
              <span>{isVi ? "Lợi thế cốt lõi (Edge)" : "Core Strategy Edges"}</span>
            </div>
            {strengths.map((s, i) => (
              <p key={i} className="text-xs text-foreground/85 leading-relaxed">
                • {s}
              </p>
            ))}
          </div>

          <div className="rounded-lg border border-warn/30 bg-warn/10 p-3 flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-warn">
              <AlertTriangleIcon className="size-3.5" />
              <span>{isVi ? "Điểm rò rỉ lợi nhuận (Leaks)" : "Detected Profit Leaks"}</span>
            </div>
            {leaks.length > 0 ? (
              leaks.map((l, i) => (
                <p key={i} className="text-xs text-foreground/85 leading-relaxed">
                  • {l}
                </p>
              ))
            ) : (
              <p className="text-xs text-muted-foreground">
                {isVi ? "Chưa phát hiện rò rỉ nghiêm trọng." : "No major leaks detected."}
              </p>
            )}
          </div>
        </div>
      )}

      {/* 5. Open Position Context (if any) */}
      {openPositions.length > 0 && (
        <div className={cn("rounded-xl p-3 flex flex-col gap-2", FROSTED_CARD_SURFACE)}>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <CrosshairIcon className="size-3.5 text-primary" />
            <span>{isVi ? "Vị thế đang mở trên biểu đồ" : "Live Open Position Context"}</span>
          </div>
          {openPositions.map((p) => (
            <div
              key={p.ticket}
              className="rounded-lg border border-border/50 bg-background/40 p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
            >
              <div className="flex flex-col gap-0.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono">
                  <span className={cn("font-bold", p.type === "BUY" ? "text-bull" : "text-bear")}>
                    {p.type} {p.symbol} {p.volume}L
                  </span>
                  <span className="text-muted-foreground">#{p.ticket}</span>
                  <span className="text-foreground">@{p.openPrice}</span>
                  <span className="text-muted-foreground">
                    SL {p.sl} (-${p.slDistance}) · TP {p.tp} (+${p.tpDistance}) · 1:{p.plannedRR}
                  </span>
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {isVi ? p.archetypeLabelVi : p.archetypeLabelEn} · Bias[H4:{p.h4Bias}, H1:{p.h1Bias}, M15:{p.m15Bias}] ·{" "}
                  <span className={p.alignedH1 ? "text-bull" : "text-warn"}>
                    {p.alignedH1 ? (isVi ? "Thuận H1" : "H1 Aligned") : (isVi ? "Ngược H1" : "Counter H1")}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap gap-1">
                {p.matchedZones.slice(0, 4).map((z) => (
                  <span key={z} className="px-1.5 py-0.5 rounded bg-muted/60 font-mono text-[10px] text-muted-foreground">
                    {z}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 6. Classified Trades Ledger */}
      <div className={cn("rounded-xl p-3 flex flex-col gap-2", FROSTED_CARD_SURFACE)}>
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <ClockIcon className="size-3.5 text-primary" />
            <span>
              {isVi ? "Chi tiết phân loại từng lệnh trên biểu đồ" : "Per-Trade Chart Classification"} ({filteredTrades.length})
            </span>
          </div>
          {archFilter !== "all" && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setArchFilter("all")}
              className="h-6 px-2 text-[11px]"
            >
              {isVi ? "Xem tất cả" : "Show all"}
            </Button>
          )}
        </div>

        <Table
          density="compact"
          striped
          framed
          maxHeight="380px"
          containerClassName="scrollbar-thin"
          className="text-[11px] font-mono"
        >
          <TableHeader className="in-data-[sticky]:bg-card">
            <TableRow className="hover:bg-transparent">
              <TableHead className="py-1.5 pr-2 pl-0">Ticket</TableHead>
              <TableHead className="py-1.5 pr-2">{isVi ? "Giờ vào" : "Open"}</TableHead>
              <TableHead className="py-1.5 pr-2">{isVi ? "Lệnh" : "Side"}</TableHead>
              <TableHead className="py-1.5 pr-2">{isVi ? "Giá vào → ra" : "Entry → Exit"}</TableHead>
              <TableHead className="py-1.5 pr-2">H1</TableHead>
              <TableHead className="py-1.5 pr-2">MAE / MFE</TableHead>
              <TableHead className="py-1.5 pr-2">{isVi ? "Chiến thuật" : "Setup"}</TableHead>
              <TableHead className="py-1.5 pr-2">{isVi ? "Vùng Chart" : "Chart Zones"}</TableHead>
              <TableHead align="end" className="py-1.5 pr-1 max-md:sticky max-md:right-0 max-md:bg-card">Net</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredTrades.map((t) => (
              <TableRow key={t.ticket} className="border-border/30">
                <TableCell className="py-1.5 pr-2 pl-0 text-muted-foreground">#{t.ticket}</TableCell>
                <TableCell className="py-1.5 pr-2 whitespace-nowrap text-muted-foreground">
                  {renderUtcSeparated(t.openTimeUtcMs)}
                </TableCell>
                <TableCell className={cn("py-1.5 pr-2 font-bold", t.type === "BUY" ? "text-bull" : "text-bear")}>
                  {t.type}
                </TableCell>
                <TableCell className="py-1.5 pr-2 whitespace-nowrap tabular-nums">
                  {t.openPrice.toFixed(2)} → {t.closePrice.toFixed(2)}
                </TableCell>
                <TableCell className="py-1.5 pr-2">
                  <span
                    className={cn(
                      "px-1 py-0.5 rounded text-[10px]",
                      t.alignedH1 ? "bg-bull/15 text-bull" : "bg-warn/15 text-warn",
                    )}
                  >
                    {t.alignedH1 ? "OK" : "CT"}
                  </span>
                </TableCell>
                <TableCell className="py-1.5 pr-2 whitespace-nowrap text-muted-foreground tabular-nums">
                  -${t.mae.toFixed(1)} / +${t.mfe.toFixed(1)}
                </TableCell>
                <TableCell className="py-1.5 pr-2 whitespace-nowrap">
                  <span className="px-1.5 py-0.5 rounded bg-primary/10 text-primary">
                    {t.archetypeShortTag}
                  </span>
                </TableCell>
                <TableCell className="py-1.5 pr-2 max-w-[220px] truncate text-muted-foreground" title={t.matchedZones.join(", ")}>
                  {t.matchedZones.slice(0, 3).join(", ") || "-"}
                </TableCell>
                <TableCell
                  align="end"
                  className={cn(
                    "py-1.5 pr-1 font-semibold whitespace-nowrap max-md:sticky max-md:right-0 max-md:bg-card",
                    t.netPnl > 0 ? "text-bull" : t.netPnl < 0 ? "text-bear" : "text-muted-foreground",
                  )}
                >
                  {formatMoney(t.netPnl)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
