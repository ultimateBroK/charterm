"use client";

import { memo, useCallback, useId, useState, useEffect, useMemo } from "react";
import {
  AlertOctagonIcon,
  AlertTriangleIcon,
  CalendarDaysIcon,
  ClockIcon,
  LockIcon,
  TargetIcon,
} from "lucide-react";
import { CollapsibleContent, ToggleChevron } from "@/components/panelui/collapsible-motion";
import { getPresetDisplayName, type RiskGuardCalculation } from "@/lib/mt5/risk-calc";
import {
  Gauge,
  GaugeArc,
  GaugeDot,
  GaugeMarks,
  GaugeNeedle,
  GaugeText,
  GaugeTickFill,
  GaugeTicks,
  GaugeTooltip,
  GaugeTrack,
  GaugeValue,
  GaugeZones,
} from "@/components/gauge";
import { Alert } from "@/components/panelui/alert";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { DurationFlow } from "@/components/desk/rolling-time";
import { getMigratedLocalStorageItem } from "@/lib/common/storage";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { FROSTED_PANEL_CHIP, FROSTED_PANEL_SUBCARD, FROSTED_TOOLTIP_SURFACE } from "@/components/panelui/frosted-surface";

const RAIL_CARD_CHALLENGE_KEY = "charterm:rail-card-challenge";
const LEGACY_RAIL_CARD_CHALLENGE_KEY = "chat-lab:rail-card-challenge";
type ChallengeMetersProps = {
  risk: RiskGuardCalculation | null;
  className?: string;
  defaultCollapsed?: boolean;
};

const RISK_SHIELD_ZONES = [
  { to: 25, color: "var(--bear)" },
  { to: 60, color: "var(--warn)" },
  { to: 100, color: "var(--bull)" },
];

export const ChallengeMeters = memo(function ChallengeMeters({
  risk,
  className,
  defaultCollapsed = false,
}: ChallengeMetersProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const uid = useId().replace(/:/g, "");
  const heroGradId = `cockpit-hero-grad-${uid}`;
  const [isCollapsed, setIsCollapsed] = useState<boolean>(defaultCollapsed);

  useEffect(() => {
    try {
      const saved = getMigratedLocalStorageItem(
        RAIL_CARD_CHALLENGE_KEY,
        LEGACY_RAIL_CARD_CHALLENGE_KEY,
      );
      if (saved !== null) setIsCollapsed(saved === "true" || saved === "1");
    } catch {
      /* ignore */
    }
  }, []);

  const toggleCollapse = useCallback(() => {
    setIsCollapsed((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(RAIL_CARD_CHALLENGE_KEY, next ? "true" : "false");
        } catch {
          /* ignore */
        }
      }
      return next;
    });
  }, []);
  const [showDcaInfo, setShowDcaInfo] = useState(false);
  const [resetTicker, setResetTicker] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setResetTicker((t) => t + 1), 30000);
    return () => clearInterval(timer);
  }, []);

  const liveResetMinutes = useMemo(() => {
    if (!risk?.resetInfo?.nextResetTime) return null;
    const nextMs = new Date(risk.resetInfo.nextResetTime).getTime();
    if (Number.isNaN(nextMs)) return null;
    return Math.max(0, Math.floor((nextMs - Date.now()) / 60000));
  }, [risk?.resetInfo?.nextResetTime, resetTicker]);

  const liveCountdown = useMemo(() => {
    if (liveResetMinutes == null) return risk?.resetInfo?.countdownFormatted || "";
    const hours = Math.floor(liveResetMinutes / 60);
    const minutes = liveResetMinutes % 60;
    return `${hours}h ${minutes}m`;
  }, [liveResetMinutes, risk?.resetInfo?.countdownFormatted]);
  if (!risk) return null;

  // Engine đã tính sẵn progress/buffer — widget chỉ hiển thị, không tự tính lại
  const targetPct = Math.min(
    100,
    Math.max(0, risk.profitTarget.progressPercent)
  );
  const dailyBufferPct = Math.min(
    100,
    Math.max(0, risk.daily.bufferPercent)
  );
  const maxDdBufferPct = Math.min(
    100,
    Math.max(0, risk.maxDrawdown.bufferPercent)
  );

  const statusToColor = (status: RiskGuardCalculation["daily"]["status"]) => {
    if (status === "safe") return "var(--bull)";
    if (status === "warning") return "var(--warn)";
    return "var(--bear)";
  };

  const dailyColor = statusToColor(risk.daily.status);
  const maxDdColor = statusToColor(risk.maxDrawdown.status);

  const moneyFormat = (n: number): Intl.NumberFormatOptions => {
    const val = Math.abs(n);
    return {
      minimumFractionDigits: val % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    };
  };

  const fmtMoney = (n: number) => {
    const val = Math.abs(n);
    return `$${val.toLocaleString(undefined, moneyFormat(val))}`;
  };

  const fmtSignedPnl = (n: number) => {
    if (Math.abs(n) < 0.005) return "$0";
    return n < 0 ? `-${fmtMoney(n)}` : `+${fmtMoney(n)}`;
  };

  const hasDailyLimit = risk.daily.limitAmount > 0 && risk.daily.limitPercent > 0;
  const isMaxDdBreached =
    risk.maxDrawdown.status === "breached" ||
    (risk.maxDrawdown.limitAmount > 0 && risk.maxDrawdown.bufferRemaining <= 0);
  const isDailyBreached =
    hasDailyLimit &&
    (risk.daily.status === "breached" || risk.daily.bufferRemaining <= 0);
  const isDailyDanger =
    hasDailyLimit &&
    !isDailyBreached &&
    (risk.daily.status === "danger" || risk.daily.remainingInR < 1);
  const isDailyWarning =
    hasDailyLimit && !isDailyBreached && !isDailyDanger && risk.daily.status === "warning";

  const phase = risk.config?.phase || "phase1";
  const hasNoTarget = phase === "funded" || risk.profitTarget.targetPercent === 0;

  const phaseBadge = (() => {
    switch (phase) {
      case "phase1":
        return {
          label: isVi ? "Phase 1: Đánh giá" : "Phase 1: Evaluation",
          shortLabel: "P1",
          variant: "outline" as const,
        };
      case "phase2":
        return {
          label: isVi ? "Phase 2: Xác minh" : "Phase 2: Verification",
          shortLabel: "P2",
          variant: "outline" as const,
        };
      case "phase3":
        return {
          label: isVi ? "Phase 3: Thử thách 3" : "Phase 3: Challenge 3",
          shortLabel: "P3",
          variant: "outline" as const,
        };
      case "funded":
      default:
        return {
          label: isVi ? "Funded: Tài khoản thật" : "Funded: Live",
          shortLabel: "LIVE",
          variant: "secondary" as const,
        };
    }
  })();

  const modelDisplayName =
    risk.selectedModel
      ? (isVi ? risk.selectedModel.nameVi : risk.selectedModel.name)
      : (getPresetDisplayName(risk, isVi ? "vi" : "en") || risk.config?.firm?.toUpperCase() || (isVi ? "Tài khoản Quỹ" : "Prop Firm"));

  return (
    <section
      className={cn(
        "flex flex-col gap-2.5 px-3.5 py-3 text-card-foreground",
        className
      )}
    >
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground font-medium min-h-5">
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <span className="truncate text-foreground font-semibold tracking-tight" title={isVi ? "Thách thức quỹ" : "Prop Firm Challenge"}>
            {isVi ? "Thách thức quỹ" : "Prop Firm Challenge"}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {risk.overallStatus === "safe" ? (
            <span className="text-micro font-medium text-muted-foreground whitespace-nowrap">
              {isVi ? "An toàn" : "Safe"}
            </span>
          ) : (
            <Badge
              variant={risk.overallStatus === "warning" ? "warning" : "destructive"}
              size="sm"
              className="font-medium whitespace-nowrap"
            >
              {risk.overallStatus === "warning"
                ? (isVi ? "Cảnh báo" : "Warning")
                : risk.overallStatus === "danger"
                  ? (isVi ? "Nguy hiểm" : "Danger")
                  : (isVi ? "Vi phạm" : "Breached")}
            </Badge>
          )}
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={toggleCollapse}
            aria-expanded={!isCollapsed}
            className="size-5 text-muted-foreground transition-colors duration-150"
            title={isCollapsed ? (isVi ? "Mở rộng" : "Expand") : (isVi ? "Thu gọn" : "Collapse")}
            aria-label={isCollapsed ? (isVi ? "Mở rộng khối thách thức quỹ" : "Expand challenge meters") : (isVi ? "Thu gọn khối thách thức quỹ" : "Collapse challenge meters")}
          >
            <ToggleChevron open={!isCollapsed} className="size-3.5" />
          </Button>
        </div>
      </div>

      <CollapsibleContent open={!isCollapsed} keepMountedAfterOpen innerClassName="flex flex-col gap-1.5">
          {/* Flat Model & Target Strip — single line without repeating phase */}
          <div className="flex items-center justify-between gap-x-2 px-0.5 text-caption">
            <span className="font-medium text-foreground truncate" title={modelDisplayName}>
              {modelDisplayName}
            </span>
            <div className="flex items-center gap-1 text-micro shrink-0">
              {hasNoTarget ? (
                <span className="text-bull font-medium whitespace-nowrap">
                  {isVi ? "Không áp target" : "No Target"}
                </span>
              ) : (
                <span className="text-muted-foreground whitespace-nowrap font-mono tabular-nums">
                  Target: <strong className="text-foreground font-medium">{risk.profitTarget.targetPercent}%</strong>
                </span>
              )}
            </div>
          </div>

          {/* 1. Asymmetric Hero Avionics Telemetry Pod: Calibrated 230° Dial + Pointer + LED Tick Ring */}
          {(() => {
            const heroAccent = hasNoTarget
              ? risk.profitTarget.currentProfit >= 0
                ? "var(--bull)"
                : "var(--bear)"
              : "var(--primary)";
            const heroStartColor = hasNoTarget
              ? risk.profitTarget.currentProfit >= 0
                ? "color-mix(in oklab, var(--bull) 62%, var(--info))"
                : "color-mix(in oklab, var(--bear) 68%, var(--warn))"
              : "color-mix(in oklab, var(--primary) 65%, var(--info))";
            const progressRatioLabel = hasNoTarget
              ? (isVi ? "Tài khoản thật, không áp target" : "Live Account, no target")
              : `${risk.profitTarget.currentProfit >= 0 ? fmtMoney(risk.profitTarget.currentProfit) : `-${fmtMoney(risk.profitTarget.currentProfit)}`} / ${fmtMoney(risk.profitTarget.targetAmount)}`;

            return (
              <div className="py-1.5 grid grid-cols-[minmax(7.5rem,42%)_minmax(0,1fr)] items-center gap-3">
                {/* Left: 230° Calibrated Precision Dial */}
                <div className="w-full max-w-[8rem] h-[5.75rem] relative flex items-center justify-center shrink-0">
                  <Gauge
                    value={hasNoTarget ? (risk.profitTarget.currentProfit >= 0 ? 100 : 0) : targetPct}
                    min={0}
                    max={100}
                    startAngle={65}
                    endAngle={295}
                    fit="content"
                    padding={42}
                    transition={{ type: "spring", visualDuration: 0.5, bounce: 0.1 }}
                    className="w-full h-full"
                    aria-label={hasNoTarget ? (isVi ? "Lợi nhuận ròng" : "Net P&L") : (isVi ? "Tiến độ mục tiêu lợi nhuận" : "Profit target progress")}
                  >
                    <defs>
                      <linearGradient id={heroGradId} x1="0%" y1="100%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor={heroStartColor} />
                        <stop offset="100%" stopColor={heroAccent} />
                      </linearGradient>
                    </defs>

                    <GaugeTickFill
                      count={32}
                      length={7}
                      litLength={11}
                      width={2.4}
                      offset={24}
                      color={heroAccent}
                      dimColor="color-mix(in oklab, var(--muted-foreground) 18%, transparent)"
                    />
                    <GaugeTicks
                      count={4}
                      length={14}
                      width={3}
                      offset={24}
                      color="var(--muted-foreground)"
                      opacity={0.55}
                    />
                    <GaugeTrack
                      width={2}
                      offset={-18}
                      color="var(--foreground)"
                      opacity={0.08}
                      cap="round"
                    />
                    <GaugeTrack
                      width={15}
                      color="var(--foreground)"
                      opacity={0.11}
                      cap="round"
                    />
                    <GaugeArc
                      width={15}
                      color={`url(#${heroGradId})`}
                      cap="round"
                    />
                    <GaugeNeedle
                      style="pointer"
                      length={0.94}
                      width={7}
                      tail={0}
                      gap={118}
                      color="var(--foreground)"
                    />
                    <GaugeDot
                      radius={6}
                      color="var(--foreground)"
                      halo={3.5}
                      haloColor={heroAccent}
                    />

                    <GaugeValue
                      y={-14}
                      fontSize={hasNoTarget ? 54 : 74}
                      weight="bold"
                      font="mono"
                      className={cn(
                        "font-bold tracking-tight tabular-nums",
                        hasNoTarget
                          ? risk.profitTarget.currentProfit >= 0
                            ? "fill-bull"
                            : "fill-bear"
                          : "fill-foreground"
                      )}
                      format={(v) => {
                        if (hasNoTarget) {
                          return risk.profitTarget.currentProfit >= 0
                            ? `+${fmtMoney(risk.profitTarget.currentProfit)}`
                            : `-${fmtMoney(risk.profitTarget.currentProfit)}`;
                        }
                        return `${v.toFixed(1)}%`;
                      }}
                    />
                    <GaugeText
                      y={52}
                      fontSize={38}
                      className="fill-muted-foreground font-semibold tracking-wider"
                    >
                      {hasNoTarget
                        ? (isVi ? "LIVE" : "LIVE")
                        : (isVi ? "MỤC TIÊU" : "TARGET")}
                    </GaugeText>

                    <GaugeTooltip
                      position="value"
                      className={cn("rounded-lg px-2.5 py-1.5", FROSTED_TOOLTIP_SURFACE)}
                    >
                      {() => (
                        <div className="flex flex-col gap-0.5 text-micro">
                          <span className="text-micro font-semibold text-muted-foreground">
                            {hasNoTarget
                              ? (isVi ? "Lợi nhuận ròng" : "Net P&L")
                              : (isVi ? "Mục tiêu lợi nhuận" : "Profit Target")}
                          </span>
                          <span className="font-mono font-semibold tabular-nums">
                            {hasNoTarget
                              ? `${risk.profitTarget.currentProfit >= 0 ? "+" : "-"}${fmtMoney(risk.profitTarget.currentProfit)}`
                              : `${targetPct.toFixed(1)}% (${risk.profitTarget.currentProfit >= 0 ? "+" : "-"}${fmtMoney(risk.profitTarget.currentProfit)} / ${fmtMoney(risk.profitTarget.targetAmount)})`}
                          </span>
                        </div>
                      )}
                    </GaugeTooltip>
                  </Gauge>
                </div>

                {/* Right: Crisp HTML Telemetry Stack — zero SVG text squishing */}
                <div className="flex flex-col gap-1.5 min-w-0">
                  <div className="flex items-center gap-1 text-micro font-semibold text-muted-foreground">
                    <TargetIcon className="size-3 text-muted-foreground shrink-0" />
                    <span className="truncate">
                      {hasNoTarget
                        ? (isVi ? "Lợi Nhuận Ròng" : "Net Profit & Loss")
                        : (isVi ? "Mục Tiêu" : "Profit Target")}
                    </span>
                  </div>

                  <div
                    className={cn(
                      "font-medium text-muted-foreground leading-tight",
                      hasNoTarget ? "text-xs" : "text-micro font-mono tabular-nums whitespace-nowrap"
                    )}
                  >
                    {progressRatioLabel}
                  </div>

                  {!hasNoTarget && (
                    <div className="relative h-1 w-full rounded-full bg-muted/80 dark:bg-white/[0.07] overflow-hidden" aria-hidden="true">
                      <span
                        className="block h-full rounded-full bg-primary transition-[width] duration-300 ease-out"
                        style={{ width: `${Math.max(targetPct > 0 ? 2 : 0, targetPct).toFixed(1)}%` }}
                      />
                      <span className="absolute inset-y-0 left-1/2 w-px bg-background/80" />
                    </div>
                  )}

                  <div className="flex flex-col gap-1 pt-1.5 border-t border-border/50 text-xs">
                    <div className="flex items-center justify-between gap-1 min-w-0">
                      <span className="text-micro text-muted-foreground truncate">
                        {hasNoTarget ? (isVi ? "Lợi nhuận:" : "Net P&L:") : (isVi ? "Đạt:" : "Achieved:")}
                      </span>
                      <span
                        className={cn(
                          "font-mono font-bold tabular-nums text-xs whitespace-nowrap shrink-0",
                          risk.profitTarget.currentProfit < 0 ? "text-bear" : "text-bull"
                        )}
                      >
                        <RollingNumber
                          value={risk.profitTarget.currentProfit}
                          format={{
                            style: "currency",
                            currency: "USD",
                            signDisplay: "exceptZero",
                            ...moneyFormat(risk.profitTarget.currentProfit),
                          }}
                          className="font-mono"
                        />
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-1 min-w-0">
                      <span className="text-micro text-muted-foreground truncate">
                        {hasNoTarget ? (isVi ? "Trạng thái:" : "Status:") : (isVi ? "Thiếu:" : "Remaining:")}
                      </span>
                      <span
                        className={cn(
                          "font-bold text-xs whitespace-nowrap shrink-0",
                          hasNoTarget ? "text-bull font-semibold" : "font-mono tabular-nums text-foreground"
                        )}
                      >
                        {hasNoTarget ? (
                          isVi ? "Tài khoản thật" : "Live Account"
                        ) : (
                          <RollingNumber
                            value={Math.abs(risk.profitTarget.remainingAmount)}
                            format={{
                              style: "currency",
                              currency: "USD",
                              ...moneyFormat(risk.profitTarget.remainingAmount),
                            }}
                            className="font-mono"
                          />
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* 2. Unified Open Twin Risk Shield Strip (eliminates hollow card gap) */}
          <div className="grid grid-cols-2 divide-x divide-border/60 border-t border-border/60 pt-3">
            {/* Dial 3A: Khiên Ngày */}
            <div className="pr-3 flex flex-col items-center min-w-0">
              <div className="w-full max-w-[6.75rem] h-[4.875rem] relative flex items-center justify-center">
                <Gauge
                  value={dailyBufferPct}
                  min={0}
                  max={100}
                  startAngle={65}
                  endAngle={295}
                  fit="content"
                  padding={34}
                  transition={{ type: "spring", visualDuration: 0.5, bounce: 0.1 }}
                  className="w-full h-full"
                  aria-label={isVi ? "Giới hạn lỗ ngày" : "Daily Loss Limit"}
                >
                  <GaugeZones
                    zones={RISK_SHIELD_ZONES}
                    width={5}
                    offset={21}
                    gap={4}
                    opacity={0.24}
                    endCap="round"
                  />
                  <GaugeMarks
                    values={[25, 60]}
                    length={10}
                    width={2.5}
                    offset={21}
                    color="var(--card)"
                  />
                  <GaugeTickFill
                    count={20}
                    length={4.5}
                    litLength={7.5}
                    width={2.2}
                    offset={-16}
                    color={
                      risk.daily.status === "safe"
                        ? "color-mix(in oklab, var(--muted-foreground) 45%, transparent)"
                        : dailyColor
                    }
                    dimColor="color-mix(in oklab, var(--muted-foreground) 18%, transparent)"
                  />
                  <GaugeTrack width={14} color="var(--foreground)" opacity={0.11} cap="round" />
                  <GaugeArc width={14} color={dailyColor} cap="round" />
                  <GaugeDot radius={5} color="var(--foreground)" halo={3} haloColor={dailyColor} />
                  <GaugeText
                    y={-14}
                    fontSize={74}
                    weight="bold"
                    font="mono"
                    className="fill-foreground font-bold tabular-nums"
                  >
                    {`${risk.daily.remainingInR.toFixed(1)}R`}
                  </GaugeText>
                  <GaugeText
                    y={52}
                    fontSize={46}
                    font="mono"
                    className="fill-foreground/80 font-semibold tabular-nums"
                  >
                    {`${Math.round(dailyBufferPct)}%`}
                  </GaugeText>
                  <GaugeTooltip
                    position="top"
                    className={cn("rounded-lg px-2.5 py-1.5", FROSTED_TOOLTIP_SURFACE)}
                  >
                    {() => (
                      <div className="flex flex-col gap-0.5 text-micro">
                        <span className="text-micro font-medium text-muted-foreground">
                          {isVi ? "Giới hạn lỗ ngày" : "Daily Loss Limit"}
                        </span>
                        <span className="font-semibold">
                          {isVi ? "Đệm: " : "Buffer: "}
                          <span className="font-mono tabular-nums">
                            {`${fmtMoney(risk.daily.bufferRemaining)} (${Math.round(dailyBufferPct)}%)`}
                          </span>
                        </span>
                        <span className="text-micro text-muted-foreground">
                          {isVi ? "Sàn vi phạm: " : "Floor: "}
                          <span className="font-mono tabular-nums">
                            {fmtMoney(risk.daily.breachThresholdLevel)}
                          </span>
                          {", 1R = "}
                          <span className="font-mono tabular-nums">
                            {fmtMoney(risk.config.oneRAmount)}
                          </span>
                        </span>
                      </div>
                    )}
                  </GaugeTooltip>
                </Gauge>
              </div>
              <span className="text-micro font-medium text-muted-foreground whitespace-nowrap">
                {isVi ? "Giới hạn lỗ ngày" : "Daily Loss Limit"}
              </span>
              <div className="flex items-center justify-center gap-1 text-xs mt-0.5 max-w-full min-w-0 whitespace-nowrap">
                <span className="text-muted-foreground text-micro shrink-0">{isVi ? "Đệm:" : "Buffer:"}</span>
                <span className="font-mono font-bold text-foreground tabular-nums whitespace-nowrap shrink-0">
                  <RollingNumber
                    value={Math.abs(risk.daily.bufferRemaining)}
                    format={{
                      style: "currency",
                      currency: "USD",
                      ...moneyFormat(risk.daily.bufferRemaining),
                    }}
                    className="font-mono"
                  />
                </span>
              </div>

              {/* Quiet inline Reset Countdown tag */}
              <div
                className="flex items-center justify-center gap-1 text-micro w-full py-0.5 text-muted-foreground mt-1 cursor-default hover:text-foreground transition-colors"
                title={`${isVi ? "Giờ reset hạn mức ngày:" : "Daily limit reset at:"} ${risk.resetInfo?.resetTimeLocalFormatted?.replace(" GMT+7", isVi ? " VN" : " ICT") || (isVi ? "05:00 VN" : "05:00 ICT")}${liveCountdown ? ` (${isVi ? `còn ${liveCountdown}` : `${liveCountdown} left`})` : ""}\n${(isVi ? risk.resetInfo?.ruleExplanationVi : risk.resetInfo?.ruleExplanationEn) || ""}\n${isVi ? "Vốn đầu ngày:" : "Day start:"} ${fmtMoney(risk.daily.startingCapital)}\n${isVi ? "Sàn vi phạm:" : "Breach floor:"} ${fmtMoney(risk.daily.breachThresholdLevel)}`}
              >
                <ClockIcon className="size-3 shrink-0 text-muted-foreground/80" />
                <span className="text-muted-foreground font-medium whitespace-nowrap">
                  {isVi ? "Reset" : "Reset"}
                </span>
                <span className="font-mono text-foreground font-semibold tabular-nums whitespace-nowrap">
                  {liveResetMinutes != null ? (
                    <DurationFlow
                      totalMinutes={liveResetMinutes}
                      showZeroMinutes
                      className="font-mono"
                    />
                  ) : (
                    liveCountdown || "--"
                  )}
                </span>
              </div>

              {/* Soft Pause Badge if daily pause model reached breach */}
              {risk.daily.isSoftPause && (risk.daily.status === "breached" || risk.daily.bufferRemaining <= 0) && (
                <Badge variant="warning" size="sm" className="mt-1 w-full justify-center text-micro font-semibold">
                  <ClockIcon className="w-2.5 h-2.5 shrink-0" />
                  <span className="truncate">{isVi ? "Tạm dừng (Mở lại sau reset)" : "Paused (Resumes after reset)"}</span>
                </Badge>
              )}

              <div className="text-micro w-full flex flex-col gap-1 pt-1.5 mt-1.5 border-t border-border-subtle">
                <div className="flex items-center justify-between gap-1 min-w-0 text-muted-foreground">
                  <span className="truncate">{isVi ? "Hạn mức:" : "Limit:"}</span>
                  <span className="font-mono font-medium text-foreground tabular-nums whitespace-nowrap shrink-0">
                    {fmtMoney(risk.daily.limitAmount)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-1 min-w-0 text-muted-foreground">
                  <span className="truncate">
                    {isVi ? (risk.todayPnl < 0 ? "Lỗ:" : "Lãi:") : (risk.todayPnl < 0 ? "Loss:" : "Profit:")}
                  </span>
                  <span
                    className={cn(
                      "font-mono font-semibold tabular-nums whitespace-nowrap shrink-0",
                      risk.todayPnl < 0 ? "text-bear" : risk.todayPnl > 0 ? "text-bull" : "text-foreground"
                    )}
                  >
                    {fmtSignedPnl(risk.todayPnl)}
                  </span>
                </div>
                <div
                  className="flex items-center justify-between gap-1 text-muted-foreground min-w-0"
                  title={isVi ? "Đã chốt kể từ giờ reset" : "Realized since reset"}
                >
                  <span className="truncate">{isVi ? "Chốt:" : "Clsd:"}</span>
                  <span className={cn("font-mono tabular-nums font-medium whitespace-nowrap shrink-0", risk.daily.closedPnlToday < 0 ? "text-bear" : risk.daily.closedPnlToday > 0 ? "text-bull" : "text-muted-foreground")}>
                    {fmtSignedPnl(risk.daily.closedPnlToday)}
                  </span>
                </div>
                <div
                  className="flex items-center justify-between gap-1 text-muted-foreground min-w-0"
                  title={isVi ? "Lãi/lỗ các lệnh đang mở" : "Floating PnL of open positions"}
                >
                  <span className="truncate">{isVi ? "Nổi:" : "Flt:"}</span>
                  <span className={cn("font-mono tabular-nums font-medium whitespace-nowrap shrink-0", risk.daily.floatingPnlToday < 0 ? "text-bear" : risk.daily.floatingPnlToday > 0 ? "text-bull" : "text-muted-foreground")}>
                    {fmtSignedPnl(risk.daily.floatingPnlToday)}
                  </span>
                </div>
              </div>
            </div>

            {/* Dial 3B: Khiên Tổng */}
            <div className="pl-3 flex flex-col items-center min-w-0">
              <div className="w-full max-w-[6.75rem] h-[4.875rem] relative flex items-center justify-center">
                <Gauge
                  value={maxDdBufferPct}
                  min={0}
                  max={100}
                  startAngle={65}
                  endAngle={295}
                  fit="content"
                  padding={34}
                  transition={{ type: "spring", visualDuration: 0.5, bounce: 0.1 }}
                  className="w-full h-full"
                  aria-label={isVi ? "Sụt giảm tối đa" : "Max Drawdown"}
                >
                  <GaugeZones
                    zones={RISK_SHIELD_ZONES}
                    width={5}
                    offset={21}
                    gap={4}
                    opacity={0.24}
                    endCap="round"
                  />
                  <GaugeMarks
                    values={[25, 60]}
                    length={10}
                    width={2.5}
                    offset={21}
                    color="var(--card)"
                  />
                  <GaugeTickFill
                    count={20}
                    length={4.5}
                    litLength={7.5}
                    width={2.2}
                    offset={-16}
                    color={
                      risk.maxDrawdown.status === "safe"
                        ? "color-mix(in oklab, var(--muted-foreground) 45%, transparent)"
                        : maxDdColor
                    }
                    dimColor="color-mix(in oklab, var(--muted-foreground) 18%, transparent)"
                  />
                  <GaugeTrack width={14} color="var(--foreground)" opacity={0.11} cap="round" />
                  <GaugeArc width={14} color={maxDdColor} cap="round" />
                  <GaugeDot radius={5} color="var(--foreground)" halo={3} haloColor={maxDdColor} />
                  <GaugeText
                    y={-14}
                    fontSize={74}
                    weight="bold"
                    font="mono"
                    className="fill-foreground font-bold tabular-nums"
                  >
                    {`${risk.maxDrawdown.remainingInR.toFixed(1)}R`}
                  </GaugeText>
                  <GaugeText
                    y={52}
                    fontSize={46}
                    font="mono"
                    className="fill-foreground/80 font-semibold tabular-nums"
                  >
                    {`${Math.round(maxDdBufferPct)}%`}
                  </GaugeText>
                  <GaugeTooltip
                    position="top"
                    className={cn("rounded-lg px-2.5 py-1.5", FROSTED_TOOLTIP_SURFACE)}
                  >
                    {() => (
                      <div className="flex flex-col gap-0.5 text-micro">
                        <span className="text-micro font-medium text-muted-foreground">
                          {isVi ? "Sụt giảm tối đa" : "Max Drawdown"}
                        </span>
                        <span className="font-semibold">
                          {isVi ? "Đệm: " : "Buffer: "}
                          <span className="font-mono tabular-nums">
                            {`${fmtMoney(risk.maxDrawdown.bufferRemaining)} (${Math.round(maxDdBufferPct)}%)`}
                          </span>
                        </span>
                        <span className="text-micro text-muted-foreground">
                          {isVi ? "Sàn vi phạm: " : "Floor: "}
                          <span className="font-mono tabular-nums">
                            {fmtMoney(risk.maxDrawdown.breachThresholdLevel)}
                          </span>
                          {", 1R = "}
                          <span className="font-mono tabular-nums">
                            {fmtMoney(risk.config.oneRAmount)}
                          </span>
                        </span>
                      </div>
                    )}
                  </GaugeTooltip>
                </Gauge>
              </div>
              <span className="text-micro font-medium text-muted-foreground whitespace-nowrap">
                {isVi ? "Sụt giảm tối đa" : "Max Drawdown"}
              </span>
              <div className="flex items-center justify-center gap-1 text-xs mt-0.5 max-w-full min-w-0 whitespace-nowrap">
                <span className="text-muted-foreground text-micro shrink-0">{isVi ? "Đệm:" : "Buffer:"}</span>
                <span className="font-mono font-bold text-foreground tabular-nums whitespace-nowrap shrink-0">
                  <RollingNumber
                    value={Math.abs(risk.maxDrawdown.bufferRemaining)}
                    format={{
                      style: "currency",
                      currency: "USD",
                      ...moneyFormat(risk.maxDrawdown.bufferRemaining),
                    }}
                    className="font-mono"
                  />
                </span>
              </div>
              <div className="flex items-center justify-center gap-1 text-micro w-full py-0.5 text-muted-foreground mt-1 whitespace-nowrap">
                <span className="font-medium">{isVi ? "Loại:" : "Type:"}</span>
                <span className="font-semibold text-foreground">
                  {risk.config.drawdownType === "trailing_eod"
                    ? (isVi ? "Trailing EOD" : "Trailing EOD")
                    : risk.config.drawdownType === "trailing_equity"
                      ? (isVi ? "Trailing vốn" : "Trailing Equity")
                      : risk.config.drawdownType === "trailing_closed_balance"
                        ? (isVi ? "Trailing số dư" : "Trailing Balance")
                        : risk.config.drawdownType === "daily_pause"
                          ? (isVi ? "Tạm dừng ngày" : "Daily Pause")
                          : (isVi ? "Cố định" : "Static")}
                </span>
              </div>
              <div className="text-micro w-full flex flex-col gap-1 pt-1.5 mt-1.5 border-t border-border-subtle">
                <div className="flex items-center justify-between gap-1 min-w-0 text-muted-foreground">
                  <span className="truncate">Max DD:</span>
                  <span className="font-mono font-medium text-foreground tabular-nums whitespace-nowrap shrink-0">
                    {fmtMoney(risk.maxDrawdown.limitAmount)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-1 min-w-0 text-muted-foreground">
                  <span className="truncate">{isVi ? "Sàn:" : "Floor:"}</span>
                  <span className="font-mono font-medium text-foreground tabular-nums whitespace-nowrap shrink-0">
                    {fmtMoney(risk.maxDrawdown.breachThresholdLevel)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-1 min-w-0 text-muted-foreground">
                  <span className="truncate">{isVi ? "Khoảng cách:" : "Cushion:"}</span>
                  <span className="font-mono font-medium text-foreground tabular-nums whitespace-nowrap shrink-0">
                    {risk.currentEquity > 0
                      ? `${((Math.max(0, risk.maxDrawdown.bufferRemaining) / risk.currentEquity) * 100).toFixed(1)}%`
                      : "--"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-1 min-w-0 text-muted-foreground">
                  <span className="truncate">1R:</span>
                  <span className="font-mono font-medium text-muted-foreground tabular-nums whitespace-nowrap shrink-0">
                    {fmtMoney(risk.config.oneRAmount)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 3. Open Hairline Flight Recorder Footer (Account Age + Discipline) */}
          <div className="border-t border-border/60 pt-2 divide-y divide-border/50 text-caption font-sans">
            <div className="pb-1 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-muted-foreground shrink-0">
                <CalendarDaysIcon className="size-3.5 text-muted-foreground shrink-0" />
                <span className="whitespace-nowrap">{isVi ? "Tuổi tài khoản:" : "Account age:"}</span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <span className="text-foreground font-semibold tabular-nums whitespace-nowrap">
                  {risk.accountAgeDays > 0 ? (
                    <span className="inline-flex items-baseline">
                      <RollingNumber value={risk.accountAgeDays} />
                      <span className="font-sans font-normal text-muted-foreground">{isVi ? "\u00a0ngày" : risk.accountAgeDays === 1 ? "\u00a0day" : "\u00a0days"}</span>
                    </span>
                  ) : (
                    isVi ? "Chưa vào lệnh" : "No trades"
                  )}
                </span>
                {risk.firstTradeDate && (
                  <span className="text-micro text-muted-foreground font-normal whitespace-nowrap">
                    ({isVi ? "từ " : "since "}
                    <span className="font-mono tabular-nums">{risk.firstTradeDate}</span>)
                  </span>
                )}
              </div>
            </div>

            {isMaxDdBreached ? (
              <div className="p-1">
                <Alert tone="destructive" variant="plain" className="px-2 py-1">
                  <Alert.Icon>
                    <LockIcon className="size-3 shrink-0" />
                  </Alert.Icon>
                  <Alert.Title className="text-xs font-semibold">
                    {isVi ? "KHÓA: Chạm giới hạn lỗ tối đa" : "LOCKED: Max drawdown limit hit"}
                  </Alert.Title>
                </Alert>
              </div>
            ) : isDailyBreached ? (
              <div className="p-1">
                {risk.daily.isSoftPause ? (
                  <Alert tone="warning" variant="plain" className="px-2 py-1">
                    <Alert.Icon>
                      <ClockIcon className="size-3 shrink-0" />
                    </Alert.Icon>
                    <Alert.Title className="text-xs font-semibold">
                      {isVi ? "TẠM DỪNG NGÀY (Mở lại sau reset)" : "DAILY PAUSE (Resumes after reset)"}
                    </Alert.Title>
                  </Alert>
                ) : (
                  <Alert tone="destructive" variant="plain" className="px-2 py-1">
                    <Alert.Icon>
                      <LockIcon className="size-3 shrink-0" />
                    </Alert.Icon>
                    <Alert.Title className="text-xs font-semibold">
                      {isVi ? "KHÓA: Chạm giới hạn lỗ ngày" : "LOCKED: Daily loss limit hit"}
                    </Alert.Title>
                  </Alert>
                )}
              </div>
            ) : isDailyDanger ? (
              <div className="p-1">
                {risk.daily.isSoftPause ? (
                  <Alert tone="warning" variant="plain" className="px-2 py-1">
                    <Alert.Icon>
                      <ClockIcon className="size-3 shrink-0" />
                    </Alert.Icon>
                    <Alert.Title className="text-xs font-semibold">
                      {isVi
                        ? `SÁT TẠM DỪNG: Còn ${risk.daily.remainingInR.toFixed(1)}R (${Math.round(dailyBufferPct)}%)`
                        : `NEAR PAUSE: ${risk.daily.remainingInR.toFixed(1)}R left (${Math.round(dailyBufferPct)}%)`}
                    </Alert.Title>
                  </Alert>
                ) : (
                  <Alert tone="destructive" variant="plain" className="px-2 py-1">
                    <Alert.Icon>
                      <AlertOctagonIcon className="size-3 shrink-0" />
                    </Alert.Icon>
                    <Alert.Title className="text-xs font-medium">
                      {isVi
                        ? `Nguy hiểm: sát giới hạn ngày (còn ${risk.daily.remainingInR.toFixed(1)}R)`
                        : `Danger: near daily limit (${risk.daily.remainingInR.toFixed(1)}R left)`}
                    </Alert.Title>
                  </Alert>
                )}
              </div>
            ) : isDailyWarning ? (
              <div
                className="px-2 py-1 flex items-center justify-between gap-2"
                title={`1R = ${fmtMoney(risk.config.oneRAmount)}`}
              >
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <AlertTriangleIcon className="size-3.5 shrink-0" />
                  <span className="whitespace-nowrap">{isVi ? "Còn lại hôm nay:" : "Remaining today:"}</span>
                </div>
                <span className="text-warn font-medium tabular-nums whitespace-nowrap shrink-0">
                  {isVi
                    ? `${risk.daily.remainingInR.toFixed(1)}R (${Math.round(dailyBufferPct)}%)`
                    : `${risk.daily.remainingInR.toFixed(1)}R (${Math.round(dailyBufferPct)}%)`}
                </span>
              </div>
            ) : !hasDailyLimit ? (
              <div className="px-2 py-1 flex items-center justify-between gap-2 text-muted-foreground">
                <span className="whitespace-nowrap">{isVi ? "Giới hạn ngày:" : "Daily limit:"}</span>
                <span className="text-foreground font-medium whitespace-nowrap shrink-0">
                  {isVi ? "Không giới hạn" : "None"}
                </span>
              </div>
            ) : null}
          </div>

          {/* Averaging-down warning shown only when risk status is elevated */}
          {risk.overallStatus !== "safe" && (
          <div className="flex flex-col gap-1">
            <Button
              variant="outline"
              size="sm"
              aria-expanded={showDcaInfo}
              onClick={() => setShowDcaInfo((prev) => !prev)}
              className={cn("w-full h-auto px-2 py-1 rounded-lg justify-between text-caption hover:not-disabled:text-foreground text-left font-sans transition-colors duration-150", FROSTED_PANEL_CHIP)}
            >
              <div className="flex items-center gap-1.5 font-medium min-w-0">
                <AlertOctagonIcon className="size-3.5 shrink-0" />
                <span className="truncate">{isVi ? "Không nhồi lệnh lỗ (Mục 8.7)" : "No averaging down (Rule 8.7)"}</span>
              </div>
              <ToggleChevron open={showDcaInfo} className="size-3.5 text-muted-foreground shrink-0" />
            </Button>

            <CollapsibleContent open={showDcaInfo}>
              <div className={cn("p-2 rounded-lg text-xs text-foreground/90 leading-relaxed font-sans", FROSTED_PANEL_SUBCARD)}>
                {isVi
                  ? "Không nhồi thêm lệnh khi giá đi ngược. Nhồi 3–5 lệnh biến rủi ro 0.5% thành 4.5%–10% tài khoản. Giữ nguyên stop loss cố định."
                  : "Do not add to losing trades. Adding 3 to 5 orders turns 0.5% risk into 4.5% to 10% drawdown. Keep your stop loss fixed."}
              </div>
            </CollapsibleContent>
          </div>
          )}
      </CollapsibleContent>
    </section>
  );
});
