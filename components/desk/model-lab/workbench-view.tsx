"use client";

import { useMemo, useState } from "react";
import {
  SearchIcon,
  SlidersIcon,
  RotateCcwIcon,
  AlertTriangleIcon,
  CheckCircle2Icon,
  HelpCircleIcon,
  CalculatorIcon,
} from "lucide-react";
import type { FormulaDefinition, QuantContext, QuantFormulaResult, QuantStageId } from "@/lib/quant";
import { QUANT_FORMULAS, QUANT_STAGES, getFormulaById } from "@/lib/quant";
import { MathFormula } from "./math-formula";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
interface WorkbenchViewProps {
  context: QuantContext;
  initialFormulaId?: string;
  className?: string;
}

export function WorkbenchView({ context, initialFormulaId, className }: WorkbenchViewProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";

  const [selectedId, setSelectedId] = useState<string>(initialFormulaId || "1.1");
  const [selectedStage, setSelectedStage] = useState<QuantStageId | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");

  const selectedFormula = useMemo(() => {
    return getFormulaById(selectedId) || QUANT_FORMULAS[0]!;
  }, [selectedId]);

  // Parameter state for the active formula
  const [customParams, setCustomParams] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    for (const p of selectedFormula.inputParams) {
      init[p.key] = p.defaultValue;
    }
    return init;
  });

  // When switching formula, reset custom params
  const handleSelectFormula = (f: FormulaDefinition) => {
    setSelectedId(f.id);
    const init: Record<string, number> = {};
    for (const p of f.inputParams) {
      init[p.key] = p.defaultValue;
    }
    setCustomParams(init);
  };

  const handleResetParams = () => {
    const init: Record<string, number> = {};
    for (const p of selectedFormula.inputParams) {
      init[p.key] = p.defaultValue;
    }
    setCustomParams(init);
  };

  const handleParamChange = (key: string, val: number) => {
    setCustomParams((prev) => ({ ...prev, [key]: val }));
  };

  // Live compute current formula with custom parameters
  const computedResult = useMemo<QuantFormulaResult>(() => {
    try {
      return selectedFormula.compute(customParams, context);
    } catch (err: unknown) {
      return {
        value: "ERR",
        formatted: "Error",
        status: "danger",
        note: err instanceof Error ? err.message : "Computation failed",
      };
    }
  }, [selectedFormula, customParams, context]);

  // Filtered formula list
  const filteredFormulas = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return QUANT_FORMULAS.filter((f) => {
      if (selectedStage !== "all" && f.stageId !== selectedStage) return false;
      if (!q) return true;
      return (
        f.id.toLowerCase().includes(q) ||
        f.name.toLowerCase().includes(q) ||
        f.nameVi.toLowerCase().includes(q) ||
        f.summary.toLowerCase().includes(q)
      );
    });
  }, [selectedStage, searchQuery]);

  const statusColor =
    computedResult.status === "danger"
      ? "text-rose-400 border-rose-500/30 bg-rose-500/10"
      : computedResult.status === "warning"
      ? "text-amber-400 border-amber-500/30 bg-amber-500/10"
      : computedResult.status === "neutral"
      ? "text-zinc-400 border-zinc-500/30 bg-zinc-500/10"
      : "text-emerald-400 border-emerald-500/30 bg-emerald-500/10";

  return (
    <div className={cn("grid grid-cols-1 lg:grid-cols-12 gap-3.5", className)}>
      {/* Left Sidebar: Formula List & Filters (5 cols) */}
      <div className="lg:col-span-5 flex flex-col gap-3 p-3.5 rounded-2xl bg-zinc-950/60 border border-white/5 backdrop-blur-md">
        {/* Search Input */}
        <div className="relative">
          <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={isVi ? "Tìm 48 công thức (ADF, Kelly, Sharpe, 1.1...)" : "Search 48 formulas (ADF, Kelly, Sharpe, 1.1...)"}
            className="w-full pl-8 pr-3 py-1.5 rounded-lg text-xs bg-black/50 border border-white/10 text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/50"
          />
        </div>

        {/* Stage Filter Chips */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-none">
          <button
            type="button"
            onClick={() => setSelectedStage("all")}
            className={cn(
              "px-2 py-0.5 rounded text-[10px] font-medium transition-colors shrink-0 cursor-pointer",
              selectedStage === "all"
                ? "bg-primary text-primary-foreground font-bold"
                : "bg-white/5 text-muted-foreground hover:text-foreground"
            )}
          >
            {isVi ? "Tất Cả" : "All"}
          </button>
          {QUANT_STAGES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSelectedStage(s.id)}
              className={cn(
                "px-2 py-0.5 rounded text-[10px] font-medium transition-colors shrink-0 cursor-pointer",
                selectedStage === s.id
                  ? "bg-primary text-primary-foreground font-bold"
                  : "bg-white/5 text-muted-foreground hover:text-foreground"
              )}
            >
              {s.id}. {isVi ? s.titleVi : s.title}
            </button>
          ))}
        </div>

        {/* Scrollable Formula List */}
        <div className="flex-1 overflow-y-auto max-h-[580px] space-y-1 pr-1">
          {filteredFormulas.map((f) => {
            const isSelected = f.id === selectedFormula.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => handleSelectFormula(f)}
                className={cn(
                  "w-full flex items-center justify-between p-2 rounded-lg text-left transition-all duration-150 cursor-pointer border",
                  isSelected
                    ? "bg-primary/15 border-primary/40 text-foreground font-semibold shadow-xs"
                    : "bg-black/30 border-white/5 text-muted-foreground hover:bg-white/5 hover:text-foreground"
                )}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-white/10 text-zinc-300 shrink-0">
                    {f.id}
                  </span>
                  <span className="text-xs truncate">{isVi ? f.nameVi : f.name}</span>
                </div>
                <span className="text-[10px] font-mono opacity-60 shrink-0 ml-2">T{f.stageId}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right Main: Interactive Formula Workbench (7 cols) */}
      <div className="lg:col-span-7 flex flex-col gap-3.5 p-4 rounded-2xl bg-zinc-950/70 border border-white/5 backdrop-blur-md">
        {/* Selected Formula Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/5">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-md text-xs font-mono font-bold bg-primary/20 text-primary border border-primary/30">
                Formula {selectedFormula.id}
              </span>
              <span className="text-xs font-medium text-muted-foreground">
                Stage {selectedFormula.stageId}
              </span>
            </div>
            <h2 className="text-base font-bold text-foreground tracking-tight">
              {isVi ? selectedFormula.nameVi : selectedFormula.name}
            </h2>
          </div>

          {/* Live Output Badge */}
          <div
            className={cn(
              "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-sm font-mono font-bold shadow-xs",
              statusColor
            )}
          >
            <CalculatorIcon className="w-4 h-4" />
            <span>{computedResult.formatted}</span>
          </div>
        </div>

        {/* Typographic Math Derivation Display with LaTeX Inspector */}
        <MathFormula
          latex={selectedFormula.formulaLatex}
          formulaId={selectedFormula.id}
          displayMode="block"
          showSourceToggle={true}
        />
        {/* Summary Description */}
        <p className="text-xs text-muted-foreground leading-relaxed">
          {isVi ? selectedFormula.summaryVi : selectedFormula.summary}
        </p>

        {/* Interactive Parameter Controls */}
        {selectedFormula.inputParams.length > 0 && (
          <div className="p-3.5 rounded-xl bg-black/40 border border-white/5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <SlidersIcon className="w-3.5 h-3.5 text-primary" />
                <span>{isVi ? "Tham Số Tùy Chỉnh & Thử Nghiệm" : "Interactive Parameters & Stress Test"}</span>
              </div>
              <button
                type="button"
                onClick={handleResetParams}
                className="text-[11px] text-muted-foreground hover:text-foreground flex items-center gap-1 cursor-pointer transition-colors"
              >
                <RotateCcwIcon className="w-3 h-3" />
                <span>{isVi ? "Mặc định" : "Reset"}</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {selectedFormula.inputParams.map((p) => {
                const currentVal = customParams[p.key] ?? p.defaultValue;
                const min = p.min ?? 0;
                const max = p.max ?? 100;
                const step = p.step ?? (max - min > 10 ? 1 : 0.01);

                return (
                  <div key={p.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="text-muted-foreground">{isVi ? p.labelVi : p.label}</span>
                      <span className="font-bold text-foreground tabular-nums">
                        {currentVal}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min={min}
                        max={max}
                        step={step}
                        value={currentVal}
                        onChange={(e) => handleParamChange(p.key, Number(e.target.value))}
                        className="flex-1 accent-primary h-1 bg-white/10 rounded-lg cursor-pointer"
                      />
                      <input
                        type="number"
                        min={min}
                        max={max}
                        step={step}
                        value={currentVal}
                        onChange={(e) => handleParamChange(p.key, Number(e.target.value))}
                        className="w-20 px-1.5 py-0.5 rounded text-xs font-mono bg-black/60 border border-white/10 text-right tabular-nums focus:outline-none focus:border-primary/50"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Calculation Note & Observation */}
        {computedResult.note && (
          <div className="p-2.5 rounded-xl bg-white/5 border border-white/5 flex items-start gap-2 text-xs font-mono text-zinc-300">
            <span className="text-primary font-bold shrink-0">Note:</span>
            <span>{isVi && computedResult.noteVi ? computedResult.noteVi : computedResult.note}</span>
          </div>
        )}

        {/* Fails When Hazard Box (Crucial Antislop / Quant Rule) */}
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 space-y-1.5">
          <div className="flex items-center gap-2 font-bold text-xs uppercase tracking-wider text-rose-400">
            <AlertTriangleIcon className="w-4 h-4 shrink-0" />
            <span>{isVi ? "Khi Nào Công Thức Này Bị Gãy / Nguy Cơ" : "Fails When / Model Hazard Warning"}</span>
          </div>
          <p className="text-xs leading-relaxed text-rose-200">
            {isVi ? selectedFormula.failsWhenVi : selectedFormula.failsWhen}
          </p>
        </div>

        {/* Example Callout */}
        {selectedFormula.example && (
          <div className="p-2.5 rounded-xl bg-white/5 border border-white/5 text-xs text-zinc-400 space-y-1">
            <span className="font-semibold text-zinc-200 block">{isVi ? "Ví dụ minh họa:" : "Illustrated Example:"}</span>
            <p className="font-mono">{selectedFormula.example}</p>
          </div>
        )}
      </div>
    </div>
  );
}
