"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ClockIcon, ShieldAlertIcon, ShieldCheckIcon } from "lucide-react";
import { useMt5Connection } from "@/lib/mt5/use-mt5-connection";
import type { RiskGuardCalculation } from "@/lib/mt5/risk-calc-types";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/panelui/badge";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { TimeFlow } from "@/components/desk/rolling-time";

type StatusBarProps = {
  riskPerTrade?: string;
  maxDailyRisk?: string;
  spreadPip?: number | string;
  sessionName?: string;
  risk?: RiskGuardCalculation | null;
  isMarketClosed?: boolean;
  activeKillzone?: string | null;
  activeSilverBullet?: string | null;
  reopenCountdown?: string | null;
  onOpenPortfolio?: () => void;
  onOpenMacro?: () => void;
  centerSlot?: ReactNode;
  className?: string;
};

type ClockSnapshot = {
  ny: string;
  utc: string;
  h7: string;
};

const NY_FORMATTER =
  typeof Intl !== "undefined"
    ? new Intl.DateTimeFormat("en-GB", {
        timeZone: "America/New_York",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      })
    : null;

function formatNyTime(now: Date): string {
  try {
    if (NY_FORMATTER) {
      return NY_FORMATTER.format(now);
    }
  } catch {
    /* fallback to fixed EST offset below */
  }
  return new Date(now.getTime() - 5 * 3600_000).toISOString().slice(11, 19);
}

function formatSignedUsd(amount: number): string {
  const abs = Math.abs(amount);
  const formatted =
    abs >= 100
      ? Math.round(abs).toLocaleString("en-US")
      : abs.toFixed(2).replace(/\.00$/, "");
  return amount >= 0 ? `+$${formatted}` : `-$${formatted}`;
}

type StatusSegmentProps = {
  children: ReactNode;
  onClick?: () => void;
  title?: string;
  className?: string;
  "data-slot"?: string;
  "aria-live"?: "off" | "polite" | "assertive";
};

function StatusSegment({
  children,
  onClick,
  title,
  className,
  "data-slot": dataSlot,
  "aria-live": ariaLive,
}: StatusSegmentProps) {
  const baseClass = cn(
    "inline-flex items-center gap-1.5 h-full px-1.5 transition-colors duration-150 shrink-0",
    onClick &&
      "cursor-pointer hover:bg-foreground/[0.045] hover:text-foreground focus-visible:outline-none focus-visible:bg-foreground/[0.06] focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring",
    className,
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        title={title}
        data-slot={dataSlot}
        aria-live={ariaLive}
        className={baseClass}
      >
        {children}
      </button>
    );
  }

  return (
    <div
      title={title}
      data-slot={dataSlot}
      aria-live={ariaLive}
      className={baseClass}
    >
      {children}
    </div>
  );
}

function StatusDivider({ className }: { className?: string }) {
  return (
    <span
      className={cn("w-px h-3 bg-border-subtle/70 shrink-0", className)}
      aria-hidden="true"
    />
  );
}

type PrimaryTimezone = "h7" | "ny" | "utc";

export function StatusBar({
  riskPerTrade,
  maxDailyRisk,
  spreadPip,
  sessionName,
  risk,
  isMarketClosed = false,
  activeKillzone,
  activeSilverBullet,
  reopenCountdown,
  onOpenPortfolio,
  onOpenMacro,
  centerSlot,
  className,
}: StatusBarProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const displayRiskPerTrade = riskPerTrade ?? (isVi ? "0,5% / lệnh" : "0.5% / trade");
  const displayMaxDailyRisk = maxDailyRisk ?? (isVi ? "Max 2,0R" : "Max 2.0R");
  const { isConnected, pingMs, account, provider } = useMt5Connection();
  const isProprProvider = provider === "propr" || account?.broker?.toLowerCase().includes("propr");
  const [clocks, setClocks] = useState<ClockSnapshot | null>(null);
  const [primaryTz, setPrimaryTz] = useState<PrimaryTimezone>("h7");

  useEffect(() => {
    function updateClock() {
      const now = new Date();
      const ny = formatNyTime(now);
      const utc = now.toISOString().slice(11, 19);
      const h7 = new Date(now.getTime() + 7 * 3600_000).toISOString().slice(11, 19);
      setClocks({ ny, utc, h7 });
    }
    updateClock();
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      updateClock();
    }, 1000);
    const onVisibility = () => {
      if (typeof document !== "undefined" && !document.hidden) {
        updateClock();
      }
    };
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", onVisibility);
    }
    return () => {
      clearInterval(interval);
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onVisibility);
      }
    };
  }, []);

  const showFloatingPnl =
    isConnected &&
    account != null &&
    Number.isFinite(account.floatingProfit) &&
    Math.abs(account.floatingProfit) >= 0.01;

  const mt5Title =
    isConnected && account
      ? `${account.broker || "MT5"} · Equity $${account.equity.toLocaleString("en-US", { maximumFractionDigits: 0 })} / Balance $${account.balance.toLocaleString("en-US", { maximumFractionDigits: 0 })}`
      : isVi
        ? "Mở Portfolio & kết nối MT5"
        : "Open Portfolio & MT5 connection";

  const riskStatus = risk?.overallStatus ?? "safe";
  const isRiskDanger = riskStatus === "danger" || riskStatus === "breached";
  const isRiskWarn = riskStatus === "warning";
  const dailyBufferPct = risk?.daily
    ? Math.max(0, Math.min(100, risk.daily.bufferPercent))
    : null;
  const dailyBufferFillClass =
    risk?.daily?.status === "safe"
      ? "bg-bull"
      : risk?.daily?.status === "warning"
        ? "bg-warn"
        : "bg-bear";

  const riskTitle = risk
    ? isVi
      ? `Đệm ngày: ${risk.daily.bufferPercent.toFixed(0)}% (còn ${risk.daily.remainingInR.toFixed(1)}R) · Đệm tổng DD: ${risk.maxDrawdown.bufferPercent.toFixed(0)}%`
      : `Daily buffer: ${risk.daily.bufferPercent.toFixed(0)}% (${risk.daily.remainingInR.toFixed(1)}R left) · Max DD buffer: ${risk.maxDrawdown.bufferPercent.toFixed(0)}%`
    : isVi
      ? "Mở Quản trị Rủi ro & Portfolio"
      : "Open Risk Guard & Portfolio";

  const showKillzone = !isMarketClosed && Boolean(activeKillzone);
  const showSilverBullet = !isMarketClosed && !showKillzone && Boolean(activeSilverBullet);

  const sessionTitle = isMarketClosed
    ? reopenCountdown
      ? isVi
        ? `Thị trường đóng cửa · Mở lại sau ${reopenCountdown}`
        : `Market closed · Reopens in ${reopenCountdown}`
      : isVi
        ? "Thị trường đóng cửa"
        : "Market closed"
    : showKillzone
      ? `${sessionName} · Killzone: ${activeKillzone}`
      : showSilverBullet
        ? `${sessionName} · Silver Bullet: ${activeSilverBullet}`
        : isVi
          ? "Mở Phiên ICT & Lịch Kinh Tế"
          : "Open ICT Sessions & Macro Calendar";

  const primaryClockLabel =
    primaryTz === "h7" ? "VN" : primaryTz === "ny" ? "NY" : "UTC";
  const primaryClockValue = clocks ? clocks[primaryTz] : null;
  const primaryClockToneClass =
    primaryTz === "h7"
      ? "text-primary"
      : primaryTz === "ny"
        ? "text-info"
        : "text-muted-foreground";
  const secondaryClockLabel = primaryTz === "h7" ? "NY" : "VN";
  const secondaryClockValue = clocks
    ? (primaryTz === "h7" ? clocks.ny : clocks.h7).slice(0, 5)
    : "--:--";
  const clockTitle = `${`NY ${clocks?.ny ?? "--:--:--"} · UTC ${clocks?.utc ?? "--:--:--"} · VN ${clocks?.h7 ?? "--:--:--"}`} — ${
    isVi ? "Nhấp để đổi múi giờ chính" : "Click to cycle primary timezone"
  }`;

  return (
    <footer
      data-shell-chrome="status"
      className={cn(
        "relative flex items-center justify-between md:grid md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-2 h-7 px-2 sm:px-2.5 border-t border-border-subtle/80 bg-background shrink-0 select-none text-[11px] leading-none text-muted-foreground z-30 whitespace-nowrap overflow-visible",
        className,
      )}
    >
      {/* Left Zone: Pure Account & Execution Telemetry (MT5 · Risk · Spread) */}
      <div className="flex items-center min-w-0 overflow-hidden h-full justify-self-start">
        {/* 1. MT5 Feed Segment */}
        <StatusSegment
          onClick={onOpenPortfolio}
          title={mt5Title}
          data-slot="status-mt5-well"
          className="pl-1"
        >
          <Badge
            variant={isConnected ? "success" : "destructive"}
            size="sm"
            dot
            className="bg-transparent border-transparent px-0 h-auto rounded-none text-[11px] font-medium gap-1.5 shrink-0"
          >
            {isConnected
              ? isProprProvider
                ? "PROPR"
                : "MT5"
              : isVi
                ? "MT5 Chưa Kết Nối"
                : "MT5 Disconnected"}
          </Badge>

          {isConnected && isProprProvider && account ? (
            <span className="inline-flex items-baseline font-mono tabular-nums text-[11px] font-semibold text-foreground/90">
              ${account.equity.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          ) : null}

          {isConnected && pingMs !== undefined ? (
            <span
              className={cn(
                "inline-flex items-baseline font-mono tabular-nums text-[11px]",
                pingMs < 50
                  ? "text-muted-foreground/85"
                  : pingMs < 150
                    ? "text-warn"
                    : "text-bear",
              )}
            >
              <RollingNumber value={pingMs} format={{ maximumFractionDigits: 0 }} duration={300} />
              <span>ms</span>
            </span>
          ) : null}

          {showFloatingPnl && account ? (
            <span className="hidden xl:inline-flex items-center gap-1.5">
              <span className="text-muted-foreground/40" aria-hidden="true">·</span>
              <span
                className={cn(
                  "font-mono tabular-nums font-medium",
                  account.floatingProfit >= 0 ? "text-bull" : "text-bear",
                )}
              >
                {formatSignedUsd(account.floatingProfit)}
              </span>
            </span>
          ) : null}
        </StatusSegment>

        <StatusDivider className="hidden sm:block" />

        {/* 2. Risk Guard Segment */}
        <StatusSegment
          onClick={onOpenPortfolio}
          title={riskTitle}
          data-slot="status-risk-well"
          className={cn(
            "hidden sm:inline-flex",
            isRiskDanger && "bg-bear/[0.08]",
          )}
        >
          {isRiskDanger || isRiskWarn ? (
            <ShieldAlertIcon
              className={cn("size-3 shrink-0", isRiskDanger ? "text-bear" : "text-warn")}
              aria-hidden="true"
            />
          ) : (
            <ShieldCheckIcon className="size-3 text-bull shrink-0" aria-hidden="true" />
          )}
          <span className="font-sans text-muted-foreground/80">{isVi ? "Rủi ro:" : "Risk:"}</span>
          <span
            className={cn(
              "font-mono tabular-nums font-medium",
              isRiskDanger ? "text-bear" : isRiskWarn ? "text-warn" : "text-bull",
            )}
          >
            {displayRiskPerTrade}
          </span>
          {risk?.daily ? (
            <span className="hidden lg:inline-flex items-center gap-1.5">
              <span
                data-slot="risk-buffer-meter"
                aria-hidden="true"
                className="w-6 h-1 rounded-full bg-muted/80 overflow-hidden shrink-0"
              >
                <span
                  className={cn("block h-full rounded-full transition-[width] duration-300", dailyBufferFillClass)}
                  style={{ width: `${dailyBufferPct ?? 0}%` }}
                />
              </span>
              <span
                className={cn(
                  "font-mono tabular-nums font-medium",
                  risk.daily.status === "safe"
                    ? "text-bull"
                    : risk.daily.status === "warning"
                      ? "text-warn"
                      : "text-bear",
                )}
              >
                {`${risk.daily.remainingInR.toFixed(1)}R`}
              </span>
            </span>
          ) : (
            <span className="font-mono tabular-nums text-muted-foreground/75 hidden lg:inline">
              ({displayMaxDailyRisk})
            </span>
          )}
        </StatusSegment>

        {/* 3. Spread Segment */}
        {spreadPip !== undefined ? (
          <>
            <StatusDivider className="hidden xl:block" />
            <StatusSegment
              data-slot="status-spread-well"
              className="hidden xl:inline-flex"
            >
              <span className="font-sans text-muted-foreground/80">Spread</span>
              <span className="font-mono tabular-nums font-medium text-foreground/90">
                {`${spreadPip} pip`}
              </span>
            </StatusSegment>
          </>
        ) : null}
      </div>

      {/* Center Zone: Embedded 5-Dot Workspace Compass + Floating Nav Dock */}
      <div className="hidden md:flex h-full items-center justify-self-center">
        {centerSlot}
      </div>

      {/* Right Zone: Unified Market Time Context (Session & Killzone + Compact Smart Clock) */}
      <div className="ml-auto md:ml-0 flex items-center min-w-0 overflow-hidden h-full justify-self-end">
        {sessionName ? (
          <>
            <StatusSegment
              onClick={onOpenMacro}
              title={sessionTitle}
              data-slot="status-session-well"
              className="hidden lg:inline-flex"
            >
              <span
                className={cn(
                  "size-1.5 rounded-full shrink-0",
                  isMarketClosed
                    ? "bg-muted-foreground/50"
                    : showKillzone
                      ? "bg-warn"
                      : showSilverBullet
                        ? "bg-info"
                        : "bg-primary",
                )}
                aria-hidden="true"
              />
              <span
                className={cn(
                  "font-mono text-micro font-medium tracking-wide uppercase",
                  isMarketClosed ? "text-muted-foreground" : "text-foreground/85",
                )}
              >
                {sessionName}
              </span>
              {showKillzone ? (
                <span
                  data-slot="status-killzone-tag"
                  className="hidden xl:inline-flex items-center px-1 py-px rounded-[3px] bg-warn/14 text-warn font-mono text-[10px] font-semibold leading-none"
                >
                  KZ
                </span>
              ) : showSilverBullet ? (
                <span className="hidden xl:inline-flex items-center px-1 py-px rounded-[3px] bg-info/14 text-info font-mono text-[10px] font-semibold leading-none">
                  SB
                </span>
              ) : isMarketClosed && reopenCountdown ? (
                <span className="hidden xl:inline font-mono text-micro text-muted-foreground/80">
                  {`· ${reopenCountdown}`}
                </span>
              ) : null}
            </StatusSegment>
            <StatusDivider className="hidden lg:block" />
          </>
        ) : null}

        <StatusSegment
          onClick={() =>
            setPrimaryTz((tz) => (tz === "h7" ? "ny" : tz === "ny" ? "utc" : "h7"))
          }
          aria-live="off"
          data-slot="status-clock-well"
          title={clockTitle}
          className="hidden sm:inline-flex pr-1"
        >
          <span className="hidden xl:inline-flex items-baseline gap-1 text-muted-foreground/70">
            <span className="font-sans text-micro font-medium tracking-wider uppercase">
              {secondaryClockLabel}
            </span>
            <span className="font-mono tabular-nums text-[11px]">{secondaryClockValue}</span>
            <span className="text-muted-foreground/40 ml-0.5" aria-hidden="true">·</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <ClockIcon className="size-3 text-muted-foreground/55 shrink-0" aria-hidden="true" />
            <span
              className={cn(
                "font-sans text-micro font-semibold tracking-wider uppercase",
                primaryClockToneClass,
              )}
            >
              {primaryClockLabel}
            </span>
            <TimeFlow
              time={primaryClockValue}
              fallback="--:--:--"
              duration={260}
              className="font-mono text-[11px] font-medium text-foreground/90"
            />
          </span>
        </StatusSegment>
      </div>
    </footer>
  );
}
