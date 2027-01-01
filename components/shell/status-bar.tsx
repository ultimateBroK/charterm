"use client";

import { memo, useEffect, useState, type ReactNode } from "react";
import { ClockIcon, ShieldAlertIcon, ShieldCheckIcon } from "lucide-react";
import { useDemo } from "@/lib/gate/use-demo";
import { useExness } from "@/lib/exness/use-exness";
import { useMt5Connection } from "@/lib/mt5/use-mt5-connection";
import type { RiskGuardCalculation } from "@/lib/mt5/risk-calc-types";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/panelui/badge";
import { Micro } from "@/components/panelui/micro";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { TimeFlow } from "@/components/desk/rolling-time";
import { notifyChartLayoutGlideEnd } from "@/lib/terminal/layout-glide";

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

type StatusSegmentProps = {
  children: ReactNode;
  onClick?: () => void;
  title?: string;
  className?: string;
  "data-slot"?: string;
  "aria-live"?: "off" | "polite" | "assertive";
  "aria-current"?: "page" | undefined;
};

function StatusSegment({
  children,
  onClick,
  title,
  className,
  "data-slot": dataSlot,
  "aria-live": ariaLive,
  "aria-current": ariaCurrent,
}: StatusSegmentProps) {
  const baseClass = cn(
    "inline-flex items-center gap-1.5 h-7 rounded-md px-1.5 transition-colors duration-150 shrink-0",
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
        aria-current={ariaCurrent}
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
      className={cn("w-px h-3 bg-border-strong/80 dark:bg-white/[0.18] shrink-0", className)}
      aria-hidden="true"
    />
  );
}

function StatusMiddot({ className }: { className?: string }) {
  return (
    <span
      className={cn("text-muted-foreground/60 select-none shrink-0", className)}
      aria-hidden="true"
    >
      ·
    </span>
  );
}

type PrimaryTimezone = "h7" | "ny" | "utc";

export const StatusBar = memo(function StatusBar({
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
  const demo = useDemo();
  const exness = useExness();
  const { isConnected: mt5Connected, pingMs: connectionPingMs, account, provider } = useMt5Connection();
  const isConnected = exness
    ? Boolean(exness.configured && !exness.offline)
    : mt5Connected;
  const isCheckingExness = Boolean(exness?.configLoading && !exness.configured);
  const pingMs = exness ? exness.latencyMs : demo ? demo.latencyMs : connectionPingMs;
  const isProprProvider = !exness && (provider === "propr" || account?.broker?.toLowerCase().includes("propr"));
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

  const connectionTitle =
    isConnected && account
      ? `${account.broker || "Account"}${account.name ? ` (${account.name})` : ""}, Equity $${account.equity.toLocaleString("en-US", { maximumFractionDigits: 0 })} / Balance $${account.balance.toLocaleString("en-US", { maximumFractionDigits: 0 })}`
      : isProprProvider
        ? isVi
          ? "Mở Portfolio & kết nối Propr"
          : "Open Portfolio & Propr connection"
        : isVi
          ? "Mở Portfolio & kết nối tài khoản"
          : "Open Portfolio & account connection";

  const riskStatus = risk?.overallStatus ?? "safe";
  const isRiskDanger = riskStatus === "danger" || riskStatus === "breached";
  const isRiskWarn = riskStatus === "warning";
  const dailyBufferPct = risk?.daily
    ? Math.max(0, Math.min(100, risk.daily.bufferPercent))
    : null;

  const riskTitle = risk
    ? isVi
      ? `Đệm ngày: ${risk.daily.bufferPercent.toFixed(0)}% (còn ${risk.daily.remainingInR.toFixed(1)}R), Đệm sụt giảm tối đa: còn ${risk.maxDrawdown.bufferPercent.toFixed(0)}%, Mức rủi ro: ${displayRiskPerTrade}`
      : `Daily buffer: ${risk.daily.bufferPercent.toFixed(0)}% (${risk.daily.remainingInR.toFixed(1)}R left), Max DD buffer: ${risk.maxDrawdown.bufferPercent.toFixed(0)}% left, Sizing: ${displayRiskPerTrade}`
    : isVi
      ? "Mở Quản trị Rủi ro & Portfolio"
      : "Open Risk Guard & Portfolio";

  const showKillzone = !isMarketClosed && Boolean(activeKillzone);
  const showSilverBullet = !isMarketClosed && !showKillzone && Boolean(activeSilverBullet);

  const sessionTitle = isMarketClosed
    ? reopenCountdown
      ? isVi
        ? `Thị trường đóng cửa, mở lại sau ${reopenCountdown}`
        : `Market closed, reopens in ${reopenCountdown}`
      : isVi
        ? "Thị trường đóng cửa"
        : "Market closed"
    : showKillzone
      ? `${sessionName} (Killzone: ${activeKillzone})`
      : showSilverBullet
        ? `${sessionName} (Silver Bullet: ${activeSilverBullet})`
        : isVi
          ? "Mở Phiên ICT & Lịch Kinh Tế"
          : "Open ICT Sessions & Macro Calendar";

  const pingTone: "success" | "warning" | "destructive" = !isConnected
    ? "destructive"
    : exness?.snapshot?.ws?.connectedTicks
      ? "success"
      : pingMs === undefined
        ? "success"
        : isProprProvider || Boolean(exness)
          ? pingMs < 300
            ? "success"
            : pingMs < 600
              ? "warning"
              : "destructive"
          : pingMs < 50
            ? "success"
            : pingMs < 150
              ? "warning"
              : "destructive";

  const isDemoProvider = !exness && account?.server === "gate-demo";
  const providerLabel = exness
    ? exness.configured
      ? exness.snapshot?.account?.isDemo
        ? "Exness Demo"
        : "Exness"
      : "Exness Setup"
    : isDemoProvider
      ? "Gate Demo"
      : isConnected
        ? isProprProvider
          ? "Propr"
          : provider === "mt5"
            ? "MT5"
            : null
        : null;

  const exnBalance = exness ? Number.parseFloat(exness.snapshot?.accountState?.balance ?? "") : Number.NaN;
  const exnEquity = exness ? Number.parseFloat(exness.snapshot?.accountState?.equity ?? "") : Number.NaN;
  const exnUsedMargin = exness ? Number.parseFloat(exness.snapshot?.accountState?.usedMargin ?? "") : Number.NaN;
  const exnMarginLevelPct =
    exness && Number.isFinite(exnEquity) && Number.isFinite(exnUsedMargin) && exnUsedMargin > 0
      ? (exnEquity / exnUsedMargin) * 100
      : null;

  const liveEquity = exness
    ? Number.isFinite(exnEquity)
      ? exnEquity
      : null
    : isConnected
      ? (risk?.currentEquity ?? account?.equity ?? null)
      : null;
  const liveTodayPnl = exness
    ? Number.isFinite(exnEquity) && Number.isFinite(exnBalance)
      ? exnEquity - exnBalance
      : null
    : isConnected
      ? (risk?.todayPnl ?? null)
      : null;
  const maxDdBufferPct = exness
    ? null
    : risk?.maxDrawdown
      ? Math.max(0, Math.min(100, risk.maxDrawdown.bufferPercent))
      : null;
  const maxDdStatus = risk?.maxDrawdown?.status ?? "safe";

  const equityFormatted =
    liveEquity !== null && Number.isFinite(liveEquity)
      ? `$${Math.round(liveEquity).toLocaleString("en-US")}`
      : null;
  const todayPnlFormatted =
    liveTodayPnl !== null && Number.isFinite(liveTodayPnl)
      ? `${liveTodayPnl > 0 ? "+" : liveTodayPnl < 0 ? "-" : ""}$${Math.abs(Math.round(liveTodayPnl)).toLocaleString("en-US")}`
      : null;

  const primaryClockLabel =
    primaryTz === "h7" ? "VN" : primaryTz === "ny" ? "NY" : "UTC";
  const primaryClockValue = clocks ? clocks[primaryTz] : null;
  const primaryClockToneClass =
    primaryTz === "h7"
      ? "text-primary"
      : primaryTz === "ny"
        ? "text-info"
        : "text-foreground/85";
  const secondaryClocks = (
    [
      { id: "ny" as const, label: "NY", value: clocks?.ny.slice(0, 5) ?? "--:--" },
      { id: "utc" as const, label: "UTC", value: clocks?.utc.slice(0, 5) ?? "--:--" },
      { id: "h7" as const, label: "VN", value: clocks?.h7.slice(0, 5) ?? "--:--" },
    ]
  ).filter((c) => c.id !== primaryTz);
  const clockTitle = `${`NY ${clocks?.ny ?? "--:--:--"}, UTC ${clocks?.utc ?? "--:--:--"}, VN ${clocks?.h7 ?? "--:--:--"}`} (${
    isVi ? "nhấp để đổi múi giờ chính" : "click to cycle primary timezone"
  })`;

  return (
    <footer
      data-shell-chrome="status"
      onTransitionEnd={(e) => {
        if (e.target === e.currentTarget && e.propertyName === "height") {
          notifyChartLayoutGlideEnd();
        }
      }}
      className={cn(
        "group/status relative mx-1.5 flex items-center justify-between md:grid md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-2 h-7 min-h-7 py-0.5 md:has-[[data-shell-chrome=floating-nav-dock][data-pinned=true]]:h-10 md:has-[[data-shell-chrome=floating-nav-dock][data-pinned=true]]:min-h-10 px-2.5 sm:px-3.5 shrink-0 select-none text-micro leading-none text-muted-foreground z-30 whitespace-nowrap overflow-visible transition-[height,min-height] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
        className,
      )}
    >
      {/* Put backdrop-blur on a sibling backdrop layer instead of <footer> itself so floating descendants (RailNav + NavigationMenu popup) keep their own backdrop-filter sampling of the chart/canvas above. */}
      <div
        aria-hidden="true"
        data-slot="status-bar-backdrop"
        className="pointer-events-none absolute inset-0 -z-10 rounded-t-2xl border-t border-x border-border-strong/80 dark:border-white/[0.16] bg-card/88 dark:bg-black/95 backdrop-blur-xl backdrop-saturate-150 shadow-none"
      />
      {/* Left Zone: Account (Connection · Equity · Today P&L) | Risk Guard (Daily · Max Drawdown) | Spread */}
      <div className="flex items-center w-full min-w-0 overflow-hidden h-full justify-self-start gap-0.5">
        {/* Group 1: Connection, Latency, Equity & Today P&L */}
        <StatusSegment
          onClick={onOpenPortfolio}
          title={connectionTitle}
          data-slot="status-mt5-well"
          className="pl-2"
        >
          <Badge
            variant={pingTone}
            size="sm"
            dot
            aria-label={
              isConnected
                ? isVi
                  ? "Đã kết nối"
                  : "Connected"
                : isVi
                  ? "Chưa kết nối"
                  : "Disconnected"
            }
            className="bg-transparent dark:bg-transparent border-transparent dark:border-transparent px-0 h-auto rounded-none text-micro font-medium gap-1.5 shrink-0"
          >
            {isConnected ? (
              <span className="inline-flex items-baseline gap-1.5">
                {providerLabel ? (
                  <span
                    className={cn(
                      "hidden xl:inline font-sans font-semibold group-has-[[data-pinned=true]]/status:hidden 2xl:group-has-[[data-pinned=true]]/status:inline",
                      exness
                        ? "text-sky-600 dark:text-sky-400"
                        : isDemoProvider
                          ? "text-warn"
                          : "text-foreground/88",
                    )}
                  >
                    {providerLabel}
                  </span>
                ) : null}
                {pingMs !== undefined ? (
                  <span
                    className={cn(
                      "inline-flex items-baseline font-mono tabular-nums text-micro",
                      pingTone === "success"
                        ? "text-foreground/80"
                        : pingTone === "warning"
                          ? "text-warn"
                          : "text-bear",
                    )}
                  >
                    <RollingNumber value={pingMs} format={{ maximumFractionDigits: 0 }} duration={300} />
                    <span>ms</span>
                  </span>
                ) : (
                  <span className="font-mono text-micro text-muted-foreground/85">--ms</span>
                )}
              </span>
            ) : isCheckingExness ? (
              <span className="text-muted-foreground">
                {isVi ? "Đang kiểm tra…" : "Checking…"}
              </span>
            ) : (
              <span>{isVi ? "Chưa kết nối" : "Disconnected"}</span>
            )}
          </Badge>
        </StatusSegment>

        {equityFormatted ? (
          <>
            <StatusMiddot className="hidden xl:inline group-has-[[data-pinned=true]]/status:hidden min-[1440px]:group-has-[[data-pinned=true]]/status:inline" />
            <StatusSegment
              onClick={onOpenPortfolio}
              title={
                liveTodayPnl !== null
                  ? `${connectionTitle}, ${isVi ? "Lãi/lỗ hôm nay" : "Today P&L"} ${todayPnlFormatted}`
                  : connectionTitle
              }
              data-slot="status-equity-well"
              className="hidden xl:inline-flex group-has-[[data-pinned=true]]/status:hidden min-[1440px]:group-has-[[data-pinned=true]]/status:inline-flex"
            >
              <span className="font-sans text-muted-foreground/75">
                {isVi ? "Vốn" : "Equity"}
              </span>
              <Micro.Mono className="font-medium text-foreground/92">
                {equityFormatted}
              </Micro.Mono>
              {todayPnlFormatted ? (
                <Micro.Mono
                  className={cn(
                    "font-medium",
                    (liveTodayPnl ?? 0) > 0
                      ? "text-bull"
                      : (liveTodayPnl ?? 0) < 0
                        ? "text-bear"
                        : "text-muted-foreground/80",
                  )}
                >
                  {todayPnlFormatted}
                </Micro.Mono>
              ) : null}
            </StatusSegment>
          </>
        ) : null}

        <StatusDivider className="hidden sm:block mx-0.5" />

        {/* Group 2: Risk Guardrails (Daily Buffer · Max Drawdown Buffer) */}
        <StatusSegment
          onClick={onOpenPortfolio}
          title={account?.server === "gate-demo" ? "Stop-out: Equity ≤ 50% Margin" : riskTitle}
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
            <ShieldCheckIcon className="size-3 text-muted-foreground/80 shrink-0" aria-hidden="true" />
          )}

          {exness ? (
            <>
              <span className="font-sans text-muted-foreground/75">
                {exness.configured ? (isVi ? "Ký quỹ" : "Margin") : "Exness"}
              </span>
              <span className="font-mono tabular-nums font-medium text-foreground/90">
                {isCheckingExness
                  ? "…"
                  : !exness.configured
                    ? isVi
                      ? "Chưa cấu hình"
                      : "Not set"
                    : exnMarginLevelPct == null
                      ? "—"
                      : `${exnMarginLevelPct.toFixed(0)}%`}
              </span>
              {exness.snapshot?.account?.leverage ? (
                <span className="font-mono tabular-nums text-muted-foreground/70 hidden lg:inline">
                  {`(1:${exness.snapshot.account.leverage})`}
                </span>
              ) : null}
            </>
          ) : account?.server === "gate-demo" ? (
            <>
              <span className="font-sans text-muted-foreground/75">Stop-out</span>
              <span className="font-mono tabular-nums font-medium text-foreground/90">50%</span>
              <span className="font-mono tabular-nums text-muted-foreground/70 hidden lg:inline">
                {`(1:${account.leverage})`}
              </span>
            </>
          ) : risk?.daily ? (
            <>
              <span className="font-sans text-muted-foreground/75">
                {isVi ? "Ngày" : "Daily"}
              </span>
              <Micro.Progress
                data-slot="risk-buffer-meter"
                value={dailyBufferPct ?? 0}
                max={100}
                ticks={5}
                tone={
                  risk.daily.status === "safe"
                    ? "success"
                    : risk.daily.status === "warning"
                      ? "warning"
                      : "destructive"
                }
                aria-label={isVi ? "Đệm rủi ro ngày" : "Daily risk buffer"}
                className="hidden lg:inline-flex w-7 shrink-0 [&>span>span]:h-1.5"
              />
              {isVi ? (
                <span className="inline-flex items-baseline gap-1">
                  <span className="font-sans text-muted-foreground/70">còn</span>
                  <Micro.Mono
                    className={cn(
                      "font-medium",
                      risk.daily.status === "safe"
                        ? "text-foreground/90"
                        : risk.daily.status === "warning"
                          ? "text-warn"
                          : "text-bear",
                    )}
                  >
                    {`${risk.daily.remainingInR.toFixed(1)}R`}
                  </Micro.Mono>
                </span>
              ) : (
                <span className="inline-flex items-baseline gap-1">
                  <Micro.Mono
                    className={cn(
                      "font-medium",
                      risk.daily.status === "safe"
                        ? "text-foreground/90"
                        : risk.daily.status === "warning"
                          ? "text-warn"
                          : "text-bear",
                    )}
                  >
                    {`${risk.daily.remainingInR.toFixed(1)}R`}
                  </Micro.Mono>
                  <span className="font-sans text-muted-foreground/70">left</span>
                </span>
              )}
            </>
          ) : (
            <>
              <span className="font-sans text-muted-foreground/75">
                {isVi ? "Rủi ro:" : "Risk:"}
              </span>
              <span className="font-mono tabular-nums font-medium text-foreground/90">
                {displayRiskPerTrade}
              </span>
              <span className="font-mono tabular-nums text-muted-foreground/70 hidden lg:inline">
                {`(${displayMaxDailyRisk})`}
              </span>
            </>
          )}
        </StatusSegment>

        {maxDdBufferPct !== null && account?.server !== "gate-demo" ? (
          <>
            <StatusMiddot className="hidden xl:inline group-has-[[data-pinned=true]]/status:hidden min-[1600px]:group-has-[[data-pinned=true]]/status:inline" />
            <StatusSegment
              onClick={onOpenPortfolio}
              title={riskTitle}
              data-slot="status-dd-well"
              className="hidden xl:inline-flex group-has-[[data-pinned=true]]/status:hidden min-[1600px]:group-has-[[data-pinned=true]]/status:inline-flex"
            >
              <span className="font-sans text-muted-foreground/75">
                {isVi ? "Sụt giảm" : "Drawdown"}
              </span>
              {isVi ? (
                <span className="inline-flex items-baseline gap-1">
                  <span className="font-sans text-muted-foreground/70">còn</span>
                  <Micro.Mono
                    className={cn(
                      "font-medium",
                      maxDdStatus === "danger" || maxDdStatus === "breached"
                        ? "text-bear"
                        : maxDdStatus === "warning"
                          ? "text-warn"
                          : "text-foreground/88",
                    )}
                  >
                    {`${Math.round(maxDdBufferPct)}%`}
                  </Micro.Mono>
                </span>
              ) : (
                <span className="inline-flex items-baseline gap-1">
                  <Micro.Mono
                    className={cn(
                      "font-medium",
                      maxDdStatus === "danger" || maxDdStatus === "breached"
                        ? "text-bear"
                        : maxDdStatus === "warning"
                          ? "text-warn"
                          : "text-foreground/88",
                    )}
                  >
                    {`${Math.round(maxDdBufferPct)}%`}
                  </Micro.Mono>
                  <span className="font-sans text-muted-foreground/70">left</span>
                </span>
              )}
            </StatusSegment>
          </>
        ) : null}

        {/* Optional Spread Segment */}
        {spreadPip !== undefined ? (
          <>
            <StatusDivider className="hidden xl:block mx-0.5" />
            <StatusSegment
              data-slot="status-spread-well"
              className="hidden xl:inline-flex"
            >
              <span className="font-sans text-muted-foreground/75">Spread</span>
              <Micro.Mono className="font-medium text-foreground/90">
                {`${spreadPip} pip`}
              </Micro.Mono>
            </StatusSegment>
          </>
        ) : null}
      </div>

      {/* Center Zone: Embedded 5-Dot Workspace Compass + Floating Nav Dock */}
      <div className="hidden md:flex h-full items-center justify-self-center">
        {centerSlot}
      </div>

      {/* Right Zone: Market Context (Session · Killzone · NY · UTC) | Local Primary Clock */}
      <div className="ml-auto md:ml-0 flex items-center min-w-0 overflow-hidden h-full justify-self-end gap-0.5">
        {sessionName ? (
          <>
            <StatusSegment
              onClick={onOpenMacro}
              title={sessionTitle}
              data-slot="status-session-well"
              className="hidden lg:inline-flex"
            >
              <Micro.Pulse
                live={false}
                tone={
                  isMarketClosed
                    ? "default"
                    : showKillzone
                      ? "warning"
                      : showSilverBullet
                        ? "info"
                        : "success"
                }
                className={cn("size-3.5 shrink-0", isMarketClosed && "opacity-45")}
              />
              <span
                className={cn(
                  "font-sans text-micro font-medium",
                  isMarketClosed ? "text-muted-foreground" : "text-foreground/88",
                )}
              >
                {sessionName}
              </span>
              {showKillzone ? (
                <span
                  data-slot="status-killzone-tag"
                  className="hidden xl:inline-flex items-center px-1.5 py-0.5 rounded-sm bg-warn/14 text-warn font-sans text-micro font-medium leading-none"
                >
                  Killzone
                </span>
              ) : showSilverBullet ? (
                <span className="hidden xl:inline-flex items-center px-1.5 py-0.5 rounded-sm bg-info/14 text-info font-sans text-micro font-medium leading-none">
                  Silver Bullet
                </span>
              ) : isMarketClosed && reopenCountdown ? (
                <Micro.Mono className="hidden xl:inline text-micro text-muted-foreground/75">
                  {reopenCountdown}
                </Micro.Mono>
              ) : null}
            </StatusSegment>
            <StatusDivider className="hidden lg:block mx-0.5" />
          </>
        ) : null}

        <StatusSegment
          onClick={() =>
            setPrimaryTz((tz) => (tz === "h7" ? "ny" : tz === "ny" ? "utc" : "h7"))
          }
          aria-live="off"
          data-slot="status-clock-well"
          title={clockTitle}
          className="hidden sm:inline-flex pr-2.5 gap-2"
        >
          <span className="hidden xl:inline-flex items-center gap-1.5 text-muted-foreground/75 group-has-[[data-pinned=true]]/status:hidden min-[1440px]:group-has-[[data-pinned=true]]/status:inline-flex">
            {secondaryClocks.map((c, idx) => (
              <span key={c.id} className="inline-flex items-center gap-1.5">
                {idx > 0 ? <StatusMiddot /> : null}
                <span className="inline-flex items-baseline gap-1">
                  <span className="font-sans text-micro font-medium">{c.label}</span>
                  <span className="font-mono tabular-nums text-micro">{c.value}</span>
                </span>
              </span>
            ))}
          </span>
          <span
            className="hidden xl:block w-px h-3 bg-border-strong/80 dark:bg-white/[0.18] shrink-0 group-has-[[data-pinned=true]]/status:hidden min-[1440px]:group-has-[[data-pinned=true]]/status:block"
            aria-hidden="true"
          />
          <span className="inline-flex items-center gap-1">
            <ClockIcon className="size-3 text-muted-foreground/65 shrink-0" aria-hidden="true" />
            <span
              className={cn(
                "font-sans text-micro font-medium",
                primaryClockToneClass,
              )}
            >
              {primaryClockLabel}
            </span>
            <TimeFlow
              time={primaryClockValue}
              fallback="--:--:--"
              duration={260}
              className="font-mono text-micro font-medium text-foreground/92"
            />
          </span>
        </StatusSegment>
      </div>
    </footer>
  );
});
