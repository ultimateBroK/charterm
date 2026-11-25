"use client";

import * as React from "react";
import type { Mt5Position } from "@/lib/mt5/types";
import { cn } from "@/lib/utils";

export interface PositionCorridorMetrics {
  hasSl: boolean;
  hasTp: boolean;
  /** Signed favorable move in price units (> 0 means in profit). */
  signedMove: number;
  /** Current R-multiple relative to SL risk distance, null if SL missing or invalid. */
  rMultiple: number | null;
  /** Percentage of distance traveled from Entry toward TP (can be negative or >100). */
  tpProgressPct: number | null;
  /** Planned Risk:Reward ratio (TP dist / SL dist), null if either is missing. */
  plannedRr: number | null;
  /** Normalized 0..1 position of Entry on the [SL -> TP] visual rail. Null if missing either bracket. */
  entryRatio: number | null;
  /** Normalized 0..1 clamped position of Current Price on the [SL -> TP] rail. */
  currentRatio: number | null;
  /** Whether current price is in favorable territory relative to openPrice. */
  isFavorable: boolean;
}

/**
 * Computes exact SL <-> Entry <-> Current <-> TP corridor geometry & R-multiple.
 * Always normalizes direction so left = SL (0.0) and right = TP (1.0) for both BUY and SELL.
 */
export function computePositionCorridor(
  pos: Pick<Mt5Position, "type" | "openPrice" | "currentPrice" | "sl" | "tp">,
): PositionCorridorMetrics {
  const isBuy = pos.type.toUpperCase() === "BUY";
  const dir = isBuy ? 1 : -1;
  const signedMove = (pos.currentPrice - pos.openPrice) * dir;
  const isFavorable = signedMove >= 0;

  const hasSl = Number.isFinite(pos.sl) && pos.sl > 0 && Math.abs(pos.openPrice - pos.sl) > 1e-9;
  const hasTp = Number.isFinite(pos.tp) && pos.tp > 0 && Math.abs(pos.tp - pos.openPrice) > 1e-9;

  // Risk distance (positive when SL is on the loss side of entry)
  const riskDist = hasSl ? (pos.openPrice - pos.sl) * dir : 0;
  // Reward distance (positive when TP is on the profit side of entry)
  const rewardDist = hasTp ? (pos.tp - pos.openPrice) * dir : 0;

  const rMultiple =
    hasSl && Math.abs(riskDist) > 1e-9
      ? riskDist > 0
        ? signedMove / riskDist
        : null
      : null;

  const tpProgressPct =
    hasTp && rewardDist > 1e-9 ? (signedMove / rewardDist) * 100 : null;

  const plannedRr =
    hasSl && hasTp && riskDist > 1e-9 && rewardDist > 1e-9
      ? rewardDist / riskDist
      : null;

  let entryRatio: number | null = null;
  let currentRatio: number | null = null;

  if (hasSl && hasTp) {
    const totalSpan = (pos.tp - pos.sl) * dir;
    if (totalSpan > 1e-9) {
      const rawEntry = ((pos.openPrice - pos.sl) * dir) / totalSpan;
      const rawCurrent = ((pos.currentPrice - pos.sl) * dir) / totalSpan;
      entryRatio = Math.min(0.95, Math.max(0.05, rawEntry));
      currentRatio = Math.min(1, Math.max(0, rawCurrent));
    }
  } else if (hasTp && rewardDist > 1e-9) {
    // Only TP bracket: Entry anchored at 0.15, TP at 1.0
    entryRatio = 0.15;
    const raw = 0.15 + (signedMove / rewardDist) * 0.85;
    currentRatio = Math.min(1, Math.max(0, raw));
  }

  return {
    hasSl,
    hasTp,
    signedMove,
    rMultiple,
    tpProgressPct,
    plannedRr,
    entryRatio,
    currentRatio,
    isFavorable,
  };
}

export interface PositionRangeCorridorProps {
  position: Mt5Position;
  decimals: number;
  locale?: "vi" | "en";
  compact?: boolean;
  className?: string;
}

export const PositionRangeCorridor = React.memo(function PositionRangeCorridor({
  position,
  decimals,
  locale = "en",
  compact = false,
  className,
}: PositionRangeCorridorProps) {
  const m = React.useMemo(() => computePositionCorridor(position), [position]);
  const isVi = locale === "vi";

  const formatPx = (px: number) =>
    Number.isFinite(px) && px > 0 ? px.toFixed(decimals) : "—";

  const rLabel =
    m.rMultiple !== null
      ? `${m.rMultiple >= 0 ? "+" : ""}${m.rMultiple.toFixed(1)}R`
      : null;

  const tpLabel =
    m.tpProgressPct !== null
      ? `${Math.round(m.tpProgressPct)}% → TP`
      : null;

  // Compact variant for Table mode
  if (compact) {
    return (
      <div
        data-slot="position-corridor"
        data-compact="true"
        className={cn("flex flex-col gap-1 min-w-[112px] max-w-[152px]", className)}
      >
        <div className="flex items-center justify-between gap-1.5 font-mono text-[10px] tabular-nums leading-none">
          {rLabel ? (
            <span
              className={cn(
                "font-semibold",
                (m.rMultiple ?? 0) >= 0 ? "text-bull" : "text-bear",
              )}
            >
              {rLabel}
            </span>
          ) : (
            <span className="text-muted-foreground/70">
              {m.hasSl ? "SL" : isVi ? "Không SL" : "No SL"}
            </span>
          )}
          {tpLabel ? (
            <span className="text-muted-foreground">{tpLabel}</span>
          ) : (
            <span className="text-muted-foreground/60">
              {isVi ? "Mở TP" : "Open TP"}
            </span>
          )}
        </div>
        {m.entryRatio !== null && m.currentRatio !== null ? (
          <CorridorBar
            entryRatio={m.entryRatio}
            currentRatio={m.currentRatio}
            isFavorable={m.isFavorable}
            hasSl={m.hasSl}
            compact
          />
        ) : (
          <div className="h-1 w-full rounded-full bg-border/40" />
        )}
      </div>
    );
  }

  // Full Execution Deck corridor
  return (
    <div
      data-slot="position-corridor"
      className={cn("flex flex-col gap-1.5 min-w-0 w-full select-none", className)}
    >
      {/* Top Telemetry Row: R-Multiple + TP Progress */}
      <div className="flex items-center justify-between gap-2 font-mono text-[10.5px] tabular-nums leading-none">
        <div className="flex items-center gap-1.5 min-w-0">
          {rLabel ? (
            <span
              className={cn(
                "px-1.5 py-0.5 rounded-[4px] font-semibold border",
                (m.rMultiple ?? 0) >= 0
                  ? "bg-bull/10 text-bull border-bull/25"
                  : "bg-bear/10 text-bear border-bear/25",
              )}
            >
              {rLabel}
            </span>
          ) : (
            <span className="px-1.5 py-0.5 rounded-[4px] border border-border/50 bg-muted/20 text-[10px] text-muted-foreground">
              {isVi ? "Không SL" : "No SL"}
            </span>
          )}
          {m.plannedRr !== null && (
            <span className="text-[10px] text-muted-foreground/70 hidden xl:inline">
              1:{m.plannedRr.toFixed(1)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {tpLabel ? (
            <span
              className={cn(
                "font-medium",
                (m.tpProgressPct ?? 0) >= 75
                  ? "text-bull"
                  : (m.tpProgressPct ?? 0) < 0
                    ? "text-bear/90"
                    : "text-foreground/80",
              )}
            >
              {tpLabel}
            </span>
          ) : (
            <span className="text-[10px] text-muted-foreground/70">
              {isVi ? "Chưa đặt TP" : "Open TP"}
            </span>
          )}
        </div>
      </div>

      {/* Machined Ruler Rail */}
      {m.entryRatio !== null && m.currentRatio !== null ? (
        <CorridorBar
          entryRatio={m.entryRatio}
          currentRatio={m.currentRatio}
          isFavorable={m.isFavorable}
          hasSl={m.hasSl}
        />
      ) : (
        <div className="relative h-2 flex items-center">
          <div className="h-[3px] w-full rounded-full bg-border/45" />
          <span className="absolute left-1/2 -translate-x-1/2 px-1.5 bg-background font-mono text-[9px] text-muted-foreground/70 uppercase tracking-wider">
            {isVi ? "Chưa đặt khung SL/TP" : "Unbracketed"}
          </span>
        </div>
      )}

      {/* Bottom Anchor Prices: SL left | TP right */}
      <div className="flex items-center justify-between gap-2 font-mono text-[10px] tabular-nums leading-none">
        <span className="inline-flex items-center gap-1 text-muted-foreground/75 truncate">
          <span className="text-[9px] uppercase tracking-wider text-bear/70">SL</span>
          <span className={cn(m.hasSl ? "text-bear/90" : "text-muted-foreground/50")}>
            {formatPx(position.sl)}
          </span>
        </span>
        <span className="inline-flex items-center gap-1 text-muted-foreground/75 truncate">
          <span className="text-[9px] uppercase tracking-wider text-bull/70">TP</span>
          <span className={cn(m.hasTp ? "text-bull/90" : "text-muted-foreground/50")}>
            {formatPx(position.tp)}
          </span>
        </span>
      </div>
    </div>
  );
});

function CorridorBar({
  entryRatio,
  currentRatio,
  isFavorable,
  hasSl,
  compact = false,
}: {
  entryRatio: number;
  currentRatio: number;
  isFavorable: boolean;
  hasSl: boolean;
  compact?: boolean;
}) {
  const fillLeft = Math.min(entryRatio, currentRatio) * 100;
  const fillWidth = Math.max(0.8, Math.abs(currentRatio - entryRatio) * 100);
  const entryPct = entryRatio * 100;
  const currentPct = currentRatio * 100;

  return (
    <div
      className={cn(
        "relative w-full flex items-center",
        compact ? "h-2" : "h-2.5",
      )}
      aria-hidden="true"
    >
      {/* Track background with subtle SL/TP end caps */}
      <div
        className={cn(
          "relative w-full rounded-full overflow-hidden bg-muted/55 border border-border/40",
          compact ? "h-[4px]" : "h-[5px]",
        )}
      >
        {/* Subtle risk zone tint left of entry when SL exists */}
        {hasSl && (
          <div
            className="absolute inset-y-0 left-0 bg-bear/[0.08]"
            style={{ width: `${entryPct}%` }}
          />
        )}

        {/* Active progress fill from Entry to Current Price */}
        <div
          className={cn(
            "absolute inset-y-0 transition-[left,width] duration-300 ease-out",
            isFavorable ? "bg-bull/80" : "bg-bear/85",
          )}
          style={{
            left: `${fillLeft}%`,
            width: `${fillWidth}%`,
          }}
        />
      </div>

      {/* Entry reference notch */}
      <span
        className={cn(
          "absolute -translate-x-1/2 w-[1.5px] rounded-full bg-foreground/65 pointer-events-none",
          compact ? "h-2" : "h-2.5",
        )}
        style={{ left: `${entryPct}%` }}
      />

      {/* Current price reticle dot */}
      <span
        className={cn(
          "absolute -translate-x-1/2 rounded-full border border-background pointer-events-none transition-[left] duration-300 ease-out",
          compact ? "size-2" : "size-2.5",
          isFavorable
            ? "bg-bull shadow-[0_0_6px_color-mix(in_oklab,var(--bull)_65%,transparent)]"
            : "bg-bear shadow-[0_0_6px_color-mix(in_oklab,var(--bear)_65%,transparent)]",
        )}
        style={{ left: `${currentPct}%` }}
      />
    </div>
  );
}
