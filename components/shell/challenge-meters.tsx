"use client";

import { useState } from "react";
import {
  AlertOctagonIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  LockIcon,
  ShieldCheckIcon,
  TargetIcon,
} from "lucide-react";
import type { RiskGuardCalculation } from "@/lib/mt5/risk-calc";
import { LiquidGlass } from "@/components/ui/liquid-glass";
import { cn } from "@/lib/utils";

type ChallengeMetersProps = {
  risk: RiskGuardCalculation | null;
  className?: string;
  defaultCollapsed?: boolean;
};

export function ChallengeMeters({
  risk,
  className,
  defaultCollapsed = false,
}: ChallengeMetersProps) {
  const [isCollapsed, setIsCollapsed] = useState(defaultCollapsed);
  const [showDcaInfo, setShowDcaInfo] = useState(false);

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

  const fmtMoney = (n: number) => {
    const val = Math.abs(n);
    return `$${val.toLocaleString(undefined, {
      minimumFractionDigits: val % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    })}`;
  };

  const isNearDailyStop =
    risk.daily.bufferPercent <= 25 || risk.daily.remainingInR <= 0.5;

  return (
    <LiquidGlass
      variant="card"
      className={cn(
        "flex flex-col gap-2 p-2.5 rounded-xl transition-all duration-200",
        className
      )}
    >
      {/* Header with Collapsible Toggle — single-line guaranteed */}
      <div className="flex items-center justify-between text-[10px] text-muted-foreground uppercase font-semibold h-5">
        <div className="flex items-center gap-1.5 min-w-0">
          <ShieldCheckIcon className="w-3.5 h-3.5 text-primary shrink-0" />
          <span className="tracking-wider whitespace-nowrap">Thách Thức Quỹ</span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <span
            className={cn(
              "font-mono font-bold px-1.5 py-0.5 rounded text-[9px] border leading-none tracking-tight whitespace-nowrap",
              risk.overallStatus === "safe"
                ? "text-bull bg-bull/15 border-bull/30"
                : risk.overallStatus === "warning"
                  ? "text-warn bg-warn/15 border-warn/30"
                  : "text-bear bg-bear/15 border-bear/30"
            )}
          >
            {risk.overallStatus === "safe"
              ? "AN TOÀN"
              : risk.overallStatus === "warning"
                ? "CẢNH BÁO"
                : "NGUY HIỂM"}
          </span>
          <button
            type="button"
            onClick={() => setIsCollapsed((prev) => !prev)}
            className="p-0.5 rounded hover:bg-muted/50 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            title={isCollapsed ? "Mở rộng" : "Thu gọn"}
            aria-label={isCollapsed ? "Mở rộng khối thách thức quỹ" : "Thu gọn khối thách thức quỹ"}
          >
            {isCollapsed ? (
              <ChevronDownIcon className="w-3.5 h-3.5" />
            ) : (
              <ChevronUpIcon className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {!isCollapsed && (
        <div className="flex flex-col gap-2 pt-0.5 animate-in fade-in-50 duration-200">
          {/* 1. Profit Target Linear Gauge */}
          <div className="flex flex-col gap-1 p-2 rounded-md bg-muted/20 border border-border/40">
            <div className="flex items-center justify-between text-[10px]">
              <div className="flex items-center gap-1 text-muted-foreground min-w-0">
                <TargetIcon className="w-3 h-3 text-primary shrink-0" />
                <span className="whitespace-nowrap">Mục tiêu:</span>
                <span className="font-mono font-semibold text-foreground whitespace-nowrap">
                  {fmtMoney(risk.profitTarget.targetAmount)}
                </span>
              </div>
              <span className="font-mono font-bold text-primary tabular-nums text-[9.5px] shrink-0">
                {targetPct.toFixed(1)}%
              </span>
            </div>

            {/* Linear Progress Bar */}
            <div className="h-1.5 rounded-full bg-muted/60 overflow-hidden relative border border-border/30">
              <div
                className="h-full rounded-full bg-gradient-to-r from-primary/80 to-primary transition-all duration-500"
                style={{ width: `${targetPct}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[9px] font-mono text-muted-foreground">
              <span className="whitespace-nowrap">
                Đạt:{" "}
                <span className="text-foreground font-semibold">
                  {risk.profitTarget.currentProfit >= 0
                    ? `+${fmtMoney(risk.profitTarget.currentProfit)}`
                    : `-${fmtMoney(risk.profitTarget.currentProfit)}`}
                </span>
              </span>
              <span className="whitespace-nowrap">
                Thiếu:{" "}
                <span className="text-muted-foreground font-medium">
                  {fmtMoney(risk.profitTarget.remainingAmount)}
                </span>
              </span>
            </div>
          </div>

          {/* 2. Daily Cushion (Khiên Ngày) */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-[10px]">
              <span className="text-muted-foreground font-medium whitespace-nowrap">Khiên Ngày</span>
              <div className="flex items-center gap-1 font-mono tabular-nums text-[9.5px] shrink-0">
                <span className="text-muted-foreground">Đệm:</span>
                <span className="font-semibold text-foreground">
                  {fmtMoney(risk.daily.bufferRemaining)}
                </span>
                <span className="text-[9px] text-muted-foreground/80">
                  ({risk.daily.remainingInR.toFixed(1)}R)
                </span>
              </div>
            </div>

            {/* Cushion Bar */}
            <div className="h-1.5 rounded-full bg-muted/60 overflow-hidden relative border border-border/30">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-500",
                  dailyBufferPct >= 60
                    ? "bg-emerald-500"
                    : dailyBufferPct >= 30
                      ? "bg-amber-500"
                      : "bg-rose-500"
                )}
                style={{ width: `${dailyBufferPct}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[9px] font-mono text-muted-foreground">
              <span className="whitespace-nowrap">Hạn mức: {fmtMoney(risk.daily.limitAmount)}</span>
              <span className="whitespace-nowrap">
                Lỗ:{" "}
                <span
                  className={cn(
                    "font-semibold",
                    risk.todayPnl < 0 ? "text-bear" : "text-foreground"
                  )}
                >
                  {risk.todayPnl < 0
                    ? `-${fmtMoney(risk.todayPnl)}`
                    : fmtMoney(risk.todayPnl)}
                </span>
              </span>
            </div>
          </div>

          {/* 3. Max Drawdown Cushion (Khiên Tổng) */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-[10px]">
              <span className="text-muted-foreground font-medium whitespace-nowrap">Khiên Tổng</span>
              <div className="flex items-center gap-1 font-mono tabular-nums text-[9.5px] shrink-0">
                <span className="text-muted-foreground">Đệm:</span>
                <span className="font-semibold text-foreground">
                  {fmtMoney(risk.maxDrawdown.bufferRemaining)}
                </span>
                <span className="text-[9px] text-muted-foreground/80">
                  ({risk.maxDrawdown.remainingInR.toFixed(1)}R)
                </span>
              </div>
            </div>

            {/* Max DD Cushion Bar */}
            <div className="h-1.5 rounded-full bg-muted/60 overflow-hidden relative border border-border/30">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-500",
                  maxDdBufferPct >= 60
                    ? "bg-emerald-500"
                    : maxDdBufferPct >= 30
                      ? "bg-amber-500"
                      : "bg-rose-500"
                )}
                style={{ width: `${maxDdBufferPct}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[9px] font-mono text-muted-foreground">
              <span className="whitespace-nowrap">Max DD: {fmtMoney(risk.maxDrawdown.limitAmount)}</span>
              <span className="whitespace-nowrap">Sàn: {fmtMoney(risk.maxDrawdown.breachThresholdLevel)}</span>
            </div>
          </div>

          {/* 4. Daily Loss Hard Stop Badge (Mục 9.6) — single-line guaranteed */}
          {isNearDailyStop ? (
            <div className="p-1.5 rounded-md bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center gap-1.5 font-mono text-[9.5px] font-semibold animate-pulse">
              <LockIcon className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span className="whitespace-nowrap">KHÓA: Chạm giới hạn lỗ ngày</span>
            </div>
          ) : (
            <div className="px-2 py-1 rounded-md bg-muted/25 border border-border/35 flex items-center justify-between text-[9.5px] font-mono">
              <div className="flex items-center gap-1 text-muted-foreground">
                <ShieldCheckIcon className="w-3 h-3 text-bull shrink-0" />
                <span className="whitespace-nowrap">Kỷ luật ngày:</span>
              </div>
              <span className="text-bull font-bold whitespace-nowrap shrink-0">
                Còn {risk.daily.remainingInR.toFixed(1)}/2R
              </span>
            </div>
          )}

          {/* 5. DCA Warning Rule (Mục 8.7 Playbook) — clean interactive accordion */}
          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => setShowDcaInfo((prev) => !prev)}
              className="w-full px-2 py-1 rounded-md bg-amber-500/10 hover:bg-amber-500/15 border border-amber-500/25 flex items-center justify-between text-[9.5px] text-amber-400/90 transition-colors cursor-pointer text-left font-mono"
            >
              <div className="flex items-center gap-1.5 font-semibold min-w-0">
                <AlertOctagonIcon className="w-3 h-3 text-amber-400 shrink-0" />
                <span className="whitespace-nowrap">Cấm nhồi lệnh (Mục 8.7)</span>
              </div>
              <ChevronDownIcon
                className={cn(
                  "w-3 h-3 text-muted-foreground shrink-0 transition-transform duration-200",
                  showDcaInfo && "rotate-180"
                )}
              />
            </button>

            {showDcaInfo && (
              <div className="p-1.5 rounded-md bg-amber-500/5 border border-amber-500/20 text-[9px] text-amber-200/90 leading-relaxed font-sans animate-in fade-in-50 duration-150">
                Cấm nhồi lệnh khi giá đi ngược. Nhồi 3–5 lệnh biến rủi ro 0.5% thành 4.5%–10% tài khoản. Luôn tôn trọng Stoploss cố định!
              </div>
            )}
          </div>
        </div>
      )}
    </LiquidGlass>
  );
}
