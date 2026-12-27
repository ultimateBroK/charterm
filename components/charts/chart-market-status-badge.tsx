"use client";

import React, { useState, useEffect, useMemo } from "react";
import { Link } from "@tanstack/react-router";
import {
  ClockIcon,
  CalendarIcon,
  ExternalLinkIcon,
  ActivityIcon,
  MoonIcon,
  LayersIcon,
} from "lucide-react";

import { useDemo } from "@/lib/gate/use-demo";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { PHONE_CHROME_H } from "@/lib/desk/chart-viewport";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { DurationFlow } from "@/components/desk/rolling-time";
import { Switch } from "@/components/panelui/switch";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/panelui/popover";
import {
  getSymbolProfile,
  getSymbolMarketStatus,
  getSymbolWeeklySchedule,
  getSymbolUpcomingHolidays,
  isPerp247Source,
  type MarketStatusKind,
} from "@/lib/forex/market-schedule";

export interface ChartMarketStatusBadgeProps {
  symbol: string;
  dataSource?: string | null;
  showMarketBreaks?: boolean;
  onShowMarketBreaksChange?: (show: boolean) => void;
  isLiveFeedActive?: boolean;
  surface?: "pill" | "island";
  className?: string;
}

export function ChartMarketStatusBadge({
  symbol,
  dataSource = null,
  showMarketBreaks = true,
  onShowMarketBreaksChange,
  isLiveFeedActive = false,
  surface = "pill",
  className,
}: ChartMarketStatusBadgeProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const [open, setOpen] = useState(false);

  // Live timer tick every 10 seconds for real-time status and countdown
  const [nowTs, setNowTs] = useState<number>(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowTs(Date.now()), 10_000);
    return () => clearInterval(id);
  }, []);

  const nowDate = useMemo(() => new Date(nowTs), [nowTs]);
  const profile = useMemo(() => getSymbolProfile(symbol, dataSource), [symbol, dataSource]);
  const status = useMemo(
    () => getSymbolMarketStatus(symbol, nowDate, locale, dataSource),
    [symbol, nowDate, locale, dataSource],
  );
  const weekly = useMemo(
    () => getSymbolWeeklySchedule(symbol, "utc7", nowDate, dataSource),
    [symbol, nowDate, dataSource],
  );
  const holidays = useMemo(
    () => getSymbolUpcomingHolidays(symbol, 4, nowDate, dataSource),
    [symbol, nowDate, dataSource],
  );
  const isPerp247 = isPerp247Source(dataSource) || Boolean(profile.isContinuous247 && profile.assetClass !== "crypto");

  // The feed can still deliver ticks during a scheduled closure.
  const demo = useDemo();
  const quote = demo?.snapshot?.quote?.symbol === symbol ? demo.snapshot.quote : null;
  const scheduledStatus = quote ? (quote.open ? "open" : "off_hours") : status.status;
  const boundary = quote?.open ? quote.until : quote?.reopens;
  const showHolidayFeed = scheduledStatus === "holiday_closed" && isLiveFeedActive;
  const presentation = {
    open: { label: isVi ? "Mở" : "Open", icon: null, tone: "text-bull", variant: "success" },
    holiday_early_close: { label: isVi ? "Phiên lễ" : "Holiday session", icon: CalendarIcon, tone: "text-warn", variant: "warning" },
    weekend_closed: { label: isVi ? "Đóng" : "Closed", icon: MoonIcon, tone: "text-muted-foreground", variant: "secondary" },
    daily_break: { label: isVi ? "Nghỉ" : "Break", icon: ClockIcon, tone: "text-warn", variant: "warning" },
    holiday_closed: { label: isVi ? "Nghỉ lễ" : "Holiday", icon: CalendarIcon, tone: "text-warn", variant: "warning" },
    off_hours: { label: isVi ? "Ngoài giờ" : "Off hours", icon: ClockIcon, tone: "text-muted-foreground", variant: "secondary" },
  } as const satisfies Record<MarketStatusKind, unknown>;
  const { label, icon: StatusIcon, tone, variant } = presentation[scheduledStatus];
  const reason = quote ? `Gate CFD · ${symbol} · ${label}` : (isVi ? status.localeReason.vi : status.localeReason.en) ??
    (isVi ? `Thị trường đang mở (${profile.exchange})` : `Market open (${profile.exchange})`);

  const handleToggleBreaks = (checked: boolean) => {
    onShowMarketBreaksChange?.(checked);
  };

  const isBreaksEnabled = showMarketBreaks !== false;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant={surface === "island" ? "ghost" : "outline"}
            size="xs"
            className={cn(
              `gap-1 h-7 pointer-coarse:h-11 ${PHONE_CHROME_H} px-2 rounded-lg text-micro font-medium whitespace-nowrap touch-manipulation`,
              surface === "island" && "border-transparent bg-transparent",
              tone,
              className,
            )}
            title={reason}
            aria-label={isVi ? `Lịch giao dịch · ${label}` : `Market hours · ${label}`}
          >
            {StatusIcon ? (
              <StatusIcon aria-hidden="true" className="size-3.5 shrink-0" />
            ) : (
              <span className="size-1.5 rounded-full bg-bull shrink-0" />
            )}
            <span className={cn(
              "hidden min-[380px]:inline @max-[22rem]/toolbar:hidden",
              scheduledStatus === "holiday_early_close" && "@max-[28rem]/toolbar:hidden",
            )}>
              {label}
            </span>
          </Button>
        }
      />

      <PopoverContent
        align="start"
        sideOffset={6}
        className="w-[min(20rem,calc(100dvw-1rem))] sm:w-96 max-h-[min(85dvh,var(--available-height,85dvh))] overflow-y-auto overscroll-contain p-3 rounded-xl z-50 space-y-3"
      >
        {/* Header Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2">
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary">
              <ClockIcon className="size-3.5" />
            </span>
            <div>
              <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <span>{quote ? symbol : profile.symbol}</span>
                <Badge variant="secondary" size="sm" className="h-4 px-1.5 text-micro font-mono">
                  {quote ? "Gate CFD" : profile.exchange}
                </Badge>
              </div>
              <div className="text-micro text-muted-foreground mt-0.5">
                {quote ? (isVi ? "Giờ địa phương" : "Local time") : profile.timezone}
              </div>
            </div>
          </div>

          <Badge variant={variant} size="sm" className="text-micro">{label}</Badge>
        </div>

        {/* Live Reason / Countdown Banner */}
        <div className="rounded-lg border border-border/60 bg-muted/30 p-2.5 space-y-1">
          <div className="text-xs font-semibold text-foreground">
            {reason}
          </div>
          {showHolidayFeed && (
            <p className="text-micro text-muted-foreground">
              {isVi ? "Sàn vẫn gửi giá trong kỳ nghỉ" : "Price updates are still arriving during the holiday"}
            </p>
          )}

          {quote ? (boundary ? <div className="font-mono text-caption text-primary">
            {quote.open ? (isVi ? "Đóng lúc" : "Closes") : (isVi ? "Mở lại" : "Reopens")} {new Date(boundary).toLocaleString(isVi ? "vi-VN" : "en-GB")}
          </div> : null) : status.countdown ? (
            <div className="text-micro font-mono font-semibold text-primary flex items-center gap-1">
              <ClockIcon className="size-3 shrink-0" />
              {(() => {
                const mins = Math.max(
                  0,
                  Math.round((status.countdown.targetTimestampSec * 1000 - nowTs) / 60_000),
                );
                const prefix =
                  status.countdown.type === "reopen"
                    ? isVi
                      ? "Mở lại sau "
                      : "Reopens in "
                    : isVi
                      ? "Đóng sau "
                      : "Closes in ";
                return mins < 24 * 60 ? (
                  <DurationFlow
                    totalMinutes={mins}
                    locale={isVi ? "vi" : "en"}
                    prefix={prefix}
                    className="font-mono"
                  />
                ) : (
                  <span>{isVi ? status.countdown.formattedVi : status.countdown.formattedEn}</span>
                );
              })()}
              <span className="text-micro text-muted-foreground font-normal ml-auto">
                {status.countdown.timeVN}
              </span>
            </div>
          ) : (
            <div className="text-micro text-bull font-semibold flex items-center gap-1">
              <ActivityIcon className="size-3 shrink-0" />
              <span>
                {isPerp247
                  ? isVi
                    ? "Perp 24/7, dùng giá nội bộ cuối tuần"
                    : "24/7 perps with internal weekend pricing"
                  : isVi
                    ? "Giao dịch 24/7"
                    : "24/7 trading"}
              </span>
            </div>
          )}
        </div>

        {/* Toggle On-Chart Break Overlay */}
        {onShowMarketBreaksChange && (
          <div className="flex items-center justify-between p-2 rounded-lg border border-border/60 bg-muted/20 hover:bg-muted/30 transition-colors">
            <div className="flex items-center gap-2 min-w-0 pr-2">
              <LayersIcon className="size-3.5 text-primary shrink-0" />
              <div>
                <div className="text-xs font-semibold text-foreground">
                  {isVi ? "Giờ nghỉ trên biểu đồ" : "Market breaks on chart"}
                </div>
                <div className="text-micro text-muted-foreground">
                  {isVi ? "Đánh dấu ranh giới phiên và thời gian đóng cửa" : "Mark session changes and market closures"}
                </div>
              </div>
            </div>
            <Switch
              checked={isBreaksEnabled}
              onCheckedChange={handleToggleBreaks}
              label={isVi ? "Giờ nghỉ trên biểu đồ" : "Market breaks on chart"}
            />
          </div>
        )}

        {!quote && <>
        {/* 7-Day Mini Schedule Preview */}
        <div className="space-y-1.5 pt-1">
          <div className="text-micro font-medium text-foreground flex flex-col gap-1">
            <span>{isVi ? "Lịch tuần (UTC+7)" : "Weekly schedule (UTC+7)"}</span>
            <span className="text-muted-foreground text-micro font-normal">{isVi ? profile.scheduleSummaryVi : profile.scheduleSummaryEn}</span>
          </div>

          <div className="space-y-1">
            {weekly.map((d) => (
              <div key={d.dayOfWeek} className="flex items-center gap-1.5 text-micro">
                <span className={cn("w-6 font-mono font-semibold shrink-0", d.isToday ? "text-primary" : "text-muted-foreground")}>
                  {isVi ? d.shortNameVi : d.shortNameEn}
                </span>

                <div className="relative h-3 flex-1 rounded bg-muted border border-border/60 overflow-hidden">
                  {d.segments.map((seg, i) => {
                    const leftPct = (seg.startMin / 1440) * 100;
                    const widthPct = ((seg.endMin - seg.startMin) / 1440) * 100;
                    const colorClass =
                      seg.status === "open"
                        ? "bg-bull/35"
                        : seg.status === "weekend_closed"
                          ? "bg-bear/30"
                          : seg.status === "daily_break" || seg.status === "holiday_early_close"
                            ? "bg-warn/35"
                            : seg.status === "holiday_closed"
                              ? "bg-info/35"
                              : "bg-muted-foreground/20";

                    return (
                      <div
                        key={i}
                        className={cn("absolute top-0 bottom-0", colorClass)}
                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                        title={`${seg.targetTimeRange}: ${isVi ? seg.labelVi : seg.labelEn}`}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Upcoming Holidays Mini Card */}
        {!profile.isContinuous247 && profile.assetClass !== "crypto" && holidays.length > 0 && (
          <div className="space-y-1.5 pt-1 border-t border-border/40">
            <div className="text-micro font-medium text-foreground flex items-center gap-1.5">
              <CalendarIcon className="size-3 text-info" />
              <span>{isVi ? "Ngày nghỉ sắp tới" : "Upcoming holidays"}</span>
            </div>

            <div className="grid min-[400px]:grid-cols-2 gap-1.5">
              {holidays.slice(0, 2).map((h) => (
                <div key={h.date} className="rounded border border-border/60 bg-muted/30 p-1.5 text-micro">
                  <div className="flex flex-wrap items-center justify-between gap-1 font-mono font-medium text-foreground">
                    <span>{h.date}</span>
                    <span
                      className={cn(
                        "text-micro font-sans px-1 rounded",
                        h.status === "early_close" ? "bg-warn/15 text-warn" : "bg-info/15 text-info",
                      )}
                    >
                      {h.status === "early_close"
                        ? isVi ? "Đóng sớm" : "Early"
                        : isVi ? "Nghỉ" : "Closed"}
                    </span>
                  </div>
                  <div className="text-muted-foreground truncate">{isVi ? h.nameVi : h.nameEn}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Footer Link to Macro Hub */}
        <div className="pt-2 border-t border-border/40 flex flex-wrap gap-2 items-center justify-between text-micro">
          <span className="text-micro text-muted-foreground">
            {isVi ? "Cập nhật tự động theo múi giờ sàn" : "Auto DST-adjusted"}
          </span>

          <Link
            to="/macro"
            className="inline-flex items-center gap-1 text-primary hover:underline font-semibold text-xs"
            onClick={() => setOpen(false)}
          >
            <span>{isVi ? "Xem các phiên" : "View sessions"}</span>
            <ExternalLinkIcon className="size-3" />
          </Link>
        </div>
        </>}
      </PopoverContent>
    </Popover>
  );
}
