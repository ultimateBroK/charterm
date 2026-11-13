"use client";

import { useMemo, useState } from "react";
import { RotateCcwIcon } from "lucide-react";

import { RangeMeter } from "@/components/panelui/range-meter";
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
import { formatEventTimeShortPair, LABEL_UTC, LABEL_UTC7 } from "@/lib/time/display";
import { cn } from "@/lib/utils";

const MACRO_ACTIVE_COLOR = "bg-info/30 border border-info/60 text-info";
const MACRO_INACTIVE_COLOR = "bg-info/15 border border-info/35 text-info/80";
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

/**
 * Shared hour ruler under session tracks.
 * Major labels every 3h; minor ticks every 1h; second row = UTC+7.
 */
function NewsLane({
  label,
  pins,
  minuteOfDay,
  hasLiveClock = true,
}: {
  label: string;
  pins: TimelineNewsPin[];
  minuteOfDay: number;
  hasLiveClock?: boolean;
}) {
  const [openPinId, setOpenPinId] = useState<string | null>(null);
  const nowPct = (minuteOfDay / (24 * 60)) * 100;

  return (
    <div className="grid grid-cols-[74px_minmax(0,1fr)] sm:grid-cols-[88px_minmax(0,1fr)] items-center gap-2">
      <div className="flex items-center justify-between gap-1 min-w-0">
        <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase truncate">
          {label}
        </span>
        {pins.length > 0 ? (
          <span className="font-mono text-[11px] text-muted-foreground tabular-nums shrink-0">
            {pins.length}
          </span>
        ) : null}
      </div>

      <div className="relative h-7 rounded-lg border border-border/80 bg-background/90">
        {MINOR_HOURS.map((h) => {
          if (h === 0 || h === 24) return null;
          const major = h % 3 === 0;
          return (
            <div
              key={h}
              className={cn(
                "pointer-events-none absolute inset-y-0 w-px",
                major ? "bg-foreground/15" : "bg-foreground/5",
              )}
              style={{ left: `${hourPct(h)}%` }}
            />
          );
        })}

        {hasLiveClock ? (
          <div
            className="pointer-events-none absolute inset-y-0 z-10 w-0.5 bg-primary"
            style={{ left: `calc(${nowPct}% - 0.5px)` }}
          />
        ) : null}

        {pins.map((pin) => {
          const isHigh = pin.highestImpact === "high";
          const isOpen = openPinId === pin.id;
          const alignRight = pin.leftPct > 72;
          const alignLeft = pin.leftPct < 20;

          return (
            <div
              key={pin.id}
              className="absolute inset-y-0 z-20 flex items-center"
              style={{ left: `${pin.leftPct}%`, transform: "translateX(-50%)" }}
              onMouseEnter={() => setOpenPinId(pin.id)}
              onMouseLeave={() =>
                setOpenPinId((curr) => (curr === pin.id ? null : curr))
              }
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
                  "h-5 px-1.5 py-0 text-[11px] font-mono font-bold leading-none",
                  isHigh
                    ? "border-bear/60 bg-bear/20 text-bear hover:not-disabled:bg-bear/30 hover:not-disabled:text-bear"
                    : "border-warn/60 bg-warn/20 text-warn hover:not-disabled:bg-warn/30 hover:not-disabled:text-warn",
                )}
              >
                {pin.events.length > 1
                  ? pin.events.length
                  : pin.events[0]?.currency}
              </Button>

              {isOpen ? (
                <div
                  className={cn(
                    "absolute bottom-7 z-40 w-64 rounded-lg border border-border bg-popover p-2 text-[11px] text-popover-foreground",
                    alignRight
                      ? "right-0"
                      : alignLeft
                        ? "left-0"
                        : "left-1/2 -translate-x-1/2",
                  )}
                >
                  <div className="space-y-1.5">
                    {pin.events.map((ev, idx) => {
                      const tp = formatEventTimeShortPair(ev.at);
                      return (
                        <div
                          key={`${ev.currency}-${ev.title}-${idx}`}
                          className="flex flex-col gap-0.5 border-b border-border/40 pb-1 last:border-b-0 last:pb-0"
                        >
                          <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                            <span className="font-semibold text-primary">
                              {tp.utc7} {LABEL_UTC7}
                            </span>
                            <span
                              className={cn(
                                "rounded px-1 py-0 text-[11px] font-bold uppercase",
                                ev.impact === "high"
                                  ? "bg-bear/15 text-bear"
                                  : "bg-warn/15 text-warn",
                              )}
                            >
                              {ev.currency}
                            </span>
                          </div>
                          <div className="text-[13px] font-medium leading-snug text-foreground">
                            {ev.title}
                          </div>
                        </div>
                      );
                    })}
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

/**
 * Shared hour ruler under session tracks.
 * Major labels every 3h; minor ticks every 1h; second row = UTC+7.
 */
function HourAxis() {
  return (
    <div className="grid grid-cols-[74px_minmax(0,1fr)] sm:grid-cols-[88px_minmax(0,1fr)] items-start gap-2 select-none pt-0.5">
      <div className="flex flex-col gap-0.5 font-mono text-[11px] uppercase leading-tight">
        <span className="font-semibold text-muted-foreground">{LABEL_UTC}</span>
        <span className="font-semibold text-primary">{LABEL_UTC7}</span>
      </div>

      <div>
        <div className="relative h-2 border-t border-border/60">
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
                    major ? "h-2 bg-foreground/45" : "h-1 bg-foreground/20",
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
                "absolute font-mono text-[11px] font-semibold tabular-nums leading-none",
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
                className="absolute font-mono text-[11px] font-medium tabular-nums leading-none text-primary"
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
  "Asian Range": "ASIA",
  "London Open": "LDN",
  "NY AM": "NY AM",
  "London Close": "LDN C",
  "NY Lunch": "LCH",
  "NY PM": "NY PM",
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
  windows,
  minuteOfDay,
  inspectedMinute,
  kind,
  isClosed,
  baseDate,
  showNeedleBadge = true,
  hasLiveClock = true,
}: {
  label: string;
  windows: SessionWindow[];
  minuteOfDay: number;
  inspectedMinute?: number | null;
  kind: "session" | "killzone" | "macro";
  isClosed?: boolean;
  baseDate: Date;
  showNeedleBadge?: boolean;
  hasLiveClock?: boolean;
}) {
  const nowPct = (minuteOfDay / (24 * 60)) * 100;
  const nowH = Math.floor(minuteOfDay / 60);
  const nowM = minuteOfDay % 60;
  const needleTranslate =
    nowPct < 8 ? "translate-x-0" : nowPct > 92 ? "-translate-x-full" : "-translate-x-1/2";
  const inspectPct =
    inspectedMinute != null ? (inspectedMinute / (24 * 60)) * 100 : null;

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
    <div
      className={cn(
        "grid grid-cols-[74px_minmax(0,1fr)] sm:grid-cols-[88px_minmax(0,1fr)] items-center gap-2",
        showNeedleBadge && hasLiveClock && "pt-2.5",
      )}
    >
      <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase truncate">
        {label}
      </span>

      <div
        className={cn(
          "relative rounded-lg border border-border/80 bg-background/90 transition-all",
          kind === "macro"
            ? "h-5 xl:h-6"
            : twoLanes
              ? "h-12 xl:h-14"
              : "h-7 xl:h-8",
        )}
      >
        {MINOR_HOURS.map((h) => {
          if (h === 0 || h === 24) return null;
          const major = h % 3 === 0;
          return (
            <div
              key={h}
              className={cn(
                "pointer-events-none absolute inset-y-0 w-px",
                major ? "bg-foreground/15" : "bg-foreground/5",
              )}
              style={{ left: `${hourPct(h)}%` }}
            />
          );
        })}

        {packedSegments.map(({ key, seg, cleanName, shortName, tooltip, lane, isActive }) => (
          <div
            key={key}
            title={tooltip}
            className={cn(
              "absolute rounded-sm transition-all flex items-center justify-center px-1 overflow-hidden",
              twoLanes
                ? lane === 0
                  ? "top-1 bottom-[calc(50%+1px)]"
                  : "top-[calc(50%+1px)] bottom-1"
                : "top-1 bottom-1",
              kind === "macro"
                ? isActive
                  ? MACRO_ACTIVE_COLOR
                  : MACRO_INACTIVE_COLOR
                : isActive
                  ? "border border-primary/60 bg-primary/20 text-primary font-semibold"
                  : "border border-border/70 bg-muted/35 text-muted-foreground",
              isClosed && "opacity-35 grayscale",
            )}
            style={{
              left: `${seg.leftPct}%`,
              width: `${Math.max(seg.widthPct, kind === "macro" ? 0.8 : 0.4)}%`,
            }}
          >
            {kind === "macro" ? null : (
              <>
                {seg.widthPct >= 7 ? (
                  <span className="sm:hidden truncate text-[11px] font-mono font-bold uppercase select-none leading-none">
                    {shortName}
                  </span>
                ) : null}
                {seg.widthPct >= 6 ? (
                  <span className="hidden sm:inline truncate text-[11px] font-mono font-semibold uppercase select-none leading-none">
                    {seg.widthPct >= 12 ? cleanName : shortName}
                  </span>
                ) : null}
              </>
            )}
          </div>
        ))}

        {/* Scrubber Crosshair */}
        {inspectPct != null ? (
          <div
            className="pointer-events-none absolute inset-y-0 z-10 w-px border-l border-dashed border-info"
            style={{ left: `${inspectPct}%` }}
          />
        ) : null}

        {/* Precision Now Needle (flat hairline) */}
        {hasLiveClock ? (
          <>
            <div
              className="pointer-events-none absolute inset-y-0 z-20 w-0.5 bg-primary"
              style={{ left: `calc(${nowPct}% - 0.5px)` }}
            />
            {showNeedleBadge ? (
              <div
                className={cn(
                  "pointer-events-none absolute -top-2.5 z-20 rounded border border-primary/50 bg-primary px-1.5 py-0.5 text-[11px] font-mono font-bold leading-none text-primary-foreground",
                  needleTranslate,
                )}
                style={{ left: `${nowPct}%` }}
              >
                {pad2(nowH)}:{pad2(nowM)}
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}

function LiquidityProfileStrip({
  minuteOfDay,
  inspectedMinute,
  isClosed,
  isVi,
}: {
  minuteOfDay: number;
  inspectedMinute?: number | null;
  isClosed: boolean;
  isVi: boolean;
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
  const nowX = (minuteOfDay / 1440) * W;
  const nowV = sessionLiquidityAtMinute(activeMin);
  const nowY = H - 4 - sessionLiquidityAtMinute(minuteOfDay) * (H - 12);
  const nowPct = (minuteOfDay / 1440) * 100;
  const inspectPct =
    inspectedMinute != null ? (inspectedMinute / 1440) * 100 : null;

  const regimeLabel = isClosed
    ? isVi
      ? "Nghỉ cuối tuần"
      : "Closed"
    : nowV >= 0.85
      ? isVi
        ? "Đỉnh thanh khoản (LDN–NY)"
        : "Peak Liquidity (LDN–NY)"
      : nowV >= 0.5
        ? isVi
          ? "Thanh khoản cao"
          : "High Liquidity"
        : isVi
          ? "Tích lũy biên độ"
          : "Range Accumulation";

  return (
    <div className="flex flex-col gap-1 shrink-0">
      <div className="flex items-center justify-between gap-2 text-[11px] shrink-0">
        <span className="font-semibold tracking-wider text-muted-foreground uppercase">
          {isVi ? "Mật độ thanh khoản 24h" : "24h Liquidity Profile"}
        </span>
        <span className="font-mono font-semibold text-primary tabular-nums">
          {regimeLabel} · {Math.round(nowV * 100)}%
        </span>
      </div>
      <div className="relative h-8 rounded-lg border border-border/70 bg-background/90 overflow-hidden">
        <div
          className="pointer-events-none absolute inset-y-0 bg-primary/[0.06] border-x border-primary/20"
          style={{ left: `${(13 / 24) * 100}%`, width: `${(3 / 24) * 100}%` }}
        />
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className={cn("h-full w-full", isClosed && "opacity-35 grayscale")}
          aria-hidden
        >
          <defs>
            <linearGradient id="liqGrad" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.34" />
              <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          <path d={areaPath} fill="url(#liqGrad)" />
          <path
            d={linePath}
            fill="none"
            stroke="var(--primary)"
            strokeWidth="1.5"
            strokeOpacity="0.85"
          />
          <circle
            cx={nowX}
            cy={nowY}
            r="3"
            fill="var(--primary)"
            stroke="var(--background)"
            strokeWidth="1.5"
          />
        </svg>
        {inspectPct != null ? (
          <div
            className="pointer-events-none absolute inset-y-0 w-px border-l border-dashed border-info"
            style={{ left: `${inspectPct}%` }}
          />
        ) : null}
        <div
          className="pointer-events-none absolute inset-y-0 w-px bg-primary/50"
          style={{ left: `${nowPct}%` }}
        />
        <span
          className="pointer-events-none absolute bottom-1 flex justify-center text-[11px] font-mono font-bold uppercase text-primary/90 tracking-wider whitespace-nowrap"
          style={{ left: `${(13 / 24) * 100}%`, width: `${(3 / 24) * 100}%` }}
        >
          {isVi ? "ĐỈNH 70%" : "PEAK 70%"}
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

  return (
    <div className={cn("flex flex-col gap-1 lg:flex-1 lg:min-h-0 lg:justify-between", className)}>
      {showLiquidityCurve ? (
        <LiquidityProfileStrip
          minuteOfDay={minuteOfDay}
          inspectedMinute={inspectedMinute}
          isClosed={isClosed}
          isVi={isVi}
        />
      ) : null}

      <Track
        label={t.sessions.timelineSessions}
        windows={FOREX_SESSIONS}
        minuteOfDay={minuteOfDay}
        inspectedMinute={inspectedMinute}
        kind="session"
        isClosed={isClosed}
        baseDate={resolvedBaseDate}
        hasLiveClock={hasLiveClock}
      />
      <Track
        label={t.sessions.timelineKillzones}
        windows={ICT_KILLZONES}
        minuteOfDay={minuteOfDay}
        inspectedMinute={inspectedMinute}
        kind="killzone"
        isClosed={isClosed}
        baseDate={resolvedBaseDate}
        showNeedleBadge={false}
        hasLiveClock={hasLiveClock}
      />
      <Track
        label={t.sessions.macroTrack}
        windows={ICT_MACROS}
        minuteOfDay={minuteOfDay}
        inspectedMinute={inspectedMinute}
        kind="macro"
        isClosed={isClosed}
        baseDate={resolvedBaseDate}
        showNeedleBadge={false}
        hasLiveClock={hasLiveClock}
      />
      <NewsLane
        label={isVi ? "Tin" : "News"}
        pins={resolvedPins}
        minuteOfDay={minuteOfDay}
        hasLiveClock={hasLiveClock}
      />

      <HourAxis />

      {/* 24h Scrubber */}
      {onInspectMinute ? (
        <div className="space-y-1 rounded-lg border border-border/70 bg-background/70 px-2.5 py-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              {t.sessions.timeScrubber}
            </span>
            <div className="flex items-center gap-2">
              {inspectedMinute != null ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onInspectMinute(null)}
                  className="h-auto gap-1 rounded border-info/40 bg-info/10 px-2 py-0.5 text-[11px] font-semibold text-info hover:not-disabled:bg-info/20 hover:not-disabled:text-info"
                >
                  <RotateCcwIcon className="size-3" />
                  {t.sessions.resetToLive}
                </Button>
              ) : (
                <span className="text-[11px] text-muted-foreground/75">
                  {isVi
                    ? "Kéo hoặc bấm ←/→ để xem mốc giờ"
                    : "Drag or use ←/→ to inspect any UTC time"}
                </span>
              )}
            </div>
          </div>
          <RangeMeter
            min={0}
            max={1439}
            step={15}
            ticks={49}
            value={inspectedMinute ?? minuteOfDay}
            marker={minuteOfDay}
            color="info"
            label={t.sessions.timeScrubber}
            formatValue={(v) => `${minToHhMm(v)} UTC`}
            onValueChange={(v) => onInspectMinute(v)}
            className={
              inspectedMinute != null
                ? "pt-5 pb-1 [&_[data-tag]]:h-5 [&_[data-tag]]:px-2 [&_[data-tag]]:text-[11px] [&_[data-tag]]:shadow-none [&>div[aria-hidden]]:h-4"
                : "pt-1 pb-1 [&_[data-tag]]:hidden [&>div[aria-hidden]]:h-5"
            }
          />

          {snapshot ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border/50 pt-1 text-[11px]">
              <span className="font-mono font-bold text-info tabular-nums">
                {snapshot.utc7Label} {LABEL_UTC7} · {snapshot.utcLabel} {LABEL_UTC} ·{" "}
                {snapshot.etLabel} ET
              </span>
              <span className="text-muted-foreground">
                {snapshot.activeSessions.length
                  ? snapshot.activeSessions.join(" + ")
                  : t.sessions.offHours}
              </span>
              {snapshot.activeKillzones.length ? (
                <span className="rounded border border-primary/40 bg-primary/10 px-1.5 py-0 font-mono text-[11px] text-primary">
                  {snapshot.activeKillzones.join(", ")}
                </span>
              ) : null}
              {snapshot.activeMacros.length ? (
                <span className="rounded border border-info/40 bg-info/10 px-1.5 py-0 font-mono text-[11px] text-info">
                  {snapshot.activeMacros.join(", ")}
                </span>
              ) : null}
              {snapshot.activeSilverBullets.length ? (
                <span className="rounded border border-primary/40 bg-primary/10 px-1.5 py-0 font-mono text-[11px] text-primary">
                  {snapshot.activeSilverBullets.join(", ")}
                </span>
              ) : null}
              <span className="font-mono text-foreground/90">
                Liq {snapshot.liquidityPct}%
              </span>
              {snapshot.nearbyNews.length ? (
                <span className="rounded border border-bear/40 bg-bear/10 px-1.5 py-0 font-mono text-[11px] text-bear">
                  {t.sessions.nearbyNews}:{" "}
                  {snapshot.nearbyNews
                    .map((n) => `${n.currency} ${n.title}`)
                    .join(" · ")}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
