"use client";

import { useI18n } from "@/lib/i18n";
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
  atr?: {
    value: number | null;
    pct?: number | null;
    period?: number;
  } | null;
  decimals?: number;
  className?: string;
};

function fmt(n: number, decimals: number) {
  return n.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function LevelsPanel({
  pivot,
  supports,
  resistances,
  atr,
  decimals = 5,
  className,
}: LevelsPanelProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  if (!pivot && !supports?.length && !resistances?.length && !atr?.value) return null;

  return (
    <div
      className={cn("w-full space-y-2 border-b border-border/50 pb-2.5 text-xs", className)}
      data-slot="forex-levels"
    >
      {/* Flat ATR strip */}
      {atr && atr.value != null ? (
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 font-mono text-micro tabular-nums">
          <span className="font-sans text-micro font-medium text-muted-foreground">
            ATR ({atr.period ?? 14})
          </span>
          <span className="font-semibold text-foreground">
            {fmt(atr.value, decimals)}
            {atr.pct != null ? (
              <span className="ml-1 font-normal text-muted-foreground">({atr.pct.toFixed(2)}%)</span>
            ) : null}
          </span>
          <span className="text-muted-foreground">
            1.0× SL <strong className="font-medium text-foreground">{fmt(atr.value, decimals)}</strong>
          </span>
          <span className="text-muted-foreground">
            1.5× <strong className="font-medium text-foreground">{fmt(atr.value * 1.5, decimals)}</strong>
          </span>
          <span className="text-muted-foreground">
            2.0× TP <strong className="font-medium text-bull">{fmt(atr.value * 2.0, decimals)}</strong>
          </span>
        </div>
      ) : null}

      {/* Flat S/R rows */}
      {supports?.length || resistances?.length ? (
        <div className="grid gap-1.5 sm:grid-cols-2">
          {resistances?.length ? (
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <span className="w-16 shrink-0 text-micro font-medium text-bear">
                {isVi ? "Kháng cự" : "Resist."}
              </span>
              <span className="flex flex-wrap gap-x-2.5 gap-y-0.5 font-mono text-micro font-medium tabular-nums text-bear">
                {resistances.map((r, i) => (
                  <span key={`${r}-${i}`}>{fmt(r, decimals)}</span>
                ))}
              </span>
            </div>
          ) : null}
          {supports?.length ? (
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <span className="w-16 shrink-0 text-micro font-medium text-bull">
                {isVi ? "Hỗ trợ" : "Support"}
              </span>
              <span className="flex flex-wrap gap-x-2.5 gap-y-0.5 font-mono text-micro font-medium tabular-nums text-bull">
                {supports.map((s, i) => (
                  <span key={`${s}-${i}`}>{fmt(s, decimals)}</span>
                ))}
              </span>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Flat Pivot Fib horizontal hairline strip */}
      {pivot ? (
        <div className="space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2 text-micro text-muted-foreground">
            <span>
              Pivot Fib{pivot.anchor ? ` (${pivot.anchor})` : ""}
            </span>
            {pivot.basis ? (
              <span className="flex flex-wrap items-center gap-x-2 font-mono tabular-nums text-muted-foreground">
                <span>
                  {pivot.basis.period}
                  {pivot.basis.periodKey ? ` (${pivot.basis.periodKey})` : ""}
                </span>
                <span>H {fmt(pivot.basis.high, decimals)}</span>
                <span>L {fmt(pivot.basis.low, decimals)}</span>
                <span>C {fmt(pivot.basis.close, decimals)}</span>
              </span>
            ) : null}
          </div>
          <div className="grid grid-cols-4 gap-x-3 gap-y-1.5 sm:grid-cols-7">
            {(
              [
                ["R3", pivot.r3, "text-bear"],
                ["R2", pivot.r2, "text-bear/90"],
                ["R1", pivot.r1, "text-bear/80"],
                ["P", pivot.pivot, "text-foreground font-semibold"],
                ["S1", pivot.s1, "text-bull/80"],
                ["S2", pivot.s2, "text-bull/90"],
                ["S3", pivot.s3, "text-bull"],
              ] as const
            ).map(([k, v, cls]) => (
              <div key={k} className="min-w-0">
                <div className="text-micro font-medium text-muted-foreground">{k}</div>
                <div className={cn("font-mono text-micro tabular-nums", cls)}>
                  {fmt(v, decimals)}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
