"use client";

import { memo } from "react";
import { GaugeIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { deriveProprLiveMetrics } from "@/lib/propr/metrics";
import { DottedMetricLabel } from "@/components/trading/propr-tpsl-editor";

import { formatUsd, formatSignedUsd } from "@charterm/ui/format";

export const ProprAccountFooter = memo(function ProprAccountFooter({
  derivedRisk,
  isVi,
}: {
  derivedRisk: ReturnType<typeof deriveProprLiveMetrics>["risk"];
  isVi: boolean;
}) {
  const todayPnl = derivedRisk.equity - derivedRisk.dailyLossBase;
  const maxLossVal = derivedRisk.ddLimit;
  const startVal = derivedRisk.phaseStartingBalance;
  const targetVal = derivedRisk.profitTargetEquity ?? startVal * 1.1;
  const rangeSpan = Math.max(1, targetVal - maxLossVal);
  const equityMarkerPct = Math.min(
    100,
    Math.max(0, ((derivedRisk.equity - maxLossVal) / rangeSpan) * 100),
  );
  const startMarkerPct = Math.min(
    100,
    Math.max(0, ((startVal - maxLossVal) / rangeSpan) * 100),
  );

  const profitTargetUsd =
    derivedRisk.profitTargetEquity != null
      ? Math.max(0, derivedRisk.profitTargetEquity - derivedRisk.phaseStartingBalance)
      : null;
  const profitEarnedUsd = derivedRisk.equity - derivedRisk.phaseStartingBalance;

  const dailyMaxLossUsd =
    derivedRisk.maxDailyLossPercent > 0
      ? derivedRisk.dailyLossBase - derivedRisk.dailyLimit
      : 0;
  const dailyLossUsedUsd =
    derivedRisk.maxDailyLossPercent > 0
      ? Math.max(0, derivedRisk.dailyLossBase - derivedRisk.equity)
      : 0;

  const ddRef =
    derivedRisk.drawdownType === "trailing"
      ? derivedRisk.highWaterMark
      : derivedRisk.phaseStartingBalance;
  const ddUsedUsd = Math.max(0, ddRef - derivedRisk.equity);

  const dailyLimitMarkerPct =
    dailyMaxLossUsd > 0 && derivedRisk.dailyLimit > 0
      ? Math.min(100, Math.max(0, ((derivedRisk.dailyLimit - maxLossVal) / rangeSpan) * 100))
      : null;

  return (
    <div
      data-slot="propr-account-footer"
      className="shrink-0 mt-auto flex flex-col gap-1 px-2.5 py-1.5 border-t border-border/65 dark:border-white/[0.12] bg-card/50 dark:bg-black shadow-none"
    >
      <div className="flex items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-2 min-w-0">
          <DottedMetricLabel
            label="Account Value"
            className="text-micro leading-4 shrink-0"
            tooltip={
              isVi
                ? "Tổng Equity tài khoản Propr hiện tại bao gồm lời/lỗ thả nổi."
                : "Current Propr account equity including open unrealized PnL."
            }
          />
          <span className="font-sans text-[15px] leading-5 font-bold tabular-nums lining-nums tracking-tight text-foreground truncate">
            {formatUsd(derivedRisk.equity)}
          </span>
        </div>
        <div className="flex items-baseline gap-1.5 shrink-0">
          <span className="text-micro leading-4 text-muted-foreground">Today</span>
          <span
            className={cn(
              "font-sans text-xs leading-4 font-bold tabular-nums lining-nums",
              todayPnl > 0 ? "text-bull" : todayPnl < 0 ? "text-bear" : "text-foreground",
            )}
          >
            {formatSignedUsd(todayPnl)}
          </span>
        </div>
      </div>

      {/* Max Loss — Daily Limit — Start — Target neutral corridor bar with floor danger zone */}
      <div className="flex flex-col gap-0.5">
        <div className="relative h-2 flex items-center">
          <div className="relative w-full h-1 rounded-full bg-muted-foreground/25 overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 bg-bear/45 rounded-l-full"
              style={{
                width: `${dailyLimitMarkerPct ?? Math.min(35, startMarkerPct * 0.5)}%`,
              }}
              aria-hidden="true"
            />
          </div>
          {dailyLimitMarkerPct != null && (
            <span
              className="absolute -top-0.5 h-2.5 w-0.5 -translate-x-1/2 bg-bear/85 rounded-full"
              style={{ left: `${dailyLimitMarkerPct}%` }}
              title={`Daily Limit: ${formatUsd(derivedRisk.dailyLimit)}`}
              aria-hidden="true"
            />
          )}
          <span
            className="absolute top-0 bottom-0 w-0.5 bg-foreground/45 rounded-full"
            style={{ left: `${startMarkerPct}%` }}
            aria-hidden="true"
          />
          <span
            className="absolute -top-0.5 -translate-x-1/2 size-1.5 rotate-45 bg-foreground"
            style={{ left: `${equityMarkerPct}%` }}
            aria-hidden="true"
          />
        </div>

        <div className="grid grid-cols-3 text-micro leading-tight">
          <div className="flex items-center gap-1">
            <span className="text-muted-foreground">Max Loss</span>
            <span className="font-sans font-semibold tabular-nums text-foreground">
              {formatUsd(maxLossVal, 0)}
            </span>
          </div>
          <div className="flex items-center justify-center gap-1">
            <span className="text-muted-foreground">Start</span>
            <span className="font-sans font-semibold tabular-nums text-foreground">
              {formatUsd(startVal, 0)}
            </span>
          </div>
          <div className="flex items-center justify-end gap-1">
            <span className="text-muted-foreground">
              {derivedRisk.profitTargetEquity != null ? "Target" : "HWM"}
            </span>
            <span className="font-sans font-semibold tabular-nums text-foreground">
              {formatUsd(
                derivedRisk.profitTargetEquity != null ? targetVal : derivedRisk.highWaterMark,
                0,
              )}
            </span>
          </div>
        </div>
      </div>

      {/* Always-Visible 2-Row Compact Bento Telemetry Grid (Borderless, Zero Collapse) */}
      <div className="flex flex-col gap-1 pt-0.5">
        {(profitTargetUsd != null || dailyMaxLossUsd > 0) && (
          <div className="grid grid-cols-2 gap-1">
            {profitTargetUsd != null && (
              <div className="flex flex-col gap-0.5 px-2 py-1 rounded-md bg-muted/25 dark:bg-black dark:border dark:border-white/[0.09] min-w-0">
                <span className="text-micro leading-3 text-muted-foreground truncate">
                  Profit Target
                </span>
                <span className="font-sans text-micro leading-3.5 tabular-nums lining-nums truncate">
                  <span className={profitEarnedUsd >= 0 ? "text-bull font-semibold" : "text-bear font-semibold"}>
                    {profitEarnedUsd < 0 ? `-${formatUsd(profitEarnedUsd)}` : formatUsd(profitEarnedUsd)}
                  </span>
                  <span className="text-muted-foreground"> / {formatUsd(profitTargetUsd, 0)}</span>
                </span>
              </div>
            )}

            {dailyMaxLossUsd > 0 && (
              <div className="flex flex-col gap-0.5 px-2 py-1 rounded-md bg-muted/25 dark:bg-black dark:border dark:border-white/[0.09] min-w-0">
                <span className="text-micro leading-3 text-muted-foreground truncate">
                  Daily Loss
                </span>
                <span className="font-sans text-micro leading-3.5 tabular-nums lining-nums truncate">
                  <span
                    className={cn(
                      "font-semibold",
                      dailyLossUsedUsd >= dailyMaxLossUsd
                        ? "text-bear"
                        : dailyMaxLossUsd > 0 && dailyLossUsedUsd >= dailyMaxLossUsd * 0.5
                          ? "text-warn"
                          : "text-foreground",
                    )}
                  >
                    {formatUsd(dailyLossUsedUsd)}
                  </span>
                  <span className="text-muted-foreground"> / {formatUsd(dailyMaxLossUsd, 0)}</span>
                </span>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-3 gap-1">
          <div className="flex flex-col gap-0.5 px-1.5 py-1 rounded-md bg-muted/25 dark:bg-black dark:border dark:border-white/[0.09] min-w-0">
            <span className="text-micro leading-3 text-muted-foreground truncate">
              Drawdown Used
            </span>
            <span className="font-sans text-micro leading-3.5 tabular-nums lining-nums truncate">
              <span
                className={cn(
                  "font-semibold",
                  ddUsedUsd >= derivedRisk.ddAmount
                    ? "text-bear"
                    : derivedRisk.ddAmount > 0 && ddUsedUsd >= derivedRisk.ddAmount * 0.5
                      ? "text-warn"
                      : "text-foreground",
                )}
              >
                {formatUsd(ddUsedUsd, 0)}
              </span>
              <span className="text-muted-foreground"> / {formatUsd(derivedRisk.ddAmount, 0)}</span>
            </span>
          </div>

          <div className="flex flex-col gap-0.5 px-1.5 py-1 rounded-md bg-muted/25 dark:bg-black dark:border dark:border-white/[0.09] min-w-0">
            <span className="text-micro leading-3 text-muted-foreground truncate">
              Unrealized PnL
            </span>
            <span
              className={cn(
                "font-sans text-micro leading-3.5 font-semibold tabular-nums lining-nums truncate",
                derivedRisk.totalUnrealizedPnl > 0
                  ? "text-bull"
                  : derivedRisk.totalUnrealizedPnl < 0
                    ? "text-bear"
                    : "text-foreground",
              )}
            >
              {formatSignedUsd(derivedRisk.totalUnrealizedPnl)}
            </span>
          </div>

          <div className="flex flex-col gap-0.5 px-1.5 py-1 rounded-md bg-muted/25 dark:bg-black dark:border dark:border-white/[0.09] min-w-0">
            <DottedMetricLabel
              label="Margin Ratio"
              className="text-micro leading-3 truncate"
              tooltip={
                isVi
                  ? "Tỷ lệ ký quỹ sử dụng hiện tại so với vốn ròng."
                  : "Percentage of available margin currently utilized by open positions."
              }
            />
            <span
              className={cn(
                "inline-flex items-center gap-1 font-sans text-micro leading-3.5 font-semibold tabular-nums lining-nums truncate",
                derivedRisk.marginRatio >= 0.8
                  ? "text-bear"
                  : derivedRisk.marginRatio >= 0.5
                    ? "text-warn"
                    : derivedRisk.marginRatio > 0
                      ? "text-foreground"
                      : "text-muted-foreground",
              )}
            >
              <GaugeIcon className="size-3 shrink-0" />
              <span>{(derivedRisk.marginRatio * 100).toFixed(2)}%</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
});
