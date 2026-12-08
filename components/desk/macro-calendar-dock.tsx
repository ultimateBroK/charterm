"use client";

import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  CalendarDaysIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  MessageSquareIcon,
  PlusIcon,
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
  LABEL_UTC,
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
    <div className={cn("divide-y divide-border/50 bg-background", className)}>
      {/* Next Catalyst Spotlight */}
      <div className="px-3 py-2 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[9.5px] font-semibold uppercase tracking-wider text-muted-foreground">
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
          </span>
          {briefing.spotlight ? (
            <span
              className={cn(
                "rounded px-1.5 py-0 font-mono text-[9.5px] font-bold uppercase",
                briefing.spotlight.impact === "high"
                  ? "bg-bear/15 text-bear"
                  : briefing.spotlight.impact === "medium"
                    ? "bg-warn/15 text-warn"
                    : "bg-info/15 text-info",
              )}
            >
              {briefing.spotlight.currency} · {briefing.spotlight.impact}
            </span>
          ) : null}
        </div>

        {briefing.spotlight ? (
          <>
            <div className="space-y-1">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-[12.5px] font-bold leading-snug text-foreground line-clamp-2">
                  {briefing.spotlight.title}
                </h3>
                {spotlightSession?.killzone ? (
                  <span className="shrink-0 rounded border border-info/30 bg-info/10 px-1 py-0 font-mono text-[9.5px] font-semibold text-info">
                    {spotlightSession.killzone}
                  </span>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[10.5px] tabular-nums">
                {spotlightTime?.sharedDate ? (
                  <span className="inline-flex flex-wrap items-center gap-1">
                    <span className="text-muted-foreground">{spotlightTime.sharedDate}</span>
                    <span className="text-muted-foreground/45">·</span>
                    <span className="text-primary font-semibold">
                      {spotlightTime.utc7Time} {LABEL_UTC7}
                    </span>
                    <span className="text-muted-foreground/45">·</span>
                    <span className="text-muted-foreground font-normal">
                      {spotlightTime.utcTime} {LABEL_UTC}
                    </span>
                  </span>
                ) : spotlightTime ? (
                  <span className="inline-flex flex-wrap items-center gap-1">
                    <span className="text-primary font-semibold">
                      {spotlightTime.utc7Date} · {spotlightTime.utc7Time} {LABEL_UTC7}
                    </span>
                    <span className="text-muted-foreground/45">·</span>
                    <span className="text-muted-foreground font-normal">
                      {spotlightTime.utcDate} · {spotlightTime.utcTime} {LABEL_UTC}
                    </span>
                  </span>
                ) : null}
                {spotlightMinsLeft != null && spotlightMinsLeft > 0 ? (
                  <DurationFlow
                    totalMinutes={spotlightMinsLeft}
                    locale={isVi ? "vi" : "en"}
                    prefix={isVi ? "còn " : "in "}
                    className="text-primary font-semibold"
                  />
                ) : null}
              </div>
            </div>

            <div className="grid grid-cols-3 divide-x divide-border/45 rounded-md border border-border/50 bg-card/30 font-mono tabular-nums">
              <div className="px-2 py-1">
                <span className="block text-[9px] uppercase text-muted-foreground">
                  {t.calendar.previous}
                </span>
                <span className="text-[11px] font-semibold text-muted-foreground">
                  {cellVal(briefing.spotlight.previous)}
                </span>
              </div>
              <div className="px-2 py-1">
                <span className="block text-[9px] uppercase text-muted-foreground">
                  {t.calendar.forecast}
                </span>
                <span className="text-[11px] font-semibold text-foreground">
                  {cellVal(briefing.spotlight.forecast)}
                </span>
              </div>
              <div className="px-2 py-1">
                <span className="block text-[9px] uppercase text-muted-foreground">
                  {t.calendar.actual}
                </span>
                <span className="text-[11px] font-bold text-primary">
                  {cellVal(briefing.spotlight.actual)}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-0.5">
              {briefing.nextHigh ? (
                <span className="truncate font-mono text-[10px] text-bear">
                  Tier-1: {briefing.nextHigh.currency} {briefing.nextHigh.title}
                </span>
              ) : (
                <span className="truncate text-[10px] text-muted-foreground">
                  {spotlightSession?.sessions.join(" · ") || ""}
                </span>
              )}
              <Link
                to="/chat"
                search={{
                  q: `/plan-news ${briefing.spotlight.currency} ${briefing.spotlight.title}`,
                }}
                className="inline-flex items-center gap-1 rounded border border-primary/40 bg-primary/10 px-1.5 py-0.5 text-[10.5px] font-semibold text-primary hover:bg-primary/15 shrink-0"
              >
                <MessageSquareIcon className="size-2.5" />
                <span>{isVi ? "Plan AI" : "Plan AI"}</span>
              </Link>
            </div>
          </>
        ) : (
          <p className="text-[11px] text-muted-foreground">
            {cal.loading ? t.calendar.loading : t.calendar.noMatchFilter}
          </p>
        )}
      </div>

      {/* Compact Impact Breakdown */}
      <div className="px-3 py-2 space-y-1.5">
        <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
          <span className="font-semibold uppercase tracking-wider text-muted-foreground">
            {isVi ? "Phân bổ tác động" : "Impact Breakdown"}
          </span>
          <span className="tabular-nums text-foreground font-semibold">
            {briefing.pastCount}/{briefing.total}{" "}
            <span className="text-muted-foreground font-normal">
              {isVi ? "đã ra" : "released"}
            </span>
          </span>
        </div>

        <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted/35">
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

        <div className="flex items-center justify-between font-mono text-[10px] tabular-nums text-muted-foreground">
          <span className="text-bear font-semibold">
            High: <RollingNumber value={briefing.highCount} />
          </span>
          <span className="text-warn font-semibold">
            Med: <RollingNumber value={briefing.medCount} />
          </span>
          <span className="text-info font-semibold">
            Low: <RollingNumber value={briefing.lowCount} />
          </span>
        </div>

        {briefing.topCurrencies.length > 0 ? (
          <div className="grid grid-cols-4 gap-1 pt-0.5">
            {briefing.topCurrencies.map(([ccy, count]) => (
              <div
                key={ccy}
                className="flex items-center justify-between gap-1 rounded border border-border/45 bg-card/30 px-1.5 py-0.5 font-mono text-[10px] tabular-nums"
              >
                <span className="font-bold text-foreground">{ccy}</span>
                <span className="text-muted-foreground">{count}</span>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      {/* Biggest Surprises */}
      {showSurprises && briefing.topSurprises.length > 0 ? (
        <div className="px-3 py-2 space-y-1">
          <span className="block font-mono text-[9.5px] font-semibold uppercase tracking-wider text-muted-foreground">
            {isVi ? "Chênh lệch thực tế" : "Biggest Surprises"}
          </span>
          <div className="divide-y divide-border/40">
            {briefing.topSurprises.map((s, idx) => (
              <div
                key={`${s.currency}-${s.title}-${idx}`}
                className="flex items-center justify-between gap-2 py-1 first:pt-0 last:pb-0 text-[10.5px]"
              >
                <div className="min-w-0 flex items-center gap-1.5">
                  <span className="rounded bg-muted px-1 py-0 font-mono text-[9.5px] font-bold text-foreground shrink-0">
                    {s.currency}
                  </span>
                  <span className="truncate text-foreground/90">{s.title}</span>
                </div>
                <span
                  className={cn(
                    "font-mono font-bold tabular-nums shrink-0",
                    s.direction === "beat" ? "text-bull" : "text-bear",
                  )}
                >
                  {s.formattedDelta}
                </span>
              </div>
            ))}
          </div>
        </div>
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

  return (
    <div className={cn("flex flex-col flex-1 min-h-0 bg-background overflow-hidden", className)}>
      {/* Compact Terminal Filter Deck */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-border/60 bg-card/25 px-2.5 py-1 shrink-0">
        <div className="flex flex-wrap items-center gap-1">
          <ButtonGroup aria-label={t.calendar.window} className="shrink-0">
            {scopes.map((s) => {
              const active = effectiveScope === s.id;
              const disabledForOtherWeek = weekOffset !== 0 && s.id !== "week";
              return (
                <Button
                  key={s.id}
                  variant="ghost"
                  size="xs"
                  aria-pressed={active}
                  disabled={disabledForOtherWeek}
                  onClick={() => {
                    setScope(s.id);
                    setSelectedDay("all");
                  }}
                  className="h-6 px-1.5 text-[10.5px] font-semibold"
                >
                  {s.label}
                </Button>
              );
            })}
          </ButtonGroup>

          <ButtonGroup aria-label={t.calendar.week} className="shrink-0">
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={() => goWeekOffset(weekOffset - 1)}
              disabled={weekOffset <= MIN_CALENDAR_WEEK_OFFSET || loading}
              title={t.calendar.prevWeek}
              aria-label={t.calendar.prevWeek}
              className="size-6"
            >
              <ChevronLeftIcon className="size-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="xs"
              aria-pressed={weekOffset !== 0}
              onClick={() => goWeekOffset(0)}
              disabled={loading}
              title={
                weekOffset === 0
                  ? t.calendar.thisWeek
                  : `${t.calendar.backToThisWeek} (${weekRangeLabel})`
              }
              className="h-6 px-1.5 font-mono text-[10.5px] font-semibold tabular-nums"
            >
              {weekOffset === 0
                ? weekRangeLabel || t.calendar.thisWeek
                : `${weekOffset > 0 ? `+${weekOffset}w` : `${weekOffset}w`} · ${weekRangeLabel}`}
            </Button>
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={() => goWeekOffset(weekOffset + 1)}
              disabled={weekOffset >= MAX_CALENDAR_WEEK_OFFSET || loading}
              title={t.calendar.nextWeek}
              aria-label={t.calendar.nextWeek}
              className="size-6"
            >
              <ChevronRightIcon className="size-3.5" />
            </Button>
          </ButtonGroup>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <ButtonGroup aria-label={t.calendar.impactFilter} className="shrink-0">
            {(
              [
                { id: "low", label: t.calendar.impactLow, dot: "bg-info" },
                { id: "medium", label: t.calendar.impactMed, dot: "bg-warn" },
                { id: "high", label: t.calendar.impactHigh, dot: "bg-bear" },
              ] as const
            ).map((opt) => (
              <Button
                key={opt.id}
                variant="ghost"
                size="xs"
                aria-pressed={impacts.has(opt.id)}
                onClick={() => toggleImpact(opt.id)}
                className="h-6 gap-1 px-1.5 text-[10.5px] font-semibold"
              >
                <span className={cn("size-1.5 rounded-full shrink-0", opt.dot)} />
                <span>{opt.label}</span>
              </Button>
            ))}
          </ButtonGroup>

          <ButtonGroup aria-label={t.calendar.currencyFilter} className="shrink-0">
            {CORE_CURRENCIES.map((c) => (
              <Button
                key={c}
                variant="ghost"
                size="xs"
                aria-pressed={ccySelected.has(c)}
                onClick={() => toggleCcy(c)}
                className="h-6 px-1.5 font-mono text-[10.5px] font-semibold"
              >
                {c}
              </Button>
            ))}

            <Popover>
              <PopoverTrigger
                render={
                  <Button
                    variant="ghost"
                    size="xs"
                    aria-label={t.calendar.currencyFilter}
                    className="h-6 gap-0.5 px-1.5 font-mono text-[10.5px] font-semibold"
                  >
                    <PlusIcon className="size-3" />
                    <span>
                      {ccySelected.size}/{currencies.length}
                    </span>
                  </Button>
                }
              />
              <PopoverContent align="end" className="w-64 p-3 space-y-2.5">
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {t.calendar.currencyFilter}
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {extraCurrencies.map((c) => {
                      const active = ccySelected.has(c);
                      return (
                        <Button
                          key={c}
                          variant="outline"
                          size="sm"
                          onClick={() => toggleCcy(c)}
                          className={cn(
                            "h-auto rounded-md px-2 py-1 font-mono text-[11px] font-semibold",
                            active
                              ? "border-primary/50 bg-primary/10 text-primary hover:not-disabled:bg-primary/15 hover:not-disabled:text-primary"
                              : "border-border/50 bg-background text-muted-foreground hover:not-disabled:text-foreground",
                          )}
                        >
                          {c}
                        </Button>
                      );
                    })}
                  </div>
                </div>
                <div className="border-t border-border/50 pt-2 space-y-1.5">
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {t.calendar.sourceLabel}
                  </span>
                  <div
                    role="group"
                    aria-label={t.calendar.sourceLabel}
                    className="grid grid-cols-3 gap-1"
                  >
                    {(
                      [
                        { id: "tradingview", label: "TradingView" },
                        { id: "biquote", label: "Biquote" },
                        { id: "fxempire", label: "FXEmpire" },
                      ] satisfies Array<{ id: CalendarPreferredSource; label: string }>
                    ).map((src) => {
                      const active = source === src.id;
                      return (
                        <Button
                          key={src.id}
                          variant="outline"
                          size="xs"
                          aria-pressed={active}
                          onClick={() => handleSelectSource(src.id)}
                          className={cn(
                            "h-7 px-1.5 text-[10.5px] font-semibold",
                            active
                              ? "border-primary/50 bg-primary/10 text-primary hover:not-disabled:bg-primary/15 hover:not-disabled:text-primary"
                              : "border-border/50 bg-background text-muted-foreground hover:not-disabled:text-foreground",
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
          </ButtonGroup>

          <ButtonGroup aria-label={t.calendar.sessionFilter} className="shrink-0">
            {(
              [
                { id: "all", label: t.calendar.sessionAll },
                { id: "asia", label: t.calendar.sessionAsia },
                { id: "london", label: "LDN" },
                { id: "ny", label: "NY" },
              ] as const
            ).map((opt) => (
              <Button
                key={opt.id}
                variant="ghost"
                size="xs"
                aria-pressed={sessionFilter === opt.id}
                onClick={() => setSessionFilter(opt.id)}
                className="h-6 px-1.5 text-[10.5px] font-semibold"
              >
                {opt.label}
              </Button>
            ))}
          </ButtonGroup>

          <Button
            variant="outline"
            size="xs"
            onClick={() => setWeekDialogOpen(true)}
            className="h-6 px-2 text-[10.5px] font-semibold shrink-0"
          >
            <CalendarDaysIcon className="size-3" />
            <span className="hidden sm:inline">{isVi ? "Mật độ" : "Density"}</span>
          </Button>

          {headerActions}
        </div>
      </div>

      {/* Slim 7-Day Volatility Rhythm Strip (also syncs 24H Map pins to selected day) */}
      <div className="border-b border-border/50 bg-background px-2.5 py-1 shrink-0">
        <div className="flex items-stretch gap-1 overflow-x-auto scrollbar-none md:grid md:grid-cols-7 md:gap-1">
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
                  "flex flex-col justify-between gap-0.5 rounded border px-1.5 py-0.5 text-left transition-colors min-w-[72px] md:min-w-0",
                  active
                    ? "border-primary/65 bg-primary/12 text-foreground"
                    : d.isToday
                      ? "border-primary/30 bg-card/30 text-foreground hover:border-primary/50"
                      : "border-border/45 bg-background text-muted-foreground hover:text-foreground hover:border-border",
                )}
              >
                <div className="flex items-center justify-between gap-1 w-full font-mono text-[10px] tabular-nums">
                  <span className="font-semibold">
                    {d.short} {d.dayNum}
                  </span>
                  <span className="inline-flex items-center gap-0.5">
                    {d.total > 0 ? (
                      <RollingNumber
                        value={d.total}
                        className="font-semibold text-foreground"
                      />
                    ) : (
                      <span>0</span>
                    )}
                    {d.high > 0 ? (
                      <span className="rounded bg-bear/15 px-1 py-0 text-[9px] font-bold text-bear">
                        {d.high}!
                      </span>
                    ) : null}
                  </span>
                </div>
                <div className="h-[3px] w-full rounded-full bg-border/35 overflow-hidden">
                  <div
                    className={cn(
                      "h-full rounded-full transition-[width]",
                      d.high > 0
                        ? "bg-bear"
                        : d.total > 0
                          ? "bg-primary/70"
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
      <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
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

      {/* Slim Status Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/50 bg-background px-2.5 py-0.5 text-[10.5px] shrink-0">
        <span className="inline-flex items-baseline gap-1.5 font-mono tabular-nums text-muted-foreground">
          <RollingNumber value={displayEvents.length} />
          <span>{isVi ? "sự kiện" : "events"}</span>
          {briefing.highCount > 0 ? (
            <>
              <span>·</span>
              <RollingNumber
                value={briefing.highCount}
                className="text-bear font-semibold"
              />
              <span className="text-bear">Tier-1</span>
            </>
          ) : null}
        </span>

        <span className="ml-auto text-muted-foreground/75 truncate">
          {data.source === "tradingview"
            ? t.calendar.sourceTv
            : data.source === "biquote"
              ? t.calendar.sourceBq
              : t.calendar.sourceFx}
          {data.stale ? (
            <span className="ml-1 text-warn">· {t.calendar.stale}</span>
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
                cornerRadius={6}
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
              <p className="text-[13px] text-muted-foreground py-2">
                {isVi
                  ? "Chọn phạm vi Tuần để xem biểu đồ mật độ 7 ngày."
                  : "Switch scope to Week to view the 7-day density heatmap."}
              </p>
            )}
          </Dialog.Body>
        </Dialog.Content>
      </Dialog>
    </div>
  );
}
