"use client";

import { cn } from "@/lib/utils";

export type LevelsPanelProps = {
  pivot?: {
    method: string;
    pivot: number;
    r1: number;
    r2: number;
    r3: number;
    s1: number;
    s2: number;
    s3: number;
    basis?: { high: number; low: number; close: number; period: string };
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

  return (
    <div
      className={cn(
        "w-full max-w-2xl rounded-lg border border-border/60 bg-card/70 px-3 py-2 backdrop-blur",
        className,
      )}
      data-slot="forex-levels"
    >
      <div className="mb-1.5 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
        Levels
        {pivot ? (
          <span className="ml-1.5 font-normal normal-case opacity-70">
            · Pivot Fib ({pivot.basis?.period ?? "prior"})
          </span>
        ) : null}
      </div>

      {pivot ? (
        <div className="mb-2 grid grid-cols-4 gap-x-2 gap-y-1 sm:grid-cols-7">
          {(
            [
              ["R3", pivot.r3, "text-red-400"],
              ["R2", pivot.r2, "text-red-400/90"],
              ["R1", pivot.r1, "text-red-400/80"],
              ["P", pivot.pivot, "text-foreground"],
              ["S1", pivot.s1, "text-emerald-400/80"],
              ["S2", pivot.s2, "text-emerald-400/90"],
              ["S3", pivot.s3, "text-emerald-400"],
            ] as const
          ).map(([k, v, color]) => (
            <div key={k} className="min-w-0">
              <div className="text-[10px] text-muted-foreground uppercase">{k}</div>
              <div className={cn("truncate text-xs font-medium tabular-nums", color)}>
                {fmt(v, decimals)}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      <div className="flex flex-wrap gap-1.5">
        {resistances?.map((r) => (
          <span
            key={`r-${r}`}
            className="rounded-md border border-red-500/25 bg-red-500/10 px-2 py-0.5 text-[11px] tabular-nums text-red-300"
          >
            R {fmt(r, decimals)}
          </span>
        ))}
        {supports?.map((s) => (
          <span
            key={`s-${s}`}
            className="rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[11px] tabular-nums text-emerald-300"
          >
            S {fmt(s, decimals)}
          </span>
        ))}
      </div>
    </div>
  );
}
