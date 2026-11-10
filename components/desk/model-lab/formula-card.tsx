"use client";

import { useState } from "react";
import { AlertTriangleIcon, CheckCircleIcon, HelpCircleIcon, ChevronDownIcon, SlidersIcon } from "lucide-react";
import type { FormulaDefinition, QuantFormulaResult } from "@/lib/quant";
import { MathFormula } from "./math-formula";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface FormulaCardProps {
  formula: FormulaDefinition;
  result?: QuantFormulaResult;
  onSelect?: () => void;
  interactive?: boolean;
  className?: string;
}

export function FormulaCard({
  formula,
  result,
  onSelect,
  interactive = false,
  className,
}: FormulaCardProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const [expanded, setExpanded] = useState(false);

  const status = result?.status ?? "ok";
  const statusColor =
    status === "danger"
      ? "text-rose-400 bg-rose-500/10 border-rose-500/30"
      : status === "warning"
      ? "text-amber-400 bg-amber-500/10 border-amber-500/30"
      : status === "neutral"
      ? "text-zinc-400 bg-zinc-500/10 border-zinc-500/30"
      : "text-emerald-400 bg-emerald-500/10 border-emerald-500/30";

  const StatusIcon =
    status === "danger"
      ? AlertTriangleIcon
      : status === "warning"
      ? AlertTriangleIcon
      : status === "neutral"
      ? HelpCircleIcon
      : CheckCircleIcon;

  return (
    <div
      onClick={onSelect}
      className={cn(
        "group relative flex flex-col justify-between p-3.5 rounded-xl border transition-all duration-200",
        "bg-zinc-950/60 hover:bg-zinc-900/60 border-white/5 hover:border-white/15 backdrop-blur-md shadow-xs",
        onSelect && "cursor-pointer",
        className
      )}
    >
      {/* Top Header: ID Badge + Name + Status */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex items-center justify-center px-1.5 py-0.5 rounded text-[11px] font-mono font-bold bg-white/10 text-white/90 border border-white/10">
              {formula.id}
            </span>
            <h3 className="font-semibold text-xs text-foreground tracking-tight line-clamp-1">
              {isVi ? formula.nameVi : formula.name}
            </h3>
          </div>

          {result && (
            <div
              className={cn(
                "inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-mono font-bold shrink-0",
                statusColor
              )}
            >
              <StatusIcon className="w-3 h-3" />
              <span>{result.formatted}</span>
            </div>
          )}
        </div>

        {/* Typographic Math Expression Box */}
        <div className="p-2 rounded-lg bg-black/60 border border-white/5 overflow-x-auto scrollbar-none">
          <MathFormula latex={formula.formulaLatex} formulaId={formula.id} displayMode="inline" />
        </div>
        {/* Short Summary */}
        <p className="text-[11px] text-muted-foreground leading-relaxed line-clamp-2">
          {isVi ? formula.summaryVi : formula.summary}
        </p>
      </div>
      {/* Note and Expandable Details */}
      <div className="mt-3 pt-2.5 border-t border-white/5 space-y-2">
        {result?.note && (
          <div className="text-[10.5px] font-mono text-zinc-300 flex items-center justify-between gap-2">
            <span className="truncate">{isVi && result.noteVi ? result.noteVi : result.note}</span>
            {interactive && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setExpanded(!expanded);
                }}
                className="text-muted-foreground hover:text-foreground text-[10px] flex items-center gap-0.5 shrink-0"
              >
                <span>{expanded ? (isVi ? "Thu gọn" : "Collapse") : (isVi ? "Chi tiết" : "Details")}</span>
                <ChevronDownIcon
                  className={cn("w-3 h-3 transition-transform duration-200", expanded && "rotate-180")}
                />
              </button>
            )}
          </div>
        )}

        {/* Expanded: "Fails when" hazard callout */}
        {expanded && (
          <div className="pt-2 space-y-2 text-[10.5px]">
            <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-300 space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-[10px] uppercase tracking-wider text-rose-400">
                <AlertTriangleIcon className="w-3 h-3" />
                <span>{isVi ? "Tại sao gãy / Nguy cơ" : "Fails When / Hazard"}</span>
              </div>
              <p className="leading-relaxed">{isVi ? formula.failsWhenVi : formula.failsWhen}</p>
            </div>

            {formula.example && (
              <div className="p-2 rounded-lg bg-white/5 border border-white/5 text-zinc-400">
                <span className="font-semibold text-zinc-300 block mb-0.5">{isVi ? "Ví dụ:" : "Example:"}</span>
                <p className="font-mono">{formula.example}</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
