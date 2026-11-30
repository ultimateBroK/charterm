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

function SignalStrengthBars({ pingMs }: { pingMs: number }) {
  const activeBars = pingMs < 50 ? 3 : pingMs < 150 ? 2 : 1;
  const toneClass =
    activeBars === 3 ? "bg-bull" : activeBars === 2 ? "bg-warn" : "bg-bear";

  return (
    <span
      data-slot="signal-bars"
      aria-hidden="true"
      className="inline-flex items-end gap-[2px] h-2.5"
    >
      <span
        className={cn(
          "w-[2px] h-1 rounded-full transition-colors",
          activeBars >= 1 ? toneClass : "bg-muted-foreground/25",
        )}
      />
      <span
        className={cn(
          "w-[2px] h-1.5 rounded-full transition-colors",
          activeBars >= 2 ? toneClass : "bg-muted-foreground/25",
        )}
      />
      <span
        className={cn(
          "w-[2px] h-2.5 rounded-full transition-colors",
          activeBars >= 3 ? toneClass : "bg-muted-foreground/25",
        )}
      />
    </span>
  );
}

type TelemetryWellProps = {
  children: ReactNode;
  onClick?: () => void;
  title?: string;
  className?: string;
  "data-slot"?: string;
  "aria-live"?: "off" | "polite" | "assertive";
};

function TelemetryWell({
  children,
  onClick,
  title,
  className,
  "data-slot": dataSlot,
  "aria-live": ariaLive,
}: TelemetryWellProps) {
  const baseClass = cn(
    "inline-flex items-center gap-1.5 h-6 px-2 rounded-md border border-border-subtle/80 bg-card/55 transition-[border-color,background-color,color,transform] duration-150 shrink-0",
    onClick &&
      "cursor-pointer hover:border-border-strong hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.98]",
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
  const { isConnected, pingMs, account } = useMt5Connection();
  const [clocks, setClocks] = useState<ClockSnapshot | null>(null);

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
    dailyBufferPct !== null && dailyBufferPct >= 60
      ? "bg-bull"
      : dailyBufferPct !== null && dailyBufferPct >= 30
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

  return (
    <footer
      data-shell-chrome="status"
      className={cn(
        "relative flex items-center justify-between md:grid md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-2 h-9 px-2 sm:px-3 border-t border-border-subtle/90 bg-background shrink-0 select-none text-[11px] leading-none text-muted-foreground z-30 whitespace-nowrap overflow-visible",
        className,
      )}
    >
      {/* Left Telemetry Wells: MT5 Feed · Risk Shield · Session & Killzone · Spread */}
      <div className="flex items-center gap-1.5 min-w-0 justify-self-start">
        {/* 1. MT5 Feed Well */}
        <TelemetryWell
          onClick={onOpenPortfolio}
          title={mt5Title}
          data-slot="status-mt5-well"
          className="px-1.5"
        >
          <Badge
            variant={isConnected ? "success" : "destructive"}
            size="sm"
            dot={isConnected ? "pulse" : true}
            className="h-4.5 px-1.5 rounded-[5px] border-transparent text-[11px] font-medium gap-1.5 shrink-0"
          >
            {isVi
              ? isConnected
                ? "MT5 Đã Kết Nối"
                : "MT5 Chưa Kết Nối"
              : isConnected
                ? "MT5 Connected"
                : "MT5 Disconnected"}
          </Badge>

          {isConnected && pingMs !== undefined ? (
            <>
              <span className="w-px h-3 bg-border-subtle/80 shrink-0" aria-hidden="true" />
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 font-mono tabular-nums text-[11px]",
                  pingMs < 50
                    ? "text-foreground/90"
                    : pingMs < 150
                      ? "text-warn"
                      : "text-bear",
                )}
              >
                <SignalStrengthBars pingMs={pingMs} />
                <span className="inline-flex items-baseline">
                  <RollingNumber value={pingMs} format={{ maximumFractionDigits: 0 }} duration={300} />
                  <span>ms</span>
                </span>
              </span>
            </>
          ) : null}

          {showFloatingPnl && account ? (
            <span className="hidden 2xl:inline-flex items-center gap-1.5">
              <span className="w-px h-3 bg-border-subtle/80 shrink-0" aria-hidden="true" />
              <span className="font-sans text-micro uppercase tracking-wider text-muted-foreground/80">
                P&amp;L
              </span>
              <span
                className={cn(
                  "font-mono tabular-nums font-semibold",
                  account.floatingProfit >= 0 ? "text-bull" : "text-bear",
                )}
              >
                {formatSignedUsd(account.floatingProfit)}
              </span>
            </span>
          ) : null}
        </TelemetryWell>

        {/* 2. Risk Shield Well */}
        <TelemetryWell
          onClick={onOpenPortfolio}
          title={riskTitle}
          data-slot="status-risk-well"
          className={cn(
            "hidden sm:inline-flex",
            isRiskDanger && "border-bear/40 bg-bear/[0.08]",
            isRiskWarn && "border-warn/35 bg-warn/[0.06]",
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
          <span className="font-sans text-muted-foreground">{isVi ? "Rủi ro:" : "Risk:"}</span>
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
              <span className="w-px h-3 bg-border-subtle/80 shrink-0" aria-hidden="true" />
              <span
                data-slot="risk-buffer-meter"
                aria-hidden="true"
                className="w-8 h-1.5 rounded-full bg-muted overflow-hidden shrink-0"
              >
                <span
                  className={cn("block h-full rounded-full transition-[width] duration-300", dailyBufferFillClass)}
                  style={{ width: `${dailyBufferPct ?? 0}%` }}
                />
              </span>
              <span
                className={cn(
                  "font-mono tabular-nums font-semibold",
                  dailyBufferPct !== null && dailyBufferPct >= 60
                    ? "text-bull"
                    : dailyBufferPct !== null && dailyBufferPct >= 30
                      ? "text-warn"
                      : "text-bear",
                )}
              >
                {`${risk.daily.remainingInR.toFixed(1)}R`}
              </span>
            </span>
          ) : (
            <span className="font-mono tabular-nums text-muted-foreground/80 hidden lg:inline">
              ({displayMaxDailyRisk})
            </span>
          )}
        </TelemetryWell>

        {/* 3. Market Session & ICT Killzone Well */}
        {sessionName ? (
          <TelemetryWell
            onClick={onOpenMacro}
            title={sessionTitle}
            data-slot="status-session-well"
            className={cn(
              "hidden lg:inline-flex",
              showKillzone && "border-warn/30 bg-warn/[0.06]",
              isMarketClosed && "border-border-subtle/70 bg-card/40",
            )}
          >
            <span
              className={cn(
                "size-1.5 rounded-full shrink-0",
                isMarketClosed
                  ? "bg-muted-foreground/55"
                  : showKillzone
                    ? "bg-warn"
                    : "bg-primary",
              )}
              aria-hidden="true"
            />
            <span
              className={cn(
                "font-mono text-micro font-semibold tracking-wider uppercase",
                isMarketClosed ? "text-muted-foreground" : "text-foreground/90",
              )}
            >
              {sessionName}
            </span>
            {showKillzone ? (
              <span
                data-slot="status-killzone-tag"
                className="hidden 2xl:inline-flex items-center px-1 py-0.5 rounded bg-warn/15 text-warn font-mono text-[10px] font-semibold leading-none"
              >
                KZ
              </span>
            ) : showSilverBullet ? (
              <span className="hidden 2xl:inline-flex items-center px-1 py-0.5 rounded bg-info/15 text-info font-mono text-[10px] font-semibold leading-none">
                SB
              </span>
            ) : isMarketClosed && reopenCountdown ? (
              <span className="hidden 2xl:inline font-mono text-micro text-muted-foreground/80">
                {`· ${reopenCountdown}`}
              </span>
            ) : null}
          </TelemetryWell>
        ) : null}

        {/* 4. Spread Well */}
        {spreadPip !== undefined ? (
          <TelemetryWell
            data-slot="status-spread-well"
            className="hidden xl:inline-flex"
          >
            <span className="font-sans text-muted-foreground">Spread</span>
            <span className="font-mono tabular-nums font-medium text-foreground">
              {`${spreadPip} pip`}
            </span>
          </TelemetryWell>
        ) : null}
      </div>

      {/* Center Zone: Embedded 5-Dot Workspace Compass + Floating Nav Dock */}
      <div className="hidden md:flex h-full items-center justify-self-center">
        {centerSlot}
      </div>

      {/* Right Zone: Tri-Zone Trading Clock Console (NY · UTC · VN) */}
      <div className="ml-auto md:ml-0 flex items-center gap-1.5 justify-self-end shrink-0">
        <TelemetryWell
          onClick={onOpenMacro}
          aria-live="off"
          data-slot="status-clock-well"
          title={isVi ? "Mở Phiên ICT & Đồng hồ thị trường" : "Open ICT Sessions & Market Clocks"}
          className="hidden sm:inline-flex px-1.5 gap-1"
        >
          <ClockIcon className="size-3 text-muted-foreground/65 shrink-0 mr-0.5" aria-hidden="true" />
          <span className="hidden lg:inline-flex items-baseline gap-1 px-1">
            <span className="font-sans text-micro font-semibold tracking-wider text-info uppercase">
              NY
            </span>
            <TimeFlow
              time={clocks?.ny ?? null}
              fallback="--:--:--"
              duration={260}
              className="font-mono text-[11px] font-medium text-foreground/90"
            />
          </span>
          <span className="hidden lg:block w-px h-3 bg-border-subtle/75 shrink-0" aria-hidden="true" />
          <span className="inline-flex items-baseline gap-1 px-1">
            <span className="font-sans text-micro font-medium tracking-wider text-muted-foreground uppercase">
              UTC
            </span>
            <TimeFlow
              time={clocks?.utc ?? null}
              fallback="--:--:--"
              duration={260}
              className="font-mono text-[11px] font-medium text-foreground/80"
            />
          </span>
          <span className="w-px h-3 bg-border-subtle/75 shrink-0" aria-hidden="true" />
          <span className="inline-flex items-baseline gap-1 px-1.5 py-0.5 rounded-[4px] bg-primary/10">
            <span className="font-sans text-micro font-semibold tracking-wider text-primary uppercase">
              VN
            </span>
            <TimeFlow
              time={clocks?.h7 ?? null}
              fallback="--:--:--"
              duration={260}
              className="font-mono text-[11px] font-semibold text-foreground"
            />
          </span>
        </TelemetryWell>
      </div>
    </footer>
  );
}
