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
import { DurationFlow } from "@/components/desk/rolling-time";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Dialog } from "@/components/panelui/dialog";
import { Frame } from "@/components/panelui/frame";
import {
  FROSTED_COCKPIT_ISLAND,
  FROSTED_PANEL_CHROME,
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
      <Frame className={cn("rounded-2xl overflow-hidden", FROSTED_COCKPIT_ISLAND)}>
        <Frame.Header className={cn("px-4 py-2.5 border-b border-border/60 dark:border-white/[0.08]", FROSTED_PANEL_CHROME)}>
          <div className="flex items-center justify-between gap-3">
            <Frame.Title className="text-xs font-medium text-muted-foreground">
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
                  "inline-flex items-center gap-1.5 text-xs font-mono font-semibold shrink-0",
                  briefing.spotlight.impact === "high" ? "text-bear" : "text-muted-foreground",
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

        <Frame.Panel className="divide-y-0 p-0 rounded-none! border-t-0! bg-transparent! dark:bg-transparent!">
          {briefing.spotlight ? (
            <>
              <div className="px-4 py-4 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-base font-semibold leading-snug tracking-tight text-foreground [overflow-wrap:anywhere]">
                    {briefing.spotlight.title}
                  </h3>
                  {spotlightSession?.killzone ? (
                    <span className="shrink-0 pt-0.5 font-mono text-[11px] font-medium text-muted-foreground">
                      {spotlightSession.killzone}
                    </span>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 font-mono text-xs tabular-nums">
                  {spotlightTime ? (
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
                      <span className="inline-flex items-baseline gap-1">
                        <span className="text-[13px] text-primary font-semibold">
                          {spotlightTime.utc7Time}
                        </span>
                        <span className="text-[11px] font-medium text-muted-foreground">
                          {LABEL_UTC7}
                        </span>
                      </span>
                      <span aria-hidden className="text-muted-foreground/70">·</span>
                      <span className="text-[11px] text-muted-foreground">
                        {spotlightTime.utc7Date}
                      </span>
                    </div>
                  ) : null}
                  {spotlightMinsLeft != null && spotlightMinsLeft > 0 ? (
                    <span className="text-[11px] text-primary font-medium shrink-0">
                      <DurationFlow
                        totalMinutes={spotlightMinsLeft}
                        locale={isVi ? "vi" : "en"}
                        prefix={isVi ? "còn " : "in "}
                      />
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4 border-t border-border/50 dark:border-white/[0.08] px-4 py-3.5 font-mono tabular-nums">
                <div className="min-w-0 space-y-1 [overflow-wrap:anywhere]">
                  <span className="block text-[11px] font-sans font-medium text-muted-foreground">
                    {t.calendar.previous}
                  </span>
                  <span className="block text-sm font-semibold leading-tight text-foreground/80">
                    {cellVal(briefing.spotlight.previous)}
                  </span>
                </div>
                <div className="min-w-0 space-y-1 [overflow-wrap:anywhere]">
                  <span className="block text-[11px] font-sans font-medium text-muted-foreground">
                    {t.calendar.forecast}
                  </span>
                  <span className="block text-sm font-semibold leading-tight text-foreground">
                    {cellVal(briefing.spotlight.forecast)}
                  </span>
                </div>
                <div className="min-w-0 space-y-1 [overflow-wrap:anywhere]">
                  <span className="block text-[11px] font-sans font-medium text-muted-foreground">
                    {t.calendar.actual}
                  </span>
                  <span className="block text-sm font-semibold leading-tight text-primary">
                    {cellVal(briefing.spotlight.actual)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-border/50 dark:border-white/[0.08] px-4 py-3">
                {briefing.nextHigh ? (
                  <span className="min-w-0 text-xs font-medium leading-snug text-destructive [overflow-wrap:anywhere]">
                    {t.calendar.impactHigh} · {briefing.nextHigh.currency} {briefing.nextHigh.title}
                  </span>
                ) : (
                  <span className="truncate text-xs text-muted-foreground">
                    {spotlightSession?.sessions.join(" · ") || ""}
                  </span>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  className="shrink-0 gap-1.5 rounded-lg border-primary/40 px-3 text-xs font-semibold text-primary hover:text-primary"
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
            </>
          ) : (
            <p className="px-4 py-3.5 text-xs text-muted-foreground">
              {cal.enriched.length ? t.calendar.noMatchFilter : t.calendar.noEvents}
            </p>
          )}
        </Frame.Panel>
      </Frame>

      {/* Impact Breakdown */}
      <Frame className={cn("rounded-2xl overflow-hidden", FROSTED_COCKPIT_ISLAND)}>
        <Frame.Header className={cn("px-3.5 py-2 border-b border-border/60 dark:border-white/[0.08]", FROSTED_PANEL_CHROME)}>
          <div className="flex items-center justify-between gap-2">
            <Frame.Title className="text-xs font-medium text-muted-foreground">
              {isVi ? "Phân bổ tác động" : "Impact breakdown"}
            </Frame.Title>
            <span className="font-mono text-xs tabular-nums font-medium text-foreground">
              {briefing.pastCount}/{briefing.total}{" "}
              <span className="font-sans text-muted-foreground font-normal">
                {isVi ? "đã qua" : "past"}
              </span>
            </span>
          </div>
        </Frame.Header>

        <Frame.Panel className="p-3 space-y-2.5 rounded-none! border-t-0! bg-transparent! dark:bg-transparent!">
          <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted/40 dark:bg-white/[0.06]">
            {briefing.highCount > 0 ? (
              <div
                className="bg-bear h-full"
                style={{
                  width: `${(briefing.highCount / Math.max(1, briefing.total)) * 100}%`,
                }}
              />
            ) : null}
            {briefing.medCount > 0 ? (
              <div
                className="bg-warn h-full"
                style={{
                  width: `${(briefing.medCount / Math.max(1, briefing.total)) * 100}%`,
                }}
              />
            ) : null}
            {briefing.lowCount > 0 ? (
              <div
                className="bg-info h-full"
                style={{
                  width: `${(briefing.lowCount / Math.max(1, briefing.total)) * 100}%`,
                }}
              />
            ) : null}
          </div>

          <div className="grid grid-cols-3 divide-x divide-border/60 text-xs tabular-nums">
            {[
              [t.calendar.impactHigh, briefing.highCount],
              [t.calendar.impactMed, briefing.medCount],
              [t.calendar.impactLow, briefing.lowCount],
            ].map(([label, count]) => (
              <div key={label} className="flex items-center justify-between px-2 first:pl-0 last:pr-0">
                <span className="text-muted-foreground">{label}</span>
                <span className="font-mono font-semibold">{count}</span>
              </div>
            ))}
          </div>

          {briefing.topCurrencies.length > 0 ? (
            <div className="grid grid-cols-4 gap-2 border-t border-border/60 pt-2.5">
              {briefing.topCurrencies.map(([ccy, count]) => (
                <div
                  key={ccy}
                  className="flex items-center justify-between font-mono text-xs tabular-nums"
                >
                  <span className="font-semibold text-foreground">{ccy}</span>
                  <span className="text-muted-foreground font-semibold">{count}</span>
                </div>
              ))}
            </div>
          ) : null}
        </Frame.Panel>
      </Frame>

      {/* Biggest Surprises */}
      {showSurprises && briefing.topSurprises.length > 0 ? (
        <Frame className={cn("rounded-2xl overflow-hidden", FROSTED_COCKPIT_ISLAND)}>
          <Frame.Header className={cn("px-3.5 py-2 border-b border-border/60 dark:border-white/[0.08]", FROSTED_PANEL_CHROME)}>
            <Frame.Title className="text-xs font-medium text-muted-foreground">
              {isVi ? "Chênh lệch thực tế" : "Biggest surprises"}
            </Frame.Title>
          </Frame.Header>
          <Frame.Panel className="rounded-none! border-t-0! bg-transparent! dark:bg-transparent! dark:divide-white/[0.06]">
            {briefing.topSurprises.map((s, idx) => (
              <Frame.Row
                key={`${s.currency}-${s.title}-${idx}`}
                className="justify-between gap-2.5 px-4 py-2.5"
              >
                <div className="min-w-0 flex items-center gap-2">
                  <span className="font-mono text-xs text-muted-foreground">{s.currency}</span>
                  <span className="text-[13px] font-medium text-foreground leading-snug [overflow-wrap:anywhere]">
                    {s.title}
                  </span>
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded border px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums leading-none",
                    s.direction === "beat"
                      ? "border-bull/35 bg-bull/14 text-bull"
                      : "border-bear/35 bg-bear/14 text-bear",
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
    <ButtonGroup aria-label={t.calendar.impactFilter} className="shrink-0 max-w-full">
      {(
        [
          { id: "high", label: t.calendar.impactHigh, dot: "bg-bear" },
          { id: "medium", label: t.calendar.impactMed, dot: "bg-warn" },
          { id: "low", label: t.calendar.impactLow, dot: "bg-info" },
        ] as const
      ).map((opt) => (
        <Button
          key={opt.id}
          variant="ghost"
          size="sm"
          aria-pressed={impacts.has(opt.id)}
          onClick={() => toggleImpact(opt.id)}
          className="gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 text-[11px] sm:text-xs font-semibold touch-manipulation"
        >
          <span className={cn("size-2 rounded-full shrink-0", opt.dot)} />
          <span>{opt.label}</span>
        </Button>
      ))}
    </ButtonGroup>
  );

  const activeExtraCount =
    extraCurrencies.filter((c) => ccySelected.has(c)).length +
    (sessionFilter !== "all" ? 1 : 0);

  return (
    <Frame
      className={cn(
        "@container/dock flex flex-col flex-1 min-h-0 overflow-hidden rounded-2xl",
        FROSTED_COCKPIT_ISLAND,
        className,
      )}
    >
      <div className={cn("flex flex-wrap items-center justify-between gap-1 border-b border-border/60 px-2 py-1.5 sm:px-3 sm:gap-2 shrink-0", FROSTED_PANEL_CHROME)}>
        <div className="contents sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-2 sm:w-full @min-[1180px]/dock:w-auto">
          <ButtonGroup aria-label={t.calendar.window} className="shrink-0 max-w-full max-sm:w-full max-sm:justify-between overflow-x-auto scrollbar-none">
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
                  className="px-1.5 sm:px-2.5 text-[11px] sm:text-xs font-semibold touch-manipulation"
                >
                  {s.label}
                </Button>
              );
            })}
          </ButtonGroup>

          <ButtonGroup aria-label={t.calendar.week} className="shrink-0">
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => goWeekOffset(weekOffset - 1)}
              disabled={weekOffset <= MIN_CALENDAR_WEEK_OFFSET || loading}
              title={t.calendar.prevWeek}
              aria-label={t.calendar.prevWeek}
              className="size-[32px]"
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
                  ? `${t.calendar.thisWeek} · ${weekRangeLabel}`
                  : `${t.calendar.backToThisWeek} (${weekRangeLabel})`
              }
              className="px-1 sm:px-2.5 font-mono text-[11px] sm:text-xs font-semibold tabular-nums"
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
              className="size-[32px]"
            >
              <ChevronRightIcon className="size-3.5 sm:size-4" />
            </Button>
          </ButtonGroup>
        </div>

        <div className="contents sm:flex sm:w-full sm:items-center sm:flex-wrap sm:gap-2 min-w-0 @min-[1180px]/dock:w-auto">
          <div className="hidden sm:block">{impactControls}</div>
          <ButtonGroup aria-label={t.calendar.currencyFilter} className="hidden sm:flex shrink-0">
            {CORE_CURRENCIES.map((c) => (
              <Button
                key={c}
                variant="ghost"
                size="sm"
                aria-pressed={ccySelected.has(c)}
                onClick={() => toggleCcy(c)}
                className="px-2.5 font-mono text-xs font-semibold"
              >
                {c}
              </Button>
            ))}
          </ButtonGroup>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0 sm:ml-auto">
            <Popover>
              <PopoverTrigger
                render={
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={isVi ? "Bộ lọc lịch" : "Calendar filters"}
                    className={cn(
                      "gap-1 sm:gap-1.5 rounded-lg max-sm:size-[36px] max-sm:p-0 sm:px-3 text-[11px] sm:text-xs font-semibold shrink-0 touch-manipulation",
                      (activeExtraCount > 0 || impacts.size !== 3) && "border-primary/45 text-primary",
                    )}
                  >
                    <SlidersHorizontalIcon className="size-3.5" />
                    <span className="hidden @min-[760px]/dock:inline">{isVi ? "Bộ lọc" : "Filters"}</span>
                    <span className="hidden sm:inline font-mono tabular-nums">
                      {sessionFilter !== "all"
                        ? `${sessionFilter.toUpperCase()} · ${ccySelected.size}`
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
            variant="outline"
            size="sm"
            onClick={() => setWeekDialogOpen(true)}
            aria-label={isVi ? "Mật độ tin trong tuần" : "Weekly event density"}
            className="gap-1.5 rounded-lg max-sm:size-[36px] max-sm:p-0 sm:px-3 text-xs font-semibold shrink-0 touch-manipulation"
          >
            <CalendarDaysIcon className="size-3.5" />
            <span className="hidden @min-[760px]/dock:inline">{isVi ? "Mật độ" : "Density"}</span>
          </Button>

          {headerActions}
          </div>
        </div>
      </div>

      <div className="shrink-0 grid grid-cols-7 gap-0.5 border-b border-border/60 px-1 py-1 sm:px-2">
        {weekStrip.map((d) => {
          const active = selectedDay === d.key;
          const label = !data ? `${d.short} ${d.dayNum}` : `${d.short} ${d.dayNum} · ${d.total} ${isVi ? "sự kiện" : "events"} · ${d.high} ${t.calendar.impactHigh}`;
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
                "relative flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg text-micro tabular-nums transition-colors hover:bg-muted focus-visible:outline-ring @min-[900px]/dock:flex-row @min-[900px]/dock:gap-1.5 @min-[580px]/dock:text-xs",
                active ? "bg-primary/12 text-primary" : "text-muted-foreground",
              )}
            >
              <span className={cn("font-medium", d.isToday && "font-semibold text-primary")}>
                {d.short} <span className="hidden @min-[480px]/dock:inline">{d.dayNum}</span>
              </span>
              <span className="font-mono font-medium text-foreground @min-[480px]/dock:hidden">{d.dayNum}</span>
              <span className="hidden font-mono @min-[480px]/dock:inline">
                {data && d.total ? d.total : "–"}
                {d.high > 0 && (
                  <span className="text-bear"> · {d.high}</span>
                )}
              </span>
              {d.total > 0 && (
                <span aria-hidden className="absolute inset-x-2 bottom-1 flex justify-center">
                  <span
                    className={cn("h-0.5 rounded-full", d.high ? "bg-bear" : "bg-muted-foreground/70")}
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
      <div className={cn("flex min-h-8 items-center justify-between gap-2 border-t border-border/50 dark:border-white/[0.08] px-3 py-1 sm:px-3.5 sm:py-1.5 text-xs shrink-0", FROSTED_PANEL_CHROME)}>
        <span className="font-mono tabular-nums text-muted-foreground shrink-0">
          {data && `${visibleCount} ${isVi ? "sự kiện" : visibleCount === 1 ? "event" : "events"}`}
        </span>
        <span className="ml-auto text-right text-muted-foreground text-[11px]">
          {data && (data.source === "fxempire" ? t.calendar.sourceFx : t.calendar.sourceBq)}
          {data?.stale ? (
            <span className="ml-1.5 text-warn font-medium">· {t.calendar.stale}</span>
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
                  cell.date
                    ? `${cell.date.toLocaleDateString(isVi ? "vi-VN" : "en-GB", { timeZone: "Asia/Ho_Chi_Minh" })}: ${cell.count}`
                    : null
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
                    cell.date
                      ? `${cell.date.toLocaleDateString(isVi ? "vi-VN" : "en-GB", { timeZone: "Asia/Ho_Chi_Minh" })}: ${cell.count}`
                      : ""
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
