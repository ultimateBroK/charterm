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
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { ButtonGroup } from "@/components/panelui/button-group";
import { Dialog } from "@/components/panelui/dialog";
import { Frame } from "@/components/panelui/frame";
import {
  FROSTED_COCKPIT_ISLAND,
  FROSTED_PANEL_CARD,
  FROSTED_PANEL_CHROME,
  FROSTED_PANEL_CHIP,
  FROSTED_PANEL_SUBCARD,
} from "@/components/panelui/frosted-surface";
import { HeatmapChart } from "@/components/panelui/heatmap-chart";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { DeskLoadingState } from "@/components/panelui/dot-matrix";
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
    <div className={cn("flex flex-col gap-3", className)}>
      {/* Next Catalyst Spotlight */}
      <Frame className={cn("rounded-2xl overflow-hidden", FROSTED_COCKPIT_ISLAND)}>
        <Frame.Header className={cn("px-3.5 py-2 border-b border-border/60 dark:border-white/[0.08]", FROSTED_PANEL_CHROME)}>
          <div className="flex items-center justify-between gap-2">
            <Frame.Title className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {briefing.isSpotlightPast
                ? isVi
                  ? "Tin công bố gần nhất"
                  : "Latest Release"
                : briefing.spotlight?.status === "live"
                  ? isVi
                    ? "Đang ra tin"
                    : "Live Catalyst"
                  : isVi
                    ? "Tâm điểm kế tiếp"
                    : "Next Catalyst"}
            </Frame.Title>
            {briefing.spotlight ? (
              <Badge
                variant={
                  briefing.spotlight.impact === "high"
                    ? "destructive"
                    : briefing.spotlight.impact === "medium"
                      ? "warning"
                      : "info"
                }
                size="md"
                className="rounded-full font-mono font-bold uppercase"
              >
                {briefing.spotlight.currency} · {briefing.spotlight.impact}
              </Badge>
            ) : null}
          </div>
        </Frame.Header>

        <Frame.Panel className="p-3 space-y-2.5 rounded-none! border-t-0! bg-transparent! dark:bg-transparent!">
          {briefing.spotlight ? (
            <>
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-[15px] font-bold leading-snug text-foreground line-clamp-2">
                    {briefing.spotlight.title}
                  </h3>
                  {spotlightSession?.killzone ? (
                    <Badge variant="info" size="md" className="rounded-full shrink-0 font-mono">
                      {spotlightSession.killzone}
                    </Badge>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs tabular-nums">
                  {spotlightTime ? (
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="text-[13px] text-primary font-bold">
                          {spotlightTime.utc7Time}
                        </span>
                        <span className="text-[11px] font-medium text-muted-foreground">
                          {LABEL_UTC7}
                        </span>
                      </span>
                      <span className="text-[11px] text-muted-foreground/80">
                        {spotlightTime.utc7Date}
                      </span>
                    </div>
                  ) : null}
                  {spotlightMinsLeft != null && spotlightMinsLeft > 0 ? (
                    <Badge
                      variant="success"
                      size="sm"
                      className="rounded-full font-mono font-semibold shrink-0"
                    >
                      <DurationFlow
                        totalMinutes={spotlightMinsLeft}
                        locale={isVi ? "vi" : "en"}
                        prefix={isVi ? "còn " : "in "}
                      />
                    </Badge>
                  ) : null}
                </div>
              </div>

              <div
                className={cn(
                  "grid grid-cols-3 divide-x divide-border/50 rounded-xl font-mono tabular-nums",
                  FROSTED_PANEL_SUBCARD,
                )}
              >
                <div className="px-3 py-2">
                  <span className="block text-[11px] uppercase tracking-wide text-muted-foreground">
                    {t.calendar.previous}
                  </span>
                  <span className="text-[13px] font-semibold text-muted-foreground">
                    {cellVal(briefing.spotlight.previous)}
                  </span>
                </div>
                <div className="px-3 py-2">
                  <span className="block text-[11px] uppercase tracking-wide text-muted-foreground">
                    {t.calendar.forecast}
                  </span>
                  <span className="text-[13px] font-semibold text-foreground">
                    {cellVal(briefing.spotlight.forecast)}
                  </span>
                </div>
                <div className="px-3 py-2">
                  <span className="block text-[11px] uppercase tracking-wide text-muted-foreground">
                    {t.calendar.actual}
                  </span>
                  <span className="text-[13px] font-bold text-primary">
                    {cellVal(briefing.spotlight.actual)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2.5 pt-0.5">
                {briefing.nextHigh ? (
                  <span className="truncate font-mono text-xs font-medium text-destructive">
                    Tier-1 · {briefing.nextHigh.currency} {briefing.nextHigh.title}
                  </span>
                ) : (
                  <span className="truncate text-xs text-muted-foreground">
                    {spotlightSession?.sessions.join(" · ") || ""}
                  </span>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  className="shrink-0 gap-1.5 rounded-xl border-primary/40 text-xs font-semibold text-primary hover:text-primary"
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
                  <span>Plan AI</span>
                </Button>
              </div>
            </>
          ) : (
            <p className="text-xs text-muted-foreground">
              {cal.loading ? t.calendar.loading : t.calendar.noMatchFilter}
            </p>
          )}
        </Frame.Panel>
      </Frame>

      {/* Impact Breakdown */}
      <Frame className={cn("rounded-2xl overflow-hidden", FROSTED_COCKPIT_ISLAND)}>
        <Frame.Header className={cn("px-3.5 py-2 border-b border-border/60 dark:border-white/[0.08]", FROSTED_PANEL_CHROME)}>
          <div className="flex items-center justify-between gap-2">
            <Frame.Title className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {isVi ? "Phân bổ tác động" : "Impact Breakdown"}
            </Frame.Title>
            <span className="font-mono text-xs tabular-nums font-semibold text-foreground">
              {briefing.pastCount}/{briefing.total}{" "}
              <span className="text-muted-foreground font-normal">
                {isVi ? "đã ra" : "released"}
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

          <div className="grid grid-cols-3 gap-2 font-mono text-xs tabular-nums">
            <div className="flex items-center justify-between rounded-xl border border-bear/25 bg-bear/10 px-2.5 py-1.5 text-bear font-semibold">
              <span>High</span>
              <RollingNumber value={briefing.highCount} />
            </div>
            <div className="flex items-center justify-between rounded-xl border border-warn/25 bg-warn/10 px-2.5 py-1.5 text-warn font-semibold">
              <span>Med</span>
              <RollingNumber value={briefing.medCount} />
            </div>
            <div className="flex items-center justify-between rounded-xl border border-info/25 bg-info/10 px-2.5 py-1.5 text-info font-semibold">
              <span>Low</span>
              <RollingNumber value={briefing.lowCount} />
            </div>
          </div>

          {briefing.topCurrencies.length > 0 ? (
            <div className="grid grid-cols-4 gap-1.5 pt-0.5">
              {briefing.topCurrencies.map(([ccy, count]) => (
                <div
                  key={ccy}
                  className={cn(
                    "flex items-center justify-between gap-1 rounded-xl px-2.5 py-1.5 font-mono text-xs tabular-nums",
                    FROSTED_PANEL_SUBCARD,
                  )}
                >
                  <span className="font-bold text-foreground">{ccy}</span>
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
            <Frame.Title className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {isVi ? "Chênh lệch thực tế" : "Biggest Surprises"}
            </Frame.Title>
          </Frame.Header>
          <Frame.Panel className="rounded-none! border-t-0! bg-transparent! dark:bg-transparent! dark:divide-white/[0.06]">
            {briefing.topSurprises.map((s, idx) => (
              <Frame.Row
                key={`${s.currency}-${s.title}-${idx}`}
                className="justify-between gap-2.5 px-4 py-2.5"
              >
                <div className="min-w-0 flex items-center gap-2">
                  <Badge variant="secondary" size="sm" className="rounded-md font-mono font-bold shrink-0 dark:border dark:border-white/[0.08] dark:bg-white/[0.05]">
                    {s.currency}
                  </Badge>
                  <span className="truncate text-[13px] font-medium text-foreground/95">
                    {s.title}
                  </span>
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded border px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums leading-none",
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
    briefing,
    weekStrip,
    maxDayTotal,
    weekRangeLabel,
    impactHeatmap,
  } = cal;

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

  if (loading && !data) {
    return (
      <DeskLoadingState
        pattern="loading"
        label={t.calendar.loading}
        className={cn("min-h-40", className)}
      />
    );
  }

  if (!data || clock == null) {
    return (
      <DeskLoadingState
        pattern="loading"
        label={t.calendar.loading}
        className={cn("min-h-40", className)}
      />
    );
  }

  const activeExtraCount =
    extraCurrencies.filter((c) => ccySelected.has(c)).length +
    (sessionFilter !== "all" ? 1 : 0);

  return (
    <Frame
      className={cn(
        "flex flex-col flex-1 min-h-0 overflow-hidden rounded-2xl",
        FROSTED_COCKPIT_ISLAND,
        className,
      )}
    >
      {/* Clean PanelUI Filter Toolbar (Locked) */}
      <div className={cn("flex flex-col md:flex-row md:flex-wrap md:items-center md:justify-between gap-1.5 sm:gap-2 border-b border-border/60 dark:border-white/[0.08] px-2 py-1 sm:px-3 sm:py-1.5 shrink-0", FROSTED_PANEL_CHROME)}>
        <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-1 sm:gap-1.5">
          <ButtonGroup aria-label={t.calendar.window} className="shrink-0 max-w-full overflow-x-auto scrollbar-none">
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
              className="size-7 sm:size-8"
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
                  ? t.calendar.thisWeek
                  : `${t.calendar.backToThisWeek} (${weekRangeLabel})`
              }
              className="px-1.5 sm:px-2.5 font-mono text-[11px] sm:text-xs font-semibold tabular-nums"
            >
              {weekOffset === 0
                ? weekRangeLabel || t.calendar.thisWeek
                : `${weekOffset > 0 ? `+${weekOffset}w` : `${weekOffset}w`} · ${weekRangeLabel}`}
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => goWeekOffset(weekOffset + 1)}
              disabled={weekOffset >= MAX_CALENDAR_WEEK_OFFSET || loading}
              title={t.calendar.nextWeek}
              aria-label={t.calendar.nextWeek}
              className="size-7 sm:size-8"
            >
              <ChevronRightIcon className="size-3.5 sm:size-4" />
            </Button>
          </ButtonGroup>
        </div>

        <div className="flex items-center justify-between md:justify-end gap-1 sm:gap-2 overflow-x-auto scrollbar-none">
          <ButtonGroup aria-label={t.calendar.impactFilter} className="shrink-0">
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

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <Popover>
              <PopoverTrigger
                render={
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={t.calendar.currencyFilter}
                    className={cn(
                      "gap-1 sm:gap-1.5 rounded-xl px-2 sm:px-3 text-[11px] sm:text-xs font-semibold shrink-0 touch-manipulation",
                      activeExtraCount > 0 && "border-primary/45 text-primary",
                    )}
                  >
                    <SlidersHorizontalIcon className="size-3.5" />
                    <span className="hidden sm:inline">{isVi ? "Bộ lọc" : "Filters"}</span>
                    <Badge
                      variant={activeExtraCount > 0 ? "info" : "secondary"}
                      size="sm"
                      className="rounded-full font-mono"
                    >
                      {sessionFilter !== "all"
                        ? `${sessionFilter.toUpperCase()} · ${ccySelected.size}`
                        : `${ccySelected.size}/${currencies.length}`}
                    </Badge>
                  </Button>
                }
              />
            <PopoverContent align="end" className="w-72 p-3.5 space-y-3">
              <div className="space-y-2 sm:hidden">
                <span className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {t.calendar.currencyFilter} (Majors)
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
                <span className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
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
                <span className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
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
                <span className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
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
            className="gap-1.5 rounded-xl px-2 sm:px-3 text-xs font-semibold shrink-0 touch-manipulation"
          >
            <CalendarDaysIcon className="size-3.5" />
            <span className="hidden sm:inline">{isVi ? "Mật độ" : "Density"}</span>
          </Button>

          {headerActions}
          </div>
        </div>
      </div>

      {/* Rounded 7-Day Volatility Rhythm Strip (Locked) */}
      <div className="relative border-b border-border/50 dark:border-white/[0.08] bg-transparent px-2 py-1 sm:px-3 sm:py-1.5 shrink-0">
        <div className="flex items-stretch gap-1.5 overflow-x-auto scrollbar-none pr-1 md:pr-0 md:grid md:grid-cols-7 md:gap-1.5">
          {weekStrip.map((d) => {
            const active = selectedDay === d.key;
            const barWidthPct =
              d.total > 0
                ? Math.max(18, Math.round((d.total / maxDayTotal) * 100))
                : 10;
            return (
              <button
                key={d.key}
                type="button"
                onClick={() => {
                  if (scope !== "week") {
                    setScope("week");
                    setSelectedDay(d.key);
                    return;
                  }
                  setSelectedDay((curr) => (curr === d.key ? "all" : d.key));
                }}
                className={cn(
                  "flex flex-col justify-between gap-1.5 rounded-xl border px-2 py-1.5 text-left transition-colors shrink-0 min-w-[116px] md:min-w-0 md:shrink",
                  active
                    ? "border-primary/60 bg-primary/12 text-foreground shadow-xs"
                    : d.isToday
                      ? cn("border-primary/40 text-foreground hover:border-primary/60", FROSTED_PANEL_CARD)
                      : cn("text-muted-foreground hover:text-foreground", FROSTED_PANEL_SUBCARD),
                )}
              >
                <div className="flex items-center justify-between gap-1.5 w-full font-mono text-[11px] sm:text-xs tabular-nums min-w-0">
                  <span className="font-semibold whitespace-nowrap shrink-0">
                    {d.short} {d.dayNum}
                  </span>
                  <span className="inline-flex items-center gap-1 shrink-0">
                    {d.total > 0 ? (
                      <RollingNumber
                        value={d.total}
                        className="font-bold text-foreground"
                      />
                    ) : (
                      <span>0</span>
                    )}
                    {d.high > 0 ? (
                      <Badge
                        variant="destructive"
                        size="sm"
                        className="rounded-md px-1 font-mono font-bold leading-none shrink-0"
                      >
                        {d.high}!
                      </Badge>
                    ) : null}
                  </span>
                </div>
                <div className="h-1 w-full rounded-full bg-border/40 dark:bg-white/[0.08] overflow-hidden">
                  <div
                    className={cn(
                      "h-full rounded-full transition-[width]",
                      d.high > 0
                        ? "bg-bear"
                        : d.total > 0
                          ? "bg-primary/75"
                          : "bg-muted-foreground/20",
                    )}
                    style={{ width: `${barWidthPct}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Event Ledger */}
      <div className="flex flex-col flex-1 min-h-0 overflow-hidden bg-transparent">
        <CalendarTimeline
          events={displayEvents}
          nowMs={clock}
          selectedDay={selectedDay}
          onSelectDay={setSelectedDay}
          onInspectEvent={onInspectEvent}
          collapsePastGroups={weekOffset === 0}
          emptyLabel={
            enriched.length === 0 ? t.calendar.noEvents : t.calendar.noMatchFilter
          }
        />
      </div>

      {/* Status Footer (Locked) */}
      <div className={cn("flex flex-wrap items-center justify-between gap-2 border-t border-border/50 dark:border-white/[0.08] px-3 py-1 sm:px-3.5 sm:py-1.5 text-xs shrink-0", FROSTED_PANEL_CHROME)}>
        <span className="inline-flex items-baseline gap-1.5 font-mono tabular-nums text-muted-foreground">
          <RollingNumber value={displayEvents.length} className="font-semibold text-foreground" />
          <span>{isVi ? "sự kiện" : "events"}</span>
          {briefing.highCount > 0 ? (
            <>
              <span>·</span>
              <RollingNumber
                value={briefing.highCount}
                className="text-bear font-semibold"
              />
              <span className="text-bear font-medium">Tier-1</span>
            </>
          ) : null}
        </span>

        <span className="ml-auto text-muted-foreground truncate">
          {data.source === "fxempire" ? t.calendar.sourceFx : t.calendar.sourceBq}
          {data.stale ? (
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
                    ? `${cell.date.toLocaleDateString(isVi ? "vi-VN" : "en-US")}: ${cell.count}`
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
                    return names[date.getDay()] ?? "";
                  })}
                />
                <HeatmapChart.Tooltip
                  formatLabel={(cell) =>
                    cell.date
                      ? `${cell.date.toLocaleDateString(isVi ? "vi-VN" : "en-US")}: ${cell.count}`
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
