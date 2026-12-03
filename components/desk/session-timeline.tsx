"use client";

import { useMemo, useState } from "react";
import { MinusIcon, PlusIcon, RotateCcwIcon } from "lucide-react";

import { Slider } from "@/components/panelui/slider";
import { Button } from "@/components/panelui/button";
import {
  buildTimelineNewsPins,
  inspectMinuteSnapshot,
  sessionLiquidityAtMinute,
  type TimelineNewsPin,
} from "@/lib/desk/macro-timeline";
import type { DeskCalendarEvent } from "@/lib/desk/types";
import { isMarketClosed } from "@/lib/forex/holiday-utils";
import {
  FOREX_SESSIONS,
  ICT_KILLZONES,
  ICT_MACROS,
  isInWindow,
  windowMinuteOfDay,
  type SessionWindow,
} from "@/lib/forex/sessions/definitions";
import {
  minToHhMm,
  shiftMin,
  toUtcClockWindow,
  windowSegmentsOnUtcMap,
} from "@/lib/forex/sessions/window-math";
import { useI18n } from "@/lib/i18n";
import { groupByDateAndTime, LABEL_UTC, LABEL_UTC7 } from "@/lib/time/display";
import { cn } from "@/lib/utils";
import { FROSTED_TOOLTIP_SURFACE } from "@/components/panelui/frosted-surface";

const MACRO_ACTIVE_COLOR =
  "bg-info/45 border border-info text-info shadow-[0_0_8px_color-mix(in_oklab,var(--info)_40%,transparent)]";
const MACRO_INACTIVE_COLOR = "bg-info/25 border border-info/55 text-info/90";
/** Labels under map — every 3 hours + end of day */
const MAJOR_HOURS = [0, 3, 6, 9, 12, 15, 18, 21, 24] as const;
const MINOR_HOURS = Array.from({ length: 25 }, (_, i) => i);

function hourPct(h: number) {
  return (h / 24) * 100;
}

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function tickTransform(h: number): string {
  if (h === 0) return "translateX(0)";
  if (h === 24) return "translateX(-100%)";
  return "translateX(-50%)";
}

const CHRONO_ROW_GRID =
  "grid grid-cols-[54px_minmax(0,1fr)] sm:grid-cols-[88px_minmax(0,1fr)]";
const CHRONO_GUTTER_CELL =
  "flex items-center justify-between gap-1 border-r border-border/50 bg-card/35 px-1.5 sm:px-2.5 min-w-0";

function NewsLane({
  label,
  shortLabel,
  pins,
}: {
  label: string;
  shortLabel: string;
  pins: TimelineNewsPin[];
}) {
  const [openPinId, setOpenPinId] = useState<string | null>(null);

  // Stagger pins into lane 0 or 1 when consecutive pins sit within 7% horizontally
  const lanePins = useMemo(() => {
    let lastLeft0 = -100;
    let lastLeft1 = -100;
    return pins.map((pin) => {
      let lane = 0;
      if (pin.leftPct - lastLeft0 < 7.5) {
        lane = 1;
        lastLeft1 = pin.leftPct;
      } else {
        lastLeft0 = pin.leftPct;
      }
      const needsTwoLanes = lastLeft1 > -100;
      return { pin, lane, needsTwoLanes };
    });
  }, [pins]);

  const hasTwoLanes = lanePins.some((p) => p.lane === 1);

  return (
    <div className={cn(CHRONO_ROW_GRID, "border-b border-border/40 shrink-0")}>
      <div className={cn(CHRONO_GUTTER_CELL, "py-1")}>
        <span className="sm:hidden text-[9.5px] font-semibold tracking-wide text-muted-foreground uppercase">
          {shortLabel}
        </span>
        <span className="hidden sm:inline text-[10.5px] font-semibold tracking-wider text-muted-foreground uppercase truncate">
          {label}
        </span>
        {pins.length > 0 ? (
          <span className="rounded bg-muted/70 px-1 py-px font-mono text-[9.5px] sm:text-[10px] font-semibold text-foreground/80 tabular-nums shrink-0">
            {pins.length}
          </span>
        ) : null}
      </div>

      <div className={cn("relative", hasTwoLanes ? "h-10 sm:h-11" : "h-6 sm:h-7")}>
        {lanePins.map(({ pin, lane }) => {
          const isHigh = pin.highestImpact === "high";
          const isOpen = openPinId === pin.id;
          const alignRight = pin.leftPct > 72;
          const alignLeft = pin.leftPct < 22;

          return (
            <div
              key={pin.id}
              className={cn(
                "absolute z-20 flex items-center",
                hasTwoLanes
                  ? lane === 0
                    ? "top-0.5 h-[18px]"
                    : "bottom-0.5 h-[18px]"
                  : "inset-y-0",
              )}
              style={{ left: `${pin.leftPct}%`, transform: "translateX(-50%)" }}
              onMouseEnter={() => setOpenPinId(pin.id)}
              onMouseLeave={() =>
                setOpenPinId((curr) => (curr === pin.id ? null : curr))
              }
              onClick={(e) => e.stopPropagation()}
            >
              <Button
                variant="outline"
                size="sm"
                shape="pill"
                onClick={() =>
                  setOpenPinId((curr) => (curr === pin.id ? null : pin.id))
                }
                aria-label={`${pin.events[0]?.currency ?? ""} ${pin.events[0]?.title ?? "News"}`}
                className={cn(
                  "h-4 sm:h-5 px-1 sm:px-1.5 py-0 text-[9.5px] sm:text-[10.5px] font-mono font-bold leading-none",
                  isHigh
                    ? "border-bear/65 bg-bear/20 text-bear hover:not-disabled:bg-bear/30 hover:not-disabled:text-bear"
                    : "border-warn/65 bg-warn/20 text-warn hover:not-disabled:bg-warn/30 hover:not-disabled:text-warn",
                )}
              >
                {pin.events.length > 1
                  ? pin.events.length
                  : pin.events[0]?.currency}
              </Button>

              {isOpen ? (
                <div
                  className={cn(
                    "absolute bottom-6 z-40 w-60 sm:w-64 rounded-lg p-2 text-[11px]",
                    FROSTED_TOOLTIP_SURFACE,
                    alignRight
                      ? "right-0"
                      : alignLeft
                        ? "left-0"
                        : "left-1/2 -translate-x-1/2",
                  )}
                >
                  <div className="space-y-2">
                    {groupByDateAndTime(pin.events, (ev) => ev.at).map((g) =>
                      g.slots.map((slot) => (
                        <div
                          key={`${g.date}-${slot.time}`}
                          className="space-y-1 border-b border-border/40 pb-1.5 last:border-b-0 last:pb-0"
                        >
                          <div className="flex items-center justify-between gap-2 font-mono text-[10.5px]">
                            <span className="text-muted-foreground">{g.date}</span>
                            <span className="font-semibold text-primary">
                              {slot.time} {LABEL_UTC7}
                            </span>
                          </div>
                          <div className="space-y-1">
                            {slot.items.map((ev, idx) => (
                              <div
                                key={`${ev.currency}-${ev.title}-${idx}`}
                                className="flex items-start gap-1.5"
                              >
                                <span
                                  className={cn(
                                    "mt-0.5 rounded px-1 py-0 text-[10px] font-bold uppercase shrink-0",
                                    ev.impact === "high"
                                      ? "bg-bear/15 text-bear"
                                      : "bg-warn/15 text-warn",
                                  )}
                                >
                                  {ev.currency}
                                </span>
                                <span className="text-[12px] font-medium leading-snug text-foreground">
                                  {ev.title}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )),
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function HourAxis() {
  return (
    <div className={cn(CHRONO_ROW_GRID, "bg-card/25 select-none shrink-0")}>
      <div className="flex flex-col justify-center gap-0.5 border-r border-border/50 bg-card/35 px-1.5 sm:px-2.5 py-1 font-mono text-[9px] sm:text-[10.5px] uppercase leading-tight">
        <span className="font-semibold text-muted-foreground">{LABEL_UTC}</span>
        <span className="font-semibold text-primary">{LABEL_UTC7}</span>
      </div>

      <div className="py-1">
        <div className="relative h-1.5">
          {MINOR_HOURS.map((h) => {
            const major = h % 3 === 0;
            return (
              <div
                key={h}
                className="absolute top-0"
                style={{
                  left: `${hourPct(h)}%`,
                  transform: tickTransform(h),
                }}
              >
                <div
                  className={cn(
                    "mx-auto w-px",
                    major ? "h-1.5 bg-foreground/45" : "h-1 bg-foreground/20",
                  )}
                />
              </div>
            );
          })}
        </div>

        <div className="relative mt-0.5 h-3.5 w-full">
          {MAJOR_HOURS.map((h) => (
            <span
              key={`u-${h}`}
              className={cn(
                "absolute font-mono text-[9.5px] sm:text-[11px] font-semibold tabular-nums leading-none",
                h === 0 || h === 12 || h === 24
                  ? "text-foreground/90"
                  : "text-muted-foreground",
              )}
              style={{
                left: `${hourPct(h)}%`,
                transform: tickTransform(h),
              }}
            >
              {h === 24 ? "24" : pad2(h)}
            </span>
          ))}
        </div>

        <div className="relative mt-0.5 h-3.5 w-full border-t border-dashed border-primary/15 pt-0.5">
          {MAJOR_HOURS.map((h) => {
            const local =
              h === 24 ? 7 : Math.floor(shiftMin(h * 60, 7) / 60);
            return (
              <span
                key={`v-${h}`}
                className="absolute font-mono text-[9.5px] sm:text-[11px] font-medium tabular-nums leading-none text-primary"
                style={{
                  left: `${hourPct(h)}%`,
                  transform: tickTransform(h),
                }}
              >
                {pad2(local)}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const MOBILE_SHORT_LABELS: Record<string, string> = {
  Sydney: "SYD",
  Tokyo: "TYO",
  London: "LDN",
  "New York": "NY",
  Asia: "ASIA",
  "Asian Range": "ASIA",
  "London Open": "LDN",
  "NY AM": "NY1",
  "London Close": "LC",
  "NY Lunch": "LCH",
  "NY PM": "NY2",
};

function shortMacroLabel(label: string): string {
  if (label.includes("London Early")) return "LDN-E";
  if (label.includes("London Open")) return "LDN-O";
  if (label.includes("NY Pre-Open")) return "NY-PRE";
  if (label.includes("NY First PM")) return "NY-PM1";
  if (label.includes("NY Mid-PM")) return "NY-PM2";
  return "MAC";
}

function Track({
  label,
  shortLabel,
  windows,
  kind,
  isClosed,
  baseDate,
}: {
  label: string;
  shortLabel: string;
  windows: SessionWindow[];
  kind: "session" | "killzone" | "macro";
  isClosed?: boolean;
  baseDate: Date;
}) {
  const [hoveredMacroKey, setHoveredMacroKey] = useState<string | null>(null);

  const packedSegments = useMemo(() => {
    const items = windows.flatMap((w) => {
      const utcWin = toUtcClockWindow(w, baseDate);
      const cleanName = w.label
        .replace(" Killzone", "")
        .replace(" Session", "")
        .replace(" Macro", "");
      const shortName =
        kind === "macro"
          ? shortMacroLabel(w.label)
          : (MOBILE_SHORT_LABELS[cleanName] ?? cleanName.slice(0, 4));
      const isActive = !isClosed && isInWindow(windowMinuteOfDay(baseDate, w), w);
      const tooltip =
        w.tz === "America/New_York"
          ? `${w.label} (${minToHhMm(w.startMin)}–${minToHhMm(w.endMin)} ET · ${minToHhMm(utcWin.startMin)}–${minToHhMm(utcWin.endMin)} UTC · ${minToHhMm(shiftMin(utcWin.startMin, 7))}–${minToHhMm(shiftMin(utcWin.endMin, 7))} UTC+7)`
          : `${w.label} (${minToHhMm(w.startMin)}–${minToHhMm(w.endMin)} UTC · ${minToHhMm(shiftMin(w.startMin, 7))}–${minToHhMm(shiftMin(w.endMin, 7))} UTC+7)`;
      return windowSegmentsOnUtcMap(w, baseDate).map((seg, i) => ({
        key: `${w.id}-${i}`,
        w,
        seg,
        cleanName,
        shortName,
        tooltip,
        isActive,
        rightPct: seg.leftPct + Math.max(seg.widthPct, 0.4),
      }));
    });
    items.sort((a, b) => a.seg.leftPct - b.seg.leftPct);

    const laneEnd = [0, 0];
    return items.map((item) => {
      let lane = 0;
      if (kind !== "macro" && item.seg.leftPct < laneEnd[0] - 0.2) {
        lane = 1;
      }
      laneEnd[lane] = Math.max(laneEnd[lane], item.rightPct);
      return { ...item, lane };
    });
  }, [windows, baseDate, kind, isClosed]);

  const twoLanes = kind !== "macro" && packedSegments.some((item) => item.lane === 1);

  return (
    <div className={cn(CHRONO_ROW_GRID, "border-b border-border/40 shrink-0")}>
      <div className={cn(CHRONO_GUTTER_CELL, "py-1")}>
        <span
          title={label}
          className="sm:hidden text-[9.5px] font-semibold tracking-wide text-muted-foreground uppercase"
        >
          {shortLabel}
        </span>
        <span
          title={label}
          className="hidden sm:inline text-[10.5px] font-semibold tracking-wider text-muted-foreground uppercase truncate"
        >
          {label}
        </span>
      </div>

      <div
        className={cn(
          "relative transition-all",
          kind === "macro"
            ? "h-6 sm:h-6 xl:h-7"
            : twoLanes
              ? "h-11 sm:h-11 xl:h-12 [@media(max-height:740px)]:h-10"
              : "h-7 sm:h-7 xl:h-8",
        )}
      >
        {packedSegments.map(({ key, seg, cleanName, shortName, tooltip, lane, isActive }) => {
          if (kind === "macro") {
            const centerPct = seg.leftPct + seg.widthPct / 2;
            const alignRight = centerPct > 72;
            const alignLeft = centerPct < 24;
            return (
              <div
                key={key}
                className="absolute inset-y-0 z-20 flex items-center"
                style={{ left: `${centerPct}%`, transform: "translateX(-50%)" }}
                onMouseEnter={() => setHoveredMacroKey(key)}
                onMouseLeave={() =>
                  setHoveredMacroKey((curr) => (curr === key ? null : curr))
                }
                onClick={(e) => {
                  e.stopPropagation();
                  setHoveredMacroKey((curr) => (curr === key ? null : key));
                }}
              >
                <button
                  type="button"
                  title={tooltip}
                  aria-label={tooltip}
                  className={cn(
                    "h-3.5 w-[7px] sm:w-[9px] rounded-[3px] transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-info",
                    isActive ? MACRO_ACTIVE_COLOR : MACRO_INACTIVE_COLOR,
                    isClosed && "opacity-55 grayscale",
                  )}
                />
                {hoveredMacroKey === key ? (
                  <div
                    className={cn(
                      "pointer-events-none absolute bottom-6 z-40 whitespace-nowrap rounded-md px-2 py-1 text-[10.5px] font-mono",
                      FROSTED_TOOLTIP_SURFACE,
                      alignRight
                        ? "right-0"
                        : alignLeft
                          ? "left-0"
                          : "left-1/2 -translate-x-1/2",
                    )}
                  >
                    <span className="font-semibold text-info">{shortName}</span>
                    <span className="text-muted-foreground"> · {tooltip}</span>
                  </div>
                ) : null}
              </div>
            );
          }

          return (
            <div
              key={key}
              title={tooltip}
              className={cn(
                "absolute rounded-md transition-all flex items-center justify-center px-0.5 sm:px-1 overflow-hidden",
                twoLanes
                  ? lane === 0
                    ? "top-1 bottom-[calc(50%+1.5px)]"
                    : "top-[calc(50%+1.5px)] bottom-1"
                  : "top-1 bottom-1",
                isActive
                  ? "border border-primary/70 bg-primary/20 text-primary font-semibold shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)]"
                  : "border border-border/60 bg-muted/30 text-muted-foreground",
                isClosed && "opacity-65 grayscale",
              )}
              style={{
                left: `${seg.leftPct}%`,
                width: `${Math.max(seg.widthPct, 0.4)}%`,
              }}
            >
              {seg.widthPct >= 6 ? (
                <span className="sm:hidden truncate text-[8.5px] font-bold uppercase tracking-tight select-none leading-none">
                  {shortName}
                </span>
              ) : null}
              {seg.widthPct >= 6 ? (
                <span className="hidden sm:inline truncate text-[10.5px] font-semibold uppercase select-none leading-none">
                  {seg.widthPct >= 12 ? cleanName : shortName}
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function LiquidityProfileStrip({
  minuteOfDay,
  inspectedMinute,
  isClosed,
  isVi,
  hasLiveClock,
}: {
  minuteOfDay: number;
  inspectedMinute?: number | null;
  isClosed: boolean;
  isVi: boolean;
  hasLiveClock: boolean;
}) {
  const W = 240;
  const H = 44;
  const pts: Array<{ x: number; y: number; m: number; v: number }> = [];
  for (let i = 0; i <= 48; i++) {
    const m = Math.min(1439, i * 30);
    const v = sessionLiquidityAtMinute(m);
    const x = (i / 48) * W;
    const y = H - 4 - v * (H - 12);
    pts.push({ x, y, m, v });
  }

  let linePath = `M ${pts[0]!.x.toFixed(1)} ${pts[0]!.y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i]!;
    const p1 = pts[i + 1]!;
    const cx = ((p0.x + p1.x) / 2).toFixed(1);
    linePath += ` C ${cx} ${p0.y.toFixed(1)}, ${cx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  const areaPath = `${linePath} L ${W} ${H} L 0 ${H} Z`;

  const activeMin = inspectedMinute ?? minuteOfDay;
  const nowV = sessionLiquidityAtMinute(minuteOfDay);
  const activeV = sessionLiquidityAtMinute(activeMin);
  const nowPct = (minuteOfDay / 1440) * 100;
  const dotBottomPct = 9.1 + nowV * 72.7;

  const regimeLabel = isClosed
    ? isVi
      ? "Nghỉ"
      : "Closed"
    : activeV >= 0.85
      ? isVi
        ? "Đỉnh LDN–NY"
        : "LDN–NY Peak"
      : activeV >= 0.5
        ? isVi
          ? "Cao"
          : "High Liq"
        : isVi
          ? "Tích lũy"
          : "Range";

  return (
    <div className={cn(CHRONO_ROW_GRID, "flex-1 min-h-[72px] border-b border-border/40")}>
      <div className="flex flex-col justify-between border-r border-border/50 bg-card/35 px-1.5 sm:px-2.5 py-1.5 min-w-0">
        <span className="sm:hidden text-[9.5px] font-semibold tracking-wide text-muted-foreground uppercase leading-tight">
          LIQ
        </span>
        <span className="hidden sm:inline text-[10.5px] font-semibold tracking-wider text-muted-foreground uppercase leading-tight">
          {isVi ? "Thanh khoản" : "Liquidity"}
        </span>
        <div className="flex flex-col gap-0.5">
          <span className="font-mono text-xs sm:text-base font-bold text-primary tabular-nums leading-none">
            {Math.round(activeV * 100)}%
          </span>
          <span className="text-[9px] sm:text-[10px] font-medium text-muted-foreground leading-tight truncate">
            {regimeLabel}
          </span>
        </div>
      </div>

      <div className="relative flex-1 min-h-0 overflow-hidden">
        {/* Horizontal reference lines (25% / 50% / 75%) */}
        <div className="pointer-events-none absolute inset-x-0 top-1/4 border-t border-border/20" />
        <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-border/25" />
        <div className="pointer-events-none absolute inset-x-0 top-3/4 border-t border-border/20" />

        {/* Subtle right-edge axis scale */}
        <span className="hidden sm:block pointer-events-none absolute right-1.5 top-1/4 -translate-y-1/2 font-mono text-[9px] text-muted-foreground/45 tabular-nums">
          75%
        </span>
        <span className="hidden sm:block pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 font-mono text-[9px] text-muted-foreground/45 tabular-nums">
          50%
        </span>
        <span className="hidden sm:block pointer-events-none absolute right-1.5 top-3/4 -translate-y-1/2 font-mono text-[9px] text-muted-foreground/45 tabular-nums">
          25%
        </span>

        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className={cn("h-full w-full block", isClosed && "opacity-35 grayscale")}
          aria-hidden
        >
          <defs>
            <linearGradient id="liqGrad" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.38" />
              <stop offset="65%" stopColor="var(--primary)" stopOpacity="0.08" />
              <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.01" />
            </linearGradient>
          </defs>
          <path d={areaPath} fill="url(#liqGrad)" />
          <path
            d={linePath}
            fill="none"
            stroke="var(--primary)"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
            strokeOpacity="0.9"
          />
        </svg>

        {hasLiveClock && !isClosed ? (
          <span
            aria-hidden
            className="pointer-events-none absolute z-20 size-2.5 -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-background bg-primary shadow-[0_0_8px_var(--primary)]"
            style={{ left: `${nowPct}%`, bottom: `${dotBottomPct}%` }}
          />
        ) : null}

        <span
          className="pointer-events-none absolute bottom-1 flex justify-center text-[8.5px] sm:text-[10px] font-bold uppercase text-primary/85 tracking-wider whitespace-nowrap"
          style={{ left: `${(13 / 24) * 100}%`, width: `${(3 / 24) * 100}%` }}
        >
          <span className="sm:hidden">{isVi ? "ĐỈNH" : "PEAK"}</span>
          <span className="hidden sm:inline">
            {isVi ? "ĐỈNH " : "PEAK "}
            <span className="font-mono tabular-nums">70%</span>
          </span>
        </span>
      </div>
    </div>
  );
}

export function SessionTimeline({
  minuteOfDay,
  inspectedMinute = null,
  onInspectMinute,
  newsPins,
  todayEvents = [],
  baseDate,
  className,
  showLiquidityCurve = true,
  hasLiveClock = true,
}: {
  minuteOfDay: number;
  inspectedMinute?: number | null;
  onInspectMinute?: (minute: number | null) => void;
  newsPins?: TimelineNewsPin[];
  todayEvents?: DeskCalendarEvent[];
  baseDate?: Date;
  className?: string;
  showLegend?: boolean;
  showLiquidityCurve?: boolean;
  hasLiveClock?: boolean;
}) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const resolvedBaseDate = useMemo(() => baseDate ?? new Date(), [baseDate]);
  const isClosed = isMarketClosed(resolvedBaseDate);

  const resolvedPins = useMemo(() => {
    if (newsPins) return newsPins;
    return buildTimelineNewsPins(todayEvents, resolvedBaseDate);
  }, [newsPins, todayEvents, resolvedBaseDate]);

  const snapshot = useMemo(() => {
    if (inspectedMinute == null) return null;
    return inspectMinuteSnapshot(inspectedMinute, resolvedBaseDate, todayEvents);
  }, [inspectedMinute, resolvedBaseDate, todayEvents]);

  const nowPct = (minuteOfDay / (24 * 60)) * 100;
  const nowH = Math.floor(minuteOfDay / 60);
  const nowM = minuteOfDay % 60;
  const needleTranslate =
    nowPct < 8 ? "translate-x-0" : nowPct > 92 ? "-translate-x-full" : "-translate-x-1/2";
  const inspectPct =
    inspectedMinute != null ? (inspectedMinute / (24 * 60)) * 100 : null;

  const handleTrackClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!onInspectMinute) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const gutterW = rect.width < 640 ? 54 : 88;
    const x = e.clientX - rect.left - gutterW;
    const trackW = rect.width - gutterW;
    if (x < 0 || trackW <= 0) return;
    const rawMin = Math.round(((x / trackW) * 1440) / 15) * 15;
    onInspectMinute(Math.max(0, Math.min(1439, rawMin)));
  };

  return (
    <div className={cn("flex flex-col gap-1.5 flex-1 min-h-0 justify-between", className)}>
      {/* Unified 24h Chronometer Frame */}
      <div
        onClick={handleTrackClick}
        className={cn(
          "relative flex flex-col flex-1 min-h-0 rounded-xl border border-border/75 bg-background/80 overflow-hidden",
          onInspectMinute && "cursor-crosshair",
        )}
      >
        {/* Continuous Shared 24h Background Grid + Peak Band + Live Laser + Crosshair */}
        <div className="pointer-events-none absolute inset-y-0 left-[54px] sm:left-[88px] right-0 z-10">
          {MINOR_HOURS.map((h) => {
            if (h === 0 || h === 24) return null;
            const major = h % 3 === 0;
            return (
              <div
                key={h}
                className={cn(
                  "absolute inset-y-0 w-px",
                  major ? "bg-foreground/[0.08]" : "bg-foreground/[0.03]",
                )}
                style={{ left: `${hourPct(h)}%` }}
              />
            );
          })}

          {/* Continuous LDN-NY Overlap Peak Corridor (13:00-16:00 UTC) */}
          <div
            className="absolute inset-y-0 bg-primary/[0.045] border-x border-dashed border-primary/20"
            style={{ left: `${(13 / 24) * 100}%`, width: `${(3 / 24) * 100}%` }}
          />

          {/* Continuous Scrubber Crosshair */}
          {inspectPct != null ? (
            <div
              className="absolute inset-y-0 w-px border-l border-dashed border-info"
              style={{ left: `${inspectPct}%` }}
            />
          ) : null}

          {/* Continuous Live Time Laser + Top-Docked Timestamp Pill */}
          {hasLiveClock ? (
            <>
              <div
                className="absolute inset-y-0 w-[1.5px] bg-primary/85 shadow-[0_0_8px_var(--primary)]"
                style={{ left: `calc(${nowPct}% - 0.75px)` }}
              />
              <div
                className={cn(
                  "absolute top-1 rounded border border-primary/50 bg-primary px-1.5 py-0.5 text-[10px] font-mono font-bold leading-none text-primary-foreground shadow-sm",
                  needleTranslate,
                )}
                style={{ left: `${nowPct}%` }}
              >
                {pad2(nowH)}:{pad2(nowM)}
              </div>
            </>
          ) : null}
        </div>

        {showLiquidityCurve ? (
          <LiquidityProfileStrip
            minuteOfDay={minuteOfDay}
            inspectedMinute={inspectedMinute}
            isClosed={isClosed}
            isVi={isVi}
            hasLiveClock={hasLiveClock}
          />
        ) : null}

        <Track
          label={isVi ? "Phiên" : "Sessions"}
          shortLabel={isVi ? "PHIÊN" : "SESS"}
          windows={FOREX_SESSIONS}
          kind="session"
          isClosed={isClosed}
          baseDate={resolvedBaseDate}
        />
        <Track
          label="Killzone"
          shortLabel="KZ"
          windows={ICT_KILLZONES}
          kind="killzone"
          isClosed={isClosed}
          baseDate={resolvedBaseDate}
        />
        <Track
          label="Macros"
          shortLabel="MAC"
          windows={ICT_MACROS}
          kind="macro"
          isClosed={isClosed}
          baseDate={resolvedBaseDate}
        />
        <NewsLane
          label={isVi ? "Tin" : "News"}
          shortLabel={isVi ? "TIN" : "NEWS"}
          pins={resolvedPins}
        />

        <HourAxis />
      </div>

      {/* 24h Scrubber */}
      {onInspectMinute ? (
        <div className="space-y-1 rounded-lg border border-border/70 bg-background/70 px-2.5 py-1 shrink-0">
          <div className="flex min-h-[22px] items-center justify-between gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto scrollbar-none">
              <span className="shrink-0 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                {t.sessions.timeScrubber}
              </span>
              {snapshot ? (
                <div className="flex items-center gap-1.5 whitespace-nowrap text-[11px]">
                  <span className="font-mono font-bold text-info tabular-nums">
                    {snapshot.utc7Label} {LABEL_UTC7} · {snapshot.utcLabel} {LABEL_UTC} ·{" "}
                    {snapshot.etLabel} ET
                  </span>
                  <span className="text-muted-foreground">
                    ·{" "}
                    {snapshot.activeSessions.length
                      ? snapshot.activeSessions.join(" + ")
                      : t.sessions.offHours}
                  </span>
                  {snapshot.activeKillzones.length ? (
                    <span className="rounded border border-primary/40 bg-primary/10 px-1.5 py-0 text-[11px] text-primary">
                      {snapshot.activeKillzones.join(", ")}
                    </span>
                  ) : null}
                  {snapshot.activeMacros.length ? (
                    <span className="rounded border border-info/40 bg-info/10 px-1.5 py-0 text-[11px] text-info">
                      {snapshot.activeMacros.join(", ")}
                    </span>
                  ) : null}
                  {snapshot.activeSilverBullets.length ? (
                    <span className="rounded border border-primary/40 bg-primary/10 px-1.5 py-0 text-[11px] text-primary">
                      {snapshot.activeSilverBullets.join(", ")}
                    </span>
                  ) : null}
                  <span className="text-foreground/90">
                    Liq <span className="font-mono tabular-nums">{snapshot.liquidityPct}%</span>
                  </span>
                  {snapshot.nearbyNews.length ? (
                    <span className="rounded border border-bear/40 bg-bear/10 px-1.5 py-0 text-[11px] text-bear">
                      {t.sessions.nearbyNews}:{" "}
                      {snapshot.nearbyNews
                        .map((n) => `${n.currency} ${n.title}`)
                        .join(" · ")}
                    </span>
                  ) : null}
                </div>
              ) : (
                <span className="truncate text-[11px] text-muted-foreground/75">
                  <span className="sm:hidden">
                    {isVi ? "Chạm/kéo soi mốc giờ" : "Tap or drag to inspect"}
                  </span>
                  <span className="hidden sm:inline">
                    {isVi
                      ? "Kéo hoặc bấm ←/→ để xem mốc giờ"
                      : "Drag or use ←/→ to inspect any UTC time"}
                  </span>
                </span>
              )}
            </div>
            {inspectedMinute != null ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onInspectMinute(null)}
                className="h-auto shrink-0 gap-1 rounded border-info/40 bg-info/10 px-2 py-0.5 text-[11px] font-semibold text-info hover:not-disabled:bg-info/20 hover:not-disabled:text-info"
              >
                <RotateCcwIcon className="size-3" />
                {t.sessions.resetToLive}
              </Button>
            ) : null}
          </div>
          <Slider
            variant="line"
            size="sm"
            color="info"
            min={0}
            max={1439}
            step={15}
            value={inspectedMinute ?? minuteOfDay}
            label={t.sessions.timeScrubber}
            format={(v) => `${minToHhMm(v)} UTC`}
            onValueChange={(v) => onInspectMinute(Array.isArray(v) ? (v[0] ?? 0) : v)}
            className="pt-0.5"
          >
            <Slider.Step
              by={-15}
              aria-label={isVi ? "Lùi 15 phút" : "Step back 15 minutes"}
            >
              <MinusIcon />
            </Slider.Step>
            <Slider.Step
              by={15}
              aria-label={isVi ? "Tiến 15 phút" : "Step forward 15 minutes"}
            >
              <PlusIcon />
            </Slider.Step>
          </Slider>
        </div>
      ) : null}
    </div>
  );
}
