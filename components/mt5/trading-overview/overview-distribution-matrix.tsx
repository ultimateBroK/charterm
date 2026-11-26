"use client";

import React, { useMemo, useRef, useState } from "react";
import { ClockIcon, ShieldCheckIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/panelui/badge";
import { BarChart } from "@/components/panelui/bar-chart";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Frame } from "@/components/panelui/frame";
import { Progress } from "@/components/panelui/progress";
import type { TradingOverviewData } from "@/lib/mt5/analytics";

export interface OverviewDistributionMatrixProps {
  data: TradingOverviewData;
  isVi: boolean;
  className?: string;
}

type WeeklyMode = "count" | "pnl" | "expectancy";

function formatSignedUsd(v: number): string {
  const sign = v > 0.005 ? "+" : v < -0.005 ? "-" : "";
  return `${sign}$${Math.abs(v).toFixed(Math.abs(v) >= 100 ? 0 : 1)}`;
}

const formatWeeklyAxisUsd = (val: number) =>
  val < 0 ? `-$${Math.abs(val).toFixed(0)}` : `$${val.toFixed(0)}`;

const formatWeeklyTooltipUsd = (v: number) =>
  v < 0 ? `-$${Math.abs(v).toFixed(2)}` : `+$${v.toFixed(2)}`;

function getLiveSessionKey(utcHour: number): "Asia" | "London" | "New York" | "Outside" {
  if (utcHour < 7) return "Asia";
  if (utcHour < 13) return "London";
  if (utcHour < 22) return "New York";
  return "Outside";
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

const SESSION_META: Record<
  string,
  { code: string; dotClass: string; chipClass: string }
> = {
  London: {
    code: "LDN",
    dotClass: "bg-bull",
    chipClass: "bg-bull/12 text-bull border-bull/25",
  },
  "New York": {
    code: "NYC",
    dotClass: "bg-warn",
    chipClass: "bg-warn/12 text-warn border-warn/25",
  },
  Asia: {
    code: "ASIA",
    dotClass: "bg-info",
    chipClass: "bg-info/12 text-info border-info/25",
  },
  Outside: {
    code: "OTH",
    dotClass: "bg-muted-foreground/60",
    chipClass: "bg-muted/60 text-muted-foreground border-border/70",
  },
};

const FALLBACK_SESSION_META = {
  code: "SES",
  dotClass: "bg-muted-foreground/60",
  chipClass: "bg-muted/60 text-muted-foreground border-border/70",
};

export const OverviewDistributionMatrix: React.FC<
  OverviewDistributionMatrixProps
> = ({ data, isVi, className }) => {
  const [weeklyMode, setWeeklyMode] = useState<WeeklyMode>("count");

  const activeWeekdays = useMemo(() => {
    const all = data.weeklyDistribution ?? [];
    const hasWeekendTrades = all.some(
      (r) => (r.day === "Sunday" || r.day === "Saturday") && r.wins + r.losses + r.be > 0,
    );
    return hasWeekendTrades ? all : all.filter((r) => r.day !== "Sunday" && r.day !== "Saturday");
  }, [data.weeklyDistribution]);

  const rawWeeklyRows = useMemo(() => {
    return activeWeekdays.map((row) => {
      const trades = row.trades ?? row.wins + row.losses + row.be;
      const pnl = row.pnl ?? 0;
      const exp = row.expectancy ?? (trades > 0 ? pnl / trades : 0);
      const metricVal = weeklyMode === "pnl" ? pnl : exp;
      return {
        day: row.day.slice(0, 3),
        fullDay: row.day,
        wins: row.wins,
        losses: row.losses,
        posPnl: metricVal > 0 ? Number(metricVal.toFixed(2)) : 0,
        negPnl: metricVal < 0 ? Number(metricVal.toFixed(2)) : 0,
        pnl,
        trades,
        winRate: row.winRate ?? (trades > 0 ? (row.wins / trades) * 100 : 0),
        expectancy: exp,
      };
    });
  }, [activeWeekdays, weeklyMode]);

  const weeklyRowsSig = useMemo(() => JSON.stringify(rawWeeklyRows), [rawWeeklyRows]);
  const weeklyRowsCacheRef = useRef<{ sig: string; value: typeof rawWeeklyRows } | null>(null);
  const weeklyRows = useMemo(() => {
    if (weeklyRowsCacheRef.current && weeklyRowsCacheRef.current.sig === weeklyRowsSig) {
      return weeklyRowsCacheRef.current.value;
    }
    weeklyRowsCacheRef.current = { sig: weeklyRowsSig, value: rawWeeklyRows };
    return rawWeeklyRows;
  }, [weeklyRowsSig, rawWeeklyRows]);

  const bestWeekdayKey = useMemo(() => {
    const traded = weeklyRows.filter((r) => r.trades > 0);
    if (!traded.length) return null;
    return [...traded].sort((a, b) => b.pnl - a.pnl)[0]?.day ?? null;
  }, [weeklyRows]);

  const worstWeekdayKey = useMemo(() => {
    const traded = weeklyRows.filter((r) => r.trades > 0);
    if (traded.length < 2) return null;
    const sorted = [...traded].sort((a, b) => a.pnl - b.pnl);
    return sorted[0]!.pnl < 0 ? sorted[0]!.day : null;
  }, [weeklyRows]);

  const hourlyEdge = useMemo(() => {
    return (
      data.hourlyEdge ??
      Array.from({ length: 24 }, (_, hour) => ({
        hour,
        label: `${String(hour).padStart(2, "0")}:00`,
        trades: 0,
        wins: 0,
        losses: 0,
        netPnl: 0,
        winRate: 0,
        expectancy: 0,
      }))
    );
  }, [data.hourlyEdge]);

  const hourlyExtremes = useMemo(() => {
    const active = hourlyEdge.filter((h) => h.trades > 0);
    const maxAbs = Math.max(1, ...hourlyEdge.map((h) => Math.abs(h.netPnl)));
    const best = active.length ? [...active].sort((a, b) => b.netPnl - a.netPnl)[0] : null;
    const worst = active.length > 1 ? [...active].sort((a, b) => a.netPnl - b.netPnl)[0] : null;
    return {
      maxAbs,
      best: best && best.netPnl > 0 ? best : null,
      worst: worst && worst.netPnl < 0 ? worst : null,
    };
  }, [hourlyEdge]);

  const liveSessionName = getLiveSessionKey(new Date().getUTCHours());
  const quant = data.quantMetrics;
  const consistencyPct = quant?.consistencyBestDayPct ?? 0;

  const sessionSummary = useMemo(() => {
    const ordered = [
      data.sessions.london,
      data.sessions.newYork,
      data.sessions.asia,
      data.sessions.outside,
    ];
    const totalTrades = ordered.reduce((acc, s) => acc + s.trades, 0);
    const totalNetPnl = ordered.reduce((acc, s) => acc + (s.netPnl ?? 0), 0);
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

    return {
      items,
      totalTrades,
      totalNetPnl,
      bestSessionName,
    };
  }, [data.sessions]);

  return (
    <div className={cn("grid grid-cols-1 xl:grid-cols-12 gap-2 items-stretch", className)}>
      {/* Left Column: Weekly Trade Distribution + Weekday Strip + 24h Hourly Edge */}
      <Frame variant="band" className="xl:col-span-7 rounded-2xl flex flex-col justify-between lg:h-full lg:min-h-0">
        <Frame.Header className="px-3 py-1.5 flex-wrap gap-1.5 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="size-2 rounded-full bg-bull shrink-0" />
            <Frame.Title className="text-heading font-semibold text-foreground truncate">
              {isVi ? "Phân Bổ Giao Dịch Tuần" : "Weekly Trade Distribution"}
            </Frame.Title>
          </div>
          <Frame.Action className="flex items-center gap-1.5 flex-wrap font-mono">
            <ButtonGroup aria-label="Weekly metric mode">
              {(
                [
                  { id: "count", label: isVi ? "Số lệnh" : "Count" },
                  { id: "pnl", label: "Net $" },
                  { id: "expectancy", label: "Exp." },
                ] as const
              ).map((m) => (
                <Button
                  key={m.id}
                  variant="ghost"
                  size="xs"
                  aria-pressed={weeklyMode === m.id}
                  onClick={() => setWeeklyMode(m.id)}
                  className="h-6 px-2 text-micro font-semibold"
                >
                  {m.label}
                </Button>
              ))}
            </ButtonGroup>
            <Badge variant="success" size="sm">
              {data.winsCount} {isVi ? "Thắng" : "Wins"}
            </Badge>
            <Badge variant="destructive" size="sm">
              {data.lossesCount} {isVi ? "Thua" : "Losses"}
            </Badge>
          </Frame.Action>
        </Frame.Header>

        <Frame.Panel className="flex-1 min-h-0 rounded-xl p-2.5 flex flex-col justify-between gap-2">
          <div className="shrink-0 w-full">
            {weeklyMode === "count" ? (
              <BarChart
                data={weeklyRows}
                xDataKey="day"
                height={176}
                barGap={0.25}
                barWidth={28}
                label={isVi ? "Phân bổ giao dịch tuần" : "Weekly Trade Distribution"}
                className="w-full"
              >
                <BarChart.Grid rows={4} />
                <BarChart.Bar dataKey="wins" color="success" />
                <BarChart.Bar dataKey="losses" color="destructive" />
                <BarChart.XAxis />
                <BarChart.YAxis ticks={4} />
                <BarChart.Tooltip
                  labels={{
                    wins: isVi ? "Thắng" : "Wins",
                    losses: isVi ? "Thua" : "Losses",
                  }}
                />
              </BarChart>
            ) : (
              <BarChart
                data={weeklyRows}
                xDataKey="day"
                stacked
                height={176}
                barGap={0.25}
                barWidth={32}
                label={weeklyMode === "pnl" ? "Weekly Net P&L" : "Weekly Expectancy"}
                className="w-full"
              >
                <BarChart.Grid rows={4} />
                <BarChart.Bar dataKey="posPnl" color="success" />
                <BarChart.Bar dataKey="negPnl" color="destructive" />
                <BarChart.XAxis />
                <BarChart.YAxis
                  ticks={4}
                  format={formatWeeklyAxisUsd}
                />
                <BarChart.Tooltip
                  labels={{
                    posPnl: weeklyMode === "pnl" ? "Net Profit" : "Positive Exp.",
                    negPnl: weeklyMode === "pnl" ? "Net Loss" : "Negative Exp.",
                  }}
                  formatValue={formatWeeklyTooltipUsd}
                />
              </BarChart>
            )}
          </div>

          {/* Weekday Net $ / WR% / Count Micro-Strip */}
          <div
            className="grid gap-1.5 pt-1.5 border-t border-border/60 shrink-0"
            style={{ gridTemplateColumns: `repeat(${Math.max(1, weeklyRows.length)}, minmax(0, 1fr))` }}
          >
            {weeklyRows.map((row) => {
              const isBest = row.day === bestWeekdayKey;
              const isWorst = row.day === worstWeekdayKey;
              return (
                <div
                  key={row.day}
                  className={cn(
                    "rounded-lg border px-1.5 py-1 text-center font-mono tabular-nums transition-colors",
                    isBest
                      ? "border-bull/40 bg-bull/[0.06]"
                      : isWorst
                        ? "border-bear/40 bg-bear/[0.06]"
                        : "border-border/50 bg-muted/25",
                  )}
                >
                  <div className="flex items-center justify-between text-micro text-muted-foreground">
                    <span className="font-bold text-foreground/90">{row.day}</span>
                    <span>{row.trades}T</span>
                  </div>
                  <div
                    className={cn(
                      "text-caption font-bold mt-0.5",
                      row.pnl > 0.01 ? "text-bull" : row.pnl < -0.01 ? "text-bear" : "text-muted-foreground",
                    )}
                  >
                    {row.trades > 0 ? formatSignedUsd(row.pnl) : "—"}
                  </div>
                  <div className="text-micro text-muted-foreground">
                    {row.trades > 0 ? `${row.winRate.toFixed(0)}% WR` : "0%"}
                  </div>
                </div>
              );
            })}
          </div>

          {/* 24h Hourly Edge Strip (UTC+7) */}
          <div className="pt-1.5 border-t border-border/60 flex-1 min-h-0 flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-caption shrink-0">
              <div className="flex items-center gap-1.5 font-semibold text-foreground/90">
                <ClockIcon className="size-3.5 text-info" />
                <span>{isVi ? "Hiệu Suất Theo Giờ (UTC+7)" : "24h Hourly Edge (UTC+7)"}</span>
              </div>
              <div className="flex items-center gap-2 font-mono text-micro">
                {hourlyExtremes.best && (
                  <span className="px-1.5 py-0.5 rounded bg-bull/10 text-bull border border-bull/25">
                    Best {hourlyExtremes.best.label} ({formatSignedUsd(hourlyExtremes.best.netPnl)})
                  </span>
                )}
                {hourlyExtremes.worst && (
                  <span className="px-1.5 py-0.5 rounded bg-bear/10 text-bear border border-bear/25">
                    Worst {hourlyExtremes.worst.label} ({formatSignedUsd(hourlyExtremes.worst.netPnl)})
                  </span>
                )}
              </div>
            </div>

            <div className="relative flex-1 min-h-0 flex flex-col justify-between rounded-lg bg-muted/25 border border-border/50 px-2.5 py-2">
              <div className="grid grid-cols-24 gap-1 flex-1 min-h-[120px] xl:min-h-[144px] items-center">
                {hourlyEdge.map((h) => {
                  const pct = h.trades > 0 ? Math.max(8, Math.round((Math.abs(h.netPnl) / hourlyExtremes.maxAbs) * 100)) : 0;
                  const isPos = h.netPnl >= 0;
                  const tooltip =
                    h.trades > 0
                      ? `${h.label} UTC+7 · ${h.trades} ${isVi ? "lệnh" : "trades"} · ${h.winRate.toFixed(0)}% WR · ${formatSignedUsd(h.netPnl)}`
                      : `${h.label} UTC+7 · 0 ${isVi ? "lệnh" : "trades"}`;
                  return (
                    <div
                      key={h.hour}
                      title={tooltip}
                      className="h-full flex flex-col justify-between items-center rounded-xs hover:bg-foreground/[0.04] transition-colors group"
                    >
                      <div className="w-full flex-1 flex items-end justify-center">
                        {h.trades > 0 && isPos && (
                          <div
                            className="w-full rounded-t-xs bg-bull/80 group-hover:bg-bull transition-colors"
                            style={{ height: `${pct}%` }}
                          />
                        )}
                      </div>
                      <div className="w-full h-px bg-border/80" />
                      <div className="w-full flex-1 flex items-start justify-center">
                        {h.trades > 0 && !isPos && (
                          <div
                            className="w-full rounded-b-xs bg-bear/80 group-hover:bg-bear transition-colors"
                            style={{ height: `${pct}%` }}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center justify-between text-micro font-mono text-muted-foreground mt-1 px-0.5">
                <span>00h</span>
                <span className="text-info">07h Asia</span>
                <span className="text-bull">14h London</span>
                <span className="text-warn">20h NY</span>
                <span>23h</span>
              </div>
            </div>
          </div>
        </Frame.Panel>
      </Frame>

      {/* Right Column: Unified Session Edge Matrix Frame */}
      <Frame variant="band" className="xl:col-span-5 rounded-2xl flex flex-col justify-between lg:h-full lg:min-h-0">
        <Frame.Header className="px-3 py-1.5 flex-wrap gap-1.5 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="size-2 rounded-full bg-info shrink-0" />
            <Frame.Title className="text-heading font-semibold text-foreground truncate">
              {isVi ? "Hiệu Suất Theo Phiên" : "Session Edge Matrix"}
            </Frame.Title>
          </div>
          <Frame.Action className="flex items-center gap-1.5 flex-wrap font-mono">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-bull/10 border border-bull/25 text-bull text-micro font-semibold">
              <span className="size-1.5 rounded-full bg-bull animate-pulse" />
              {liveSessionName === "Outside" && isVi ? "Ngoài phiên" : liveSessionName} LIVE
            </span>
            {sessionSummary.bestSessionName && (
              <Badge variant="secondary" size="sm" className="font-mono">
                {isVi ? "Dẫn đầu" : "Lead"}: {sessionSummary.bestSessionName}
              </Badge>
            )}
          </Frame.Action>
        </Frame.Header>

        <Frame.Panel className="flex-1 min-h-0 rounded-xl flex flex-col justify-between overflow-hidden">
          {/* A. Session P&L Share Ribbon */}
          <div className="px-3 py-2 border-b border-border/60 bg-muted/20 shrink-0 space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-micro tabular-nums">
              <span className="text-muted-foreground font-medium">
                {isVi ? "Tỷ trọng lợi nhuận phiên" : "Session P&L share"}
              </span>
              <span className="font-mono font-semibold flex items-center gap-1.5">
                <span className="text-muted-foreground">{sessionSummary.totalTrades}T</span>
                <span className="opacity-45">·</span>
                <span
                  className={cn(
                    sessionSummary.totalNetPnl > 0.005
                      ? "text-bull"
                      : sessionSummary.totalNetPnl < -0.005
                        ? "text-bear"
                        : "text-muted-foreground",
                  )}
                >
                  {formatSignedUsd(sessionSummary.totalNetPnl)}
                </span>
              </span>
            </div>

            <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted/70 gap-px">
              {sessionSummary.items.map(({ session: s, sharePct }) => {
                if (sharePct <= 0) return null;
                const meta = SESSION_META[s.name] ?? FALLBACK_SESSION_META;
                const segColor = s.type === "LOSS" ? "bg-bear/80" : meta.dotClass;
                return (
                  <div
                    key={s.name}
                    className={cn("h-full transition-[width] duration-300", segColor)}
                    style={{ width: `${sharePct}%` }}
                    title={`${s.name}: ${sharePct.toFixed(0)}% (${formatSignedUsd(s.netPnl ?? 0)})`}
                  />
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2 text-micro font-mono tabular-nums text-muted-foreground">
              {sessionSummary.items.map(({ session: s, sharePct }) => {
                const meta = SESSION_META[s.name] ?? FALLBACK_SESSION_META;
                const dotColor = s.type === "LOSS" ? "bg-bear" : meta.dotClass;
                const shareLabel =
                  sharePct > 0 && sharePct < 1 ? "<1%" : `${Math.round(sharePct)}%`;
                return (
                  <span key={s.name} className="inline-flex items-center gap-1 min-w-0 truncate">
                    <span className={cn("size-1.5 rounded-full shrink-0", dotColor)} />
                    <span className="text-foreground/85 font-semibold">{meta.code}</span>
                    <span>{shareLabel}</span>
                  </span>
                );
              })}
            </div>
          </div>

          {/* B. 4 Full-Width Session Ledger Rows */}
          <div className="flex-1 min-h-0 flex flex-col divide-y divide-border/50">
            {sessionSummary.items.map(({ session: sess }) => {
              const isProfit = sess.type === "PROFIT";
              const isLoss = sess.type === "LOSS";
              const isLive = sess.name === liveSessionName;
              const isLead = sess.name === sessionSummary.bestSessionName;
              const wins = sess.wins ?? Math.round((sess.trades * sess.winRate) / 100);
              const losses = sess.losses ?? Math.max(0, sess.trades - wins);
              const winShare = sess.trades > 0 ? (wins / sess.trades) * 100 : 0;
              const lossShare = sess.trades > 0 ? (losses / sess.trades) * 100 : 0;
              const pfDisplay = formatProfitFactor(
                sess.profitFactor,
                sess.trades,
                wins,
                losses,
              );
              const meta = SESSION_META[sess.name] ?? FALLBACK_SESSION_META;
              const windowLabel = sess.timeRangeUtc7
                ? sess.timeRangeUtc7 === "Khác" && !isVi
                  ? "Other"
                  : sess.timeRangeUtc7.replace(" (UTC+7)", "").replace(" - ", "–")
                : null;
              const indicatorClass = isLive
                ? "bg-bull"
                : isLoss
                  ? "bg-bear/75"
                  : isLead
                    ? "bg-bull/45"
                    : "bg-border/60";

              return (
                <div
                  key={sess.name}
                  className={cn(
                    "relative flex-1 min-h-[78px] px-3 py-2 flex flex-col justify-center gap-1.5 transition-colors",
                    isLive
                      ? "bg-bull/[0.035]"
                      : isLoss
                        ? "bg-bear/[0.025] hover:bg-bear/[0.04]"
                        : "hover:bg-muted/25",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute left-0 inset-y-2 w-0.5 rounded-r-full",
                      indicatorClass,
                    )}
                  />

                  {/* Top line: Session code + name + LIVE/TOP + window | Net $ + % */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={cn(
                          "px-1.5 py-0.5 rounded border text-micro font-mono font-bold leading-none shrink-0",
                          meta.chipClass,
                        )}
                      >
                        {meta.code}
                      </span>
                      <span className="text-body font-semibold text-foreground truncate">
                        {sess.name}
                      </span>
                      {isLive ? (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-bull/15 text-bull text-micro font-mono font-bold leading-none uppercase shrink-0">
                          <span className="size-1.5 rounded-full bg-bull animate-pulse" />
                          LIVE
                        </span>
                      ) : isLead ? (
                        <span className="px-1.5 py-0.5 rounded bg-primary/12 text-primary border border-primary/25 text-micro font-mono font-semibold leading-none uppercase shrink-0">
                          TOP
                        </span>
                      ) : null}
                      {windowLabel && (
                        <span className="text-micro font-mono text-muted-foreground/80 tabular-nums hidden sm:inline shrink-0">
                          {windowLabel}
                        </span>
                      )}
                    </div>

                    <div className="flex items-baseline gap-1.5 font-mono tabular-nums shrink-0">
                      {typeof sess.netPnl === "number" && sess.trades > 0 ? (
                        <>
                          <span
                            className={cn(
                              "text-kpi-sm font-bold leading-none",
                              isProfit
                                ? "text-bull"
                                : isLoss
                                  ? "text-bear"
                                  : "text-foreground",
                            )}
                          >
                            {formatSignedUsd(sess.netPnl)}
                          </span>
                          <span
                            className={cn(
                              "text-caption font-semibold leading-none",
                              isProfit
                                ? "text-bull/80"
                                : isLoss
                                  ? "text-bear/80"
                                  : "text-muted-foreground",
                            )}
                          >
                            {sess.profitPercent > 0 ? "+" : ""}
                            {sess.profitPercent.toFixed(2)}%
                          </span>
                        </>
                      ) : (
                        <span className="text-kpi-sm font-bold leading-none text-muted-foreground">
                          0.00%
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Bottom line: PF / EXP / HOLD telemetry | Trades + WR% + Progress */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="grid grid-cols-3 gap-2 sm:gap-3 flex-1 min-w-0 font-mono tabular-nums">
                      <div className="min-w-0">
                        <span className="text-micro text-muted-foreground uppercase mr-1">
                          PF
                        </span>
                        <span
                          className={cn(
                            "text-caption font-bold",
                            pfDisplay === "∞" || (sess.profitFactor ?? 0) >= 1.5
                              ? "text-bull"
                              : sess.trades > 0 && (sess.profitFactor ?? 0) < 1
                                ? "text-bear"
                                : "text-foreground",
                          )}
                        >
                          {pfDisplay}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-micro text-muted-foreground uppercase mr-1">
                          EXP
                        </span>
                        <span
                          className={cn(
                            "text-caption font-bold",
                            sess.trades <= 0
                              ? "text-muted-foreground"
                              : (sess.expectancy ?? 0) > 0
                                ? "text-bull"
                                : (sess.expectancy ?? 0) < 0
                                  ? "text-bear"
                                  : "text-foreground",
                          )}
                        >
                          {sess.trades > 0 ? formatSignedUsd(sess.expectancy ?? 0) : "—"}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-micro text-muted-foreground uppercase mr-1">
                          HOLD
                        </span>
                        <span className="text-caption font-bold text-foreground/90">
                          {sess.avgDuration || "—"}
                        </span>
                      </div>
                    </div>

                    <div className="w-[112px] sm:w-[132px] shrink-0 flex flex-col gap-1">
                      <div className="flex items-center justify-between text-micro font-mono tabular-nums leading-none">
                        <span className="text-foreground/85 font-semibold">
                          {sess.trades}T{" "}
                          <span className="text-muted-foreground font-normal">
                            ({wins}W/{losses}L)
                          </span>
                        </span>
                        <span
                          className={cn(
                            "font-bold",
                            sess.trades <= 0
                              ? "text-muted-foreground"
                              : sess.winRate >= 50
                                ? "text-bull"
                                : sess.winRate >= 35
                                  ? "text-foreground/90"
                                  : "text-bear",
                          )}
                        >
                          {sess.trades > 0 ? `${sess.winRate.toFixed(0)}%` : "—"}
                        </span>
                      </div>
                      <Progress
                        size="xs"
                        aria-label={`${sess.name} win loss ratio`}
                        segments={
                          sess.trades > 0
                            ? [
                                { value: winShare, color: "success", label: `${wins}W` },
                                { value: lossShare, color: "destructive", label: `${losses}L` },
                              ]
                            : [{ value: 100, color: "muted" }]
                        }
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* C. Integrated Prop Consistency & Pace Footer */}
          <div className="px-3 py-2 border-t border-border/70 bg-muted/20 shrink-0">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 items-center font-mono tabular-nums">
              <div className="min-w-0">
                <div className="flex items-center justify-between gap-1 text-micro">
                  <span className="inline-flex items-center gap-1 text-muted-foreground font-sans font-semibold uppercase tracking-wider truncate">
                    <ShieldCheckIcon className="size-3 text-primary shrink-0" />
                    <span className="truncate">{isVi ? "Nhất quán quỹ" : "Best Day %"}</span>
                  </span>
                  <span
                    className={cn(
                      "font-bold shrink-0",
                      consistencyPct > 30
                        ? "text-warn"
                        : consistencyPct > 0
                          ? "text-bull"
                          : "text-muted-foreground",
                    )}
                  >
                    {consistencyPct > 0 ? `${consistencyPct.toFixed(1)}%` : "—"}
                  </span>
                </div>
                <div
                  className="relative h-1.5 w-full rounded-full bg-muted/80 mt-1.5"
                  title={isVi ? "Ngưỡng nhất quán quỹ 30%" : "30% prop consistency threshold"}
                >
                  <div
                    className={cn(
                      "h-full rounded-full transition-[width] duration-300",
                      consistencyPct > 30 ? "bg-warn" : "bg-bull",
                    )}
                    style={{ width: `${Math.min(100, Math.max(0, consistencyPct))}%` }}
                  />
                  <span
                    aria-hidden="true"
                    className="absolute -top-0.5 -bottom-0.5 left-[30%] w-px bg-foreground/75"
                  />
                </div>
              </div>

              <div className="min-w-0 sm:border-x sm:border-border/60 sm:px-3">
                <div className="text-micro text-muted-foreground font-sans font-semibold uppercase tracking-wider truncate">
                  {isVi ? "Nhịp độ lệnh" : "Daily Pace"}
                </div>
                <div className="text-caption mt-1 flex items-baseline gap-1.5 truncate">
                  {quant ? (
                    <>
                      <strong className="font-bold text-foreground">
                        {quant.tradesToday} {isVi ? "hôm nay" : "today"}
                      </strong>
                      <span className="text-micro text-muted-foreground">
                        · {quant.avgTradesPerDay.toFixed(1)}/d
                      </span>
                    </>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </div>
              </div>

              <div className="min-w-0">
                <div className="flex items-center sm:justify-end gap-1.5 text-micro">
                  <span className="text-muted-foreground font-sans font-semibold uppercase tracking-wider truncate">
                    {isVi ? "Phong độ 6 lệnh" : "Recent Form"}
                  </span>
                  {quant &&
                    quant.currentStreakCount >= 2 &&
                    quant.currentStreakType !== "flat" && (
                      <span
                        className={cn(
                          "px-1 rounded text-micro font-bold leading-tight shrink-0",
                          quant.currentStreakType === "win"
                            ? "bg-bull/15 text-bull"
                            : "bg-bear/15 text-bear",
                        )}
                      >
                        {quant.currentStreakCount}
                        {quant.currentStreakType === "win" ? "W" : "L"}
                      </span>
                    )}
                </div>
                <div className="flex items-center sm:justify-end gap-1 mt-1">
                  {quant && quant.recentForm.length > 0 ? (
                    quant.recentForm.slice(-6).map((f, idx) => (
                      <span
                        key={idx}
                        className={cn(
                          "size-5 rounded-[5px] inline-flex items-center justify-center text-micro font-mono font-bold leading-none border",
                          f === "W"
                            ? "bg-bull/15 text-bull border-bull/35"
                            : f === "L"
                              ? "bg-bear/15 text-bear border-bear/35"
                              : "bg-muted text-muted-foreground border-border",
                        )}
                        title={f}
                      >
                        {f === "W" ? "W" : f === "L" ? "L" : "–"}
                      </span>
                    ))
                  ) : (
                    <span className="text-caption text-muted-foreground">—</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </Frame.Panel>
      </Frame>
    </div>
  );
};
