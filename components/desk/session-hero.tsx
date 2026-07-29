"use client";

import { useEffect, useState } from "react";

import {
  FOREX_SESSIONS,
  ICT_KILLZONES,
  isInWindow,
  utcMinuteOfDay,
  windowMinuteOfDay,
} from "@/lib/forex/sessions/definitions";
import {
  activeSilverBullets,
  SILVER_BULLET_WINDOWS,
} from "@/lib/forex/sessions/silver-bullet";
import {
  formatRemaining,
  windowRemainingMin,
} from "@/lib/forex/sessions/window-math";
import { marketClosedReason } from "@/lib/forex/holiday-utils";
import { useI18n } from "@/lib/i18n";
import {
  formatTimePair,
  LABEL_UTC,
  LABEL_UTC7,
} from "@/lib/time/display";
import { cn } from "@/lib/utils";

function Cell({
  label,
  children,
  className,
  accent,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
  accent?: "emerald" | "amber" | "violet" | "neutral";
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col justify-center gap-1 px-3 py-3 sm:px-4",
        className,
      )}
    >
      <p
        className={cn(
          "text-[10px] font-medium tracking-[0.08em] uppercase",
          accent === "emerald" && "text-primary",
          accent === "amber" && "text-amber-500/80",
          accent === "violet" && "text-violet-400/80",
          (!accent || accent === "neutral") && "text-muted-foreground",
        )}
      >
        {label}
      </p>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function Divider() {
  return (
    <div
      aria-hidden
      className="hidden w-px shrink-0 self-stretch bg-gradient-to-b from-transparent via-border to-transparent sm:block"
    />
  );
}

/**
 * Unified status strip: UTC · UTC+7 · session · KZ · remaining · SB
 * Replaces the sparse dual-clock + floating active-session layout.
 */
export function SessionHero({ className }: { className?: string }) {
  const { t } = useI18n();
  // null until mount — avoids SSR/client second mismatch (hydration error)
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const instant = now ?? 0;
  const pair = now != null ? formatTimePair(now) : { utc: "--:--:--", utc7: "--:--:--" };
  const minute = utcMinuteOfDay(instant);
  const closed = now != null ? marketClosedReason(new Date(now)) : null;
  const sessions =
    now != null ? FOREX_SESSIONS.filter((w) => isInWindow(minute, w)) : [];
  const killzones =
    now != null
      ? ICT_KILLZONES.filter((w) =>
          isInWindow(windowMinuteOfDay(new Date(now), w), w),
        )
      : [];
  const primary = sessions[0] ?? null;
  const remaining =
    primary != null ? windowRemainingMin(minute, primary) : null;
  const sbActive = now != null ? activeSilverBullets(now) : [];
  const sbIdle =
    now != null
      ? SILVER_BULLET_WINDOWS.filter((w) => !sbActive.some((a) => a.id === w.id))
      : SILVER_BULLET_WINDOWS;

  return (
    <div
      className={cn(
        "glass-elevated overflow-hidden rounded-2xl",
        className,
      )}
    >
      <div className="grid grid-cols-2 sm:flex sm:flex-row sm:items-stretch">
        {/* UTC */}
        <Cell label={LABEL_UTC} className="sm:min-w-[7.5rem] sm:flex-none">
          <p className="font-mono text-2xl font-semibold tracking-tight tabular-nums text-foreground sm:text-[1.65rem]">
            {pair.utc}
          </p>
        </Cell>

        <Divider />

        {/* UTC+7 */}
        <Cell
          label={LABEL_UTC7}
          accent="emerald"
          className="sm:min-w-[7.5rem] sm:flex-none"
        >
          <p className="font-mono text-2xl font-semibold tracking-tight tabular-nums text-primary sm:text-[1.65rem]">
            {pair.utc7}
          </p>
        </Cell>

        <Divider />

        {/* Active session */}
        <Cell
          label={t.sessions.sessionLabel}
          accent={closed ? "neutral" : "emerald"}
          className="col-span-2 border-t border-border/40 sm:col-span-1 sm:flex-1 sm:border-t-0"
        >
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <p
              className={cn(
                "truncate text-lg font-semibold tracking-tight",
                closed
                  ? "text-muted-foreground/60"
                  : primary
                    ? "text-primary"
                    : "text-muted-foreground",
              )}
            >
              {closed
                ? t.sessions.marketClosed
                : sessions.length
                  ? sessions.map((s) => s.label).join(" · ")
                  : t.common.quiet}
            </p>
            {remaining != null ? (
              <span className="rounded-md bg-primary-soft px-1.5 py-0.5 font-mono text-[11px] font-medium text-primary/90">
                {formatRemaining(remaining)}
              </span>
            ) : null}
          </div>
        </Cell>

        <Divider />

        {/* Killzone */}
        <Cell
          label={t.sessions.killzoneLabel}
          accent={killzones.length ? "amber" : "neutral"}
          className="border-t border-border/40 sm:min-w-[8rem] sm:flex-none sm:border-t-0"
        >
          <p
            className={cn(
              "truncate text-sm font-semibold tracking-tight",
              killzones.length ? "text-warn" : "text-muted-foreground/80",
            )}
          >
            {killzones.length
              ? killzones.map((k) => k.label.replace(" Killzone", "")).join(" · ")
              : t.common.none}
          </p>
        </Cell>

        <Divider />

        {/* Silver Bullet */}
        <Cell
          label={t.sessions.silverBulletLabel}
          accent={sbActive.length ? "violet" : "neutral"}
          className="border-t border-border/40 sm:min-w-[9rem] sm:flex-none sm:border-t-0"
        >
          <div className="flex flex-wrap gap-1">
            {sbActive.length === 0 ? (
              <span className="text-sm text-muted-foreground/80">—</span>
            ) : (
              sbActive.map((w) => (
                <span
                  key={w.id}
                  className="rounded-md border border-violet-500/30 bg-violet-500/20 px-1.5 py-0.5 text-[11px] font-semibold text-violet-400 dark:text-violet-200"
                >
                  {w.label.replace(" Silver Bullet", "")} · {t.common.now}
                </span>
              ))
            )}
            {sbActive.length === 0 &&
              sbIdle.slice(0, 1).map((w) => (
                <span
                  key={w.id}
                  className="text-[11px] text-muted-foreground/60"
                >
                  {t.sessions.nextOnMap}
                </span>
              ))}
          </div>
        </Cell>
      </div>
    </div>
  );
}
