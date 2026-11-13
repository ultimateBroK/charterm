"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  ClockIcon,
  FlameIcon,
  GlobeIcon,
  SparklesIcon,
  TargetIcon,
  ZapIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  FOREX_SESSIONS,
  ICT_KILLZONES,
  isInWindow,
  utcMinuteOfDay,
  windowMinuteOfDay,
} from "@/lib/forex/sessions/definitions";
import {
  activeSilverBullets,
  nyMinuteOfDay,
  SILVER_BULLET_WINDOWS,
} from "@/lib/forex/sessions/silver-bullet";
import {
  formatDuration,
  windowRemainingMin,
} from "@/lib/forex/sessions/window-math";
import { marketClosedReason } from "@/lib/forex/holiday-utils";
import { useI18n } from "@/lib/i18n";
import { formatTimePair, LABEL_UTC7 } from "@/lib/time/display";
import { cn } from "@/lib/utils";

/** 13:00 - 16:00 UTC = London & New York Interbank Overlap */
const OVERLAP_START_UTC_MIN = 13 * 60; // 780m
const OVERLAP_END_UTC_MIN = 16 * 60; // 960m

/**
 * Master Session Cockpit Strip
 * Unified horizontal precision bezel: Live Dual Clock, Active ICT Killzone & SB, LDN-NY Overlap + View Mode.
 */
export function SessionHero({
  className,
  sectionMode,
  onSectionModeChange,
  weekCells,
}: {
  className?: string;
  sectionMode?: "radar" | "schedule";
  onSectionModeChange?: (mode: "radar" | "schedule") => void;
  weekCells?: Array<{ short: string; isOpen: boolean; isToday: boolean; label: string }>;
}) {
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

  // Active Sessions
  const activeSessions = useMemo(() => {
    if (now == null || isClosedBool) return [];
    return FOREX_SESSIONS.filter((w) => isInWindow(minute, w));
  }, [now, isClosedBool, minute]);

  const primarySession = activeSessions[0] ?? null;
  const primaryRemaining =
    primarySession != null ? windowRemainingMin(minute, primarySession) : null;

  // Active Killzones
  const activeKillzones = useMemo(() => {
    if (now == null || isClosedBool) return [];
    return ICT_KILLZONES.filter((w) =>
      isInWindow(windowMinuteOfDay(new Date(now), w), w),
    );
  }, [now, isClosedBool]);

  // Killzone Textbook Behavioral Guidance
  const kzGuidance = useMemo(() => {
    if (activeKillzones.length === 0) {
      return isVi
        ? "Ngoài khung giờ thuật toán ICT: hạn chế vào lệnh đuổi, biên độ sideway."
        : "Outside algorithmic ICT windows: lower liquidity, risk of choppy price action.";
    }
    const currentKz = activeKillzones[0];
    switch (currentKz.id) {
      case "london_kz":
      case "london_open":
        return isVi
          ? "Judas Swing mở phiên: Bẫy thanh khoản và thiết lập Đỉnh/Đáy ngày (High/Low of Day)."
          : "Judas Swing open: Liquidity hunt & establishing High/Low of the Day.";
      case "ny_am":
        return isVi
          ? "Sóng mở rộng tổ chức (Institutional Expansion) bám sát xu hướng chính sau tin tức 08:30 ET."
          : "Institutional expansion phase following daily trend after 08:30 ET news release.";
      case "london_close":
        return isVi
          ? "Chốt lời liên ngân hàng: Tiềm năng đảo chiều nhịp hồi (Counter-trend reversal)."
          : "Interbank profit taking & potential intraday counter-trend reversal.";
      case "ny_pm":
        return isVi
          ? "Tái cân bằng dòng tiền cuối ngày (Daily rebalance), thu hẹp spread trước đóng cửa."
          : "End-of-day portfolio rebalance and range completion before cash close.";
      case "asia":
        return isVi
          ? "Tích lũy biên độ Á (Asian Range Consolidation), tạo thanh khoản 2 đầu cho phiên Âu."
          : "Asian range consolidation, establishing liquidity pool for London sweep.";
      default:
        return isVi
          ? "Khung giờ thanh khoản trọng điểm theo phương pháp ICT Smart Money."
          : "High probability liquidity window under ICT Smart Money concepts.";
    }
  }, [activeKillzones, isVi]);

  // Silver Bullet Math
  const activeSb = useMemo(() => {
    if (now == null || isClosedBool) return [];
    return activeSilverBullets(now);
  }, [now, isClosedBool]);

  const sbCountdown = useMemo(() => {
    if (now == null) return null;
    const nyMin = nyMinuteOfDay(now);
    // If one is active
    if (activeSb.length > 0) {
      const current = activeSb[0];
      const left = current.endMinEt - nyMin;
      return {
        status: "active" as const,
        label: current.label.replace(" Silver Bullet", " SB"),
        min: left,
      };
    }
    // Find next upcoming SB today
    const upcoming = SILVER_BULLET_WINDOWS.find((w) => w.startMinEt > nyMin);
    if (upcoming) {
      return {
        status: "upcoming" as const,
        label: upcoming.label.replace(" Silver Bullet", " SB"),
        min: upcoming.startMinEt - nyMin,
      };
    }
    // Next is London SB tomorrow
    const firstTomorrow = SILVER_BULLET_WINDOWS[0];
    const left = 24 * 60 - nyMin + firstTomorrow.startMinEt;
    return {
      status: "upcoming" as const,
      label: firstTomorrow.label.replace(" Silver Bullet", " SB"),
      min: left,
    };
  }, [now, activeSb]);

  // London-New York Overlap Calculation (13:00 - 16:00 UTC)
  const overlapInfo = useMemo(() => {
    if (isClosedBool) {
      return {
        isActive: false,
        label: isVi ? "Nghỉ cuối tuần" : "Weekend Closed",
        sub: isVi ? "Mở lại 20:00 Th2 (UTC+7)" : "Reopens Mon 13:00 UTC",
      };
    }
    const isLive = minute >= OVERLAP_START_UTC_MIN && minute < OVERLAP_END_UTC_MIN;
    if (isLive) {
      const remaining = OVERLAP_END_UTC_MIN - minute;
      return {
        isActive: true,
        label: isVi ? `Đang diễn ra · Còn ${formatDuration(remaining)}` : `Active · ${formatDuration(remaining)} left`,
        sub: isVi ? "70% khối lượng giao dịch thế giới" : "70% of global daily FX volume",
      };
    }
    if (minute < OVERLAP_START_UTC_MIN) {
      const startsIn = OVERLAP_START_UTC_MIN - minute;
      return {
        isActive: false,
        label: isVi ? `Bắt đầu sau ${formatDuration(startsIn)}` : `Starts in ${formatDuration(startsIn)}`,
        sub: isVi ? "Khung giờ 20:00 - 23:00 UTC+7" : "13:00 - 16:00 UTC window",
      };
    }
    const startsIn = 24 * 60 - minute + OVERLAP_START_UTC_MIN;
    return {
      isActive: false,
      label: isVi ? `Bắt đầu sau ${formatDuration(startsIn)}` : `Starts in ${formatDuration(startsIn)}`,
      sub: isVi ? "Hẹn gặp 20:00 ngày mai" : "Tomorrow at 13:00 UTC",
    };
  }, [isClosedBool, minute, isVi]);

  const [hhMm7, ss7] = pair.utc7.split(/:(?=[^:]+$)/);

  // Progress of approaching or elapsing overlap window
  const overlapPct = useMemo(() => {
    if (isClosedBool) return 0;
    if (minute >= OVERLAP_START_UTC_MIN && minute < OVERLAP_END_UTC_MIN) {
      return Math.round(((minute - OVERLAP_START_UTC_MIN) / (OVERLAP_END_UTC_MIN - OVERLAP_START_UTC_MIN)) * 100);
    }
    const minsLeft =
      minute < OVERLAP_START_UTC_MIN
        ? OVERLAP_START_UTC_MIN - minute
        : 24 * 60 - minute + OVERLAP_START_UTC_MIN;
    return Math.max(8, Math.min(96, Math.round(((24 * 60 - minsLeft) / (24 * 60)) * 100)));
  }, [isClosedBool, minute]);

  return (
    <section
      className={cn(
        "rounded-2xl border border-border/80 bg-card/95 shadow-[var(--glass-hairline-specular)] overflow-hidden shrink-0",
        className,
      )}
    >
      <div className="grid grid-cols-1 divide-y divide-border/50 md:grid-cols-2 md:divide-y-0 lg:grid-cols-12 lg:divide-x">
        {/* Zone 1: Dual Desk Clock & Live Session Pulse */}
        <div className="md:col-span-2 lg:col-span-4 px-3.5 py-2.5 flex flex-col justify-between gap-2 bg-gradient-to-br from-primary/[0.04] via-transparent to-transparent">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="relative flex size-2">
                {!isClosedBool ? (
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-bull opacity-60" />
                ) : null}
                <span
                  className={cn(
                    "relative inline-flex rounded-full size-2",
                    isClosedBool ? "bg-warn" : "bg-bull",
                  )}
                />
              </span>
              <span className="text-[10.5px] font-semibold tracking-wider text-muted-foreground uppercase">
                {isClosedBool
                  ? isVi
                    ? "Thị trường đóng cửa"
                    : "Market Closed"
                  : isVi
                    ? "Phiên đang mở"
                    : "Desk Open"}
              </span>
            </div>

            <div className="flex items-baseline gap-1 font-mono tabular-nums text-[11px] text-muted-foreground">
              <span>{pair.utc}</span>
              <span className="text-[9.5px] opacity-70">UTC</span>
            </div>
          </div>

          <div className="flex items-baseline justify-between gap-3">
            <div className="flex items-baseline font-mono tabular-nums leading-none">
              <span className="text-2xl sm:text-[26px] font-bold tracking-tight text-foreground">
                {hhMm7 ?? "--:--"}
              </span>
              <span className="text-base sm:text-lg font-medium text-muted-foreground/75">
                :{ss7 ?? "--"}
              </span>
              <span className="ml-2 rounded bg-primary/15 px-1.5 py-0.5 text-[9.5px] font-bold text-primary">
                {LABEL_UTC7}
              </span>
            </div>

            <div className="text-right min-w-0">
              <div className="flex items-center justify-end gap-1 text-[11px] font-medium text-foreground/90 truncate">
                <GlobeIcon className="size-3 text-primary/80 shrink-0" />
                <span className="truncate">
                  {isClosedBool
                    ? isVi
                      ? "Nghỉ cuối tuần"
                      : "Paused"
                    : activeSessions.length > 0
                      ? activeSessions.map((s) => s.label).join(" · ")
                      : isVi
                        ? "Giao phiên"
                        : "Inter-session"}
                </span>
              </div>
              {primaryRemaining != null && !isClosedBool ? (
                <div className="font-mono text-[10px] text-muted-foreground tabular-nums">
                  {isVi ? `Còn ${formatDuration(primaryRemaining)}` : `${formatDuration(primaryRemaining)} left`}
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {/* Zone 2: Active ICT Killzone & Behavioral Note */}
        <div
          className={cn(
            "lg:col-span-5 px-3.5 py-2.5 flex flex-col justify-between gap-1.5 md:border-t md:border-r md:border-border/50 lg:border-t-0 lg:border-r-0",
            activeKillzones.length > 0 && "bg-warn/[0.03]",
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[10.5px] font-semibold tracking-wider text-muted-foreground uppercase">
              <ZapIcon className={cn("size-3.5 shrink-0", activeKillzones.length > 0 ? "text-warn" : "text-muted-foreground")} />
              <span>ICT Killzone</span>
            </span>
            <Badge
              variant="outline"
              className={cn(
                "font-mono text-[9.5px] font-bold uppercase px-1.5 py-0",
                activeKillzones.length > 0
                  ? "border-warn/40 bg-warn/10 text-warn"
                  : "border-border/60 bg-muted/25 text-muted-foreground",
              )}
            >
              {activeKillzones.length > 0
                ? activeKillzones[0].label.replace(" Killzone", "")
                : isVi
                  ? "Ngoài KZ"
                  : "Standby"}
            </Badge>
          </div>

          <div>
            <h2 className="text-sm sm:text-[15px] font-bold tracking-tight text-foreground truncate">
              {activeKillzones.length > 0
                ? activeKillzones.map((k) => k.label).join(" + ")
                : isVi
                  ? "Ngoài Khung Killzone"
                  : "Outside Killzone"}
            </h2>
            <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground line-clamp-1" title={kzGuidance}>
              {kzGuidance}
            </p>
          </div>

          <div className="flex items-center justify-between gap-2 text-[10.5px] font-mono">
            <span className="flex items-center gap-1.5 text-info truncate">
              <TargetIcon className="size-3 shrink-0" />
              <span className="font-semibold">{sbCountdown?.label ?? "Silver Bullet"}</span>
              <span className="text-muted-foreground tabular-nums">
                {sbCountdown?.status === "active"
                  ? `(${sbCountdown.min}m left)`
                  : sbCountdown?.min != null
                    ? isVi
                      ? `còn ${sbCountdown.min}m`
                      : `in ${sbCountdown.min}m`
                    : ""}
              </span>
            </span>
            <span className="text-[10px] text-muted-foreground/75 shrink-0">NY ET</span>
          </div>
        </div>

        {/* Zone 3: LDN–NY Peak Overlap & Mode Control */}
        <div
          className={cn(
            "lg:col-span-3 px-3.5 py-2.5 flex flex-col justify-between gap-1.5 md:border-t md:border-border/50 lg:border-t-0",
            overlapInfo.isActive && "bg-bull/[0.04]",
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[10.5px] font-semibold tracking-wider text-muted-foreground uppercase truncate">
              <FlameIcon className={cn("size-3.5 shrink-0", overlapInfo.isActive ? "text-bull animate-pulse" : "text-muted-foreground")} />
              <span>{isVi ? "Đỉnh LDN–NY" : "LDN–NY Peak"}</span>
            </span>
            <span className="font-mono text-[10px] font-semibold text-muted-foreground tabular-nums shrink-0">
              {overlapInfo.isActive ? "70% VOL" : "13–16 UTC"}
            </span>
          </div>

          <div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-mono text-sm font-bold text-foreground truncate tabular-nums">
                {overlapInfo.label}
              </span>
            </div>
            <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-muted/60">
              <div
                className={cn(
                  "h-full rounded-full transition-all",
                  overlapInfo.isActive ? "bg-bull" : "bg-primary/65",
                )}
                style={{ width: `${overlapPct}%` }}
              />
            </div>
          </div>

          {sectionMode && onSectionModeChange ? (
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <div className="inline-flex rounded-lg border border-border/60 bg-background/80 p-0.5">
                {(
                  [
                    { id: "radar", vi: "24h Radar", en: "24h Radar" },
                    { id: "schedule", vi: "Lịch 7 ngày", en: "7-Day" },
                  ] as const
                ).map((item) => {
                  const active = sectionMode === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSectionModeChange(item.id)}
                      className={cn(
                        "rounded-md px-2 py-0.5 text-[10.5px] font-semibold transition-colors cursor-pointer touch-manipulation whitespace-nowrap",
                        active
                          ? "bg-primary text-primary-foreground shadow-xs"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {isVi ? item.vi : item.en}
                    </button>
                  );
                })}
              </div>

              {weekCells && weekCells.length === 7 ? (
                <div className="hidden xl:flex items-center gap-0.5 font-mono text-[9.5px] font-semibold">
                  {weekCells.map((c, idx) => (
                    <span
                      key={idx}
                      title={c.label}
                      className={cn(
                        "size-4 inline-flex items-center justify-center rounded transition-colors",
                        c.isToday
                          ? "bg-primary text-primary-foreground font-bold"
                          : c.isOpen
                            ? "text-bull/85 bg-bull/10"
                            : "text-muted-foreground/50 bg-muted/20",
                      )}
                    >
                      {c.short.slice(0, 1)}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          ) : (
            <p className="text-[10.5px] text-muted-foreground truncate">
              {overlapInfo.sub}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
