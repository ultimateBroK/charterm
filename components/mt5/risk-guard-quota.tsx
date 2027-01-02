"use client";

import { RollingNumber } from "@/components/panelui/rolling-number";
import {
  ShieldAlertIcon,
  CheckCircle2Icon,
  RotateCcwIcon,
  FlameIcon,
  TargetIcon,
  CalendarDaysIcon,
  PencilIcon,
  DatabaseIcon,
  ClockIcon,
  XIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/panelui/button";
import { RangeMeter } from "@/components/panelui/range-meter";
import { Input } from "@/components/panelui/input";
import { Label } from "@/components/panelui/label";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/panelui/popover";
import { formatCurrency } from "@/lib/mt5/format";
import { SaveStatusBadge } from "@/components/ui/save-status-badge";
import type { RiskCardModel } from "./risk-guard-card";
import { riskStatusToMeterColor } from "./risk-meter-color";

export function RiskQuota({ model }: { model: RiskCardModel }) {
  const {
    isVi, risk, liveCountdown, config, isTargetPopoverOpen, flushPendingTargetSave,
    setIsTargetPopoverOpen, account, customTargetAmountInput, setCustomTargetAmountInput,
    setCustomTargetPercentInput, customTargetPercentInput, scheduleCustomTargetAutoSave,
    handleResetCustomTarget, displayFirmShort, dbStatus, dbError, retrySave,
  } = model;

  return (
    <>
      {/* 2. Unified 4-column Risk Quota Bento */}
      <div
        className={cn(
          "relative z-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-0",
          "divide-y sm:divide-y-0 lg:divide-x divide-border/60",
          "sm:[&>*:nth-child(odd)]:border-r sm:[&>*:nth-child(n+3)]:border-t",
          "lg:[&>*:nth-child(odd)]:border-r-0 lg:[&>*:nth-child(n+3)]:border-t-0"
        )}
      >
        {/* Cell 1: Daily DD Buffer */}
        <div className="p-3.5 flex flex-col justify-between gap-2 min-w-0">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-1.5 text-xs">
              <span className="text-foreground font-semibold flex items-center gap-2 min-w-0">
                <div className="size-6 rounded-md bg-muted/50 text-muted-foreground ring-1 ring-border-subtle flex items-center justify-center shrink-0">
                  <FlameIcon className="size-3.5" />
                </div>
                <span className="truncate">{isVi ? "Đệm lỗ ngày" : "Daily DD Buffer"}</span>
              </span>
              <span
                className={cn(
                  "font-mono tabular-nums font-bold text-micro px-1.5 py-0.5 rounded border shrink-0",
                  risk.daily.status === "safe" && "text-foreground/85 bg-muted/40 border-border/60",
                  risk.daily.status === "warning" && "text-warn bg-warn/15 border-warn/30",
                  (risk.daily.status === "danger" || risk.daily.status === "breached") &&
                    "text-bear bg-bear/15 border-bear/30"
                )}
                title={
                  isVi
                    ? `Đệm lỗ ngày còn ${formatCurrency(risk.daily.bufferRemaining)} (~${risk.daily.remainingInR.toFixed(1)}R với 1R = $${risk.config.oneRAmount})`
                    : `Daily buffer: ${formatCurrency(risk.daily.bufferRemaining)} (~${risk.daily.remainingInR.toFixed(1)}R @ 1R = $${risk.config.oneRAmount})`
                }
              >
                {risk.daily.remainingInR.toFixed(1)}R
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <div
                className={cn(
                  "text-xl sm:text-2xl font-bold font-sans tracking-tight tabular-nums leading-none",
                  risk.daily.status === "safe" && "text-foreground",
                  risk.daily.status === "warning" && "text-warn",
                  (risk.daily.status === "danger" || risk.daily.status === "breached") &&
                    "text-bear"
                )}
              >
                <RollingNumber value={risk.daily.bufferRemaining} format={{ style: "currency", currency: "USD" }} />
              </div>
              <span className="text-micro text-muted-foreground font-mono tabular-nums font-semibold shrink-0">
                {isVi ? "tối đa" : "max"} -{risk.daily.limitPercent}%
              </span>
            </div>

            <RangeMeter
              size="compact"
              ticks={25}
              min={0}
              max={100}
              value={Math.min(100, Math.max(0, risk.daily.bufferPercent))}
              color={riskStatusToMeterColor(risk.daily.status)}
              label={isVi ? "Mức đệm lỗ ngày" : "Daily DD Buffer Meter"}
              formatValue={(v) => `${v.toFixed(0)}%`}
            />
          </div>

          <div className="mt-auto pt-2 border-t border-border/40 space-y-1 text-micro font-mono tabular-nums text-muted-foreground">
            {risk.daily.isSoftPause && (
              <div
                className="px-2 py-0.5 rounded bg-warn/15 border border-warn/30 text-warn font-semibold truncate"
                title={isVi ? risk.daily.softPauseExplanationVi : risk.daily.softPauseExplanationEn}
              >
                {isVi ? "Daily Pause (Soft: Tạm dừng giao dịch trong ngày)" : "Daily Pause (Soft: Resumes after reset)"}
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1 min-w-0 truncate">
                <ClockIcon className="size-3 shrink-0 text-muted-foreground" />
                <span className="inline-flex items-baseline gap-1 truncate">
                  <span>{isVi ? "Reset sau" : "Reset in"}</span>
                  {(() => {
                    const cd = liveCountdown || risk.resetInfo?.countdownFormatted || "";
                    const m = cd.match(/(\d+)h\s*(\d+)m/i);
                    if (m) {
                      return (
                        <strong className="text-foreground font-bold inline-flex items-baseline">
                          <RollingNumber value={Number(m[1])} format={{ useGrouping: false, maximumFractionDigits: 0 }} duration={300} />
                          <span>h&nbsp;</span>
                          <RollingNumber value={Number(m[2])} format={{ useGrouping: false, maximumFractionDigits: 0 }} duration={300} />
                          <span>m</span>
                        </strong>
                      );
                    }
                    return <strong className="text-foreground font-bold">{cd}</strong>;
                  })()}
                </span>
              </span>
              <span className="shrink-0">{risk.resetInfo?.resetTimeLocalFormatted}</span>
            </div>
            <div
              className="text-micro text-muted-foreground"
              title={isVi ? risk.resetInfo?.ruleExplanationVi : risk.resetInfo?.ruleExplanationEn}
            >
              {risk.config.firm === "propr" && (
                isVi ? "Mốc: Balance lúc 00:00 UTC (07:00 VN)" : "Base: 00:00 UTC Balance (07:00 ICT)"
              )}
              {risk.config.firm === "goat" && (
                risk.config.modelId === "goat_1dollar"
                  ? (isVi ? "Mốc: 3% vốn ban đầu ($30 cố định)" : "Base: 3% initial ($30 static)")
                  : (isVi ? "Mốc: max(Balance, Equity) lúc 17:00 EST" : "Base: max(Balance, Equity) @ 17:00 EST")
              )}
              {risk.config.firm === "ftmo" && (isVi ? `Mốc: Balance 00:00 CE(S)T − 5% vốn gốc` : `Base: 00:00 CE(S)T Balance − 5% initial`)}
              {risk.config.firm === "the5ers" && (isVi ? `Mốc: max(Balance, Equity) 00:00 EET` : `Base: max(Balance, Equity) @ 00:00 EET`)}
              {risk.config.firm === "e8" && (isVi ? `Mốc: Balance 00:00 server − ${risk.daily.limitPercent}% vốn gốc` : `Base: 00:00 server Balance − ${risk.daily.limitPercent}% initial`)}
              {risk.config.firm === "custom" && (isVi ? "Mốc: Balance đầu ngày chu kỳ 17:00 NY" : "Base: Day start @ 17:00 NY")}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
              <span>
                {isVi ? "Đầu ngày:" : "Day start:"}{" "}
                <strong className="text-foreground font-bold">
                  {formatCurrency(risk.daily.startingCapital)}
                </strong>
              </span>
              <span>
                {isVi ? "Ngưỡng rớt:" : "Breach at:"}{" "}
                <strong className="text-foreground font-bold">
                  {formatCurrency(risk.daily.breachThresholdLevel)}
                </strong>
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 pt-1 border-t border-border/30">
              <span title={isVi ? "Đã chốt kể từ giờ reset" : "Realized since reset"}>
                {isVi ? "Chốt:" : "Clsd:"}{" "}
                <strong className={cn(risk.daily.closedPnlToday >= 0 ? "text-bull" : "text-bear", "font-bold font-mono")}>
                  {formatCurrency(risk.daily.closedPnlToday, { showSign: true })}
                </strong>
              </span>
              <span title={isVi ? "Thả nổi các lệnh đang mở" : "Floating of open trades"}>
                {isVi ? "Nổi:" : "Flt:"}{" "}
                <strong className={cn(risk.daily.floatingPnlToday >= 0 ? "text-bull" : "text-bear", "font-bold font-mono")}>
                  {formatCurrency(risk.daily.floatingPnlToday, { showSign: true })}
                </strong>
              </span>
              <span>
                {isVi ? "Tổng:" : "Total:"}{" "}
                <strong
                  className={cn(
                    risk.todayPnl >= 0 ? "text-bull" : "text-bear",
                    "font-bold font-mono"
                  )}
                >
                  {formatCurrency(risk.todayPnl, { showSign: true })}
                </strong>
                <span className="text-muted-foreground font-mono ml-0.5">
                  / {formatCurrency(-risk.daily.limitAmount)}
                </span>
              </span>
            </div>
          </div>
        </div>

        {/* Cell 2: Max DD Buffer */}
        <div className="p-3.5 flex flex-col justify-between gap-2 min-w-0">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-1.5 text-xs">
              <span className="text-foreground font-semibold flex items-center gap-2 min-w-0">
                <div className="size-6 rounded-md bg-muted/50 text-muted-foreground ring-1 ring-border-subtle flex items-center justify-center shrink-0">
                  <ShieldAlertIcon className="size-3.5" />
                </div>
                <span className="truncate">{isVi ? "Đệm lỗ tối đa" : "Max DD Buffer"}</span>
              </span>
              <span
                className={cn(
                  "font-mono tabular-nums font-bold text-micro px-1.5 py-0.5 rounded border shrink-0",
                  risk.maxDrawdown.status === "safe" && "text-foreground/85 bg-muted/40 border-border/60",
                  risk.maxDrawdown.status === "warning" && "text-warn bg-warn/15 border-warn/30",
                  (risk.maxDrawdown.status === "danger" || risk.maxDrawdown.status === "breached") &&
                    "text-bear bg-bear/15 border-bear/30"
                )}
                title={
                  isVi
                    ? `Đệm lỗ tối đa còn ${formatCurrency(risk.maxDrawdown.bufferRemaining)} (~${risk.maxDrawdown.remainingInR.toFixed(1)}R với 1R = $${risk.config.oneRAmount})`
                    : `Max loss buffer: ${formatCurrency(risk.maxDrawdown.bufferRemaining)} (~${risk.maxDrawdown.remainingInR.toFixed(1)}R @ 1R = $${risk.config.oneRAmount})`
                }
              >
                {risk.maxDrawdown.remainingInR.toFixed(1)}R
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <div
                className={cn(
                  "text-xl sm:text-2xl font-bold font-sans tracking-tight tabular-nums leading-none",
                  risk.maxDrawdown.status === "safe" && "text-foreground",
                  risk.maxDrawdown.status === "warning" && "text-warn",
                  (risk.maxDrawdown.status === "danger" || risk.maxDrawdown.status === "breached") &&
                    "text-bear"
                )}
              >
                <RollingNumber value={risk.maxDrawdown.bufferRemaining} format={{ style: "currency", currency: "USD" }} />
              </div>
              <span className="text-micro text-muted-foreground font-mono tabular-nums font-semibold shrink-0">
                {isVi ? "tối đa" : "max"} -{risk.maxDrawdown.limitPercent}%
              </span>
            </div>

            <RangeMeter
              size="compact"
              ticks={25}
              min={0}
              max={100}
              value={Math.min(100, Math.max(0, risk.maxDrawdown.bufferPercent))}
              color={riskStatusToMeterColor(risk.maxDrawdown.status)}
              label={isVi ? "Mức đệm lỗ tối đa" : "Max DD Buffer Meter"}
              formatValue={(v) => `${v.toFixed(0)}%`}
            />
          </div>

          <div className="mt-auto pt-2 border-t border-border/40 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-micro text-muted-foreground font-mono tabular-nums">
            <span>
              {isVi ? "Ngưỡng vi phạm:" : "Hard stop:"}{" "}
              <strong className="text-foreground font-bold">
                {formatCurrency(risk.maxDrawdown.breachThresholdLevel, { roundWhole: true })}
              </strong>
            </span>
            <span className="text-foreground/90 font-semibold">
              {risk.maxDrawdown.remainingInR.toFixed(1)}R, {risk.maxDrawdown.bufferPercent.toFixed(0)}% {isVi ? "đệm" : "buffer"}
            </span>
          </div>
        </div>

        {/* Cell 3: Profit Target */}
        <div className="p-3.5 flex flex-col justify-between gap-2 min-w-0">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs gap-1">
              <div className="flex items-center gap-2 min-w-0">
                <div className="size-6 rounded-md bg-muted/50 text-muted-foreground ring-1 ring-border-subtle flex items-center justify-center shrink-0">
                  <TargetIcon className="size-3.5" />
                </div>
                <span className="text-foreground font-semibold">{isVi ? "Mục tiêu lợi nhuận" : "Profit Target"}</span>
                {risk.profitTarget.isCustom && (
                  <span
                    className="inline-flex items-center gap-1 text-micro font-mono px-1.5 py-0.5 rounded bg-bull/15 text-bull border border-bull/30 shrink-0"
                    title={isVi ? "Mục tiêu tùy chỉnh đã lưu trong database SQLite" : "Custom target saved to SQLite DB"}
                  >
                    <DatabaseIcon className="size-2.5" />
                    {isVi ? "Tùy chỉnh" : "Custom"}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <span
                  className={cn(
                    "font-mono tabular-nums font-bold text-micro px-1.5 py-0.5 rounded border",
                    risk.profitTarget.isAchieved
                      ? "text-bull bg-bull/15 border-bull/30"
                      : "text-muted-foreground bg-muted/40 border-border/40"
                  )}
                >
                  {config.profitTargetPercent === 0 && !risk.profitTarget.isCustom
                    ? isVi
                      ? "Funded"
                      : "Funded"
                    : `${risk.profitTarget.progressPercent.toFixed(1)}%`}
                </span>

                {/* Quick Edit Popover */}
                <Popover
                  open={isTargetPopoverOpen}
                  onOpenChange={(nextOpen) => {
                    if (!nextOpen) flushPendingTargetSave();
                    setIsTargetPopoverOpen(nextOpen);
                  }}
                >
                  <PopoverTrigger
                    render={
                      <Button
                        variant="outline"
                        size="icon-xs"
                        className="size-6 text-muted-foreground"
                        aria-label={isVi ? "Tự chỉnh mục tiêu & lưu vào DB" : "Custom target & save to DB"}
                        title={isVi ? "Tự chỉnh mục tiêu & lưu vào DB" : "Custom target & save to DB"}
                      >
                        <PencilIcon className="size-3" />
                      </Button>
                    }
                  />
                  <PopoverContent
                    align="end"
                    className="w-80 p-4 text-xs font-sans rounded-xl space-y-3 z-50"
                  >
                    <div className="flex items-center justify-between pb-2 border-b border-border/40">
                      <div className="flex items-center gap-1.5">
                        <TargetIcon className="size-4" />
                        <span className="font-bold text-foreground text-xs">
                          {isVi ? "Mục tiêu Lợi nhuận (Lưu DB)" : "Custom Profit Target"}
                        </span>
                      </div>
                      <span className="font-mono text-micro text-muted-foreground">#{account.login}</span>
                    </div>

                    <p className="text-micro text-muted-foreground leading-relaxed">
                      {isVi
                        ? "Thiết lập mục tiêu lợi nhuận riêng cho tài khoản. Dữ liệu sẽ được lưu vĩnh viễn vào SQLite database."
                        : "Set a custom profit target. Persisted permanently to SQLite DB."}
                    </p>

                    <div className="space-y-2.5 pt-1">
                      <div>
                        <Label className="text-micro text-muted-foreground font-medium">
                          {isVi ? "Mục tiêu bằng tiền ($ USD)" : "Target Profit ($ USD)"}
                        </Label>
                        <div className="relative mt-1">
                          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground font-mono text-xs">$</span>
                          <Input
                            type="number"
                            step="50"
                            min="0"
                            placeholder="500"
                            value={customTargetAmountInput}
                            onChange={(e) => {
                              const val = e.target.value;
                              setCustomTargetAmountInput(val);
                              const cap = (account.initialBalance && account.initialBalance > 0) ? account.initialBalance : (account.balance || 10000);
                              let nextPctNum: number | undefined;
                              if (val && !isNaN(Number(val)) && cap > 0) {
                                const pctStr = ((Number(val) / cap) * 100).toFixed(1);
                                setCustomTargetPercentInput(pctStr);
                                nextPctNum = Number(pctStr);
                              } else {
                                const p = Number(customTargetPercentInput);
                                nextPctNum = !isNaN(p) && p > 0 ? p : undefined;
                              }
                              const amtNum = Number(val);
                              scheduleCustomTargetAutoSave(
                                !isNaN(amtNum) && amtNum > 0 ? amtNum : undefined,
                                nextPctNum && nextPctNum > 0 ? nextPctNum : undefined,
                              );
                            }}
                            className="h-8 pl-6 font-mono text-xs bg-background border-border/40 text-foreground focus-visible:ring-1 focus-visible:ring-bull"
                          />
                        </div>
                      </div>

                      <div>
                        <Label className="text-micro text-muted-foreground font-medium">
                          {isVi ? "Hoặc theo tỷ lệ vốn ban đầu (%)" : "Or Target Percentage (%)"}
                        </Label>
                        <div className="relative mt-1">
                          <Input
                            type="number"
                            step="0.5"
                            min="0"
                            placeholder="5.0"
                            value={customTargetPercentInput}
                            onChange={(e) => {
                              const val = e.target.value;
                              setCustomTargetPercentInput(val);
                              const cap = (account.initialBalance && account.initialBalance > 0) ? account.initialBalance : (account.balance || 10000);
                              let nextAmtNum: number | undefined;
                              if (val && !isNaN(Number(val)) && cap > 0) {
                                const amtRounded = Math.round(cap * (Number(val) / 100));
                                setCustomTargetAmountInput(String(amtRounded));
                                nextAmtNum = amtRounded;
                              } else {
                                const a = Number(customTargetAmountInput);
                                nextAmtNum = !isNaN(a) && a > 0 ? a : undefined;
                              }
                              const pctNum = Number(val);
                              scheduleCustomTargetAutoSave(
                                nextAmtNum && nextAmtNum > 0 ? nextAmtNum : undefined,
                                !isNaN(pctNum) && pctNum > 0 ? pctNum : undefined,
                              );
                            }}
                            className="h-8 pr-7 font-mono text-xs bg-background border-border/40 text-foreground focus-visible:ring-1 focus-visible:ring-bull"
                          />
                          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground font-mono text-xs">%</span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 flex items-center justify-between gap-2 border-t border-border/40">
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={handleResetCustomTarget}
                        className="px-2 text-micro text-muted-foreground"
                        title={isVi ? "Xóa tùy chỉnh, quay về chuẩn quỹ" : "Reset to firm preset"}
                      >
                        <RotateCcwIcon className="size-3" />
                        {isVi ? "Mặc định quỹ" : "Reset"}
                      </Button>

                      <SaveStatusBadge
                        status={dbStatus}
                        error={dbError}
                        isVi={isVi}
                        scopeLabel="DB"
                        compact
                        onRetry={retrySave}
                      />

                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          flushPendingTargetSave();
                          setIsTargetPopoverOpen(false);
                        }}
                        className="h-7 px-3 text-micro font-semibold shrink-0"
                      >
                        {isVi ? "Hoàn tất" : "Done"}
                      </Button>
                    </div>
                  </PopoverContent>
                </Popover>
              </div>
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <div
                className={cn(
                  "text-xl sm:text-2xl font-bold font-sans tracking-tight tabular-nums leading-none",
                  risk.profitTarget.currentProfit >= 0 ? "text-bull" : "text-bear"
                )}
              >
                <RollingNumber
                  value={risk.profitTarget.currentProfit}
                  format={{ style: "currency", currency: "USD", signDisplay: "exceptZero" }}
                />
              </div>
              <span className="text-micro text-muted-foreground font-mono tabular-nums font-semibold shrink-0">
                {config.profitTargetPercent > 0 || risk.profitTarget.isCustom
                  ? `/ ${formatCurrency(risk.profitTarget.targetAmount, { roundWhole: true })}`
                  : isVi
                  ? "Không áp target"
                  : "No target"}
              </span>
            </div>

            <RangeMeter
              size="compact"
              ticks={25}
              min={0}
              max={100}
              value={Math.min(100, Math.max(0, risk.profitTarget.progressPercent))}
              color={
                risk.profitTarget.isAchieved
                  ? "success"
                  : risk.profitTarget.currentProfit < 0
                    ? "warning"
                    : "success"
              }
              label={isVi ? "Tiến độ mục tiêu lợi nhuận" : "Profit Target Meter"}
              formatValue={(v) =>
                config.profitTargetPercent === 0 && !risk.profitTarget.isCustom
                  ? "Funded"
                  : `${v.toFixed(1)}%`
              }
            />
          </div>

          <div className="mt-auto pt-2 border-t border-border/40 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-micro text-muted-foreground font-mono tabular-nums">
            <span>
              {risk.profitTarget.isAchieved ? (
                <strong className="text-bull font-bold flex items-center gap-1">
                  <CheckCircle2Icon className="size-3" />
                  {isVi ? "Đã đạt mục tiêu!" : "Target reached!"}
                </strong>
              ) : (
                <>
                  {isVi ? "Còn thiếu:" : "Remaining:"}{" "}
                  <strong className="text-foreground font-bold">
                    {formatCurrency(risk.profitTarget.remainingAmount)}
                  </strong>
                </>
              )}
            </span>
            <span className="text-foreground/90 font-semibold">
              {config.profitTargetPercent > 0 || risk.profitTarget.isCustom
                ? `+${risk.profitTarget.targetPercent.toFixed(1)}% ${isVi ? "mục tiêu" : "target"}`
                : isVi
                  ? "Lãi/Lỗ thực"
                  : "Live P&L"}
            </span>
          </div>
        </div>

        {/* Cell 4: Valid Trading Days */}
        <div className="p-3.5 flex flex-col justify-between gap-2 min-w-0">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-1.5 text-xs">
              <span
                className="text-foreground font-semibold flex items-center gap-2 min-w-0"
                title={
                  risk.tradingDays.type === "profitable_days"
                    ? isVi
                      ? `Yêu cầu ngày có lãi: Đóng tối thiểu 1 lệnh và tổng lãi ròng ngày ≥0.5% vốn gốc (≥ +${formatCurrency(risk.tradingDays.minDailyProfitAmount || 50)})`
                      : `Profitable day: Closed trades net profit ≥0.5% of initial cap (≥ +${formatCurrency(risk.tradingDays.minDailyProfitAmount || 50)})`
                    : isVi
                    ? "Mỗi ngày đóng ít nhất 1 lệnh"
                    : "At least 1 closed trade per day"
                }
              >
                <div className="size-6 rounded-md bg-info/15 text-info ring-1 ring-info/30 flex items-center justify-center shrink-0">
                  <CalendarDaysIcon className="size-3.5" />
                </div>
                <span className="truncate">
                  {risk.tradingDays.type === "profitable_days"
                    ? isVi
                      ? "Ngày có lãi (≥0.5%)"
                      : "Min Profitable Days"
                    : isVi
                    ? "Ngày hợp lệ"
                    : "Valid Trading Days"}
                </span>
              </span>
              <span
                className={cn(
                  "font-mono tabular-nums font-bold text-micro px-1.5 py-0.5 rounded border shrink-0",
                  risk.tradingDays.isRequirementMet
                    ? "text-bull bg-bull/15 border-bull/30"
                    : "text-muted-foreground bg-muted/40 border-border/40"
                )}
              >
                {config.minTradingDays === 0
                  ? isVi
                    ? "Không bắt buộc"
                    : "No min days"
                  : risk.tradingDays.isRequirementMet
                  ? isVi
                    ? "Đạt yêu cầu"
                    : "Passed"
                  : isVi
                  ? `Còn ${risk.tradingDays.daysRemaining} ngày`
                  : `${risk.tradingDays.daysRemaining} ${risk.tradingDays.daysRemaining === 1 ? "day" : "days"} left`}
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <div className="text-xl sm:text-2xl font-bold font-sans tracking-tight tabular-nums text-foreground leading-none">
                <RollingNumber value={risk.tradingDays.currentDays} />{" "}
                <span className="text-xs text-muted-foreground font-sans font-medium">
                  / {risk.tradingDays.minRequiredDays} {isVi ? "ngày" : "days"}
                </span>
              </div>
              <span className="text-xs font-mono shrink-0">
                {risk.tradingDays.isRequirementMet ? (
                  <CheckCircle2Icon className="size-4" />
                ) : (
                  <XIcon className="size-4 text-muted-foreground" />
                )}
              </span>
            </div>

            <RangeMeter
              size="compact"
              ticks={25}
              min={0}
              max={
                risk.tradingDays.minRequiredDays > 0
                  ? risk.tradingDays.minRequiredDays
                  : Math.max(5, risk.tradingDays.currentDays, risk.accountAgeDays)
              }
              value={
                risk.tradingDays.minRequiredDays > 0
                  ? Math.min(risk.tradingDays.minRequiredDays, risk.tradingDays.currentDays)
                  : risk.tradingDays.currentDays
              }
              color={risk.tradingDays.isRequirementMet ? "success" : "info"}
              label={isVi ? "Tiến độ ngày giao dịch" : "Trading Days Meter"}
              formatValue={(v) =>
                risk.tradingDays.minRequiredDays > 0
                  ? `${v}/${risk.tradingDays.minRequiredDays}d`
                  : `${v}d`
              }
            />
          </div>

          <div className="mt-auto pt-2 border-t border-border/40 space-y-1 text-micro text-muted-foreground font-mono tabular-nums">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
              <span>
                {risk.tradingDays.type === "profitable_days" ? (
                  <span>
                    {isVi ? "Cần:" : "Need:"}{" "}
                    <strong className="text-foreground font-bold">
                      ≥+{formatCurrency(risk.tradingDays.minDailyProfitAmount || 50)}{isVi ? "/ngày" : "/day"}
                    </strong>
                  </span>
                ) : (
                  <span>
                    1R = <strong className="text-foreground font-bold">${risk.config.oneRAmount}</strong>
                  </span>
                )}
              </span>
              <span className="text-muted-foreground font-medium">
                {displayFirmShort} ({config.phase === "phase1" ? "Phase 1" : config.phase === "phase2" ? "Phase 2" : config.phase === "phase3" ? "Phase 3" : "Funded"})
              </span>
            </div>
            <div className="flex items-center justify-between pt-1 border-t border-border/30">
              <span className="flex items-center gap-1">
                <ClockIcon className="size-3 text-muted-foreground" />
                <span>{isVi ? "Tuổi tài khoản:" : "Account age:"}</span>
              </span>
              <span className="font-bold text-foreground">
                {risk.accountAgeDays > 0
                  ? (isVi ? `${risk.accountAgeDays} ngày` : `${risk.accountAgeDays} ${risk.accountAgeDays === 1 ? "day" : "days"}`)
                  : (isVi ? "Chưa vào lệnh" : "No trades")}
                {risk.firstTradeDate ? (
                  <span className="text-micro text-muted-foreground font-normal ml-1">
                    ({isVi ? `từ ${risk.firstTradeDate}` : `since ${risk.firstTradeDate}`})
                  </span>
                ) : null}
              </span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
