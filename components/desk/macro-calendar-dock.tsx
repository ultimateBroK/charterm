"use client";

import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  CalendarDaysIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  MessageSquareIcon,
  SlidersHorizontalIcon,
} from "lucide-react";

import {
  CalendarTimeline,
  type EnrichedCalendarEvent,
} from "@/components/desk/calendar-timeline";
import type { useMacroCalendar } from "@/components/desk/use-macro-calendar";
import { formatUiDate } from "@/lib/time/display";
import { DurationFlow } from "@/components/desk/rolling-time";
import { Button } from "@/components/panelui/button";
import { Dialog } from "@/components/panelui/dialog";
import { Frame } from "@/components/panelui/frame";
import {
  FROSTED_COCKPIT_ISLAND,
  FROSTED_PANEL_CHIP,
} from "@/components/panelui/frosted-surface";
import { HeatmapChart } from "@/components/panelui/heatmap-chart";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/panelui/popover";
import type { DeskCalendarScope } from "@/lib/desk/calendar";
import type { CalendarPreferredSource } from "@/lib/forex/calendar";
import { classifyCalendarEventSession } from "@/lib/desk/macro-timeline";
import {
  MAX_CALENDAR_WEEK_OFFSET,
  MIN_CALENDAR_WEEK_OFFSET,
} from "@/lib/forex/calendar/week-window";
import { localizeError, useI18n } from "@/lib/i18n";
import {
  formatDualZoneDateTime,
  LABEL_UTC7,
} from "@/lib/time/display";
import { cn } from "@/lib/utils";

import { EmptyState } from "./empty-state";

type MacroCalendarModel = ReturnType<typeof useMacroCalendar>;

const CORE_CURRENCIES = ["USD", "EUR", "GBP", "JPY"] as const;

function cellVal(v?: string): string {
  const s = v?.trim();
  return s && s.length > 0 ? s : "--";
}

export function MacroCatalystSidebarSection({
  cal,
  showSurprises = true,
  className,
}: {
  cal: MacroCalendarModel;
  showSurprises?: boolean;
  className?: string;
}) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const { briefing, clock } = cal;
  if (!cal.data || clock == null) return null;

  const spotlightTime = briefing.spotlight
    ? formatDualZoneDateTime(briefing.spotlight.at)
    : null;
  const spotlightSession = briefing.spotlight
    ? classifyCalendarEventSession(briefing.spotlight.at)
    : null;
  const spotlightMinsLeft =
    briefing.spotlight && clock != null
      ? Math.round((briefing.spotlight.ts - clock) / 60_000)
      : null;

  return (
    <div className={cn("flex min-w-0 w-full flex-col gap-3", className)}>
      {/* Next event Spotlight */}
      <Frame data-macro-surface="true" className={cn("rounded-2xl overflow-hidden", FROSTED_COCKPIT_ISLAND)}>
        <Frame.Header className="px-5 pt-4 pb-1 bg-transparent!">
          <div className="flex items-center justify-between gap-3">
            <Frame.Title className="text-micro font-medium text-muted-foreground">
              {briefing.isSpotlightPast
                ? isVi
                  ? "Tin công bố gần nhất"
                  : "Latest release"
                : briefing.spotlight?.status === "live"
                  ? isVi
                    ? "Đang ra tin"
                    : "Live event"
                  : isVi
                    ? "Sự kiện tiếp theo"
                    : "Next event"}
            </Frame.Title>
            {briefing.spotlight ? (
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-micro font-mono font-semibold shrink-0",
                  briefing.spotlight.impact === "high"
                    ? "bg-bear/14 text-bear"
                    : briefing.spotlight.impact === "medium"
                      ? "bg-warn/14 text-warn"
                      : "bg-foreground/[0.06] text-muted-foreground",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "size-1.5 rounded-full shrink-0",
                    briefing.spotlight.impact === "high"
                      ? "bg-bear"
                      : briefing.spotlight.impact === "medium"
                        ? "bg-warn"
                        : "bg-info",
                  )}
                />
                {briefing.spotlight.currency} · {briefing.spotlight.impact === "high"
                  ? t.calendar.impactHigh
                  : briefing.spotlight.impact === "medium"
                    ? t.calendar.impactMed
                    : briefing.spotlight.impact === "low" ? t.calendar.impactLow : briefing.spotlight.impact}
              </span>
            ) : null}
          </div>
        </Frame.Header>

        <Frame.Panel className="divide-y-0 p-0 border-0! ring-0! shadow-none! rounded-none! bg-transparent! dark:bg-transparent!">
          {briefing.spotlight ? (
            <div className="px-5 pt-2 pb-5 space-y-4">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-[19px] font-semibold leading-snug tracking-tight text-foreground [overflow-wrap:anywhere]">
                    {briefing.spotlight.title}
                  </h3>
                  {spotlightSession?.killzone ? (
                    <span className="shrink-0 pt-1 font-mono text-micro font-medium text-muted-foreground/85">
                      {spotlightSession.killzone}
                    </span>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 font-mono text-xs tabular-nums">
                  {spotlightTime ? (
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
                      <span className="inline-flex items-baseline gap-1">
                        <span className="text-body text-primary font-semibold">
                          {spotlightTime.utc7Time}
                        </span>
                        <span className="text-micro font-medium text-muted-foreground">
                          {LABEL_UTC7}
                        </span>
                      </span>
                      <span className="text-micro text-muted-foreground/75">
                        {spotlightTime.utc7Date}
                      </span>
                    </div>
                  ) : null}
                  {spotlightMinsLeft != null && spotlightMinsLeft > 0 ? (
                    <span className="text-micro text-primary font-semibold shrink-0">
                      <DurationFlow
                        totalMinutes={spotlightMinsLeft}
                        locale={isVi ? "vi" : "en"}
                        prefix={isVi ? "còn " : "in "}
                      />
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-xl bg-foreground/[0.04] dark:bg-white/[0.04] px-3.5 py-3 font-mono tabular-nums">
                <div className="min-w-0 space-y-1 [overflow-wrap:anywhere]">
                  <span className="block text-micro font-sans font-medium text-muted-foreground">
                    {t.calendar.previous}
                  </span>
                  <span className="block text-sm font-semibold leading-tight text-foreground/80">
                    {cellVal(briefing.spotlight.previous)}
                  </span>
                </div>
                <div className="min-w-0 space-y-1 [overflow-wrap:anywhere]">
                  <span className="block text-micro font-sans font-medium text-muted-foreground">
                    {t.calendar.forecast}
                  </span>
                  <span className="block text-sm font-semibold leading-tight text-foreground">
                    {cellVal(briefing.spotlight.forecast)}
                  </span>
                </div>
                <div className="min-w-0 space-y-1 [overflow-wrap:anywhere]">
                  <span className="block text-micro font-sans font-medium text-muted-foreground">
                    {t.calendar.actual}
                  </span>
                  <span className="block text-sm font-semibold leading-tight text-primary">
                    {cellVal(briefing.spotlight.actual)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-0.5">
                {briefing.nextHigh ? (
                  <span className="min-w-0 text-xs font-medium leading-snug text-destructive [overflow-wrap:anywhere]">
                    {t.calendar.impactHigh}: {briefing.nextHigh.currency} {briefing.nextHigh.title}
                  </span>
                ) : (
                  <span className="truncate text-xs text-muted-foreground">
                    {spotlightSession?.sessions.join(", ") || ""}
                  </span>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  className="shrink-0 gap-1.5 rounded-full bg-foreground/[0.07] dark:bg-white/[0.10] backdrop-blur-md px-3.5 text-xs font-semibold text-foreground shadow-[inset_0_0_0_1px_rgb(15_23_42/0.10)] dark:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.14)] hover:bg-foreground/[0.12] dark:hover:bg-white/[0.16] hover:text-foreground"
                  render={
                    <Link
                      to="/chat"
                      search={{
                        q: `/plan ${briefing.spotlight.currency} news ${briefing.spotlight.title}`,
                      }}
                    />
                  }
                >
                  <MessageSquareIcon className="size-3.5" />
                  <span>{isVi ? "Hỏi AI" : "Ask AI"}</span>
                </Button>
              </div>
            </div>
          ) : (
            <p className="px-5 py-4 text-xs text-muted-foreground">
              {cal.enriched.length ? t.calendar.noMatchFilter : t.calendar.noEvents}
            </p>
          )}
        </Frame.Panel>
      </Frame>

      {/* Impact Breakdown */}
      <Frame data-macro-surface="true" className={cn("rounded-2xl overflow-hidden", FROSTED_COCKPIT_ISLAND)}>
        <Frame.Header className="px-5 pt-4 pb-1 bg-transparent!">
          <div className="flex items-center justify-between gap-2">
            <Frame.Title className="text-micro font-medium text-muted-foreground">
              {isVi ? "Phân bổ tác động" : "Impact breakdown"}
            </Frame.Title>
            <span className="font-mono text-xs tabular-nums font-semibold text-foreground">
              {briefing.pastCount}/{briefing.total}{" "}
              <span className="font-sans text-muted-foreground font-normal">
                {isVi ? "đã qua" : "past"}
              </span>
            </span>
          </div>
        </Frame.Header>

        <Frame.Panel className="px-5 pt-2 pb-5 space-y-3.5 divide-y-0 border-0! ring-0! shadow-none! rounded-none! bg-transparent! dark:bg-transparent!">
          <div className="flex h-2 w-full overflow-hidden rounded-full bg-foreground/[0.06] gap-0.5">
            {briefing.highCount > 0 ? (
              <div
                className="bg-bear h-full rounded-full"
                style={{
                  width: `${(briefing.highCount / Math.max(1, briefing.total)) * 100}%`,
                }}
              />
            ) : null}
            {briefing.medCount > 0 ? (
              <div
                className="bg-warn h-full rounded-full"
                style={{
                  width: `${(briefing.medCount / Math.max(1, briefing.total)) * 100}%`,
                }}
              />
            ) : null}
            {briefing.lowCount > 0 ? (
              <div
                className="bg-info h-full rounded-full"
                style={{
                  width: `${(briefing.lowCount / Math.max(1, briefing.total)) * 100}%`,
                }}
              />
            ) : null}
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
            {[
              { label: t.calendar.impactHigh, count: briefing.highCount, dot: "bg-bear" },
              { label: t.calendar.impactMed, count: briefing.medCount, dot: "bg-warn" },
              { label: t.calendar.impactLow, count: briefing.lowCount, dot: "bg-info" },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between rounded-lg bg-foreground/[0.035] px-2.5 py-1.5">
                <span className="inline-flex items-center gap-1.5 text-muted-foreground text-micro">
                  <span aria-hidden className={cn("size-1.5 rounded-full shrink-0", item.dot)} />
                  {item.label}
                </span>
                <span className="font-mono font-semibold text-foreground">{item.count}</span>
              </div>
            ))}
          </div>

          {briefing.topCurrencies.length > 0 ? (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {briefing.topCurrencies.map(([ccy, count]) => (
                <span
                  key={ccy}
                  className="inline-flex items-center gap-1.5 rounded-full bg-foreground/[0.045] px-2.5 py-1 font-mono text-micro tabular-nums"
                >
                  <span className="font-semibold text-foreground">{ccy}</span>
                  <span className="text-muted-foreground font-medium">{count}</span>
                </span>
              ))}
            </div>
          ) : null}
        </Frame.Panel>
      </Frame>

      {/* Biggest Surprises */}
      {showSurprises && briefing.topSurprises.length > 0 ? (
        <Frame data-macro-surface="true" className={cn("rounded-2xl overflow-hidden", FROSTED_COCKPIT_ISLAND)}>
          <Frame.Header className="px-5 pt-4 pb-1 bg-transparent!">
            <Frame.Title className="text-micro font-medium text-muted-foreground">
              {isVi ? "Chênh lệch thực tế" : "Biggest surprises"}
            </Frame.Title>
          </Frame.Header>
          <Frame.Panel className="px-3 pt-1 pb-3 space-y-1 divide-y-0 border-0! ring-0! shadow-none! rounded-none! bg-transparent! dark:bg-transparent!">
            {briefing.topSurprises.map((s, idx) => (
              <Frame.Row
                key={`${s.currency}-${s.title}-${idx}`}
                className="justify-between gap-2.5 rounded-xl px-2.5 py-2 hover:bg-foreground/[0.035] transition-colors"
              >
                <div className="min-w-0 flex items-center gap-2">
                  <span className="font-mono text-micro font-semibold text-muted-foreground shrink-0">
                    {s.currency}
                  </span>
                  <span className="text-body font-medium text-foreground leading-snug [overflow-wrap:anywhere]">
                    {s.title}
                  </span>
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2 py-0.5 font-mono text-micro font-semibold tabular-nums leading-none",
                    s.direction === "beat"
                      ? "bg-bull/14 text-bull"
                      : "bg-bear/14 text-bear",
                  )}
                >
                  {s.formattedDelta}
                </span>
              </Frame.Row>
            ))}
          </Frame.Panel>
        </Frame>
      ) : null}
    </div>
  );
}

export function MacroCalendarDock({
  cal,
  onInspectEvent,
  headerActions,
  className,
}: {
  cal: MacroCalendarModel;
  onInspectEvent?: (ev: EnrichedCalendarEvent) => void;
  headerActions?: React.ReactNode;
  className?: string;
}) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const [weekDialogOpen, setWeekDialogOpen] = useState(false);

  const {
    scope,
    setScope,
    effectiveScope,
    weekOffset,
    goWeekOffset,
    source,
    handleSelectSource,
    impacts,
    toggleImpact,
    ccySelected,
    toggleCcy,
    sessionFilter,
    setSessionFilter,
    selectedDay,
    setSelectedDay,
    clock,
    data,
    error,
    loading,
    enriched,
    currencies,
    displayEvents,
    weekStrip,
    maxDayTotal,
    weekRangeLabel,
    impactHeatmap,
  } = cal;

  const visibleCount = selectedDay === "all"
    ? displayEvents.length
    : weekStrip.find((day) => day.key === selectedDay)?.total ?? 0;

  const scopes: { id: DeskCalendarScope; label: string }[] = [
    { id: "today", label: t.calendar.today },
    { id: "tomorrow", label: t.calendar.tomorrow },
    { id: "upcoming_high", label: t.calendar.highImpact },
    { id: "week", label: t.calendar.week },
  ];

  const extraCurrencies = currencies.filter(
    (c) => !(CORE_CURRENCIES as readonly string[]).includes(c),
  );

  if (error) {
    return (
      <div className={cn("p-3", className)}>
        <EmptyState
          title={t.calendar.error}
          description={localizeError(error, locale)}
        />
      </div>
    );
  }

  const impactControls = (
    <div
      role="group"
      aria-label={t.calendar.impactFilter}
      className="inline-flex items-center gap-0.5 rounded-full bg-foreground/[0.045] p-0.5 shrink-0 max-w-full"
    >
      {(
        [
          { id: "high", label: t.calendar.impactHigh, dot: "bg-bear" },
          { id: "medium", label: t.calendar.impactMed, dot: "bg-warn" },
          { id: "low", label: t.calendar.impactLow, dot: "bg-info" },
        ] as const
      ).map((opt) => {
        const active = impacts.has(opt.id);
        return (
          <Button
            key={opt.id}
            variant="ghost"
            size="sm"
            aria-pressed={active}
            onClick={() => toggleImpact(opt.id)}
            className={cn(
              "h-7 gap-1.5 rounded-full px-2.5 text-micro sm:text-xs font-semibold touch-manipulation transition-colors",
              active
                ? "bg-card dark:bg-white/[0.12] text-foreground"
                : "text-muted-foreground hover:text-foreground hover:bg-transparent",
            )}
          >
            <span className={cn("size-1.5 rounded-full shrink-0", opt.dot, !active && "opacity-45")} />
            <span>{opt.label}</span>
          </Button>
        );
      })}
    </div>
  );

  const activeExtraCount =
    extraCurrencies.filter((c) => ccySelected.has(c)).length +
    (sessionFilter !== "all" ? 1 : 0);

  return (
    <Frame
      data-macro-surface="true"
      className={cn(
        "@container/dock flex flex-col flex-1 min-h-0 overflow-hidden rounded-2xl",
        FROSTED_COCKPIT_ISLAND,
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 pt-3 pb-2 sm:px-5 sm:gap-2.5 shrink-0 bg-transparent">
        <div className="contents sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-2 sm:w-full @min-[1180px]/dock:w-auto">
          <div
            role="group"
            aria-label={t.calendar.window}
            className="inline-flex items-center gap-0.5 rounded-full bg-foreground/[0.045] p-0.5 shrink-0 max-w-full max-sm:w-full max-sm:justify-between overflow-x-auto scrollbar-none"
          >
            {scopes.map((s) => {
              const active = effectiveScope === s.id;
              const disabledForOtherWeek = weekOffset !== 0 && s.id !== "week";
              return (
                <Button
                  key={s.id}
                  variant="ghost"
                  size="sm"
                  aria-pressed={active}
                  disabled={disabledForOtherWeek}
                  onClick={() => {
                    setScope(s.id);
                    setSelectedDay("all");
                  }}
                  className={cn(
                    "h-7 rounded-full px-2.5 sm:px-3 text-micro sm:text-xs font-semibold touch-manipulation transition-[color,background-color,box-shadow]",
                    active
                      ? "bg-foreground/[0.09] dark:bg-white/[0.14] text-foreground backdrop-blur-md shadow-[inset_0_0_0_1px_rgb(15_23_42/0.10)] dark:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.16)] hover:bg-foreground/[0.12] dark:hover:bg-white/[0.17] hover:text-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-transparent",
                  )}
                >
                  {s.label}
                </Button>
              );
            })}
          </div>

          <div
            role="group"
            aria-label={t.calendar.week}
            className="inline-flex items-center gap-0.5 rounded-full bg-foreground/[0.045] p-0.5 shrink-0"
          >
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => goWeekOffset(weekOffset - 1)}
              disabled={weekOffset <= MIN_CALENDAR_WEEK_OFFSET || loading}
              title={t.calendar.prevWeek}
              aria-label={t.calendar.prevWeek}
              className="size-7 rounded-full text-muted-foreground hover:text-foreground hover:bg-foreground/[0.07]"
            >
              <ChevronLeftIcon className="size-3.5 sm:size-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              aria-pressed={weekOffset !== 0}
              onClick={() => goWeekOffset(0)}
              disabled={loading}
              title={
                weekOffset === 0
                  ? `${t.calendar.thisWeek} (${weekRangeLabel})`
                  : `${t.calendar.backToThisWeek} (${weekRangeLabel})`
              }
              className="h-7 rounded-full px-2 sm:px-2.5 font-mono text-micro sm:text-xs font-semibold tabular-nums text-foreground hover:bg-foreground/[0.07]"
            >
              {weekRangeLabel || t.calendar.thisWeek}
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => goWeekOffset(weekOffset + 1)}
              disabled={weekOffset >= MAX_CALENDAR_WEEK_OFFSET || loading}
              title={t.calendar.nextWeek}
              aria-label={t.calendar.nextWeek}
              className="size-7 rounded-full text-muted-foreground hover:text-foreground hover:bg-foreground/[0.07]"
            >
              <ChevronRightIcon className="size-3.5 sm:size-4" />
            </Button>
          </div>
        </div>

        <div className="contents sm:flex sm:w-full sm:items-center sm:flex-wrap sm:gap-2 min-w-0 @min-[1180px]/dock:w-auto">
          <div className="hidden sm:block">{impactControls}</div>
          <div
            role="group"
            aria-label={t.calendar.currencyFilter}
            className="hidden sm:inline-flex items-center gap-0.5 rounded-full bg-foreground/[0.045] p-0.5 shrink-0"
          >
            {CORE_CURRENCIES.map((c) => {
              const active = ccySelected.has(c);
              return (
                <Button
                  key={c}
                  variant="ghost"
                  size="sm"
                  aria-pressed={active}
                  onClick={() => toggleCcy(c)}
                  className={cn(
                    "h-7 rounded-full px-2.5 font-mono text-xs font-semibold transition-colors",
                    active
                      ? "bg-card dark:bg-white/[0.12] text-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-transparent",
                  )}
                >
                  {c}
                </Button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 shrink-0 sm:ml-auto">
            <Popover>
              <PopoverTrigger
                render={
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={isVi ? "Bộ lọc lịch" : "Calendar filters"}
                    className={cn(
                      "h-8 gap-1.5 rounded-full bg-foreground/[0.055] dark:bg-white/[0.06] backdrop-blur-md max-sm:size-[36px] max-sm:p-0 sm:px-3 text-micro sm:text-xs font-semibold shrink-0 touch-manipulation shadow-[inset_0_0_0_1px_rgb(15_23_42/0.09)] dark:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.10)] hover:bg-foreground/[0.10] dark:hover:bg-white/[0.11]",
                      (activeExtraCount > 0 || impacts.size !== 3)
                        ? "bg-foreground/[0.10] dark:bg-white/[0.13] text-foreground shadow-[inset_0_0_0_1px_rgb(15_23_42/0.12)] dark:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.16)] hover:bg-foreground/[0.14] dark:hover:bg-white/[0.17]"
                        : "text-foreground/90",
                    )}
                  >
                    <SlidersHorizontalIcon className="size-3.5" />
                    <span className="hidden @min-[760px]/dock:inline">{isVi ? "Bộ lọc" : "Filters"}</span>
                    <span className="hidden sm:inline font-mono tabular-nums opacity-85">
                      {sessionFilter !== "all"
                        ? `${sessionFilter.toUpperCase()} (${ccySelected.size})`
                        : `${ccySelected.size}/${currencies.length}`}
                    </span>
                  </Button>
                }
              />
            <PopoverContent align="end" className="w-72 max-w-[calc(100vw-1rem)] p-3 space-y-3">
              <div className="space-y-2 sm:hidden">
                <span className="block text-xs font-semibold text-muted-foreground">{t.calendar.impactFilter}</span>
                {impactControls}
              </div>
              <div className="space-y-2 sm:hidden">
                <span className="block text-xs font-semibold text-muted-foreground">
                  {t.calendar.currencyFilter}
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {CORE_CURRENCIES.map((c) => {
                    const active = ccySelected.has(c);
                    return (
                      <Button
                        key={c}
                        variant="outline"
                        size="sm"
                        aria-pressed={active}
                        onClick={() => toggleCcy(c)}
                        className={cn(
                          "rounded-lg font-mono text-xs font-semibold",
                          active
                            ? "border-primary/50 bg-primary/10 text-primary"
                            : "text-muted-foreground",
                        )}
                      >
                        {c}
                      </Button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-semibold text-muted-foreground">
                  {isVi ? "Tiền tệ mở rộng" : "More Currencies"}
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {extraCurrencies.map((c) => {
                    const active = ccySelected.has(c);
                    return (
                      <Button
                        key={c}
                        variant="outline"
                        size="sm"
                        aria-pressed={active}
                        onClick={() => toggleCcy(c)}
                        className={cn(
                          "rounded-lg font-mono text-xs font-semibold",
                          active
                            ? "border-primary/50 bg-primary/10 text-primary hover:not-disabled:bg-primary/15 hover:not-disabled:text-primary"
                            : FROSTED_PANEL_CHIP,
                        )}
                      >
                        {c}
                      </Button>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-border/50 pt-2.5 space-y-2">
                <span className="block text-xs font-semibold text-muted-foreground">
                  {t.calendar.sessionFilter}
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      { id: "all", label: t.calendar.sessionAll },
                      { id: "asia", label: t.calendar.sessionAsia },
                      { id: "london", label: "LDN" },
                      { id: "ny", label: "NY" },
                    ] as const
                  ).map((opt) => {
                    const active = sessionFilter === opt.id;
                    return (
                      <Button
                        key={opt.id}
                        variant="outline"
                        size="sm"
                        aria-pressed={active}
                        onClick={() => setSessionFilter(opt.id)}
                        className={cn(
                          "rounded-lg px-2 text-xs font-semibold",
                          active
                            ? "border-primary/50 bg-primary/10 text-primary hover:not-disabled:bg-primary/15 hover:not-disabled:text-primary"
                            : FROSTED_PANEL_CHIP,
                        )}
                      >
                        {opt.label}
                      </Button>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-border/50 pt-2.5 space-y-2">
                <span className="block text-xs font-semibold text-muted-foreground">
                  {t.calendar.sourceLabel}
                </span>
                <div
                  role="group"
                  aria-label={t.calendar.sourceLabel}
                  className="grid grid-cols-2 gap-1.5"
                >
                  {(
                    [
                      { id: "biquote", label: "Biquote" },
                      { id: "fxempire", label: "FXEmpire" },
                    ] satisfies Array<{ id: CalendarPreferredSource; label: string }>
                  ).map((src) => {
                    const active = source === src.id;
                    return (
                      <Button
                        key={src.id}
                        variant="outline"
                        size="sm"
                        aria-pressed={active}
                        onClick={() => handleSelectSource(src.id)}
                        className={cn(
                          "rounded-lg px-2 text-xs font-semibold",
                          active
                            ? "border-primary/50 bg-primary/10 text-primary hover:not-disabled:bg-primary/15 hover:not-disabled:text-primary"
                            : FROSTED_PANEL_CHIP,
                        )}
                      >
                        {src.label}
                      </Button>
                    );
                  })}
                </div>
              </div>
            </PopoverContent>
          </Popover>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => setWeekDialogOpen(true)}
            aria-label={isVi ? "Mật độ tin trong tuần" : "Weekly event density"}
            className="h-8 gap-1.5 rounded-full bg-foreground/[0.05] max-sm:size-[36px] max-sm:p-0 sm:px-3 text-xs font-semibold text-foreground shrink-0 touch-manipulation hover:bg-foreground/[0.09]"
          >
            <CalendarDaysIcon className="size-3.5 text-muted-foreground" />
            <span className="hidden @min-[760px]/dock:inline">{isVi ? "Mật độ" : "Density"}</span>
          </Button>

          {headerActions}
          </div>
        </div>
      </div>

      <div className="shrink-0 grid grid-cols-7 gap-1 px-3 py-1.5 sm:px-5">
        {weekStrip.map((d) => {
          const active = selectedDay === d.key;
          const label = !data ? `${d.short} ${d.dayNum}` : `${d.short} ${d.dayNum}, ${d.total} ${isVi ? "sự kiện" : "events"}, ${d.high} ${t.calendar.impactHigh}`;
          return (
            <button
              key={d.key}
              type="button"
              aria-label={label}
              title={label}
              aria-pressed={active}
              aria-current={d.isToday ? "date" : undefined}
              onClick={() => {
                if (scope !== "week") {
                  setScope("week");
                  setSelectedDay(d.key);
                  return;
                }
                setSelectedDay((curr) => (curr === d.key ? "all" : d.key));
              }}
              className={cn(
                "relative flex min-h-10 min-w-0 flex-col items-center justify-center gap-0.5 max-sm:pb-1.5 rounded-xl text-micro tabular-nums transition-colors hover:bg-foreground/[0.05] focus-visible:outline-ring @min-[900px]/dock:flex-row @min-[900px]/dock:gap-1.5 @min-[580px]/dock:text-xs",
                active
                  ? "bg-foreground/[0.09] dark:bg-white/[0.13] text-foreground backdrop-blur-md shadow-[inset_0_0_0_1px_rgb(15_23_42/0.12)] dark:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.15)]"
                  : d.isToday
                    ? "bg-foreground/[0.05] dark:bg-white/[0.06] text-foreground"
                    : "text-muted-foreground",
              )}
            >
              <span className={cn("font-medium", d.isToday && "font-semibold text-foreground")}>
                {d.short} <span className="hidden @min-[480px]/dock:inline">{d.dayNum}</span>
              </span>
              <span className="font-mono font-medium text-foreground @min-[480px]/dock:hidden">{d.dayNum}</span>
              <span className="hidden font-mono @min-[480px]/dock:inline">
                {data && d.total ? d.total : "–"}
                {d.high > 0 && (
                  <span className="text-bear ml-1">({d.high})</span>
                )}
              </span>
              {d.total > 0 && (
                <span aria-hidden className="absolute inset-x-3 bottom-[3px] flex justify-center">
                  <span
                    className={cn("h-[2px] rounded-full", d.high ? "bg-bear/85" : "bg-foreground/20")}
                    style={{ width: `${Math.max(16, (d.total / maxDayTotal) * 100)}%` }}
                  />
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Scrollable Event Ledger */}
      <div className="flex flex-col flex-1 min-h-0 overflow-hidden bg-transparent">
        {!data || clock == null ? (
          <div role="status" aria-label={t.calendar.loading} className="overflow-hidden divide-y divide-border/50">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="grid grid-cols-3 items-center gap-4 px-3 py-4 @min-[680px]/dock:grid-cols-[8rem_1fr_4rem_4rem_6rem]">
                <Skeleton className="col-span-3 h-3 w-20 animate-none @min-[680px]/dock:col-span-1" />
                <Skeleton className="col-span-3 h-3 w-2/3 animate-none @min-[680px]/dock:col-span-1" />
                {[0, 1, 2].map((n) => <Skeleton key={n} className="h-3 w-10 animate-none" />)}
              </div>
            ))}
          </div>
        ) : (
          <CalendarTimeline
            events={displayEvents}
            nowMs={clock}
            selectedDay={selectedDay}
            onSelectDay={setSelectedDay}
            onInspectEvent={onInspectEvent}
            collapsePastGroups={weekOffset === 0}
            emptyLabel={enriched.length === 0 ? t.calendar.noEvents : t.calendar.noMatchFilter}
          />
        )}
      </div>

      {/* Status Footer (Locked) */}
      <div className="flex min-h-9 items-center justify-between gap-2 bg-foreground/[0.025] px-4 sm:px-5 py-1.5 text-xs shrink-0">
        <span className="font-mono tabular-nums text-muted-foreground shrink-0">
          {data && `${visibleCount} ${isVi ? "sự kiện" : visibleCount === 1 ? "event" : "events"}`}
        </span>
        <span className="ml-auto text-right text-muted-foreground text-micro">
          {data && (data.source === "fxempire" ? t.calendar.sourceFx : t.calendar.sourceBq)}
          {data?.stale ? (
            <span className="ml-1.5 text-warn font-medium">({t.calendar.stale})</span>
          ) : null}
        </span>
      </div>

      <Dialog open={weekDialogOpen} onOpenChange={setWeekDialogOpen}>
        <Dialog.Content variant="inset" className="sm:max-w-2xl">
          <Dialog.Header
            title={isVi ? "Mật độ tin trong tuần" : "Weekly event density"}
          />
          <Dialog.Body>
            {impactHeatmap.length >= 2 ? (
              <HeatmapChart
                data={impactHeatmap}
                rows={1}
                layout="fill"
                gap={6}
                cornerRadius={8}
                color="var(--warn)"
                label={isVi ? "Mật độ tin tức theo ngày" : "News density by day"}
                formatCellLabel={(cell) =>
                  cell.date ? `${formatUiDate(cell.date)}: ${cell.count}` : null
                }
              >
                <HeatmapChart.Cells />
                <HeatmapChart.XAxis
                  labels={impactHeatmap.map((column) => {
                    const date = column.bins[0]?.date;
                    if (!date) return "";
                    const names = isVi
                      ? ["CN", "T2", "T3", "T4", "T5", "T6", "T7"]
                      : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
                    return names[date.getUTCDay()] ?? "";
                  })}
                />
                <HeatmapChart.Tooltip
                  formatLabel={(cell) =>
                    cell.date ? `${formatUiDate(cell.date)}: ${cell.count}` : ""
                  }
                />
              </HeatmapChart>
            ) : (
              <p className="text-sm text-muted-foreground py-2">
                {isVi
                  ? "Chọn phạm vi Tuần để xem biểu đồ mật độ 7 ngày."
                  : "Switch scope to Week to view the 7-day density heatmap."}
              </p>
            )}
          </Dialog.Body>
        </Dialog.Content>
      </Dialog>
    </Frame>
  );
}
