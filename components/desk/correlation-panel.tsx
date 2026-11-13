"use client";

import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ActivityIcon,
  AlertTriangleIcon,
  ArrowDownRightIcon,
  ArrowUpRightIcon,
  InfoIcon,
  MessageSquareIcon,
  ShieldCheckIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export type CorrelationPanelProps = {
  symbols: string[];
  matrix: Array<Array<number | null>>;
  pairs: Array<{
    a: string;
    b: string;
    pearson: number | null;
    samples?: number;
  }>;
  timeframe: string;
  from?: string;
  to?: string;
  className?: string;
  /**
   * `desk` — large matrix cells for research desk.
   * `compact` — chat tool card (smaller).
   */
  variant?: "desk" | "compact";
};

/** Continuous heat styling using adaptive semantic tokens */
function cellStyle(r: number | null, diagonal: boolean): string {
  if (diagonal) {
    return "bg-muted/20 text-muted-foreground/45 border border-border/30 font-medium select-none";
  }
  if (r == null) {
    return "bg-muted/20 text-muted-foreground border border-border/30";
  }
  if (r >= 0.7) {
    return "bg-bull/25 text-bull border border-bull/45 font-bold shadow-xs hover:bg-bull/35 cursor-pointer";
  }
  if (r >= 0.4) {
    return "bg-bull/15 text-bull border border-bull/30 font-semibold hover:bg-bull/25 cursor-pointer";
  }
  if (r >= 0.15) {
    return "bg-bull/10 text-bull/80 border border-bull/20 hover:bg-bull/20 cursor-pointer";
  }
  if (r > -0.15) {
    return "bg-card/45 text-muted-foreground border border-border/30 hover:bg-muted/30 cursor-pointer";
  }
  if (r > -0.4) {
    return "bg-bear/10 text-bear/80 border border-bear/20 hover:bg-bear/20 cursor-pointer";
  }
  if (r > -0.7) {
    return "bg-bear/15 text-bear border border-bear/30 font-semibold hover:bg-bear/25 cursor-pointer";
  }
  return "bg-bear/25 text-bear border border-bear/45 font-bold shadow-xs hover:bg-bear/35 cursor-pointer";
}

export function CorrelationPanel({
  symbols,
  matrix,
  pairs,
  timeframe,
  from,
  to,
  className,
  variant = "compact",
}: CorrelationPanelProps) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const isDesk = variant === "desk";
  const n = symbols.length;

  // Selected cell & hover crosshair for interactive studio
  const [selectedPair, setSelectedPair] = useState<{
    a: string;
    b: string;
    r: number | null;
    samples?: number;
  } | null>(null);
  const [hoveredCell, setHoveredCell] = useState<{
    a: string;
    b: string;
  } | null>(null);

  const ranked = useMemo(() => {
    return [...pairs]
      .filter((p) => p.pearson != null)
      .sort(
        (a, b) => Math.abs(b.pearson ?? 0) - Math.abs(a.pearson ?? 0),
      )
      .slice(0, isDesk ? 8 : 6);
  }, [pairs, isDesk]);

  const defaultPair = useMemo(() => {
    const top = ranked[0];
    if (!top) return null;
    return {
      a: top.a,
      b: top.b,
      r: top.pearson,
      samples: top.samples,
    };
  }, [ranked]);

  const effectiveSelected = useMemo(() => {
    if (
      selectedPair &&
      symbols.includes(selectedPair.a) &&
      symbols.includes(selectedPair.b)
    ) {
      const latest = pairs.find(
        (p) =>
          (p.a === selectedPair.a && p.b === selectedPair.b) ||
          (p.a === selectedPair.b && p.b === selectedPair.a),
      );
      if (latest) {
        return {
          a: selectedPair.a,
          b: selectedPair.b,
          r: latest.pearson,
          samples: latest.samples,
        };
      }
      return selectedPair;
    }
    return defaultPair;
  }, [selectedPair, defaultPair, symbols, pairs]);

  const crosshair = hoveredCell ?? effectiveSelected;

  const rangeLabel =
    from && to ? `${from.slice(0, 10)} → ${to.slice(0, 10)}` : null;

  const topPos = useMemo(() => {
    const valid = pairs.filter((p) => p.pearson != null && p.pearson > 0);
    return valid.sort((a, b) => (b.pearson ?? 0) - (a.pearson ?? 0))[0] ?? null;
  }, [pairs]);

  const topNeg = useMemo(() => {
    const valid = pairs.filter((p) => p.pearson != null && p.pearson < 0);
    return valid.sort((a, b) => (a.pearson ?? 0) - (b.pearson ?? 0))[0] ?? null;
  }, [pairs]);

  const avgAbsR = useMemo(() => {
    const valid = pairs.filter((p) => p.pearson != null);
    if (!valid.length) return 0;
    const sum = valid.reduce((acc, p) => acc + Math.abs(p.pearson ?? 0), 0);
    return sum / valid.length;
  }, [pairs]);

  const handleCellClick = (row: string, col: string, r: number | null) => {
    if (row === col) return;
    const match = pairs.find(
      (p) => (p.a === row && p.b === col) || (p.a === col && p.b === row),
    );
    setSelectedPair({
      a: row,
      b: col,
      r,
      samples: match?.samples,
    });
  };

  if (isDesk) {
    const activeR = effectiveSelected?.r ?? 0;
    const clampedPct = Math.min(100, Math.max(0, Math.round(avgAbsR * 100)));
    const validPairs = pairs.filter((p) => p.pearson != null);
    const syncPairs = validPairs.filter((p) => (p.pearson ?? 0) >= 0.65);
    const hedgePairs = validPairs.filter((p) => (p.pearson ?? 0) <= -0.35);
    const indiePairs = validPairs.filter((p) => Math.abs(p.pearson ?? 0) < 0.3);
    return (
      <div
        className={cn(
          "grid w-full grid-cols-1 gap-3.5 lg:h-full lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_420px]",
          className,
        )}
        data-slot="forex-correlation"
        data-variant={variant}
      >
        {/* LEFT: Full-Canvas Crosshair Matrix Stage */}
        <div className="flex flex-col lg:min-h-0 justify-between gap-2.5">
          {/* Meta + Divergence Gradient Scale */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/35 pb-2 text-xs text-muted-foreground shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-semibold text-foreground truncate">
                {t.correlation.matrixTitle}
              </span>
              <span className="rounded border border-border/50 bg-muted/25 px-1.5 py-0 font-mono text-[10px] font-bold uppercase text-foreground/85">
                {n}×{n} · {timeframe}
              </span>
              {rangeLabel ? (
                <span className="hidden sm:inline font-mono text-[10.5px] tabular-nums text-muted-foreground/85">
                  {rangeLabel}
                </span>
              ) : null}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span className="font-mono text-[10px] font-bold text-bear tabular-nums">
                -1.0
              </span>
              <div
                className="h-2 w-24 sm:w-32 rounded-full border border-border/40"
                style={{
                  background:
                    "linear-gradient(90deg, rgba(239,68,68,0.55) 0%, rgba(120,120,120,0.18) 50%, rgba(16,185,129,0.55) 100%)",
                }}
                aria-hidden
              />
              <span className="font-mono text-[10px] font-bold text-bull tabular-nums">
                +1.0
              </span>
            </div>
          </div>

          {/* Fluid Full-Stage n×n Crosshair Matrix */}
          <div className="lg:flex-1 lg:min-h-0 overflow-x-auto scrollbar-thin flex flex-col">
            <div
              className="grid w-full lg:h-full gap-1.5 sm:gap-2"
              style={{
                gridTemplateColumns: `minmax(4rem, auto) repeat(${n}, minmax(3.1rem, 1fr))`,
                gridTemplateRows: `auto repeat(${n}, minmax(2.65rem, 1fr))`,
              }}
              onMouseLeave={() => setHoveredCell(null)}
            >
              {/* Top-left axis hint */}
              <div className="flex items-end justify-end pr-2 pb-1 font-mono text-[10px] font-semibold text-muted-foreground/50 uppercase">
                r
              </div>

              {/* Column headers with crosshair highlight */}
              {symbols.map((s) => {
                const axisHot =
                  crosshair != null && (crosshair.a === s || crosshair.b === s);
                return (
                  <div
                    key={`h-${s}`}
                    className={cn(
                      "flex items-end justify-center pb-1 text-center font-mono text-[11px] sm:text-xs lg:text-[13px] font-bold tracking-tight transition-colors",
                      axisHot ? "text-primary" : "text-foreground/85",
                    )}
                  >
                    {s}
                  </div>
                );
              })}

              {/* Rows */}
              {symbols.map((row, i) => {
                const rowHot =
                  crosshair != null &&
                  (crosshair.a === row || crosshair.b === row);
                return (
                  <div key={`r-${row}`} className="contents">
                    <div
                      className={cn(
                        "flex items-center justify-end pr-2 sm:pr-2.5 font-mono text-[11px] sm:text-xs lg:text-[13px] font-bold tracking-tight transition-colors",
                        rowHot ? "text-primary" : "text-foreground/85",
                      )}
                    >
                      {row}
                    </div>
                    {symbols.map((col, j) => {
                      const v = matrix[i]?.[j] ?? (i === j ? 1 : null);
                      const diagonal = i === j;
                      const isSelected =
                        effectiveSelected != null &&
                        ((effectiveSelected.a === row &&
                          effectiveSelected.b === col) ||
                          (effectiveSelected.a === col &&
                            effectiveSelected.b === row));
                      const inCrosshair =
                        hoveredCell != null &&
                        !diagonal &&
                        ((hoveredCell.a === row && hoveredCell.b === col) ||
                          (hoveredCell.a === col && hoveredCell.b === row));
                      const tagLabel =
                        diagonal
                          ? row
                          : v == null
                            ? ""
                            : v >= 0.7
                              ? isVi
                                ? "Đồng pha"
                                : "Sync"
                              : v <= -0.7
                                ? isVi
                                  ? "Ngược pha"
                                  : "Inverse"
                                : Math.abs(v) >= 0.4
                                  ? isVi
                                    ? "Liên kết"
                                    : "Linked"
                                  : isVi
                                    ? "Độc lập"
                                    : "Low";

                      return (
                        <button
                          key={`${row}-${col}`}
                          type="button"
                          disabled={diagonal}
                          onMouseEnter={() => {
                            if (!diagonal) setHoveredCell({ a: row, b: col });
                          }}
                          onClick={() => handleCellClick(row, col, v)}
                          title={
                            diagonal
                              ? `${row} · Tự tương quan 1.00`
                              : `${row} ↔ ${col} · r=${v == null ? "N/A" : v.toFixed(3)}`
                          }
                          className={cn(
                            "relative flex h-full min-h-[2.65rem] sm:min-h-[3.25rem] flex-col items-center justify-center gap-0.5 rounded-xl font-mono tabular-nums transition-all px-1",
                            cellStyle(v, diagonal),
                            isSelected &&
                              "ring-2 ring-primary ring-offset-1 ring-offset-background z-10 font-bold",
                            inCrosshair && !isSelected && "ring-1 ring-primary/60 z-10",
                          )}
                        >
                          <span
                            className={cn(
                              "leading-none",
                              diagonal
                                ? "text-xs sm:text-sm font-medium text-muted-foreground/55"
                                : "text-xs sm:text-sm lg:text-base font-extrabold",
                            )}
                          >
                            {diagonal ? "1.00" : v == null ? "—" : v.toFixed(2)}
                          </span>
                          {tagLabel ? (
                            <span
                              className={cn(
                                "hidden sm:block text-[9px] font-semibold uppercase tracking-wider leading-none",
                                diagonal ? "text-muted-foreground/45" : "opacity-75",
                              )}
                            >
                              {tagLabel}
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>

          <p
            className="shrink-0 truncate text-[10px] text-muted-foreground/75"
            title={t.correlation.footnote}
          >
            {t.correlation.footnote}
          </p>
        </div>

        {/* RIGHT RAIL: Telemetry Strip + Auto/Locked Inspector + Magnitude Bars */}
        <div className="flex flex-col gap-2.5 lg:min-h-0">
          {/* 1. Unified Basket Concentration Telemetry */}
          <div className="shrink-0 overflow-hidden rounded-xl border border-border/50 bg-background/60">
            <div className="flex flex-col gap-1.5 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                  {isVi ? "Độ ghép nối danh mục (|r|)" : "Basket Coupling (|r|)"}
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-sm font-black tabular-nums text-foreground">
                    {avgAbsR.toFixed(2)}
                  </span>
                  <span
                    className={cn(
                      "rounded border px-1.5 py-0 font-mono text-[9.5px] font-bold uppercase",
                      avgAbsR >= 0.65
                        ? "border-bear/40 bg-bear/15 text-bear"
                        : avgAbsR >= 0.45
                          ? "border-warn/40 bg-warn/15 text-warn"
                          : "border-bull/40 bg-bull/15 text-bull",
                    )}
                  >
                    {avgAbsR >= 0.65
                      ? isVi
                        ? "Trùng cao"
                        : "Clustered"
                      : avgAbsR >= 0.45
                        ? isVi
                          ? "Trung bình"
                          : "Moderate"
                        : isVi
                          ? "Phân tán"
                          : "Diversified"}
                  </span>
                </div>
              </div>

              {/* Coupling bar */}
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted/40">
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-300",
                    avgAbsR >= 0.65
                      ? "bg-bear"
                      : avgAbsR >= 0.45
                        ? "bg-warn"
                        : "bg-bull",
                  )}
                  style={{ width: `${clampedPct}%` }}
                />
              </div>
            </div>

            {/* Split Extremes Strip (+r / -r clickable) */}
            <div className="grid grid-cols-2 divide-x divide-border/40 border-t border-border/40 bg-muted/10">
              <button
                type="button"
                disabled={!topPos}
                onClick={() =>
                  topPos &&
                  setSelectedPair({
                    a: topPos.a,
                    b: topPos.b,
                    r: topPos.pearson,
                    samples: topPos.samples,
                  })
                }
                className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 text-left transition-colors hover:bg-bull/10 disabled:opacity-50 cursor-pointer"
              >
                <div className="min-w-0">
                  <span className="flex items-center gap-0.5 text-[9.5px] font-bold uppercase text-bull">
                    <ArrowUpRightIcon className="size-3 shrink-0" />
                    {isVi ? "Thuận nhất" : "Max +r"}
                  </span>
                  <p className="truncate font-mono text-[10.5px] font-semibold text-foreground">
                    {topPos ? `${topPos.a}/${topPos.b}` : "—"}
                  </p>
                </div>
                <span className="font-mono text-sm font-black tabular-nums text-bull shrink-0">
                  {topPos?.pearson != null ? `+${topPos.pearson.toFixed(2)}` : "—"}
                </span>
              </button>

              <button
                type="button"
                disabled={!topNeg}
                onClick={() =>
                  topNeg &&
                  setSelectedPair({
                    a: topNeg.a,
                    b: topNeg.b,
                    r: topNeg.pearson,
                    samples: topNeg.samples,
                  })
                }
                className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 text-left transition-colors hover:bg-bear/10 disabled:opacity-50 cursor-pointer"
              >
                <div className="min-w-0">
                  <span className="flex items-center gap-0.5 text-[9.5px] font-bold uppercase text-bear">
                    <ArrowDownRightIcon className="size-3 shrink-0" />
                    {isVi ? "Nghịch nhất" : "Max -r"}
                  </span>
                  <p className="truncate font-mono text-[10.5px] font-semibold text-foreground">
                    {topNeg ? `${topNeg.a}/${topNeg.b}` : "—"}
                  </p>
                </div>
                <span className="font-mono text-sm font-black tabular-nums text-bear shrink-0">
                  {topNeg?.pearson != null ? topNeg.pearson.toFixed(2) : "—"}
                </span>
              </button>
            </div>
          </div>

          {/* 2. Deep-Dive Pair Inspector (Auto-focused on strongest pair until user locks one) */}
          <div
            className={cn(
              "shrink-0 rounded-xl border p-2.5 transition-colors flex flex-col justify-between gap-2",
              effectiveSelected
                ? "border-primary/40 bg-primary/5"
                : "border-border/40 bg-muted/10",
            )}
          >
            {effectiveSelected ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <ActivityIcon className="size-3.5 text-primary shrink-0" />
                    <h4 className="font-mono text-xs font-black text-foreground truncate">
                      {effectiveSelected.a} ↔ {effectiveSelected.b}
                    </h4>
                    <span className="rounded border border-border/50 bg-background/70 px-1 py-0 font-mono text-[9px] font-semibold uppercase text-muted-foreground">
                      {selectedPair ? (isVi ? "Đang chọn" : "Pinned") : "Auto"}
                    </span>
                  </div>
                  <Badge
                    variant="outline"
                    className={cn(
                      "font-mono text-[10.5px] font-bold shrink-0 px-1.5 py-0 tabular-nums",
                      effectiveSelected.r != null && effectiveSelected.r >= 0.7
                        ? "border-bull/45 bg-bull/15 text-bull"
                        : effectiveSelected.r != null && effectiveSelected.r <= -0.7
                          ? "border-bear/45 bg-bear/15 text-bear"
                          : "border-border/50 bg-background/60 text-foreground",
                    )}
                  >
                    r = {effectiveSelected.r != null ? effectiveSelected.r.toFixed(3) : "N/A"}
                  </Badge>
                </div>

                {/* Centered bipolar correlation meter (-1 .. 0 .. +1) */}
                <div className="relative h-1.5 w-full rounded-full bg-muted/45 overflow-hidden">
                  <div className="absolute left-1/2 top-0 bottom-0 w-px bg-border/80" />
                  <div
                    className={cn(
                      "absolute top-0 bottom-0 rounded-full transition-all duration-300",
                      activeR >= 0 ? "bg-bull" : "bg-bear",
                    )}
                    style={{
                      left: activeR >= 0 ? "50%" : `${Math.max(0, 50 + activeR * 50)}%`,
                      width: `${Math.min(50, Math.abs(activeR) * 50)}%`,
                    }}
                  />
                </div>

                <p className="text-[11px] leading-snug text-muted-foreground line-clamp-2">
                  {effectiveSelected.r != null && effectiveSelected.r >= 0.7
                    ? isVi
                      ? "Tương quan thuận mạnh (r ≥ 0.7): Mua cả hai sẽ nhân đôi rủi ro cùng chiều."
                      : "Strong positive (r ≥ 0.7): Long both doubles directional risk."
                    : effectiveSelected.r != null && effectiveSelected.r <= -0.7
                      ? isVi
                        ? "Tương quan nghịch mạnh (r ≤ -0.7): Mua A & Bán B tạo vị thế đồng pha."
                        : "Strong inverse (r ≤ -0.7): Long A & Short B aligns exposure."
                      : effectiveSelected.r != null && Math.abs(effectiveSelected.r) < 0.3
                        ? isVi
                          ? "Độc lập (|r| < 0.3): Phù hợp phân tán rủi ro danh mục."
                          : "Uncorrelated (|r| < 0.3): Ideal for portfolio diversification."
                        : isVi
                          ? "Tương quan vừa: Có liên kết nhưng vẫn có độ trễ giá."
                          : "Moderate correlation: Partial co-movement with divergence."}
                </p>

                <div className="flex items-center justify-between gap-2 border-t border-border/30 pt-1.5">
                  <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                    {effectiveSelected.samples
                      ? `${effectiveSelected.samples} ${isVi ? "mẫu" : "bars"}`
                      : `${timeframe.toUpperCase()} · 30D`}
                  </span>
                  <Link
                    to="/chat"
                    search={{
                      q: `forex_correlation symbols ${effectiveSelected.a},${effectiveSelected.b} timeframe ${timeframe}`,
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-primary/45 bg-primary/15 px-2.5 py-0.5 text-[11px] font-semibold text-primary transition-colors hover:bg-primary/25"
                  >
                    <MessageSquareIcon className="size-3" />
                    <span>{isVi ? "Phân tích AI" : "AI Analyze"}</span>
                  </Link>
                </div>
              </>
            ) : (
              <div className="my-auto flex items-center gap-2 text-xs text-muted-foreground">
                <InfoIcon className="size-4 text-primary/70 shrink-0" />
                <span>
                  {isVi
                    ? "Nhấp vào ô bất kỳ trên ma trận để xem khuyến nghị rủi ro."
                    : "Click any matrix cell to inspect pair exposure."}
                </span>
              </div>
            )}
          </div>

          {/* 3. Ranked Correlation Spectrum (with magnitude bars) */}
          {ranked.length > 0 ? (
            <div className="flex flex-col lg:flex-1 lg:min-h-0 rounded-xl border border-border/50 bg-background/60 p-2.5">
              <div className="mb-1.5 flex items-center justify-between shrink-0">
                <p className="font-mono text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                  {isVi ? "Xếp hạng tương quan" : "Ranked Spectrum"}
                </p>
                <span className="font-mono text-[10px] text-muted-foreground">
                  {pairs.length} {isVi ? "cặp" : "pairs"}
                </span>
              </div>
              <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto scrollbar-thin flex flex-col divide-y divide-border/25">
                {ranked.map((p, idx) => {
                  const r = p.pearson!;
                  const pos = r >= 0;
                  const pct = Math.min(100, Math.round(Math.abs(r) * 100));
                  const active =
                    effectiveSelected != null &&
                    ((effectiveSelected.a === p.a &&
                      effectiveSelected.b === p.b) ||
                      (effectiveSelected.a === p.b &&
                        effectiveSelected.b === p.a));
                  return (
                    <button
                      key={`${p.a}-${p.b}`}
                      type="button"
                      onClick={() =>
                        setSelectedPair({
                          a: p.a,
                          b: p.b,
                          r: p.pearson,
                          samples: p.samples,
                        })
                      }
                      className={cn(
                        "flex items-center gap-2 px-1.5 py-1.5 font-mono text-[11px] tabular-nums transition-colors cursor-pointer rounded-md",
                        active ? "bg-primary-soft" : "hover:bg-muted/30",
                      )}
                    >
                      <span className="w-4 text-[10px] text-muted-foreground shrink-0 text-left">
                        #{idx + 1}
                      </span>
                      <span
                        className={cn(
                          "w-28 truncate text-left font-semibold",
                          active ? "text-primary font-bold" : "text-foreground",
                        )}
                      >
                        {p.a}/{p.b}
                      </span>
                      <div className="flex-1 h-1.5 rounded-full bg-muted/40 overflow-hidden">
                        <div
                          className={cn(
                            "h-full rounded-full",
                            pos ? "bg-bull/85" : "bg-bear/85",
                          )}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span
                        className={cn(
                          "w-12 text-right font-bold shrink-0",
                          pos ? "text-bull" : "text-bear",
                        )}
                      >
                        {pos ? "+" : ""}
                        {r.toFixed(2)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* 4. Portfolio Regime Breakdown Strip */}
          {validPairs.length > 0 ? (
            <div className="shrink-0 grid grid-cols-3 gap-1.5">
              <div className="rounded-xl border border-bull/25 bg-bull/5 px-2.5 py-1.5">
                <span className="block font-mono text-[9.5px] font-bold uppercase text-bull">
                  {isVi ? "Đồng pha ≥0.65" : "Sync ≥0.65"}
                </span>
                <span className="font-mono text-sm font-black tabular-nums text-foreground">
                  {syncPairs.length}
                </span>
                <span className="ml-1 text-[10px] text-muted-foreground">
                  {isVi ? "cặp" : "pairs"}
                </span>
              </div>
              <div className="rounded-xl border border-bear/25 bg-bear/5 px-2.5 py-1.5">
                <span className="block font-mono text-[9.5px] font-bold uppercase text-bear">
                  {isVi ? "Đối ứng ≤-0.35" : "Hedge ≤-0.35"}
                </span>
                <span className="font-mono text-sm font-black tabular-nums text-foreground">
                  {hedgePairs.length}
                </span>
                <span className="ml-1 text-[10px] text-muted-foreground">
                  {isVi ? "cặp" : "pairs"}
                </span>
              </div>
              <div className="rounded-xl border border-border/45 bg-background/60 px-2.5 py-1.5">
                <span className="block font-mono text-[9.5px] font-bold uppercase text-muted-foreground">
                  {isVi ? "Độc lập <0.30" : "Indie <0.30"}
                </span>
                <span className="font-mono text-sm font-black tabular-nums text-foreground">
                  {indiePairs.length}
                </span>
                <span className="ml-1 text-[10px] text-muted-foreground">
                  {isVi ? "cặp" : "pairs"}
                </span>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "w-full space-y-3",
        !isDesk &&
          "glass-surface max-w-(--thread-max-width) rounded-lg px-3 py-2",
        className,
      )}
      data-slot="forex-correlation"
      data-variant={variant}
    >
      {/* 4 Quantitative Insight Metric Cards (2x2 on phones, 4 cols on lg) */}
      <div className="grid grid-cols-2 gap-1.5 sm:gap-2.5 lg:grid-cols-4">
        {/* Card 1: Top Positive Correlation */}
        <div className="glass-surface flex flex-col justify-between rounded-xl border border-bull/30 bg-bull/10 p-2 sm:p-2.5 shadow-[var(--glass-hairline-specular)]">
          <div className="flex items-center justify-between gap-1">
            <span className="flex items-center gap-1 text-[9.5px] sm:text-[10px] font-bold tracking-wider text-bull uppercase min-w-0">
              <ArrowUpRightIcon className="size-3 shrink-0" />
              <span className="truncate hidden sm:inline">{isVi ? "Thuận Mạnh Nhất (+r)" : "Strongest Positive (+r)"}</span>
              <span className="truncate sm:hidden">{isVi ? "Thuận (+r)" : "Top (+r)"}</span>
            </span>
            <span className="rounded border border-bull/30 bg-bull/15 px-1.5 py-0.5 font-mono text-[9.5px] sm:text-[10px] font-bold text-bull shrink-0">
              +r
            </span>
          </div>
          <div className="mt-1 sm:mt-1.5 flex items-baseline gap-1.5 sm:gap-2 min-w-0">
            <span className="font-mono text-lg sm:text-2xl font-black text-bull tabular-nums shrink-0">
              {topPos?.pearson != null ? `+${topPos.pearson.toFixed(2)}` : "—"}
            </span>
            <span className="truncate text-[11px] sm:text-xs font-bold text-foreground">
              {topPos ? `${topPos.a} ↔ ${topPos.b}` : isVi ? "Không có" : "None"}
            </span>
          </div>
          <div className="hidden sm:block mt-0.5 text-[10px] font-mono text-muted-foreground truncate">
            {isVi
              ? "Biến động cùng chiều: mua cả 2 tăng gấp đôi rủi ro"
              : "Strong co-movement: doubles directional risk"}
          </div>
        </div>

        {/* Card 2: Top Negative Correlation */}
        <div className="glass-surface flex flex-col justify-between rounded-xl border border-bear/30 bg-bear/10 p-2 sm:p-2.5 shadow-[var(--glass-hairline-specular)]">
          <div className="flex items-center justify-between gap-1">
            <span className="flex items-center gap-1 text-[9.5px] sm:text-[10px] font-bold tracking-wider text-bear uppercase min-w-0">
              <ArrowDownRightIcon className="size-3 shrink-0" />
              <span className="truncate hidden sm:inline">{isVi ? "Nghịch Mạnh Nhất (-r)" : "Strongest Inverse (-r)"}</span>
              <span className="truncate sm:hidden">{isVi ? "Nghịch (-r)" : "Top (-r)"}</span>
            </span>
            <span className="rounded border border-bear/30 bg-bear/15 px-1.5 py-0.5 font-mono text-[9.5px] sm:text-[10px] font-bold text-bear shrink-0">
              -r
            </span>
          </div>
          <div className="mt-1 sm:mt-1.5 flex items-baseline gap-1.5 sm:gap-2 min-w-0">
            <span className="font-mono text-lg sm:text-2xl font-black text-bear tabular-nums shrink-0">
              {topNeg?.pearson != null ? topNeg.pearson.toFixed(2) : "—"}
            </span>
            <span className="truncate text-[11px] sm:text-xs font-bold text-foreground">
              {topNeg ? `${topNeg.a} ↔ ${topNeg.b}` : isVi ? "Không có" : "None"}
            </span>
          </div>
          <div className="hidden sm:block mt-0.5 text-[10px] font-mono text-muted-foreground truncate">
            {isVi
              ? "Phòng hộ tự nhiên: Mua A và Bán B là vị thế đồng pha"
              : "Natural hedge: Long A and Short B aligns risk"}
          </div>
        </div>

        {/* Card 3: Average Matrix Coupling */}
        <div className="glass-surface flex flex-col justify-between rounded-xl border border-border/40 p-2 sm:p-2.5 shadow-[var(--glass-hairline-specular)]">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[9.5px] sm:text-[10px] font-bold tracking-wider text-muted-foreground uppercase truncate">
              {isVi ? "Ghép Nối (|r|)" : "Mean |r|"}
            </span>
            <span
              className={cn(
                "rounded border px-1 sm:px-1.5 py-0.5 font-mono text-[9.5px] sm:text-[10px] font-bold uppercase shrink-0",
                avgAbsR >= 0.6
                  ? "border-warn/40 bg-warn/15 text-warn"
                  : "border-bull/40 bg-bull/15 text-bull",
              )}
            >
              {avgAbsR >= 0.6
                ? isVi
                  ? "Tập trung"
                  : "High Risk"
                : isVi
                  ? "Phân tán"
                  : "Diversified"}
            </span>
          </div>
          <div className="mt-1 sm:mt-1.5 flex items-baseline gap-1.5 sm:gap-2 min-w-0">
            <span className="font-mono text-lg sm:text-2xl font-black text-foreground tabular-nums shrink-0">
              {avgAbsR.toFixed(2)}
            </span>
            <span className="text-[11px] sm:text-xs text-muted-foreground truncate">
              {avgAbsR >= 0.6
                ? isVi
                  ? "Rủi ro tập trung"
                  : "Concentration"
                : isVi
                  ? "Danh mục tốt"
                  : "Diversified"}
            </span>
          </div>
          <div className="hidden sm:block mt-0.5 text-[10px] font-mono text-muted-foreground">
            {isVi ? "Tương quan tuyệt đối bình quân" : "Average absolute correlation"}
          </div>
        </div>

        {/* Card 4: Matrix Dimension & TF */}
        <div className="glass-surface flex flex-col justify-between rounded-xl border border-primary/30 bg-primary/10 p-2 sm:p-2.5 shadow-[var(--glass-hairline-specular)]">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[9.5px] sm:text-[10px] font-bold tracking-wider text-primary uppercase truncate">
              {isVi ? "Mẫu" : "Sample"}
            </span>
            <span className="rounded border border-primary/30 bg-primary/15 px-1.5 py-0.5 font-mono text-[9.5px] sm:text-[10px] font-bold text-primary uppercase shrink-0">
              {timeframe}
            </span>
          </div>
          <div className="mt-1 sm:mt-1.5 flex items-baseline gap-1.5 sm:gap-2 min-w-0">
            <span className="font-mono text-lg sm:text-2xl font-black text-foreground tabular-nums shrink-0">
              {n}×{n}
            </span>
            <span className="text-[11px] sm:text-xs font-semibold text-muted-foreground truncate">
              {pairs.length} {isVi ? "Cặp" : "Pairs"}
            </span>
          </div>
          <div className="hidden sm:block mt-0.5 text-[10px] font-mono text-muted-foreground truncate">
            {rangeLabel ?? (isVi ? "30 ngày lookback log-return" : "30 days lookback")}
          </div>
        </div>
      </div>

      {/* Meta Bar */}
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-2 border-b border-border/30 pb-2 text-muted-foreground",
          isDesk ? "text-xs" : "text-[11px]",
        )}
      >
        <div className="flex items-center gap-2">
          <span className="font-semibold text-foreground">
            {t.correlation.matrixTitle}
          </span>
          <span className="opacity-40">·</span>
          <span className="rounded border border-border/40 bg-muted/30 px-1.5 py-0.2 font-mono text-[10px] uppercase text-foreground/80">
            {timeframe}
          </span>
          {rangeLabel ? (
            <>
              <span className="opacity-40">·</span>
              <span className="font-mono text-[11px] tabular-nums">{rangeLabel}</span>
            </>
          ) : null}
        </div>
        <div className="text-[11px] text-muted-foreground">
          {isVi
            ? "Nhấp vào ô bất kỳ để tra cứu khuyến nghị rủi ro"
            : "Click any cell to inspect detailed pair risk"}
        </div>
      </div>

      {/* Heat Matrix */}
      <div className="overflow-x-auto p-1.5 sm:p-2 scrollbar-thin">
        <div
          className={cn(
            "inline-grid gap-1 sm:gap-1.5",
            isDesk
              ? "min-w-full [--corr-label:3rem] sm:[--corr-label:4rem] [--corr-cell:2.6rem] sm:[--corr-cell:4rem]"
              : "gap-1 [--corr-label:3rem] [--corr-cell:2.75rem]",
          )}
          style={{
            gridTemplateColumns: `minmax(var(--corr-label), auto) repeat(${n}, minmax(var(--corr-cell), 1fr))`,
          }}
        >
          {/* Top-left corner */}
          <div className="min-h-0" aria-hidden />

          {/* Column headers */}
          {symbols.map((s) => (
            <div
              key={`h-${s}`}
              className={cn(
                "flex items-end justify-center pb-1 text-center font-mono font-bold tracking-tight text-foreground",
                isDesk ? "text-xs sm:text-sm" : "text-[10px]",
              )}
            >
              {s}
            </div>
          ))}

          {/* Rows */}
          {symbols.map((row, i) => (
            <div key={`r-${row}`} className="contents">
              <div
                className={cn(
                  "flex items-center font-mono font-bold tracking-tight text-foreground",
                  isDesk
                    ? "pr-2 text-xs sm:text-sm"
                    : "pr-1 text-[10px]",
                )}
              >
                {row}
              </div>
              {symbols.map((col, j) => {
                const v = matrix[i]?.[j] ?? (i === j ? 1 : null);
                const diagonal = i === j;
                const isSelected =
                  selectedPair &&
                  ((selectedPair.a === row && selectedPair.b === col) ||
                    (selectedPair.a === col && selectedPair.b === row));

                return (
                  <button
                    key={`${row}-${col}`}
                    type="button"
                    disabled={diagonal}
                    onClick={() => handleCellClick(row, col, v)}
                    title={
                      diagonal
                        ? `${row} · Tự tương quan 1.00`
                        : `${row} ↔ ${col} · r=${v == null ? "N/A" : v.toFixed(3)}`
                    }
                    className={cn(
                      "flex items-center justify-center rounded-xl font-mono tabular-nums transition-all relative",
                      isDesk
                        ? "min-h-[2.25rem] sm:min-h-[2.5rem] text-xs sm:text-sm font-semibold"
                        : "min-h-8 px-1 text-xs font-medium",
                      cellStyle(v, diagonal),
                      isSelected
                        ? "ring-2 ring-primary ring-offset-1 ring-offset-background shadow-[0_0_12px_rgba(0,230,153,0.5)] z-10 font-bold"
                        : "hover:scale-[1.01] hover:z-10",
                    )}
                  >
                    {diagonal
                      ? "1.00"
                      : v == null
                        ? "—"
                        : v.toFixed(2)}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Interactive Cell Inspector */}
      {selectedPair && (
        <div className="glass-surface animate-in fade-in slide-in-from-top-1 duration-200 rounded-xl border border-primary/40 p-2.5 sm:p-3 shadow-[var(--glass-hairline-specular)]">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex size-7.5 shrink-0 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary">
                <ActivityIcon className="size-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="font-mono text-xs font-black text-foreground sm:text-sm">
                    {selectedPair.a} ↔ {selectedPair.b}
                  </h4>
                  <Badge
                    variant="outline"
                    className={cn(
                      "font-mono text-[10px] font-bold",
                      selectedPair.r != null && selectedPair.r >= 0.7
                        ? "border-bull/40 bg-bull/15 text-bull"
                        : selectedPair.r != null && selectedPair.r <= -0.7
                          ? "border-bear/40 bg-bear/15 text-bear"
                          : "border-border/50 bg-muted/20 text-muted-foreground",
                    )}
                  >
                    r = {selectedPair.r != null ? selectedPair.r.toFixed(3) : "N/A"}
                  </Badge>
                </div>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {selectedPair.r != null && selectedPair.r >= 0.7
                    ? isVi
                      ? "Tương quan thuận mạnh (r ≥ 0.7): Hai cặp cùng chiều. Mua cả hai sẽ làm tăng gấp đôi rủi ro vị thế."
                      : "Strong positive correlation (r ≥ 0.7): Long both pairs doubles directional risk exposure."
                    : selectedPair.r != null && selectedPair.r <= -0.7
                      ? isVi
                        ? "Tương quan nghịch mạnh (r ≤ -0.7): Hai cặp ngược chiều. Mua cặp này và Bán cặp kia là vị thế đồng pha."
                        : "Strong inverse correlation (r ≤ -0.7): Naturally hedged pair. Long A & Short B aligns direction."
                      : selectedPair.r != null && Math.abs(selectedPair.r) < 0.3
                        ? isVi
                          ? "Tương quan thấp hoặc độc lập (|r| < 0.3): Thích hợp để phân tán rủi ro danh mục."
                          : "Low/uncorrelated (|r| < 0.3): Ideal for portfolio diversification."
                        : isVi
                          ? "Tương quan mức độ vừa phải: Có liên kết nhưng vẫn có độ trễ giá."
                          : "Moderate correlation: Partial co-movement with manageable divergence."}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 border-t border-border/30 pt-1.5 sm:border-0 sm:pt-0 shrink-0">
              {selectedPair.samples ? (
                <span className="font-mono text-[10.5px] text-muted-foreground">
                  {selectedPair.samples} {isVi ? "mẫu" : "samples"}
                </span>
              ) : null}
              <Link
                to="/chat"
                search={{
                  q: `forex_correlation symbols ${selectedPair.a},${selectedPair.b} timeframe ${timeframe}`,
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/15 px-2 py-1 text-xs font-semibold text-primary transition-all hover:bg-primary/25 shadow-[0_0_8px_-2px_color-mix(in_oklab,var(--primary)_35%,transparent)]"
              >
                <MessageSquareIcon className="size-3" />
                <span>{isVi ? "Phân tích AI" : "AI Analyze"}</span>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Legend */}
      <div
        className={cn(
          "flex flex-wrap items-center gap-3",
          isDesk ? "mt-2" : "mt-1.5",
        )}
      >
        <div className="flex min-w-[12rem] flex-1 items-center gap-2 sm:min-w-[16rem] sm:max-w-sm">
          <span className="shrink-0 font-mono text-[10px] font-semibold text-bear">
            -1.00 ({isVi ? "Nghịch mạnh" : "Inverse"})
          </span>
          <div
            className="h-2 flex-1 rounded-full border border-border/40"
            style={{
              background:
                "linear-gradient(90deg, rgba(239,68,68,0.5) 0%, rgba(120,120,120,0.15) 50%, rgba(16,185,129,0.5) 100%)",
            }}
            aria-hidden
          />
          <span className="shrink-0 font-mono text-[10px] font-semibold text-bull">
            +1.00 ({isVi ? "Thuận mạnh" : "Positive"})
          </span>
        </div>
        <span className="font-mono text-[10px] text-muted-foreground">
          −1.00 · 0.00 · +1.00
        </span>
      </div>

      {/* Ranked pairs chips */}
      {ranked.length > 0 ? (
        <div className={cn(isDesk ? "mt-2" : "mt-1.5")}>
          <p
            className={cn(
              "mb-1 font-mono text-[10px] font-bold tracking-wider text-muted-foreground uppercase",
            )}
          >
            {isVi ? "Cặp Tương Quan Nổi Bật Nhất" : "Ranked Correlation Pairs"}
          </p>
          <div className="flex flex-wrap gap-1 sm:gap-1.5">
            {ranked.map((p) => {
              const r = p.pearson!;
              const pos = r >= 0;
              return (
                <button
                  key={`${p.a}-${p.b}`}
                  type="button"
                  onClick={() =>
                    setSelectedPair({
                      a: p.a,
                      b: p.b,
                      r: p.pearson,
                      samples: p.samples,
                    })
                  }
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 font-mono text-[11px] tabular-nums transition-all cursor-pointer shadow-[var(--glass-hairline-specular)]",
                    pos
                      ? "border-bull/30 bg-bull/10 text-bull hover:bg-bull/20 shadow-[0_0_8px_-2px_color-mix(in_oklab,var(--bull)_30%,transparent)]"
                      : "border-bear/30 bg-bear/10 text-bear hover:bg-bear/20 shadow-[0_0_8px_-2px_color-mix(in_oklab,var(--bear)_30%,transparent)]",
                  )}
                >
                  <span className="font-semibold text-foreground">
                    {p.a}/{p.b}
                  </span>
                  <span className="font-bold">
                    {pos ? "+" : ""}
                    {r.toFixed(2)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <p className="mt-1.5 text-[10px] leading-relaxed text-muted-foreground/80">
        {t.correlation.footnote}
      </p>
    </div>
  );
}
