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
 * Master Session Cockpit Banner
 * Precision 3-block terminal layout: Realtime Clock & Status, ICT Killzone & Silver Bullet, London-NY Overlap.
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

  return (
    <div
      className={cn(
        "grid grid-cols-2 gap-1.5 sm:gap-2 lg:grid-cols-12",
        className,
      )}
    >
      {/* Block A: Realtime Clock & Market Status (full width on <lg, 4 cols on lg) */}
      <div className="col-span-2 flex flex-col justify-between rounded-xl sm:rounded-2xl border border-border bg-card p-2.5 sm:p-3.5 lg:col-span-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              <ClockIcon className="size-3.5 text-primary shrink-0" />
              <span className="hidden sm:inline">{isVi ? "Thời Gian Thực & Thị Trường" : "Realtime Market Clock"}</span>
              <span className="sm:hidden">{isVi ? "Đồng Hồ Phiên" : "Market Clock"}</span>
            </div>
            <Badge
              variant="outline"
              className={cn(
                "font-mono text-[10px] font-bold uppercase",
                isClosedBool
                  ? "border-warn/40 bg-warn/10 text-warn"
                  : "border-bull/40 bg-bull/10 text-bull",
              )}
            >
              {isClosedBool
                ? isVi
                  ? "Nghỉ Cuối Tuần"
                  : "Weekend Closed"
                : isVi
                  ? "Đang Mở Cửa"
                  : "Market Open"}
            </Badge>
          </div>

          <div className="mt-1.5 sm:mt-2 flex items-baseline justify-between">
            <div>
              <span className="font-mono text-xl font-black tracking-tight text-foreground tabular-nums sm:text-3xl">
                {pair.utc7}
              </span>
              <span className="ml-1.5 sm:ml-2 font-mono text-[11px] sm:text-xs font-bold text-primary">
                {LABEL_UTC7}
              </span>
            </div>
            <div className="text-right">
              <span className="font-mono text-xs sm:text-sm font-semibold text-muted-foreground tabular-nums">
                {pair.utc}
              </span>
              <span className="ml-1 font-mono text-[10px] text-muted-foreground/70">
                UTC
              </span>
            </div>
          </div>
        </div>

        <div className="mt-1.5 sm:mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 border-t border-border/30 pt-1.5 sm:pt-2 sm:block">
          <div className="flex items-center justify-between gap-1.5 text-[11px]">
            <span className="text-muted-foreground flex items-center gap-1">
              <GlobeIcon className="size-3 text-muted-foreground shrink-0" />
              <span className="hidden sm:inline">{isVi ? "Phiên liên ngân hàng:" : "Active interbank:"}</span>
              <span className="sm:hidden">{isVi ? "Phiên:" : "Active:"}</span>
            </span>
            <span className="font-semibold text-foreground">
              {isClosedBool
                ? isVi
                  ? "Nghỉ giao dịch"
                  : "Market paused"
                : activeSessions.length > 0
                  ? activeSessions.map((s) => s.label).join(" · ")
                  : isVi
                    ? "Khung giao phiên tĩnh"
                    : "Inter-session quiet"}
            </span>
          </div>

          <div className="sm:mt-0.5 text-[10.5px] sm:text-[11px] font-mono text-muted-foreground/80">
            {isClosedBool
              ? isVi
                ? "Mở cửa lại lúc 04:00 Thứ 2 (UTC+7)"
                : "Reopens Mon 04:00 UTC+7"
              : primaryRemaining != null
                ? isVi
                  ? `Đóng sau: ${formatDuration(primaryRemaining)}`
                  : `Closes in: ${formatDuration(primaryRemaining)}`
                : isVi
                  ? "Thanh khoản cơ sở"
                  : "Base liquidity"}
          </div>
        </div>
      </div>

      {/* Block B: ICT Smart Money & Killzone (1 col on phone, 5 cols on lg) */}
      <div className="col-span-1 flex flex-col justify-between rounded-xl sm:rounded-2xl border border-border bg-card p-2 sm:p-3.5 lg:col-span-5">
        <div>
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1 text-[10.5px] sm:text-xs font-semibold tracking-wider text-muted-foreground uppercase min-w-0">
              <ZapIcon className="size-3.5 text-warn shrink-0" />
              <span className="truncate hidden sm:inline">ICT Killzone &amp; Silver Bullet</span>
              <span className="truncate sm:hidden">Killzone</span>
            </div>
            <Badge
              variant="outline"
              className={cn(
                "font-mono text-[9.5px] sm:text-[10px] font-bold uppercase shrink-0",
                activeKillzones.length > 0
                  ? "border-warn/40 bg-warn/10 text-warn"
                  : "border-border/50 bg-muted/20 text-muted-foreground",
              )}
            >
              {activeKillzones.length > 0
                ? activeKillzones[0].label.replace(" Killzone", "")
                : isVi
                  ? "Ngoài KZ"
                  : "Idle KZ"}
            </Badge>
          </div>

          <div className="mt-1 sm:mt-1.5">
            <h2 className="text-xs font-extrabold tracking-tight text-foreground sm:text-lg sm:font-black leading-snug">
              {activeKillzones.length > 0
                ? activeKillzones.map((k) => k.label).join(" + ")
                : isVi
                  ? "Ngoài Khung Killzone"
                  : "Outside Killzone"}
            </h2>
            <p className="hidden sm:block mt-0.5 text-xs leading-snug text-muted-foreground line-clamp-2">
              {kzGuidance}
            </p>
          </div>
        </div>

        <div className="mt-1.5 sm:mt-2 flex flex-wrap items-center justify-between gap-1 border-t border-border/30 pt-1.5 sm:pt-2 text-[10.5px] sm:text-[11px]">
          <div className="flex items-center gap-1 font-mono min-w-0">
            <TargetIcon className="size-3 text-info shrink-0" />
            <span className="font-semibold text-info truncate">
              {sbCountdown?.label ?? "Silver Bullet"}
            </span>
            <span className="text-muted-foreground shrink-0">
              {sbCountdown?.status === "active"
                ? isVi
                  ? `(${sbCountdown.min}m)`
                  : `(${sbCountdown.min}m)`
                : sbCountdown?.min != null
                  ? isVi
                    ? `(${sbCountdown.min}m)`
                    : `(in ${sbCountdown.min}m)`
                  : ""}
            </span>
          </div>
          <span className="hidden sm:inline font-mono text-[10px] text-muted-foreground/75">
            {isVi ? "America/New_York (AIO)" : "America/New_York ET"}
          </span>
        </div>
      </div>

      {/* Block C: London - New York Overlap (1 col on phone, 3 cols on lg) */}
      <div className="col-span-1 flex flex-col justify-between rounded-xl sm:rounded-2xl border border-border bg-card p-2 sm:p-3.5 lg:col-span-3">
        <div>
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1 text-[10.5px] sm:text-xs font-semibold tracking-wider text-muted-foreground uppercase min-w-0">
              <FlameIcon
                className={cn(
                  "size-3.5 shrink-0",
                  overlapInfo.isActive ? "text-bull animate-pulse" : "text-muted-foreground",
                )}
              />
              <span className="truncate hidden sm:inline">{isVi ? "Giao Thoa London - NY" : "London - NY Overlap"}</span>
              <span className="truncate sm:hidden">{isVi ? "LDN–NY" : "Overlap"}</span>
            </div>
            <Badge
              variant="outline"
              className={cn(
                "font-mono text-[9px] font-bold uppercase shrink-0",
                overlapInfo.isActive
                  ? "border-bull/40 bg-bull/10 text-bull"
                  : "border-border/40 bg-muted/15 text-muted-foreground",
              )}
            >
              {overlapInfo.isActive ? "70% VOL" : "13-16 UTC"}
            </Badge>
          </div>

          <div className="mt-1 sm:mt-1.5">
            <div className="font-mono text-xs font-extrabold text-foreground sm:text-base sm:font-black leading-snug">
              {overlapInfo.label}
            </div>
            <div className="mt-0.5 text-[10.5px] sm:text-xs text-muted-foreground truncate">
              {overlapInfo.sub}
            </div>
          </div>
        </div>

        <div className="hidden sm:block mt-2 border-t border-border/30 pt-2">
          <p className="text-[11px] leading-tight text-muted-foreground/85">
            {isVi
              ? "Vùng thanh khoản cao nhất 24h, spread tiệm cận 0 pip."
              : "Peak liquidity window, highest volatility & tightest spreads."}
          </p>
        </div>
      </div>
    </div>
  );
}
