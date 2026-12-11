"use client";

import type { ReactNode } from "react";
import {
  BanIcon,
  CameraIcon,
  ChevronRightIcon,
} from "lucide-react";
import type { BacktestTrade } from "@/lib/signals/price-action-backtester";
import type { ExecutionModel } from "@/lib/signals/price-action-engine";
import type { SignalStatsSummary, TrackedSignalView } from "@/lib/signals/signal-lifecycle";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { FROSTED_CARD_SURFACE } from "@/components/panelui/frosted-surface";
import { Progress } from "@/components/panelui/progress";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { cn } from "@/lib/utils";
import { formatFullDateTimeParts } from "@/lib/time/display";
import { formatPlaybookPrice } from "./format";
import {
  formatBacktestExitBadge,
  formatSignalDuration,
  formatSignalTimestampDetailed,
  formatSignedR,
  formatVoidReasonShort,
  parseScorecardSummary,
  signalStatusBadgeVariant,
  signalStatusShortLabel,
} from "./signal-status";

function executionModelLabel(model: ExecutionModel, isVi: boolean): string {
  if (model === "limit_ce") return "Limit CE";
  if (model === "retest") return "Retest";
  return isVi ? "Xác nhận" : "Confirm";
}

function decimalsForSymbol(symbol: string): number {
  const s = symbol.toUpperCase();
  if (s.includes("JPY")) return 3;
  if (s.includes("XAU") || s.includes("BTC") || s.includes("ETH")) return 2;
  return 5;
}

function spineToneForSignal(status: TrackedSignalView["status"]): string {
  switch (status) {
    case "TP2_HIT":
    case "TP1_HIT":
    case "BE_HIT":
      return "bg-bull";
    case "SL_HIT":
      return "bg-bear";
    case "ACTIVE":
    case "PENDING":
      return "bg-warn";
    default:
      return "bg-border";
  }
}

function isVoidSignal(status: TrackedSignalView["status"]): boolean {
  return (
    status === "INVALIDATED" ||
    status === "CHASED" ||
    status === "EXPIRED" ||
    status === "CANCELLED"
  );
}

/**
 * Asymmetric Edge-First KPI Console for Live Audit Telemetry.
 * Left wing spotlights Expectancy, Net R, Profit Factor, and Outcome Composition;
 * Right 4-cell precision grid presents Win Rate, TP1/TP2 Hit, SL & Excursion, and Fill Efficiency.
 */
export function AuditLiveHeroTelemetry({
  stats,
  isVi,
}: {
  stats: SignalStatsSummary | null;
  isVi: boolean;
}) {
  const s = stats;
  const total = s?.totalSignals ?? 0;
  const voidTotal =
    (s?.invalidatedCount ?? 0) +
    (s?.chasedCount ?? 0) +
    (s?.expiredCount ?? 0) +
    (s?.cancelledCount ?? 0);

  const expectancy = s?.expectancyR ?? 0;
  const netR = s?.totalPnlR ?? 0;
  const winRate = s?.winRatePct ?? 0;
  const tp1Rate = s?.tp1HitRatePct ?? 0;
  const slRate = s?.slHitRatePct ?? 0;
  const fillRate = s?.fillRatePct ?? 0;

  const spineClass =
    expectancy > 0 ? "bg-bull" : expectancy < 0 ? "bg-bear" : "bg-border/70";
  const netToneClass =
    netR > 0
      ? "border-bull/35 bg-bull/10 text-bull"
      : netR < 0
        ? "border-bear/35 bg-bear/10 text-bear"
        : "border-border/60 bg-background/60 text-muted-foreground";

  const pct = (count: number) => (total > 0 ? (count / total) * 100 : 0);
  const tp2Pct = pct(s?.tp2HitCount ?? 0);
  const bePct = pct(s?.beHitCount ?? 0);
  const openPct = pct(s?.openCount ?? 0);
  const slPct = pct(s?.slHitCount ?? 0);
  const voidPct = pct(voidTotal);

  return (
    <section
      data-testid="audit-live-hero-kpi"
      aria-label={isVi ? "Chỉ số hiệu suất Live SQLite" : "Live SQLite performance telemetry"}
      className={cn(
        "shrink-0 grid grid-cols-1 @[1100px]/audit:grid-cols-[minmax(15rem,1.25fr)_minmax(0,2.75fr)] divide-y @[1100px]/audit:divide-y-0 @[1100px]/audit:divide-x divide-border/60 overflow-hidden rounded-2xl",
        FROSTED_CARD_SURFACE,
      )}
    >
      {/* Left Hero Wing: Edge & Outcome Composition */}
      <div className="relative flex flex-col justify-between gap-2 overflow-hidden pl-3.5 pr-3 py-2.5">
          <span
            aria-hidden="true"
            className={cn("absolute inset-y-0 left-0 w-[3px]", spineClass)}
          />

          <div className="flex items-start justify-between gap-2 min-w-0">
            <div className="min-w-0">
              <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                {isVi ? "Kỳ vọng (Expectancy)" : "Expectancy"}
              </div>
              <div
                className={cn(
                  "font-mono text-xl font-bold tabular-nums leading-tight mt-0.5",
                  expectancy > 0
                    ? "text-bull"
                    : expectancy < 0
                      ? "text-bear"
                      : "text-foreground",
                )}
              >
                {formatSignedR(expectancy)}
              </div>
            </div>

            <div className="flex flex-col items-end gap-1 shrink-0 font-mono tabular-nums">
              <span
                className={cn(
                  "inline-flex items-center rounded-md border px-1.5 py-0.5 text-[11px] font-bold leading-none",
                  netToneClass,
                )}
              >
                {isVi ? "Tổng" : "Net"} {formatSignedR(netR)}
              </span>
              <span className="text-[10.5px] text-muted-foreground">
                PF <strong className="text-foreground">{(s?.profitFactor ?? 0).toFixed(2)}</strong>
                {" · "}
                {total} {isVi ? "kèo" : "sig"}
              </span>
            </div>
          </div>

          {/* Outcome Composition Progress Bar */}
          <div className="space-y-1">
            <Progress
              size="sm"
              aria-label={
                isVi
                  ? `Phân bổ ${total} tín hiệu: TP2 ${s?.tp2HitCount ?? 0}, BE ${s?.beHitCount ?? 0}, Mở ${s?.openCount ?? 0}, SL ${s?.slHitCount ?? 0}, Void ${voidTotal}`
                  : `Signal mix across ${total}: TP2 ${s?.tp2HitCount ?? 0}, BE ${s?.beHitCount ?? 0}, Open ${s?.openCount ?? 0}, SL ${s?.slHitCount ?? 0}, Void ${voidTotal}`
              }
              segments={[
                { value: tp2Pct, color: "success" },
                { value: bePct, color: "primary" },
                { value: openPct, color: "warning" },
                { value: slPct, color: "destructive" },
                { value: voidPct, color: "muted" },
              ]}
            />
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 font-mono text-[10px] tabular-nums text-muted-foreground">
              <span className="text-bull">TP2 {s?.tp2HitCount ?? 0}</span>
              <span className="text-primary">BE {s?.beHitCount ?? 0}</span>
              <span className="text-warn">
                {isVi ? "Mở" : "Open"} {s?.openCount ?? 0}
              </span>
              <span className="text-bear">SL {s?.slHitCount ?? 0}</span>
              <span>Void {voidTotal}</span>
            </div>
          </div>
        </div>

      {/* Right 4-Cell Precision Grid */}
      <div className="grid grid-cols-2 @[640px]/audit:grid-cols-4 items-stretch divide-x divide-y @[640px]/audit:divide-y-0 divide-border/50 bg-background/35">
          <HeroMetricCell
            label={isVi ? "Win rate" : "Win rate"}
            value={
              <RollingNumber
                value={winRate / 100}
                format={{ style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }}
              />
            }
            detail={`${s?.winTrades ?? 0}/${s?.closedTradesCount ?? 0} ${isVi ? "lệnh đóng" : "closed"}`}
            barPct={winRate}
            barToneClass={winRate >= 50 ? "bg-bull" : "bg-primary"}
          />
          <HeroMetricCell
            label={isVi ? "Cắn TP1 / TP2" : "TP1 / TP2 hit"}
            value={<span className="text-bull">{tp1Rate.toFixed(1)}%</span>}
            detail={`TP2 ${(s?.tp2HitRatePct ?? 0).toFixed(1)}% (${s?.tp2HitCount ?? 0}) · BE ${(s?.beHitRatePct ?? 0).toFixed(1)}% (${s?.beHitCount ?? 0})`}
            barPct={tp1Rate}
            barToneClass="bg-bull"
          />
          <HeroMetricCell
            label={isVi ? "Dính SL & Biên độ" : "SL hit & excursion"}
            value={<span className="text-bear">{slRate.toFixed(1)}%</span>}
            detail={`${s?.slHitCount ?? 0} SL · +${(s?.avgMfePips ?? 0).toFixed(0)}p / -${(s?.avgMaePips ?? 0).toFixed(0)}p`}
            barPct={slRate}
            barToneClass="bg-bear"
          />
          <HeroMetricCell
            label={isVi ? "Hiệu suất khớp" : "Fill efficiency"}
            value={<span>{fillRate.toFixed(1)}%</span>}
            detail={`${s?.filledCount ?? 0} ${isVi ? "khớp" : "filled"} · ${voidTotal} ${isVi ? "hủy/hụt" : "void"} · ${s?.openCount ?? 0} ${isVi ? "mở" : "open"}`}
            barPct={fillRate}
            barToneClass="bg-info"
          />
        </div>
    </section>
  );
}

function HeroMetricCell({
  label,
  value,
  detail,
  barPct,
  barToneClass,
}: {
  label: string;
  value: ReactNode;
  detail: string;
  barPct: number;
  barToneClass: string;
}) {
  const clamped = Math.min(100, Math.max(0, barPct));
  return (
    <div className="flex flex-col justify-between gap-1.5 px-3 py-2 min-w-0">
      <div className="flex items-center justify-between gap-1">
        <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground truncate">
          {label}
        </span>
      </div>
      <div className="font-mono text-base font-bold tabular-nums leading-tight text-foreground">
        {value}
      </div>
      <div className="space-y-1">
        <div className="h-[2px] w-full overflow-hidden rounded-full bg-muted/70">
          <div className={cn("h-full rounded-full", barToneClass)} style={{ width: `${clamped}%` }} />
        </div>
        <div
          className="font-mono text-[10.5px] leading-snug text-muted-foreground truncate"
          title={detail}
        >
          {detail}
        </div>
      </div>
    </div>
  );
}

/**
 * Flight-Vector SL -> E -> TP1 -> TP2 micro-rail matching PlaybookCommandDeck.
 */
export function ForensicSignalRail({
  currentPct,
  entryPct,
  tp1Pct,
  status,
  className,
}: {
  currentPct: number;
  entryPct: number;
  tp1Pct: number;
  status: TrackedSignalView["status"];
  className?: string;
}) {
  const e = Math.min(100, Math.max(0, entryPct));
  const c = Math.min(100, Math.max(0, currentPct));
  const t1 = Math.min(100, Math.max(0, tp1Pct));
  const beamLeft = Math.min(e, c);
  const beamWidth = Math.max(2, Math.abs(c - e));
  const isPositive = c >= e;
  const beActive = status === "TP1_HIT" || status === "BE_HIT";

  const beamClass =
    status === "SL_HIT"
      ? "bg-bear/85"
      : status === "TP2_HIT" || status === "TP1_HIT" || status === "BE_HIT" || isPositive
        ? "bg-bull/85"
        : "bg-bear/80";

  const cursorClass =
    status === "SL_HIT" || status === "INVALIDATED"
      ? "bg-bear"
      : status === "TP2_HIT" || status === "TP1_HIT" || status === "BE_HIT" || isPositive
        ? "bg-bull"
        : "bg-bear";

  return (
    <div
      className={cn("relative h-1.5 w-24 rounded-full bg-muted/75 overflow-visible", className)}
      aria-hidden="true"
    >
      <div className="absolute inset-y-0 left-0 rounded-l-full bg-bear/25" style={{ width: `${e}%` }} />
      <div className="absolute inset-y-0 right-0 rounded-r-full bg-bull/20" style={{ left: `${e}%` }} />
      <span
        className={cn("absolute inset-y-0 rounded-full", beamClass)}
        style={{ left: `${beamLeft}%`, width: `${beamWidth}%` }}
      />
      <span
        className={cn(
          "absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-2.5 w-[2px] rounded-full z-10",
          beActive ? "bg-warn" : "bg-foreground/75",
        )}
        style={{ left: `${e}%` }}
      />
      <span
        className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-2 w-[2px] rounded-full bg-bull z-10"
        style={{ left: `${t1}%` }}
      />
      <span
        className={cn(
          "absolute top-1/2 -translate-y-1/2 -translate-x-1/2 size-2 rotate-45 rounded-[1.5px] border border-background z-20",
          cursorClass,
        )}
        style={{ left: `${c}%` }}
      />
    </div>
  );
}

/**
 * Touch-friendly Forensic Execution Card for Live SQLite signals below 920px container width.
 */
export function LiveSignalMobileCard({
  signal: sig,
  isVi,
  hideDate = false,
  cancellingId,
  onCancelPending,
  onSelect,
}: {
  signal: TrackedSignalView;
  isVi: boolean;
  hideDate?: boolean;
  cancellingId: string | null;
  onCancelPending: (signalId: string) => void;
  onSelect: (sig: TrackedSignalView) => void;
}) {
  const dec = decimalsForSymbol(sig.symbol);
  const parsedSc = parseScorecardSummary(sig.scorecardJson);
  const isCounterHtf = parsedSc.htfScore === 0;
  const htfArrow =
    parsedSc.htfBias === "bullish" ? "↑" : parsedSc.htfBias === "bearish" ? "↓" : "⇄";
  const primaryTs = sig.entryFilledAt ?? sig.confirmedBarTime;
  const primaryFmt = formatSignalTimestampDetailed(primaryTs, {
    timeframe: sig.timeframe,
    markBarReplay: sig.entryFilledAt != null,
  });
  const waitDur = sig.entryFilledAt
    ? formatSignalDuration(sig.confirmedBarTime, sig.entryFilledAt)
    : "";
  const holdDur = sig.hitTime
    ? formatSignalDuration(sig.entryFilledAt ?? sig.confirmedBarTime, sig.hitTime)
    : "";
  const hasFillDiff =
    sig.entryFilledPrice != null &&
    Math.abs(sig.entryFilledPrice - sig.entryPrice) > Math.pow(10, -dec);

  const rrTone = !sig.isFilled
    ? "text-muted-foreground border-border/50 bg-muted/25"
    : sig.floatingRr > 0
      ? "text-bull border-bull/35 bg-bull/10"
      : sig.floatingRr < 0
        ? "text-bear border-bear/35 bg-bear/10"
        : "text-foreground border-border/60 bg-background/70";

  const durationLabel =
    sig.entryFilledAt && holdDur
      ? `${waitDur ? `${isVi ? "chờ" : "wait"} ${waitDur} · ` : ""}${isVi ? "giữ" : "hold"} ${holdDur}`
      : sig.entryFilledAt && waitDur
        ? `${isVi ? "khớp sau" : "filled"} +${waitDur}`
        : holdDur
          ? `${isVi ? "sau" : "after"} ${holdDur}`
          : "—";

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(sig)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect(sig);
        }
      }}
      className={cn(
        "relative flex flex-col gap-2 overflow-hidden rounded-xl border border-border/70 bg-background/65 pl-3 pr-2.5 py-2.5 text-xs transition-colors cursor-pointer hover:border-border focus-visible:outline-2 focus-visible:outline-ring",
        isVoidSignal(sig.status) && "opacity-80",
      )}
    >
      <span
        aria-hidden="true"
        className={cn("absolute inset-y-0 left-0 w-[3px]", spineToneForSignal(sig.status))}
      />

      {/* Row 1: Identity + Side/Status + Hero R-Multiple */}
      <div className="flex items-start justify-between gap-2 min-w-0">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <span className="font-mono font-bold text-[13px] text-foreground">{sig.symbol}</span>
          <span className="font-mono text-[10.5px] text-muted-foreground">
            {sig.timeframe.toUpperCase()}
          </span>
          <span className="font-mono text-[10.5px] text-foreground/80">
            {sig.scoreGrade} {sig.scoreTotal}/9
          </span>
          <span
            className={cn(
              "font-mono text-[10.5px]",
              isCounterHtf
                ? "text-warn font-semibold"
                : parsedSc.htfScore === 2
                  ? "text-bull"
                  : "text-muted-foreground",
            )}
          >
            {sig.htfTimeframe.toUpperCase()} {htfArrow}
            {isCounterHtf ? " !" : ""}
          </span>
          <Badge variant={sig.stance === "buy" ? "success" : "destructive"} size="sm">
            {sig.stance.toUpperCase()}
          </Badge>
          <Badge
            variant={signalStatusBadgeVariant(sig.status)}
            size="sm"
            dot={sig.status === "ACTIVE" || sig.status === "TP1_HIT" ? "pulse" : false}
          >
            {signalStatusShortLabel(sig.status, isVi)}
          </Badge>
          {sig.snapshotSummary ? (
            <span className="inline-flex items-center gap-0.5 rounded border border-primary/30 bg-primary/10 px-1 py-0 text-[10px] font-mono text-primary">
              <CameraIcon className="size-2.5" aria-hidden="true" />
              {sig.snapshotSummary.timeframe.toUpperCase()}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <span
            className={cn(
              "inline-flex flex-col items-end rounded-lg border px-2 py-0.5 font-mono tabular-nums",
              rrTone,
            )}
          >
            <span className="text-[12px] font-bold leading-tight">
              {sig.isFilled ? formatSignedR(sig.floatingRr) : "—"}
            </span>
            {sig.isFilled && sig.floatingPips !== 0 ? (
              <span className="text-[9.5px] text-muted-foreground leading-none mt-0.5">
                {sig.floatingPips > 0 ? "+" : ""}
                {sig.floatingPips.toFixed(1)}p
              </span>
            ) : null}
          </span>
        </div>
      </div>

      {/* Row 2: Setup + Rail & Excursion */}
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <div className="min-w-0 flex-1">
          <div className="font-sans text-[12px] font-medium text-foreground truncate">
            {isVi ? sig.setupNameVi : sig.setupNameEn}
          </div>
          <div className="font-mono text-[10.5px] text-muted-foreground truncate">
            {executionModelLabel(sig.executionModel, isVi)}
            {isVoidSignal(sig.status) ? ` · ${formatVoidReasonShort(sig, isVi)}` : ""}
          </div>
        </div>

        {sig.isFilled ? (
          <div className="flex items-center gap-2 shrink-0 font-mono text-[10.5px] tabular-nums">
            <ForensicSignalRail
              currentPct={sig.progress.currentPct}
              entryPct={sig.progress.entryPct}
              tp1Pct={sig.progress.tp1Pct}
              status={sig.status}
              className="w-20"
            />
            <span>
              <span className="text-bull">+{(sig.maxFavorablePips ?? 0).toFixed(0)}p</span>
              <span className="text-muted-foreground mx-0.5">/</span>
              <span className="text-bear">-{(sig.maxAdversePips ?? 0).toFixed(0)}p</span>
            </span>
          </div>
        ) : sig.status === "PENDING" ? (
          <span className="font-mono text-[10.5px] text-muted-foreground shrink-0">
            {Math.min(sig.barsElapsed, sig.maxPendingBars)}/{sig.maxPendingBars} {isVi ? "nến" : "bars"}
          </span>
        ) : (
          <span className="font-mono text-[10.5px] text-muted-foreground shrink-0">—</span>
        )}
      </div>

      {/* Row 3: Recessed 3-Column Price Strip + Footer Timeline */}
      <div className="grid grid-cols-3 divide-x divide-border/50 rounded-lg border border-border/55 bg-card/70 font-mono tabular-nums text-center">
        <div className="px-2 py-1 min-w-0">
          <div className="text-[9px] uppercase text-muted-foreground">E</div>
          <div className="text-[11px] font-semibold text-foreground truncate">
            {formatPlaybookPrice(sig.entryPrice, dec)}
            {hasFillDiff && sig.entryFilledPrice != null ? (
              <span className="text-warn ms-1">({formatPlaybookPrice(sig.entryFilledPrice, dec)})</span>
            ) : null}
          </div>
        </div>
        <div className="px-2 py-1 min-w-0">
          <div className="text-[9px] uppercase text-muted-foreground">SL</div>
          <div className="text-[11px] font-semibold text-bear truncate">
            {formatPlaybookPrice(sig.stopLoss, dec)}
          </div>
        </div>
        <div className="px-2 py-1 min-w-0">
          <div className="text-[9px] uppercase text-muted-foreground">TP1</div>
          <div className="text-[11px] font-semibold text-bull truncate">
            {formatPlaybookPrice(sig.takeProfit1, dec)}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10.5px] text-muted-foreground">
        <span className={cn("inline-flex flex-wrap items-center gap-1", primaryFmt.isLiveTick && "text-foreground/90")}>
          <span className="text-muted-foreground/75">
            {sig.entryFilledAt ? (isVi ? "Vào" : "In") : (isVi ? "Chờ" : "Sig")}
          </span>
          {!hideDate ? (
            <>
              <span className="text-muted-foreground/80">{primaryFmt.date}</span>
              <span className="opacity-45">·</span>
            </>
          ) : null}
          <span className={primaryFmt.isLiveTick ? "text-foreground font-medium" : ""}>
            {primaryFmt.time}
          </span>
          <span className="opacity-45">·</span>
          <span>{durationLabel}</span>
        </span>

        {sig.status === "PENDING" ? (
          <Button
            variant="ghost"
            size="xs"
            disabled={cancellingId === sig.id}
            aria-label={isVi ? `Hủy lệnh chờ ${sig.symbol}` : `Cancel pending ${sig.symbol}`}
            onClick={(e) => {
              e.stopPropagation();
              onCancelPending(sig.id);
            }}
            className="h-7 px-2 gap-1 text-[10.5px] text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0"
          >
            <BanIcon className="size-3" aria-hidden="true" />
            {isVi ? "Hủy" : "Cancel"}
          </Button>
        ) : (
          <ChevronRightIcon className="size-3.5 text-muted-foreground/60 shrink-0" aria-hidden="true" />
        )}
      </div>
    </div>
  );
}

/**
 * Touch-friendly card for Backtest Trade Proof below 820px container width.
 */
export function BacktestTradeMobileCard({
  trade,
  decimals,
  isVi,
  hideDate = false,
  onSelect,
}: {
  trade: BacktestTrade;
  decimals: number;
  isVi: boolean;
  hideDate?: boolean;
  onSelect: (trade: BacktestTrade) => void;
}) {
  const exitBadge = formatBacktestExitBadge(trade.exitReason, isVi);
  const riskDist =
    trade.initialRiskDist && trade.initialRiskDist > 0
      ? trade.initialRiskDist
      : Math.max(0.00001, Math.abs(trade.entryPrice - trade.stopLoss));
  const mfeR = trade.mfeR ?? trade.mfePoints / riskDist;
  const maeR = trade.maeR ?? trade.maePoints / riskDist;
  const positive = trade.pnlR >= 0;
  const entryParts = formatFullDateTimeParts(trade.entryTimestamp);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(trade)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect(trade);
        }
      }}
      className="relative flex flex-col gap-1.5 overflow-hidden rounded-xl border border-border/70 bg-background/65 pl-3 pr-2.5 py-2 text-xs transition-colors cursor-pointer hover:border-border focus-visible:outline-2 focus-visible:outline-ring"
    >
      <span
        aria-hidden="true"
        className={cn("absolute inset-y-0 left-0 w-[3px]", positive ? "bg-bull" : "bg-bear")}
      />

      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <span className="font-mono text-[11px] text-muted-foreground">#{trade.id}</span>
          <Badge variant={trade.direction === "buy" ? "success" : "destructive"} size="sm">
            {trade.direction.toUpperCase()}
          </Badge>
          <Badge variant={exitBadge.variant} size="sm">
            {exitBadge.label}
          </Badge>
          {entryParts ? (
            <span className="font-mono text-[10.5px] text-muted-foreground inline-flex items-center gap-1">
              {!hideDate ? (
                <>
                  <span>{entryParts.date}</span>
                  <span className="opacity-45">·</span>
                </>
              ) : null}
              <span className="text-foreground/85">{entryParts.time}</span>
            </span>
          ) : null}
        </div>

        <div className="font-mono text-right shrink-0 tabular-nums">
          <span className={cn("font-bold text-[12px]", positive ? "text-bull" : "text-bear")}>
            {formatSignedR(trade.pnlR)}
          </span>
          <span className="text-[10.5px] text-muted-foreground ms-1.5">
            {trade.pnlUsd >= 0 ? "+" : ""}
            {trade.pnlUsd.toFixed(0)}$
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 min-w-0">
        <span className="font-sans text-[12px] font-medium text-foreground truncate">
          {isVi ? trade.setupNameVi : trade.setupNameEn}
        </span>
        <span className="font-mono text-[10.5px] text-muted-foreground shrink-0 tabular-nums">
          {trade.barsHeld}b
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10.5px] text-muted-foreground tabular-nums pt-1 border-t border-border/45">
        <span>
          {formatPlaybookPrice(trade.entryPrice, decimals)} → {formatPlaybookPrice(trade.exitPrice, decimals)}
        </span>
        <span>
          <span className="text-bull">+{mfeR.toFixed(2)}R</span>
          <span className="mx-0.5">/</span>
          <span className="text-bear">-{maeR.toFixed(2)}R</span>
        </span>
      </div>
    </div>
  );
}
