"use client";

import { useEffect, useState } from "react";
import { useMt5Connection } from "@/lib/mt5/use-mt5-connection";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { TimeFlow } from "@/components/desk/rolling-time";

type StatusBarProps = {
  riskPerTrade?: string;
  maxDailyRisk?: string;
  spreadPip?: number | string;
  sessionName?: string;
  className?: string;
};

export function StatusBar({
  riskPerTrade,
  maxDailyRisk,
  spreadPip,
  sessionName,
  className,
}: StatusBarProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const displayRiskPerTrade = riskPerTrade ?? (isVi ? "0,5% / lệnh" : "0.5% / trade");
  const displayMaxDailyRisk = maxDailyRisk ?? (isVi ? "Max 2,0R" : "Max 2.0R");
  const { isConnected, pingMs } = useMt5Connection();
  const [clocks, setClocks] = useState<{ utc: string; h7: string } | null>(null);

  useEffect(() => {
    function updateClock() {
      const now = new Date();
      const utc = now.toISOString().slice(11, 19);
      const h7 = new Date(now.getTime() + 7 * 3600_000).toISOString().slice(11, 19);
      setClocks({ utc, h7 });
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
        "flex items-center gap-1.5 sm:gap-3 h-6 px-2.5 border-t border-border/60 bg-background shrink-0 select-none text-[11px] text-muted-foreground z-20 whitespace-nowrap overflow-hidden",
        className
      )}
    >
      {/* MT5 Status */}
      <div className="flex items-center gap-1.5 shrink-0">
        <div
          className={cn(
            "w-1.5 h-1.5 rounded-full",
            isConnected ? "bg-bull" : "bg-bear"
          )}
        />
        <span className="font-medium text-foreground">
          {isVi
            ? (isConnected ? "MT5 Đã Kết Nối" : "MT5 Chưa Kết Nối")
            : (isConnected ? "MT5 Connected" : "MT5 Disconnected")}
        </span>
        {isConnected && pingMs !== undefined && (
          <span className="font-sans tabular-nums text-muted-foreground hidden sm:inline-flex items-baseline">
            <RollingNumber value={pingMs} format={{ maximumFractionDigits: 0 }} duration={350} />
            ms
          </span>
        )}
      </div>

      <span className="w-px h-3 bg-border/50 shrink-0" />

      {/* Account Risk */}
      <div className="flex items-center gap-1 shrink-0">
        <span>{isVi ? "Rủi ro:" : "Risk:"}</span>
        <span className="font-sans tabular-nums font-semibold text-bull">{displayRiskPerTrade}</span>
        <span className="text-muted-foreground hidden sm:inline">({displayMaxDailyRisk})</span>
      </div>

      <span className="w-px h-3 bg-border/50 hidden md:inline shrink-0" />

      {/* Market execution details */}
      <div className="hidden md:flex items-center gap-2">
        <span>Spread:</span>
        <span className="font-sans tabular-nums font-semibold text-foreground">
          {spreadPip !== undefined ? `${spreadPip} pip` : "--"}
        </span>
      </div>


      {/* Right side stats: Server clock & Version */}
      <div className="ml-auto flex items-center gap-3">
        {clocks && (
          <span
            className="font-sans tabular-nums text-foreground hidden sm:inline-flex items-baseline gap-1"
            aria-live="off"
          >
            <span>UTC</span>
            <TimeFlow time={clocks.utc} duration={280} className="font-mono" />
            <span className="text-muted-foreground">·</span>
            <span>VN</span>
            <TimeFlow time={clocks.h7} duration={280} className="font-mono" />
          </span>
        )}
        <span className="w-px h-3 bg-border/50 hidden sm:inline" />
        <span className="font-sans text-muted-foreground">Terminal v2.4</span>
      </div>
    </footer>
  );
}
