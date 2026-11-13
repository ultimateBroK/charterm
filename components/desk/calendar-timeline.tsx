"use client";

import { useMemo } from "react";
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

function Metric({
  label,
  value,
  tone,
  placeholder,
}: {
  label: string;
  value?: string;
  tone?: "actual" | "beat" | "miss" | "muted" | "default";
  /** Shown when value empty (e.g. pending for past events) */
  placeholder?: string;
}) {
  const display = value?.trim() ? value.trim() : (placeholder ?? "—");
  const empty = !value?.trim();
  return (
    <div className="min-w-0">
      <div className="text-[9px] font-medium tracking-wide text-muted-foreground uppercase">
        {label}
      </div>
      <div
        className={cn(
          "mt-0.5 font-mono text-[11px] tabular-nums sm:text-xs",
          empty && "text-muted-foreground",
          !empty && tone === "actual" && "font-semibold text-primary",
          !empty && tone === "beat" && "font-semibold text-primary",
          !empty && tone === "miss" && "font-semibold text-bear",
          !empty && tone === "muted" && "text-muted-foreground",
          !empty && (!tone || tone === "default") && "text-foreground/90",
        )}
      >
        {display}
      </div>
    </div>
  );
}

function dayKey(iso: string): string {
  return iso.slice(0, 10);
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
    <div className="grid grid-cols-2 gap-1.5 sm:gap-2 lg:grid-cols-12">
      {/* Block 1: Next High-Impact Focus (full width on <lg, 5 cols on lg) */}
      <div className="col-span-2 flex flex-col justify-between rounded-xl sm:rounded-2xl border border-border bg-card p-2.5 sm:p-3.5 lg:col-span-5">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold tracking-wider text-bear uppercase">
              <FlameIcon className="size-3.5 shrink-0" />
              <span>{isVi ? "Tiêu Điểm Tier-1 Tiếp Theo" : "Next Tier-1 Focus"}</span>
            </span>
            {focus ? (
              <span className="rounded-md border border-bear/30 bg-bear/10 px-2 py-0.5 font-mono text-[10px] font-bold text-bear uppercase shrink-0">
                {focus.currency} · {focus.impact}
              </span>
            ) : null}
          </div>

          <div className="mt-1 sm:mt-1.5">
            <h3 className="line-clamp-1 text-sm font-bold text-foreground sm:text-base">
              {focus ? focus.title : isVi ? "Không có tin Đỏ sắp tới" : "No upcoming Tier-1 events"}
            </h3>
            {focus && focusTimePair ? (
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] sm:text-xs font-mono text-muted-foreground">
                <span className="font-semibold text-foreground/90">{focusTimePair.utc7} (UTC+7)</span>
                <span className="opacity-40">·</span>
                <span>{focusTimePair.utc} UTC</span>
                <span className="opacity-40">·</span>
                <span
                  className={cn(
                    "font-bold",
                    focusDiffMin != null && focusDiffMin <= 30 ? "text-bear" : "text-primary",
                  )}
                >
                  {formatRelativeMs(focus.ts - nowMs, t.calendar)}
                </span>
              </div>
            ) : null}
          </div>
        </div>

        <div className="mt-1.5 sm:mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-border/30 pt-1.5 sm:pt-2 font-mono text-[11px] text-muted-foreground">
          <div>
            <span>{isVi ? "Dự báo: " : "Forecast: "}</span>
            <span className="font-semibold text-foreground/90">{focus?.forecast?.trim() || "—"}</span>
          </div>
          <div>
            <span>{isVi ? "Kỳ trước: " : "Prior: "}</span>
            <span className="font-semibold text-foreground/90">{focus?.previous?.trim() || "—"}</span>
          </div>
          {focus ? (
            <Link
              to="/chat"
              search={{ q: `/plan-news ${focus.currency} ${focus.title}` }}
              className="inline-flex items-center gap-1 min-h-8 pointer-fine:min-h-0 px-1 text-[11px] font-medium text-primary hover:underline touch-manipulation"
            >
              <MessageSquareIcon className="size-3" />
              <span>{isVi ? "Lập kế hoạch" : "Plan news"}</span>
            </Link>
          ) : null}
        </div>
      </div>

      {/* Block 2: Volatility Hazard Assessment (1 col on phone, 4 cols on lg) */}
      <div
        className={cn(
          "col-span-1 flex flex-col justify-between rounded-xl sm:rounded-2xl border bg-card p-2 sm:p-3.5 lg:col-span-4 transition-colors",
          isHazard
            ? "border-bear/50 bg-bear/10"
            : "border-border",
        )}
      >
        <div>
          <div className="flex items-center justify-between gap-1">
            <span className="flex items-center gap-1 text-[10.5px] sm:text-xs font-semibold tracking-wider text-muted-foreground uppercase min-w-0">
              <ShieldAlertIcon
                className={cn("size-3.5 shrink-0", isHazard ? "text-bear animate-pulse" : "text-bull")}
              />
              <span className="truncate hidden sm:inline">{isVi ? "Đánh Giá Rủi Ro Biến Động" : "Volatility Hazard Radar"}</span>
              <span className="truncate sm:hidden">{isVi ? "Rủi Ro" : "Hazard"}</span>
            </span>
            <span
              className={cn(
                "rounded-md border px-1.5 py-0.5 font-mono text-[9.5px] sm:text-[10px] font-bold uppercase shrink-0",
                isHazard
                  ? "border-bear/40 bg-bear/20 text-bear animate-pulse"
                  : "border-bull/40 bg-bull/10 text-bull",
              )}
            >
              {isHazard
                ? isVi
                  ? "RỦI RO"
                  : "HAZARD"
                : isVi
                  ? "AN TOÀN"
                  : "CLEAR"}
            </span>
          </div>

          <div className="mt-1 sm:mt-1.5">
            <h4 className="text-xs font-extrabold text-foreground sm:text-sm sm:font-black leading-snug">
              {isHazard
                ? isVi
                  ? "Cửa Sổ ±15 Phút"
                  : "±15m Volatility Window"
                : isVi
                  ? "Ổn Định Tin Tức"
                  : "Calm Macro Regime"}
            </h4>
            <p className="hidden sm:block mt-0.5 line-clamp-1 text-xs leading-snug text-muted-foreground">
              {isHazard
                ? isVi
                  ? "Nguy cơ giãn spread mạnh và trượt giá (slippage). Khuyến nghị dời Stoploss về BE hoặc chờ nến M5 đóng sau tin."
                  : "High risk of wide spreads and slippage. Avoid market execution; protect stops or wait for M5 candle close."
                : isVi
                  ? "Không có tin Đỏ trong ngưỡng 15 phút. Điều kiện giao dịch kỹ thuật bình thường."
                  : "No high-impact releases within 15-minute hazard threshold. Normal technical execution conditions."}
            </p>
          </div>
        </div>
      </div>

      {/* Block 3: Quick Stats & 1-Click High Only Filter (1 col on phone, 3 cols on lg) */}
      <div className="col-span-1 flex flex-col justify-between rounded-xl sm:rounded-2xl border border-border bg-card p-2 sm:p-3.5 lg:col-span-3">
        <div>
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10.5px] sm:text-xs font-semibold tracking-wider text-muted-foreground uppercase truncate">
              {isVi ? "Tin Đỏ" : "Tier-1"}
            </span>
            <span className="rounded-md border border-warn/30 bg-warn/10 px-1.5 py-0.5 font-mono text-[9.5px] sm:text-[10px] font-bold text-warn uppercase shrink-0">
              {totalHigh} {isVi ? "Tin" : "Evts"}
            </span>
          </div>

          <div className="mt-1 sm:mt-1.5 flex items-baseline gap-1.5 sm:gap-2">
            <span className="font-mono text-xl font-black tracking-tight text-warn tabular-nums sm:text-3xl">
              {totalHigh}
            </span>
            <span className="text-[11px] sm:text-xs font-medium text-muted-foreground truncate">
              {isVi ? "High Impact" : "Tier-1 releases"}
            </span>
          </div>
        </div>

        <div className="mt-1.5 sm:mt-2 border-t border-border/30 pt-1.5 sm:pt-2">
          {onFilterHighOnly && (
            <button
              type="button"
              onClick={onFilterHighOnly}
              className={cn(
                "flex w-full min-h-10 pointer-fine:min-h-8 items-center justify-center gap-1 rounded-lg sm:rounded-xl border px-2 py-1 text-[11px] sm:text-xs font-semibold touch-manipulation transition-all cursor-pointer",
                isHighOnly
                  ? "border-bear/50 bg-bear/15 text-bear font-bold shadow-xs"
                  : "border-border/50 bg-muted/20 text-muted-foreground hover:bg-muted/40 hover:text-foreground",
              )}
            >
              <FilterIcon className="size-3.5 shrink-0" />
              <span className="truncate">
                {isHighOnly
                  ? isVi
                    ? "Chỉ Tin Đỏ"
                    : "High Only"
                  : isVi
                    ? "Lọc Tin Đỏ"
                    : "High Only"}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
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
  const { t } = useI18n();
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
    <div className="flex flex-col gap-2.5 sm:gap-3">
      {/* Scope row & Source row (when scopes provided) */}
      {scopes && onSelectScope && scope ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/30 pb-2">
          <div className="flex items-center gap-1.5 max-w-full overflow-x-auto scrollbar-none">
            <span className="mr-0.5 text-[10px] font-medium tracking-wide text-muted-foreground uppercase shrink-0">
              {t.calendar.window}:
            </span>
            <div
              className="glass-chip flex flex-nowrap sm:flex-wrap rounded-lg p-0.5 shrink-0"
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
                      "min-h-10 pointer-fine:min-h-7 rounded-md px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap touch-manipulation transition-colors",
                      active
                        ? s.id === "upcoming_high"
                          ? "bg-bear/15 text-bear shadow-xs font-bold"
                          : "bg-primary-soft text-primary shadow-xs font-bold"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
          </div>

          {onSelectSource ? (
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                {t.calendar.sourceLabel}:
              </span>
              <div
                className="glass-chip flex rounded-lg p-0.5"
                role="group"
                aria-label={t.calendar.sourceLabel}
              >
                <button
                  type="button"
                  onClick={() => onSelectSource("forexfactory")}
                  className={cn(
                    "min-h-10 pointer-fine:min-h-7 rounded-md px-2.5 py-1 text-[10px] font-semibold whitespace-nowrap touch-manipulation transition-colors",
                    source === "forexfactory"
                      ? "bg-primary-soft text-primary shadow-xs font-bold"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  Forex Factory
                </button>
                <button
                  type="button"
                  onClick={() => onSelectSource("fxempire")}
                  className={cn(
                    "min-h-10 pointer-fine:min-h-7 rounded-md px-2.5 py-1 text-[10px] font-semibold whitespace-nowrap touch-manipulation transition-colors",
                    source === "fxempire"
                      ? "bg-primary-soft text-primary shadow-xs font-bold"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  FXEmpire
                </button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Impacts & Currencies command row */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex items-center gap-1.5 max-w-full overflow-x-auto scrollbar-none">
          <span className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase shrink-0">
            {t.calendar.impactFilter}
          </span>
          <div
            className="glass-chip flex flex-nowrap rounded-lg p-0.5 shrink-0"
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
                    "min-h-10 pointer-fine:min-h-7 flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap touch-manipulation transition-colors",
                    active
                      ? opt.activeClass
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <span
                    className={cn(
                      "size-1.5 rounded-full",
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

        {currencies.length > 0 ? (
          <div className="flex items-center gap-1 overflow-x-auto scrollbar-none flex-nowrap sm:flex-wrap max-w-full">
            <span className="mr-0.5 text-[10px] font-medium tracking-wide text-muted-foreground uppercase shrink-0">
              {t.calendar.currencyFilter}
            </span>
            {currencies.map((c) => {
              const active = selected.has(c);
              return (
                <button
                  key={c}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onToggleCurrency(c)}
                  className={cn(
                    "min-h-10 pointer-fine:min-h-7 rounded-md border px-2.5 py-1 font-mono text-[11px] font-semibold touch-manipulation transition-colors shrink-0",
                    active
                      ? "border-primary/40 bg-primary-soft text-primary font-bold shadow-xs"
                      : "border-border/40 bg-muted/15 text-muted-foreground hover:border-border/60 hover:text-foreground",
                  )}
                >
                  {c}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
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
  const { t } = useI18n();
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

  return (
    <li
      id={e.isNext ? "cal-next" : e.isNextHigh ? "cal-next-high" : undefined}
      className={cn(
        "group relative grid gap-2 border-b glass-hairline px-3 py-2 last:border-0 sm:grid-cols-[7.5rem_1fr_auto_2rem] sm:items-center sm:gap-3 sm:px-3.5 sm:py-2",
        e.status === "past" && !e.isNext && "opacity-55",
        e.isNext &&
          "bg-primary/5 ring-1 ring-inset ring-primary/20",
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
          "absolute top-2 bottom-2 left-0 w-0.5 rounded-full",
          e.isNext && "bg-primary",
          !e.isNext && e.impact === "high" && "bg-bear/70",
          !e.isNext && e.impact === "medium" && "bg-warn/50",
          !e.isNext &&
            e.impact !== "high" &&
            e.impact !== "medium" &&
            "bg-info/55",
        )}
      />

      {/* Time */}
      <div className="min-w-0 pl-1.5 sm:pl-1">
        {showTime ? (
          <>
            <div className="font-mono text-[11px] leading-tight tabular-nums">
              <div className="text-foreground/85">
                {short.utc}{" "}
                <span className="text-[9px] text-muted-foreground">
                  {LABEL_UTC}
                </span>
              </div>
              <div className="text-primary">
                {short.utc7}{" "}
                <span className="text-[9px] text-muted-foreground">
                  {LABEL_UTC7}
                </span>
              </div>
            </div>
            <div
              className={cn(
                "mt-1 inline-flex rounded px-1 py-px text-[10px] font-medium tabular-nums",
                e.status === "live"
                  ? "bg-warn/15 text-warn"
                  : e.isNext
                    ? "bg-primary-soft text-primary"
                    : "text-muted-foreground",
              )}
            >
              {rel}
            </div>
          </>
        ) : null}
      </div>

      {/* Body */}
      <div className="min-w-0 pl-1.5 sm:pl-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[9px] font-semibold uppercase",
              impactBadgeClass(e.impact),
            )}
          >
            <span
              className={cn("size-1.5 rounded-full", impactDotClass(e.impact))}
            />
            {e.impact}
          </span>
          <span className="rounded bg-muted/80 px-1.5 py-0.5 text-[11px] font-semibold tracking-wide">
            {e.currency}
          </span>
          <span className="text-[10px] text-muted-foreground">
            {statusLabel}
          </span>
        </div>
        <p
          className="mt-1 truncate text-[13px] font-medium tracking-tight text-foreground/90"
          title={e.title}
        >
          {e.title}
        </p>
      </div>

      {/* Metrics — Actual first & emphasized when released */}
      <div
        className={cn(
          "grid grid-cols-3 gap-3 border-t border-border/40 pt-2 pl-1.5 sm:min-w-[14rem] sm:border-0 sm:pt-0 sm:pl-0 sm:text-right",
          (e.hasActual || (isQualitative && isReleased)) &&
            "rounded-md bg-primary/5 sm:bg-transparent sm:ring-0",
        )}
      >
        <div
          className={cn(
            (e.hasActual || (isQualitative && isReleased)) &&
              "rounded-md sm:bg-primary-soft sm:px-1.5 sm:py-0.5 sm:ring-1 sm:ring-primary/25",
          )}
        >
          <Metric
            label={t.calendar.actual}
            value={e.actual}
            tone={actualTone(e.actual, e.forecast)}
            placeholder={
              (e.status === "past" || e.status === "live") && !isQualitative
                ? t.calendar.pending
                : "—"
            }
          />
        </div>
        <Metric label={t.calendar.forecast} value={e.forecast} />
        <Metric label={t.calendar.previous} value={e.previous} tone="muted" />
      </div>

      {/* Quick Action: Ask AI Copilot */}
      <div className="hidden sm:flex items-center justify-end">
        <Link
          to="/chat"
          search={{ q: `/plan-news ${e.currency} ${e.title}` }}
          className="inline-flex size-7 items-center justify-center rounded-lg border border-border/40 bg-muted/20 text-muted-foreground transition-all hover:border-primary/40 hover:bg-primary-soft hover:text-primary"
          title={`Hỏi AI chiến lược ${e.currency} ${e.title}`}
        >
          <MessageSquareIcon className="size-3.5" />
        </Link>
      </div>
    </li>
  );
}

export function CalendarTimeline({
  events,
  nowMs,
  emptyLabel,
}: {
  events: Enriched[];
  nowMs: number;
  emptyLabel: string;
}) {
  const { t, locale } = useI18n();
  const groups = useMemo(() => {
    const map = new Map<string, Enriched[]>();
    for (const e of events) {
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
  }, [events]);

  if (events.length === 0) {
    return (
      <div className="glass-surface rounded-2xl px-4 py-12 text-center">
        <p className="text-sm font-semibold text-foreground">
          {emptyLabel}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {locale === "vi"
            ? "Không có sự kiện phù hợp trong phạm vi này. Bạn có thể chọn phạm vi Tuần (Week) hoặc bật thêm các bộ lọc."
            : "No events matching the current filters. Try selecting 'Week' or enabling more currencies / impacts."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {groups.map((g) => (
        <section
          key={g.key}
          className={cn(
            "glass-surface overflow-hidden rounded-2xl",
          )}
        >
          <header className="glass-nav sticky top-0 z-[1] flex items-center justify-between gap-2 border-b glass-hairline px-3 py-2 sm:px-3.5">
            <div className="min-w-0">
              <h3 className="text-[13px] font-semibold tracking-tight">
                {g.heading.utc}
                <span className="ml-1.5 text-[11px] font-normal text-muted-foreground">
                  {LABEL_UTC}
                </span>
              </h3>
              <p className="text-[11px] text-primary">
                {g.heading.utc7}{" "}
                <span className="text-muted-foreground">{LABEL_UTC7}</span>
              </p>
            </div>
            <div className="shrink-0 text-right text-[11px] tabular-nums text-muted-foreground">
              <span className="text-foreground/80">{g.events.length}</span>
              {g.highCount > 0 ? (
                <span className="ml-1.5 text-bear">
                  · {fill(t.calendar.highCount, { n: g.highCount })}
                </span>
              ) : null}
            </div>
          </header>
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
        </section>
      ))}
    </div>
  );
}
