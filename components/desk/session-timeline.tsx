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
  const { locale } = useI18n();
  const isVi = locale === "vi";

  return (
    <div className="select-none px-0.5">
      {/* ticks aligned to bar width */}
      <div className="relative h-3 border-t border-border/60 pt-0">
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
                    ? "h-3 bg-foreground/45"
                    : "h-1.5 bg-foreground/20",
                )}
              />
            </div>
          );
        })}
      </div>

      {/* UTC labels */}
      <div className="relative mt-1 h-4">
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
      <p className="mt-0.5 text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
        {LABEL_UTC}{" "}
        <span className="font-normal normal-case tracking-normal text-muted-foreground">
          {isVi ? "· nhãn mỗi 3 giờ · vạch mỗi 1 giờ" : "· 3h labels · 1h ticks"}
        </span>
      </p>

      {/* UTC+7 labels under same ticks */}
      <div className="relative mt-2.5 h-3.5 border-t border-dashed border-primary/15 pt-1.5">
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
      <p className="mt-0.5 text-[10px] font-medium tracking-wide text-primary uppercase">
        {LABEL_UTC7}{" "}
        <span className="font-normal normal-case tracking-normal text-muted-foreground">
          {isVi ? "· cùng vị trí trên thanh" : "· same bar position"}
        </span>
      </p>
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
  "London Close": "LDN CL",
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

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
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
      <div className="relative h-9 rounded-lg border border-border bg-background">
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

        {windows.map((w) => {
          const utcWin = toUtcClockWindow(w);
          const cleanName = w.label.replace(" Killzone", "").replace(" Session", "");
          const shortName = MOBILE_SHORT_LABELS[cleanName] ?? cleanName.slice(0, 4);
          const tooltip =
            w.tz === "America/New_York"
              ? `${w.label} (${minToHhMm(w.startMin)}–${minToHhMm(w.endMin)} ET · ${minToHhMm(utcWin.startMin)}–${minToHhMm(utcWin.endMin)} UTC · ${minToHhMm(shiftMin(utcWin.startMin, 7))}–${minToHhMm(shiftMin(utcWin.endMin, 7))} UTC+7)`
              : `${w.label} (${minToHhMm(w.startMin)}–${minToHhMm(w.endMin)} UTC · ${minToHhMm(shiftMin(w.startMin, 7))}–${minToHhMm(shiftMin(w.endMin, 7))} UTC+7)`;

          return windowSegmentsOnUtcMap(w).map((seg, i) => (
            <div
              key={`${w.id}-${i}`}
              title={tooltip}
              className={cn(
                "absolute top-1.5 bottom-1.5 rounded-sm transition-all flex items-center justify-center px-0.5 sm:px-1 overflow-hidden",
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
              {seg.widthPct >= 8 ? (
                <span className="sm:hidden truncate text-[8.5px] font-mono font-bold uppercase select-none opacity-90">
                  {shortName}
                </span>
              ) : null}
              <span className="hidden sm:inline truncate text-[9px] font-mono font-bold uppercase select-none opacity-80">
                {cleanName}
              </span>
            </div>
          ));
        })}

        {/* Precision Now Needle */}
        <div
          className="pointer-events-none absolute inset-y-0 z-20 w-0.5 bg-primary shadow-[0_0_8px_var(--glow-primary)]"
          style={{ left: `calc(${nowPct}% - 0.5px)` }}
        />
        <div
          className={cn(
            "pointer-events-none absolute -top-2.5 z-20 rounded-md border border-primary/50 bg-primary px-1 py-0.5 text-[8px] font-mono font-bold leading-none text-primary-foreground shadow-xs",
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

export function SessionTimeline({
  minuteOfDay,
  className,
}: {
  minuteOfDay: number;
  className?: string;
}) {
  const { t } = useI18n();
  const isClosed = isMarketClosed(new Date());

  return (
    <div className={cn("space-y-3", className)}>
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

      <div className="flex flex-wrap gap-x-3 gap-y-1 border-t border-border/40 pt-2">
        {FOREX_SESSIONS.map((s) => (
          <span
            key={s.id}
            className="inline-flex items-center gap-1.5 text-[10px] text-muted-foreground"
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
        <span className="inline-flex items-center gap-1.5 text-[10px] text-muted-foreground">
          <span className="size-1.5 rounded-full bg-bear/70" />
          Killzone
        </span>
        <span className="inline-flex items-center gap-1.5 text-[10px] text-muted-foreground">
          <span className="h-2.5 w-0.5 rounded-full bg-foreground" />
          Now
        </span>
      </div>
    </div>
  );
}
