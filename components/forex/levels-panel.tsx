"use client";

import { cn } from "@/lib/utils";

export type LevelsPanelProps = {
  pivot?: {
    method: string;
    anchor?: string;
    pivot: number;
    r1: number;
    r2: number;
    r3: number;
    s1: number;
    s2: number;
    s3: number;
    basis?: {
      high: number;
      low: number;
      close: number;
      period: string;
      periodKey?: string;
    };
  } | null;
  supports?: number[];
  resistances?: number[];
  decimals?: number;
  className?: string;
};

function fmt(n: number, decimals: number) {
  return n.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function LevelsPanel({
  pivot,
  supports,
  resistances,
  decimals = 5,
  className,
}: LevelsPanelProps) {
  if (!pivot && !supports?.length && !resistances?.length) return null;

  const embedded = className?.includes("border-0");

  return (
    <div
      className={cn(
        "w-full",
        !embedded && "glass-surface max-w-2xl rounded-lg px-3 py-2",
        className,
      )}
      data-slot="forex-levels"
    >
      {pivot ? (
        <div className="mb-2.5">
          <div className="mb-1.5 text-[10px] tracking-wide text-muted-foreground/80 uppercase">
            Pivot Fib · Auto
            {pivot.anchor ? ` → ${pivot.anchor}` : ""}
            {pivot.basis ? (
              <span className="ml-1.5 font-normal normal-case text-muted-foreground/60">
                {pivot.basis.period}
                {pivot.basis.periodKey ? ` · ${pivot.basis.periodKey}` : ""} · H{" "}
                {fmt(pivot.basis.high, decimals)} · L{" "}
                {fmt(pivot.basis.low, decimals)} · C{" "}
                {fmt(pivot.basis.close, decimals)}
              </span>
            ) : null}
          </div>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {(
              [
                ["R3", pivot.r3, "text-bear"],
                ["R2", pivot.r2, "text-bear/90"],
                ["R1", pivot.r1, "text-bear/80"],
                ["P", pivot.pivot, "text-foreground"],
                ["S1", pivot.s1, "text-bull/80"],
                ["S2", pivot.s2, "text-primary"],
                ["S3", pivot.s3, "text-bull"],
              ] as const
            ).map(([k, v, color]) => (
              <div
                key={k}
                className={cn(
                  "rounded-md border border-border/25 px-2 py-1.5 dark:border-white/[0.05]",
                  k === "P" && "border-primary/20 bg-primary/5",
                )}
              >
                <div className="text-[10px] font-medium text-muted-foreground uppercase">
                  {k}
                </div>
                <div
                  className={cn(
                    "mt-0.5 font-mono text-[12px] font-semibold tabular-nums tracking-tight",
                    color,
                  )}
                >
                  {fmt(v, decimals)}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : !embedded ? (
        <div className="mb-1.5 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
          Levels
        </div>
      ) : null}

      {supports?.length || resistances?.length ? (
        <div>
          <div className="mb-1 text-[10px] tracking-wide text-muted-foreground/80 uppercase">
            Swing S/R
          </div>
          <div className="flex flex-wrap gap-1.5">
            {resistances?.map((r) => (
              <span
                key={`r-${r}`}
                className="rounded-md border border-bear/25 bg-bear/10 px-2 py-1 font-mono text-[11px] tabular-nums text-bear"
              >
                R {fmt(r, decimals)}
              </span>
            ))}
            {supports?.map((s) => (
              <span
                key={`s-${s}`}
                className="rounded-md border border-primary/25 bg-primary-soft px-2 py-1 font-mono text-[11px] tabular-nums text-primary"
              >
                S {fmt(s, decimals)}
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
