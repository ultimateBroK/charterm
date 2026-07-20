"use client";

import { useEffect, useState } from "react";

import {
  FOREX_SESSIONS,
  ICT_KILLZONES,
  isInWindow,
  utcMinuteOfDay,
} from "@/lib/forex/sessions/definitions";
import {
  activeSilverBullets,
  SILVER_BULLET_WINDOWS,
} from "@/lib/forex/sessions/silver-bullet";
import {
  formatRemaining,
  windowRemainingMin,
} from "@/lib/forex/sessions/window-math";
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
          accent === "emerald" && "text-emerald-500/80",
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
      className="hidden w-px shrink-0 self-stretch bg-gradient-to-b from-transparent via-white/10 to-transparent sm:block"
    />
  );
}

/**
 * Unified status strip: UTC · UTC+7 · session · KZ · remaining · SB
 * Replaces the sparse dual-clock + floating active-session layout.
 */
export function SessionHero({ className }: { className?: string }) {
  const { t } = useI18n();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const pair = formatTimePair(now);
  const minute = utcMinuteOfDay(now);
  const sessions = FOREX_SESSIONS.filter((w) => isInWindow(minute, w));
  const killzones = ICT_KILLZONES.filter((w) => isInWindow(minute, w));
  const primary = sessions[0] ?? null;
  const remaining =
    primary != null ? windowRemainingMin(minute, primary) : null;
  const sbActive = activeSilverBullets(now);
  const sbIdle = SILVER_BULLET_WINDOWS.filter(
    (w) => !sbActive.some((a) => a.id === w.id),
  );

  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border border-white/[0.07] bg-gradient-to-b from-white/[0.04] to-black/40",
        "shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]",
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
          <p className="font-mono text-2xl font-semibold tracking-tight tabular-nums text-emerald-300 sm:text-[1.65rem]">
            {pair.utc7}
          </p>
        </Cell>

        <Divider />

        {/* Active session */}
        <Cell
          label={t.sessions.sessionLabel}
          accent="emerald"
          className="col-span-2 border-t border-white/[0.05] sm:col-span-1 sm:flex-1 sm:border-t-0"
        >
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <p
              className={cn(
                "truncate text-lg font-semibold tracking-tight",
                primary ? "text-emerald-300" : "text-muted-foreground",
              )}
            >
              {sessions.length
                ? sessions.map((s) => s.label).join(" · ")
                : t.common.quiet}
            </p>
            {remaining != null ? (
              <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[11px] font-medium text-emerald-300/90">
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
          className="border-t border-white/[0.05] sm:min-w-[8rem] sm:flex-none sm:border-t-0"
        >
          <p
            className={cn(
              "truncate text-sm font-semibold tracking-tight",
              killzones.length ? "text-amber-300" : "text-muted-foreground/80",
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
          className="border-t border-white/[0.05] sm:min-w-[9rem] sm:flex-none sm:border-t-0"
        >
          <div className="flex flex-wrap gap-1">
            {sbActive.length === 0 ? (
              <span className="text-sm text-muted-foreground/80">—</span>
            ) : (
              sbActive.map((w) => (
                <span
                  key={w.id}
                  className="rounded-md bg-violet-500/85 px-1.5 py-0.5 text-[11px] font-semibold text-white"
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
