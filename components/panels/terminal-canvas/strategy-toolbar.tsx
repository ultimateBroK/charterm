"use client";

import React, { memo, useState } from "react";
import {
  ZapIcon,
  ChevronDownIcon,
  CheckIcon,
  HistoryIcon,
  SlidersHorizontalIcon,
  ShieldAlertIcon,
  CrosshairIcon,
} from "lucide-react";
import { Button } from "@/components/panelui/button";
import { cn } from "@/lib/utils";
import type { UsePriceActionStrategyReturn } from "./use-price-action-strategy";
import {
  SETUP_METADATA,
  type ExecutionModel,
  type PriceActionSetupType,
} from "@/lib/signals/price-action-engine";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

export interface StrategyToolbarProps {
  strategy: UsePriceActionStrategyReturn;
  className?: string;
  isHudOpen?: boolean;
  onToggleHud?: () => void;
}

const EXECUTION_MODELS: Array<{
  id: ExecutionModel;
  titleVi: string;
  titleEn: string;
  descVi: string;
}> = [
  {
    id: "confirmation",
    titleVi: "Xác nhận (Confirmation)",
    titleEn: "Confirmation",
    descVi: "Vào lệnh ngay khi nến tín hiệu đóng cửa (Section 7.1)",
  },
  {
    id: "retest",
    titleVi: "Retest (Kiểm tra lại)",
    titleEn: "Retest",
    descVi: "Vào lệnh khi giá hồi quy chạm biên POI / Breakout (Section 7.2)",
  },
  {
    id: "limit_ce",
    titleVi: "Limit CE 50%",
    titleEn: "Limit CE",
    descVi: "Đặt Limit tại trung điểm 50% Consequent Encroachment (Section 7.3)",
  },
];

const SETUP_OPTIONS: Array<{
  id: "all" | PriceActionSetupType;
  labelVi: string;
  section: string;
}> = [
  { id: "all", labelVi: "Tất cả 6 Setup (Toàn diện)", section: "All" },
  { id: "trend_pullback", labelVi: "6.1 Trend Pullback", section: "6.1" },
  { id: "breakout_retest", labelVi: "6.2 Breakout Retest", section: "6.2" },
  { id: "liquidity_sweep_reversal", labelVi: "6.3 Sweep Reversal", section: "6.3" },
  { id: "range_fade", labelVi: "6.4 Range Fade", section: "6.4" },
  { id: "false_breakout", labelVi: "6.5 False Breakout", section: "6.5" },
  { id: "smc_a_sequence", labelVi: "6.6 SMC Chuỗi A", section: "6.6" },
];

export const StrategyToolbar = memo(function StrategyToolbar({
  strategy,
  className,
  isHudOpen = true,
  onToggleHud,
}: StrategyToolbarProps) {
  const {
    isEnabled,
    toggleIsEnabled,
    executionModel,
    setExecutionModel,
    showHistoricalSignals,
    toggleHistoricalSignals,
    selectedSetupFilter,
    setSelectedSetupFilter,
    signal,
  } = strategy;

  const [execOpen, setExecOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);

  const activeModel = EXECUTION_MODELS.find((m) => m.id === executionModel);
  const activeSetup = SETUP_OPTIONS.find((s) => s.id === selectedSetupFilter);

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-1 sm:gap-1.5 rounded-lg border border-border/60 bg-background/90 px-2 py-1 shadow-2xl backdrop-blur-md text-xs text-foreground animate-in slide-in-from-top-1 duration-150 pointer-events-auto",
        isEnabled ? "border-emerald-500/40 shadow-emerald-950/20" : "opacity-80",
        className
      )}
    >
      {/* 1. Main Strategy Toggle & Brand Badge */}
      <Button
        variant="outline"
        size="sm"
        onClick={toggleIsEnabled}
        className={cn(
          "h-6 gap-1.5 px-2 py-0.5 font-mono text-[11px] font-bold transition-all",
          isEnabled
            ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-400 shadow-xs ring-1 ring-emerald-500/30 hover:not-disabled:bg-emerald-500/20 hover:not-disabled:text-emerald-400"
            : "border-border/60 bg-muted/40 text-muted-foreground hover:not-disabled:bg-muted/70 hover:not-disabled:text-foreground"
        )}
        title={isEnabled ? "Tắt Chiến lược Price Action 2026" : "Bật Chiến lược Price Action 2026"}
      >
        <ZapIcon className={cn("size-3.5", isEnabled ? "text-emerald-400 fill-emerald-400/20 animate-pulse" : "text-muted-foreground")} />
        <span className="tracking-tight">PA 2026</span>
        <span
          className={cn(
            "size-1.5 rounded-full",
            isEnabled ? "bg-emerald-400 animate-ping" : "bg-muted-foreground/40"
          )}
        />
      </Button>

      {/* 2. Execution Model Dropdown */}
      <Popover open={execOpen} onOpenChange={setExecOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            disabled={!isEnabled}
            className={cn(
              "h-6 gap-1 px-1.5 py-0.5 border-border/60 bg-muted/30 text-[11px] font-mono hover:not-disabled:bg-muted/60 hover:not-disabled:border-primary/40",
              execOpen && "border-primary/50 bg-primary/10 text-primary hover:not-disabled:bg-primary/15 hover:not-disabled:text-primary"
            )}
            title="Mô hình thực thi lệnh (Section 7)"
          >
            <CrosshairIcon className="size-3 text-cyan-400 shrink-0" />
            <span className="hidden sm:inline font-semibold text-foreground/90">
              {activeModel?.titleEn || "Confirmation"}
            </span>
            <ChevronDownIcon className="size-2.5 text-muted-foreground" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-64 p-1.5 rounded-xl glass-elevated z-50">
          <div className="px-2 py-1 text-[10px] font-semibold text-muted-foreground border-b border-border/50 mb-1">
            MÔ HÌNH VÀO LỆNH (SECTION 7)
          </div>
          <div className="flex flex-col gap-0.5">
            {EXECUTION_MODELS.map((m) => (
              <Button
                key={m.id}
                variant="ghost"
                size="sm"
                onClick={() => {
                  setExecutionModel(m.id);
                  setExecOpen(false);
                }}
                className={cn(
                  "h-auto items-start justify-between px-2 py-1.5 rounded-lg text-left text-xs font-normal whitespace-normal",
                  executionModel === m.id
                    ? "bg-primary/15 text-primary font-bold border border-primary/30 hover:not-disabled:bg-primary/20 hover:not-disabled:text-primary"
                    : "text-foreground hover:not-disabled:bg-muted/60"
                )}
              >
                <div>
                  <div className="font-semibold text-[11px]">{m.titleVi}</div>
                  <div className="text-[10px] text-muted-foreground mt-0.5 leading-snug">
                    {m.descVi}
                  </div>
                </div>
                {executionModel === m.id && <CheckIcon className="size-3.5 text-primary shrink-0 mt-0.5" />}
              </Button>
            ))}
          </div>
        </PopoverContent>
      </Popover>

      {/* 3. Setup Filter Dropdown */}
      <Popover open={filterOpen} onOpenChange={setFilterOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            disabled={!isEnabled}
            className={cn(
              "h-6 gap-1 px-1.5 py-0.5 border-border/60 bg-muted/30 text-[11px] font-mono hover:not-disabled:bg-muted/60 hover:not-disabled:border-primary/40",
              selectedSetupFilter !== "all" && "border-amber-500/50 text-amber-400 bg-amber-500/10 hover:not-disabled:bg-amber-500/15 hover:not-disabled:text-amber-400"
            )}
            title="Lọc Setup Price Action (Mục 6.1 – 6.6)"
          >
            <span className="font-medium text-foreground/80">
              {activeSetup ? activeSetup.section : "All"}
            </span>
            <ChevronDownIcon className="size-2.5 text-muted-foreground" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-56 p-1.5 rounded-xl glass-elevated z-50">
          <div className="px-2 py-1 text-[10px] font-semibold text-muted-foreground border-b border-border/50 mb-1">
            LỌC THEO SETUP (MỤC 6.1 - 6.6)
          </div>
          <div className="flex flex-col gap-0.5 max-h-56 overflow-y-auto scrollbar-thin">
            {SETUP_OPTIONS.map((opt) => (
              <Button
                key={opt.id}
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSelectedSetupFilter(opt.id);
                  setFilterOpen(false);
                }}
                className={cn(
                  "h-auto justify-between px-2 py-1.5 rounded-lg text-left text-xs font-normal whitespace-normal",
                  selectedSetupFilter === opt.id
                    ? "bg-primary/15 text-primary font-bold border border-primary/30 hover:not-disabled:bg-primary/20 hover:not-disabled:text-primary"
                    : "text-foreground hover:not-disabled:bg-muted/60"
                )}
              >
                <span className="text-[11px] font-mono">{opt.labelVi}</span>
                {selectedSetupFilter === opt.id && <CheckIcon className="size-3.5 text-primary shrink-0" />}
              </Button>
            ))}
          </div>
        </PopoverContent>
      </Popover>

      {/* 4. Historical Signals Toggle */}
      <Button
        variant="outline"
        size="sm"
        disabled={!isEnabled}
        onClick={toggleHistoricalSignals}
        className={cn(
          "h-6 gap-1 px-1.5 py-0.5 text-[11px] font-mono",
          showHistoricalSignals
            ? "border-primary/40 bg-primary/10 text-primary hover:not-disabled:bg-primary/20 hover:not-disabled:text-primary"
            : "border-border/60 bg-muted/30 text-muted-foreground hover:not-disabled:bg-muted/60 hover:not-disabled:text-foreground"
        )}
        title="Bật/Tắt hiển thị tín hiệu lịch sử (150 nến gần nhất)"
      >
        <HistoryIcon className="size-3 shrink-0" />
        <span className="hidden md:inline">Lịch sử</span>
      </Button>

      {/* 5. Cockpit HUD Toggle */}
      {onToggleHud && (
        <Button
          variant="outline"
          size="sm"
          disabled={!isEnabled}
          onClick={onToggleHud}
          className={cn(
            "h-6 gap-1 px-1.5 py-0.5 text-[11px] font-mono",
            isHudOpen
              ? "border-cyan-500/50 bg-cyan-500/15 text-cyan-400 hover:not-disabled:bg-cyan-500/25 hover:not-disabled:text-cyan-400"
              : "border-border/60 bg-muted/30 text-muted-foreground hover:not-disabled:bg-muted/60 hover:not-disabled:text-foreground"
          )}
          title="Bật/Tắt Strategy Cockpit HUD trên biểu đồ"
        >
          <SlidersHorizontalIcon className="size-3 shrink-0" />
          <span className="hidden sm:inline">HUD</span>
        </Button>
      )}

      {/* 6. Active Stance / Outcome Badge */}
      {isEnabled && signal && (
        <div
          className={cn(
            "hidden lg:flex items-center gap-1 px-1.5 py-0.5 h-6 rounded-md border font-mono text-[10px] font-bold shrink-0",
            signal.executionStatus === "in_profit"
              ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-300"
              : signal.executionStatus === "invalidated"
                ? "border-rose-500/50 bg-rose-500/20 text-rose-300"
                : signal.executionStatus === "chased"
                  ? "border-amber-500/50 bg-amber-500/20 text-amber-300"
                  : signal.stance === "buy"
                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-400"
                    : signal.stance === "sell"
                      ? "border-rose-500/40 bg-rose-500/15 text-rose-400"
                      : "border-border/50 bg-muted/30 text-muted-foreground"
          )}
        >
          <span>
            {signal.executionStatus === "in_profit"
              ? `TP1 HIT (+${signal.rrRatio.toFixed(1)}R)`
              : signal.executionStatus === "invalidated"
                ? `SL HIT (-1.0R)`
                : signal.executionStatus === "chased"
                  ? "CHASED"
                  : signal.executionStatus === "pending"
                    ? `PENDING (${signal.scorecard.direction.toUpperCase()})`
                    : signal.stance === "buy"
                      ? `BUY (${signal.scorecard.totalScore}/9)`
                      : signal.stance === "sell"
                        ? `SELL (${signal.scorecard.totalScore}/9)`
                        : "WAIT"}
          </span>
        </div>
      )}
    </div>
  );
});
