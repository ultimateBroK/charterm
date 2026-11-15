"use client";

import React, { useState, useEffect, useMemo } from "react";
import { Link } from "@tanstack/react-router";
import {
  ClockIcon,
  CalendarIcon,
  ExternalLinkIcon,
  InfoIcon,
  ActivityIcon,
  MoonIcon,
  LayersIcon,
} from "lucide-react";

import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Button } from "@/components/panelui/button";
import { DurationFlow } from "@/components/ui/number-flow";
import { Switch } from "@/components/ui/switch";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  getSymbolProfile,
  getSymbolMarketStatus,
  getSymbolWeeklySchedule,
  getSymbolUpcomingHolidays,
  type MarketStatusKind,
} from "@/lib/forex/market-schedule";
import type { IndicatorVisibility } from "@/lib/desk/indicator-profiles";

export interface ChartMarketStatusBadgeProps {
  symbol: string;
  indicators?: IndicatorVisibility;
  onIndicatorsChange?: (indicators: IndicatorVisibility) => void;
  className?: string;
}

export function ChartMarketStatusBadge({
  symbol,
  indicators,
  onIndicatorsChange,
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
  const profile = useMemo(() => getSymbolProfile(symbol), [symbol]);
  const status = useMemo(() => getSymbolMarketStatus(symbol, nowDate, locale), [symbol, nowDate, locale]);
  const weekly = useMemo(() => getSymbolWeeklySchedule(symbol, "utc7", nowDate), [symbol, nowDate]);
  const holidays = useMemo(() => getSymbolUpcomingHolidays(symbol, 4, nowDate), [symbol, nowDate]);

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
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={cn(
            "gap-1.5 px-2.5 py-0.5 h-11 pointer-fine:h-7 text-[11px] font-mono font-bold touch-manipulation",
            status.status === "open"
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400 hover:not-disabled:bg-emerald-500/20 hover:not-disabled:text-emerald-400"
              : status.status === "weekend_closed"
                ? "border-rose-500/40 bg-rose-500/15 text-rose-400 hover:not-disabled:bg-rose-500/25 hover:not-disabled:text-rose-400 shadow-[0_0_10px_rgba(244,63,94,0.25)]"
                : status.status === "daily_break"
                  ? "border-amber-500/40 bg-amber-500/15 text-amber-400 hover:not-disabled:bg-amber-500/25 hover:not-disabled:text-amber-400 shadow-[0_0_10px_rgba(245,158,11,0.25)]"
                  : status.status === "holiday_closed"
                    ? "border-purple-500/40 bg-purple-500/15 text-purple-400 hover:not-disabled:bg-purple-500/25 hover:not-disabled:text-purple-400 shadow-[0_0_10px_rgba(168,85,247,0.25)]"
                    : "border-border/60 bg-muted/40 text-muted-foreground hover:not-disabled:bg-muted/60 hover:not-disabled:text-muted-foreground",
            className,
          )}
          title={
            status.isClosed
              ? isVi
                ? `Thị trường đóng cửa: ${status.localeReason.vi}`
                : `Market closed: ${status.localeReason.en}`
              : isVi
                ? `Thị trường đang mở cửa (${profile.exchange})`
                : `Market open (${profile.exchange})`
          }
        >
          {status.status === "open" ? (
            <>
              <span className="size-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="hidden sm:inline">{profile.assetClass === "crypto" ? (isVi ? "24/7 Mở" : "24/7 Open") : (isVi ? "23/5 Mở" : "23/5 Open")}</span>
            </>
          ) : status.status === "weekend_closed" ? (
            <>
              <MoonIcon className="size-3 text-rose-400 shrink-0" />
              <span className="hidden sm:inline">{isVi ? "Nghỉ Cuối Tuần" : "Weekend Break"}</span>
            </>
          ) : status.status === "daily_break" ? (
            <>
              <ClockIcon className="size-3 text-amber-400 shrink-0" />
              <span className="hidden sm:inline">{isVi ? "Bảo Trì Giữa Ngày" : "Daily Break"}</span>
            </>
          ) : status.status === "holiday_closed" ? (
            <>
              <CalendarIcon className="size-3 text-purple-400 shrink-0" />
              <span className="hidden sm:inline">{isVi ? "Nghỉ Lễ Sàn" : "Holiday Halt"}</span>
            </>
          ) : (
            <>
              <ClockIcon className="size-3 text-muted-foreground shrink-0" />
              <span className="hidden sm:inline">{isVi ? "Ngoài Phiên" : "Off-hours"}</span>
            </>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="start"
        sideOffset={6}
        className="w-80 sm:w-96 p-3.5 rounded-xl border border-border/60 bg-black/95 text-foreground shadow-2xl backdrop-blur-md z-50 space-y-3"
      >
        {/* Header Strip */}
        <div className="flex items-center justify-between border-b border-border/40 pb-2.5">
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary">
              <ClockIcon className="size-3.5" />
            </span>
            <div>
              <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <span>{profile.symbol}</span>
                <span className="rounded bg-muted px-1.5 py-0.2 text-[9px] font-mono text-muted-foreground">
                  {profile.exchange}
                </span>
              </div>
              <div className="text-[10px] text-muted-foreground mt-0.5">
                {profile.timezone}
              </div>
            </div>
          </div>

          <StatusBadgeMini status={status.status} isVi={isVi} />
        </div>

        {/* Live Reason / Countdown Banner */}
        <div className="rounded-lg border border-border/40 bg-muted/20 p-2.5 space-y-1">
          <div className="text-xs font-bold text-foreground">
            {status.isClosed
              ? isVi
                ? status.localeReason.vi
                : status.localeReason.en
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
            <div className="text-[11px] text-emerald-400 font-semibold flex items-center gap-1">
              <ActivityIcon className="size-3 shrink-0" />
              <span>{isVi ? "Giao dịch 24/7/365 liên tục" : "Continuous 24/7/365 trading"}</span>
            </div>
          )}
        </div>

        {/* Toggle On-Chart Break Overlay */}
        {onIndicatorsChange && (
          <div className="flex items-center justify-between p-2 rounded-lg border border-border/40 bg-muted/10 hover:bg-muted/20 transition-colors">
            <div className="flex items-center gap-2 min-w-0 pr-2">
              <LayersIcon className="size-3.5 text-primary shrink-0" />
              <div>
                <div className="text-xs font-semibold text-foreground">
                  {isVi ? "Vùng nghỉ cuối tuần trên biểu đồ" : "Weekend & break overlays on chart"}
                </div>
                <div className="text-[10px] text-muted-foreground">
                  {isVi ? "Tô màu các vùng đóng cửa cuối tuần và bảo trì" : "Shade weekend gaps and maintenance breaks"}
                </div>
              </div>
            </div>
            <Switch
              checked={isBreaksEnabled}
              onCheckedChange={handleToggleBreaks}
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

                <div className="relative h-3 flex-1 rounded bg-black/60 border border-border/40 overflow-hidden">
                  {d.segments.map((seg, i) => {
                    const leftPct = (seg.startMin / 1440) * 100;
                    const widthPct = ((seg.endMin - seg.startMin) / 1440) * 100;
                    const colorClass =
                      seg.status === "open"
                        ? "bg-emerald-500/35"
                        : seg.status === "weekend_closed"
                          ? "bg-rose-500/30"
                          : seg.status === "daily_break"
                            ? "bg-amber-500/35"
                            : seg.status === "holiday_closed"
                              ? "bg-purple-500/35"
                              : "bg-muted/40";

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
        {profile.assetClass !== "crypto" && holidays.length > 0 && (
          <div className="space-y-1.5 pt-1 border-t border-border/30">
            <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <CalendarIcon className="size-3 text-purple-400" />
              <span>{isVi ? "Lịch nghỉ lễ sắp tới của sàn" : "Upcoming Exchange Holidays"}</span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {holidays.slice(0, 2).map((h) => (
                <div key={h.date} className="rounded border border-border/40 bg-muted/20 p-1.5 text-[10px]">
                  <div className="font-mono font-bold text-foreground">{h.date}</div>
                  <div className="text-muted-foreground truncate">{isVi ? h.nameVi : h.nameEn}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Footer Link to Macro Hub */}
        <div className="pt-2 border-t border-border/30 flex items-center justify-between text-[11px]">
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
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
          <span className="size-1.5 rounded-full bg-emerald-400 animate-pulse" />
          {isVi ? "ĐANG MỞ CỬA" : "OPEN"}
        </span>
      );
    case "weekend_closed":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-400">
          <span className="size-1.5 rounded-full bg-rose-400" />
          {isVi ? "NGHỈ CUỐI TUẦN" : "WEEKEND"}
        </span>
      );
    case "daily_break":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-400">
          <span className="size-1.5 rounded-full bg-amber-400 animate-pulse" />
          {isVi ? "NGHỈ BẢO TRÌ" : "DAILY BREAK"}
        </span>
      );
    case "holiday_closed":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-purple-500/40 bg-purple-500/15 px-2 py-0.5 text-[10px] font-bold text-purple-400">
          <span className="size-1.5 rounded-full bg-purple-400" />
          {isVi ? "NGHỈ LỄ SÀN" : "HOLIDAY"}
        </span>
      );
    case "off_hours":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-border/50 bg-muted/40 px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
          <span className="size-1.5 rounded-full bg-muted-foreground" />
          {isVi ? "NGOÀI PHIÊN" : "OFF HOURS"}
        </span>
      );
  }
}
