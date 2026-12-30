"use client";

import * as React from "react";
import { cn } from "./classes";

export interface CorridorPosition {
  type: "BUY" | "SELL";
  openPrice: number;
  currentPrice: number;
  volume: number;
  sl: number;
  tp: number;
}

export type SlProtectionState = "none" | "risk" | "be" | "profit_lock";

export interface PositionCorridorMetrics {
  hasSl: boolean;
  slState: SlProtectionState;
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
 * Computes exact linear SL and TP estimated USD PnL for unit-quoted positions (e.g. Propr).
 */
export function computeEstimatedSlTpPnl(
  pos: Pick<CorridorPosition, "type" | "openPrice" | "sl" | "tp" | "volume">,
): { estSlPnl: number | null; estTpPnl: number | null } {
  const qty = Math.abs(pos.volume);
  if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(pos.openPrice) || pos.openPrice <= 0) {
    return { estSlPnl: null, estTpPnl: null };
  }
  const dir = pos.type.toUpperCase() === "BUY" ? 1 : -1;
  const hasSl = Number.isFinite(pos.sl) && pos.sl > 0;
  const hasTp = Number.isFinite(pos.tp) && pos.tp > 0 && Math.abs(pos.tp - pos.openPrice) > 1e-9;
  const slPnl = hasSl ? dir * (pos.sl - pos.openPrice) * qty : null;
  return {
    estSlPnl: slPnl !== null && Math.abs(slPnl) <= 1e-9 ? 0 : slPnl,
    estTpPnl: hasTp ? dir * (pos.tp - pos.openPrice) * qty : null,
  };
}

export function formatEstimatedPnlUsd(val: number): string {
  if (!Number.isFinite(val)) return "";
  const abs = Math.abs(val);
  if (abs < 0.005) return "$0.00";
  const sign = val > 0 ? "+" : "-";
  return `${sign}$${abs.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Computes exact SL <-> Entry <-> Current <-> TP corridor geometry & R-multiple.
 * Always normalizes direction so left = SL (0.0) and right = TP (1.0) for both BUY and SELL.
 */
export function computePositionCorridor(
  pos: Pick<CorridorPosition, "type" | "openPrice" | "currentPrice" | "sl" | "tp">,
): PositionCorridorMetrics {
  const isBuy = pos.type.toUpperCase() === "BUY";
  const dir = isBuy ? 1 : -1;
  const signedMove = (pos.currentPrice - pos.openPrice) * dir;
  const isFavorable = signedMove >= 0;

  const slSet = Number.isFinite(pos.sl) && pos.sl > 0;
  const hasTp = Number.isFinite(pos.tp) && pos.tp > 0 && Math.abs(pos.tp - pos.openPrice) > 1e-9;

  // Signed risk distance (positive when SL is on the loss side, ~0 at BE, negative when locked in profit)
  const rawRiskDist = slSet ? (pos.openPrice - pos.sl) * dir : 0;
  const slState: SlProtectionState = !slSet
    ? "none"
    : Math.abs(rawRiskDist) <= 1e-9
      ? "be"
      : rawRiskDist > 0
        ? "risk"
        : "profit_lock";
  const hasSl = slState !== "none";
  const riskDist = slState === "risk" ? rawRiskDist : 0;
  // Reward distance (positive when TP is on the profit side of entry)
  const rewardDist = hasTp ? (pos.tp - pos.openPrice) * dir : 0;

  const rMultiple =
    slState === "risk" && riskDist > 1e-9 ? signedMove / riskDist : null;

  const tpProgressPct =
    hasTp && rewardDist > 1e-9 ? (signedMove / rewardDist) * 100 : null;

  const plannedRr =
    slState === "risk" && hasTp && riskDist > 1e-9 && rewardDist > 1e-9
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
    slState,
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
  position: CorridorPosition;
  decimals: number;
  locale?: "vi" | "en";
  compact?: boolean;
  showEstimatedPnl?: boolean;
  fullLabels?: boolean;
  /** `pro`: terse SL/TP anchors with estimated PnL + distance, outlined R badge, thicker rail. */
  layout?: "default" | "pro";
  headerLead?: React.ReactNode;
  className?: string;
}

export const PositionRangeCorridor = React.memo(function PositionRangeCorridor({
  position,
  decimals,
  locale = "en",
  compact = false,
  showEstimatedPnl = false,
  fullLabels = false,
  layout = "default",
  headerLead,
  className,
}: PositionRangeCorridorProps) {
  const m = React.useMemo(() => computePositionCorridor(position), [position]);
  const { estSlPnl, estTpPnl } = React.useMemo(
    () =>
      showEstimatedPnl
        ? computeEstimatedSlTpPnl(position)
        : { estSlPnl: null, estTpPnl: null },
    [showEstimatedPnl, position],
  );
  const isVi = locale === "vi";

  const formatPx = (px: number) =>
    Number.isFinite(px) && px > 0 ? px.toFixed(decimals) : "—";

  const rLabel =
    m.rMultiple !== null
      ? `${m.rMultiple >= 0 ? "+" : ""}${m.rMultiple.toFixed(1)}R`
      : null;

  const tpLabel =
    m.tpProgressPct !== null
      ? fullLabels
        ? isVi
          ? `${Math.round(m.tpProgressPct)}% tới Chốt lời`
          : `${Math.round(m.tpProgressPct)}% to Target`
        : `${Math.round(m.tpProgressPct)}% → TP`
      : null;

  const slDistLabel = m.hasSl
    ? `${Math.abs(position.currentPrice - position.sl).toFixed(decimals)} ${isVi ? "điểm" : "pts"}`
    : null;
  const tpDistLabel = m.hasTp
    ? `${Math.abs(position.tp - position.currentPrice).toFixed(decimals)} ${isVi ? "điểm" : "pts"}`
    : null;

  const slText = fullLabels ? (isVi ? "Cắt lỗ" : "Stop Loss") : "SL";
  const tpText = fullLabels ? (isVi ? "Chốt lời" : "Take Profit") : "TP";
  const noSlText = fullLabels
    ? isVi
      ? "Chưa đặt Cắt lỗ"
      : "No Stop Loss"
    : isVi
      ? "Không SL"
      : "No SL";
  const slStateBadgeText =
    m.slState === "profit_lock"
      ? fullLabels
        ? isVi
          ? "Đã khóa lãi (BE+)"
          : "Profit Lock (BE+)"
        : "BE+"
      : m.slState === "be"
        ? fullLabels
          ? isVi
            ? "Hòa vốn (BE)"
            : "Break-Even (BE)"
          : "BE"
        : noSlText;
  const slStateTitle =
    m.slState === "profit_lock"
      ? isVi
        ? "Cắt lỗ đã dời qua điểm hòa vốn để khóa lãi"
        : "Stop Loss moved past entry to lock in profit"
      : m.slState === "be"
        ? isVi
          ? "Cắt lỗ đang đặt tại giá hòa vốn"
          : "Stop Loss placed at break-even entry price"
        : undefined;
  const slToneClass =
    m.slState === "profit_lock"
      ? "text-bull"
      : m.slState === "be"
        ? "text-foreground/85"
        : m.hasSl
          ? "text-bear"
          : "text-muted-foreground";
  const slLabelToneClass =
    m.slState === "profit_lock"
      ? "text-bull/80"
      : m.slState === "be"
        ? "text-muted-foreground"
        : "text-bear/80";
  const openTpText = fullLabels
    ? isVi
      ? "Chưa đặt Chốt lời"
      : "Open Target"
    : isVi
      ? "Chưa đặt TP"
      : "Open TP";
  const unbracketedText = fullLabels
    ? isVi
      ? "Chưa đặt Cắt lỗ / Chốt lời"
      : "No Stop Loss / Take Profit"
    : isVi
      ? "Chưa đặt khung SL/TP"
      : "Unbracketed";

  // Compact variant for Table mode
  if (compact) {
    return (
      <div
        data-slot="position-corridor"
        data-compact="true"
        className={cn("flex flex-col gap-1 min-w-[112px] max-w-[152px]", className)}
      >
        <div className="flex items-center justify-between gap-1.5 font-mono text-micro tabular-nums leading-none">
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
            <span
              className={cn(
                m.slState === "profit_lock"
                  ? "font-semibold text-bull"
                  : m.slState === "be"
                    ? "font-semibold text-foreground/85"
                    : "text-muted-foreground",
              )}
              title={slStateTitle}
            >
              {m.slState === "profit_lock"
                ? "BE+"
                : m.slState === "be"
                  ? "BE"
                  : m.hasSl
                    ? "SL"
                    : isVi
                      ? "Không SL"
                      : "No SL"}
            </span>
          )}
          {tpLabel ? (
            <span className="text-muted-foreground">{tpLabel}</span>
          ) : (
            <span className="text-muted-foreground">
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
            slState={m.slState}
            compact
          />
        ) : (
          <div className="h-1 w-full rounded-full bg-border/40" />
        )}
      </div>
    );
  }

  if (layout === "pro") {
    const proTpLabel =
      m.tpProgressPct !== null
        ? `${Math.round(m.tpProgressPct)}% ${isVi ? "tới TP" : "to TP"}`
        : null;
    const isPositiveR = (m.rMultiple ?? 0) >= 0;
    return (
      <div
        data-slot="position-corridor"
        data-layout="pro"
        className={cn("flex flex-col gap-1 sm:gap-2 min-w-0 w-full select-none", className)}
      >
        <div className="flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-3 sm:gap-y-1 text-micro sm:text-xs font-mono tabular-nums leading-none">
          <div className="min-w-0 w-full sm:w-auto">{headerLead}</div>
          <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0 sm:ml-auto">
            {rLabel ? (
              <span
                className={cn(
                  "inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-semibold",
                  isPositiveR
                    ? "bg-bull/12 text-bull"
                    : "bg-bear/12 text-bear",
                )}
              >
                <span
                  className={cn("size-1.5 rounded-full shrink-0", isPositiveR ? "bg-bull" : "bg-bear")}
                  aria-hidden="true"
                />
                {rLabel}
              </span>
            ) : m.slState === "profit_lock" ? (
              <span
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-semibold bg-bull/12 text-bull"
                title={slStateTitle}
              >
                <span className="size-1.5 rounded-full shrink-0 bg-bull" aria-hidden="true" />
                {slStateBadgeText}
              </span>
            ) : m.slState === "be" ? (
              <span
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-semibold bg-muted/60 text-foreground/85"
                title={slStateTitle}
              >
                {slStateBadgeText}
              </span>
            ) : (
              <span className="px-1.5 py-0.5 rounded bg-muted/50 text-muted-foreground">
                {noSlText}
              </span>
            )}
            <div className="inline-flex items-center gap-2">
              {proTpLabel ? (
                <span
                  className={cn(
                    "font-medium",
                    (m.tpProgressPct ?? 0) < 0 ? "text-bear/90" : "text-foreground/90",
                  )}
                >
                  {proTpLabel}
                </span>
              ) : (
                <span className="text-muted-foreground">{openTpText}</span>
              )}
              {m.plannedRr !== null && (
                <span className="text-muted-foreground ml-1.5 sm:ml-0">
                  1:{m.plannedRr.toFixed(1)}
                </span>
              )}
            </div>
          </div>
        </div>

        {m.entryRatio !== null && m.currentRatio !== null ? (
          <CorridorBar
            entryRatio={m.entryRatio}
            currentRatio={m.currentRatio}
            isFavorable={m.isFavorable}
            hasSl={m.hasSl}
            slState={m.slState}
            plannedRr={m.plannedRr}
            pro
          />
        ) : (
          <div className="relative h-4 flex items-center">
            <div className="h-[3px] w-full rounded-full bg-border/50" />
            <span className="absolute left-1/2 -translate-x-1/2 px-2 bg-card font-mono text-micro text-muted-foreground">
              {unbracketedText}
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-x-2 sm:gap-x-3 gap-y-0.5 text-micro sm:text-xs font-mono tabular-nums leading-none">
          <span
            className="inline-flex items-baseline gap-1.5 min-w-0"
            title={
              estSlPnl !== null
                ? `${isVi ? "Ước tính khi chạm Cắt lỗ" : "Est. Profit/Loss at Stop Loss"}: ${formatEstimatedPnlUsd(estSlPnl)}`
                : undefined
            }
          >
            <span className={cn("font-semibold", slToneClass)}>
              {slText} {formatPx(position.sl)}
            </span>
            {(estSlPnl !== null || slDistLabel) && (
              <span className="inline-flex items-baseline gap-1 text-muted-foreground">
                ({estSlPnl !== null && (
                  <span className={estSlPnl >= 0 ? "text-bull/85" : "text-bear/85"}>
                    {formatEstimatedPnlUsd(estSlPnl)}
                  </span>
                )}
                {slDistLabel && (
                  <span className={estSlPnl !== null ? "hidden sm:inline" : undefined}>
                    {slDistLabel}
                  </span>
                )})
              </span>
            )}
          </span>
          <span
            className="inline-flex items-baseline gap-1.5 min-w-0 ml-auto"
            title={
              estTpPnl !== null
                ? `${isVi ? "Ước tính khi chạm Chốt lời" : "Est. Profit/Loss at Take Profit"}: ${formatEstimatedPnlUsd(estTpPnl)}`
                : undefined
            }
          >
            <span className={cn("font-semibold", m.hasTp ? "text-bull" : "text-muted-foreground")}>
              {tpText} {formatPx(position.tp)}
            </span>
            {(estTpPnl !== null || tpDistLabel) && (
              <span className="inline-flex items-baseline gap-1 text-muted-foreground">
                ({estTpPnl !== null && (
                  <span className={estTpPnl >= 0 ? "text-bull/85" : "text-bear/85"}>
                    {formatEstimatedPnlUsd(estTpPnl)}
                  </span>
                )}
                {tpDistLabel && (
                  <span className={estTpPnl !== null ? "hidden sm:inline" : undefined}>
                    {tpDistLabel}
                  </span>
                )})
              </span>
            )}
          </span>
        </div>
      </div>
    );
  }

  // Full Execution Deck corridor
  const rMetricNode = rLabel ? (
    <span
      className={cn(
        "px-1.5 py-0.5 rounded-sm font-semibold border",
        (m.rMultiple ?? 0) >= 0
          ? "bg-bull/10 text-bull border-bull/25"
          : "bg-bear/10 text-bear border-bear/25",
      )}
    >
      {rLabel}
    </span>
  ) : m.slState === "profit_lock" ? (
    <span
      className="px-1.5 py-0.5 rounded-sm font-semibold border bg-bull/10 text-bull border-bull/25"
      title={slStateTitle}
    >
      {slStateBadgeText}
    </span>
  ) : m.slState === "be" ? (
    <span
      className="px-1.5 py-0.5 rounded-sm font-semibold border border-border/60 bg-muted/40 text-foreground/85"
      title={slStateTitle}
    >
      {slStateBadgeText}
    </span>
  ) : (
    <span className="px-1.5 py-0.5 rounded-sm border border-border/50 bg-muted/20 text-micro text-muted-foreground">
      {noSlText}
    </span>
  );

  const rrMetricNode =
    m.plannedRr !== null ? (
      <span className="text-micro text-muted-foreground">
        {fullLabels ? (isVi ? "Tỷ lệ " : "Ratio ") : ""}1:{m.plannedRr.toFixed(1)}
      </span>
    ) : null;

  const tpProgressNode = tpLabel ? (
    <span
      className={cn(
        "font-medium",
        (m.tpProgressPct ?? 0) >= 75
          ? "text-bull"
          : (m.tpProgressPct ?? 0) < 0
            ? "text-bear/90"
            : "text-foreground/85",
      )}
    >
      {tpLabel}
    </span>
  ) : (
    <span className="text-micro text-muted-foreground">
      {openTpText}
    </span>
  );

  return (
    <div
      data-slot="position-corridor"
      className={cn("flex flex-col gap-1 min-w-0 w-full select-none", className)}
    >
      {/* Top Telemetry Row: Lead Left | R-Multiple + Ratio + TP Progress Right */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 font-mono text-micro tabular-nums leading-none">
        {headerLead ? (
          <>
            <div className="flex items-center gap-2 flex-wrap min-w-0">{headerLead}</div>
            <div className="flex items-center gap-2 flex-wrap shrink-0 ml-auto">
              {rMetricNode}
              {rrMetricNode}
              {tpProgressNode}
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2 flex-wrap min-w-0">
              {rMetricNode}
              {rrMetricNode}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">{tpProgressNode}</div>
          </>
        )}
      </div>

      {/* Machined Ruler Rail */}
      {m.entryRatio !== null && m.currentRatio !== null ? (
        <CorridorBar
          entryRatio={m.entryRatio}
          currentRatio={m.currentRatio}
          isFavorable={m.isFavorable}
          hasSl={m.hasSl}
          slState={m.slState}
        />
      ) : (
        <div className="relative h-3 flex items-center">
          <div className="h-[3px] w-full rounded-full bg-border/45" />
          <span className="absolute left-1/2 -translate-x-1/2 px-2 bg-card font-mono text-micro text-muted-foreground tracking-wider">
            {unbracketedText}
          </span>
        </div>
      )}

      {/* Bottom Anchor Prices + Estimated PnL + Distance: SL left | TP right */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 font-mono text-micro tabular-nums leading-none">
        <span
          className="inline-flex items-center gap-1 text-muted-foreground min-w-0"
          title={
            estSlPnl !== null
              ? `${isVi ? "Ước tính khi chạm Cắt lỗ" : "Est. Profit/Loss at Stop Loss"}: ${formatEstimatedPnlUsd(estSlPnl)}`
              : undefined
          }
        >
          <span className={cn("text-micro tracking-wide", slLabelToneClass)}>{slText}</span>
          <span className={cn("font-medium", slToneClass)}>
            {formatPx(position.sl)}
          </span>
          {estSlPnl !== null && (
            <span
              className={cn(
                "font-medium",
                estSlPnl >= 0 ? "text-bull/85" : "text-bear/85",
              )}
            >
              ({formatEstimatedPnlUsd(estSlPnl)})
            </span>
          )}
          {fullLabels && slDistLabel && (
            <span className="text-muted-foreground">{slDistLabel}</span>
          )}
        </span>
        <span
          className="inline-flex items-center gap-1 text-muted-foreground min-w-0 ml-auto"
          title={
            estTpPnl !== null
              ? `${isVi ? "Ước tính khi chạm Chốt lời" : "Est. Profit/Loss at Take Profit"}: ${formatEstimatedPnlUsd(estTpPnl)}`
              : undefined
          }
        >
          <span className="text-micro tracking-wide text-bull/80">{tpText}</span>
          <span className={cn("font-medium", m.hasTp ? "text-bull/95" : "text-muted-foreground")}>
            {formatPx(position.tp)}
          </span>
          {estTpPnl !== null && (
            <span
              className={cn(
                "font-medium",
                estTpPnl >= 0 ? "text-bull/85" : "text-bear/85",
              )}
            >
              ({formatEstimatedPnlUsd(estTpPnl)})
            </span>
          )}
          {fullLabels && tpDistLabel && (
            <span className="text-muted-foreground">{tpDistLabel}</span>
          )}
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
  slState,
  plannedRr = null,
  compact = false,
  pro = false,
}: {
  entryRatio: number;
  currentRatio: number;
  isFavorable: boolean;
  hasSl: boolean;
  slState?: SlProtectionState;
  plannedRr?: number | null;
  compact?: boolean;
  pro?: boolean;
}) {
  const effectiveSlState: SlProtectionState = slState ?? (hasSl ? "risk" : "none");
  const fillLeft = Math.min(entryRatio, currentRatio) * 100;
  const fillWidth = Math.max(0.8, Math.abs(currentRatio - entryRatio) * 100);
  const entryPct = entryRatio * 100;
  const currentPct = currentRatio * 100;

  // Calibrated integer R-milestone ticks on the pro ruler (e.g. 1R, 2R, 3R for a 1:4.0 trade)
  const rTicks: number[] = [];
  if (pro && hasSl && plannedRr !== null && plannedRr >= 1.25) {
    const maxTick = Math.min(8, Math.floor(plannedRr - 0.12));
    for (let r = 1; r <= maxTick; r += 1) {
      const pct = (entryRatio + (r / (1 + plannedRr))) * 100;
      if (pct > entryPct + 4 && pct < 96) rTicks.push(pct);
    }
  }

  return (
    <div
      className={cn(
        "relative w-full flex items-center",
        pro ? "h-4 sm:h-5" : compact ? "h-2" : "h-2.5",
      )}
      aria-hidden="true"
    >
      {/* Machined Ruler Track */}
      <div
        className={cn(
          "relative w-full rounded-full overflow-hidden",
          pro
            ? "h-1.5 bg-muted/65 border border-border/55"
            : compact
              ? "h-[4px] bg-muted/55 border border-border/40"
              : "h-[5px] bg-muted/55 border border-border/40",
        )}
      >
        {/* Subtle risk zone tint left of entry (SL -> Entry) only when SL still carries loss risk */}
        {effectiveSlState === "risk" && (
          <div
            className="absolute inset-y-0 left-0 bg-bear/[0.12]"
            style={{ width: `${entryPct}%` }}
          />
        )}

        {/* Active progress fill from Entry to Current Price */}
        <div
          className={cn(
            "absolute inset-y-0 transition-[left,width] duration-300 ease-out",
            isFavorable ? (pro ? "bg-bull" : "bg-bull/80") : "bg-bear/85",
          )}
          style={{
            left: `${fillLeft}%`,
            width: `${fillWidth}%`,
          }}
        />
      </div>

      {/* Calibrated 1R, 2R, 3R milestone tick notches (pro Vernier caliper) */}
      {pro && rTicks.map((pct, i) => (
        <span
          key={i}
          className="absolute -translate-x-1/2 pointer-events-none flex flex-col items-center"
          style={{ left: `${pct}%` }}
        >
          <span
            className={cn(
              "w-px",
              pct <= currentPct
                ? "h-2 bg-background/70"
                : "h-3.5 bg-foreground/28",
            )}
          />
        </span>
      ))}

      {/* SL & TP endpoint hairline caps (pro layout) */}
      {pro && (
        <>
          <span
            className={cn(
              "absolute left-0 w-[2px] h-3 rounded-full pointer-events-none",
              effectiveSlState === "profit_lock"
                ? "bg-bull/80"
                : effectiveSlState === "be"
                  ? "bg-foreground/60"
                  : effectiveSlState === "risk"
                    ? "bg-bear/80"
                    : "bg-border/70",
            )}
          />
          <span className="absolute right-0 w-[2px] h-3 rounded-full bg-bull/80 pointer-events-none" />
        </>
      )}

      {/* Entry reference anchor notch */}
      <span
        className={cn(
          "absolute -translate-x-1/2 rounded-full pointer-events-none",
          pro ? "w-[2px] h-4 bg-foreground/95" : compact ? "w-[1.5px] h-2 bg-foreground/70" : "w-[1.5px] h-2.5 bg-foreground/70",
        )}
        style={{ left: `${entryPct}%` }}
      />

      {/* Live price reticle marker (flat machined diamond, zero neon glow) */}
      <span
        className={cn(
          "absolute -translate-x-1/2 pointer-events-none transition-[left] duration-300 ease-out",
          pro
            ? "size-3 rotate-45 rounded-[2px] border-2 border-card ring-1 ring-foreground/20"
            : compact
              ? "size-2 rounded-full border border-background"
              : "size-2.5 rounded-full border border-background",
          isFavorable ? "bg-bull" : "bg-bear",
        )}
        style={{ left: `${currentPct}%` }}
      />
    </div>
  );
}
