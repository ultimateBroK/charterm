"use client";

import { useState, useEffect, useMemo } from "react";
import { Link } from "@tanstack/react-router";
import {
  ClockIcon,
  CalendarIcon,
  ExternalLinkIcon,
  ActivityIcon,
  MoonIcon,
  LayersIcon,
  ChevronDownIcon,
  FileTextIcon,
} from "lucide-react";

import { useDemo } from "@/lib/gate/use-demo";
import { money } from "@/components/gate/demo-format";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { PHONE_CHROME_H } from "@/lib/desk/chart-viewport";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { DurationFlow } from "@/components/desk/rolling-time";
import { Switch } from "@/components/panelui/switch";
import { Tabs } from "@/components/panelui/tabs";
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
  type AssetClass,
  type MarketStatusKind,
} from "@/lib/forex/market-schedule";
import {
  getContractSize,
  getInstrumentMeta,
  getPipSize,
} from "@/lib/forex/instruments";

export interface ChartMarketStatusBadgeProps {
  symbol: string;
  dataSource?: string | null;
  showMarketBreaks?: boolean;
  onShowMarketBreaksChange?: (show: boolean) => void;
  isLiveFeedActive?: boolean;
  surface?: "pill" | "island";
  className?: string;
}

type BadgeTab = "schedule" | "contract";

const ASSET_CLASS_LABELS: Record<AssetClass, { vi: string; en: string }> = {
  crypto: { vi: "Tiền mã hóa", en: "Crypto" },
  metals: { vi: "Kim loại quý", en: "Precious metals" },
  forex: { vi: "Ngoại hối (Forex)", en: "Forex" },
  commodities: { vi: "Hàng hóa", en: "Commodities" },
  indices_us: { vi: "Chỉ số Mỹ", en: "US indices" },
  indices_eu: { vi: "Chỉ số châu Âu", en: "European indices" },
  indices_asia: { vi: "Chỉ số châu Á", en: "Asian indices" },
  index_currency: { vi: "Chỉ số tiền tệ", en: "Currency index" },
};

function formatCompactCountdown(targetMs: number, nowMs: number): string | null {
  const diffMin = Math.max(0, Math.floor((targetMs - nowMs) / 60_000));
  if (diffMin <= 0) return null;
  const days = Math.floor(diffMin / 1440);
  const hours = Math.floor((diffMin % 1440) / 60);
  const mins = diffMin % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

function formatContractUnit(symbol: string, assetClass: AssetClass, isVi: boolean): string {
  const size = getContractSize(symbol);
  const upper = symbol.toUpperCase();
  if (upper.includes("XAU") || upper.includes("GOLD") || upper.includes("XAG") || upper.includes("SILVER")) {
    return `${size.toLocaleString("en-US")} oz / lot`;
  }
  if (assetClass === "forex") {
    return `${size.toLocaleString("en-US")} ${isVi ? "đơn vị" : "units"} / lot`;
  }
  return `${size.toLocaleString("en-US")} ${size === 1 ? (isVi ? "đơn vị" : "unit") : (isVi ? "đơn vị" : "units")} / lot`;
}

function formatDataSourceLabel(source: string | null | undefined, isPerp247: boolean, isVi: boolean): string {
  if (isPerp247) return "Propr Perp 24/7";
  if (!source) return isVi ? "Tự động" : "Auto";
  const key = source.trim().toLowerCase();
  if (key === "gate") return "Gate TradFi";
  if (key === "mt5") return "MT5 Live";
  return source.toUpperCase();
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
  const [tab, setTab] = useState<BadgeTab>("schedule");

  const [nowTs, setNowTs] = useState<number>(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowTs(Date.now()), 10_000);
    return () => clearInterval(id);
  }, []);

  const nowDate = useMemo(() => new Date(nowTs), [nowTs]);
  const profile = useMemo(() => getSymbolProfile(symbol, dataSource), [symbol, dataSource]);
  const meta = useMemo(() => getInstrumentMeta(symbol), [symbol]);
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
  const isPerp247 =
    isPerp247Source(dataSource) ||
    Boolean(profile.isContinuous247 && profile.assetClass !== "crypto");

  const demo = useDemo();
  const quote = demo?.snapshot?.quote?.symbol === symbol ? demo.snapshot.quote : null;
  const demoSpec = demo?.snapshot?.spec?.symbol === symbol ? demo.snapshot.spec : null;
  const scheduledStatus: MarketStatusKind = quote
    ? quote.open
      ? "open"
      : status.status === "holiday_closed"
        ? "holiday_closed"
        : "off_hours"
    : status.status;
  const boundary = quote?.open ? quote.until : quote?.reopens;
  const targetMs = boundary ?? (status.countdown ? status.countdown.targetTimestampSec * 1000 : null);
  const compactCountdown =
    scheduledStatus !== "open" && targetMs && targetMs > nowTs
      ? formatCompactCountdown(targetMs, nowTs)
      : null;
  const showHolidayFeed = scheduledStatus === "holiday_closed" && isLiveFeedActive;

  const presentation = {
    open: {
      label: isVi ? "Mở" : "Open",
      icon: null,
      triggerTone: "bg-bull/10 text-bull border-bull/25 hover:bg-bull/15",
      iconBox: "bg-bull/12 text-bull border-bull/25",
      countdownTone: "text-bull",
      badgeClass: "",
      variant: "success",
    },
    holiday_early_close: {
      label: isVi ? "Phiên lễ" : "Early close",
      icon: CalendarIcon,
      triggerTone: "bg-warn/12 text-warn border-warn/30 hover:bg-warn/18",
      iconBox: "bg-warn/12 text-warn border-warn/25",
      countdownTone: "text-warn",
      badgeClass: "",
      variant: "warning",
    },
    weekend_closed: {
      label: isVi ? "Đóng" : "Closed",
      icon: MoonIcon,
      triggerTone: "bg-muted text-muted-foreground border-border hover:bg-accent hover:text-foreground",
      iconBox: "bg-muted text-muted-foreground border-border",
      countdownTone: "text-foreground",
      badgeClass: "",
      variant: "secondary",
    },
    daily_break: {
      label: isVi ? "Nghỉ" : "Break",
      icon: ClockIcon,
      triggerTone: "bg-warn/12 text-warn border-warn/30 hover:bg-warn/18",
      iconBox: "bg-warn/12 text-warn border-warn/25",
      countdownTone: "text-warn",
      badgeClass: "",
      variant: "warning",
    },
    holiday_closed: {
      label: isVi ? "Nghỉ lễ" : "Holiday",
      icon: CalendarIcon,
      triggerTone: "bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/30 hover:bg-sky-500/18",
      iconBox: "bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25",
      countdownTone: "text-sky-700 dark:text-sky-300",
      badgeClass: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30",
      variant: "secondary",
    },
    off_hours: {
      label: isVi ? "Ngoài giờ" : "Off hours",
      icon: ClockIcon,
      triggerTone: "bg-muted text-muted-foreground border-border hover:bg-accent hover:text-foreground",
      iconBox: "bg-muted text-muted-foreground border-border",
      countdownTone: "text-foreground",
      badgeClass: "",
      variant: "secondary",
    },
  } as const satisfies Record<MarketStatusKind, unknown>;

  const { label, icon: StatusIcon, triggerTone, iconBox, countdownTone, badgeClass, variant } = presentation[scheduledStatus];
  const reason = quote && scheduledStatus !== "holiday_closed"
    ? `Gate CFD (${symbol}): ${label}`
    : (isVi ? status.localeReason.vi : status.localeReason.en) ??
      (isVi ? `Thị trường đang mở (${profile.exchange})` : `Market open (${profile.exchange})`);

  const isBreaksEnabled = showMarketBreaks !== false;

  const contractRows: [string, string][] = useMemo(() => {
    if (demoSpec) {
      const precision = demoSpec.digits;
      const maximum = Math.max(demoSpec.min, demoSpec.max);
      const swapDay = demoSpec.triple
        ? (isVi ? ["", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu"] : ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"])[demoSpec.triple]
        : "—";
      return [
        [isVi ? "Quy mô hợp đồng" : "Contract size", String(demoSpec.contract ?? 10 ** precision)],
        [isVi ? "Bước giá (Tick)" : "Tick size", (1 / 10 ** precision).toFixed(precision)],
        [isVi ? "Lot tối thiểu / tối đa" : "Min / Max lot", `${demoSpec.min / 100} / ${maximum / 100}`],
        [isVi ? "Bước khối lượng" : "Volume step", `${demoSpec.step / 100} lot`],
        [isVi ? "Đòn bẩy tối đa" : "Max leverage", `1:${demoSpec.leverages.length ? Math.max(...demoSpec.leverages) : demoSpec.leverage}`],
        [isVi ? "Tiền thanh toán" : "Settlement", demoSpec.currency || "USD"],
        ["Commission / lot", money(demoSpec.fee / 10000)],
        [
          isVi ? "Swap Mua / Bán" : "Swap Long / Short",
          [demoSpec.long, demoSpec.short]
            .map((r) => `${r / 1e6}${demoSpec.percentage ? "%" : ""}`)
            .join(" / "),
        ],
        [isVi ? "Ngày Swap ×3" : "Triple swap day", swapDay],
        [isVi ? "Múi giờ sàn" : "Server time zone", `GMT${demoSpec.offset >= 0 ? "+" : ""}${demoSpec.offset}`],
        [isVi ? "Nguồn dữ liệu" : "Data feed", formatDataSourceLabel("gate", false, isVi)],
        ["Stop-out", "50.00%"],
      ];
    }

    const decimals = meta.decimals;
    const tickSize = (1 / 10 ** decimals).toFixed(decimals);
    const pipSize = getPipSize(profile.symbol);
    const modeLabel = profile.isContinuous247 || profile.assetClass === "crypto"
      ? "24/7"
      : profile.assetClass === "forex"
        ? "24/5"
        : profile.assetClass === "indices_eu"
          ? isVi
            ? "Trong tuần"
            : "Weekdays"
          : "23/5";

    return [
      [isVi ? "Nhóm tài sản" : "Asset class", ASSET_CLASS_LABELS[profile.assetClass][isVi ? "vi" : "en"]],
      [isVi ? "Chế độ giao dịch" : "Trading mode", modeLabel],
      [isVi ? "Quy mô hợp đồng" : "Contract size", formatContractUnit(profile.symbol, profile.assetClass, isVi)],
      [isVi ? "Số chữ số thập phân" : "Decimals", String(decimals)],
      [isVi ? "Bước giá (Tick)" : "Tick size", tickSize],
      [isVi ? "Giá trị Pip" : "Pip size", String(pipSize)],
      [isVi ? "Sàn tham chiếu" : "Reference exchange", profile.exchange],
      [isVi ? "Múi giờ sàn" : "Exchange time zone", profile.timezone],
      [isVi ? "Nguồn dữ liệu" : "Data feed", formatDataSourceLabel(dataSource, isPerp247, isVi)],
      [isVi ? "Loại hợp đồng" : "Instrument", quote?.category ?? (isPerp247 ? "Perpetual CFD" : "Spot / CFD")],
    ];
  }, [demoSpec, meta.decimals, profile, dataSource, isPerp247, isVi, quote?.category]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="xs"
            className={cn(
              `gap-1.5 h-6.5 pointer-coarse:h-11 ${PHONE_CHROME_H} px-2 rounded-lg text-micro font-medium whitespace-nowrap touch-manipulation transition-colors border`,
              surface === "island" ? "border-transparent" : "",
              triggerTone,
              className,
            )}
            title={reason}
            aria-label={isVi ? `Lịch giao dịch và thông tin ${profile.symbol}: ${label}` : `Market hours and specs for ${profile.symbol}: ${label}`}
          >
            {StatusIcon ? (
              <StatusIcon aria-hidden="true" className="size-3 shrink-0" />
            ) : (
              <span aria-hidden="true" className="size-1.5 rounded-full bg-bull shrink-0" />
            )}
            <span
              className={cn(
                "hidden min-[380px]:inline @max-[22rem]/toolbar:hidden font-semibold",
                scheduledStatus === "holiday_early_close" && "@max-[28rem]/toolbar:hidden",
              )}
            >
              {label}
            </span>
            {compactCountdown && (
              <span className="hidden @[480px]/toolbar:inline font-mono tabular-nums opacity-80">
                {compactCountdown}
              </span>
            )}
            <ChevronDownIcon
              aria-hidden="true"
              className={cn(
                "hidden min-[440px]:inline size-3 shrink-0 opacity-60 transition-transform duration-150",
                open && "rotate-180",
              )}
            />
          </Button>
        }
      />

      <PopoverContent
        align="start"
        sideOffset={6}
        collisionPadding={12}
        data-dropdown-motion="true"
        className="w-[min(calc(100dvw-1.5rem),26rem)] max-h-[min(76dvh,calc(var(--available-height,76dvh)-4.5rem))] overflow-hidden p-0 rounded-2xl z-50 flex flex-col"
      >
        {/* Identity Header */}
        <div className="flex flex-nowrap items-start justify-between gap-2 px-3.5 pt-3.5 pb-2.5 border-b border-foreground/[0.09] dark:border-white/[0.08]">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg border", iconBox)}>
              {StatusIcon ? (
                <StatusIcon aria-hidden="true" className="size-4" />
              ) : (
                <ActivityIcon aria-hidden="true" className="size-4" />
              )}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-mono text-heading font-semibold text-foreground tracking-tight shrink-0">
                  {quote ? symbol : profile.symbol}
                </span>
                <span className="text-caption text-muted-foreground truncate">
                  {meta.label}
                </span>
              </div>
              <div className="text-micro text-muted-foreground truncate mt-0.5">
                {quote ? "Gate CFD" : profile.exchange.replace(/\s*\([^)]*\)$/, "")} · {quote && demoSpec ? `GMT${demoSpec.offset >= 0 ? "+" : ""}${demoSpec.offset}` : profile.timezone}
              </div>
            </div>
          </div>

          <Badge
            variant={variant}
            size="sm"
            className={cn("text-micro font-semibold shrink-0 mt-0.5 whitespace-nowrap", badgeClass)}
          >
            {label}
          </Badge>
        </div>

        {/* Status & Live Countdown Summary */}
        <div className="mx-3.5 mt-3 rounded-xl border border-foreground/[0.09] dark:border-white/[0.08] bg-foreground/[0.045] dark:bg-white/[0.04] px-3 py-2.5 space-y-1">
          <div className="text-caption font-semibold text-foreground leading-snug">
            {reason}
          </div>
          {showHolidayFeed && (
            <p className="text-micro text-muted-foreground">
              {isVi
                ? "Sàn vẫn gửi giá trong kỳ nghỉ lễ."
                : "Price updates are still arriving during the holiday."}
            </p>
          )}

          {targetMs && scheduledStatus !== "open" ? (
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-micro font-mono tabular-nums pt-0.5">
              <span className={cn("inline-flex items-center gap-1 font-semibold whitespace-nowrap", countdownTone)}>
                <ClockIcon aria-hidden="true" className="size-3 shrink-0" />
                {(() => {
                  const mins = Math.max(0, Math.round((targetMs - nowTs) / 60_000));
                  const prefix = isVi ? "Mở lại sau " : "Reopens in ";
                  return mins < 24 * 60 ? (
                    <DurationFlow totalMinutes={mins} locale={isVi ? "vi" : "en"} prefix={prefix} />
                  ) : (
                    <span>
                      {quote
                        ? `${prefix}${formatCompactCountdown(targetMs, nowTs) ?? ""}`
                        : isVi
                          ? status.countdown?.formattedVi
                          : status.countdown?.formattedEn}
                    </span>
                  );
                })()}
              </span>
              <span className="text-muted-foreground whitespace-nowrap">
                {quote
                  ? new Date(targetMs).toLocaleString(isVi ? "vi-VN" : "en-GB", {
                      day: "2-digit",
                      month: "2-digit",
                      hour: "2-digit",
                      minute: "2-digit",
                    })
                  : status.countdown?.timeVN}
              </span>
            </div>
          ) : scheduledStatus === "open" && targetMs ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-micro font-mono tabular-nums pt-0.5">
              <span className="inline-flex items-center gap-1 font-semibold text-bull">
                <ClockIcon aria-hidden="true" className="size-3 shrink-0" />
                {(() => {
                  const mins = Math.max(0, Math.round((targetMs - nowTs) / 60_000));
                  const prefix = isVi ? "Đóng sau " : "Closes in ";
                  return mins < 24 * 60 ? (
                    <DurationFlow totalMinutes={mins} locale={isVi ? "vi" : "en"} prefix={prefix} />
                  ) : (
                    <span>{isVi ? status.countdown?.formattedVi : status.countdown?.formattedEn}</span>
                  );
                })()}
              </span>
              <span className="text-muted-foreground">
                {status.countdown?.timeVN}
              </span>
            </div>
          ) : (
            <div className="text-micro font-medium text-bull inline-flex items-center gap-1 pt-0.5">
              <ActivityIcon aria-hidden="true" className="size-3 shrink-0" />
              <span>
                {isPerp247
                  ? isVi
                    ? "Hợp đồng vĩnh cửu 24/7 (giá nội bộ cuối tuần)"
                    : "24/7 perpetual pricing (internal weekend book)"
                  : isVi
                    ? "Giao dịch liên tục 24/7"
                    : "Continuous 24/7 trading"}
              </span>
            </div>
          )}
        </div>

        {/* Segmented Tabs: Schedule | Contract */}
        <Tabs
          variant="segmented"
          value={tab}
          onValueChange={(next) => {
            if (next === "schedule" || next === "contract") setTab(next);
          }}
          className="flex-1 min-h-0 flex flex-col gap-0"
        >
          <div className="px-3.5 pt-2.5">
            <Tabs.List
              aria-label={isVi ? "Chế độ xem thông tin mã" : "Symbol info view"}
              className="w-full grid grid-cols-2 rounded-lg p-0.5 bg-foreground/[0.06] dark:bg-white/[0.06]"
            >
              <Tabs.Trigger value="schedule" className="h-7 rounded-md text-caption font-medium gap-1.5">
                <CalendarIcon aria-hidden="true" className="size-3.5" />
                {isVi ? "Lịch tuần" : "Schedule"}
              </Tabs.Trigger>
              <Tabs.Trigger value="contract" className="h-7 rounded-md text-caption font-medium gap-1.5">
                <FileTextIcon aria-hidden="true" className="size-3.5" />
                {isVi ? "Chi tiết mã" : "Contract"}
              </Tabs.Trigger>
            </Tabs.List>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3.5 py-3">
            <Tabs.Content value="schedule" className="space-y-3 mt-0">
              <div className="space-y-2">
                <div className="space-y-0.5">
                  <div className="flex items-center justify-between gap-2 text-caption font-semibold text-foreground">
                    <span>{isVi ? "Lịch tuần (UTC+7)" : "Weekly schedule (UTC+7)"}</span>
                    <span className="font-mono text-micro font-normal text-muted-foreground">
                      {isVi ? "Giờ VN" : "Local time"}
                    </span>
                  </div>
                  <p className="text-micro text-muted-foreground leading-snug">
                    {(isVi ? profile.scheduleSummaryVi : profile.scheduleSummaryEn).replace(/(\d{2}:\d{2})\s*-\s*(\d{2}:\d{2})/g, "$1\u2011$2")}
                  </p>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-micro font-mono text-muted-foreground/75 px-1">
                    <span className="w-[4.5rem] shrink-0" aria-hidden="true" />
                    <div className="flex flex-1 items-center justify-between tabular-nums">
                      <span>00</span>
                      <span>06</span>
                      <span>12</span>
                      <span>18</span>
                      <span>24</span>
                    </div>
                  </div>

                  {weekly.map((d) => {
                    const shortDate = d.date ? `${d.date.slice(8, 10)}/${d.date.slice(5, 7)}` : "";
                    return (
                      <div
                        key={d.dayOfWeek}
                        className={cn(
                          "flex items-center gap-2 rounded-md px-1 py-0.5 text-micro",
                          d.isToday && "bg-foreground/[0.06] ring-1 ring-foreground/20",
                        )}
                      >
                        <span
                          className={cn(
                            "w-[4.5rem] font-mono tabular-nums shrink-0 flex items-center justify-between gap-1",
                            d.isToday ? "text-foreground font-semibold" : "text-muted-foreground",
                          )}
                        >
                          <span>{isVi ? d.shortNameVi : d.shortNameEn}</span>
                          {shortDate && <span className={d.isToday ? "opacity-90" : "opacity-75"}>{shortDate}</span>}
                        </span>

                        <div className="relative h-3.5 flex-1 rounded-sm bg-foreground/[0.08] dark:bg-white/[0.07] overflow-hidden">
                          {d.segments.map((seg, i) => {
                            const leftPct = (seg.startMin / 1440) * 100;
                            const widthPct = ((seg.endMin - seg.startMin) / 1440) * 100;
                            const colorClass =
                              seg.status === "open"
                                ? "bg-bull/70 dark:bg-bull/60"
                                : seg.status === "weekend_closed"
                                  ? "bg-bear/45 dark:bg-bear/45"
                                  : seg.status === "daily_break" || seg.status === "holiday_early_close"
                                    ? "bg-warn/75 dark:bg-warn/70"
                                    : seg.status === "holiday_closed"
                                      ? "bg-sky-500/80 dark:bg-sky-400/75"
                                      : "bg-muted-foreground/30";

                            return (
                              <div
                                key={i}
                                className={cn("absolute top-0 bottom-0", colorClass)}
                                style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                                title={`${shortDate ? `${shortDate} ` : ""}${seg.targetTimeRange}: ${isVi ? seg.labelVi : seg.labelEn}`}
                              />
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1.5 px-1 text-micro text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-2 rounded-[2px] bg-bull/70 dark:bg-bull/60" />
                      {isVi ? "Mở" : "Open"}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-2 rounded-[2px] bg-warn/75 dark:bg-warn/70" />
                      {isVi ? "Nghỉ phiên" : "Break"}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-2 rounded-[2px] bg-sky-500/80 dark:bg-sky-400/75" />
                      {isVi ? "Nghỉ lễ" : "Holiday"}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-2 rounded-[2px] bg-bear/45" />
                      {isVi ? "Đóng cửa" : "Closed"}
                    </span>
                  </div>
                </div>
              </div>

              {!profile.isContinuous247 && profile.assetClass !== "crypto" && holidays.length > 0 && (
                <div className="space-y-2 pt-2.5 border-t border-foreground/[0.09] dark:border-white/[0.08]">
                  <div className="text-caption font-semibold text-foreground flex items-center gap-1.5">
                    <CalendarIcon aria-hidden="true" className="size-3.5 text-muted-foreground" />
                    <span>{isVi ? "Ngày nghỉ sắp tới" : "Upcoming holidays"}</span>
                  </div>

                  <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2">
                    {holidays.slice(0, 2).map((h) => (
                      <div
                        key={h.date}
                        className="rounded-lg border border-foreground/[0.09] dark:border-white/[0.08] bg-foreground/[0.04] dark:bg-white/[0.035] p-2.5 space-y-1"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-micro font-semibold text-foreground tabular-nums">
                          <span className="whitespace-nowrap">{h.date}</span>
                          <Badge
                            variant={h.status === "early_close" ? "warning" : "secondary"}
                            size="sm"
                            className={cn(
                              "h-4 px-1.5 text-micro font-sans font-medium whitespace-nowrap",
                              h.status !== "early_close" && "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30",
                            )}
                          >
                            {h.status === "early_close"
                              ? isVi ? "Đóng sớm" : "Early close"
                              : isVi ? "Nghỉ lễ" : "Closed"}
                          </Badge>
                        </div>
                        <div className="text-micro text-muted-foreground truncate">
                          {isVi ? h.nameVi : h.nameEn}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Tabs.Content>

            <Tabs.Content value="contract" className="space-y-2.5 mt-0">
              <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2">
                {contractRows.map(([rowLabel, value]) => (
                  <div
                    key={rowLabel}
                    className="rounded-lg border border-foreground/[0.09] dark:border-white/[0.08] bg-foreground/[0.04] dark:bg-white/[0.035] px-2.5 py-2 flex flex-col gap-0.5 min-w-0"
                  >
                    <span className="text-micro text-muted-foreground truncate">
                      {rowLabel}
                    </span>
                    <span className="font-mono text-caption font-semibold tabular-nums text-foreground truncate" title={value}>
                      {value}
                    </span>
                  </div>
                ))}
              </div>
              {!demoSpec && (
                <p className="text-micro text-muted-foreground leading-snug">
                  {isVi
                    ? "Phí giao dịch, swap và đòn bẩy thực tế phụ thuộc vào sàn. Mở Gate Demo để xem thông số CFD trực tiếp."
                    : "Commission, swap fee, and leverage depend on your broker. Open Gate Demo for live CFD specifications."}
                </p>
              )}
            </Tabs.Content>
          </div>
        </Tabs>

        {/* Footer Chrome Band */}
        <div className="px-3.5 py-2.5 border-t border-foreground/[0.09] dark:border-white/[0.08] bg-foreground/[0.035] dark:bg-white/[0.03] flex items-center justify-between gap-2 text-micro">
          {onShowMarketBreaksChange ? (
            <label className="inline-flex items-center gap-2 text-muted-foreground cursor-pointer select-none min-w-0">
              <LayersIcon aria-hidden="true" className="size-3.5 shrink-0" />
              <span className="truncate font-medium text-foreground">
                {isVi ? "Giờ nghỉ trên chart" : "Chart breaks"}
              </span>
              <Switch
                checked={isBreaksEnabled}
                onCheckedChange={onShowMarketBreaksChange}
                label={isVi ? "Giờ nghỉ trên biểu đồ" : "Market breaks on chart"}
              />
            </label>
          ) : (
            <span className="text-muted-foreground">
              {isVi ? "Tự điều chỉnh DST" : "Auto DST-adjusted"}
            </span>
          )}

          <Link
            to="/macro"
            className="inline-flex items-center gap-1 text-primary hover:underline font-semibold text-xs whitespace-nowrap shrink-0"
            onClick={() => setOpen(false)}
          >
            <span>{isVi ? "Xem các phiên" : "View sessions"}</span>
            <ExternalLinkIcon aria-hidden="true" className="size-3" />
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
