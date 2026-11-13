"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  FilterIcon,
  MessageSquareIcon,
  ShieldAlertIcon,
  FlameIcon,
} from "lucide-react";
import type { DeskCalendarScope } from "@/lib/desk/calendar";
export type CalendarEventRow = {
  title: string;
  currency: string;
  at: string;
  impact: "high" | "medium" | "low" | "holiday" | "unknown";
  forecast?: string;
  previous?: string;
  actual?: string;
};
import { fill, useI18n, type Messages } from "@/lib/i18n";
import {
  formatEventTimePair,
  formatEventTimeShortPair,
  formatInZone,
  LABEL_UTC,
  LABEL_UTC7,
  TZ_UTC,
  TZ_UTC7,
} from "@/lib/time/display";
import { cn } from "@/lib/utils";

/** Multi-select impact levels (Low / Med / High) */
export type ImpactLevel = "low" | "medium" | "high";

export type ImpactFilter = Set<ImpactLevel>;

type Enriched = CalendarEventRow & {
  ts: number;
  status: "past" | "live" | "upcoming";
  hasActual: boolean;
  isNext: boolean;
  isNextHigh: boolean;
};

/** G7 + CHF + CNY — desk majors (non-majors stripped server-side) */
export const MAJOR_CURRENCIES = [
  "USD",
  "EUR",
  "GBP",
  "JPY",
  "CAD",
  "AUD",
  "NZD",
  "CHF",
  "CNY",
] as const;

const CCY_ORDER: string[] = [...MAJOR_CURRENCIES];

/** Default: Med + High */
export function createDefaultImpactFilter(): ImpactFilter {
  return new Set<ImpactLevel>(["medium", "high"]);
}

/** Default currencies: USD, EUR, GBP, JPY */
export function createDefaultCurrencySet(): Set<string> {
  return new Set(["USD", "EUR", "GBP", "JPY"]);
}

export const CALENDAR_FILTER_STORAGE_KEY = "desk:calendar:filters";
export const CALENDAR_FILTER_CHANGED_EVENT = "charterm:calendar-filter-changed";

export type CalendarFilterState = {
  impacts: ImpactLevel[];
  currencies: string[];
  source?: "forexfactory" | "fxempire";
};

export const DEFAULT_CALENDAR_FILTER_STATE: CalendarFilterState = {
  impacts: ["medium", "high"],
  currencies: ["USD", "EUR", "GBP", "JPY"],
  source: "forexfactory",
};

export function loadCalendarFilterState(): CalendarFilterState {
  if (typeof window === "undefined") {
    return DEFAULT_CALENDAR_FILTER_STATE;
  }
  try {
    const raw = localStorage.getItem(CALENDAR_FILTER_STORAGE_KEY);
    if (!raw) {
      return {
        impacts: ["medium", "high"],
        currencies: ["USD", "EUR", "GBP", "JPY"],
        source: "forexfactory",
      };
    }
    const parsed = JSON.parse(raw);
    const impacts = Array.isArray(parsed?.impacts)
      ? (parsed.impacts.filter(
          (i: unknown): i is ImpactLevel =>
            i === "low" || i === "medium" || i === "high",
        ) as ImpactLevel[])
      : (["medium", "high"] as ImpactLevel[]);
    const currencies = Array.isArray(parsed?.currencies)
      ? (parsed.currencies.filter(
          (c: unknown): c is string => typeof c === "string",
        ) as string[])
      : ["USD", "EUR", "GBP", "JPY"];
    const source =
      parsed?.source === "fxempire" || parsed?.source === "forexfactory"
        ? parsed.source
        : "forexfactory";
    return {
      impacts: impacts.length ? impacts : ["medium", "high"],
      currencies: currencies.length ? currencies : ["USD", "EUR", "GBP", "JPY"],
      source,
    };
  } catch {
    return {
      impacts: ["medium", "high"],
      currencies: ["USD", "EUR", "GBP", "JPY"],
      source: "forexfactory",
    };
  }
}

export function saveCalendarFilterState(state: CalendarFilterState): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(CALENDAR_FILTER_STORAGE_KEY, JSON.stringify(state));
    window.dispatchEvent(
      new CustomEvent(CALENDAR_FILTER_CHANGED_EVENT, { detail: state }),
    );
  } catch {
    // ignore quota/storage errors
  }
}

export function eventImpactLevel(
  impact: CalendarEventRow["impact"],
): ImpactLevel {
  if (impact === "high") return "high";
  if (impact === "medium") return "medium";
  return "low"; // low | holiday | unknown
}

/** Live window: ±15 min around release for "hot" styling */
const LIVE_MS = 15 * 60_000;

export function formatRelativeMs(
  deltaMs: number,
  t: Messages["calendar"],
): string {
  const abs = Math.abs(deltaMs);
  const totalMins = Math.round(abs / 60_000);
  if (totalMins < 1) return t.now;
  if (totalMins < 60) {
    return deltaMs >= 0
      ? fill(t.inMins, { n: totalMins })
      : fill(t.agoMins, { n: totalMins });
  }
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return deltaMs >= 0
    ? fill(t.inHours, { h, m })
    : fill(t.agoHours, { h, m });
}

function impactDotClass(impact: CalendarEventRow["impact"]) {
  switch (impact) {
    case "high":
      return "bg-bear shadow-[0_0_8px_color-mix(in_oklab,var(--bear)_45%,transparent)]";
    case "medium":
      return "bg-warn shadow-[0_0_6px_color-mix(in_oklab,var(--warn)_40%,transparent)]";
    case "holiday":
      return "bg-info/70";
    case "low":
      return "bg-info shadow-[0_0_6px_color-mix(in_oklab,var(--info)_45%,transparent)]";
    default:
      return "bg-info/55";
  }
}

function impactBadgeClass(impact: CalendarEventRow["impact"]) {
  switch (impact) {
    case "high":
      return "border-bear/35 bg-bear/15 text-bear";
    case "medium":
      return "border-warn/35 bg-warn/15 text-warn";
    case "holiday":
      return "border-info/25 bg-info/10 text-info/90";
    case "low":
      return "border-info/35 bg-info/15 text-info";
    default:
      return "border-info/25 bg-info/10 text-info/85";
  }
}

function cell(value?: string) {
  const v = value?.trim();
  return v && v.length > 0 ? v : "—";
}

/** Best-effort numeric parse for surprise (Actual vs Forecast). */
function parseMetricNum(raw?: string): number | null {
  if (!raw?.trim()) return null;
  const cleaned = raw
    .replace(/,/g, "")
    .replace(/\s/g, "")
    .replace(/[^\d.+\-eE%KkMmBb]/g, "")
    .replace(/%$/, "");
  let mult = 1;
  const last = cleaned.slice(-1).toLowerCase();
  let body = cleaned;
  if (last === "k") {
    mult = 1e3;
    body = cleaned.slice(0, -1);
  } else if (last === "m") {
    mult = 1e6;
    body = cleaned.slice(0, -1);
  } else if (last === "b") {
    mult = 1e9;
    body = cleaned.slice(0, -1);
  }
  const n = Number(body);
  return Number.isFinite(n) ? n * mult : null;
}

function actualTone(
  actual?: string,
  forecast?: string,
): "actual" | "beat" | "miss" | "muted" | "default" {
  if (!actual?.trim()) return "muted";
  const a = parseMetricNum(actual);
  const f = parseMetricNum(forecast);
  if (a == null || f == null) return "actual";
  if (a > f) return "beat";
  if (a < f) return "miss";
  return "actual";
}

function dayKey(iso: string): string {
  return formatInZone(iso, TZ_UTC7, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

function dayHeading(iso: string): { utc: string; utc7: string } {
  const opts: Intl.DateTimeFormatOptions = {
    weekday: "short",
    month: "short",
    day: "numeric",
  };
  return {
    utc: formatInZone(iso, TZ_UTC, opts),
    utc7: formatInZone(iso, TZ_UTC7, opts),
  };
}

export function enrichEvents(
  events: CalendarEventRow[],
  nowMs: number,
): Enriched[] {
  const sorted = [...events].sort(
    (a, b) => new Date(a.at).getTime() - new Date(b.at).getTime(),
  );

  let nextIdx = -1;
  let nextHighIdx = -1;
  for (let i = 0; i < sorted.length; i++) {
    const ts = new Date(sorted[i]!.at).getTime();
    if (ts >= nowMs - LIVE_MS) {
      if (nextIdx < 0) nextIdx = i;
      if (nextHighIdx < 0 && sorted[i]!.impact === "high") nextHighIdx = i;
    }
  }
  // Prefer pure upcoming (>= now) for "next" markers
  for (let i = 0; i < sorted.length; i++) {
    const ts = new Date(sorted[i]!.at).getTime();
    if (ts >= nowMs) {
      nextIdx = i;
      break;
    }
  }
  for (let i = 0; i < sorted.length; i++) {
    const ts = new Date(sorted[i]!.at).getTime();
    if (ts >= nowMs && sorted[i]!.impact === "high") {
      nextHighIdx = i;
      break;
    }
  }

  return sorted.map((e, i) => {
    const ts = new Date(e.at).getTime();
    const hasActual = Boolean(e.actual?.trim());
    let status: Enriched["status"] = "upcoming";
    if (ts < nowMs - LIVE_MS) status = "past";
    else if (Math.abs(ts - nowMs) <= LIVE_MS) status = "live";
    return {
      ...e,
      ts,
      status,
      hasActual,
      isNext: i === nextIdx,
      isNextHigh: i === nextHighIdx,
    };
  });
}

export function filterEvents(
  events: Enriched[],
  impacts: ImpactFilter,
  currencies: Set<string>,
): Enriched[] {
  return events.filter((e) => {
    if (impacts.size === 0) return false;
    if (!impacts.has(eventImpactLevel(e.impact))) return false;
    // Empty currency set = nothing selected → no rows
    if (currencies.size === 0) return false;
    if (!currencies.has(e.currency.toUpperCase())) return false;
    return true;
  });
}

export function uniqueCurrencies(events: CalendarEventRow[]): string[] {
  const set = new Set(events.map((e) => e.currency).filter(Boolean));
  return [...set].sort((a, b) => {
    const ia = CCY_ORDER.indexOf(a);
    const ib = CCY_ORDER.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
  });
}

/** Always list desk majors (feed is already majors-only server-side). */
export function filterCurrencyOptions(_events?: CalendarEventRow[]): string[] {
  return [...MAJOR_CURRENCIES];
}

export function CalendarHero({
  events,
  nowMs,
  highImpactCount,
  from,
  to,
  cached,
  source,
  onFilterHighOnly,
  isHighOnly,
  variant = "rail",
}: {
  events: Enriched[];
  nowMs: number;
  highImpactCount: number;
  from?: string;
  to?: string;
  cached?: boolean;
  source?: string;
  onFilterHighOnly?: () => void;
  isHighOnly?: boolean;
  variant?: "rail" | "banner";
}) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";

  // Tier-1 Next event focus
  const nextHigh =
    events.find((e) => e.isNextHigh) ??
    events.find((e) => e.impact === "high" && e.ts >= nowMs) ??
    null;
  const nextAny =
    events.find((e) => e.isNext) ??
    events.find((e) => e.ts >= nowMs) ??
    null;
  const focus = nextHigh ?? nextAny ?? null;

  const totalHigh =
    events.filter((e) => e.impact === "high").length || highImpactCount;

  // Volatility hazard window: ±15m before or after high-impact release
  const isHazard = events.some((e) => {
    if (e.impact !== "high") return false;
    const diff = Math.abs(e.ts - nowMs);
    return diff <= 15 * 60_000;
  });

  const focusTimePair = focus ? formatEventTimePair(focus.at) : null;
  const focusDiffMin = focus ? Math.round((focus.ts - nowMs) / 60_000) : null;

  return (
    <section
      className={cn(
        "rounded-2xl border border-border/80 bg-card/95 shadow-[var(--glass-hairline-specular)] overflow-hidden shrink-0",
        variant === "rail" ? "flex flex-col divide-y divide-border/50" : "grid grid-cols-1 divide-y divide-border/50 lg:grid-cols-12 lg:divide-y-0 lg:divide-x",
      )}
    >
      {/* Next Tier-1 Focus Spotlight */}
      <div className={cn("p-3 flex flex-col justify-between gap-2 bg-gradient-to-br from-bear/[0.05] via-transparent to-transparent", variant === "banner" && "lg:col-span-5")}>
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[10.5px] font-semibold tracking-wider text-bear uppercase">
            <FlameIcon className="size-3.5 shrink-0" />
            <span>{isVi ? "Tiêu Điểm Tier-1" : "Next Tier-1"}</span>
          </span>
          <div className="flex items-center gap-1.5">
            {focus ? (
              <span className="rounded border border-bear/35 bg-bear/10 px-1.5 py-0 font-mono text-[9.5px] font-bold text-bear uppercase shrink-0">
                {focus.currency} · {focus.impact}
              </span>
            ) : null}
            {focus && focusDiffMin != null ? (
              <span
                className={cn(
                  "rounded px-1.5 py-0 font-mono text-[10px] font-bold tabular-nums",
                  focusDiffMin <= 30 ? "bg-bear/15 text-bear" : "bg-primary/15 text-primary",
                )}
              >
                {formatRelativeMs(focus.ts - nowMs, t.calendar)}
              </span>
            ) : null}
          </div>
        </div>

        <div>
          <h3 className="text-sm sm:text-[15px] font-bold tracking-tight text-foreground leading-snug line-clamp-2">
            {focus ? focus.title : isVi ? "Không có tin Đỏ sắp tới" : "No upcoming Tier-1 events"}
          </h3>
          {focus && focusTimePair ? (
            <p className="mt-0.5 font-mono text-[11px] text-muted-foreground tabular-nums">
              {focusTimePair.utc7} {LABEL_UTC7}
            </p>
          ) : null}
        </div>

        <div className="flex items-center justify-between gap-2 pt-1 font-mono text-[11px]">
          <div className="flex items-center gap-3 text-muted-foreground tabular-nums">
            <span>
              {isVi ? "DB:" : "Fcst:"}{" "}
              <strong className="text-foreground">{focus?.forecast?.trim() || "—"}</strong>
            </span>
            <span>
              {isVi ? "Tr:" : "Prior:"}{" "}
              <strong className="text-foreground">{focus?.previous?.trim() || "—"}</strong>
            </span>
          </div>
          {focus ? (
            <Link
              to="/chat"
              search={{ q: `/plan-news ${focus.currency} ${focus.title}` }}
              className="inline-flex items-center gap-1 rounded-md border border-primary/35 bg-primary/15 px-2 py-0.5 text-[10.5px] font-semibold text-primary transition-colors hover:bg-primary/25 shrink-0"
            >
              <MessageSquareIcon className="size-3" />
              <span>{isVi ? "Kế hoạch AI" : "Plan AI"}</span>
            </Link>
          ) : null}
        </div>
      </div>

      {/* Volatility Hazard + Quick High-Only Filter */}
      <div
        className={cn(
          "p-3 flex flex-col justify-between gap-2 transition-colors",
          variant === "banner" && "lg:col-span-7",
          isHazard && "bg-bear/[0.07]",
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <ShieldAlertIcon
              className={cn("size-3.5 shrink-0", isHazard ? "text-bear animate-pulse" : "text-bull")}
            />
            <span className="text-[11px] font-bold text-foreground truncate">
              {isHazard
                ? isVi
                  ? "Cửa Sổ ±15m Rủi Ro"
                  : "±15m Hazard Window"
                : isVi
                  ? "Ổn Định Tin Tức"
                  : "Calm Macro Regime"}
            </span>
          </div>
          <span
            className={cn(
              "rounded border px-1.5 py-0 font-mono text-[9.5px] font-bold uppercase shrink-0",
              isHazard
                ? "border-bear/40 bg-bear/20 text-bear animate-pulse"
                : "border-bull/40 bg-bull/10 text-bull",
            )}
          >
            {isHazard ? (isVi ? "RỦI RO" : "HAZARD") : (isVi ? "AN TOÀN" : "CLEAR")}
          </span>
        </div>

        <p className="text-[11px] leading-snug text-muted-foreground line-clamp-2">
          {isHazard
            ? isVi
              ? "Nguy cơ giãn spread & slippage — bảo vệ SL hoặc chờ nến M5."
              : "High spread/slippage risk — protect stops or wait for M5 close."
            : isVi
              ? "Không có tin Đỏ trong ±15 phút. Điều kiện vào lệnh bình thường."
              : "No Tier-1 release within ±15m. Normal execution regime."}
        </p>

        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div className="flex items-baseline gap-1.5 font-mono">
            <span className="text-lg font-bold text-warn tabular-nums leading-none">
              {totalHigh}
            </span>
            <span className="text-[10.5px] font-medium text-muted-foreground">
              {isVi ? "Tin Đỏ" : "Tier-1"}
            </span>
          </div>

          {onFilterHighOnly ? (
            <button
              type="button"
              onClick={onFilterHighOnly}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold touch-manipulation transition-all cursor-pointer",
                isHighOnly
                  ? "border-bear/50 bg-bear/15 text-bear font-bold"
                  : "border-border/60 bg-background/80 text-foreground/85 hover:bg-muted/40",
              )}
            >
              <FilterIcon className="size-3 shrink-0" />
              <span>
                {isHighOnly
                  ? isVi
                    ? "Đang lọc Tin Đỏ"
                    : "High Only: ON"
                  : isVi
                    ? "Chỉ lọc Tin Đỏ"
                    : "High Only"}
              </span>
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function KpiCell({
  label,
  value,
  sub,
  accent,
  border,
  mono,
}: {
  label: string;
  value: string;
  sub?: React.ReactNode;
  accent?: "emerald" | "red";
  border?: boolean;
  mono?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col justify-center gap-1 px-3 py-3 sm:px-4",
        border && "border-l border-border/40",
      )}
    >
      <p
        className={cn(
          "text-[10px] font-medium tracking-[0.08em] uppercase",
          accent === "emerald" && "text-primary",
          accent === "red" && "text-bear/80",
          !accent && "text-muted-foreground",
        )}
      >
        {label}
      </p>
      <p
        className={cn(
          "truncate text-lg font-semibold tracking-tight tabular-nums sm:text-xl",
          mono && "font-mono text-sm sm:text-base",
          accent === "red" ? "text-bear" : "text-foreground/90",
        )}
      >
        {value}
      </p>
      {sub != null ? (
        <div className="truncate text-[11px] text-muted-foreground">{sub}</div>
      ) : null}
    </div>
  );
}

export function CalendarFilterBar({
  scope,
  onSelectScope,
  scopes,
  source = "forexfactory",
  onSelectSource,
  impacts,
  onToggleImpact,
  currencies,
  selected,
  onToggleCurrency,
}: {
  scope?: DeskCalendarScope;
  onSelectScope?: (s: DeskCalendarScope) => void;
  scopes?: { id: DeskCalendarScope; label: string }[];
  source?: "forexfactory" | "fxempire";
  onSelectSource?: (s: "forexfactory" | "fxempire") => void;
  impacts: ImpactFilter;
  onToggleImpact: (level: ImpactLevel) => void;
  currencies: string[];
  selected: Set<string>;
  onToggleCurrency: (c: string) => void;
}) {
  const { t, locale } = useI18n();
  const impactOpts: {
    id: ImpactLevel;
    label: string;
    activeClass: string;
  }[] = [
    {
      id: "low",
      label: t.calendar.impactLow,
      activeClass:
        "bg-info/15 text-info shadow-sm ring-1 ring-inset ring-info/40",
    },
    {
      id: "medium",
      label: t.calendar.impactMed,
      activeClass:
        "bg-warn/15 text-warn shadow-sm ring-1 ring-inset ring-warn/35",
    },
    {
      id: "high",
      label: t.calendar.impactHigh,
      activeClass:
        "bg-bear/15 text-bear shadow-sm ring-1 ring-inset ring-bear/40",
    },
  ];

  return (
    <div className="flex flex-col divide-y divide-border/35 rounded-xl border border-border/50 bg-background/40">
      {/* Window & Feed Source */}
      {scopes && onSelectScope && scope ? (
        <div className="flex flex-col gap-2 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
              {t.calendar.window}
            </span>
            {onSelectSource ? (
              <div
                className="flex items-center rounded-md border border-border/50 bg-muted/20 p-0.5"
                role="group"
                aria-label={t.calendar.sourceLabel}
              >
                <button
                  type="button"
                  onClick={() => onSelectSource("forexfactory")}
                  className={cn(
                    "min-h-7 pointer-fine:min-h-5 rounded px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap touch-manipulation transition-colors",
                    source === "forexfactory"
                      ? "bg-primary-soft text-primary font-bold"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  Forex Factory
                </button>
                <button
                  type="button"
                  onClick={() => onSelectSource("fxempire")}
                  className={cn(
                    "min-h-7 pointer-fine:min-h-5 rounded px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap touch-manipulation transition-colors",
                    source === "fxempire"
                      ? "bg-primary-soft text-primary font-bold"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  FXEmpire
                </button>
              </div>
            ) : null}
          </div>

          <div
            className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-1"
            role="group"
            aria-label={t.calendar.window}
          >
            {scopes.map((s) => {
              const active = scope === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSelectScope(s.id)}
                  className={cn(
                    "min-h-9 pointer-fine:min-h-7 rounded-lg border px-2 py-1 text-[11px] font-semibold text-center whitespace-nowrap touch-manipulation transition-colors",
                    active
                      ? s.id === "upcoming_high"
                        ? "border-bear/45 bg-bear/12 text-bear font-bold"
                        : "border-primary/45 bg-primary-soft text-primary font-bold"
                      : "border-border/40 bg-background/50 text-muted-foreground hover:border-border/70 hover:text-foreground",
                  )}
                >
                  {s.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Impact Filter */}
      <div className="flex flex-col gap-1.5 p-2.5">
        <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
          {t.calendar.impactFilter}
        </span>
        <div
          className="grid grid-cols-3 gap-1"
          role="group"
          aria-label={t.calendar.impactFilter}
        >
          {impactOpts.map((opt) => {
            const active = impacts.has(opt.id);
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => onToggleImpact(opt.id)}
                className={cn(
                  "min-h-9 pointer-fine:min-h-7 flex items-center justify-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-semibold whitespace-nowrap touch-manipulation transition-colors",
                  active
                    ? opt.activeClass
                    : "border border-border/35 bg-background/40 text-muted-foreground hover:text-foreground",
                )}
              >
                <span
                  className={cn(
                    "size-1.5 rounded-full shrink-0",
                    opt.id === "high"
                      ? "bg-bear"
                      : opt.id === "medium"
                        ? "bg-warn"
                        : "bg-info",
                  )}
                />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Currency Matrix */}
      {currencies.length > 0 ? (
        <div className="flex flex-col gap-1.5 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
              {t.calendar.currencyFilter}
            </span>
            <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
              {selected.size > 0 ? `${selected.size}/${currencies.length}` : locale === "vi" ? "Tất cả" : "All"}
            </span>
          </div>
          <div className="grid grid-cols-5 sm:grid-cols-6 lg:grid-cols-3 gap-1">
            {currencies.map((c) => {
              const active = selected.has(c);
              return (
                <button
                  key={c}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onToggleCurrency(c)}
                  className={cn(
                    "min-h-8 pointer-fine:min-h-6.5 rounded-md border px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-center touch-manipulation transition-colors",
                    active
                      ? "border-primary/50 bg-primary-soft text-primary font-bold"
                      : "border-border/35 bg-background/50 text-muted-foreground hover:border-border/70 hover:text-foreground",
                  )}
                >
                  {c}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function EventRow({
  e,
  nowMs,
  showTime = true,
}: {
  e: Enriched;
  nowMs: number;
  showTime?: boolean;
}) {
  const { t, locale } = useI18n();
  const short = formatEventTimeShortPair(e.at);
  const rel = formatRelativeMs(e.ts - nowMs, t.calendar);

  // Qualitative / non-metric events (e.g. speeches, reports, statements) have no numerical forecast & previous
  const isQualitative = !e.forecast?.trim() && !e.previous?.trim();
  const isReleased =
    (e.hasActual || (isQualitative && e.status === "past")) &&
    e.status === "past";

  const statusLabel = isReleased
    ? t.calendar.released
    : e.status === "live"
      ? t.calendar.live
      : e.status === "past"
        ? t.calendar.past
        : e.isNext
          ? t.calendar.due
          : t.calendar.upcoming;

  const actualDisplay = e.actual?.trim()
    ? e.actual.trim()
    : (e.status === "past" || e.status === "live") && !isQualitative
      ? t.calendar.pending
      : "—";
  const tone = actualTone(e.actual, e.forecast);

  return (
    <li
      id={e.isNext ? "cal-next" : e.isNextHigh ? "cal-next-high" : undefined}
      className={cn(
        "group relative grid gap-1.5 border-b glass-hairline px-3 py-1.5 last:border-0 sm:grid-cols-[10.75rem_6rem_minmax(0,1fr)_4.5rem_4.5rem_4.5rem_1.75rem] sm:items-center sm:gap-2",
        e.status === "past" && !e.isNext && "opacity-55",
        e.isNext && "bg-primary/5 ring-1 ring-inset ring-primary/20",
        e.impact === "high" &&
          !e.isNext &&
          e.status !== "past" &&
          "bg-bear/5",
      )}
    >
      {/* Left accent */}
      <span
        aria-hidden
        className={cn(
          "absolute top-1.5 bottom-1.5 left-0 w-0.5 rounded-full",
          e.isNext && "bg-primary",
          !e.isNext && e.impact === "high" && "bg-bear/70",
          !e.isNext && e.impact === "medium" && "bg-warn/50",
          !e.isNext &&
            e.impact !== "high" &&
            e.impact !== "medium" &&
            "bg-info/55",
        )}
      />

      {/* Col 1: Time */}
      <div className="min-w-0 pl-1.5 sm:pl-1 flex items-center gap-1.5 font-mono text-[10.5px] tabular-nums whitespace-nowrap">
        {showTime ? (
          <>
            <span className="font-semibold text-primary">
              {short.utc7.replace(/^.*?,\s*/, "")}
            </span>
            <span className="text-[10px] text-muted-foreground/75">
              {short.utc.replace(/^.*?,\s*/, "")}
            </span>
            <span
              className={cn(
                "ml-auto sm:ml-0 rounded px-1 py-0 text-[9.5px] font-medium",
                e.status === "live"
                  ? "bg-warn/15 text-warn font-bold"
                  : e.isNext
                    ? "bg-primary-soft text-primary font-bold"
                    : "text-muted-foreground",
              )}
            >
              {rel}
            </span>
          </>
        ) : (
          <span className="text-[10px] text-muted-foreground/40">↳</span>
        )}
      </div>

      {/* Col 2: Impact + Currency */}
      <div className="flex items-center gap-1.5 pl-1.5 sm:pl-0">
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded border px-1.5 py-0 text-[9px] font-semibold uppercase leading-4",
            impactBadgeClass(e.impact),
          )}
        >
          <span
            className={cn("size-1.5 rounded-full", impactDotClass(e.impact))}
          />
          {e.impact === "medium" ? "MED" : e.impact === "holiday" ? "HOL" : e.impact}
        </span>
        <span className="rounded bg-muted/80 px-1.5 py-0 font-mono text-[10.5px] font-bold tracking-wide leading-4">
          {e.currency}
        </span>
        <Link
          to="/chat"
          search={{ q: `/plan-news ${e.currency} ${e.title}` }}
          className="ml-auto sm:hidden inline-flex items-center gap-1 rounded border border-border/50 bg-muted/30 px-1.5 py-0.5 text-[9.5px] font-semibold text-primary"
        >
          <MessageSquareIcon className="size-2.5" />
          AI
        </Link>
      </div>

      {/* Col 3: Title + inline status on live/next */}
      <div className="min-w-0 pl-1.5 sm:pl-0 flex items-center gap-1.5">
        <p
          className="truncate text-[12.5px] font-medium tracking-tight text-foreground/90"
          title={e.title}
        >
          {e.title}
        </p>
        {(e.status === "live" || e.isNext) && (
          <span
            className={cn(
              "shrink-0 rounded px-1 py-0 text-[9px] font-bold uppercase",
              e.status === "live"
                ? "bg-warn/15 text-warn"
                : "bg-primary-soft text-primary",
            )}
          >
            {statusLabel}
          </span>
        )}
      </div>

      {/* Col 4–6: Metrics (desktop single-row tabular cells; mobile compact 3-col strip) */}
      <div className="grid grid-cols-3 gap-2 border-t border-border/40 pt-1.5 pl-1.5 sm:contents sm:border-0 sm:pt-0 sm:pl-0">
        <div
          className={cn(
            "min-w-0 sm:text-right",
            Boolean(e.actual?.trim()) &&
              "rounded sm:bg-primary-soft sm:px-1.5 sm:py-0.5 sm:ring-1 sm:ring-primary/25",
          )}
        >
          <span className="block text-[9px] uppercase text-muted-foreground sm:hidden">
            {t.calendar.actual}
          </span>
          <span
            className={cn(
              "block truncate font-mono text-[11px] tabular-nums",
              !e.actual?.trim() && "text-muted-foreground",
              e.actual?.trim() && (tone === "actual" || tone === "beat") && "font-semibold text-primary",
              e.actual?.trim() && tone === "miss" && "font-semibold text-bear",
              e.actual?.trim() && tone === "muted" && "text-muted-foreground",
              e.actual?.trim() && tone === "default" && "text-foreground/90",
            )}
          >
            {actualDisplay}
          </span>
        </div>

        <div className="min-w-0 sm:text-right">
          <span className="block text-[9px] uppercase text-muted-foreground sm:hidden">
            {t.calendar.forecast}
          </span>
          <span className="block truncate font-mono text-[11px] tabular-nums text-foreground/85">
            {cell(e.forecast)}
          </span>
        </div>

        <div className="min-w-0 sm:text-right">
          <span className="block text-[9px] uppercase text-muted-foreground sm:hidden">
            {t.calendar.previous}
          </span>
          <span className="block truncate font-mono text-[11px] tabular-nums text-muted-foreground">
            {cell(e.previous)}
          </span>
        </div>
      </div>

      {/* Col 7: Quick Action AI Copilot */}
      <div className="hidden sm:flex items-center justify-end">
        <Link
          to="/chat"
          search={{ q: `/plan-news ${e.currency} ${e.title}` }}
          className="inline-flex size-6 items-center justify-center rounded-md border border-border/40 bg-muted/20 text-muted-foreground transition-all hover:border-primary/40 hover:bg-primary-soft hover:text-primary"
          title={`Hỏi AI chiến lược ${e.currency} ${e.title}`}
        >
          <MessageSquareIcon className="size-3" />
        </Link>
      </div>
    </li>
  );
}

export function CalendarTimeline({
  events,
  nowMs,
  emptyLabel,
  className,
}: {
  events: Enriched[];
  nowMs: number;
  emptyLabel: string;
  className?: string;
}) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const [selectedDay, setSelectedDay] = useState<string>("all");
  const [upcomingOnly, setUpcomingOnly] = useState(false);
  const scrollBoxRef = useRef<HTMLDivElement>(null);

  const scopedEvents = useMemo(() => {
    if (!upcomingOnly) return events;
    return events.filter((e) => e.status !== "past" || e.isNext);
  }, [events, upcomingOnly]);

  const groups = useMemo(() => {
    const map = new Map<string, Enriched[]>();
    for (const e of scopedEvents) {
      const k = dayKey(e.at);
      const list = map.get(k);
      if (list) list.push(e);
      else map.set(k, [e]);
    }
    return [...map.entries()].map(([key, list]) => ({
      key,
      heading: dayHeading(list[0]!.at),
      events: list,
      highCount: list.filter((x) => x.impact === "high").length,
    }));
  }, [scopedEvents]);

  const activeDayKey =
    selectedDay === "all" || !groups.some((g) => g.key === selectedDay)
      ? "all"
      : selectedDay;

  const visibleGroups = useMemo(() => {
    if (activeDayKey === "all") return groups;
    return groups.filter((g) => g.key === activeDayKey);
  }, [groups, activeDayKey]);

  // Keep #cal-next visible inside the desktop internal scroll box without scrolling outer page
  useEffect(() => {
    if (typeof window !== "undefined" && !window.matchMedia("(min-width: 1024px)").matches) {
      return;
    }
    const box = scrollBoxRef.current;
    if (!box) return;
    const id = globalThis.setTimeout(() => {
      const target = box.querySelector<HTMLElement>("#cal-next");
      if (!target) return;
      const boxRect = box.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      if (targetRect.top < boxRect.top || targetRect.bottom > boxRect.bottom) {
        const offset = targetRect.top - boxRect.top - box.clientHeight * 0.25;
        box.scrollBy({ top: offset, behavior: "smooth" });
      }
    }, 100);
    return () => globalThis.clearTimeout(id);
  }, [scopedEvents.length, activeDayKey]);

  if (events.length === 0) {
    return (
      <div className={cn("glass-surface flex flex-1 flex-col items-center justify-center rounded-2xl px-4 py-8 text-center", className)}>
        <p className="text-sm font-semibold text-foreground">
          {emptyLabel}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {isVi
            ? "Không có sự kiện phù hợp trong phạm vi này. Bạn có thể chọn phạm vi Tuần (Week) hoặc bật thêm các bộ lọc."
            : "No events matching the current filters. Try selecting 'Week' or enabling more currencies / impacts."}
        </p>
      </div>
    );
  }

  return (
    <section
      className={cn(
        "glass-surface flex flex-col lg:flex-1 lg:min-h-0 lg:overflow-hidden rounded-2xl border border-border bg-card",
        className,
      )}
    >
      {/* Top Bar: Day quick-jump tabs + Upcoming filter + summary */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 px-3 py-1.5 shrink-0">
        <div className="flex min-w-0 items-center gap-1 overflow-x-auto scrollbar-none">
          {groups.length > 1 ? (
            <>
              <button
                type="button"
                onClick={() => setSelectedDay("all")}
                className={cn(
                  "rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer",
                  activeDayKey === "all"
                    ? "bg-primary-soft text-primary font-bold"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/40",
                )}
              >
                {isVi ? "Tất cả" : "All"} ({scopedEvents.length})
              </button>
              {groups.map((g) => (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => setSelectedDay(g.key)}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer",
                    activeDayKey === g.key
                      ? "bg-primary-soft text-primary font-bold"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/40",
                  )}
                >
                  <span>{g.heading.utc7}</span>
                  <span className="font-mono text-[10px] opacity-75">
                    {g.events.length}
                  </span>
                  {g.highCount > 0 ? (
                    <span className="size-1.5 rounded-full bg-bear" />
                  ) : null}
                </button>
              ))}
            </>
          ) : groups[0] ? (
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-primary">
                {groups[0].heading.utc7} ({LABEL_UTC7})
              </span>
              <span className="text-muted-foreground/70">·</span>
              <span className="text-muted-foreground text-[11px]">
                {groups[0].heading.utc} {LABEL_UTC}
              </span>
            </div>
          ) : null}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setUpcomingOnly((v) => !v)}
            className={cn(
              "rounded-md border px-2 py-0.5 text-[10.5px] font-semibold transition-colors cursor-pointer",
              upcomingOnly
                ? "border-primary/40 bg-primary-soft text-primary"
                : "border-border/50 bg-muted/20 text-muted-foreground hover:text-foreground",
            )}
          >
            {isVi ? "Chỉ tin sắp tới" : "Upcoming only"}
          </button>
          <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
            {scopedEvents.length} {isVi ? "tin" : "evts"}
          </span>
        </div>
      </header>

      {/* Sticky Table Column Header (Desktop) */}
      <div className="hidden sm:grid sm:grid-cols-[10.75rem_6rem_minmax(0,1fr)_4.5rem_4.5rem_4.5rem_1.75rem] items-center gap-2 border-b border-border/40 bg-muted/20 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground shrink-0">
        <span className="pl-1">{LABEL_UTC7} / {LABEL_UTC}</span>
        <span>{t.calendar.impactFilter} · CCY</span>
        <span>{isVi ? "Sự kiện kinh tế" : "Economic Event"}</span>
        <span className="text-right">{t.calendar.actual}</span>
        <span className="text-right">{t.calendar.forecast}</span>
        <span className="text-right">{t.calendar.previous}</span>
        <span className="text-right">AI</span>
      </div>

      {/* Scoped Scroll Container */}
      <div
        ref={scrollBoxRef}
        className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto scrollbar-thin"
      >
        {visibleGroups.length === 0 ? (
          <div className="py-10 text-center text-xs text-muted-foreground">
            {isVi
              ? "Không còn sự kiện sắp tới với bộ lọc hiện tại."
              : "No upcoming events match the current filters."}
          </div>
        ) : (
          visibleGroups.map((g) => (
            <div key={g.key}>
              {visibleGroups.length > 1 ? (
                <div className="sticky top-0 z-[1] flex items-center justify-between gap-2 border-b glass-hairline bg-card/95 backdrop-blur-sm px-3 py-1 text-[11px]">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-primary">
                      {g.heading.utc7} {LABEL_UTC7}
                    </span>
                    <span className="text-muted-foreground">
                      · {g.heading.utc} {LABEL_UTC}
                    </span>
                  </div>
                  <div className="tabular-nums text-muted-foreground">
                    <span className="text-foreground/80">{g.events.length}</span>
                    {g.highCount > 0 ? (
                      <span className="ml-1.5 text-bear">
                        · {fill(t.calendar.highCount, { n: g.highCount })}
                      </span>
                    ) : null}
                  </div>
                </div>
              ) : null}
              <ul>
                {g.events.map((e, i) => {
                  const showTime = i === 0 || g.events[i - 1]?.at !== e.at;
                  return (
                    <EventRow
                      key={`${e.at}-${e.currency}-${e.title}-${i}`}
                      e={e}
                      nowMs={nowMs}
                      showTime={showTime}
                    />
                  );
                })}
              </ul>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
