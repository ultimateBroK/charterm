"use client";

import { useMemo, useRef, useState } from "react";
import { AlertTriangleIcon, MinusIcon, PlusIcon, RotateCcwIcon } from "lucide-react";

import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import {
  FROSTED_PANEL_CHROME,
  FROSTED_POPOVER_SURFACE,
  FROSTED_TOOLTIP_SURFACE,
} from "@/components/panelui/frosted-surface";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/panelui/popover";
import { Slider } from "@/components/panelui/slider";
import {
  buildTimelineNewsPins,
  computeNewsSurprise,
  inspectMinuteSnapshot,
  sessionLiquidityAtMinute,
  type MinuteSnapshot,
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
import { formatEventTimeShortPair, groupByDateAndTime, LABEL_UTC7 } from "@/lib/time/display";
import { cn } from "@/lib/utils";

const MAJOR_HOURS = [0, 3, 6, 9, 12, 15, 18, 21, 24] as const;
const MINOR_HOURS = Array.from({ length: 25 }, (_, i) => i);
const GRID_CROSS_HOURS = [3, 6, 9, 12, 15, 18, 21] as const;
const GRID_CROSS_LEVELS = [25, 50, 75] as const;
const LEFT_GUTTER_W_PX = 96;
const RIGHT_SCALE_W_PX = 48;

function hourPct(h: number): number {
  return (h / 24) * 100;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function tickTransform(h: number): string {
  if (h === 0) return "translateX(0)";
  if (h === 24) return "translateX(-100%)";
  return "translateX(-50%)";
}

function clampMinute(m: number): number {
  return Math.max(0, Math.min(1439, Math.round(m)));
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

function FloatingCanvasHud({
  snapshot,
  isPinned,
  isHovering,
  isClosed,
  isVi,
  offHoursLabel,
  nearbyNewsLabel,
}: {
  snapshot: MinuteSnapshot;
  isPinned: boolean;
  isHovering: boolean;
  isClosed: boolean;
  isVi: boolean;
  offHoursLabel: string;
  nearbyNewsLabel: string;
}) {
  const isInspecting = isPinned || isHovering;
  const activeTone = isPinned ? "text-info" : isInspecting ? "text-foreground" : "text-primary";
  const newsCount = snapshot.nearbyNews.length;
  const leadNews = snapshot.nearbyNews[0];

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className={cn(
        "h-[64px] sm:h-10 flex flex-col sm:flex-row sm:items-center justify-center sm:justify-between gap-1 sm:gap-3 border-b border-border/55 dark:border-white/[0.08] px-4 text-xs font-mono select-none shrink-0 overflow-hidden",
        FROSTED_PANEL_CHROME,
        isPinned && "border-b-info/45 bg-info/[0.06]",
      )}
    >
      <div className="flex items-center gap-x-2 min-w-0 w-full sm:w-auto sm:flex-1 overflow-hidden whitespace-nowrap">
        <span className={cn("inline-flex items-center gap-1.5 font-bold tabular-nums shrink-0", activeTone)}>
          <span
            className={cn(
              "size-2 rounded-full shrink-0",
              isPinned ? "bg-info" : isClosed ? "bg-warn" : "bg-primary",
            )}
          />
          <span className="text-primary font-bold">{snapshot.utc7Label}</span>
          <span className="text-muted-foreground/75 text-[11px] font-medium">
            {LABEL_UTC7}
          </span>
        </span>

        <span className="hidden md:inline text-border/80 shrink-0">|</span>

        <span className="font-sans text-xs font-semibold text-foreground truncate min-w-0">
          {isClosed && !isInspecting
            ? isVi
              ? "Đóng cửa cuối tuần"
              : "Market Closed"
            : snapshot.activeSessions.length > 0
              ? snapshot.activeSessions.join(" × ")
              : offHoursLabel}
        </span>

        {snapshot.activeKillzones.map((kz) => (
          <Badge
            key={kz}
            variant="success"
            size="sm"
            className="rounded-full font-mono font-semibold shrink-0"
          >
            {kz}
          </Badge>
        ))}

        {snapshot.activeMacros.map((m) => (
          <Badge
            key={m}
            variant="info"
            size="sm"
            className="rounded-full font-mono font-semibold shrink-0"
          >
            {shortMacroLabel(m)}
          </Badge>
        ))}

        {snapshot.activeSilverBullets.map((sb) => (
          <Badge
            key={sb}
            variant="outline"
            size="sm"
            className="hidden sm:inline-flex rounded-full border-primary/40 text-primary font-mono font-semibold shrink-0"
          >
            {sb.replace(" Silver Bullet", " SB")}
          </Badge>
        ))}

        <span className="tabular-nums text-xs text-muted-foreground shrink-0">
          Liq{" "}
          <span className={cn("font-bold", isClosed ? "text-muted-foreground" : "text-foreground")}>
            {snapshot.liquidityPct}%
          </span>
        </span>
      </div>

      {/* Constant-height right slot prevents any layout jump when hovering hours with news */}
      <div className="shrink-0 h-6 flex items-center justify-start sm:justify-end w-full sm:w-auto">
        {newsCount > 0 && leadNews ? (
          <Popover>
            <PopoverTrigger
              render={
                <Button
                  variant="outline"
                  size="xs"
                  shape="pill"
                  className="h-6 max-w-full sm:max-w-[300px] gap-1.5 border-bear/45 bg-bear/10 px-2.5 text-xs font-semibold text-bear hover:not-disabled:bg-bear/18 hover:not-disabled:text-bear shrink-0"
                >
                  <AlertTriangleIcon className="size-3.5 shrink-0" />
                  <span className="truncate font-sans">
                    {nearbyNewsLabel}: {leadNews.currency} {leadNews.title}
                  </span>
                  {newsCount > 1 ? (
                    <Badge
                      variant="destructive"
                      size="sm"
                      className="rounded-full px-1.5 font-mono font-bold shrink-0"
                    >
                      +{newsCount - 1}
                    </Badge>
                  ) : null}
                </Button>
              }
            />
            <PopoverContent align="end" className="w-80 sm:w-96 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2 border-b border-border/50 pb-1.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-bear">
                  {nearbyNewsLabel}
                </span>
                <Badge variant="destructive" size="sm" className="rounded-full font-mono">
                  {newsCount}
                </Badge>
              </div>
              <ul className="max-h-64 space-y-1.5 overflow-y-auto scrollbar-thin pr-0.5">
                {snapshot.nearbyNews.map((n, idx) => {
                  const isHigh = n.impact === "high";
                  const pair = formatEventTimeShortPair(n.at);
                  const surprise = computeNewsSurprise(n.actual, n.forecast);
                  const hasMetrics = Boolean(
                    n.previous?.trim() || n.forecast?.trim() || n.actual?.trim(),
                  );
                  return (
                    <li
                      key={`${n.currency}-${n.title}-${idx}`}
                      className={cn(
                        "rounded-lg border px-2.5 py-2 text-xs space-y-1.5",
                        isHigh
                          ? "border-bear/35 bg-bear/[0.06]"
                          : "border-border/50 bg-background",
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2 min-w-0">
                          <Badge
                            variant={isHigh ? "destructive" : "warning"}
                            size="sm"
                            className="mt-0.5 rounded-md font-mono font-bold shrink-0"
                          >
                            {n.currency}
                          </Badge>
                          <span className="font-sans font-medium leading-snug text-foreground">
                            {n.title}
                          </span>
                        </div>
                        <span className="font-mono text-[10.5px] tabular-nums text-primary shrink-0">
                          {pair.utc7.replace(/^.*?,\s*/, "")}
                        </span>
                      </div>
                      {hasMetrics ? (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border/40 pt-1 font-mono text-[11px] tabular-nums text-muted-foreground">
                          <span>
                            Prev{" "}
                            <strong className="font-semibold text-foreground/85">
                              {n.previous?.trim() || "—"}
                            </strong>
                          </span>
                          <span>
                            Fcst{" "}
                            <strong className="font-semibold text-foreground/90">
                              {n.forecast?.trim() || "—"}
                            </strong>
                          </span>
                          <span>
                            Act{" "}
                            <strong
                              className={cn(
                                "font-bold",
                                surprise?.direction === "beat"
                                  ? "text-bull"
                                  : surprise?.direction === "miss"
                                    ? "text-bear"
                                    : "text-foreground",
                              )}
                            >
                              {n.actual?.trim() || "—"}
                            </strong>
                            {surprise ? (
                              <span
                                className={cn(
                                  "ml-1 rounded px-1 py-0 text-[10px] font-bold",
                                  surprise.direction === "beat"
                                    ? "bg-bull/15 text-bull"
                                    : surprise.direction === "miss"
                                      ? "bg-bear/15 text-bear"
                                      : "bg-muted text-muted-foreground",
                                )}
                              >
                                {surprise.formattedDelta}
                              </span>
                            ) : null}
                          </span>
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </PopoverContent>
          </Popover>
        ) : (
          <span
            aria-hidden
            className="inline-flex h-6 items-center gap-1.5 px-1 text-xs font-mono text-muted-foreground/75"
          >
            <span className="size-1.5 rounded-full bg-border/90" />
            <span>{isVi ? "±15m yên ắng" : "±15m clear"}</span>
          </span>
        )}
      </div>
    </div>
  );
}

function LiquidityCurveCanvas({
  minuteOfDay,
  activeMinute,
  isInspecting,
  isClosed,
  isVi,
  hasLiveClock,
}: {
  minuteOfDay: number;
  activeMinute: number;
  isInspecting: boolean;
  isClosed: boolean;
  isVi: boolean;
  hasLiveClock: boolean;
}) {
  const { linePath, areaPath, W, H, maxPct } = useMemo(() => {
    const width = 480;
    const height = 100;
    const steps = 144; // 10-minute resolution for smooth institutional density profile
    const pts: Array<{ x: number; y: number; v: number }> = [];
    let peak = 0;

    for (let i = 0; i <= steps; i++) {
      const m = Math.min(1439, i * 10);
      const v = sessionLiquidityAtMinute(m);
      if (v > peak) peak = v;
      const x = (i / steps) * width;
      const y = height - 6 - v * (height - 18);
      pts.push({ x, y, v });
    }

    let d = `M ${pts[0]!.x.toFixed(2)} ${pts[0]!.y.toFixed(2)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i]!;
      const p1 = pts[i + 1]!;
      const cx = ((p0.x + p1.x) / 2).toFixed(2);
      d += ` C ${cx} ${p0.y.toFixed(2)}, ${cx} ${p1.y.toFixed(2)}, ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
    }
    return {
      linePath: d,
      areaPath: `${d} L ${width} ${height} L 0 ${height} Z`,
      W: width,
      H: height,
      maxPct: Math.round(peak * 100),
    };
  }, []);

  const liveV = sessionLiquidityAtMinute(minuteOfDay);
  const activeV = sessionLiquidityAtMinute(activeMinute);
  const livePctX = (minuteOfDay / 1440) * 100;
  const activePctX = (activeMinute / 1440) * 100;
  // Match SVG y mapping: bottom margin 6px out of 100 -> 6%, top margin 12px -> 82% span
  const liveBottomPct = 6 + liveV * 82;
  const activeBottomPct = 6 + activeV * 82;

  return (
    <div className="relative flex-1 min-w-0 overflow-hidden">
      {/* Horizontal reference hairlines (25% / 50% / 75%) */}
      {GRID_CROSS_LEVELS.map((lvl) => (
        <div
          key={lvl}
          className={cn(
            "pointer-events-none absolute inset-x-0 border-t",
            lvl === 50
              ? "border-dashed border-foreground/[0.06]"
              : "border-foreground/[0.035]",
          )}
          style={{ bottom: `${6 + (lvl / 100) * 82}%` }}
        />
      ))}

      {/* Aurora-style intersection '+' grid crosses */}
      <div className="pointer-events-none absolute inset-0">
        {GRID_CROSS_HOURS.map((h) =>
          GRID_CROSS_LEVELS.map((lvl) => (
            <span
              key={`cross-${h}-${lvl}`}
              aria-hidden
              className="absolute -translate-x-1/2 translate-y-1/2"
              style={{
                left: `${hourPct(h)}%`,
                bottom: `${6 + (lvl / 100) * 82}%`,
              }}
            >
              <span className="block h-[5px] w-px bg-foreground/[0.11] mx-auto" />
              <span className="block w-[5px] h-px bg-foreground/[0.11] -mt-[3px]" />
            </span>
          )),
        )}
      </div>

      {/* Smooth Aurora liquidity curve */}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="h-full w-full block"
        aria-hidden
      >
        <defs>
          <linearGradient id="ictLiqFill" x1="0" x2="0" y1="0" y2="1">
            <stop
              offset="0%"
              stopColor="var(--primary)"
              stopOpacity={isClosed ? "0.08" : "0.24"}
            />
            <stop
              offset="65%"
              stopColor="var(--primary)"
              stopOpacity={isClosed ? "0.02" : "0.06"}
            />
            <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill="url(#ictLiqFill)" />
        <path
          d={linePath}
          fill="none"
          stroke={isClosed ? "var(--muted-foreground)" : "var(--primary)"}
          strokeWidth={isClosed ? "1.35" : "1.85"}
          strokeDasharray={isClosed ? "5 4" : undefined}
          strokeOpacity={isClosed ? "0.5" : "0.92"}
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      {/* Peak corridor caption anchored cleanly at top of 13-16 UTC zone */}
      <div
        className="pointer-events-none absolute top-1.5 flex justify-center whitespace-nowrap"
        style={{ left: `${(13 / 24) * 100}%`, width: `${(3 / 24) * 100}%` }}
      >
        <span className="rounded-md border border-primary/30 bg-primary/[0.1] px-2 py-0.5 font-mono text-[11px] font-medium text-primary">
          <span className="sm:hidden">{isVi ? "Đỉnh" : "Peak"}</span>
          <span className="hidden sm:inline">
            {isVi ? "Đỉnh " : "Peak "}
            <span className="tabular-nums">{maxPct}%</span>
          </span>
        </span>
      </div>

      {/* Horizontal dashed reference line from live/active point to right Y-axis badge */}
      {hasLiveClock ? (
        <div
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-x-0 border-t border-dashed",
            isInspecting
              ? "border-info/45"
              : isClosed
                ? "border-muted-foreground/30"
                : "border-primary/45",
          )}
          style={{
            bottom: `${isInspecting ? activeBottomPct : liveBottomPct}%`,
          }}
        />
      ) : null}

      {/* Live dot on curve */}
      {hasLiveClock ? (
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute z-20 size-2 -translate-x-1/2 translate-y-1/2 rounded-full border-[1.5px] border-background",
            isClosed ? "bg-muted-foreground/80" : "bg-primary",
          )}
          style={{ left: `${livePctX}%`, bottom: `${liveBottomPct}%` }}
        />
      ) : null}

      {/* Inspected dot on curve */}
      {isInspecting ? (
        <span
          aria-hidden
          className="pointer-events-none absolute z-20 size-2 -translate-x-1/2 translate-y-1/2 rounded-full border-[1.5px] border-background bg-info"
          style={{ left: `${activePctX}%`, bottom: `${activeBottomPct}%` }}
        />
      ) : null}
    </div>
  );
}

function RibbonLane({
  label,
  shortLabel,
  windows,
  kind,
  isClosed,
  baseDate,
}: {
  label: string;
  shortLabel?: string;
  windows: SessionWindow[];
  kind: "session" | "killzone";
  isClosed?: boolean;
  baseDate: Date;
}) {
  const packedSegments = useMemo(() => {
    const items = windows.flatMap((w) => {
      const utcWin = toUtcClockWindow(w, baseDate);
      const cleanName = w.label
        .replace(" Killzone", "")
        .replace(" Session", "");
      const shortName = MOBILE_SHORT_LABELS[cleanName] ?? cleanName.slice(0, 4);
      const isActive = !isClosed && isInWindow(windowMinuteOfDay(baseDate, w), w);
      const tooltip =
        w.tz === "America/New_York"
          ? `${w.label} (${minToHhMm(shiftMin(utcWin.startMin, 7))}–${minToHhMm(shiftMin(utcWin.endMin, 7))} ${LABEL_UTC7})`
          : `${w.label} (${minToHhMm(shiftMin(w.startMin, 7))}–${minToHhMm(shiftMin(w.endMin, 7))} ${LABEL_UTC7})`;
      return windowSegmentsOnUtcMap(w, baseDate).map((seg, i) => ({
        key: `${w.id}-${i}`,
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
      if (item.seg.leftPct < laneEnd[0] - 0.2) {
        lane = 1;
      }
      laneEnd[lane] = Math.max(laneEnd[lane], item.rightPct);
      return { ...item, lane };
    });
  }, [windows, baseDate, isClosed]);

  const twoLanes = packedSegments.some((item) => item.lane === 1);

  return (
    <div
      className={cn(
        "flex border-b border-border/45 shrink-0",
        twoLanes ? "h-12 sm:h-[52px]" : "h-7 sm:h-8",
      )}
    >
      <div
        className="w-(--tl-left) shrink-0 border-r border-border/50 dark:border-white/[0.08] bg-transparent flex items-center px-1.5 sm:px-3 select-none"
      >
        <span className="font-mono text-[11px] font-medium text-muted-foreground whitespace-nowrap">
          {shortLabel ? (
            <>
              <span className="sm:hidden">{shortLabel}</span>
              <span className="hidden sm:inline">{label}</span>
            </>
          ) : (
            label
          )}
        </span>
      </div>

      <div data-timeline-track="true" className="relative flex-1 min-w-0">

      {packedSegments.map(({ key, seg, cleanName, shortName, tooltip, lane, isActive }) => {
        const lanePosClass = twoLanes
          ? lane === 0
            ? "top-1 bottom-[calc(50%+1.5px)]"
            : "top-[calc(50%+1.5px)] bottom-1"
          : "top-1 bottom-1";

        if (kind === "session") {
          return (
            <div
              key={key}
              title={tooltip}
              className={cn(
                "absolute flex items-center px-2 overflow-hidden transition-colors",
                lanePosClass,
                "border-t-2 rounded-md",
                isActive
                  ? "border-t-primary bg-primary/[0.11] text-primary font-semibold"
                  : "border-t-foreground/25 bg-foreground/[0.03] text-muted-foreground/85",
                isClosed && "opacity-60",
              )}
              style={{
                left: `${seg.leftPct}%`,
                width: `${Math.max(seg.widthPct, 0.4)}%`,
              }}
            >
              {seg.widthPct >= 6 ? (
                <span className="truncate font-mono text-[10.5px] sm:text-[11px] select-none leading-none">
                  <span className="sm:hidden">{shortName}</span>
                  <span className="hidden sm:inline">
                    {seg.widthPct >= 11 ? cleanName : shortName}
                  </span>
                </span>
              ) : null}
            </div>
          );
        }

        return (
          <div
            key={key}
            title={tooltip}
            className={cn(
              "absolute flex items-center justify-center overflow-hidden transition-colors",
              seg.widthPct < 6 ? "px-0.5 sm:px-1.5" : "px-1.5",
              lanePosClass,
              "rounded-md border",
              isActive
                ? "border-primary/70 bg-primary/18 text-primary font-semibold"
                : "border-border/55 bg-foreground/[0.035] text-muted-foreground",
              isClosed && "opacity-60",
            )}
            style={{
              left: `${seg.leftPct}%`,
              width: `${Math.max(seg.widthPct, 0.4)}%`,
            }}
          >
            {seg.widthPct >= 3.5 ? (
              <span className="truncate font-mono text-[10px] sm:text-[11px] select-none leading-none">
                <span className="sm:hidden">
                  {seg.widthPct >= 6 ? shortName : shortName.slice(0, 1)}
                </span>
                <span className="hidden sm:inline">
                  {seg.widthPct >= 11 ? cleanName : shortName}
                </span>
              </span>
            ) : null}
          </div>
        );
      })}
      </div>
    </div>
  );
}

function MacroTicksLane({
  windows,
  isClosed,
  baseDate,
}: {
  windows: SessionWindow[];
  isClosed?: boolean;
  baseDate: Date;
}) {
  const [hoveredMacroKey, setHoveredMacroKey] = useState<string | null>(null);

  const items = useMemo(() => {
    const raw = windows.flatMap((w) => {
      const utcWin = toUtcClockWindow(w, baseDate);
      const shortName = shortMacroLabel(w.label);
      const cleanLabel = w.label.replace(/\s*\(.*?\)$/, "");
      const utc7Range = `${minToHhMm(shiftMin(utcWin.startMin, 7))}–${minToHhMm(shiftMin(utcWin.endMin, 7))}`;
      const isActive = !isClosed && isInWindow(windowMinuteOfDay(baseDate, w), w);
      const tooltip = `${cleanLabel} · ${utc7Range} ${LABEL_UTC7}`;
      return windowSegmentsOnUtcMap(w, baseDate).map((seg, i) => ({
        key: `${w.id}-${i}`,
        centerPct: seg.leftPct + seg.widthPct / 2,
        shortName,
        cleanLabel,
        utc7Range,
        tooltip,
        isActive,
      }));
    });
    raw.sort((a, b) => a.centerPct - b.centerPct);
    const laneLast = [-100, -100];
    return raw.map((item) => {
      let lane = 0;
      if (item.centerPct - laneLast[0]! < 10.5) {
        lane = 1;
      }
      laneLast[lane] = item.centerPct;
      return { ...item, lane };
    });
  }, [windows, baseDate, isClosed]);

  const twoLanes = items.some((item) => item.lane === 1);

  return (
    <div
      className={cn(
        "flex border-b border-border/45 shrink-0",
        twoLanes ? "h-8 sm:h-11" : "h-7 sm:h-8",
      )}
    >
      <div
        className="w-(--tl-left) shrink-0 border-r border-border/50 dark:border-white/[0.08] bg-transparent flex items-center px-1.5 sm:px-3 select-none"
      >
        <span className="font-mono text-[11px] font-medium text-muted-foreground whitespace-nowrap">
          <span className="sm:hidden">Mac</span>
          <span className="hidden sm:inline">Macros</span>
        </span>
      </div>

      <div className="relative flex-1 min-w-0">

      {items.map(({ key, centerPct, shortName, cleanLabel, utc7Range, tooltip, isActive, lane }) => {
        const alignRight = centerPct > 68;
        const alignLeft = centerPct < 32;
        return (
          <div
            key={key}
            className={cn(
              "absolute z-20 flex items-center",
              twoLanes
                ? lane === 0
                  ? "inset-y-0 sm:inset-y-auto sm:top-0.5 sm:h-4.5"
                  : "inset-y-0 sm:inset-y-auto sm:bottom-0.5 sm:h-4.5"
                : "inset-y-0",
            )}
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
              aria-label={tooltip}
              className={cn(
                "inline-flex items-center gap-1 rounded-md px-1 py-0.5 font-mono text-[10.5px] font-medium leading-none transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-info",
                isActive
                  ? "text-info"
                  : "text-info/85 hover:text-info",
                isClosed && "opacity-60",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "size-1.5 rotate-45 rounded-[1px] border transition-colors shrink-0",
                  isActive
                    ? "border-info bg-info"
                    : "border-info/75 bg-info/35",
                )}
              />
              <span className="hidden md:inline tracking-tight whitespace-nowrap">{shortName}</span>
            </button>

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
                <span className="font-semibold text-info">{cleanLabel}</span>
                <span className="text-muted-foreground"> · </span>
                <span className="font-semibold text-primary">{utc7Range}</span>
                <span className="text-muted-foreground"> {LABEL_UTC7}</span>
              </div>
            ) : null}
          </div>
        );
      })}
      </div>
    </div>
  );
}

function formatPinBadgeLabel(pin: TimelineNewsPin): string {
  const lead =
    pin.events.find((ev) => ev.impact === "high")?.currency ??
    pin.events[0]?.currency ??
    "NEWS";
  if (pin.events.length <= 1) return lead;
  const sameCurrency = pin.events.every((ev) => ev.currency === lead);
  return sameCurrency
    ? `${lead}×${pin.events.length}`
    : `${lead}+${pin.events.length - 1}`;
}

function NewsAxisStrip({ pins }: { pins: TimelineNewsPin[] }) {
  const [openPinId, setOpenPinId] = useState<string | null>(null);

  const { lanePins, laneCount } = useMemo(() => {
    const minGapPct = 15.5;
    const laneLastLeft = [-100, -100, -100];
    const packed = pins.map((pin) => {
      let chosen = -1;
      for (let laneIdx = 0; laneIdx < laneLastLeft.length; laneIdx++) {
        if (pin.leftPct - laneLastLeft[laneIdx]! >= minGapPct) {
          chosen = laneIdx;
          break;
        }
      }
      if (chosen < 0) {
        // Fallback to whichever lane ended earliest to minimize overlap
        chosen = 0;
        for (let laneIdx = 1; laneIdx < laneLastLeft.length; laneIdx++) {
          if (laneLastLeft[laneIdx]! < laneLastLeft[chosen]!) {
            chosen = laneIdx;
          }
        }
      }
      laneLastLeft[chosen] = pin.leftPct;
      return { pin, lane: chosen };
    });
    const maxLane = packed.reduce((max, item) => Math.max(max, item.lane), 0);
    return { lanePins: packed, laneCount: maxLane + 1 };
  }, [pins]);

  if (pins.length === 0) return null;

  return (
    <div
      className={cn(
        "flex border-b border-border/45 shrink-0",
        laneCount >= 3 ? "h-[72px]" : laneCount === 2 ? "h-12" : "h-7",
      )}
    >
      <div
        className="w-(--tl-left) shrink-0 border-r border-border/50 dark:border-white/[0.08] bg-transparent flex items-center px-1.5 sm:px-3 select-none"
      >
        <span className="font-mono text-[11px] font-medium text-muted-foreground whitespace-nowrap">
          News
        </span>
      </div>

      <div className="relative flex-1 min-w-0">

      {lanePins.map(({ pin, lane }) => {
        const isHigh = pin.highestImpact === "high";
        const isOpen = openPinId === pin.id;
        const alignRight = pin.leftPct > 68;
        const alignLeft = pin.leftPct < 26;
        const pinTransform =
          pin.leftPct < 10
            ? "translateX(0)"
            : pin.leftPct > 90
              ? "translateX(-100%)"
              : "translateX(-50%)";
        const lanePosClass =
          laneCount >= 3
            ? lane === 0
              ? "top-1 h-5"
              : lane === 1
                ? "top-1/2 -translate-y-1/2 h-5"
                : "bottom-1 h-5"
            : laneCount === 2
              ? lane === 0
                ? "top-1 h-5"
                : "bottom-1 h-5"
              : "inset-y-0";

        return (
          <div
            key={pin.id}
            className={cn(
              "absolute z-20 flex items-center",
              isOpen && "z-40",
              lanePosClass,
            )}
            style={{ left: `${pin.leftPct}%`, transform: pinTransform }}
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
              data-timeline-news-pill="true"
              onClick={() =>
                setOpenPinId((curr) => (curr === pin.id ? null : pin.id))
              }
              aria-label={`${pin.events[0]?.currency ?? ""} ${pin.events[0]?.title ?? "News"}`}
              className={cn(
                "h-5 gap-1 px-1.5 sm:px-2 py-0 text-[10px] sm:text-[10.5px] font-mono font-bold leading-none whitespace-nowrap",
                isHigh
                  ? "border-bear/65 bg-bear/20 text-bear hover:not-disabled:bg-bear/30 hover:not-disabled:text-bear"
                  : "border-warn/65 bg-warn/20 text-warn hover:not-disabled:bg-warn/30 hover:not-disabled:text-warn",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "size-1.5 rounded-full shrink-0",
                  isHigh ? "bg-bear" : "bg-warn",
                )}
              />
              <span>{formatPinBadgeLabel(pin)}</span>
            </Button>

            {isOpen ? (
              <div
                className={cn(
                  "absolute bottom-6 z-40 w-68 sm:w-80 rounded-xl p-2.5 text-[11px]",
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
                        className="space-y-1.5 border-b border-border/40 pb-2 last:border-b-0 last:pb-0"
                      >
                        <div className="flex items-center justify-between gap-2 font-mono text-[10.5px]">
                          <span className="text-muted-foreground">{g.date}</span>
                          <span className="font-semibold text-primary">
                            {slot.time} {LABEL_UTC7}
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {slot.items.map((ev, idx) => {
                            const hasMetrics = Boolean(
                              ev.previous?.trim() ||
                                ev.forecast?.trim() ||
                                ev.actual?.trim(),
                            );
                            const surprise = computeNewsSurprise(
                              ev.actual,
                              ev.forecast,
                            );
                            return (
                              <div
                                key={`${ev.currency}-${ev.title}-${idx}`}
                                className={cn(
                                  "rounded-lg border px-2 py-1.5 space-y-1",
                                  ev.impact === "high"
                                    ? "border-bear/35 bg-bear/[0.08]"
                                    : "border-border/45 bg-background/50",
                                )}
                              >
                                <div className="flex items-start gap-1.5">
                                  <span
                                    className={cn(
                                      "mt-0.5 rounded px-1 py-0 text-[10px] font-mono font-bold uppercase shrink-0",
                                      ev.impact === "high"
                                        ? "bg-bear/20 text-bear"
                                        : "bg-warn/20 text-warn",
                                    )}
                                  >
                                    {ev.currency}
                                  </span>
                                  <span className="text-[12px] font-medium leading-snug text-foreground">
                                    {ev.title}
                                  </span>
                                </div>
                                {hasMetrics ? (
                                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono text-[10.5px] tabular-nums text-muted-foreground">
                                    <span>
                                      P:{" "}
                                      <strong className="font-semibold text-foreground/80">
                                        {ev.previous?.trim() || "—"}
                                      </strong>
                                    </span>
                                    <span>
                                      F:{" "}
                                      <strong className="font-semibold text-foreground/90">
                                        {ev.forecast?.trim() || "—"}
                                      </strong>
                                    </span>
                                    <span>
                                      A:{" "}
                                      <strong
                                        className={cn(
                                          "font-bold",
                                          surprise?.direction === "beat"
                                            ? "text-bull"
                                            : surprise?.direction === "miss"
                                              ? "text-bear"
                                              : "text-foreground",
                                        )}
                                      >
                                        {ev.actual?.trim() || "—"}
                                      </strong>
                                      {surprise ? (
                                        <span className="ml-1 font-bold">
                                          ({surprise.formattedDelta})
                                        </span>
                                      ) : null}
                                    </span>
                                  </div>
                                ) : null}
                              </div>
                            );
                          })}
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

function HourAxis({
  liveMinute,
  activeMinute,
  isInspecting,
  isPinned,
  isClosed,
  hasLiveClock,
  hasRightScale = true,
}: {
  liveMinute: number;
  activeMinute: number;
  isInspecting: boolean;
  isPinned: boolean;
  isClosed: boolean;
  hasLiveClock: boolean;
  hasRightScale?: boolean;
}) {
  const activePct = (activeMinute / 1440) * 100;
  const badgeTransform =
    activePct < 6
      ? "translateX(0)"
      : activePct > 94
        ? "translateX(-100%)"
        : "translateX(-50%)";
  const livePct = (liveMinute / 1440) * 100;
  const liveTransform =
    livePct < 8 ? "translateX(0)" : livePct > 92 ? "translateX(-100%)" : "translateX(-50%)";

  return (
    <div className={cn("relative flex select-none shrink-0 border-t border-border/50 dark:border-white/[0.08]", FROSTED_PANEL_CHROME)}>
      <div
        className="w-(--tl-left) shrink-0 border-r border-border/50 flex items-center px-1.5 sm:px-3 font-mono text-[11px] leading-tight"
      >
        <span className="font-medium text-primary">{LABEL_UTC7}</span>
      </div>

      <div className="relative flex-1 min-w-0 py-1.5">
        {/* Docked X-axis Crosshair or Live Timestamp Badge (never overlaps Macros row) */}
        {isInspecting ? (
          <div
            className={cn(
              "pointer-events-none absolute top-2.5 z-30 rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold leading-none tabular-nums",
              isPinned
                ? "border border-info/60 bg-info text-info-foreground"
                : FROSTED_TOOLTIP_SURFACE,
            )}
            style={{ left: `${activePct}%`, transform: badgeTransform }}
          >
            {minToHhMm(shiftMin(activeMinute, 7))}
          </div>
        ) : hasLiveClock ? (
          <div
            className={cn(
              "pointer-events-none absolute top-2.5 z-30 rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold leading-none tabular-nums",
              isClosed
                ? "border border-border bg-muted text-muted-foreground"
                : "bg-primary text-primary-foreground",
            )}
            style={{ left: `${livePct}%`, transform: liveTransform }}
          >
            {minToHhMm(shiftMin(liveMinute, 7))}
          </div>
        ) : null}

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
                    major ? "h-1.5 bg-foreground/45" : "h-1 bg-foreground/18",
                  )}
                />
              </div>
            );
          })}
        </div>

        <div className="relative mt-1 h-4 w-full">
          {MAJOR_HOURS.map((h) => {
            const hourMin = h * 60;
            const badgeMin = isInspecting ? activeMinute : hasLiveClock ? liveMinute : -999;
            const dist = Math.min(Math.abs(hourMin - badgeMin), 1440 - Math.abs(hourMin - badgeMin));
            if (badgeMin >= 0 && dist < 110) return null;
            const local = h === 24 ? 7 : Math.floor(shiftMin(hourMin, 7) / 60);
            return (
              <span
                key={`v-${h}`}
                className="absolute font-mono text-[11px] sm:text-xs font-semibold tabular-nums leading-none text-primary"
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

      {/* Right Y-axis corner */}
      {hasRightScale ? (
        <div
          className="w-(--tl-right) shrink-0 border-l border-border/50"
        />
      ) : null}
    </div>
  );
}

function RightLiquidityScale({
  livePct,
  activePct,
  isInspecting,
  isPinned,
  isClosed,
  hasLiveClock,
}: {
  livePct: number;
  activePct: number;
  isInspecting: boolean;
  isPinned: boolean;
  isClosed: boolean;
  hasLiveClock: boolean;
}) {
  const shownPct = isInspecting ? activePct : livePct;
  const liveBottomPct = 6 + (livePct / 100) * 82;
  const activeBottomPct = 6 + (activePct / 100) * 82;

  return (
    <div
      className="w-(--tl-right) relative shrink-0 border-l border-border/50 dark:border-white/[0.08] bg-transparent select-none"
    >
      {GRID_CROSS_LEVELS.map((lvl) => {
        const overlapsBadge = hasLiveClock && Math.abs(shownPct - lvl) < 12;
        if (overlapsBadge) return null;
        return (
          <span
            key={lvl}
            className="pointer-events-none absolute right-2 translate-y-1/2 font-mono text-[10.5px] tabular-nums text-muted-foreground/75"
            style={{ bottom: `${6 + (lvl / 100) * 82}%` }}
          >
            {lvl}%
          </span>
        );
      })}

      {hasLiveClock ? (
        <span
          className={cn(
            "pointer-events-none absolute inset-x-1 translate-y-1/2 rounded-md px-1 py-0.5 text-center font-mono text-[10.5px] font-semibold tabular-nums leading-none",
            isInspecting
              ? isPinned
                ? "bg-info text-info-foreground"
                : FROSTED_TOOLTIP_SURFACE
              : isClosed
                ? "border border-border/70 bg-muted text-foreground/85"
                : "bg-primary text-primary-foreground",
          )}
          style={{
            bottom: `${isInspecting ? activeBottomPct : liveBottomPct}%`,
          }}
        >
          {shownPct}%
        </span>
      ) : null}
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
  isClosed: isClosedProp,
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
  isClosed?: boolean;
}) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const plotRef = useRef<HTMLDivElement | null>(null);
  const [hoverMinute, setHoverMinute] = useState<number | null>(null);

  const resolvedBaseDate = useMemo(() => baseDate ?? new Date(), [baseDate]);
  const isClosed = isClosedProp ?? isMarketClosed(resolvedBaseDate);

  const resolvedPins = useMemo(() => {
    if (newsPins) return newsPins;
    return buildTimelineNewsPins(todayEvents, resolvedBaseDate);
  }, [newsPins, todayEvents, resolvedBaseDate]);

  const isPinned = inspectedMinute != null;
  const isHovering = hoverMinute != null;
  const effectiveMinute = inspectedMinute ?? hoverMinute ?? minuteOfDay;

  const hudSnapshot = useMemo(
    () => inspectMinuteSnapshot(effectiveMinute, resolvedBaseDate, todayEvents),
    [effectiveMinute, resolvedBaseDate, todayEvents],
  );

  const nowPct = (minuteOfDay / 1440) * 100;
  const inspectPct = isPinned ? (inspectedMinute / 1440) * 100 : null;
  const hoverPct = isHovering ? (hoverMinute / 1440) * 100 : null;

  const liveLiqPct = Math.round(sessionLiquidityAtMinute(minuteOfDay) * 100);
  const activeLiqPct = Math.round(sessionLiquidityAtMinute(effectiveMinute) * 100);

  const resolveMinuteFromClientX = (clientX: number, snapStep: number): number | null => {
    const el = plotRef.current;
    if (!el) return null;
    const trackEl = el.querySelector<HTMLElement>('[data-timeline-track="true"]');
    let trackLeft: number;
    let trackW: number;
    if (trackEl) {
      const trackRect = trackEl.getBoundingClientRect();
      trackLeft = trackRect.left;
      trackW = trackRect.width;
    } else {
      const rect = el.getBoundingClientRect();
      const scaleW = showLiquidityCurve ? RIGHT_SCALE_W_PX : 0;
      trackLeft = rect.left + LEFT_GUTTER_W_PX;
      trackW = rect.width - LEFT_GUTTER_W_PX - scaleW;
    }
    const x = clientX - trackLeft;
    if (x < 0 || x > trackW || trackW <= 0) return null;
    const raw = Math.round(((x / trackW) * 1440) / snapStep) * snapStep;
    return clampMinute(raw);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch") return;
    const m = resolveMinuteFromClientX(e.clientX, 5);
    if (m != null) setHoverMinute(m);
    else setHoverMinute(null);
  };

  const handlePlotClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!onInspectMinute) return;
    const m = resolveMinuteFromClientX(e.clientX, 15);
    if (m == null) return;
    if (inspectedMinute === m) {
      onInspectMinute(null);
    } else {
      onInspectMinute(m);
    }
  };

  return (
    <div
      className={cn(
        "flex flex-col flex-1 min-h-0 bg-transparent [--tl-left:3.25rem] sm:[--tl-left:6rem] [--tl-right:2.375rem] sm:[--tl-right:3rem]",
        className,
      )}
    >
      {/* Docked Telemetry HUD Strip (never obscures the 100% liquidity curve or PEAK badge) */}
      <FloatingCanvasHud
        snapshot={hudSnapshot}
        isPinned={isPinned}
        isHovering={isHovering}
        isClosed={isClosed}
        isVi={isVi}
        offHoursLabel={t.sessions.offHours}
        nearbyNewsLabel={t.sessions.nearbyNews}
      />

      {/* Main Aurora-style 24H Plot + Docked Right Scale */}
      <div
        ref={plotRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={() => setHoverMinute(null)}
        onClick={handlePlotClick}
        className={cn(
          "relative flex flex-col flex-1 min-h-0 overflow-hidden",
          onInspectMinute && "cursor-crosshair",
        )}
      >

        {/* Continuous 24H Grid + Overlap Corridor + Laser + Crosshair (aligned to plot width) */}
        <div
          className="pointer-events-none absolute inset-y-0 z-10"
          style={{
            left: "var(--tl-left)",
            right: showLiquidityCurve ? "var(--tl-right)" : "0px",
          }}
        >
          {MINOR_HOURS.map((h) => {
            if (h === 0 || h === 24) return null;
            const major = h % 3 === 0;
            return (
              <div
                key={h}
                className={cn(
                  "absolute inset-y-0 w-px",
                  major ? "bg-foreground/[0.06]" : "bg-foreground/[0.025]",
                )}
                style={{ left: `${hourPct(h)}%` }}
              />
            );
          })}

          {/* LDN-NY Overlap Corridor (13:00-16:00 UTC) */}
          <div
            className="absolute inset-y-0 bg-primary/[0.045] border-x border-dashed border-primary/25"
            style={{ left: `${(13 / 24) * 100}%`, width: `${(3 / 24) * 100}%` }}
          />

          {/* Hover Crosshair */}
          {hoverPct != null && hoverMinute !== inspectedMinute ? (
            <div
              className="absolute inset-y-0 w-px border-l border-dashed border-foreground/35"
              style={{ left: `${hoverPct}%` }}
            />
          ) : null}

          {/* Pinned Crosshair */}
          {inspectPct != null ? (
            <div
              className="absolute inset-y-0 w-px border-l border-dashed border-info"
              style={{ left: `${inspectPct}%` }}
            />
          ) : null}

          {/* Live Meridian Line */}
          {hasLiveClock ? (
            <div
              className={cn(
                "absolute inset-y-0 w-[1.5px]",
                isClosed ? "bg-muted-foreground/50" : "bg-primary/85",
              )}
              style={{ left: `calc(${nowPct}% - 0.75px)` }}
            />
          ) : null}
        </div>

        {/* Row 1: Liquidity Curve + Docked Right Y-Axis Scale (guaranteed equal height) */}
        {showLiquidityCurve ? (
          <div className="flex flex-1 min-h-[96px] sm:min-h-[110px] border-b border-border/50">
            <div
              className="w-(--tl-left) shrink-0 border-r border-border/50 dark:border-white/[0.08] bg-transparent flex items-end px-1.5 sm:px-3 pb-2 select-none"
            >
              <span className="font-mono text-[11px] font-medium text-muted-foreground whitespace-nowrap">
                <span className="sm:hidden">Liq</span>
                <span className="hidden sm:inline">{isVi ? "Liq 24H" : "24H liq"}</span>
              </span>
            </div>
            <LiquidityCurveCanvas
              minuteOfDay={minuteOfDay}
              activeMinute={effectiveMinute}
              isInspecting={isPinned || isHovering}
              isClosed={isClosed}
              isVi={isVi}
              hasLiveClock={hasLiveClock}
            />
            <RightLiquidityScale
              livePct={liveLiqPct}
              activePct={activeLiqPct}
              isInspecting={isPinned || isHovering}
              isPinned={isPinned}
              isClosed={isClosed}
              hasLiveClock={hasLiveClock}
            />
          </div>
        ) : null}

        {/* Rows 2-5: Instrument Lanes + Right Gutter */}
        <div className="flex shrink-0">
          <div className="flex-1 min-w-0 flex flex-col">
            <RibbonLane
              label={isVi ? "Phiên" : "Sessions"}
              shortLabel={isVi ? "Phiên" : "Sess"}
              windows={FOREX_SESSIONS}
              kind="session"
              isClosed={isClosed}
              baseDate={resolvedBaseDate}
            />
            <RibbonLane
              label="Killzone"
              shortLabel="KZ"
              windows={ICT_KILLZONES}
              kind="killzone"
              isClosed={isClosed}
              baseDate={resolvedBaseDate}
            />
            <MacroTicksLane
              windows={ICT_MACROS}
              isClosed={isClosed}
              baseDate={resolvedBaseDate}
            />
            <NewsAxisStrip pins={resolvedPins} />
          </div>
          {showLiquidityCurve ? (
            <div
              aria-hidden
              className="w-(--tl-right) shrink-0 border-l border-border/50 dark:border-white/[0.08] bg-transparent"
            />
          ) : null}
        </div>
      </div>

      {/* Unified X-Axis */}
      <HourAxis
        liveMinute={minuteOfDay}
        activeMinute={effectiveMinute}
        isInspecting={isPinned || isHovering}
        isPinned={isPinned}
        isClosed={isClosed}
        hasLiveClock={hasLiveClock}
        hasRightScale={showLiquidityCurve}
      />

      {/* PanelUI Scrub Rail (keyboard ←/→ & touch precision) */}
      {onInspectMinute ? (
        <div className={cn("flex items-center gap-3 border-t border-border/50 dark:border-white/[0.08] px-4 py-2 shrink-0", FROSTED_PANEL_CHROME)}>
          <span className="hidden sm:inline text-xs font-medium text-muted-foreground shrink-0">
            {t.sessions.timeScrubber}
          </span>
          <Slider
            variant="line"
            size="md"
            color={isPinned ? "info" : "neutral"}
            min={0}
            max={1439}
            step={15}
            value={inspectedMinute ?? minuteOfDay}
            label={t.sessions.timeScrubber}
            format={(v) => `${minToHhMm(shiftMin(v, 7))} ${LABEL_UTC7}`}
            onValueChange={(v) => onInspectMinute(Array.isArray(v) ? (v[0] ?? 0) : v)}
            className="flex-1"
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
          {isPinned ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onInspectMinute(null)}
              className="gap-1.5 rounded-xl font-mono text-xs font-semibold text-info hover:text-info shrink-0"
            >
              <RotateCcwIcon className="size-3.5" />
              <span className="hidden sm:inline">{t.sessions.resetToLive}</span>
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
