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
    return "bg-emerald-500/45 text-emerald-50 shadow-[inset_0_0_0_1px_rgba(16,185,129,0.25)]";
  if (r >= 0.4) return "bg-emerald-500/28 text-emerald-100";
  if (r >= 0.15) return "bg-emerald-500/14 text-emerald-200/90";
  if (r > -0.15) return "bg-white/[0.03] text-muted-foreground";
  if (r > -0.4) return "bg-red-500/14 text-red-200/90";
  if (r > -0.7) return "bg-red-500/28 text-red-100";
  return "bg-red-500/45 text-red-50 shadow-[inset_0_0_0_1px_rgba(248,113,113,0.25)]";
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
  const { t } = useI18n();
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

  return (
    <div
      className={cn(
        "w-full",
        !isDesk &&
          "max-w-2xl rounded-lg border border-teal-500/20 bg-card/70 px-3 py-2 backdrop-blur",
        className,
      )}
      data-slot="forex-correlation"
      data-variant={variant}
    >
      {/* Meta strip */}
      <div
        className={cn(
          "flex flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground",
          isDesk ? "mb-4 text-[12px]" : "mb-2 text-[11px]",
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
          <span className="shrink-0 text-[10px] text-red-300/90">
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
          <span className="shrink-0 text-[10px] text-emerald-300/90">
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
                      ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-200"
                      : "border-red-500/25 bg-red-500/10 text-red-200",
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
