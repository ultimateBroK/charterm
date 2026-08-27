"use client";

import { memo } from "react";
import Link from "next/link";
import { ClockIcon, ExternalLinkIcon, ZapIcon } from "lucide-react";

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
import { localizeError, useI18n } from "@/lib/i18n";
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
    text: "text-sky-400 dark:text-sky-300",
    dot: "bg-sky-400",
  },
  tokyo: {
    short: "Tky",
    bar: "bg-violet-500/70",
    text: "text-violet-400 dark:text-violet-300",
    dot: "bg-violet-400",
  },
  london: {
    short: "Lon",
    bar: "bg-amber-500/75",
    text: "text-amber-500 dark:text-amber-400",
    dot: "bg-amber-400",
  },
  new_york: {
    short: "NY",
    bar: "bg-emerald-500/75",
    text: "text-emerald-500 dark:text-emerald-400",
    dot: "bg-emerald-400",
  },
};

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

import { isMarketClosed, marketClosedReason } from "@/lib/forex/holiday-utils";

const SessionLegendRow = memo(function SessionLegendRow({
  win,
  minute,
  isClosed,
}: {
  win: SessionWindow;
  minute: number;
  isClosed?: boolean;
}) {
  const { t } = useI18n();
  const active = isClosed ? false : isInWindow(minute, win);
  const rem = windowRemainingMin(minute, win);
  const meta = SESSION_META[win.id];

  return (
    <li className="flex items-center gap-2 text-[11px]">
      <span
        className={cn(
          "size-2 shrink-0 rounded-full transition-all",
          meta?.dot ?? "bg-muted-foreground",
          !active && "opacity-35 scale-90",
          active && "ring-2 ring-primary/20 animate-pulse",
        )}
      />
      <span
        className={cn(
          "w-18 shrink-0 font-semibold",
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
          "shrink-0 text-[10px] font-semibold tabular-nums",
          active ? "text-primary font-bold" : "text-muted-foreground/50",
        )}
      >
        {active && rem != null
          ? `${formatDuration(rem)} ${t.overview.remaining}`
          : t.overview.sessionOff}
      </span>
    </li>
  );
});

/**
 * Overview session tile: live clocks + active progress + labeled day map + legend.
 */
export const SessionPulseBar = memo(function SessionPulseBar({
  data,
  className,
  error,
}: {
  data?: DeskSessionResponse | null;
  className?: string;
  error?: string | null;
}) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";

  if (error) {
    return (
      <section
        className={cn(
          "glass-surface flex h-full flex-col rounded-2xl p-4",
          className,
        )}
      >
        <p className="text-xs text-destructive">{localizeError(error, locale)}</p>
      </section>
    );
  }

  if (!data) {
    return (
      <section
        className={cn(
          "glass-surface flex h-full flex-col justify-center rounded-2xl p-4 text-center",
          className,
        )}
      >
        <p className="text-[12px] text-muted-foreground">{t.common.loading}</p>
      </section>
    );
  }

  const nowMs = Date.parse(data.nowUtc) || Date.now();
  const nowDate = new Date(nowMs);
  const isClosed = data.isClosed || isMarketClosed(nowDate);
  const closedReason = marketClosedReason(nowDate, locale) || (isVi ? "Nghỉ cuối tuần" : "Weekend Close");

  const minute = data.minuteOfDay;
  const nowPct = (minute / (24 * 60)) * 100;
  const nowH = Math.floor(minute / 60);
  const nowM = minute % 60;

  const activeSessions = isClosed ? [] : FOREX_SESSIONS.filter((w) => isInWindow(minute, w));
  const primary = isClosed
    ? null
    : FOREX_SESSIONS.find((w) => w.id === data.sessions[0]?.id) ??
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

  const activeKz = isClosed ? [] : ICT_KILLZONES.filter((w) => isInSessionWindow(nowMs, w));
  const sb = isClosed ? undefined : data.silverBullets.find((s) => s.active);

  return (
    <section
      className={cn(
        "glass-surface flex h-full flex-col justify-between rounded-2xl p-4 sm:p-5",
        className,
      )}
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.1em] text-muted-foreground uppercase">
            <ClockIcon className="size-3 text-primary" />
            {t.overview.sessionsTitle}
          </p>
          <Link
            href="/sessions"
            className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-primary transition-colors"
          >
            {t.common.details}
            <ExternalLinkIcon className="size-3" />
          </Link>
        </div>

        <div className="mt-2">
          <DualClock at={data.nowUtc} variant="panel" live />
        </div>

        {/* Active session callout */}
        <div className="glass-inset mt-3 rounded-xl p-3">
          {isClosed ? (
            <div className="flex items-baseline justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-red-500" />
                  <p className="text-[10px] font-semibold tracking-wide text-red-500 uppercase">
                    {isVi ? "THỊ TRƯỜNG ĐÓNG CỬA" : "MARKET CLOSED"}
                  </p>
                </div>
                <p className="mt-0.5 text-base font-bold tracking-tight text-foreground">
                  {isVi ? "Thị trường đóng cửa" : "Market Closed"}
                </p>
                <p className="mt-0.5 font-mono text-[11px] tabular-nums text-muted-foreground">
                  {closedReason}
                </p>
              </div>
              <div className="text-right">
                <span className="inline-block rounded-md bg-amber-500/15 px-2 py-1 text-[10px] font-bold text-amber-500 font-mono">
                  {isVi ? "Mở cửa Th2 (04:00)" : "Reopens Mon (04:00)"}
                </span>
              </div>
            </div>
          ) : primary && rem != null && progress != null ? (
            <>
              <div className="flex items-baseline justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
                    <p className="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
                      {t.overview.sessionActive}
                    </p>
                  </div>
                  <p className="mt-0.5 text-base font-bold tracking-tight">
                    {primary.label}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] tabular-nums text-muted-foreground">
                    {minToHhMm(primary.startMin)}–{minToHhMm(primary.endMin)}{" "}
                    {LABEL_UTC}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-base font-bold tabular-nums text-primary">
                    {formatDuration(rem)}
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    {t.overview.remaining}
                  </p>
                </div>
              </div>

              <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-muted/60">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-500"
                  style={{ width: `${Math.round(progress * 100)}%` }}
                />
              </div>
              <div className="mt-1 flex items-center justify-between text-[10px] tabular-nums text-muted-foreground">
                <span>{Math.round(progress * 100)}% {t.overview.sessionElapsed}</span>
              </div>
            </>
          ) : (
            <p className="py-1 text-[13px] text-muted-foreground">
              {t.overview.heroSessionQuiet}
            </p>
          )}

          {(activeKz.length > 0 || sb) && (
            <div className="mt-2 flex flex-wrap gap-1.5 border-t border-border/30 pt-2">
              {activeKz.map((k) => (
                <span
                  key={k.id}
                  className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-500 dark:text-amber-400 shadow-2xs animate-in fade-in-0 zoom-in-95 duration-200"
                >
                  <span className="relative flex size-1.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
                    <span className="relative inline-flex size-1.5 rounded-full bg-amber-500" />
                  </span>
                  KZ · {k.label.replace(" Killzone", "")}
                </span>
              ))}
              {sb ? (
                <span className="inline-flex items-center gap-1.5 rounded-md border border-violet-500/40 bg-violet-500/15 px-2 py-0.5 text-[10px] font-bold text-violet-400 dark:text-violet-200 shadow-2xs animate-in fade-in-0 zoom-in-95 duration-200">
                  <ZapIcon className="size-3 text-amber-400 animate-pulse" aria-hidden />
                  SB · {sb.label.replace(" Silver Bullet", "")}
                </span>
              ) : null}
            </div>
          )}
        </div>

        {/* Day map with labels */}
        <div className="mt-3">
          <div className="mb-1 flex items-center justify-between text-[10px] text-muted-foreground">
            <span className="font-semibold tracking-wide uppercase">
              {t.overview.pulseTitle}
            </span>
            <span className="font-mono tabular-nums font-medium">
              {t.overview.pulseNow} {pad2(nowH)}:{pad2(nowM)} {LABEL_UTC}
            </span>
          </div>

          <div className="relative h-9 overflow-hidden rounded-xl border glass-hairline bg-muted/30 dark:bg-black/45">
            {/* Hour ticks every 6h */}
            {[6, 12, 18].map((h) => (
              <div
                key={h}
                className="pointer-events-none absolute inset-y-0 w-px bg-border/60"
                style={{ left: `${(h / 24) * 100}%` }}
              />
            ))}

            {FOREX_SESSIONS.map((w) =>
              windowSegments(w).map((seg, i) => {
                const active = isClosed ? false : isInWindow(minute, w);
                const meta = SESSION_META[w.id];
                const wide = seg.widthPct >= 10;
                return (
                  <div
                    key={`${w.id}-${i}`}
                    title={`${w.label} ${minToHhMm(w.startMin)}–${minToHhMm(w.endMin)} UTC`}
                    className={cn(
                      "absolute top-1.5 bottom-1.5 flex items-center justify-center overflow-hidden rounded-sm transition-all",
                      meta?.bar ?? "bg-primary/50",
                      active ? "opacity-100 ring-1 ring-foreground/40 shadow-sm" : "opacity-35 grayscale-25",
                    )}
                    style={{
                      left: `${seg.leftPct}%`,
                      width: `${Math.max(seg.widthPct, 0.6)}%`,
                    }}
                  >
                    {wide ? (
                      <span className="truncate px-0.5 text-[9px] font-bold tracking-wide text-foreground/90">
                        {meta?.short ?? w.label.slice(0, 3)}
                      </span>
                    ) : null}
                  </div>
                );
              }),
            )}

            {/* Now needle */}
            <div
              className="absolute inset-y-0 z-10 w-0.5 bg-primary shadow-[0_0_8px_var(--glow-primary)]"
              style={{ left: `calc(${nowPct}% - 1px)` }}
              title={`${t.overview.pulseNow} ${pad2(nowH)}:${pad2(nowM)} UTC`}
            />
            <div
              className="absolute top-1/2 z-10 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary ring-2 ring-background"
              style={{ left: `${nowPct}%` }}
            />
          </div>

          <div className="mt-1 flex justify-between font-mono text-[9px] tabular-nums text-muted-foreground/70">
            <span>00:00</span>
            <span>06:00</span>
            <span>12:00</span>
            <span>18:00</span>
            <span>24:00</span>
          </div>
        </div>
      </div>

      {/* Legend — each session status */}
      <ul className="mt-3 space-y-1.5 border-t border-border/30 pt-2.5">
        {FOREX_SESSIONS.map((w) => (
          <SessionLegendRow key={w.id} win={w} minute={minute} isClosed={isClosed} />
        ))}
      </ul>
    </section>
  );
});
