"use client";

import { cn } from "@/lib/utils";
import { FROSTED_PANEL_CARD, FROSTED_PANEL_SUBCARD } from "@/components/panelui/frosted-surface";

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
  return n.toLocaleString(undefined, {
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
  if (!pivot && !supports?.length && !resistances?.length && !atr?.value) return null;

  return (
    <div className={cn("w-full space-y-3.5", className)} data-slot="forex-levels">
      {/* ATR VOLATILITY & SAFE STOP-LOSS BUFFER */}
      {atr && atr.value != null ? (
        <div className="rounded-xl border border-border/50 bg-muted/20 p-3 space-y-2">
          <div className="flex items-center justify-between text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
            <span>ATR Volatility ({atr.period ?? 14})</span>
            <span className="font-mono text-xs font-bold text-primary tabular-nums">
              {fmt(atr.value, decimals)} {atr.pct != null ? `(${atr.pct}%)` : ""}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
            <div className="rounded-lg border border-border/40 bg-background/50 p-2">
              <span className="text-[10px] text-muted-foreground block">1.0x ATR SL</span>
              <span className="font-mono font-bold">{fmt(atr.value, decimals)}</span>
            </div>
            <div className="rounded-lg border border-border/40 bg-background/50 p-2">
              <span className="text-[10px] text-muted-foreground block">1.5x ATR SL (Swing)</span>
              <span className="font-mono font-bold">{fmt(atr.value * 1.5, decimals)}</span>
            </div>
            <div className="rounded-lg border border-border/40 bg-background/50 p-2 col-span-2 sm:col-span-1">
              <span className="text-[10px] text-muted-foreground block">2.0x ATR TP Target</span>
              <span className="font-mono font-bold text-bull">{fmt(atr.value * 2.0, decimals)}</span>
            </div>
          </div>
        </div>
      ) : null}
      {/* PIVOT FIBONACCI GRID */}
      {pivot ? (
        <div className={cn("rounded-xl p-3 space-y-2", FROSTED_PANEL_SUBCARD)}>
          <div className="flex flex-wrap items-center justify-between text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
            <span>
              Pivot Fib · Auto {pivot.anchor ? `→ ${pivot.anchor}` : ""}
            </span>
            {pivot.basis ? (
              <span className="font-mono text-[10px] text-muted-foreground/70 normal-case">
                {pivot.basis.period} {pivot.basis.periodKey ? `(${pivot.basis.periodKey})` : ""} · H {fmt(pivot.basis.high, decimals)} · L {fmt(pivot.basis.low, decimals)} · C {fmt(pivot.basis.close, decimals)}
              </span>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {(
              [
                ["R3", pivot.r3, "text-bear bg-bear/10 border-bear/30"],
                ["R2", pivot.r2, "text-bear/90 bg-bear/10 border-bear/30"],
                ["R1", pivot.r1, "text-bear/80 bg-bear/10 border-bear/30"],
                ["P", pivot.pivot, "text-foreground bg-primary/10 border-primary/40 font-black"],
                ["S1", pivot.s1, "text-bull/80 bg-bull/10 border-bull/30"],
                ["S2", pivot.s2, "text-bull/90 bg-bull/10 border-bull/30"],
                ["S3", pivot.s3, "text-bull bg-bull/10 border-bull/30"],
              ] as const
            ).map(([k, v, styleClass]) => (
              <div
                key={k}
                className={cn(
                  "rounded-xl border p-2 text-center transition-all",
                  styleClass,
                )}
              >
                <div className="text-[10px] font-extrabold uppercase opacity-80">
                  {k}
                </div>
                <div className="mt-0.5 font-mono text-xs font-bold tabular-nums">
                  {fmt(v, decimals)}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* SWING SUPPORTS & RESISTANCES */}
      {supports?.length || resistances?.length ? (
        <div className={cn("rounded-xl p-3 space-y-2", FROSTED_PANEL_CARD)}>
          <div className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
            Swing Support & Resistance (S/R)
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            {/* RESISTANCES */}
            {resistances?.length ? (
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-bear uppercase tracking-wider block">
                  Resistances (R)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {resistances.map((r, i) => (
                    <span
                      key={`r-${i}-${r}`}
                      className="rounded-lg border border-bear/35 bg-bear/10 px-2.5 py-1 font-mono text-xs font-bold tabular-nums text-bear"
                    >
                      R: {fmt(r, decimals)}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {/* SUPPORTS */}
            {supports?.length ? (
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-bull uppercase tracking-wider block">
                  Supports (S)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {supports.map((s, i) => (
                    <span
                      key={`s-${i}-${s}`}
                      className="rounded-lg border border-bull/35 bg-bull/10 px-2.5 py-1 font-mono text-xs font-bold tabular-nums text-bull"
                    >
                      S: {fmt(s, decimals)}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
