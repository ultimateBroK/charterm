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
import type { IndicatorVisibility } from "@/lib/desk/indicator-profiles";

export interface ChartMarketStatusBadgeProps {
  symbol: string;
  dataSource?: string | null;
  indicators?: IndicatorVisibility;
  onIndicatorsChange?: (indicators: IndicatorVisibility) => void;
  isLiveFeedActive?: boolean;
  surface?: "pill" | "island";
  className?: string;
}

export function ChartMarketStatusBadge({
  symbol,
  dataSource = null,
  indicators,
  onIndicatorsChange,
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

  const isHolidayLiveOverride = status.status === "holiday_closed" && isLiveFeedActive;
  const effectiveStatus: MarketStatusKind = isHolidayLiveOverride ? "holiday_early_close" : status.status;
  const effectiveClosed =
    effectiveStatus !== "open" && effectiveStatus !== "holiday_early_close";

  const handleToggleBreaks = (checked: boolean) => {
    if (indicators && onIndicatorsChange) {
      onIndicatorsChange({
        ...indicators,
        breaks: checked,
      });
    }
  };

  const isBreaksEnabled = Boolean(indicators?.breaks);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant={surface === "island" ? "ghost" : "outline"}
            size="xs"
            className={cn(
              `gap-1.5 h-7 pointer-coarse:h-11 ${PHONE_CHROME_H} px-2 rounded-lg text-[11px] font-mono font-semibold tabular-nums whitespace-nowrap touch-manipulation`,
              surface === "island"
                ? effectiveStatus === "open"
                  ? "border border-transparent bg-transparent text-bull hover:not-disabled:bg-bull/12 hover:not-disabled:text-bull"
                  : effectiveStatus === "holiday_early_close" || effectiveStatus === "daily_break"
                    ? "border border-transparent bg-transparent text-warn hover:not-disabled:bg-warn/12 hover:not-disabled:text-warn"
                    : effectiveStatus === "weekend_closed"
                      ? "border border-transparent bg-transparent text-bear hover:not-disabled:bg-bear/12 hover:not-disabled:text-bear"
                      : effectiveStatus === "holiday_closed"
                        ? "border border-transparent bg-transparent text-info hover:not-disabled:bg-info/12 hover:not-disabled:text-info"
                        : "border border-transparent bg-transparent text-muted-foreground"
                : effectiveStatus === "open"
                  ? "border-bull/35 bg-bull/10 text-bull hover:not-disabled:bg-bull/15 hover:not-disabled:text-bull"
                  : effectiveStatus === "holiday_early_close"
                    ? "border-warn/40 bg-warn/15 text-warn hover:not-disabled:bg-warn/20 hover:not-disabled:text-warn"
                    : effectiveStatus === "weekend_closed"
                      ? "border-bear/40 bg-bear/15 text-bear hover:not-disabled:bg-bear/20 hover:not-disabled:text-bear"
                      : effectiveStatus === "daily_break"
                        ? "border-warn/40 bg-warn/15 text-warn hover:not-disabled:bg-warn/20 hover:not-disabled:text-warn"
                        : effectiveStatus === "holiday_closed"
                          ? "border-info/40 bg-info/15 text-info hover:not-disabled:bg-info/20 hover:not-disabled:text-info"
                          : "text-muted-foreground",
              className,
            )}
            title={
              effectiveClosed
                ? isVi
                  ? `Thị trường đóng cửa: ${status.localeReason.vi}`
                  : `Market closed: ${status.localeReason.en}`
                : effectiveStatus === "holiday_early_close"
                  ? (isVi ? status.localeReason.vi : status.localeReason.en) ??
                    (isVi ? "Đang mở cửa ngày lễ (thanh khoản mỏng)" : "Holiday session open (thin liquidity)")
                  : isVi
                    ? `Thị trường đang mở cửa (${profile.exchange})`
                    : `Market open (${profile.exchange})`
            }
          >
            {effectiveStatus === "open" ? (
              <>
                <span className="size-1.5 rounded-full bg-bull shrink-0 shadow-[0_0_8px_var(--bull)]" />
                <span className="hidden min-[380px]:inline">{isVi ? "MỞ" : "OPEN"}</span>
              </>
            ) : effectiveStatus === "holiday_early_close" ? (
              <>
                <CalendarIcon className="size-3 text-warn shrink-0" />
                <span className="hidden min-[380px]:inline">
                  {isHolidayLiveOverride
                    ? (isVi ? "LỄ·MỞ" : "HOL·LIVE")
                    : (isVi ? "LỄ" : "EARLY")}
                </span>
              </>
            ) : effectiveStatus === "weekend_closed" ? (
              <>
                <MoonIcon className="size-3 text-bear shrink-0" />
                <span className="hidden min-[380px]:inline">{isVi ? "ĐÓNG" : "CLOSED"}</span>
              </>
            ) : effectiveStatus === "daily_break" ? (
              <>
                <ClockIcon className="size-3 text-warn shrink-0" />
                <span className="hidden min-[380px]:inline">{isVi ? "NGHỈ" : "BREAK"}</span>
              </>
            ) : effectiveStatus === "holiday_closed" ? (
              <>
                <CalendarIcon className="size-3 text-info shrink-0" />
                <span className="hidden min-[380px]:inline">{isVi ? "NGHỈ LỄ" : "HOLIDAY"}</span>
              </>
            ) : (
              <>
                <ClockIcon className="size-3 text-muted-foreground shrink-0" />
                <span className="hidden min-[380px]:inline">{isVi ? "NGOÀI GIỜ" : "OFF"}</span>
              </>
            )}
          </Button>
        }
      />

      <PopoverContent
        align="start"
        sideOffset={6}
        className="w-[min(20rem,calc(100dvw-1rem))] sm:w-96 p-3.5 rounded-xl z-50 space-y-3"
      >
        {/* Header Strip */}
        <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary">
              <ClockIcon className="size-3.5" />
            </span>
            <div>
              <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <span>{profile.symbol}</span>
                <Badge variant="secondary" size="sm" className="h-4 px-1.5 text-[9px] font-mono">
                  {profile.exchange}
                </Badge>
              </div>
              <div className="text-[10px] text-muted-foreground mt-0.5">
                {profile.timezone}
              </div>
            </div>
          </div>

          <StatusBadgeMini status={effectiveStatus} isVi={isVi} />
        </div>

        {/* Live Reason / Countdown Banner */}
        <div className="rounded-lg border border-border/60 bg-muted/30 p-2.5 space-y-1">
          <div className="text-xs font-bold text-foreground">
            {effectiveClosed
              ? isVi
                ? status.localeReason.vi
                : status.localeReason.en
              : effectiveStatus === "holiday_early_close"
                ? isHolidayLiveOverride
                  ? isVi
                    ? `Sàn đang phát nến trực tiếp (${status.localeReason.vi})`
                    : `Live broker feed active (${status.localeReason.en})`
                  : (isVi ? status.localeReason.vi : status.localeReason.en) ??
                    (isVi ? "Đang mở cửa ngày lễ (thanh khoản mỏng)" : "Holiday session open (thin liquidity)")
                : isVi
                  ? "Thị trường đang mở cửa giao dịch bình thường"
                  : "Market is open for active trading"}
          </div>

          {status.countdown ? (
            <div className="text-[11px] font-mono font-bold text-primary flex items-center gap-1">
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
              <span className="text-[10px] text-muted-foreground font-normal ml-auto">
                {status.countdown.timeVN}
              </span>
            </div>
          ) : (
            <div className="text-[11px] text-bull font-semibold flex items-center gap-1">
              <ActivityIcon className="size-3 shrink-0" />
              <span>
                {isPerp247
                  ? isVi
                    ? "Perp 24/7/365 liên tục (Internal Pricing cuối tuần)"
                    : "Continuous 24/7/365 Perp (Internal weekend pricing)"
                  : isVi
                    ? "Giao dịch 24/7/365 liên tục"
                    : "Continuous 24/7/365 trading"}
              </span>
            </div>
          )}
        </div>

        {/* Toggle On-Chart Break Overlay */}
        {onIndicatorsChange && (
          <div className="flex items-center justify-between p-2 rounded-lg border border-border/60 bg-muted/20 hover:bg-muted/30 transition-colors">
            <div className="flex items-center gap-2 min-w-0 pr-2">
              <LayersIcon className="size-3.5 text-primary shrink-0" />
              <div>
                <div className="text-xs font-semibold text-foreground">
                  {isVi ? "Vùng nghỉ cuối tuần trên biểu đồ" : "Weekend & break overlays on chart"}
                </div>
                <div className="text-[10px] text-muted-foreground">
                  {isVi ? "Kẻ dọc hết phiên / sang ngày mới & vùng đóng cửa sàn" : "Session/day break lines & market closure overlays"}
                </div>
              </div>
            </div>
            <Switch
              checked={isBreaksEnabled}
              onCheckedChange={handleToggleBreaks}
              label={isVi ? "Vùng nghỉ cuối tuần trên biểu đồ" : "Weekend & break overlays on chart"}
            />
          </div>
        )}

        {/* 7-Day Mini Schedule Preview */}
        <div className="space-y-1.5 pt-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
            <span>{isVi ? "Lịch tuần (Giờ VN - UTC+7)" : "Weekly Schedule (VN Time - UTC+7)"}</span>
            <span className="font-mono text-[9px] font-normal">{isVi ? profile.scheduleSummaryVi : profile.scheduleSummaryEn}</span>
          </div>

          <div className="space-y-1">
            {weekly.map((d) => (
              <div key={d.dayOfWeek} className="flex items-center gap-1.5 text-[10px]">
                <span className={cn("w-6 font-mono font-bold shrink-0", d.isToday ? "text-primary" : "text-muted-foreground")}>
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
            <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <CalendarIcon className="size-3 text-info" />
              <span>{isVi ? "Lịch nghỉ lễ sắp tới của sàn" : "Upcoming Exchange Holidays"}</span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {holidays.slice(0, 2).map((h) => (
                <div key={h.date} className="rounded border border-border/60 bg-muted/30 p-1.5 text-[10px]">
                  <div className="flex items-center justify-between gap-1 font-mono font-bold text-foreground">
                    <span>{h.date}</span>
                    <span
                      className={cn(
                        "text-[9px] font-sans px-1 rounded",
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
        <div className="pt-2 border-t border-border/40 flex items-center justify-between text-[11px]">
          <span className="text-[10px] text-muted-foreground">
            {isVi ? "Cập nhật tự động theo múi giờ sàn" : "Auto DST-adjusted"}
          </span>

          <Link
            to="/macro"
            className="inline-flex items-center gap-1 text-primary hover:underline font-semibold text-xs"
            onClick={() => setOpen(false)}
          >
            <span>{isVi ? "Mở Sessions Hub" : "Sessions Hub"}</span>
            <ExternalLinkIcon className="size-3" />
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function StatusBadgeMini({ status, isVi }: { status: MarketStatusKind; isVi: boolean }) {
  switch (status) {
    case "open":
      return (
        <Badge variant="success" size="sm" dot className="font-bold text-[10px]">
          {isVi ? "ĐANG MỞ CỬA" : "OPEN"}
        </Badge>
      );
    case "holiday_early_close":
      return (
        <Badge variant="warning" size="sm" dot className="font-bold text-[10px]">
          {isVi ? "LỄ · MỞ CỬA" : "HOLIDAY OPEN"}
        </Badge>
      );
    case "weekend_closed":
      return (
        <Badge variant="destructive" size="sm" dot className="font-bold text-[10px]">
          {isVi ? "NGHỈ CUỐI TUẦN" : "WEEKEND"}
        </Badge>
      );
    case "daily_break":
      return (
        <Badge variant="warning" size="sm" dot className="font-bold text-[10px]">
          {isVi ? "NGHỈ BẢO TRÌ" : "DAILY BREAK"}
        </Badge>
      );
    case "holiday_closed":
      return (
        <Badge variant="info" size="sm" dot className="font-bold text-[10px]">
          {isVi ? "NGHỈ LỄ SÀN" : "HOLIDAY"}
        </Badge>
      );
    case "off_hours":
      return (
        <Badge variant="secondary" size="sm" dot className="font-bold text-[10px]">
          {isVi ? "NGOÀI PHIÊN" : "OFF HOURS"}
        </Badge>
      );
  }
}
