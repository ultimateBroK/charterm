"use client";

import { useState } from "react";
import {
  TrendingUpIcon,
  ShieldAlertIcon,
  PercentIcon,
  ScaleIcon,
  ActivityIcon,
  ZapIcon,
  CheckCircle2Icon,
  AlertTriangleIcon,
} from "lucide-react";
import type { QuantStageId, QuantTelemetryReport } from "@/lib/quant";
import { QUANT_STAGES, getFormulasByStage } from "@/lib/quant";
import { StageStepper } from "./stage-stepper";
import { FormulaCard } from "./formula-card";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface PipelineViewProps {
  telemetry: QuantTelemetryReport;
  onSelectFormula?: (formulaId: string) => void;
  className?: string;
}

export function PipelineView({ telemetry, onSelectFormula, className }: PipelineViewProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const [selectedStage, setSelectedStage] = useState<QuantStageId | "all">("all");

  const metrics = telemetry.summaryMetrics;
  const stagesToRender =
    selectedStage === "all"
      ? telemetry.stages
      : telemetry.stages.filter((s) => s.stageId === selectedStage);

  return (
    <div className={cn("space-y-4", className)}>
      {/* 1. Institutional Telemetry HUD Dashboard */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {/* Metric 1: Sharpe Ratio */}
        <div className="p-3 rounded-xl bg-zinc-950/70 border border-white/5 backdrop-blur-md">
          <div className="flex items-center justify-between text-muted-foreground text-[10px] font-medium uppercase tracking-wider mb-1">
            <span>{isVi ? "Tỷ Số Sharpe" : "Sharpe Ratio"}</span>
            <TrendingUpIcon className="w-3.5 h-3.5 text-primary" />
          </div>
          <div className="text-base font-bold font-mono text-foreground">
            {metrics.sharpe.toFixed(2)}
          </div>
          <div className="text-[10px] text-emerald-400 mt-0.5">
            {metrics.sharpe >= 1.5 ? (isVi ? "Chuẩn Hạng A" : "Grade A") : (isVi ? "Chấp nhận" : "Adequate")}
          </div>
        </div>

        {/* Metric 2: Trade Expectancy */}
        <div className="p-3 rounded-xl bg-zinc-950/70 border border-white/5 backdrop-blur-md">
          <div className="flex items-center justify-between text-muted-foreground text-[10px] font-medium uppercase tracking-wider mb-1">
            <span>{isVi ? "Kỳ Vọng EV" : "Expectancy"}</span>
            <ZapIcon className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="text-base font-bold font-mono text-foreground">
            {metrics.ev >= 0 ? `+$${metrics.ev.toFixed(1)}` : `-$${Math.abs(metrics.ev).toFixed(1)}`}
          </div>
          <div className="text-[10px] text-muted-foreground mt-0.5">
            {isVi ? "Kỳ vọng/lệnh" : "Per trade"}
          </div>
        </div>

        {/* Metric 3: Max Drawdown */}
        <div className="p-3 rounded-xl bg-zinc-950/70 border border-white/5 backdrop-blur-md">
          <div className="flex items-center justify-between text-muted-foreground text-[10px] font-medium uppercase tracking-wider mb-1">
            <span>{isVi ? "Sụt Giảm Vốn" : "Max Drawdown"}</span>
            <ShieldAlertIcon className="w-3.5 h-3.5 text-rose-400" />
          </div>
          <div className="text-base font-bold font-mono text-rose-400">
            {(metrics.maxDrawdown * 100).toFixed(1)}%
          </div>
          <div className="text-[10px] text-muted-foreground mt-0.5">
            {isVi ? "Đỉnh xuống đáy" : "Peak to trough"}
          </div>
        </div>

        {/* Metric 4: Bayesian Win Rate */}
        <div className="p-3 rounded-xl bg-zinc-950/70 border border-white/5 backdrop-blur-md">
          <div className="flex items-center justify-between text-muted-foreground text-[10px] font-medium uppercase tracking-wider mb-1">
            <span>{isVi ? "Thắng Bayesian" : "Bayesian Win Rate"}</span>
            <PercentIcon className="w-3.5 h-3.5 text-sky-400" />
          </div>
          <div className="text-base font-bold font-mono text-foreground">
            {(metrics.winRate * 100).toFixed(1)}%
          </div>
          <div className="text-[10px] text-sky-400 mt-0.5">
            {isVi ? "Beta(2,2) Prior" : "Beta(2,2) Prior"}
          </div>
        </div>

        {/* Metric 5: Half-Kelly Sizing */}
        <div className="p-3 rounded-xl bg-zinc-950/70 border border-white/5 backdrop-blur-md">
          <div className="flex items-center justify-between text-muted-foreground text-[10px] font-medium uppercase tracking-wider mb-1">
            <span>{isVi ? "Cỡ Vốn Kelly" : "Half-Kelly"}</span>
            <ScaleIcon className="w-3.5 h-3.5 text-purple-400" />
          </div>
          <div className="text-base font-bold font-mono text-foreground">
            {(metrics.halfKelly * 100).toFixed(1)}%
          </div>
          <div className="text-[10px] text-purple-400 mt-0.5">
            {isVi ? "Đệm an toàn 50%" : "50% Buffer"}
          </div>
        </div>

        {/* Metric 6: Kill Switch Status */}
        <div
          className={cn(
            "p-3 rounded-xl border backdrop-blur-md",
            metrics.killSwitchTripped
              ? "bg-rose-500/15 border-rose-500/40"
              : "bg-zinc-950/70 border-white/5"
          )}
        >
          <div className="flex items-center justify-between text-muted-foreground text-[10px] font-medium uppercase tracking-wider mb-1">
            <span>{isVi ? "Cầu Dao Khẩn Cấp" : "Kill Switch"}</span>
            <AlertTriangleIcon
              className={cn(
                "w-3.5 h-3.5",
                metrics.killSwitchTripped ? "text-rose-400 animate-pulse" : "text-emerald-400"
              )}
            />
          </div>
          <div
            className={cn(
              "text-base font-bold font-mono",
              metrics.killSwitchTripped ? "text-rose-400" : "text-emerald-400"
            )}
          >
            {metrics.killSwitchTripped
              ? isVi
                ? "ĐÃ NGẮT (DỪNG)"
                : "TRIPPED"
              : isVi
              ? "SẴN SÀNG"
              : "ARMED"}
          </div>
          <div className="text-[10px] text-muted-foreground mt-0.5 truncate">
            {metrics.regime}
          </div>
        </div>
      </div>

      {/* 2. Interactive Stage Navigation Stepper */}
      <StageStepper
        stages={telemetry.stages}
        activeStage={selectedStage}
        onSelectStage={setSelectedStage}
      />

      {/* 3. Stage Cards with 48 Formulas */}
      <div className="space-y-6">
        {stagesToRender.map((stg) => {
          const formulas = getFormulasByStage(stg.stageId);
          const formulaResultsMap = new Map(stg.formulas.map((f) => [f.formulaId, f]));

          const statusBadge =
            stg.status === "fail"
              ? "text-rose-400 border-rose-500/30 bg-rose-500/10"
              : stg.status === "warn"
              ? "text-amber-400 border-amber-500/30 bg-amber-500/10"
              : "text-emerald-400 border-emerald-500/30 bg-emerald-500/10";

          return (
            <div
              key={stg.stageId}
              className="p-4 rounded-2xl bg-zinc-950/40 border border-white/5 backdrop-blur-md space-y-3"
            >
              {/* Stage Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/5">
                <div className="flex items-center gap-2.5">
                  <span className="flex items-center justify-center w-6 h-6 rounded-lg bg-primary/15 text-primary text-xs font-mono font-bold border border-primary/25">
                    {stg.stageId}
                  </span>
                  <div>
                    <h2 className="text-sm font-semibold text-foreground tracking-tight">
                      {isVi ? stg.titleVi : stg.title}
                    </h2>
                    <p className="text-[11px] text-muted-foreground line-clamp-1">
                      {isVi ? stg.summaryVi : stg.summary}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "px-2 py-0.5 rounded-md border text-[11px] font-mono font-bold uppercase",
                      statusBadge
                    )}
                  >
                    {stg.status === "pass"
                      ? isVi
                        ? "ĐẠT"
                        : "PASS"
                      : stg.status === "warn"
                      ? isVi
                        ? "CẢNH BÁO"
                        : "WARN"
                      : isVi
                      ? "KHÔNG ĐẠT"
                      : "FAIL"}
                  </span>
                  <span className="text-xs font-mono font-bold text-zinc-300">
                    {stg.score}/100
                  </span>
                </div>
              </div>

              {/* 6 Formulas Grid for this Stage */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {formulas.map((formula) => {
                  const res = formulaResultsMap.get(formula.id);
                  return (
                    <FormulaCard
                      key={formula.id}
                      formula={formula}
                      result={res}
                      interactive={true}
                      onSelect={() => onSelectFormula?.(formula.id)}
                    />
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
