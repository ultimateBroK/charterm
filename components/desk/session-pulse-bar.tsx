"use client";

import Link from "next/link";
import { ZapIcon } from "lucide-react";

import type { DeskSessionResponse } from "@/lib/desk";
import {
  FOREX_SESSIONS,
  ICT_KILLZONES,
  isInSessionWindow,
  isInWindow,
  type SessionWindow,
} from "@/lib/forex/sessions/definitions";
import {
  formatDuration,
  minToHhMm,
  windowProgress,
  windowRemainingMin,
  windowSegments,
} from "@/lib/forex/sessions/window-math";
import { useI18n } from "@/lib/i18n";
import { LABEL_UTC } from "@/lib/time/display";
import { cn } from "@/lib/utils";

import { DualClock } from "./dual-clock";

const SESSION_META: Record<
  string,
  { short: string; bar: string; text: string; dot: string }
> = {
  sydney: {
    short: "Syd",
    bar: "bg-sky-500/70",
    text: "text-sky-300",
    dot: "bg-sky-400",
  },
  tokyo: {
    short: "Tky",
    bar: "bg-violet-500/70",
    text: "text-violet-300",
    dot: "bg-violet-400",
  },
  london: {
    short: "Lon",
    bar: "bg-amber-500/75",
    text: "text-warn",
    dot: "bg-amber-400",
  },
  new_york: {
    short: "NY",
    bar: "bg-primary/75",
    text: "text-primary",
    dot: "bg-primary",
  },
};

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

/**
 * Overview session tile: clocks + active progress + labeled day map + legend.
 * Readable first — no unlabeled rainbow bar.
 */
export function SessionPulseBar({
  data,
  className,
  error,
}: {
  data?: DeskSessionResponse | null;
  className?: string;
  error?: string | null;
}) {
  const { t } = useI18n();

  if (error) {
    return (
      <section
        className={cn(
          "glass-surface flex h-full flex-col rounded-2xl p-4",
          className,
        )}
      >
        <p className="text-xs text-destructive">{error}</p>
      </section>
    );
  }

  if (!data) {
    return (
      <section
        className={cn(
          "glass-surface flex h-full flex-col rounded-2xl p-4",
          className,
        )}
      >
        <p className="text-[12px] text-muted-foreground">{t.common.loading}</p>
      </section>
    );
  }

  const minute = data.minuteOfDay;
  const nowPct = (minute / (24 * 60)) * 100;
  const nowH = Math.floor(minute / 60);
  const nowM = minute % 60;

  const activeSessions = FOREX_SESSIONS.filter((w) => isInWindow(minute, w));
  const primary =
    FOREX_SESSIONS.find((w) => w.id === data.sessions[0]?.id) ??
    activeSessions[0] ??
    null;
  const rem = primary
    ? windowRemainingMin(minute, {
        startMin: primary.startMin,
        endMin: primary.endMin,
      })
    : null;
  const progress = primary
    ? windowProgress(minute, {
        startMin: primary.startMin,
        endMin: primary.endMin,
      })
    : null;
  // Killzones are America/New_York — must use wall-clock, not UTC minute map
  const nowMs = Date.parse(data.nowUtc) || Date.now();
  const activeKz = ICT_KILLZONES.filter((w) => isInSessionWindow(nowMs, w));
  const sb = data.silverBullets.find((s) => s.active);

  return (
    <section
      className={cn(
        "glass-surface flex h-full flex-col rounded-2xl p-4",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-medium tracking-[0.1em] text-muted-foreground uppercase">
          {t.overview.sessionsTitle}
        </p>
        <Link
          href="/sessions"
          className="text-[11px] text-muted-foreground hover:text-primary"
        >
          {t.common.details}
        </Link>
      </div>

      <div className="mt-2">
        <DualClock at={data.nowUtc} variant="panel" live />
      </div>

      {/* Active session callout */}
      <div className="glass-inset mt-3 rounded-xl px-3 py-2.5">
        {primary && rem != null && progress != null ? (
          <>
            <div className="flex items-baseline justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                  {t.overview.sessionActive}
                </p>
                <p className="mt-0.5 text-[16px] font-semibold tracking-tight">
                  {primary.label}
                </p>
                <p className="mt-0.5 font-mono text-[11px] tabular-nums text-muted-foreground">
                  {minToHhMm(primary.startMin)}–{minToHhMm(primary.endMin)}{" "}
                  {LABEL_UTC}
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono text-[15px] font-semibold tabular-nums text-primary">
                  {formatDuration(rem)}
                </p>
                <p className="text-[10px] text-muted-foreground">
                  {t.overview.remaining}
                </p>
              </div>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="h-full rounded-full bg-primary/80 transition-[width]"
                style={{ width: `${Math.round(progress * 100)}%` }}
              />
            </div>
            <p className="mt-1 text-[10px] tabular-nums text-muted-foreground/80">
              {Math.round(progress * 100)}% · {t.overview.sessionElapsed}
            </p>
          </>
        ) : (
          <p className="text-[13px] text-muted-foreground">
            {t.overview.heroSessionQuiet}
          </p>
        )}

        {(activeKz.length > 0 || sb) && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {activeKz.map((k) => (
              <span
                key={k.id}
                className="rounded-md border border-bear/30 bg-bear/10 px-1.5 py-0.5 text-[10px] font-medium text-bear"
              >
                KZ · {k.label.replace(" Killzone", "")}
              </span>
            ))}
            {sb ? (
              <span className="inline-flex items-center gap-1 rounded-md border border-violet-500/30 bg-violet-500/12 px-1.5 py-0.5 text-[10px] font-medium text-violet-200">
                <ZapIcon className="size-3" />
                SB · {sb.label.replace(" Silver Bullet", "")}
              </span>
            ) : null}
          </div>
        )}
      </div>

      {/* Day map with labels */}
      <div className="mt-3">
        <div className="mb-1 flex items-center justify-between text-[10px] text-muted-foreground">
          <span className="font-medium tracking-wide uppercase">
            {t.overview.pulseTitle}
          </span>
          <span className="font-mono tabular-nums">
            {t.overview.pulseNow} {pad2(nowH)}:{pad2(nowM)} {LABEL_UTC}
          </span>
        </div>

        <div className="relative h-9 overflow-hidden rounded-lg border border-white/[0.07] bg-black/45">
          {/* Hour ticks every 6h */}
          {[6, 12, 18].map((h) => (
            <div
              key={h}
              className="pointer-events-none absolute inset-y-0 w-px bg-white/[0.08]"
              style={{ left: `${(h / 24) * 100}%` }}
            />
          ))}

          {FOREX_SESSIONS.map((w) =>
            windowSegments(w).map((seg, i) => {
              const active = isInWindow(minute, w);
              const meta = SESSION_META[w.id];
              const wide = seg.widthPct >= 10;
              return (
                <div
                  key={`${w.id}-${i}`}
                  title={`${w.label} ${minToHhMm(w.startMin)}–${minToHhMm(w.endMin)} UTC`}
                  className={cn(
                    "absolute top-1.5 bottom-1.5 flex items-center justify-center overflow-hidden rounded-sm",
                    meta?.bar ?? "bg-primary/50",
                    active ? "opacity-100 ring-1 ring-white/30" : "opacity-45",
                  )}
                  style={{
                    left: `${seg.leftPct}%`,
                    width: `${Math.max(seg.widthPct, 0.6)}%`,
                  }}
                >
                  {wide ? (
                    <span className="truncate px-0.5 text-[9px] font-bold tracking-wide text-black/80">
                      {meta?.short ?? w.label.slice(0, 3)}
                    </span>
                  ) : null}
                </div>
              );
            }),
          )}

          {/* Now needle */}
          <div
            className="absolute inset-y-0 z-10 w-0.5 bg-white shadow-[0_0_10px_rgba(255,255,255,0.7)]"
            style={{ left: `calc(${nowPct}% - 1px)` }}
            title={`${t.overview.pulseNow} ${pad2(nowH)}:${pad2(nowM)} UTC`}
          />
          <div
            className="absolute top-1/2 z-10 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white ring-2 ring-black/60"
            style={{ left: `${nowPct}%` }}
          />
        </div>

        <div className="mt-1 flex justify-between font-mono text-[9px] tabular-nums text-muted-foreground/70">
          <span>00</span>
          <span>06</span>
          <span>12</span>
          <span>18</span>
          <span>24</span>
        </div>
      </div>

      {/* Legend — each session status */}
      <ul className="mt-2.5 space-y-1">
        {FOREX_SESSIONS.map((w) => (
          <SessionLegendRow key={w.id} win={w} minute={minute} />
        ))}
      </ul>
    </section>
  );
}

function SessionLegendRow({
  win,
  minute,
}: {
  win: SessionWindow;
  minute: number;
}) {
  const { t } = useI18n();
  const active = isInWindow(minute, win);
  const rem = windowRemainingMin(minute, win);
  const meta = SESSION_META[win.id];

  return (
    <li className="flex items-center gap-2 text-[11px]">
      <span
        className={cn(
          "size-2 shrink-0 rounded-full",
          meta?.dot ?? "bg-muted-foreground",
          !active && "opacity-40",
        )}
      />
      <span
        className={cn(
          "w-16 shrink-0 font-medium",
          active ? meta?.text ?? "text-foreground" : "text-muted-foreground",
        )}
      >
        {win.label}
      </span>
      <span className="min-w-0 flex-1 font-mono text-[10px] tabular-nums text-muted-foreground/80">
        {minToHhMm(win.startMin)}–{minToHhMm(win.endMin)}
      </span>
      <span
        className={cn(
          "shrink-0 text-[10px] font-medium tabular-nums",
          active ? "text-primary" : "text-muted-foreground/60",
        )}
      >
        {active && rem != null
          ? `${formatDuration(rem)} ${t.overview.remaining}`
          : t.overview.sessionOff}
      </span>
    </li>
  );
}
