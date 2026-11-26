"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ClockIcon, ShieldCheckIcon } from "lucide-react";
import { useMt5Connection } from "@/lib/mt5/use-mt5-connection";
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

export function StatusBar({
  riskPerTrade,
  maxDailyRisk,
  spreadPip,
  sessionName,
  centerSlot,
  className,
}: StatusBarProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const displayRiskPerTrade = riskPerTrade ?? (isVi ? "0,5% / lệnh" : "0.5% / trade");
  const displayMaxDailyRisk = maxDailyRisk ?? (isVi ? "Max 2,0R" : "Max 2.0R");
  const { isConnected, pingMs } = useMt5Connection();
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

  return (
    <footer
      data-shell-chrome="status"
      className={cn(
        "relative flex items-center justify-between md:grid md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-2 h-8 px-2.5 border-t border-border-subtle/90 bg-background shrink-0 select-none text-[11px] leading-none text-muted-foreground z-30 whitespace-nowrap overflow-visible",
        className,
      )}
    >
      {/* Left Telemetry Tape: MT5 LED + 3-Bar Signal + Latency | Risk Guard | Session | Spread */}
      <div className="flex items-center gap-2 min-w-0 justify-self-start">
        <div className="inline-flex items-center gap-1.5 shrink-0">
          <Badge
            variant={isConnected ? "success" : "destructive"}
            size="sm"
            dot={isConnected ? "pulse" : true}
            className="h-5 px-1.5 rounded-md border-transparent text-[11px] font-medium gap-1.5 shrink-0"
          >
            {isVi
              ? (isConnected ? "MT5 Đã Kết Nối" : "MT5 Chưa Kết Nối")
              : (isConnected ? "MT5 Connected" : "MT5 Disconnected")}
          </Badge>

          {isConnected && pingMs !== undefined ? (
            <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[11px] text-foreground/85">
              <SignalStrengthBars pingMs={pingMs} />
              <span className="inline-flex items-baseline">
                <RollingNumber value={pingMs} format={{ maximumFractionDigits: 0 }} duration={300} />
                <span>ms</span>
              </span>
            </span>
          ) : null}
        </div>

        <span className="hidden sm:block w-px h-3 bg-border-subtle/75 shrink-0" aria-hidden="true" />

        <div className="hidden sm:inline-flex items-center gap-1.5 shrink-0">
          <ShieldCheckIcon className="size-3 text-bull shrink-0" aria-hidden="true" />
          <span className="font-sans text-muted-foreground">{isVi ? "Rủi ro:" : "Risk:"}</span>
          <span className="font-mono tabular-nums font-medium text-bull">{displayRiskPerTrade}</span>
          <span className="font-mono tabular-nums text-muted-foreground/80 hidden lg:inline">
            ({displayMaxDailyRisk})
          </span>
        </div>

        {sessionName ? (
          <>
            <span className="hidden xl:block w-px h-3 bg-border-subtle/75 shrink-0" aria-hidden="true" />
            <div className="hidden xl:inline-flex items-center gap-1.5 shrink-0">
              <span className="size-1.5 rounded-full bg-primary/85 shrink-0" aria-hidden="true" />
              <span className="font-mono text-micro font-semibold tracking-wider uppercase text-foreground/85">
                {sessionName}
              </span>
            </div>
          </>
        ) : null}

        {spreadPip !== undefined ? (
          <>
            <span className="hidden xl:block w-px h-3 bg-border-subtle/75 shrink-0" aria-hidden="true" />
            <div className="hidden xl:inline-flex items-center gap-1 shrink-0">
              <span className="font-sans text-muted-foreground">Spread:</span>
              <span className="font-mono tabular-nums font-medium text-foreground">{`${spreadPip} pip`}</span>
            </div>
          </>
        ) : null}
      </div>

      {/* Center Zone: Embedded 5-Dot Workspace Compass + Floating Nav Dock */}
      <div className="hidden md:flex items-center justify-self-center">
        {centerSlot}
      </div>

      {/* Right Zone: Tri-Zone Trading Clock Tape (NY · UTC · VN) */}
      <div className="ml-auto md:ml-0 flex items-center gap-2 justify-self-end shrink-0">
        {clocks ? (
          <div
            className="hidden sm:inline-flex items-center gap-2 text-[11px]"
            aria-live="off"
          >
            <ClockIcon className="size-3 text-muted-foreground/70 shrink-0" aria-hidden="true" />
            <span className="hidden lg:inline-flex items-baseline gap-1">
              <span className="font-sans text-micro font-semibold tracking-wider text-info uppercase">
                NY
              </span>
              <TimeFlow time={clocks.ny} duration={260} className="font-mono font-medium text-foreground/90" />
            </span>
            <span className="hidden lg:block w-px h-2.5 bg-border-subtle/75" aria-hidden="true" />
            <span className="inline-flex items-baseline gap-1">
              <span className="font-sans text-micro font-medium tracking-wider text-muted-foreground uppercase">
                UTC
              </span>
              <TimeFlow time={clocks.utc} duration={260} className="font-mono font-medium text-foreground/90" />
            </span>
            <span className="w-px h-2.5 bg-border-subtle/75" aria-hidden="true" />
            <span className="inline-flex items-baseline gap-1">
              <span className="font-sans text-micro font-semibold tracking-wider text-primary uppercase">
                VN
              </span>
              <TimeFlow time={clocks.h7} duration={260} className="font-mono font-medium text-foreground" />
            </span>
          </div>
        ) : null}
      </div>
    </footer>
  );
}
