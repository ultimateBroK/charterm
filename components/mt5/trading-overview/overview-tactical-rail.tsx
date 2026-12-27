"use client";

import React, { useMemo } from "react";
import {
  ActivityIcon,
  LayersIcon,
  ScaleIcon,
  ShieldAlertIcon,
} from "lucide-react";
import type { Mt5Position } from "@/lib/mt5/types";
import type { BehavioralAuditReport } from "@/lib/desk/behavioral-bias-engine";
import type { TradingOverviewData } from "@/lib/mt5/analytics-types";
import { resolveTopHabitInsight } from "@/components/portfolio/account-spine";
import { formatCurrency } from "@/lib/mt5/format";
import { summarizeVenueVolume } from "@/lib/propr/volume-unit";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/panelui/badge";
import { Frame } from "@/components/panelui/frame";
import { FROSTED_PANEL_SUBCARD } from "@/components/panelui/frosted-surface";
import { Progress, type ProgressColor } from "@/components/panelui/progress";

export interface OverviewTacticalRailProps {
  positions: Mt5Position[];
  biasReport: BehavioralAuditReport;
  overview: TradingOverviewData;
  isVi: boolean;
  isPropr?: boolean;
  onNavigateTab?: (tab: "positions" | "history" | "rules") => void;
  onOpenShadow?: () => void;
  className?: string;
}

const SESSION_META: Record<string, { code: string; color: ProgressColor }> = {
  London: { code: "LDN", color: "success" },
  "New York": { code: "NYC", color: "warning" },
  Asia: { code: "ASIA", color: "info" },
  Outside: { code: "OTH", color: "muted" },
};

function getLiveSessionKey(utcHour: number): "Asia" | "London" | "New York" | "Outside" {
  if (utcHour < 7) return "Asia";
  if (utcHour < 13) return "London";
  if (utcHour < 22) return "New York";
  return "Outside";
}

function formatSignedUsd(v: number): string {
  const sign = v > 0.005 ? "+" : v < -0.005 ? "-" : "";
  return `${sign}$${Math.abs(v).toFixed(Math.abs(v) >= 100 ? 0 : 1)}`;
}

function formatProfitFactor(
  pf: number | undefined,
  trades: number,
  wins: number,
  losses: number,
): string {
  if (trades <= 0) return "—";
  if ((losses === 0 && wins > 0) || (pf ?? 0) >= 99) return "∞";
  return (pf ?? 0).toFixed(2);
}

export function OverviewTacticalRail({
  positions,
  biasReport,
  overview,
  isVi,
  isPropr = false,
  onNavigateTab,
  onOpenShadow,
  className,
}: OverviewTacticalRailProps) {
  const liveSessionName = getLiveSessionKey(new Date().getUTCHours());

  const sessionSummary = useMemo(() => {
    const ordered = [
      overview.sessions.london,
      overview.sessions.newYork,
      overview.sessions.asia,
      overview.sessions.outside,
    ];
    const totalTrades = ordered.reduce((acc, s) => acc + s.trades, 0);
    const totalAbsPnl = ordered.reduce((acc, s) => acc + Math.abs(s.netPnl ?? 0), 0);
    const positiveTraded = ordered.filter((s) => s.trades > 0 && (s.netPnl ?? 0) > 0);
    const bestSessionName =
      positiveTraded.length > 0
        ? [...positiveTraded].sort((a, b) => (b.netPnl ?? 0) - (a.netPnl ?? 0))[0]!.name
        : null;

    const items = ordered.map((s) => {
      const sharePct =
        totalAbsPnl > 0
          ? (Math.abs(s.netPnl ?? 0) / totalAbsPnl) * 100
          : totalTrades > 0
            ? (s.trades / totalTrades) * 100
            : 0;
      return { session: s, sharePct };
    });

    return { items, totalTrades, bestSessionName };
  }, [overview.sessions]);

  const openLotsTotal = useMemo(
    () => positions.reduce((sum, p) => sum + (Number(p.volume) || 0), 0),
    [positions],
  );
  const totalFloating = useMemo(
    () =>
      positions.reduce(
        (sum, p) => sum + (Number(p.profit) || 0) + (Number(p.swap) || 0) + (Number(p.commission) || 0),
        0,
      ),
    [positions],
  );

  const quant = overview.quantMetrics;
  const consistencyPct = quant?.consistencyBestDayPct ?? 0;
  const streakCount = quant?.currentStreakCount ?? 0;
  const streakType = quant?.currentStreakType ?? "flat";
  const recentForm = quant?.recentForm.slice(-6) ?? [];

  const totalBiasTrades = biasReport.summary.totalTrades;
  const disciplineScore = biasReport.biasMetrics.overallDisciplineScore;
  const shadowDelta = biasReport.summary.deltaTotalPnl;
  const topHabit = useMemo(
    () => resolveTopHabitInsight(biasReport, isVi),
    [biasReport, isVi],
  );

  const shareSegments = useMemo(() => {
    const active = sessionSummary.items.filter(({ sharePct }) => sharePct > 0);
    if (active.length === 0) return [{ value: 100, color: "muted" as const }];
    return active.map(({ session: s, sharePct }) => {
      const meta = SESSION_META[s.name] ?? { code: "SES", color: "muted" as const };
      return {
        value: sharePct,
        color: s.type === "LOSS" ? ("destructive" as const) : meta.color,
        label: `${meta.code} ${Math.round(sharePct)}%`,
      };
    });
  }, [sessionSummary.items]);

  return (
    <div className={cn("flex flex-col gap-3 min-w-0 lg:h-full lg:min-h-0 [&_[data-slot=frame-description]]:whitespace-normal! [&_[data-slot=frame-title]]:whitespace-normal!", className)}>
      {/* Panel 1: Session Edge — pure Frame + Frame.Row list */}
      <Frame className="shrink-0 flex flex-col">
        <Frame.Header>
          <Frame.Title>{isVi ? "Hiệu suất theo phiên" : "Session Edge"}</Frame.Title>
          <Frame.Action>
            <Badge variant="success" dot size="sm" className="font-mono">
              {liveSessionName === "Outside" && isVi ? "Ngoài phiên" : liveSessionName} Live
            </Badge>
          </Frame.Action>
        </Frame.Header>

        <Frame.Panel className="shrink-0">
          {sessionSummary.items.map(({ session: sess }) => {
            const meta = SESSION_META[sess.name] ?? { code: "SES", color: "muted" as const };
            const wins = sess.wins ?? Math.round((sess.trades * sess.winRate) / 100);
            const losses = sess.losses ?? Math.max(0, sess.trades - wins);
            const pfDisplay = formatProfitFactor(sess.profitFactor, sess.trades, wins, losses);
            const isLead = sess.name === sessionSummary.bestSessionName;
            const isLive = sess.name === liveSessionName;
            const netPnl = sess.netPnl ?? 0;

            return (
              <Frame.Row key={sess.name} className="py-1.5">
                <Frame.Media className={cn("size-8 rounded-lg font-mono text-micro font-semibold text-foreground", FROSTED_PANEL_SUBCARD)}>
                  {meta.code}
                </Frame.Media>

                <Frame.Content>
                  <Frame.Title as="p" className="flex items-center gap-1.5 text-caption">
                    <span className="truncate">{sess.name}</span>
                    {isLead && (
                      <Badge variant="info" size="sm" className="font-mono">
                        TOP
                      </Badge>
                    )}
                    {isLive && !isLead && (
                      <Badge variant="success" dot size="sm" className="font-mono">
                        LIVE
                      </Badge>
                    )}
                  </Frame.Title>
                  <Frame.Description className="text-micro font-mono tabular-nums whitespace-normal">
                    {sess.trades > 0
                      ? `${sess.trades}T · ${sess.winRate.toFixed(0)}% WR · PF ${pfDisplay} · ${sess.avgDuration || "—"}`
                      : isVi
                        ? "Chưa có lệnh trong phiên"
                        : "No trades in session"}
                  </Frame.Description>
                </Frame.Content>

                <Frame.Actions className="flex-col items-end gap-0.5 font-mono tabular-nums">
                  <span
                    className={cn(
                      "text-caption font-semibold leading-none",
                      sess.trades <= 0
                        ? "text-muted-foreground"
                        : netPnl > 0.005
                          ? "text-bull"
                          : netPnl < -0.005
                            ? "text-bear"
                            : "text-foreground",
                    )}
                  >
                    {sess.trades > 0 ? formatSignedUsd(netPnl) : "—"}
                  </span>
                  <span className="text-micro text-muted-foreground leading-none">
                    {sess.trades > 0
                      ? `${sess.profitPercent > 0 ? "+" : ""}${sess.profitPercent.toFixed(2)}%`
                      : "0.00%"}
                  </span>
                </Frame.Actions>
              </Frame.Row>
            );
          })}
        </Frame.Panel>

        <Frame.Footer className="flex-col items-stretch gap-1.5 border-t border-border/60 dark:border-white/[0.075] py-2.5">
          <Progress
            size="xs"
            aria-label={isVi ? "Tỷ trọng P&L theo phiên" : "Session P&L share"}
            segments={shareSegments}
          />
          <div className="flex items-center justify-between gap-2 text-micro font-mono tabular-nums text-muted-foreground">
            {sessionSummary.items.map(({ session: s, sharePct }) => {
              const meta = SESSION_META[s.name] ?? { code: "SES", color: "muted" as const };
              const shareText =
                sharePct > 0 && sharePct < 1 ? "<1%" : `${Math.round(sharePct)}%`;
              return (
                <span key={s.name} className="truncate">
                  <span className="text-foreground/80 font-medium">{meta.code}</span>{" "}
                  {shareText}
                </span>
              );
            })}
          </div>
        </Frame.Footer>
      </Frame>

      {/* Panel 2: Live Guard & Form — actionable Frame.Row navigation */}
      <Frame className="flex-1 flex flex-col justify-between min-h-0 overflow-y-auto scrollbar-thin">
        <Frame.Header>
          <Frame.Title>{isVi ? "Giám sát & Kỷ luật" : "Live Guard & Form"}</Frame.Title>
          <Frame.Action className="font-mono text-micro tabular-nums">
            {quant
              ? `${quant.tradesToday} ${isVi ? "hôm nay" : "today"} · ${quant.avgTradesPerDay.toFixed(1)}/d`
              : "—"}
          </Frame.Action>
        </Frame.Header>

        <Frame.Panel className="flex-1">
          {/* Row 1: Open Positions */}
          <Frame.Row
            chevron
            onClick={onNavigateTab ? () => onNavigateTab("positions") : undefined}
            className="py-2"
          >
            <Frame.Media className={cn("max-sm:hidden size-8 rounded-lg text-muted-foreground", FROSTED_PANEL_SUBCARD)}>
              <LayersIcon className="size-4" />
            </Frame.Media>
            <Frame.Content>
              <Frame.Title as="p" className="text-caption">
                {isVi ? "Vị thế đang mở" : "Open Positions"}
              </Frame.Title>
              <Frame.Description className="text-micro font-mono tabular-nums whitespace-normal">
                {positions.length > 0
                  ? `${positions.length} ${isVi ? "lệnh mở" : "active"} · ${summarizeVenueVolume(positions, isPropr, "lots").formatted}`
                  : isVi
                    ? "Không có vị thế mở"
                    : "No open exposure"}
              </Frame.Description>
            </Frame.Content>
            <Frame.Actions>
              {positions.length > 0 ? (
                <Badge
                  variant={totalFloating >= 0 ? "success" : "destructive"}
                  size="sm"
                  className="font-mono"
                >
                  {formatCurrency(totalFloating, { showSign: true, currencySymbol: "$" })}
                </Badge>
              ) : (
                <span className="font-mono text-caption text-muted-foreground tabular-nums">
                  0
                </span>
              )}
            </Frame.Actions>
          </Frame.Row>

          {/* Row 2: Recent Form */}
          <Frame.Row
            chevron
            onClick={onNavigateTab ? () => onNavigateTab("history") : undefined}
            className="py-2"
          >
            <Frame.Media className={cn("max-sm:hidden size-8 rounded-lg text-muted-foreground", FROSTED_PANEL_SUBCARD)}>
              <ActivityIcon className="size-4" />
            </Frame.Media>
            <Frame.Content>
              <Frame.Title as="p" className="text-caption">
                {isVi ? "Phong độ gần đây" : "Recent Form"}
              </Frame.Title>
              <Frame.Description className="flex items-center gap-1.5 text-micro font-mono">
                {recentForm.length > 0 ? (
                  <span className="inline-flex items-center gap-1" aria-label={recentForm.join(" ")}>
                    {recentForm.map((item, idx) => (
                      <span
                        key={idx}
                        className={cn(
                          "font-semibold",
                          item === "W"
                            ? "text-bull"
                            : item === "L"
                              ? "text-bear"
                              : "text-muted-foreground",
                        )}
                      >
                        {item === "W" ? "W" : item === "L" ? "L" : "·"}
                      </span>
                    ))}
                  </span>
                ) : (
                  <span>{isVi ? "Chưa có lệnh" : "No closed trades"}</span>
                )}
              </Frame.Description>
            </Frame.Content>
            <Frame.Actions>
              <Badge
                variant={
                  streakCount >= 3 && streakType === "loss"
                    ? "destructive"
                    : streakCount >= 2 && streakType === "win"
                      ? "success"
                      : "secondary"
                }
                size="sm"
                className="font-mono"
              >
                {streakCount > 0 && streakType !== "flat"
                  ? `${streakCount}${streakType === "win" ? "W" : "L"}`
                  : "—"}
              </Badge>
            </Frame.Actions>
          </Frame.Row>

          {/* Row 3: Prop Consistency */}
          <Frame.Row
            chevron
            onClick={onNavigateTab ? () => onNavigateTab("rules") : undefined}
            className="py-2"
          >
            <Frame.Media className={cn("max-sm:hidden size-8 rounded-lg text-muted-foreground", FROSTED_PANEL_SUBCARD)}>
              <ShieldAlertIcon className="size-4" />
            </Frame.Media>
            <Frame.Content>
              <Frame.Title as="p" className="text-caption">
                {isVi ? "Nhất quán quỹ Prop" : "Prop Consistency"}
              </Frame.Title>
              <Frame.Description className="text-micro">
                {isVi ? "Ngày lãi cao nhất / ngưỡng 30%" : "Best day share vs 30% limit"}
              </Frame.Description>
            </Frame.Content>
            <Frame.Actions>
              <Badge
                variant={
                  consistencyPct > 30
                    ? "warning"
                    : consistencyPct > 0
                      ? "success"
                      : "secondary"
                }
                size="sm"
                className="font-mono"
                title={
                  consistencyPct > 100
                    ? isVi
                      ? `Ngày lãi cao nhất vượt tổng lãi ròng (${consistencyPct.toFixed(1)}%)`
                      : `Best day exceeds net profit (${consistencyPct.toFixed(1)}%)`
                    : undefined
                }
              >
                {consistencyPct > 100 ? ">100%" : `${consistencyPct.toFixed(1)}%`}
              </Badge>
            </Frame.Actions>
          </Frame.Row>

          {/* Row 4: Behavioral Discipline */}
          <Frame.Row
            chevron
            onClick={onOpenShadow}
            className="py-2"
          >
            <Frame.Media className={cn("max-sm:hidden size-8 rounded-lg text-muted-foreground", FROSTED_PANEL_SUBCARD)}>
              <ScaleIcon className="size-4" />
            </Frame.Media>
            <Frame.Content>
              <Frame.Title as="p" className="text-caption">
                {isVi ? "Kỷ luật hành vi" : "Behavioral Discipline"}
              </Frame.Title>
              <Frame.Description className="text-micro whitespace-normal">
                {topHabit.label}
              </Frame.Description>
            </Frame.Content>
            <Frame.Actions className="flex-col items-end gap-0.5">
              <span className="font-mono text-caption font-semibold text-foreground leading-none">
                {totalBiasTrades > 0 ? `${disciplineScore}/100` : "—"}
              </span>
              {totalBiasTrades > 0 && Math.abs(shadowDelta) >= 1 && (
                <Badge
                  variant={shadowDelta > 0 ? "warning" : "success"}
                  size="sm"
                  className="font-mono"
                >
                  {isVi ? "Lệch" : "Shadow"} {formatSignedUsd(shadowDelta)}
                </Badge>
              )}
            </Frame.Actions>
          </Frame.Row>
        </Frame.Panel>
      </Frame>
    </div>
  );
}
