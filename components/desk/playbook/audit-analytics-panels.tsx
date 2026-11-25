"use client";

import { useEffect, useState, type RefObject } from "react";
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  XCircleIcon,
} from "lucide-react";
import type {
  PlaybookAuditAnalytics,
  SqnGrade,
} from "@/lib/signals/backtest-analytics";
import type {
  LosingStreakProbabilityRow,
  PlaybookAuditStageDetail,
} from "@/lib/playbook/types";
import {
  SETUP_METADATA,
  type PriceActionSetupType,
} from "@/lib/signals/price-action-engine";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Card } from "@/components/panelui/card";
import { Progress } from "@/components/panelui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/panelui/table";
import { cn } from "@/lib/utils";
import { formatPlaybookPrice } from "./format";
import { formatSignedR } from "./signal-status";

const SETUPS: Array<Exclude<PriceActionSetupType, "none">> = [
  "trend_pullback",
  "breakout_retest",
  "liquidity_sweep_reversal",
  "range_fade",
  "false_breakout",
  "smc_a_sequence",
];

/**
 * Measures an element's live height via ResizeObserver so charts fill 100% of
 * their flex container with zero vertical overflow and zero dead space.
 */
export function useElementHeight(
  ref: RefObject<HTMLElement | null>,
  fallback: number,
  min = 96,
  max = 380,
): number {
  const [height, setHeight] = useState(fallback);

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      const next = Math.floor(node.clientHeight);
      if (next > 0) {
        const clamped = Math.max(min, Math.min(max, next));
        setHeight((prev) => (Math.abs(prev - clamped) >= 2 ? clamped : prev));
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [max, min, ref]);

  return height;
}

/**
 * Calculates how many table rows fit cleanly inside a card body without scrolling.
 * Measures actual rendered thead and tbody row heights when available so dynamic
 * 2-line rows fill the container edge-to-edge without leaving a bottom gap.
 */
export function useAutoPageSize(
  ref: RefObject<HTMLElement | null>,
  rowHeightPx: number,
  headerHeightPx = 30,
  fallback = 10,
  minRows = 5,
  measureDep?: unknown,
): number {
  const [pageSize, setPageSize] = useState(fallback);

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      if (node.clientHeight <= 0) return;
      const theadHeight = node.querySelector("thead")?.getBoundingClientRect().height ?? 0;
      const rowHeights = Array.from(node.querySelectorAll("tbody tr"))
        .map((el) => el.getBoundingClientRect().height)
        .filter((h) => h > 16);
      const effectiveHeader = theadHeight > 12 ? theadHeight : headerHeightPx;
      const effectiveRow =
        rowHeights.length > 0
          ? rowHeights.reduce((sum, h) => sum + h, 0) / rowHeights.length
          : rowHeightPx;

      const available = node.clientHeight - effectiveHeader - 2;
      if (available <= 0 || effectiveRow <= 0) return;
      const rows = Math.max(minRows, Math.floor(available / effectiveRow));
      setPageSize((prev) => (prev !== rows ? rows : prev));
    };
    measure();
    const rafId = typeof requestAnimationFrame !== "undefined" ? requestAnimationFrame(measure) : 0;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [headerHeightPx, measureDep, minRows, ref, rowHeightPx]);

  return pageSize;
}

export function sqnGradeLabel(grade: SqnGrade, isVi: boolean): string {
  switch (grade) {
    case "superb":
      return isVi ? "Siêu hạng" : "Superb";
    case "excellent":
      return isVi ? "Xuất sắc" : "Excellent";
    case "good":
      return isVi ? "Tốt" : "Good";
    case "average":
      return isVi ? "Trung bình" : "Average";
    case "below_avg":
      return isVi ? "Dưới TB" : "Below Avg";
    default:
      return isVi ? "Yếu" : "Poor";
  }
}

export function accuracyVerdictMeta(
  verdict: "high" | "moderate" | "low",
  isVi: boolean,
): { label: string; variant: "success" | "warning" | "destructive" } {
  if (verdict === "high") {
    return {
      label: isVi ? "Độ tin cậy cao" : "High confidence",
      variant: "success",
    };
  }
  if (verdict === "moderate") {
    return {
      label: isVi ? "Tạm tin cậy" : "Provisional",
      variant: "warning",
    };
  }
  return {
    label: isVi ? "Mẫu nhỏ / Cần thêm" : "Low sample",
    variant: "destructive",
  };
}

/**
 * Compact Order Execution Fate bar rendered inside the Execution Funnel card.
 */
export function OrderFateStrip({
  filled,
  chased,
  expired,
  invalidated,
  fillRatePct,
  isVi,
}: {
  filled: number;
  chased: number;
  expired: number;
  invalidated: number;
  fillRatePct: number;
  isVi: boolean;
}) {
  const otherInvalidated = Math.max(0, invalidated - chased);
  const total = filled + chased + expired + otherInvalidated;
  const segs =
    total > 0
      ? [
          ...(filled > 0 ? [{ value: (filled / total) * 100, color: "success" as const, label: "Filled" }] : []),
          ...(chased > 0 ? [{ value: (chased / total) * 100, color: "warning" as const, label: "Chased" }] : []),
          ...(expired > 0 ? [{ value: (expired / total) * 100, color: "muted" as const, label: "Expired" }] : []),
          ...(otherInvalidated > 0
            ? [{ value: (otherInvalidated / total) * 100, color: "destructive" as const, label: "Invalid" }]
            : []),
        ]
      : [];

  return (
    <div className="shrink-0 pt-1.5 mt-1 border-t border-border/50 space-y-1 font-mono text-[10.5px] tabular-nums">
      <div className="flex flex-wrap items-center justify-between gap-1 text-muted-foreground">
        <span className="text-bull">
          {isVi ? "Khớp" : "Fill"} {filled} ({fillRatePct.toFixed(0)}%)
        </span>
        <span className="text-warn">
          {isVi ? "Đuổi" : "Chase"} {chased}
        </span>
        <span>
          {isVi ? "Hết hạn" : "Exp"} {expired}
        </span>
        <span className="text-bear">
          {isVi ? "Hủy" : "Inv"} {otherInvalidated}
        </span>
      </div>
      {segs.length > 0 ? (
        <Progress
          value={total}
          maxValue={total}
          size="xs"
          segments={segs}
          aria-label={isVi ? "Tỷ lệ khớp, đuổi giá, hết hạn và hủy lệnh chờ" : "Pending order fate distribution"}
        />
      ) : null}
    </div>
  );
}

/**
 * Compact zero-scroll Losing-Streak & Observed Streak card for Sub-page 1 (Overview).
 */
export function OverviewStreakMatrixCard({
  totalTrades,
  losingStreakTable,
  analytics,
  isVi,
  onOpenAccuracy,
}: {
  totalTrades: number;
  losingStreakTable: LosingStreakProbabilityRow[];
  analytics: PlaybookAuditAnalytics;
  isVi: boolean;
  onOpenAccuracy: () => void;
}) {
  const verdict = accuracyVerdictMeta(analytics.accuracy.verdict, isVi);

  return (
    <Card
      size="sm"
      as="section"
      className="min-w-0 overflow-hidden h-full min-h-0 flex flex-col rounded-2xl shadow-none"
    >
      <Card.Header className="py-1.5 px-3 shrink-0 flex flex-wrap items-center justify-between gap-1.5 border-b border-border/50">
        <Card.Title as="h2" className="text-xs font-semibold truncate">
          {isVi
            ? "Xác suất chuỗi thua trong 100 lệnh"
            : "Losing-streak probability in 100 trades"}
        </Card.Title>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenAccuracy}
            className="cursor-pointer"
            title={isVi ? "Mở trang đánh giá độ chính xác" : "Open full statistical accuracy audit"}
          >
            <Badge variant={verdict.variant} size="sm" className="font-mono text-[10px]">
              {verdict.label} · p={analytics.accuracy.pValue.toFixed(3)}
            </Badge>
          </button>
        </div>
      </Card.Header>

      <Card.Content className="min-w-0 flex-1 min-h-0 px-3 py-2 flex flex-col justify-between gap-2 overflow-hidden">
        <Table density="compact" striped className="w-full text-[12px]">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="h-6 py-0.5 pr-1 font-medium">WR</TableHead>
              <TableHead align="end" className="h-6 py-0.5 px-1 font-medium">≥5</TableHead>
              <TableHead align="end" className="h-6 py-0.5 px-1 font-medium">≥8</TableHead>
              <TableHead align="end" className="h-6 py-0.5 px-1 font-medium">≥10</TableHead>
              <TableHead align="end" className="h-6 py-0.5 pl-1 font-medium">≥12</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {totalTrades > 0 ? (
              <TableRow className="font-mono bg-primary/10 hover:bg-primary/15">
                <TableCell className="py-1 pr-1 font-bold text-primary tabular-nums whitespace-nowrap">
                  {analytics.actualWinRateStreakRow.winRatePct.toFixed(1)}% ★
                </TableCell>
                <TableCell align="end" className="py-1 px-1 font-semibold text-foreground tabular-nums">
                  {analytics.actualWinRateStreakRow.streak5Pct.toFixed(1)}%
                </TableCell>
                <TableCell align="end" className="py-1 px-1 font-semibold text-foreground tabular-nums">
                  {analytics.actualWinRateStreakRow.streak8Pct.toFixed(1)}%
                </TableCell>
                <TableCell align="end" className="py-1 px-1 font-semibold text-foreground tabular-nums">
                  {analytics.actualWinRateStreakRow.streak10Pct.toFixed(1)}%
                </TableCell>
                <TableCell align="end" className="py-1 pl-1 font-semibold text-foreground tabular-nums">
                  {analytics.actualWinRateStreakRow.streak12Pct.toFixed(1)}%
                </TableCell>
              </TableRow>
            ) : null}
            {losingStreakTable.map((row) => (
              <TableRow key={row.winRatePct} className="font-mono">
                <TableCell className="py-1 pr-1 text-muted-foreground tabular-nums">
                  {row.winRatePct}%
                </TableCell>
                <TableCell align="end" className="py-1 px-1 tabular-nums">{row.streak5Pct.toFixed(1)}%</TableCell>
                <TableCell align="end" className="py-1 px-1 tabular-nums">{row.streak8Pct.toFixed(1)}%</TableCell>
                <TableCell align="end" className="py-1 px-1 tabular-nums">{row.streak10Pct.toFixed(1)}%</TableCell>
                <TableCell align="end" className="py-1 pl-1 tabular-nums">{row.streak12Pct.toFixed(1)}%</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        <div className="shrink-0 grid grid-cols-4 gap-1.5 pt-1.5 border-t border-border/50 font-mono text-[11px] tabular-nums">
          <div className="rounded-lg border border-border/60 bg-muted/20 px-2 py-1">
            <div className="text-[9.5px] uppercase text-muted-foreground">{isVi ? "Chuỗi thắng" : "Max Win"}</div>
            <div className="font-bold text-bull">{analytics.maxWinStreak}</div>
          </div>
          <div className="rounded-lg border border-border/60 bg-muted/20 px-2 py-1">
            <div className="text-[9.5px] uppercase text-muted-foreground">{isVi ? "Chuỗi thua" : "Max Loss"}</div>
            <div className="font-bold text-bear">{analytics.maxLossStreak}</div>
          </div>
          <div className="rounded-lg border border-border/60 bg-muted/20 px-2 py-1">
            <div className="text-[9.5px] uppercase text-muted-foreground">{isVi ? "Hiện tại" : "Current"}</div>
            <div
              className={cn(
                "font-bold",
                analytics.currentStreakType === "win"
                  ? "text-bull"
                  : analytics.currentStreakType === "loss"
                    ? "text-bear"
                    : "text-muted-foreground",
              )}
            >
              {analytics.currentStreakLen > 0
                ? `${analytics.currentStreakLen}${analytics.currentStreakType === "win" ? "W" : "L"}`
                : "—"}
            </div>
          </div>
          <div className="rounded-lg border border-border/60 bg-muted/20 px-2 py-1">
            <div className="text-[9.5px] uppercase text-muted-foreground">{isVi ? "Giữ W/L" : "Hold W/L"}</div>
            <div className="font-semibold text-foreground">
              {analytics.avgWinBarsHeld}b/{analytics.avgLossBarsHeld}b
            </div>
          </div>
        </div>
      </Card.Content>
    </Card>
  );
}

/**
 * Sub-page 2: Full-Viewport Zero-Scroll Attribution View
 * Left: Setup Performance (6 setups, full quant columns) + BUY vs SELL Direction Split
 * Right: Session Attribution (UTC) + R-Multiple Distribution Histogram
 */
export function AuditAttributionSubpage({
  audit,
  analytics,
  isVi,
  onDrillSetup,
  onDrillDirection,
}: {
  audit: PlaybookAuditStageDetail;
  analytics: PlaybookAuditAnalytics;
  isVi: boolean;
  onDrillSetup: (setup: Exclude<PriceActionSetupType, "none">) => void;
  onDrillDirection: (dir: "buy" | "sell") => void;
}) {
  const maxAbsSessionR = Math.max(
    1,
    ...analytics.sessionBreakdown.map((s) => Math.abs(s.totalPnlR)),
  );
  const maxBucketCount = Math.max(1, ...analytics.rDistribution.map((b) => b.count));

  return (
    <div
      data-testid="audit-subpage-attribution"
      className="grid grid-cols-1 gap-2 min-w-0 lg:flex-1 lg:min-h-0 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]"
    >
      {/* Left Column: Setup Performance + BUY vs SELL Split */}
      <div className="flex flex-col gap-2 min-w-0 lg:h-full lg:min-h-0">
        <Card
          size="sm"
          as="section"
          className="min-w-0 overflow-hidden lg:flex-[1.35] lg:min-h-0 flex flex-col rounded-2xl shadow-none"
        >
          <Card.Header className="py-2 px-3 shrink-0 flex items-center justify-between gap-2 border-b border-border/50">
            <Card.Title as="h2" className="text-xs font-semibold">
              {isVi ? "Hiệu suất 6 chiến lược Price Action" : "Performance across 6 Price Action setups"}
            </Card.Title>
            <Card.Action className="text-[11px] text-muted-foreground">
              {isVi ? "Bấm hàng để lọc sổ lệnh" : "Click row to open Trade Proof"}
            </Card.Action>
          </Card.Header>
          <Card.Content className="min-w-0 flex-1 min-h-0 px-3 py-2 flex flex-col justify-between overflow-hidden">
            <Table density="compact" striped className="w-full text-[12.5px]">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="h-7 py-1 pr-2 font-medium">{isVi ? "Chiến lược" : "Setup"}</TableHead>
                  <TableHead align="end" className="h-7 py-1 px-1.5 font-medium">{isVi ? "Lệnh" : "Tr"}</TableHead>
                  <TableHead align="end" className="h-7 py-1 px-1.5 font-medium">W/L</TableHead>
                  <TableHead align="end" className="h-7 py-1 px-1.5 font-medium">WR</TableHead>
                  <TableHead align="end" className="h-7 py-1 px-1.5 font-medium">E(R)</TableHead>
                  <TableHead align="end" className="h-7 py-1 px-1.5 font-medium">Net R</TableHead>
                  <TableHead align="end" className="h-7 py-1 px-1.5 font-medium">PF</TableHead>
                  <TableHead align="end" className="h-7 py-1 px-1.5 font-medium">MFE/MAE</TableHead>
                  <TableHead align="end" className="h-7 py-1 pl-1.5 font-medium">{isVi ? "Giữ" : "Hold"}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {SETUPS.map((setup) => {
                  const stat = audit.setupBreakdown.find((row) => row.setup === setup);
                  const meta = SETUP_METADATA[setup];
                  const count = stat?.tradesCount ?? 0;
                  const empty = count === 0;
                  const exp = stat?.expectancyR ?? 0;
                  const netR = stat?.totalPnlR ?? 0;
                  const dash = <span className="text-muted-foreground">—</span>;
                  return (
                    <TableRow
                      key={setup}
                      tabIndex={empty ? undefined : 0}
                      role={empty ? undefined : "button"}
                      onClick={() => {
                        if (!empty) onDrillSetup(setup);
                      }}
                      onKeyDown={(e) => {
                        if (!empty && (e.key === "Enter" || e.key === " ")) {
                          e.preventDefault();
                          onDrillSetup(setup);
                        }
                      }}
                      className={cn(!empty && "cursor-pointer")}
                    >
                      <TableCell
                        className={cn("py-1.5 pr-2 truncate max-w-[11rem]", empty ? "text-muted-foreground" : "text-foreground font-medium")}
                        title={isVi ? meta.vi : meta.en}
                      >
                        {isVi ? meta.vi : meta.en}
                      </TableCell>
                      <TableCell align="end" className="py-1.5 px-1.5 font-mono tabular-nums">{count}</TableCell>
                      <TableCell align="end" className="py-1.5 px-1.5 font-mono tabular-nums text-muted-foreground">
                        {empty ? dash : `${stat?.winCount ?? 0}/${stat?.lossCount ?? 0}`}
                      </TableCell>
                      <TableCell align="end" className="py-1.5 px-1.5 font-mono tabular-nums">
                        {empty ? dash : `${(stat?.winRate ?? 0).toFixed(1)}%`}
                      </TableCell>
                      <TableCell
                        align="end"
                        className={cn(
                          "py-1.5 px-1.5 font-mono tabular-nums",
                          empty ? "text-muted-foreground" : exp > 0 ? "text-bull" : exp < 0 ? "text-bear" : "text-foreground",
                        )}
                      >
                        {empty ? dash : formatSignedR(exp)}
                      </TableCell>
                      <TableCell
                        align="end"
                        className={cn(
                          "py-1.5 px-1.5 font-mono tabular-nums font-semibold",
                          empty ? "text-muted-foreground" : netR > 0 ? "text-bull" : netR < 0 ? "text-bear" : "text-foreground",
                        )}
                      >
                        {empty ? dash : formatSignedR(netR)}
                      </TableCell>
                      <TableCell align="end" className="py-1.5 px-1.5 font-mono tabular-nums">
                        {empty ? dash : (stat?.profitFactor ?? 0).toFixed(2)}
                      </TableCell>
                      <TableCell align="end" className="py-1.5 px-1.5 font-mono text-[11px] tabular-nums whitespace-nowrap">
                        {empty ? (
                          dash
                        ) : (
                          <>
                            <span className="text-bull">+{(stat?.avgMfeR ?? 0).toFixed(1)}</span>
                            <span className="text-muted-foreground mx-0.5">/</span>
                            <span className="text-bear">-{(stat?.avgMaeR ?? 0).toFixed(1)}</span>
                          </>
                        )}
                      </TableCell>
                      <TableCell align="end" className="py-1.5 pl-1.5 font-mono text-muted-foreground tabular-nums">
                        {empty ? dash : `${stat?.avgHoldBars ?? 0}b`}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card.Content>
        </Card>

        {/* Bottom-Left: BUY vs SELL Direction Split */}
        <Card
          size="sm"
          as="section"
          className="min-w-0 overflow-hidden lg:flex-1 lg:min-h-0 flex flex-col rounded-2xl shadow-none"
        >
          <Card.Header className="py-1.5 px-3 shrink-0 flex items-center justify-between gap-2 border-b border-border/50">
            <Card.Title as="h2" className="text-xs font-semibold">
              {isVi ? "Phân tách hướng giao dịch (BUY vs SELL)" : "Direction Attribution (BUY vs SELL)"}
            </Card.Title>
            <Card.Action className="text-[11px] text-muted-foreground">
              {isVi ? "Bấm để xem lệnh" : "Click to inspect trades"}
            </Card.Action>
          </Card.Header>
          <Card.Content className="min-w-0 flex-1 min-h-0 p-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5 overflow-hidden">
            {analytics.directionBreakdown.map((row) => {
              const isBuy = row.direction === "buy";
              const empty = row.tradesCount === 0;
              return (
                <button
                  key={row.direction}
                  type="button"
                  disabled={empty}
                  onClick={() => onDrillDirection(row.direction)}
                  className={cn(
                    "rounded-xl border border-border/70 bg-muted/15 p-3 text-left flex flex-col justify-between gap-2 font-mono tabular-nums transition-colors min-w-0",
                    !empty && "hover:border-primary/50 hover:bg-muted/30 cursor-pointer",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant={isBuy ? "success" : "destructive"} size="sm" className="px-2">
                        {row.direction.toUpperCase()}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {row.winCount}/{row.tradesCount} {isVi ? "thắng" : "wins"}
                      </span>
                    </div>
                    <span
                      className={cn(
                        "text-base font-bold",
                        empty
                          ? "text-muted-foreground"
                          : row.totalPnlR > 0
                            ? "text-bull"
                            : row.totalPnlR < 0
                              ? "text-bear"
                              : "text-foreground",
                      )}
                    >
                      {empty ? "—" : formatSignedR(row.totalPnlR)}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 text-xs">
                    <div className="rounded-lg bg-card/80 px-2 py-1.5">
                      <div className="text-[10px] text-muted-foreground uppercase">WR</div>
                      <div className="font-semibold text-foreground">
                        {empty ? "—" : `${row.winRatePct.toFixed(1)}%`}
                      </div>
                    </div>
                    <div className="rounded-lg bg-card/80 px-2 py-1.5">
                      <div className="text-[10px] text-muted-foreground uppercase">E(R)</div>
                      <div
                        className={cn(
                          "font-semibold",
                          empty
                            ? "text-muted-foreground"
                            : row.expectancyR > 0
                              ? "text-bull"
                              : row.expectancyR < 0
                                ? "text-bear"
                                : "text-foreground",
                        )}
                      >
                        {empty ? "—" : formatSignedR(row.expectancyR)}
                      </div>
                    </div>
                    <div className="rounded-lg bg-card/80 px-2 py-1.5">
                      <div className="text-[10px] text-muted-foreground uppercase">PF</div>
                      <div className="font-semibold text-foreground">
                        {empty ? "—" : row.profitFactor.toFixed(2)}
                      </div>
                    </div>
                  </div>

                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted/60">
                    <div
                      className={cn("h-full rounded-full", isBuy ? "bg-bull" : "bg-bear")}
                      style={{ width: `${Math.min(100, Math.max(0, row.winRatePct))}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </Card.Content>
        </Card>
      </div>

      {/* Right Column: Session Attribution + R-Distribution Histogram */}
      <div className="flex flex-col gap-2 min-w-0 lg:h-full lg:min-h-0">
        <Card
          size="sm"
          as="section"
          className="min-w-0 overflow-hidden lg:flex-1 lg:min-h-0 flex flex-col rounded-2xl shadow-none"
        >
          <Card.Header className="py-2 px-3 shrink-0 flex items-center justify-between gap-2 border-b border-border/50">
            <Card.Title as="h2" className="text-xs font-semibold">
              {isVi ? "Hiệu suất theo phiên giao dịch (UTC)" : "Session / Killzone Attribution (UTC)"}
            </Card.Title>
            <Card.Action className="text-[11px] text-muted-foreground">
              {isVi ? "4 khung 24h" : "4 × 24h buckets"}
            </Card.Action>
          </Card.Header>
          <Card.Content className="min-w-0 flex-1 min-h-0 px-3 py-2.5 flex flex-col justify-between gap-2 overflow-hidden">
            {analytics.sessionBreakdown.map((row) => {
              const empty = row.tradesCount === 0;
              const barPct = empty
                ? 0
                : Math.max(6, Math.round((Math.abs(row.totalPnlR) / maxAbsSessionR) * 100));
              return (
                <div
                  key={row.session}
                  className="rounded-xl border border-border/60 bg-muted/15 px-3 py-2 space-y-1.5 font-mono tabular-nums"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-sans font-semibold text-foreground truncate">
                        {isVi ? row.labelVi : row.labelEn}
                      </span>
                      <span className="text-[10.5px] text-muted-foreground">{row.utcRange}</span>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="text-[11px] text-muted-foreground">
                        {row.winCount}/{row.tradesCount} · {empty ? "—" : `${row.winRatePct.toFixed(0)}%`}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        E {empty ? "—" : formatSignedR(row.expectancyR)}
                      </span>
                      <span
                        className={cn(
                          "font-bold min-w-[3.8rem] text-right",
                          empty
                            ? "text-muted-foreground"
                            : row.totalPnlR > 0
                              ? "text-bull"
                              : row.totalPnlR < 0
                                ? "text-bear"
                                : "text-foreground",
                        )}
                      >
                        {empty ? "—" : formatSignedR(row.totalPnlR)}
                      </span>
                    </div>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted/60">
                    {!empty ? (
                      <div
                        className={cn("h-full rounded-full", row.totalPnlR >= 0 ? "bg-bull" : "bg-bear")}
                        style={{ width: `${barPct}%` }}
                      />
                    ) : null}
                  </div>
                </div>
              );
            })}
          </Card.Content>
        </Card>

        <Card
          size="sm"
          as="section"
          className="min-w-0 overflow-hidden lg:flex-1 lg:min-h-0 flex flex-col rounded-2xl shadow-none"
        >
          <Card.Header className="py-2 px-3 shrink-0 flex items-center justify-between gap-2 border-b border-border/50">
            <Card.Title as="h2" className="text-xs font-semibold">
              {isVi ? "Phân bổ kết quả theo bội số R" : "R-Multiple Outcome Distribution"}
            </Card.Title>
            <Card.Action className="font-mono text-[11px] text-muted-foreground">
              Avg W +{analytics.avgWinR.toFixed(2)}R / L -{analytics.avgLossR.toFixed(2)}R
            </Card.Action>
          </Card.Header>
          <Card.Content className="min-w-0 flex-1 min-h-0 px-3 py-2.5 flex flex-col justify-between gap-2 overflow-hidden">
            {analytics.rDistribution.map((bucket) => {
              const barPct =
                bucket.count > 0 ? Math.max(5, Math.round((bucket.count / maxBucketCount) * 100)) : 0;
              const barTone =
                bucket.tone === "destructive"
                  ? "bg-bear"
                  : bucket.tone === "warning"
                    ? "bg-warn"
                    : bucket.tone === "primary"
                      ? "bg-primary"
                      : "bg-bull";
              return (
                <div
                  key={bucket.id}
                  className="grid grid-cols-[6.2rem_minmax(0,1fr)_4.5rem] items-center gap-2 font-mono text-xs tabular-nums"
                >
                  <span className="truncate text-muted-foreground">{bucket.label}</span>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted/50">
                    {bucket.count > 0 ? (
                      <div className={cn("h-full rounded-full", barTone)} style={{ width: `${barPct}%` }} />
                    ) : null}
                  </div>
                  <span className="text-right text-foreground font-medium">
                    {bucket.count}{" "}
                    <span className="text-muted-foreground text-[11px]">({bucket.sharePct.toFixed(0)}%)</span>
                  </span>
                </div>
              );
            })}
          </Card.Content>
        </Card>
      </div>
    </div>
  );
}

/**
 * Sub-page 3: Dedicated Zero-Scroll Statistical Accuracy & Realism Audit View
 */
export function AuditAccuracySubpage({
  audit,
  analytics,
  decimals,
  riskPercent,
  isVi,
}: {
  audit: PlaybookAuditStageDetail;
  analytics: PlaybookAuditAnalytics;
  decimals: number;
  riskPercent: number;
  isVi: boolean;
}) {
  const acc = analytics.accuracy;
  const verdict = accuracyVerdictMeta(acc.verdict, isVi);
  const ob = audit.outcomeBreakdown;
  const ciLow = Math.max(0, Math.min(100, acc.wilsonCi95.lowerPct));
  const ciHigh = Math.max(ciLow, Math.min(100, acc.wilsonCi95.upperPct));
  const wrPos = Math.max(0, Math.min(100, audit.winRatePct));
  const bePos = Math.max(0, Math.min(100, analytics.breakevenWinRatePct));
  const samplePct = Math.min(100, Math.round((audit.totalTrades / acc.sampleTarget) * 100));

  return (
    <div
      data-testid="audit-subpage-accuracy"
      className="grid grid-cols-1 gap-2 min-w-0 lg:flex-1 lg:min-h-0 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]"
    >
      {/* Left Column: Statistical Confidence + Excursion Diagnostics */}
      <div className="flex flex-col gap-2 min-w-0 lg:h-full lg:min-h-0">
        <Card
          size="sm"
          as="section"
          className="min-w-0 overflow-hidden lg:flex-[1.2] lg:min-h-0 flex flex-col rounded-2xl shadow-none"
        >
          <Card.Header className="py-2 px-3 shrink-0 flex items-center justify-between gap-2 border-b border-border/50">
            <Card.Title as="h2" className="text-xs font-semibold inline-flex items-center gap-1.5">
              {acc.verdict === "high" ? (
                <ShieldCheckIcon className="size-3.5 text-bull shrink-0" aria-hidden="true" />
              ) : (
                <ShieldAlertIcon className="size-3.5 text-warn shrink-0" aria-hidden="true" />
              )}
              {isVi ? "Đánh giá tính chính xác & Ý nghĩa thống kê" : "Statistical Accuracy & Edge Significance"}
            </Card.Title>
            <Badge variant={verdict.variant} size="sm" className="text-[11px] font-medium">
              {verdict.label}
            </Badge>
          </Card.Header>
          <Card.Content className="min-w-0 flex-1 min-h-0 p-3 flex flex-col justify-between gap-3 overflow-hidden">
            {/* Wilson 95% CI vs Breakeven WR Visual Ruler */}
            <div className="rounded-xl border border-border/70 bg-muted/15 p-3 space-y-2 tabular-nums">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-muted-foreground">
                  {isVi ? "Khoảng tin cậy WR (95% Wilson CI):" : "Win Rate 95% Wilson CI:"}{" "}
                  <strong className="font-mono text-foreground">
                    {ciLow.toFixed(1)}% – {ciHigh.toFixed(1)}%
                  </strong>{" "}
                  <span className="font-mono text-muted-foreground">(±{acc.wilsonCi95.halfWidthPct.toFixed(1)}%)</span>
                </span>
                <span>
                  {isVi ? "WR hòa vốn:" : "Breakeven WR:"}{" "}
                  <strong className="font-mono text-warn">{analytics.breakevenWinRatePct.toFixed(1)}%</strong>
                </span>
              </div>
              <div className="relative h-3 w-full rounded-full bg-muted/60 overflow-hidden">
                {audit.totalTrades > 0 ? (
                  <div
                    className="absolute top-0 bottom-0 rounded-full bg-primary/45"
                    style={{ left: `${ciLow}%`, width: `${Math.max(2, ciHigh - ciLow)}%` }}
                  />
                ) : null}
                <span
                  className="absolute top-0 bottom-0 w-0.5 bg-warn z-10"
                  style={{ left: `${bePos}%` }}
                />
                {audit.totalTrades > 0 ? (
                  <span
                    className="absolute top-0 bottom-0 w-1.5 rounded-full bg-bull z-20"
                    style={{ left: `calc(${wrPos}% - 3px)` }}
                  />
                ) : null}
              </div>
              <div className="flex items-center justify-between text-[10.5px] text-muted-foreground">
                <span>0%</span>
                <span>
                  {isVi ? "Thực tế" : "Observed"} <strong className="text-bull">{audit.winRatePct.toFixed(1)}%</strong> ·{" "}
                  {isVi ? "Biên an toàn" : "Edge margin"}{" "}
                  <strong className={analytics.edgeOverBreakevenPct >= 0 ? "text-bull" : "text-bear"}>
                    {analytics.edgeOverBreakevenPct >= 0 ? "+" : ""}
                    {analytics.edgeOverBreakevenPct.toFixed(1)}%
                  </strong>
                </span>
                <span>100%</span>
              </div>
            </div>

            {/* 6 Quant Quality Metrics */}
            <div className="grid grid-cols-3 gap-2 font-mono tabular-nums">
              <div className="rounded-xl border border-border/60 bg-muted/15 px-2.5 py-2">
                <div className="text-[10px] uppercase text-muted-foreground">t-Statistic</div>
                <div className="text-sm font-bold text-foreground">{acc.tStat.toFixed(2)}</div>
                <div className="text-[10.5px] text-muted-foreground">H₀: E(R) ≤ 0</div>
              </div>
              <div className="rounded-xl border border-border/60 bg-muted/15 px-2.5 py-2">
                <div className="text-[10px] uppercase text-muted-foreground">p-Value</div>
                <div className={cn("text-sm font-bold", acc.pValue < 0.05 ? "text-bull" : "text-warn")}>
                  {acc.pValue.toFixed(3)}
                </div>
                <div className="text-[10.5px] text-muted-foreground">
                  {acc.pValue < 0.05 ? (isVi ? "Đạt p < 0.05" : "Significant") : (isVi ? "Cần thêm mẫu" : "Needs N")}
                </div>
              </div>
              <div className="rounded-xl border border-border/60 bg-muted/15 px-2.5 py-2">
                <div className="text-[10px] uppercase text-muted-foreground">SQN</div>
                <div className="text-sm font-bold text-foreground">{analytics.sqn.toFixed(2)}</div>
                <div className="text-[10.5px] text-muted-foreground">{sqnGradeLabel(analytics.sqnGrade, isVi)}</div>
              </div>
              <div className="rounded-xl border border-border/60 bg-muted/15 px-2.5 py-2">
                <div className="text-[10px] uppercase text-muted-foreground">Sharpe (R)</div>
                <div className="text-sm font-bold text-foreground">{analytics.sharpeR.toFixed(2)}</div>
                <div className="text-[10.5px] text-muted-foreground">Sortino {analytics.sortinoR.toFixed(2)}</div>
              </div>
              <div className="rounded-xl border border-border/60 bg-muted/15 px-2.5 py-2">
                <div className="text-[10px] uppercase text-muted-foreground">{isVi ? "Phục hồi" : "Recovery"}</div>
                <div className="text-sm font-bold text-foreground">{analytics.recoveryFactor.toFixed(2)}x</div>
                <div className="text-[10.5px] text-muted-foreground">DD Dur {analytics.maxDrawdownDurationTrades} tr</div>
              </div>
              <div className="rounded-xl border border-border/60 bg-muted/15 px-2.5 py-2">
                <div className="text-[10px] uppercase text-muted-foreground">{isVi ? "Mẫu kiểm chứng" : "Sample"}</div>
                <div className="text-sm font-bold text-foreground">
                  {audit.totalTrades}/{acc.sampleTarget}
                </div>
                <div className="text-[10.5px] text-muted-foreground">{samplePct}% {isVi ? "mục tiêu" : "target"}</div>
              </div>
            </div>
          </Card.Content>
        </Card>

        {/* Bottom-Left: Excursion & Stop Quality Diagnostics (Untruncated!) */}
        <Card
          size="sm"
          as="section"
          className="min-w-0 overflow-hidden lg:flex-[0.8] lg:min-h-0 flex flex-col rounded-2xl shadow-none"
        >
          <Card.Header className="py-1.5 px-3 shrink-0 flex items-center justify-between gap-2 border-b border-border/50">
            <Card.Title as="h2" className="text-xs font-semibold">
              {isVi ? "Chẩn đoán Stop Loss & Target (MAE / MFE)" : "Stop & Target Quality Diagnostic (MAE / MFE)"}
            </Card.Title>
            <Card.Action className="font-mono text-[11px] text-muted-foreground">
              {isVi ? "Hấp thụ" : "Capture"} {analytics.winnerCaptureEfficiencyPct.toFixed(0)}%
            </Card.Action>
          </Card.Header>
          <Card.Content className="min-w-0 flex-1 min-h-0 p-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5 overflow-hidden">
            <div className="rounded-xl border border-border/60 bg-muted/15 p-2.5 flex flex-col justify-between gap-1.5">
              <div className="flex items-baseline justify-between font-mono tabular-nums">
                <span className="text-[10.5px] uppercase text-muted-foreground">MAE (All / Win)</span>
                <span className="text-sm font-bold text-bear">
                  -{analytics.avgMaeR.toFixed(2)}R / -{analytics.avgWinnerMaeR.toFixed(2)}R
                </span>
              </div>
              <p className="text-xs text-muted-foreground leading-snug">
                {isVi ? audit.maeDiagnosticVi : audit.maeDiagnosticEn}
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-muted/15 p-2.5 flex flex-col justify-between gap-1.5">
              <div className="flex items-baseline justify-between font-mono tabular-nums">
                <span className="text-[10.5px] uppercase text-muted-foreground">MFE (All / Loss)</span>
                <span className="text-sm font-bold text-bull">
                  +{analytics.avgMfeR.toFixed(2)}R / +{analytics.avgLoserMfeR.toFixed(2)}R
                </span>
              </div>
              <p className="text-xs text-muted-foreground leading-snug">
                {isVi ? audit.mfeDiagnosticVi : audit.mfeDiagnosticEn}
              </p>
            </div>
          </Card.Content>
        </Card>
      </div>

      {/* Right Column: Full Integrity Checks + Adaptive Risk / Cost Disclosure */}
      <div className="flex flex-col gap-2 min-w-0 lg:h-full lg:min-h-0">
        <Card
          size="sm"
          as="section"
          className="min-w-0 overflow-hidden lg:flex-[1.35] lg:min-h-0 flex flex-col rounded-2xl shadow-none"
        >
          <Card.Header className="py-2 px-3 shrink-0 flex items-center justify-between gap-2 border-b border-border/50">
            <Card.Title as="h2" className="text-xs font-semibold">
              {isVi ? "Kiểm định tính trung thực mô phỏng" : "Simulation Realism & Integrity Checks"}
            </Card.Title>
            <Card.Action className="font-mono text-[11px] text-muted-foreground">
              {acc.checks.filter((c) => c.status === "pass").length}/{acc.checks.length} PASS
            </Card.Action>
          </Card.Header>
          <Card.Content className="min-w-0 flex-1 min-h-0 p-3 flex flex-col justify-between gap-2 overflow-hidden">
            {acc.checks.map((chk) => (
              <div
                key={chk.id}
                className="rounded-xl border border-border/60 bg-muted/15 px-3 py-2 flex items-start gap-2.5"
              >
                {chk.status === "pass" ? (
                  <CheckCircle2Icon className="size-4 text-bull shrink-0 mt-0.5" aria-hidden="true" />
                ) : chk.status === "warn" ? (
                  <AlertTriangleIcon className="size-4 text-warn shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <XCircleIcon className="size-4 text-bear shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <div className="min-w-0 space-y-0.5">
                  <div className="text-xs font-semibold text-foreground">
                    {isVi ? chk.labelVi : chk.labelEn}
                  </div>
                  <p className="text-[11.5px] text-muted-foreground leading-snug">
                    {isVi ? chk.detailVi : chk.detailEn}
                  </p>
                </div>
              </div>
            ))}
          </Card.Content>
        </Card>

        <Card
          size="sm"
          as="section"
          className="min-w-0 overflow-hidden lg:flex-[0.65] lg:min-h-0 flex flex-col rounded-2xl shadow-none"
        >
          <Card.Header className="py-1.5 px-3 shrink-0 border-b border-border/50">
            <Card.Title as="h2" className="text-xs font-semibold">
              {isVi ? "Tham số rủi ro & Thực thi thực tế" : "Actual Risk & Execution Profile"}
            </Card.Title>
          </Card.Header>
          <Card.Content className="min-w-0 flex-1 min-h-0 p-3 grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono tabular-nums overflow-hidden">
            <div className="rounded-xl border border-border/60 bg-muted/15 px-2.5 py-1.5 flex flex-col justify-center">
              <div className="text-[10px] uppercase text-muted-foreground">{isVi ? "SL TB" : "Avg SL"}</div>
              <div className="text-xs font-bold text-foreground">
                {formatPlaybookPrice(analytics.avgStopDistance, decimals)}
              </div>
            </div>
            <div className="rounded-xl border border-border/60 bg-muted/15 px-2.5 py-1.5 flex flex-col justify-center">
              <div className="text-[10px] uppercase text-muted-foreground">{isVi ? "TP1 TB" : "Avg TP1"}</div>
              <div className="text-xs font-bold text-bull">
                {formatPlaybookPrice(analytics.avgTp1Distance, decimals)}
              </div>
            </div>
            <div className="rounded-xl border border-border/60 bg-muted/15 px-2.5 py-1.5 flex flex-col justify-center">
              <div className="text-[10px] uppercase text-muted-foreground">{isVi ? "Rủi ro/Lệnh" : "Risk/Trade"}</div>
              <div className="text-xs font-bold text-foreground">{riskPercent}% equity</div>
            </div>
            <div className="rounded-xl border border-border/60 bg-muted/15 px-2.5 py-1.5 flex flex-col justify-center">
              <div className="text-[10px] uppercase text-muted-foreground">{isVi ? "Khớp lệnh" : "Fill Rate"}</div>
              <div className="text-xs font-bold text-primary">
                {(ob?.fillRatePct ?? 0).toFixed(1)}%
              </div>
            </div>
          </Card.Content>
        </Card>
      </div>
    </div>
  );
}

/**
 * Compact zero-scroll pagination controls for Trade Proof and Live Signals ledgers.
 */
export function LedgerPaginationBar({
  page,
  totalPages,
  startItem,
  endItem,
  totalItems,
  onPageChange,
  isVi,
  summaryNode,
}: {
  page: number;
  totalPages: number;
  startItem: number;
  endItem: number;
  totalItems: number;
  onPageChange: (nextPage: number) => void;
  isVi: boolean;
  summaryNode?: React.ReactNode;
}) {
  return (
    <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/20 px-2.5 py-1 font-mono text-[11px] tabular-nums">
      <div className="flex flex-wrap items-center gap-2 min-w-0 text-muted-foreground">
        <span>
          {totalItems === 0
            ? "0"
            : `${startItem}–${endItem} / ${totalItems}`}
        </span>
        {summaryNode ? <span className="text-border">·</span> : null}
        {summaryNode}
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <Button
          variant="outline"
          size="xs"
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
          aria-label={isVi ? "Trang trước" : "Previous page"}
          className="h-6 px-1.5 gap-0.5 text-[11px]"
        >
          <ChevronLeftIcon className="size-3" aria-hidden="true" />
          <span className="hidden sm:inline">{isVi ? "Trước" : "Prev"}</span>
        </Button>
        <span className="px-1.5 text-foreground font-semibold">
          {page} / {Math.max(1, totalPages)}
        </span>
        <Button
          variant="outline"
          size="xs"
          disabled={page >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          aria-label={isVi ? "Trang sau" : "Next page"}
          className="h-6 px-1.5 gap-0.5 text-[11px]"
        >
          <span className="hidden sm:inline">{isVi ? "Sau" : "Next"}</span>
          <ChevronRightIcon className="size-3" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
