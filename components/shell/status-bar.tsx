"use client";

import { useEffect, useState } from "react";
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
  className?: string;
};

export function StatusBar({
  riskPerTrade,
  maxDailyRisk,
  spreadPip,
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
        "flex items-center gap-2 sm:gap-3 h-7 px-3 border-t border-border-subtle bg-background shrink-0 select-none text-[11px] leading-none text-muted-foreground z-20 whitespace-nowrap overflow-hidden",
        className,
      )}
    >
      {/* MT5 Status */}
      <div className="flex items-center gap-1.5 shrink-0">
        <Badge
          variant={isConnected ? "success" : "destructive"}
          size="sm"
          dot={isConnected ? "pulse" : true}
          className="h-4.5 px-1.5 text-[10px]"
        >
          {isVi
            ? (isConnected ? "MT5 Đã Kết Nối" : "MT5 Chưa Kết Nối")
            : (isConnected ? "MT5 Connected" : "MT5 Disconnected")}
        </Badge>
        {isConnected && pingMs !== undefined && (
          <span className="font-mono tabular-nums text-[11px] text-muted-foreground hidden sm:inline-flex items-baseline">
            <RollingNumber value={pingMs} format={{ maximumFractionDigits: 0 }} duration={300} />
            <span>ms</span>
          </span>
        )}
      </div>

      <span className="w-px h-3 bg-border-subtle shrink-0" />

      {/* Account Risk */}
      <div className="flex items-center gap-1.5 shrink-0">
        <span className="font-sans text-muted-foreground">{isVi ? "Rủi ro:" : "Risk:"}</span>
        <span className="font-mono tabular-nums font-medium text-bull">{displayRiskPerTrade}</span>
        <span className="font-mono tabular-nums text-muted-foreground hidden sm:inline">({displayMaxDailyRisk})</span>
      </div>

      <span className="w-px h-3 bg-border-subtle hidden md:inline shrink-0" />

      {/* Spread */}
      <div className="hidden md:flex items-center gap-1.5 shrink-0">
        <span className="font-sans text-muted-foreground">Spread:</span>
        <span className="font-mono tabular-nums font-medium text-foreground">
          {spreadPip !== undefined ? `${spreadPip} pip` : "--"}
        </span>
      </div>

      {/* Right side: Clocks & Terminal version */}
      <div className="ml-auto flex items-center gap-2.5 shrink-0">
        {clocks && (
          <div
            className="hidden sm:inline-flex items-baseline gap-2 text-[11px]"
            aria-live="off"
          >
            <span className="inline-flex items-baseline gap-1">
              <span className="font-sans text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                UTC
              </span>
              <TimeFlow time={clocks.utc} duration={260} className="font-mono font-medium text-foreground" />
            </span>
            <span className="text-muted-foreground/50">·</span>
            <span className="inline-flex items-baseline gap-1">
              <span className="font-sans text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                VN
              </span>
              <TimeFlow time={clocks.h7} duration={260} className="font-mono font-medium text-foreground" />
            </span>
          </div>
        )}
        <span className="w-px h-3 bg-border-subtle hidden sm:inline shrink-0" />
        <span className="font-mono text-[11px] text-muted-foreground/85">Terminal v2.4</span>
      </div>
    </footer>
  );
}
