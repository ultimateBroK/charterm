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

import { Popover, PopoverContent, PopoverTrigger } from "@/components/panelui/popover";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
  FROSTED_CARD_SURFACE,
  FROSTED_PANEL_CARD,
} from "@/components/panelui/frosted-surface";
import {
  getSymbolProfile,
  getSymbolMarketStatus,
  getSymbolWeeklySchedule,
  getSymbolUpcomingHolidays,
  type AssetClass,
  type MarketStatusKind,
  type DaySchedule,
} from "@/lib/forex/market-schedule";
import { FOREX_PAIRS, type ForexSymbol } from "@/lib/forex/instruments";

export interface MarketScheduleChartProps {
  initialSymbol?: string;
  onSymbolChange?: (symbol: string) => void;
  embedded?: boolean;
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
  "EURUSD",
  "GBPUSD",
  "USDJPY",
  "BTCUSD",
  "ETHUSD",
  "NAS100",
  "US30",
];

const HOUR_TICKS = [0, 3, 6, 9, 12, 15, 18, 21, 24];

export function MarketScheduleChart({
  initialSymbol = "XAUUSD",
  onSymbolChange,
  embedded = false,
  className,
}: MarketScheduleChartProps) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";

  const [symbol, setSymbol] = useState(initialSymbol);
  const [timezoneMode, setTimezoneMode] = useState<"utc7" | "utc" | "exchange">("utc7");
  const [activeCategory, setActiveCategory] = useState<string>("all");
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

  // Filter available symbols based on active category, keeping popular & active symbols visible
  const filteredSymbols = useMemo(() => {
    const all = Object.keys(FOREX_PAIRS) as ForexSymbol[];
    if (activeCategory === "all") {
      const popular = POPULAR_SYMBOLS.filter((s) => all.includes(s as ForexSymbol));
      const rest = all.filter((s) => !popular.includes(s));
      return [...popular, ...rest];
    }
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

  const visibleSymbols = useMemo(() => {
    const slice = filteredSymbols.slice(0, 8);
    if (filteredSymbols.includes(symbol as ForexSymbol) && !slice.includes(symbol as ForexSymbol)) {
      return [symbol, ...slice.slice(0, 7)];
    }
    return slice;
  }, [filteredSymbols, symbol]);

  const activeClockMeta = useMemo(() => {
    if (timezoneMode === "utc7") {
      const [datePart, timePart] = status.currentTimeVN.split(" ");
      return { date: datePart ?? "", time: timePart ?? status.currentTimeVN, tz: "UTC+7" };
    }
    if (timezoneMode === "exchange") {
      const [datePart, timePart] = status.currentTimeExchange.split(" ");
      const city = (profile.timezone.split("/")[1] ?? "Exch").replaceAll("_", " ");
      return { date: datePart ?? "", time: timePart ?? status.currentTimeExchange, tz: city };
    }
    const [datePart, timePart] = status.currentTimeUTC.split(" ");
    return { date: datePart ?? "", time: timePart ?? status.currentTimeUTC, tz: "UTC" };
  }, [timezoneMode, status.currentTimeVN, status.currentTimeExchange, status.currentTimeUTC, profile.timezone]);

  const exchangeShortName = profile.exchange.split(" (")[0];

  return (
    <div
      className={cn(
        "flex w-full min-w-0 flex-col text-foreground",
        embedded
          ? "p-3 sm:p-5 gap-3"
          : cn("rounded-2xl p-3 sm:p-4 gap-3", FROSTED_CARD_SURFACE),
        className,
      )}
    >
      {/* ── 1. HEADER & CONTROLS ────────────────────────────────────────── */}
      <div className="flex w-full min-w-0 flex-col gap-2.5 border-b border-border/40 dark:border-white/[0.08] pb-3 shrink-0">
        <div
          className={cn(
            "flex w-full min-w-0 flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5",
            embedded && "lg:pe-11",
          )}
        >
          <div className={cn("flex min-w-0 lg:flex-1 items-start sm:items-center gap-2.5", embedded && "pe-10 lg:pe-0")}>
            <span className="mt-0.5 sm:mt-0 flex size-8 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary dark:bg-primary/[0.12] dark:border-primary/35">
              <ClockIcon className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-heading sm:text-[15px] font-semibold leading-snug tracking-tight text-foreground flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="min-w-0">{t.marketSchedule.cardTitle}</span>
                <span className="rounded-md border border-primary/30 bg-primary/12 px-1.5 py-0.5 font-mono text-micro font-semibold leading-none text-primary shrink-0">
                  {profile.symbol}
                </span>
              </h3>
              <p className="hidden lg:block text-xs text-muted-foreground leading-snug mt-1">
                {t.marketSchedule.cardDescription}
              </p>
            </div>
          </div>

          {/* Timezone Switcher */}
          <div className="w-full lg:w-auto max-w-full min-w-0 overflow-x-auto scrollbar-none shrink-0">
            <ButtonGroup aria-label={isVi ? "Múi giờ" : "Timezone"} className="w-full sm:w-fit max-sm:justify-between shrink-0">
              <Button
                variant="ghost"
                size="xs"
                aria-pressed={timezoneMode === "utc7"}
                onClick={() => setTimezoneMode("utc7")}
                className="h-8 px-2 text-micro font-semibold whitespace-nowrap"
              >
                <span className="sm:hidden">UTC+7</span><span className="hidden sm:inline">{t.marketSchedule.tzUtc7}</span>
              </Button>
              <Button
                variant="ghost"
                size="xs"
                aria-pressed={timezoneMode === "utc"}
                onClick={() => setTimezoneMode("utc")}
                className="h-8 px-2 text-micro font-semibold whitespace-nowrap"
              >
                <span className="sm:hidden">UTC</span><span className="hidden sm:inline">{t.marketSchedule.tzUtc}</span>
              </Button>
              <Button
                variant="ghost"
                size="xs"
                aria-pressed={timezoneMode === "exchange"}
                onClick={() => setTimezoneMode("exchange")}
                className="h-8 px-2 text-micro font-semibold whitespace-nowrap"
                title={profile.timezone}
              >
                <span className="sm:hidden">{isVi ? "Giờ sàn" : "Exchange"}</span><span className="hidden sm:inline">{t.marketSchedule.tzExchange}</span>
              </Button>
            </ButtonGroup>
          </div>
        </div>

        {/* Category Pills & Quick Symbol Chips */}
        <div className="flex w-full min-w-0 flex-col xl:flex-row xl:items-center xl:justify-between gap-2">
          <div className="grid grid-cols-2 gap-2 sm:hidden">
            <select
              className="h-9 rounded-lg border border-border bg-card px-2 text-xs"
              aria-label={isVi ? "Nhóm tài sản" : "Asset categories"}
              value={activeCategory}
              onChange={(e) => setActiveCategory(e.target.value)}
            >
              {CATEGORY_LIST.map((cat) => (
                <option key={cat.id} value={cat.id}>{isVi ? cat.labelVi : cat.labelEn}</option>
              ))}
            </select>
            <select
              className="h-9 rounded-lg border border-border bg-card px-2 font-mono text-xs"
              aria-label={t.marketSchedule.selectSymbol}
              value={visibleSymbols.includes(symbol) ? symbol : ""}
              onChange={(e) => handleSelectSymbol(e.target.value)}
            >
              <option disabled value="">{t.marketSchedule.selectSymbol}</option>
              {visibleSymbols.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          {/* Categories */}
          <div className="hidden sm:block w-full xl:w-auto max-w-full min-w-0 overflow-x-auto scrollbar-thin">
            <ButtonGroup
              aria-label={isVi ? "Nhóm tài sản" : "Asset categories"}
              className="w-fit shrink-0"
            >
              {CATEGORY_LIST.map((cat) => {
                const Icon = cat.icon;
                const isActive = activeCategory === cat.id;
                return (
                  <Button
                    key={cat.id}
                    variant="ghost"
                    size="xs"
                    aria-pressed={isActive}
                    onClick={() => setActiveCategory(cat.id)}
                    className="h-7 gap-1 px-2 text-micro font-medium whitespace-nowrap shrink-0 touch-manipulation"
                  >
                    <Icon className="size-3 shrink-0" />
                    {isVi ? cat.labelVi : cat.labelEn}
                  </Button>
                );
              })}
            </ButtonGroup>
          </div>

          {/* Quick Symbol Chips */}
          <div className="hidden sm:block w-full xl:w-auto max-w-full min-w-0 overflow-x-auto scrollbar-thin">
            <ButtonGroup
              aria-label={t.marketSchedule.selectSymbol}
              className="w-fit shrink-0"
            >
              {visibleSymbols.map((s) => {
                const isSelected = s === symbol;
                return (
                  <Button
                    key={s}
                    variant="ghost"
                    size="xs"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectSymbol(s)}
                    className={cn(
                      "h-7 px-2 font-mono text-micro font-semibold whitespace-nowrap shrink-0 touch-manipulation",
                      isSelected && "text-primary!",
                    )}
                  >
                    {s}
                  </Button>
                );
              })}
            </ButtonGroup>
          </div>
        </div>
      </div>

      {/* ── 2. 2-COLUMN COCKPIT BODY: 7-DAY GANTT (LEFT) | STATUS & HOLIDAYS (RIGHT) ─ */}
      <div className="w-full min-w-0 lg:flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_348px] gap-3">
        {/* LEFT: 7-DAY VISUAL GANTT TIMELINE CHART */}
        <div
          className={cn(
            "flex w-full min-w-0 flex-col justify-between lg:min-h-0 rounded-2xl p-3 sm:p-4 dark:bg-[rgb(0_0_0/0.62)] dark:border-white/[0.08]",
            FROSTED_PANEL_CARD,
          )}
        >
          <div className="w-full min-w-0 overflow-x-auto scrollbar-thin lg:min-h-0">
            <div className="space-y-2 min-w-0">
              {/* Time Axis Header */}
              <div className="grid grid-cols-[30px_1fr] sm:grid-cols-[72px_1fr] items-center gap-2.5 px-1.5">
                <div className="font-mono text-micro font-semibold text-muted-foreground/75 uppercase">
                  {isVi ? "Ngày" : "Day"}
                </div>

                <div className="relative h-4 w-full text-micro font-mono text-muted-foreground/75 tabular-nums">
                  {HOUR_TICKS.map((h) => (
                    <span
                      key={h}
                      className={cn(
                        "absolute top-0 leading-none",
                        h % 6 !== 0 && "max-sm:hidden",
                        h === 0
                          ? "translate-x-0"
                          : h === 24
                            ? "-translate-x-full"
                            : "-translate-x-1/2",
                      )}
                      style={{ left: `${(h / 24) * 100}%` }}
                    >
                      {h < 10 ? `0${h}` : h}
                    </span>
                  ))}
                </div>
              </div>

              {/* 7 Days Grid */}
              <div className="space-y-1.5">
                {weekly.map((day) => {
                  const isToday = day.isToday;
                  const needlePct = (currentMinuteOfDay / 1440) * 100;

                  return (
                    <div
                      key={day.dayOfWeek}
                      className={cn(
                        "grid grid-cols-[30px_1fr] sm:grid-cols-[72px_1fr] items-center gap-2.5 rounded-xl px-1.5 py-1 transition-colors",
                        isToday
                          ? "bg-primary/[0.06] border border-primary/35"
                          : "hover:bg-foreground/[0.03] dark:hover:bg-white/[0.03] border border-transparent",
                      )}
                    >
                      {/* Day Label */}
                      <div className="flex items-center gap-1 min-w-0">
                        <span
                          className={cn(
                            "font-mono text-xs font-semibold tabular-nums",
                            isToday ? "text-primary" : "text-foreground/85",
                          )}
                          title={day.date}
                        >
                          {isVi ? day.shortNameVi : day.shortNameEn}
                          {day.date ? (
                            <span className="hidden sm:inline font-normal text-micro opacity-70 ml-1">
                              {`${day.date.slice(8, 10)}/${day.date.slice(5, 7)}`}
                            </span>
                          ) : null}
                        </span>
                      </div>

                      {/* 24h Bar Track */}
                      <div
                        className={cn(
                          "relative h-7 sm:h-8 w-full rounded-lg bg-muted/45 dark:bg-[rgb(0_0_0/0.82)] overflow-hidden select-none",
                          isToday
                            ? "border border-transparent"
                            : "border border-border/45 dark:border-white/[0.06]",
                        )}
                      >
                        {/* Subtle 3-hour grid vertical lines */}
                        {HOUR_TICKS.slice(1, -1).map((h) => (
                          <div
                            key={h}
                            className="absolute top-0 bottom-0 w-px bg-border/25 dark:bg-white/[0.045] pointer-events-none"
                            style={{ left: `${(h / 24) * 100}%` }}
                          />
                        ))}

                        {/* Render Segments */}
                        {day.segments.map((seg, idx) => {
                          const leftPct = (seg.startMin / 1440) * 100;
                          const widthPct = ((seg.endMin - seg.startMin) / 1440) * 100;
                          const style = getSegmentStyle(seg.status);
                          const needleCrossesLabel =
                            isToday &&
                            needlePct >= leftPct + widthPct * 0.2 &&
                            needlePct <= leftPct + widthPct * 0.8;
                          const placeLabelRight =
                            needleCrossesLabel &&
                            needlePct - leftPct < leftPct + widthPct - needlePct;
                          const placeLabelLeft = needleCrossesLabel && !placeLabelRight;

                          return (
                            <Popover key={`${day.dayOfWeek}-${idx}-${seg.startMin}`}>
                              <PopoverTrigger
                                openOnHover
                                delay={100}
                                aria-label={`${isVi ? day.dayNameVi : day.dayNameEn}, ${isVi ? seg.labelVi : seg.labelEn} (${seg.targetTimeRange})`}
                                className={cn(
                                  "absolute @container/segment top-0.5 bottom-0.5 rounded transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                                  style.bg,
                                  style.border,
                                )}
                                style={{
                                  left: `${leftPct}%`,
                                  width: `${widthPct}%`,
                                }}
                              >
                                {/* Segment label inside bar if width permits (avoids current-time needle) */}
                                {widthPct > 18 && (
                                  <span
                                    className={cn(
                                      "absolute inset-0 z-10 hidden @min-[124px]/segment:flex items-center pointer-events-none px-2",
                                      placeLabelRight
                                        ? "justify-end pr-4"
                                        : placeLabelLeft
                                          ? "justify-start pl-4"
                                          : "justify-center",
                                    )}
                                  >
                                    <span
                                      className={cn(
                                        "font-mono text-micro font-semibold tabular-nums truncate",
                                        style.text,
                                      )}
                                    >
                                      {seg.targetTimeRange}
                                    </span>
                                  </span>
                                )}
                              </PopoverTrigger>
                              <PopoverContent side="top" className="w-fit max-w-[calc(100vw-1rem)] px-3 py-2 text-xs">
                                <div className="font-semibold">{isVi ? seg.labelVi : seg.labelEn}</div>
                                <div className="font-mono tabular-nums text-muted-foreground">
                                  {isVi ? day.dayNameVi : day.dayNameEn}
                                  {day.date ? ` ${day.date.slice(8, 10)}/${day.date.slice(5, 7)}` : ""}, {seg.targetTimeRange} {activeClockMeta.tz}
                                </div>
                              </PopoverContent>
                            </Popover>
                          );
                        })}

                        {/* Current Time Needle on Active Day */}
                        {isToday && (
                          <div
                            className="absolute top-0 bottom-0 z-20 flex flex-col items-center justify-between -translate-x-1/2 pointer-events-none"
                            style={{ left: `${needlePct}%` }}
                          >
                            <span className="size-1.5 rounded-full bg-foreground shrink-0" />
                            <div className="w-[1.5px] flex-1 bg-foreground/90" />
                            <span className="size-1.5 rounded-full bg-foreground shrink-0" />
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
          <div className="mt-3 flex w-full min-w-0 flex-wrap items-center justify-center gap-x-5 gap-y-2 pt-3 border-t border-border/35 dark:border-white/[0.07] text-micro shrink-0">
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="size-2.5 rounded-sm bg-bull/25 border border-bull/55 shrink-0" />
              <span className="text-muted-foreground">{t.marketSchedule.legendTradingHours}</span>
            </div>
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="size-2.5 rounded-sm bg-warn/25 border border-warn/55 shrink-0" />
              <span className="text-muted-foreground">{t.marketSchedule.legendDailyBreak}</span>
            </div>
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="size-2.5 rounded-sm bg-bear/22 border border-bear/50 shrink-0" />
              <span className="text-muted-foreground">{t.marketSchedule.legendWeekendClose}</span>
            </div>
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="size-2.5 rounded-sm bg-info/25 border border-info/55 shrink-0" />
              <span className="text-muted-foreground">{t.marketSchedule.legendHoliday}</span>
            </div>
          </div>
        </div>

        {/* RIGHT RAIL: LIVE STATUS + UPCOMING HOLIDAYS */}
        <div className="flex w-full min-w-0 flex-col gap-3 lg:min-h-0">
          {/* Live Status & Countdown */}
          <div
            className={cn(
              "w-full min-w-0 rounded-2xl p-3.5 sm:p-4 shrink-0 space-y-3 dark:bg-[rgb(0_0_0/0.62)] dark:border-white/[0.08]",
              FROSTED_PANEL_CARD,
            )}
          >
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
              <StatusBadge status={status.status} isVi={isVi} />
              <div className="flex flex-col items-start sm:items-end font-mono tabular-nums leading-tight">
                <span className="text-micro font-semibold text-foreground/90 whitespace-nowrap">
                  {activeClockMeta.time} {activeClockMeta.tz}
                </span>
                {activeClockMeta.date && (
                  <span className="text-micro text-muted-foreground/75 whitespace-nowrap">
                    {activeClockMeta.date}
                  </span>
                )}
              </div>
            </div>

            <div className="text-body font-semibold text-foreground leading-snug">
              {status.isClosed
                ? isVi
                  ? status.localeReason.vi
                  : status.localeReason.en
                : isVi
                  ? "Thị trường đang trong phiên giao dịch mở cửa"
                  : "Market is actively open for trading"}
            </div>

            {status.countdown ? (
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-xl border border-primary/25 bg-primary/[0.07] dark:bg-primary/[0.09] px-3 py-2">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-primary whitespace-nowrap">
                  <ClockIcon className="size-3.5 shrink-0" />
                  {isVi ? status.countdown.formattedVi : status.countdown.formattedEn}
                </span>
                <span className="font-mono text-micro tabular-nums text-muted-foreground whitespace-nowrap">
                  {timezoneMode === "utc7"
                    ? status.countdown.timeVN
                    : status.countdown.timeExchange}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-xl border border-bull/30 bg-bull/[0.09] px-3 py-2">
                <CheckCircle2Icon className="size-3.5 shrink-0" />
                <span className="text-xs font-semibold text-bull">
                  {isVi ? "Giao dịch 24/7/365 liên tục" : "Continuous 24/7/365 trading"}
                </span>
              </div>
            )}

            <div className="border-t border-border/35 dark:border-white/[0.07] pt-2.5 text-micro text-muted-foreground space-y-1">
              <div className="flex items-start gap-2">
                <InfoIcon className="size-3.5 shrink-0 mt-0.5" />
                <span className="leading-relaxed">
                  {isVi ? profile.scheduleSummaryVi : profile.scheduleSummaryEn}
                </span>
              </div>
              <div className="pl-5.5 font-mono text-micro text-muted-foreground [overflow-wrap:anywhere]">
                {profile.exchange} ({profile.timezone})
              </div>
            </div>
          </div>

          {/* Upcoming Holidays */}
          <div
            className={cn(
              "flex flex-col lg:flex-1 lg:min-h-0 rounded-2xl p-3.5 sm:p-4 dark:bg-[rgb(0_0_0/0.62)] dark:border-white/[0.08]",
              FROSTED_PANEL_CARD,
            )}
          >
            <div className="flex items-start justify-between gap-2 mb-2.5 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <CalendarIcon className="size-3.5 shrink-0" />
                <div className="min-w-0">
                  <h4 className="text-micro font-semibold text-foreground leading-tight">
                    {t.marketSchedule.upcomingHolidaysTitle}
                  </h4>
                  <span className="block font-mono text-micro text-muted-foreground/75 mt-0.5">
                    {exchangeShortName}
                  </span>
                </div>
              </div>
            </div>

            {profile.assetClass === "crypto" ? (
              <div className="flex items-start gap-2 rounded-xl border border-bull/30 bg-bull/[0.08] p-3">
                <ActivityIcon className="size-4 shrink-0 mt-0.5" />
                <p className="text-micro leading-relaxed text-muted-foreground">
                  {t.marketSchedule.cryptoContinuousDesc}
                </p>
              </div>
            ) : holidays.length === 0 ? (
              <div className="py-4 text-center text-micro text-muted-foreground">
                {t.marketSchedule.noUpcomingHolidays}
              </div>
            ) : (
              <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto scrollbar-thin divide-y divide-border/35 dark:divide-white/[0.065]">
                {holidays.map((h) => (
                  <div
                    key={h.date}
                    className={cn(
                      "flex items-center justify-between gap-2.5 px-1.5 py-2 transition-colors first:pt-1 last:pb-1",
                      h.isToday
                        ? "rounded-lg bg-info/15 px-2"
                        : "hover:bg-foreground/[0.03] dark:hover:bg-white/[0.03]",
                    )}
                    title={`${h.date}: ${isVi ? h.nameVi : h.nameEn}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono text-micro font-semibold text-foreground/95 shrink-0 tabular-nums">
                        {h.date.slice(5)}
                      </span>
                      <span className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
                        {isVi ? h.nameVi : h.nameEn}
                      </span>
                    </div>

                    <div className="shrink-0">
                      {h.isToday ? (
                        <span className="inline-flex items-center rounded bg-info px-1.5 py-0.5 text-micro font-semibold leading-none text-background whitespace-nowrap">
                          {t.marketSchedule.today}
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-md border border-border/50 dark:border-white/[0.08] bg-muted/40 dark:bg-white/[0.04] px-1.5 py-0.5 font-mono text-micro leading-none text-muted-foreground tabular-nums whitespace-nowrap">
                          {h.daysAway > 0 ? `${h.daysAway}d` : t.marketSchedule.today}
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

    </div>
  );
}

// Helper subcomponents & styles

function StatusBadge({ status, isVi }: { status: MarketStatusKind; isVi: boolean }) {
  const base =
    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-micro font-semibold leading-none tracking-wide whitespace-nowrap shrink-0";
  switch (status) {
    case "open":
      return (
        <span className={cn(base, "border-bull/40 bg-bull/15 text-bull")}>
          <span className="size-1.5 rounded-full bg-bull shrink-0" />
          {isVi ? "Đang mở cửa" : "Market open"}
        </span>
      );
    case "holiday_early_close":
      return (
        <span className={cn(base, "border-warn/40 bg-warn/15 text-warn")}>
          <span className="size-1.5 rounded-full bg-warn shrink-0" />
          {isVi ? "Lễ, đóng sớm" : "Holiday, early close"}
        </span>
      );
    case "weekend_closed":
      return (
        <span className={cn(base, "border-bear/40 bg-bear/14 text-bear")}>
          <span className="size-1.5 rounded-full bg-bear shrink-0" />
          {isVi ? "Nghỉ cuối tuần" : "Weekend closed"}
        </span>
      );
    case "daily_break":
      return (
        <span className={cn(base, "border-warn/40 bg-warn/15 text-warn")}>
          <span className="size-1.5 rounded-full bg-warn shrink-0" />
          {isVi ? "Nghỉ bảo trì" : "Daily break"}
        </span>
      );
    case "holiday_closed":
      return (
        <span className={cn(base, "border-info/40 bg-info/15 text-info")}>
          <span className="size-1.5 rounded-full bg-info shrink-0" />
          {isVi ? "Nghỉ lễ sàn" : "Holiday halt"}
        </span>
      );
    case "off_hours":
      return (
        <span className={cn(base, "border-border/50 bg-muted/40 text-muted-foreground")}>
          <span className="size-1.5 rounded-full bg-muted-foreground shrink-0" />
          {isVi ? "Ngoài phiên" : "Off hours"}
        </span>
      );
  }
}

function getSegmentStyle(status: MarketStatusKind) {
  switch (status) {
    case "open":
      return {
        bg: "bg-bull/20 hover:bg-bull/30",
        border: "border border-bull/45",
        text: "text-bull",
        dot: "bg-bull",
      };
    case "daily_break":
    case "holiday_early_close":
      return {
        bg: "bg-warn/20 hover:bg-warn/30",
        border: "border border-warn/45",
        text: "text-warn",
        dot: "bg-warn",
      };
    case "weekend_closed":
      return {
        bg: "bg-bear/16 hover:bg-bear/24",
        border: "border border-bear/40",
        text: "text-bear",
        dot: "bg-bear",
      };
    case "holiday_closed":
      return {
        bg: "bg-info/20 hover:bg-info/30",
        border: "border border-info/45",
        text: "text-info",
        dot: "bg-info",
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
