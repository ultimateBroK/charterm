"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { TrendingUpIcon, TrendingDownIcon, ClockIcon, ShieldCheckIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/panelui/badge";
import { BarChart } from "@/components/panelui/bar-chart";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Card } from "@/components/panelui/card";
import { Frame } from "@/components/panelui/frame";
import { Progress } from "@/components/panelui/progress";
import { Stat } from "@/components/panelui/stat";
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

function getLiveSessionKey(utcHour: number): "Asia" | "London" | "New York" | "Outside" {
  if (utcHour < 7) return "Asia";
  if (utcHour < 13) return "London";
  if (utcHour < 22) return "New York";
  return "Outside";
}

export const OverviewDistributionMatrix: React.FC<
  OverviewDistributionMatrixProps
> = ({ data, isVi, className }) => {
  const [weeklyMode, setWeeklyMode] = useState<WeeklyMode>("count");
  const chartWrapRef = useRef<HTMLDivElement>(null);
  const [barAspectRatio, setBarAspectRatio] = useState<number>(3.0);

  useEffect(() => {
    const node = chartWrapRef.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      const w = node.clientWidth;
      const h = node.clientHeight;
      if (w <= 0 || h <= 0) return;
      const raw = w / Math.max(120, h - 4);
      const next = Math.max(1.15, Math.min(5.8, Math.round(raw * 20) / 20));
      setBarAspectRatio((prev) => (Math.abs(prev - next) >= 0.05 ? next : prev));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(node);
    return () => ro.disconnect();
  }, []);

  const activeWeekdays = useMemo(() => {
    const all = data.weeklyDistribution ?? [];
    const hasWeekendTrades = all.some(
      (r) => (r.day === "Sunday" || r.day === "Saturday") && r.wins + r.losses + r.be > 0,
    );
    return hasWeekendTrades ? all : all.filter((r) => r.day !== "Sunday" && r.day !== "Saturday");
  }, [data.weeklyDistribution]);

  const weeklyRows = useMemo(() => {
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
          <div ref={chartWrapRef} className="flex-1 min-h-[140px] w-full flex items-center overflow-hidden">
            {weeklyMode === "count" ? (
              <BarChart
                data={weeklyRows}
                xDataKey="day"
                aspectRatio={barAspectRatio}
                barGap={0.25}
                barWidth={32}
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
                aspectRatio={barAspectRatio}
                barGap={0.25}
                barWidth={36}
                label={weeklyMode === "pnl" ? "Weekly Net P&L" : "Weekly Expectancy"}
                className="w-full"
              >
                <BarChart.Grid rows={4} />
                <BarChart.Bar dataKey="posPnl" color="success" />
                <BarChart.Bar dataKey="negPnl" color="destructive" />
                <BarChart.XAxis />
                <BarChart.YAxis
                  ticks={4}
                  format={(val) => (val < 0 ? `-$${Math.abs(val).toFixed(0)}` : `$${val.toFixed(0)}`)}
                />
                <BarChart.Tooltip
                  labels={{
                    posPnl: weeklyMode === "pnl" ? "Net Profit" : "Positive Exp.",
                    negPnl: weeklyMode === "pnl" ? "Net Loss" : "Negative Exp.",
                  }}
                  formatValue={(v) => (v < 0 ? `-$${Math.abs(v).toFixed(2)}` : `+$${v.toFixed(2)}`)}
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
          <div className="pt-1.5 border-t border-border/60 space-y-1 shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-2 text-caption">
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

            <div className="relative rounded-lg bg-muted/25 border border-border/50 px-2 py-1.5">
              <div className="grid grid-cols-24 gap-0.5 h-11 xl:h-14 items-center">
                {hourlyEdge.map((h) => {
                  const pct = h.trades > 0 ? Math.max(12, Math.round((Math.abs(h.netPnl) / hourlyExtremes.maxAbs) * 100)) : 0;
                  const isPos = h.netPnl >= 0;
                  const tooltip =
                    h.trades > 0
                      ? `${h.label} UTC+7 · ${h.trades} ${isVi ? "lệnh" : "trades"} · ${h.winRate.toFixed(0)}% WR · ${formatSignedUsd(h.netPnl)}`
                      : `${h.label} UTC+7 · 0 ${isVi ? "lệnh" : "trades"}`;
                  return (
                    <div
                      key={h.hour}
                      title={tooltip}
                      className="h-full flex flex-col justify-between items-center group"
                    >
                      <div className="w-full flex-1 flex items-end justify-center">
                        {h.trades > 0 && isPos && (
                          <div
                            className="w-full rounded-t-xs bg-bull/80 group-hover:bg-bull transition-all"
                            style={{ height: `${pct}%` }}
                          />
                        )}
                      </div>
                      <div className="w-full h-px bg-border/80" />
                      <div className="w-full flex-1 flex items-start justify-center">
                        {h.trades > 0 && !isPos && (
                          <div
                            className="w-full rounded-b-xs bg-bear/80 group-hover:bg-bear transition-all"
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

      {/* Right Column: 4 Rich Session Cards + Prop Consistency & Pace Strip */}
      <div className="xl:col-span-5 flex flex-col gap-2 justify-between lg:h-full lg:min-h-0">
        <div className="grid grid-cols-2 grid-rows-2 gap-2 flex-1 min-h-0">
          {[
            data.sessions.london,
            data.sessions.newYork,
            data.sessions.asia,
            data.sessions.outside,
          ].map((sess) => {
            const isProfit = sess.type === "PROFIT";
            const isLoss = sess.type === "LOSS";
            const badgeVariant = isProfit ? "success" : isLoss ? "destructive" : "secondary";
            const isLive = sess.name === liveSessionName;
            const wins = sess.wins ?? Math.round((sess.trades * sess.winRate) / 100);
            const losses = sess.losses ?? Math.max(0, sess.trades - wins);
            const winShare = sess.trades > 0 ? (wins / sess.trades) * 100 : 0;
            const lossShare = sess.trades > 0 ? (losses / sess.trades) * 100 : 0;

            return (
              <Card
                key={sess.name}
                size="sm"
                className={cn(
                  "h-full rounded-xl p-2 sm:p-2.5 justify-between shadow-none transition-colors gap-1",
                  isLive ? "border-primary/45 bg-primary/[0.03]" : "hover:border-primary/40",
                )}
              >
                <div className="flex items-center justify-between text-caption gap-1">
                  <div className="flex items-center gap-1.5 font-semibold text-foreground truncate text-body">
                    <span className="text-heading">{sess.flag}</span>
                    <span className="truncate">{sess.name}</span>
                    {isLive && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded-full bg-bull/15 text-bull text-micro font-mono font-bold uppercase shrink-0">
                        <span className="size-1.5 rounded-full bg-bull animate-pulse" />
                        LIVE
                      </span>
                    )}
                  </div>
                  {sess.timeRangeUtc7 && (
                    <span className="text-micro text-muted-foreground font-mono font-medium shrink-0 tabular-nums hidden sm:inline">
                      {sess.timeRangeUtc7 === "Khác" && !isVi
                        ? "Other"
                        : sess.timeRangeUtc7.replace(" (UTC+7)", "")}
                    </span>
                  )}
                </div>

                <Stat className="my-0.5 items-baseline justify-between gap-1.5">
                  <div className="flex items-baseline gap-1.5 min-w-0">
                    <Stat.Value
                      size="sm"
                      className={cn(
                        "text-kpi-sm font-mono font-bold leading-none flex items-center gap-1",
                        isProfit && "text-bull",
                        isLoss && "text-bear",
                        !isProfit && !isLoss && "text-foreground",
                      )}
                    >
                      {isProfit && <TrendingUpIcon className="size-3.5 shrink-0" />}
                      {isLoss && <TrendingDownIcon className="size-3.5 shrink-0" />}
                      <span>
                        {sess.profitPercent > 0 ? "+" : ""}
                        {sess.profitPercent.toFixed(2)}%
                      </span>
                    </Stat.Value>
                    {typeof sess.netPnl === "number" && sess.trades > 0 && (
                      <span
                        className={cn(
                          "text-caption font-mono font-semibold tabular-nums truncate",
                          sess.netPnl > 0 ? "text-bull/90" : sess.netPnl < 0 ? "text-bear/90" : "text-muted-foreground",
                        )}
                      >
                        ({formatSignedUsd(sess.netPnl)})
                      </span>
                    )}
                  </div>
                  <Badge variant={badgeVariant} size="sm" className="uppercase shrink-0">
                    {sess.type}
                  </Badge>
                </Stat>

                {/* 3-Metric Micro Telemetry */}
                <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted/35 border border-border/50 px-2 py-1 text-caption font-mono tabular-nums">
                  <div>
                    <div className="text-muted-foreground text-micro uppercase">PF</div>
                    <div className="font-bold text-foreground">
                      {sess.trades > 0 ? (sess.profitFactor ?? 0).toFixed(2) : "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-muted-foreground text-micro uppercase">Exp</div>
                    <div
                      className={cn(
                        "font-bold",
                        (sess.expectancy ?? 0) > 0
                          ? "text-bull"
                          : (sess.expectancy ?? 0) < 0
                            ? "text-bear"
                            : "text-foreground",
                      )}
                    >
                      {sess.trades > 0 ? formatSignedUsd(sess.expectancy ?? 0) : "—"}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-muted-foreground text-micro uppercase">Hold</div>
                    <div className="font-bold text-foreground">{sess.avgDuration || "—"}</div>
                  </div>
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

                <div className="flex items-center justify-between text-micro text-muted-foreground pt-1 border-t border-border/60 font-sans tabular-nums">
                  <span>
                    <span className="font-mono text-foreground/85 font-semibold">{sess.trades}</span>{" "}
                    {isVi ? "lệnh" : "trades"}
                    {sess.trades > 0 && (
                      <span className="ml-1 font-mono text-micro text-muted-foreground">
                        ({wins}W/{losses}L)
                      </span>
                    )}
                  </span>
                  <span
                    className={cn(
                      "font-semibold font-mono",
                      isProfit && "text-bull",
                      isLoss && "text-bear",
                    )}
                  >
                    {sess.winRate.toFixed(0)}% Win
                  </span>
                </div>
              </Card>
            );
          })}
        </div>

        {/* Prop Consistency & Daily Pace Strip */}
        <Card size="sm" className="rounded-xl p-2 shadow-none bg-muted/25 border-border/70 shrink-0">
          <div className="grid grid-cols-3 gap-2 items-center text-micro font-mono tabular-nums">
            <div className="min-w-0">
              <div className="flex items-center gap-1 text-micro text-muted-foreground font-sans font-semibold uppercase tracking-wider">
                <ShieldCheckIcon className="size-3 text-primary shrink-0" />
                <span className="truncate">{isVi ? "Nhất quán quỹ" : "Best Day %"}</span>
              </div>
              <div
                className={cn(
                  "text-caption font-bold mt-0.5",
                  consistencyPct > 30 ? "text-warn" : consistencyPct > 0 ? "text-bull" : "text-muted-foreground",
                )}
              >
                {consistencyPct > 0 ? `${consistencyPct.toFixed(1)}% of profit` : "—"}
              </div>
            </div>

            <div className="min-w-0 border-x border-border/60 px-2">
              <div className="text-micro text-muted-foreground font-sans font-semibold uppercase tracking-wider truncate">
                {isVi ? "Nhịp độ lệnh" : "Daily Pace"}
              </div>
              <div className="text-caption font-bold text-foreground mt-0.5">
                {quant ? `${quant.tradesToday} today · ${quant.avgTradesPerDay.toFixed(1)}/d` : "—"}
              </div>
            </div>

            <div className="min-w-0 text-right">
              <div className="text-micro text-muted-foreground font-sans font-semibold uppercase tracking-wider truncate">
                {isVi ? "Phong độ 6 lệnh" : "Recent Form"}
              </div>
              <div className="flex items-center justify-end gap-1 mt-1">
                {quant && quant.recentForm.length > 0 ? (
                  quant.recentForm.slice(-6).map((f, idx) => (
                    <span
                      key={idx}
                      className={cn(
                        "size-2.5 rounded-xs inline-block",
                        f === "W" ? "bg-bull" : f === "L" ? "bg-bear" : "bg-muted-foreground/50",
                      )}
                      title={f}
                    />
                  ))
                ) : (
                  <span className="text-caption text-muted-foreground">—</span>
                )}
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
};
