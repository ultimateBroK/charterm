"use client";

import { useMemo } from "react";

import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export type CorrelationPanelProps = {
  symbols: string[];
  matrix: Array<Array<number | null>>;
  pairs: Array<{
    a: string;
    b: string;
    pearson: number | null;
    samples: number;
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

/** Continuous-ish heat: emerald for +r, red for −r, muted near 0. */
function cellStyle(r: number | null, diagonal: boolean): string {
  if (diagonal) {
    return "bg-white/[0.04] text-muted-foreground/70 ring-1 ring-inset ring-white/[0.04]";
  }
  if (r == null) {
    return "bg-muted/30 text-muted-foreground/60";
  }
  if (r >= 0.7)
    return "bg-bull/45 text-primary-foreground shadow-[inset_0_0_0_1px_rgba(16,185,129,0.25)]";
  if (r >= 0.4) return "bg-bull/30 text-primary";
  if (r >= 0.15) return "bg-bull/15 text-primary/90";
  if (r > -0.15) return "bg-white/[0.03] text-muted-foreground";
  if (r > -0.4) return "bg-bear/15 text-bear";
  if (r > -0.7) return "bg-bear/30 text-bear";
  return "bg-bear/45 text-primary-foreground shadow-[inset_0_0_0_1px_rgba(248,113,113,0.25)]";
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

  const ranked = useMemo(() => {
    return [...pairs]
      .filter((p) => p.pearson != null)
      .sort(
        (a, b) => Math.abs(b.pearson ?? 0) - Math.abs(a.pearson ?? 0),
      )
      .slice(0, isDesk ? 8 : 6);
  }, [pairs, isDesk]);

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
      {/* Executive Summary Cards Banner */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {/* Card 1: Top Positive Correlation */}
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-500">
              {isVi ? "Tương quan thuận mạnh nhất" : "Strongest Positive (+r)"}
            </span>
            <span className="font-mono text-[10px] font-bold text-emerald-500 bg-emerald-500/15 px-1.5 py-0.5 rounded">
              +r
            </span>
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-xl font-black font-mono text-emerald-500 dark:text-emerald-400 tabular-nums">
              {topPos?.pearson != null ? `+${topPos.pearson.toFixed(2)}` : "—"}
            </span>
            <span className="text-[11px] font-bold text-foreground truncate">
              {topPos ? `${topPos.a} ↔ ${topPos.b}` : (isVi ? "Không có" : "None")}
            </span>
          </div>
          <div className="text-[10px] font-mono text-muted-foreground opacity-80 mt-0.5">
            {isVi ? "Biến động cùng chiều mạnh" : "Strong co-movement"}
          </div>
        </div>

        {/* Card 2: Top Negative Correlation */}
        <div className="rounded-xl border border-red-500/30 bg-red-500/5 p-3 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-red-500">
              {isVi ? "Tương quan nghịch mạnh nhất" : "Strongest Inverse (-r)"}
            </span>
            <span className="font-mono text-[10px] font-bold text-red-500 bg-red-500/15 px-1.5 py-0.5 rounded">
              -r
            </span>
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-xl font-black font-mono text-red-500 dark:text-red-400 tabular-nums">
              {topNeg?.pearson != null ? topNeg.pearson.toFixed(2) : "—"}
            </span>
            <span className="text-[11px] font-bold text-foreground truncate">
              {topNeg ? `${topNeg.a} ↔ ${topNeg.b}` : (isVi ? "Không có" : "None")}
            </span>
          </div>
          <div className="text-[10px] font-mono text-muted-foreground opacity-80 mt-0.5">
            {isVi ? "Phòng hộ rủi ro tự nhiên" : "Natural risk hedge"}
          </div>
        </div>

        {/* Card 3: Average Matrix Coupling */}
        <div className="rounded-xl border border-border/50 bg-card p-3 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              {isVi ? "Mức liên kết trung bình (|r|)" : "Mean Matrix Coupling (|r|)"}
            </span>
            <span className="font-mono text-[10px] font-bold text-foreground bg-muted px-1.5 py-0.5 rounded">
              {avgAbsR >= 0.6 ? (isVi ? "Liên kết cao" : "High Coupling") : (isVi ? "Liên kết thấp" : "Low Coupling")}
            </span>
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-xl font-black font-mono text-foreground tabular-nums">
              {avgAbsR.toFixed(2)}
            </span>
            <span className="text-[10px] text-muted-foreground font-medium">{isVi ? "Liên kết TB" : "Mean Coupling"}</span>
          </div>
          <div className="text-[10px] font-mono text-muted-foreground opacity-80 mt-0.5">
            {isVi ? "Độ tương quan trung bình cặp" : "Average pair correlation"}
          </div>
        </div>

        {/* Card 4: Matrix Dimension & TF */}
        <div className="rounded-xl border border-primary/25 bg-gradient-to-br from-primary-soft/10 via-background to-background p-3 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
              {isVi ? "Ma trận quan sát" : "Observed Matrix"}
            </span>
            <span className="font-mono text-[10px] font-bold text-primary bg-primary/10 px-1.5 py-0.5 rounded uppercase">
              {timeframe}
            </span>
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-xl font-black font-mono text-foreground tabular-nums">
              {n}×{n} ({pairs.length} {isVi ? "Cặp" : "Pairs"})
            </span>
          </div>
          <div className="text-[10px] font-mono text-muted-foreground opacity-80 mt-0.5">
            {rangeLabel ?? (isVi ? "30 ngày gần nhất" : "30 days lookback")}
          </div>
        </div>
      </div>

      {/* Meta strip */}
      <div
        className={cn(
          "flex flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground",
          isDesk ? "mb-2 text-[12px]" : "mb-1 text-[11px]",
        )}
      >
        <span className="font-semibold tracking-tight text-foreground">
          {t.correlation.matrixTitle}
        </span>
        <span className="opacity-30">·</span>
        <span className="rounded bg-muted/50 px-1.5 py-px font-mono text-[10px] uppercase tracking-wide text-foreground/80">
          {timeframe}
        </span>
        {rangeLabel ? (
          <>
            <span className="opacity-30">·</span>
            <span className="tabular-nums">{rangeLabel}</span>
          </>
        ) : null}
        <span className="opacity-30">·</span>
        <span>{t.correlation.lookback}</span>
        <span className="opacity-30">·</span>
        <span className="tabular-nums">
          {n}×{n}
        </span>
      </div>

      {/* Heat matrix — large equal cells */}
      <div className={cn("overflow-x-auto", isDesk && "-mx-0.5")}>
        <div
          className={cn(
            "inline-grid gap-1.5",
            isDesk ? "min-w-full gap-2 sm:gap-2.5" : "gap-1",
          )}
          style={{
            gridTemplateColumns: `minmax(${isDesk ? "4.5rem" : "3.25rem"}, auto) repeat(${n}, minmax(${isDesk ? "4.75rem" : "2.75rem"}, 1fr))`,
          }}
        >
          {/* corner */}
          <div className="min-h-0" aria-hidden />

          {/* column headers */}
          {symbols.map((s) => (
            <div
              key={`h-${s}`}
              className={cn(
                "flex items-end justify-center pb-1 text-center font-mono font-semibold tracking-tight text-foreground/90",
                isDesk ? "text-[12px] sm:text-[13px]" : "text-[10px]",
              )}
            >
              {s}
            </div>
          ))}

          {/* rows */}
          {symbols.map((row, i) => (
            <div key={`r-${row}`} className="contents">
              <div
                className={cn(
                  "flex items-center font-mono font-semibold tracking-tight text-foreground/90",
                  isDesk
                    ? "pr-2 text-[12px] sm:text-[13px]"
                    : "pr-1 text-[10px]",
                )}
              >
                {row}
              </div>
              {symbols.map((col, j) => {
                const v = matrix[i]?.[j] ?? (i === j ? 1 : null);
                const diagonal = i === j;
                return (
                  <div
                    key={`${row}-${col}`}
                    title={
                      diagonal
                        ? `${row} · ${t.correlation.diagonal}`
                        : `${row} / ${col} · r=${v == null ? t.correlation.na : v.toFixed(3)}`
                    }
                    className={cn(
                      "flex items-center justify-center rounded-xl font-mono tabular-nums transition-colors",
                      isDesk
                        ? "min-h-[3.75rem] sm:min-h-[4.5rem] text-[15px] font-semibold sm:text-base"
                        : "min-h-9 px-1 text-[11px] font-medium",
                      cellStyle(v, diagonal),
                    )}
                  >
                    {diagonal
                      ? "1.00"
                      : v == null
                        ? t.correlation.na
                        : v.toFixed(2)}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Legend */}
      <div
        className={cn(
          "flex flex-wrap items-center gap-3",
          isDesk ? "mt-4" : "mt-2",
        )}
      >
        <div className="flex min-w-[12rem] flex-1 items-center gap-2 sm:min-w-[16rem] sm:max-w-sm">
          <span className="shrink-0 text-[10px] text-bear/90">
            {t.correlation.legendStrongNeg}
          </span>
          <div
            className="h-2 flex-1 rounded-full"
            style={{
              background:
                "linear-gradient(90deg, rgba(239,68,68,0.55) 0%, rgba(255,255,255,0.08) 50%, rgba(16,185,129,0.55) 100%)",
            }}
            aria-hidden
          />
          <span className="shrink-0 text-[10px] text-primary/90">
            {t.correlation.legendStrongPos}
          </span>
        </div>
        <span className="text-[10px] text-muted-foreground/70">
          −1 · 0 · +1
        </span>
      </div>

      {/* Ranked pairs */}
      {ranked.length > 0 ? (
        <div className={cn(isDesk ? "mt-5" : "mt-2.5")}>
          <p
            className={cn(
              "mb-2 font-medium tracking-[0.06em] text-muted-foreground uppercase",
              isDesk ? "text-[10px]" : "text-[9px]",
            )}
          >
            {t.correlation.topPairs}
          </p>
          <div className="flex flex-wrap gap-1.5 sm:gap-2">
            {ranked.map((p) => {
              const r = p.pearson!;
              const pos = r >= 0;
              return (
                <span
                  key={`${p.a}-${p.b}`}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-lg border font-mono tabular-nums",
                    isDesk
                      ? "px-2.5 py-1.5 text-[12px]"
                      : "px-2 py-0.5 text-[11px]",
                    pos
                      ? "border-primary/25 bg-primary-soft text-primary"
                      : "border-bear/25 bg-bear/10 text-bear",
                  )}
                >
                  <span className="text-foreground/85">
                    {p.a}
                    <span className="mx-0.5 opacity-40">/</span>
                    {p.b}
                  </span>
                  <span className="font-semibold">
                    {pos ? "+" : ""}
                    {r.toFixed(2)}
                  </span>
                </span>
              );
            })}
          </div>
        </div>
      ) : null}

      <p
        className={cn(
          "text-muted-foreground/80",
          isDesk ? "mt-4 text-[11px] leading-relaxed" : "mt-1.5 text-[10px]",
        )}
      >
        {t.correlation.footnote}
      </p>
    </div>
  );
}
