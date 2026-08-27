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
  formatDuration,
  formatRemaining,
  windowRemainingMin,
} from "@/lib/forex/sessions/window-math";
import { marketClosedReason } from "@/lib/forex/holiday-utils";
import { useI18n } from "@/lib/i18n";
import { formatTimePair, LABEL_UTC7 } from "@/lib/time/display";
import { cn } from "@/lib/utils";
import {
  ClockIcon,
  GlobeIcon,
  ZapIcon,
  TargetIcon,
  AlertCircleIcon,
} from "lucide-react";

/**
 * Executive Summary Cards Banner for /sessions page.
 */
export function SessionHero({ className }: { className?: string }) {
  const { t, locale } = useI18n();
  const isVi = locale === "vi";

  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const instant = now ?? 0;
  const pair = now != null ? formatTimePair(now) : { utc: "--:--:--", utc7: "--:--:--" };
  const minute = utcMinuteOfDay(instant);
  const closed = now != null ? marketClosedReason(new Date(now), locale) : null;
  const isClosedBool = Boolean(closed);

  const sessions =
    now != null && !isClosedBool ? FOREX_SESSIONS.filter((w) => isInWindow(minute, w)) : [];
  const killzones =
    now != null && !isClosedBool
      ? ICT_KILLZONES.filter((w) =>
          isInWindow(windowMinuteOfDay(new Date(now), w), w),
        )
      : [];

  const primary = sessions[0] ?? null;
  const remaining =
    primary != null ? windowRemainingMin(minute, primary) : null;
  const sbActive = now != null && !isClosedBool ? activeSilverBullets(now) : [];
  const sbIdle =
    now != null
      ? SILVER_BULLET_WINDOWS.filter((w) => !sbActive.some((a) => a.id === w.id))
      : SILVER_BULLET_WINDOWS;

  return (
    <div className={cn("grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4", className)}>
      {/* Card 1: Clock & Timezone */}
      <div className="glass-surface relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary/[0.12] via-primary/[0.03] to-transparent p-4 transition-all duration-300 hover:glass-accent-ring flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
            <ClockIcon className="size-3 text-primary" /> Realtime Clock
          </span>
          <span className="font-mono text-[10px] uppercase font-bold text-primary bg-primary/10 border border-primary/20 px-1.5 py-0.5 rounded-md">
            {LABEL_UTC7}
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline gap-2">
          <span className="text-2xl font-black font-mono tracking-tight text-primary tabular-nums">
            {pair.utc7}
          </span>
        </div>
        <div className="text-[11px] font-mono text-muted-foreground opacity-80 mt-1.5">
          UTC: {pair.utc}
        </div>
      </div>

      {/* Card 2: Active Market Sessions */}
      <div
        className={cn(
          "glass-surface relative overflow-hidden rounded-2xl p-4 transition-all duration-300 hover:glass-accent-ring flex flex-col justify-between",
          closed
            ? "bg-gradient-to-br from-amber-500/[0.08] via-background/40 to-transparent"
            : sessions.length
              ? "bg-gradient-to-br from-emerald-500/[0.12] via-emerald-500/[0.03] to-transparent"
              : "bg-muted/10",
        )}
      >
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
            <GlobeIcon className="size-3 text-emerald-500" /> {t.sessions.sessionLabel}
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase border",
              closed
                ? "bg-amber-500/10 text-amber-500 border-amber-500/20"
                : sessions.length
                  ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                  : "bg-muted text-muted-foreground border-border/40",
            )}
          >
            {closed ? t.sessions.marketClosed : sessions.length ? (isVi ? `${sessions.length} Đang mở` : `${sessions.length} Open`) : t.common.quiet}
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline gap-1.5">
          <span className="text-xl font-black text-foreground truncate max-w-[200px]">
            {closed
              ? t.sessions.marketClosed
              : sessions.length
                ? sessions.map((s) => s.label).join(" · ")
                : t.common.quiet}
          </span>
        </div>
        <div className="text-[11px] font-mono text-muted-foreground opacity-80 mt-1.5">
          {closed
            ? (isVi ? "Mở cửa lại Th2 (04:00 UTC+7)" : "Reopens Mon 04:00 UTC+7")
            : remaining != null
              ? (isVi ? `Còn lại: ${formatDuration(remaining)}` : `Closes in: ${formatDuration(remaining)}`)
              : (isVi ? "Khung giờ thị trường lắng đọng" : "Market Quiet Window")}
        </div>
      </div>

      {/* Card 3: Active ICT Killzone */}
      <div
        className={cn(
          "glass-surface relative overflow-hidden rounded-2xl p-4 transition-all duration-300 hover:glass-accent-ring flex flex-col justify-between",
          killzones.length > 0
            ? "bg-gradient-to-br from-amber-500/[0.14] via-amber-500/[0.04] to-transparent"
            : "bg-gradient-to-br from-amber-500/[0.04] via-background/40 to-transparent",
        )}
      >
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-500 flex items-center gap-1">
            <ZapIcon className="size-3" /> {t.sessions.killzoneLabel}
          </span>
          <span className="text-[10px] font-bold text-amber-500 bg-amber-500/10 border border-amber-500/20 font-mono uppercase px-2 py-0.5 rounded-md">
            {killzones.length ? "Active KZ" : "No KZ"}
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline gap-1.5">
          <span className="text-xl font-black text-amber-500 dark:text-amber-400 truncate max-w-[200px]">
            {killzones.length
              ? killzones.map((k) => k.label.replace(" Killzone", "")).join(" · ")
              : t.common.none}
          </span>
        </div>
        <div className="text-[11px] font-mono text-muted-foreground opacity-80 mt-1.5">
          {killzones.length ? (isVi ? "Cửa sổ biến động cao" : "High volatility window") : (isVi ? "Không có killzone mở" : "No active killzone")}
        </div>
      </div>

      {/* Card 4: ICT Silver Bullet */}
      <div
        className={cn(
          "glass-surface relative overflow-hidden rounded-2xl p-4 transition-all duration-300 hover:glass-accent-ring flex flex-col justify-between",
          sbActive.length > 0
            ? "bg-gradient-to-br from-violet-500/[0.16] via-violet-500/[0.05] to-transparent"
            : "bg-gradient-to-br from-violet-500/[0.05] via-background/40 to-transparent",
        )}
      >
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-violet-400 flex items-center gap-1">
            <TargetIcon className="size-3" /> Silver Bullet
          </span>
          <span className="text-[10px] font-bold text-violet-400 bg-violet-500/10 border border-violet-500/20 font-mono uppercase px-2 py-0.5 rounded-md">
            {sbActive.length ? "Active 60m" : "Idle"}
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline gap-1.5">
          <span className="text-xl font-black text-violet-400 dark:text-violet-300 truncate max-w-[200px]">
            {sbActive.length
              ? sbActive.map((w) => w.label.replace(" Silver Bullet", "")).join(" · ")
              : sbIdle[0]?.label.replace(" Silver Bullet", "") ?? "—"}
          </span>
        </div>
        <div className="text-[11px] font-mono text-muted-foreground opacity-80 mt-1.5">
          {sbActive.length ? (isVi ? "Cửa sổ Silver Bullet đang diễn ra" : "Silver Bullet window active") : (isVi ? "Phiên Silver Bullet tiếp theo" : "Next Silver Bullet window")}
        </div>
      </div>
    </div>
  );
}
