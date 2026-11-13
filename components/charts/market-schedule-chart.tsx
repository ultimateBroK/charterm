"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  ClockIcon,
  CalendarIcon,
  AlertCircleIcon,
  CheckCircle2Icon,
  ShieldAlertIcon,
  GlobeIcon,
  ActivityIcon,
  LayersIcon,
  CoinsIcon,
  FlameIcon,
  TrendingUpIcon,
  InfoIcon,
} from "lucide-react";

import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
  getSymbolProfile,
  getSymbolMarketStatus,
  getSymbolWeeklySchedule,
  getSymbolUpcomingHolidays,
  type AssetClass,
  type MarketStatusKind,
  type DaySchedule,
  type ScheduleSegment,
} from "@/lib/forex/market-schedule";
import { FOREX_PAIRS, type ForexSymbol } from "@/lib/forex/instruments";

export interface MarketScheduleChartProps {
  initialSymbol?: string;
  onSymbolChange?: (symbol: string) => void;
  className?: string;
}

const CATEGORY_LIST = [
  { id: "all", labelVi: "Tất cả", labelEn: "All", icon: LayersIcon },
  { id: "metals", labelVi: "Kim loại / Vàng", labelEn: "Metals", icon: CoinsIcon },
  { id: "forex", labelVi: "Forex", labelEn: "Forex", icon: GlobeIcon },
  { id: "crypto", labelVi: "Crypto 24/7", labelEn: "Crypto", icon: CoinsIcon },
  { id: "indices", labelVi: "Chỉ số", labelEn: "Indices", icon: TrendingUpIcon },
  { id: "commodities", labelVi: "Hàng hóa / Dầu", labelEn: "Commodities", icon: FlameIcon },
] as const;

const POPULAR_SYMBOLS = [
  "XAUUSD",
  "BTCUSD",
  "EURUSD",
  "GBPUSD",
  "USDJPY",
  "ETHUSD",
  "NAS100",
  "US30",
  "GER40",
  "UK100",
  "XTIUSD",
];

const HOUR_TICKS = [0, 3, 6, 9, 12, 15, 18, 21, 24];

export function MarketScheduleChart({
  initialSymbol = "XAUUSD",
  onSymbolChange,
  className,
}: MarketScheduleChartProps) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";

  const [symbol, setSymbol] = useState(initialSymbol);
  const [timezoneMode, setTimezoneMode] = useState<"utc7" | "utc" | "exchange">("utc7");
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [hoveredSegment, setHoveredSegment] = useState<{
    segment: ScheduleSegment;
    dayName: string;
    clientX: number;
    clientY: number;
  } | null>(null);

  // Synchronize internal symbol when initialSymbol changes
  useEffect(() => {
    if (initialSymbol && initialSymbol !== symbol) {
      setSymbol(initialSymbol);
    }
  }, [initialSymbol]);

  const handleSelectSymbol = (newSym: string) => {
    setSymbol(newSym);
    onSymbolChange?.(newSym);
  };

  // Live timer tick every 10 seconds for real-time needle and countdown
  const [nowTs, setNowTs] = useState<number>(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowTs(Date.now()), 10_000);
    return () => clearInterval(id);
  }, []);

  const nowDate = useMemo(() => new Date(nowTs), [nowTs]);
  const profile = useMemo(() => getSymbolProfile(symbol), [symbol]);
  const status = useMemo(() => getSymbolMarketStatus(symbol, nowDate, locale), [symbol, nowDate, locale]);
  const weekly = useMemo(
    () => getSymbolWeeklySchedule(symbol, timezoneMode, nowDate),
    [symbol, timezoneMode, nowDate],
  );
  const holidays = useMemo(
    () => getSymbolUpcomingHolidays(symbol, 6, nowDate),
    [symbol, nowDate],
  );

  // Calculate current needle position in selected timezone
  const currentMinuteOfDay = useMemo(() => {
    const targetTz =
      timezoneMode === "exchange"
        ? profile.timezone
        : timezoneMode === "utc"
          ? "UTC"
          : "Asia/Ho_Chi_Minh";

    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: targetTz,
      hour: "numeric",
      minute: "numeric",
      hour12: false,
    }).formatToParts(nowDate);

    const rawHour = parseInt(parts.find((p) => p.type === "hour")?.value || "0", 10);
    const hour = rawHour === 24 ? 0 : rawHour;
    const min = parseInt(parts.find((p) => p.type === "minute")?.value || "0", 10);
    return hour * 60 + min;
  }, [nowDate, timezoneMode, profile.timezone]);

  // Filter available symbols based on active category
  const filteredSymbols = useMemo(() => {
    const all = Object.keys(FOREX_PAIRS) as ForexSymbol[];
    if (activeCategory === "all") return all;
    return all.filter((s) => {
      const p = getSymbolProfile(s);
      if (activeCategory === "metals") return p.assetClass === "metals";
      if (activeCategory === "forex") return p.assetClass === "forex";
      if (activeCategory === "crypto") return p.assetClass === "crypto";
      if (activeCategory === "indices")
        return (
          p.assetClass === "indices_us" ||
          p.assetClass === "indices_eu" ||
          p.assetClass === "indices_asia" ||
          p.assetClass === "index_currency"
        );
      if (activeCategory === "commodities") return p.assetClass === "commodities";
      return true;
    });
  }, [activeCategory]);

  return (
    <div
      className={cn(
        "glass-surface flex flex-col rounded-2xl border border-border/40 bg-card/70 p-2.5 sm:p-3 text-foreground shadow-sm backdrop-blur-md",
        className,
      )}
    >
      {/* ── 1. HEADER & CONTROLS ────────────────────────────────────────── */}
      <div className="flex flex-col gap-2 border-b border-border/30 pb-2 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary">
              <ClockIcon className="size-3.5" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-bold tracking-tight text-foreground flex items-center gap-2 truncate">
                {t.marketSchedule.cardTitle}
                <span className="rounded-md border border-primary/30 bg-primary/15 px-1.5 py-0 font-mono text-[10.5px] font-semibold text-primary">
                  {profile.symbol}
                </span>
              </h3>
              <p className="hidden xl:block text-[11px] text-muted-foreground truncate">
                {t.marketSchedule.cardDescription}
              </p>
            </div>
          </div>

          {/* Timezone Switcher */}
          <div className="flex items-center gap-0.5 rounded-lg border border-border/40 bg-muted/20 p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setTimezoneMode("utc7")}
              className={cn(
                "rounded-md px-2 py-0.5 text-[11px] font-semibold transition-all cursor-pointer",
                timezoneMode === "utc7"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t.marketSchedule.tzUtc7}
            </button>
            <button
              type="button"
              onClick={() => setTimezoneMode("utc")}
              className={cn(
                "rounded-md px-2 py-0.5 text-[11px] font-semibold transition-all cursor-pointer",
                timezoneMode === "utc"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t.marketSchedule.tzUtc}
            </button>
            <button
              type="button"
              onClick={() => setTimezoneMode("exchange")}
              className={cn(
                "rounded-md px-2 py-0.5 text-[11px] font-semibold transition-all cursor-pointer",
                timezoneMode === "exchange"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
              title={`Múi giờ sàn: ${profile.timezone}`}
            >
              {t.marketSchedule.tzExchange}
            </button>
          </div>
        </div>

        {/* Category Pills & Popular Symbols */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-1.5">
          {/* Categories */}
          <div className="flex items-center gap-1 overflow-x-auto scrollbar-none pb-0.5 sm:pb-0 sm:flex-wrap">
            {CATEGORY_LIST.map((cat) => {
              const Icon = cat.icon;
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={cn(
                    "flex items-center gap-1 rounded-md px-2 py-1 sm:py-0.5 text-[10.5px] font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 touch-manipulation",
                    isActive
                      ? "border border-primary/40 bg-primary-soft text-primary font-semibold shadow-xs"
                      : "border border-border/35 bg-muted/20 text-muted-foreground hover:bg-muted/40 hover:text-foreground",
                  )}
                >
                  <Icon className="size-3 shrink-0" />
                  {isVi ? cat.labelVi : cat.labelEn}
                </button>
              );
            })}
          </div>

          {/* Quick Symbol Chips */}
          <div className="flex items-center gap-1 overflow-x-auto scrollbar-none pb-0.5 sm:pb-0 sm:flex-wrap">
            <span className="text-[10.5px] font-medium text-muted-foreground mr-0.5 hidden sm:inline shrink-0">
              {t.marketSchedule.selectSymbol}:
            </span>
            {filteredSymbols.slice(0, 8).map((s) => {
              const isSelected = s === symbol;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => handleSelectSymbol(s)}
                  className={cn(
                    "rounded px-2 py-1 sm:px-1.5 sm:py-0.5 font-mono text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 touch-manipulation",
                    isSelected
                      ? "border border-primary bg-primary text-primary-foreground shadow-xs"
                      : "border border-border/50 bg-muted/20 text-muted-foreground hover:border-border hover:bg-muted/40 hover:text-foreground",
                  )}
                >
                  {s}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── 2. 2-COLUMN COCKPIT BODY: 7-DAY GANTT (LEFT) | STATUS & HOLIDAYS (RIGHT) ─ */}
      <div className="lg:flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_290px] xl:grid-cols-[minmax(0,1fr)_330px] gap-2.5 pt-2">
        {/* LEFT: 7-DAY VISUAL GANTT TIMELINE CHART */}
        <div className="flex flex-col justify-between lg:min-h-0 rounded-xl border border-border/50 bg-background/60 p-2.5 sm:p-3">
          <div className="overflow-x-auto scrollbar-thin lg:min-h-0">
            <div className="space-y-1.5 min-w-[440px] sm:min-w-0">
              {/* Time Axis Header */}
              <div className="grid grid-cols-[54px_1fr] sm:grid-cols-[72px_1fr] items-center gap-2 px-1">
                <div className="text-[10px] font-bold text-muted-foreground uppercase">
                  {isVi ? "Thứ / Ngày" : "Day"}
                </div>

                <div className="relative flex justify-between text-[10px] font-mono text-muted-foreground/80 px-1 tabular-nums">
                  {HOUR_TICKS.map((h) => (
                    <span key={h} className="translate-x-[-50%] first:translate-x-0 last:translate-x-[-100%]">
                      <span className="sm:hidden">{h < 10 ? `0${h}` : h}</span>
                      <span className="hidden sm:inline">{h < 10 ? `0${h}:00` : `${h}:00`}</span>
                    </span>
                  ))}
                </div>
              </div>

            {/* 7 Days Grid */}
            <div className="space-y-1">
              {weekly.map((day) => {
                const isToday = day.isToday;
                const needlePct = (currentMinuteOfDay / 1440) * 100;

                return (
                  <div
                    key={day.dayOfWeek}
                    className={cn(
                      "grid grid-cols-[54px_1fr] sm:grid-cols-[72px_1fr] items-center gap-2 rounded-lg px-1.5 py-0.5 transition-colors",
                      isToday
                        ? "bg-muted/30 border border-primary/30 shadow-xs"
                        : "hover:bg-muted/15 border border-transparent",
                    )}
                  >
                    {/* Day Label */}
                    <div className="flex items-center gap-1 min-w-0">
                      <span
                        className={cn(
                          "font-mono text-[11px] font-bold",
                          isToday ? "text-primary" : "text-foreground",
                        )}
                      >
                        {isVi ? day.shortNameVi : day.shortNameEn}
                      </span>
                      {isToday && (
                        <span className="hidden sm:inline-block rounded bg-primary/20 px-1 py-0 text-[8.5px] font-bold text-primary uppercase">
                          {t.marketSchedule.today}
                        </span>
                      )}
                    </div>

                    {/* 24h Bar Track */}
                    <div className="relative h-6 sm:h-7 w-full rounded-md bg-card/60 border border-border/40 overflow-hidden select-none">
                      {/* Subtle 3-hour grid vertical lines */}
                      {HOUR_TICKS.slice(1, -1).map((h) => (
                        <div
                          key={h}
                          className="absolute top-0 bottom-0 w-px bg-border/25 pointer-events-none"
                          style={{ left: `${(h / 24) * 100}%` }}
                        />
                      ))}

                      {/* Render Segments */}
                      {day.segments.map((seg, idx) => {
                        const leftPct = (seg.startMin / 1440) * 100;
                        const widthPct = ((seg.endMin - seg.startMin) / 1440) * 100;
                        const style = getSegmentStyle(seg.status);

                        return (
                          <div
                            key={`${day.dayOfWeek}-${idx}-${seg.startMin}`}
                            className={cn(
                              "absolute top-0.5 bottom-0.5 rounded-sm transition-opacity cursor-pointer group",
                              style.bg,
                              style.border,
                            )}
                            style={{
                              left: `${leftPct}%`,
                              width: `${widthPct}%`,
                            }}
                            onMouseEnter={(e) => {
                              const rect = e.currentTarget.getBoundingClientRect();
                              setHoveredSegment({
                                segment: seg,
                                dayName: isVi ? day.dayNameVi : day.dayNameEn,
                                clientX: rect.left + rect.width / 2,
                                clientY: rect.top,
                              });
                            }}
                            onMouseLeave={() => setHoveredSegment(null)}
                          >
                            {/* Segment label inside bar if width permits */}
                            {widthPct > 18 && (
                              <span
                                className={cn(
                                  "absolute inset-0 flex items-center justify-center text-[9.5px] font-bold truncate px-1",
                                  style.text,
                                )}
                              >
                                {seg.targetTimeRange}
                              </span>
                            )}
                          </div>
                        );
                      })}

                      {/* Current Time Needle on Active Day */}
                      {isToday && (
                        <div
                          className="absolute top-0 bottom-0 z-20 flex flex-col items-center pointer-events-none"
                          style={{ left: `${needlePct}%` }}
                        >
                          <div className="w-0.5 h-full bg-white shadow-[0_0_8px_#ffffff]" />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            </div>
          </div>

          {/* Legend */}
          <div className="mt-2 flex flex-wrap items-center justify-center gap-3 pt-2 border-t border-border/30 text-[10.5px] shrink-0">
            <div className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-emerald-500/30 border border-emerald-500/60" />
              <span className="text-muted-foreground">{t.marketSchedule.legendTradingHours}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-amber-500/30 border border-amber-500/60" />
              <span className="text-muted-foreground">{t.marketSchedule.legendDailyBreak}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-rose-500/30 border border-rose-500/60" />
              <span className="text-muted-foreground">{t.marketSchedule.legendWeekendClose}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-purple-500/30 border border-purple-500/60" />
              <span className="text-muted-foreground">{t.marketSchedule.legendHoliday}</span>
            </div>
          </div>
        </div>

        {/* RIGHT RAIL: LIVE STATUS + UPCOMING HOLIDAYS */}
        <div className="flex flex-col gap-2 lg:min-h-0">
          {/* Live Status & Countdown */}
          <div className="rounded-xl border border-border/50 bg-background/60 p-3 shrink-0 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <StatusBadge status={status.status} isVi={isVi} />
              <span className="font-mono text-[10px] text-muted-foreground truncate">
                {timezoneMode === "utc7"
                  ? `${status.currentTimeVN} (UTC+7)`
                  : timezoneMode === "exchange"
                    ? `${status.currentTimeExchange} (${profile.timezone.split("/")[1] ?? "Exch"})`
                    : `${status.currentTimeUTC} UTC`}
              </span>
            </div>

            <div className="text-[11px] font-semibold text-foreground leading-snug">
              {status.isClosed
                ? isVi
                  ? status.localeReason.vi
                  : status.localeReason.en
                : isVi
                  ? "Thị trường đang trong phiên giao dịch mở cửa"
                  : "Market is actively open for trading"}
            </div>

            {status.countdown ? (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-primary/20 bg-primary/5 px-2.5 py-1.5">
                <span className="flex items-center gap-1.5 text-[11px] font-bold text-primary truncate">
                  <ClockIcon className="size-3 shrink-0" />
                  {isVi ? status.countdown.formattedVi : status.countdown.formattedEn}
                </span>
                <span className="font-mono text-[10px] text-muted-foreground shrink-0">
                  {timezoneMode === "utc7"
                    ? status.countdown.timeVN
                    : status.countdown.timeExchange}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1.5">
                <CheckCircle2Icon className="size-3 text-emerald-400 shrink-0" />
                <span className="text-[11px] font-semibold text-emerald-400">
                  {isVi ? "Giao dịch 24/7/365 liên tục" : "Continuous 24/7/365 trading"}
                </span>
              </div>
            )}

            <div className="border-t border-border/30 pt-1.5 text-[10.5px] text-muted-foreground space-y-0.5">
              <div className="flex items-center gap-1">
                <InfoIcon className="size-3 text-primary shrink-0" />
                <span className="line-clamp-2">{isVi ? profile.scheduleSummaryVi : profile.scheduleSummaryEn}</span>
              </div>
              <div className="text-[10px] text-muted-foreground/80 truncate">
                {profile.exchange} · {profile.timezone}
              </div>
            </div>
          </div>

          {/* Upcoming Holidays */}
          <div className="flex flex-col lg:flex-1 lg:min-h-0 rounded-xl border border-border/50 bg-background/60 p-3">
            <div className="flex items-center justify-between gap-2 mb-2 shrink-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <CalendarIcon className="size-3.5 text-purple-400 shrink-0" />
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-foreground truncate">
                  {t.marketSchedule.upcomingHolidaysTitle}
                </h4>
              </div>
              <span className="text-[10px] text-muted-foreground truncate max-w-[92px] shrink-0">
                {profile.exchange.split(" (")[0]}
              </span>
            </div>

            {profile.assetClass === "crypto" ? (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-2.5">
                <ActivityIcon className="size-4 text-emerald-400 shrink-0" />
                <p className="text-[11px] text-muted-foreground">
                  {t.marketSchedule.cryptoContinuousDesc}
                </p>
              </div>
            ) : holidays.length === 0 ? (
              <div className="py-3 text-center text-[11px] text-muted-foreground">
                {t.marketSchedule.noUpcomingHolidays}
              </div>
            ) : (
              <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto scrollbar-thin divide-y divide-border/40">
                {holidays.map((h) => (
                  <div
                    key={h.date}
                    className={cn(
                      "flex items-center justify-between gap-2 px-1.5 py-1.5 transition-colors first:pt-0.5 last:pb-0.5",
                      h.isToday
                        ? "rounded-md bg-purple-500/15 px-2"
                        : "hover:bg-muted/20",
                    )}
                    title={`${h.date} · ${isVi ? h.nameVi : h.nameEn}`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[10.5px] font-bold text-foreground shrink-0 tabular-nums">
                        {h.date.slice(5)}
                      </span>
                      <span className="text-[10.5px] text-muted-foreground truncate">
                        {isVi ? h.nameVi : h.nameEn}
                      </span>
                    </div>

                    <div className="shrink-0">
                      {h.isToday ? (
                        <span className="rounded bg-purple-500 px-1.5 py-0 text-[9px] font-bold text-white uppercase">
                          {t.marketSchedule.today}
                        </span>
                      ) : (
                        <span className="rounded border border-border/50 bg-muted/30 px-1.5 py-0 font-mono text-[9.5px] text-muted-foreground tabular-nums">
                          {h.daysAway > 0
                            ? `${h.daysAway}d`
                            : t.marketSchedule.today}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── TOOLTIP HOVER ─────────────────────────────────────────────── */}
      {hoveredSegment && (
        <div
          className="fixed z-50 pointer-events-none -translate-x-1/2 -translate-y-[120%] rounded-lg border border-border/60 bg-popover/95 px-3 py-2 text-xs text-popover-foreground shadow-2xl backdrop-blur-md"
          style={{
            left: `${hoveredSegment.clientX}px`,
            top: `${hoveredSegment.clientY}px`,
          }}
        >
          <div className="font-bold flex items-center gap-1.5">
            <span
              className={cn(
                "size-2 rounded-full",
                getSegmentStyle(hoveredSegment.segment.status).dot,
              )}
            />
            {isVi ? hoveredSegment.segment.labelVi : hoveredSegment.segment.labelEn}
          </div>
          <div className="text-[11px] text-muted-foreground mt-0.5 font-mono">
            {hoveredSegment.dayName}: {hoveredSegment.segment.targetTimeRange} (
            {timezoneMode === "utc7"
              ? "Giờ VN"
              : timezoneMode === "utc"
                ? "UTC"
                : "Sở GD"}
            )
          </div>
        </div>
      )}
    </div>
  );
}

// ── HELPER SUBCOMPONENTS & STYLES ──────────────────────────────────────────

function StatusBadge({ status, isVi }: { status: MarketStatusKind; isVi: boolean }) {
  switch (status) {
    case "open":
      return (
        <span className="flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.2)]">
          <span className="size-2 rounded-full bg-emerald-400 animate-pulse" />
          {isVi ? "ĐANG MỞ CỬA" : "MARKET OPEN"}
        </span>
      );
    case "weekend_closed":
      return (
        <span className="flex items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/15 px-3 py-1 text-xs font-bold text-rose-400 shadow-[0_0_12px_rgba(244,63,94,0.2)]">
          <span className="size-2 rounded-full bg-rose-400" />
          {isVi ? "NGHỈ CUỐI TUẦN" : "WEEKEND CLOSED"}
        </span>
      );
    case "daily_break":
      return (
        <span className="flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-400 shadow-[0_0_12px_rgba(245,158,11,0.2)]">
          <span className="size-2 rounded-full bg-amber-400 animate-pulse" />
          {isVi ? "NGHỈ BẢO TRÌ" : "DAILY BREAK"}
        </span>
      );
    case "holiday_closed":
      return (
        <span className="flex items-center gap-1.5 rounded-full border border-purple-500/40 bg-purple-500/15 px-3 py-1 text-xs font-bold text-purple-400 shadow-[0_0_12px_rgba(168,85,247,0.2)]">
          <span className="size-2 rounded-full bg-purple-400" />
          {isVi ? "NGHỈ LỄ SÀN" : "HOLIDAY HALT"}
        </span>
      );
    case "off_hours":
      return (
        <span className="flex items-center gap-1.5 rounded-full border border-border/50 bg-muted/40 px-3 py-1 text-xs font-bold text-muted-foreground">
          <span className="size-2 rounded-full bg-muted-foreground" />
          {isVi ? "NGOÀI PHIÊN" : "OFF HOURS"}
        </span>
      );
  }
}

function getSegmentStyle(status: MarketStatusKind) {
  switch (status) {
    case "open":
      return {
        bg: "bg-emerald-500/25 hover:bg-emerald-500/35",
        border: "border border-emerald-500/50",
        text: "text-emerald-300",
        dot: "bg-emerald-400",
      };
    case "daily_break":
      return {
        bg: "bg-amber-500/25 hover:bg-amber-500/35",
        border: "border border-amber-500/50",
        text: "text-amber-300",
        dot: "bg-amber-400",
      };
    case "weekend_closed":
      return {
        bg: "bg-rose-500/20 hover:bg-rose-500/30",
        border: "border border-rose-500/40",
        text: "text-rose-300",
        dot: "bg-rose-400",
      };
    case "holiday_closed":
      return {
        bg: "bg-purple-500/25 hover:bg-purple-500/35",
        border: "border border-purple-500/50",
        text: "text-purple-300",
        dot: "bg-purple-400",
      };
    case "off_hours":
      return {
        bg: "bg-muted/40 hover:bg-muted/60",
        border: "border border-border/50",
        text: "text-muted-foreground",
        dot: "bg-muted-foreground",
      };
  }
}
