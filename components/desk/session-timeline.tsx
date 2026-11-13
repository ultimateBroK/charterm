"use client";

import {
  FOREX_SESSIONS,
  ICT_KILLZONES,
  type SessionWindow,
} from "@/lib/forex/sessions/definitions";
import {
  minToHhMm,
  shiftMin,
  toUtcClockWindow,
  windowSegmentsOnUtcMap,
} from "@/lib/forex/sessions/window-math";
import { useI18n } from "@/lib/i18n";
import { LABEL_UTC, LABEL_UTC7 } from "@/lib/time/display";
import { cn } from "@/lib/utils";

const SESSION_COLORS: Record<string, string> = {
  sydney: "bg-info/35 border border-info/40 text-info",
  tokyo: "bg-warn/35 border border-warn/40 text-warn",
  london: "bg-primary/40 border border-primary/50 text-primary",
  new_york: "bg-bull/40 border border-bull/50 text-bull",
};

const KZ_COLOR = "bg-bear/35 border border-bear/50 text-bear";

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
 * Shared hour ruler under both session tracks.
 * Major labels every 3h; minor ticks every 1h; second row = UTC+7.
 */
function HourAxis() {
  return (
    <div className="select-none px-0.5">
      {/* ticks aligned to bar width */}
      <div className="relative h-2 border-t border-border/60 pt-0">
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
                  major
                    ? "h-2 bg-foreground/45"
                    : "h-1 bg-foreground/20",
                )}
              />
            </div>
          );
        })}
      </div>

      {/* UTC & UTC+7 dual rows */}
      <div className="mt-1 flex items-center gap-2">
        <span className="w-10 shrink-0 font-mono text-[9.5px] font-semibold text-muted-foreground uppercase">
          {LABEL_UTC}
        </span>
        <div className="relative h-3.5 flex-1">
          {MAJOR_HOURS.map((h) => (
            <span
              key={`u-${h}`}
              className={cn(
                "absolute font-mono text-[10.5px] font-semibold tabular-nums leading-none",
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
      </div>

      <div className="mt-0.5 flex items-center gap-2 border-t border-dashed border-primary/15 pt-1">
        <span className="w-10 shrink-0 font-mono text-[9.5px] font-semibold text-primary uppercase">
          {LABEL_UTC7}
        </span>
        <div className="relative h-3.5 flex-1">
          {MAJOR_HOURS.map((h) => {
            const local =
              h === 24 ? 7 : Math.floor(shiftMin(h * 60, 7) / 60);
            return (
              <span
                key={`v-${h}`}
                className="absolute font-mono text-[10px] font-medium tabular-nums leading-none text-primary"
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

import { isMarketClosed } from "@/lib/forex/holiday-utils";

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

function Track({
  label,
  windows,
  minuteOfDay,
  kind,
  isClosed,
}: {
  label: string;
  windows: SessionWindow[];
  minuteOfDay: number;
  kind: "session" | "killzone";
  isClosed?: boolean;
}) {
  const nowPct = (minuteOfDay / (24 * 60)) * 100;
  const nowH = Math.floor(minuteOfDay / 60);
  const nowM = minuteOfDay % 60;
  const needleTranslate =
    nowPct < 8 ? "translate-x-0" : nowPct > 92 ? "-translate-x-full" : "-translate-x-1/2";

  // Pack overlapping time segments into at most 2 clean non-colliding lanes
  const packedSegments = (() => {
    const items = windows.flatMap((w) => {
      const utcWin = toUtcClockWindow(w);
      const cleanName = w.label.replace(" Killzone", "").replace(" Session", "");
      const shortName = MOBILE_SHORT_LABELS[cleanName] ?? cleanName.slice(0, 4);
      const tooltip =
        w.tz === "America/New_York"
          ? `${w.label} (${minToHhMm(w.startMin)}–${minToHhMm(w.endMin)} ET · ${minToHhMm(utcWin.startMin)}–${minToHhMm(utcWin.endMin)} UTC · ${minToHhMm(shiftMin(utcWin.startMin, 7))}–${minToHhMm(shiftMin(utcWin.endMin, 7))} UTC+7)`
          : `${w.label} (${minToHhMm(w.startMin)}–${minToHhMm(w.endMin)} UTC · ${minToHhMm(shiftMin(w.startMin, 7))}–${minToHhMm(shiftMin(w.endMin, 7))} UTC+7)`;
      return windowSegmentsOnUtcMap(w).map((seg, i) => ({
        key: `${w.id}-${i}`,
        w,
        seg,
        cleanName,
        shortName,
        tooltip,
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
  })();

  const twoLanes = packedSegments.some((item) => item.lane === 1);

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
          {label}
        </span>
        <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
          now{" "}
          <span className="font-semibold text-foreground/90">
            {pad2(nowH)}:{pad2(nowM)}
          </span>{" "}
          <span className="text-muted-foreground">{LABEL_UTC}</span>
        </span>
      </div>
      <div
        className={cn(
          "relative rounded-lg border border-border/80 bg-background/90 transition-all",
          twoLanes ? "h-10 xl:h-12" : "h-7 xl:h-9",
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

        {packedSegments.map(({ key, w, seg, cleanName, shortName, tooltip, lane }) => (
          <div
            key={key}
            title={tooltip}
            className={cn(
              "absolute rounded-sm transition-all flex items-center justify-center px-1 overflow-hidden",
              twoLanes
                ? lane === 0
                  ? "top-1 bottom-[calc(50%+1px)]"
                  : "top-[calc(50%+1px)] bottom-1"
                : "top-1.5 bottom-1.5",
              kind === "session"
                ? (SESSION_COLORS[w.id] ?? "bg-primary/40")
                : KZ_COLOR,
              isClosed && "opacity-25 grayscale",
            )}
            style={{
              left: `${seg.leftPct}%`,
              width: `${Math.max(seg.widthPct, 0.4)}%`,
            }}
          >
            {seg.widthPct >= 6 ? (
              <span className="sm:hidden truncate text-[8px] font-mono font-bold uppercase select-none opacity-95 leading-none">
                {shortName}
              </span>
            ) : null}
            <span className="hidden sm:inline truncate text-[8.5px] font-mono font-bold uppercase select-none opacity-90 leading-none">
              {seg.widthPct >= 10 ? cleanName : shortName}
            </span>
          </div>
        ))}

        {/* Precision Now Needle */}
        <div
          className="pointer-events-none absolute inset-y-0 z-20 w-0.5 bg-primary shadow-[0_0_8px_var(--glow-primary)]"
          style={{ left: `calc(${nowPct}% - 0.5px)` }}
        />
        <div
          className={cn(
            "pointer-events-none absolute -top-2.5 z-20 rounded border border-primary/50 bg-primary px-1 py-0.5 text-[8px] font-mono font-bold leading-none text-primary-foreground shadow-xs",
            needleTranslate,
          )}
          style={{ left: `${nowPct}%` }}
        >
          {pad2(nowH)}:{pad2(nowM)}
        </div>
      </div>
    </div>
  );
}

export function SessionTimelineLegend({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-center gap-x-2.5 gap-y-1", className)}>
      {FOREX_SESSIONS.map((s) => (
        <span
          key={s.id}
          className="inline-flex items-center gap-1 text-[10px] text-muted-foreground"
        >
          <span
            className={cn(
              "size-1.5 rounded-full",
              SESSION_COLORS[s.id] ?? "bg-primary",
            )}
          />
          {s.label}
        </span>
      ))}
      <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
        <span className="size-1.5 rounded-full bg-bear/70" />
        Killzone
      </span>
      <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
        <span className="h-2.5 w-0.5 rounded-full bg-foreground" />
        Now
      </span>
    </div>
  );
}

/** Approximate relative institutional FX volume density across 24 UTC hours (pure session overlap schedule) */
function sessionLiquidityAtMinute(utcMin: number): number {
  let score = 0.14;
  // Sydney 21:00 - 06:00
  if (utcMin >= 21 * 60 || utcMin < 6 * 60) score += 0.14;
  // Tokyo 00:00 - 09:00
  if (utcMin >= 0 && utcMin < 9 * 60) score += 0.22;
  // London 07:00 - 16:00
  if (utcMin >= 7 * 60 && utcMin < 16 * 60) score += 0.36;
  // New York 13:00 - 22:00
  if (utcMin >= 13 * 60 && utcMin < 22 * 60) score += 0.34;
  // Peak London + NY Interbank Overlap 13:00 - 16:00 UTC
  if (utcMin >= 13 * 60 && utcMin < 16 * 60) score += 0.22;
  return Math.min(1, score);
}

function LiquidityProfileStrip({
  minuteOfDay,
  isClosed,
  isVi,
}: {
  minuteOfDay: number;
  isClosed: boolean;
  isVi: boolean;
}) {
  // Build 48 half-hour points + smooth SVG path in a 240x48 viewBox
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

  const nowX = (minuteOfDay / 1440) * W;
  const nowV = sessionLiquidityAtMinute(minuteOfDay);
  const nowY = H - 4 - nowV * (H - 12);
  const nowPct = (minuteOfDay / 1440) * 100;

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
    <div className="flex flex-col gap-1 lg:flex-1 lg:min-h-[68px]">
      <div className="flex items-center justify-between gap-2 text-[10px] shrink-0">
        <span className="font-semibold tracking-wider text-muted-foreground uppercase">
          {isVi ? "Mật độ thanh khoản 24h" : "24h Liquidity Profile"}
        </span>
        <span className="font-mono font-semibold text-primary">
          {regimeLabel} · {Math.round(nowV * 100)}%
        </span>
      </div>
      <div className="relative h-12 lg:flex-1 lg:min-h-12 lg:max-h-36 rounded-lg border border-border/70 bg-background/90 overflow-hidden">
        {/* Highlight LDN-NY overlap band (13:00-16:00 UTC) */}
        <div
          className="pointer-events-none absolute inset-y-0 bg-bull/[0.06] border-x border-bull/20"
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
        <div
          className="pointer-events-none absolute inset-y-0 w-px bg-primary/50"
          style={{ left: `${nowPct}%` }}
        />
        <span
          className="pointer-events-none absolute bottom-1 flex justify-center text-[8px] font-mono font-bold uppercase text-bull/90 tracking-wider whitespace-nowrap"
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
  className,
  showLegend = true,
  showLiquidityCurve = true,
}: {
  minuteOfDay: number;
  className?: string;
  showLegend?: boolean;
  showLiquidityCurve?: boolean;
}) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";
  const isClosed = isMarketClosed(new Date());

  return (
    <div className={cn("flex flex-col gap-2 lg:flex-1 lg:min-h-0 lg:justify-between", className)}>
      {showLiquidityCurve ? (
        <LiquidityProfileStrip
          minuteOfDay={minuteOfDay}
          isClosed={isClosed}
          isVi={isVi}
        />
      ) : null}

      <Track
        label={t.sessions.timelineSessions}
        windows={FOREX_SESSIONS}
        minuteOfDay={minuteOfDay}
        kind="session"
        isClosed={isClosed}
      />
      <Track
        label={t.sessions.timelineKillzones}
        windows={ICT_KILLZONES}
        minuteOfDay={minuteOfDay}
        kind="killzone"
        isClosed={isClosed}
      />

      {/* One shared hour ruler under both bars */}
      <HourAxis />

      {showLegend ? (
        <SessionTimelineLegend className="border-t border-border/40 pt-1.5" />
      ) : null}
    </div>
  );
}
