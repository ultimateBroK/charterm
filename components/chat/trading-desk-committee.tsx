"use client";

import { useState } from "react";
import type { TradingDeskDossier, SpecialistRole } from "@/lib/ai/prompts/swarm-committee";
import type { TeamTaskSnapshot } from "@/lib/ai/swarm/task-dag";
import { generatePineScriptV6, generateMql5Ea } from "@/lib/desk/export-strategy-code";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/panelui/button";
import {
  Users,
  ShieldCheck,
  Globe,
  TrendingUp,
  TrendingDown,
  Scale,
  Copy,
  Check,
  Code2,
  FileCode,
  ChevronDown,
  ChevronUp,
  Target,
  Sparkles,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface TradingDeskCommitteeProps {
  dossier: TradingDeskDossier;
  taskSnapshots?: TeamTaskSnapshot[];
  className?: string;
}

export function TradingDeskCommittee({ dossier, taskSnapshots, className }: TradingDeskCommitteeProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";

  const [activeSpecialist, setActiveSpecialist] = useState<SpecialistRole>("smc");
  const [copiedPine, setCopiedPine] = useState<boolean>(false);
  const [copiedMql5, setCopiedMql5] = useState<boolean>(false);
  const [copiedPlan, setCopiedPlan] = useState<boolean>(false);
  const [showCodePreview, setShowCodePreview] = useState<"pine" | "mql5" | null>(null);

  const { verdict, specialists } = dossier;
  const isBuy = verdict.verdict === "BUY";
  const isSell = verdict.verdict === "SELL";

  // Strategy code generation
  const pineCode = generatePineScriptV6({
    symbol: dossier.symbol,
    timeframe: dossier.timeframe,
    direction: verdict.verdict,
    entryPrice: verdict.entryPrice,
    stopLoss: verdict.stopLoss,
    takeProfit: verdict.takeProfit,
    takeProfit2: verdict.takeProfit2,
    lotSize: verdict.recommendedLot,
    riskReward: verdict.riskReward,
    thesis: isVi ? verdict.keyThesisVi : verdict.keyThesisEn,
  });

  const mql5Code = generateMql5Ea({
    symbol: dossier.symbol,
    timeframe: dossier.timeframe,
    direction: verdict.verdict,
    entryPrice: verdict.entryPrice,
    stopLoss: verdict.stopLoss,
    takeProfit: verdict.takeProfit,
    lotSize: verdict.recommendedLot,
    riskReward: verdict.riskReward,
    thesis: isVi ? verdict.keyThesisVi : verdict.keyThesisEn,
  });

  const handleCopyPine = () => {
    navigator.clipboard.writeText(pineCode);
    setCopiedPine(true);
    setTimeout(() => setCopiedPine(false), 2000);
  };

  const handleCopyMql5 = () => {
    navigator.clipboard.writeText(mql5Code);
    setCopiedMql5(true);
    setTimeout(() => setCopiedMql5(false), 2000);
  };

  const handleCopyPlan = () => {
    const text = [
      `INSTITUTIONAL TRADING DESK VERDICT: ${verdict.verdict} ${dossier.symbol}`,
      `Confluence: ${verdict.confluenceScore}% (${verdict.bullPercent}% Bullish / ${verdict.bearPercent}% Bearish)`,
      `Entry: ${verdict.entryPrice ?? "Market"} | SL: ${verdict.stopLoss ?? "Predefined"} | TP: ${verdict.takeProfit ?? "Target POI"}`,
      `R:R: ${verdict.riskReward ?? "1:2.0"} | Lot: ${verdict.recommendedLot ?? "0.50"} Lot`,
      `Thesis: ${isVi ? verdict.keyThesisVi : verdict.keyThesisEn}`,
    ].join("\n");
    navigator.clipboard.writeText(text);
    setCopiedPlan(true);
    setTimeout(() => setCopiedPlan(false), 2000);
  };

  const selectedSpecialistData = specialists.find((s) => s.role === activeSpecialist) || specialists[0];

  return (
    <div
      className={cn(
        "glass-surface relative my-3 rounded-2xl border border-border/40 overflow-hidden shadow-xl text-foreground",
        className
      )}
    >
      {/* Top Specular Hairline Accent */}
      <div
        className="absolute inset-x-0 top-0 h-[1.5px] opacity-80 pointer-events-none z-10"
        style={{
          background:
            "linear-gradient(90deg, transparent 0%, oklch(0.78 0.145 160 / 0.5) 25%, oklch(0.78 0.145 160) 50%, oklch(0.78 0.145 160 / 0.5) 75%, transparent 100%)",
        }}
      />
      {/* ── Committee Top Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 border-b border-border/40 bg-muted/30">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
            <Users className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                {isVi ? "Hội Đồng Giao Dịch Đa Tác Nhân" : "Trading Desk Swarm Committee"}
              </span>
              <span className="rounded px-1.5 py-0.2 text-[9px] font-mono font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                HKUDS / 4-AGENT SWARM
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-mono text-muted-foreground">
              <span className="font-bold text-foreground">{dossier.symbol}</span>
              <span>•</span>
              <span>{dossier.timeframe || "M15"}</span>
            </div>
          </div>
        </div>

        {/* Confluence Badge */}
        <div className="flex items-center gap-2">
          <div className="liquid-glass-chip flex items-center gap-1.5 px-2.5 py-1 rounded-full font-mono text-xs">
            <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
            <span className="text-muted-foreground">{isVi ? "Độ hội tụ:" : "Confluence:"}</span>
            <span className="font-bold text-cyan-400">{verdict.confluenceScore}%</span>
          </div>
        </div>
      </div>

      {/* ── Consensus Meter (Bullish vs Bearish) ── */}
      <div className="p-3.5 border-b border-border/40 bg-muted/20 space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-mono">
          <span className="flex items-center gap-1 text-emerald-400 font-semibold">
            <TrendingUp className="h-3 w-3" />
            {verdict.bullPercent}% BULLISH
          </span>
          <span className="text-muted-foreground text-[10px]">
            {isVi ? "Tỷ lệ đồng thuận ban cố vấn" : "Committee Consensus Meter"}
          </span>
          <span className="flex items-center gap-1 text-rose-400 font-semibold">
            {verdict.bearPercent}% BEARISH
            <TrendingDown className="h-3 w-3" />
          </span>
        </div>
        <div className="h-2 w-full bg-secondary/50 border border-border/25 rounded-full overflow-hidden flex">
          <div
            className="bg-emerald-500 h-full transition-all duration-500"
            style={{ width: `${verdict.bullPercent}%` }}
          />
          <div
            className="bg-rose-500 h-full transition-all duration-500"
            style={{ width: `${verdict.bearPercent}%` }}
          />
        </div>
      </div>

      {/* ── Executive Lead PM Verdict Card ── */}
      <div className="p-4 border-b border-border/40 bg-muted/20">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={cn(
                "px-3 py-2 rounded-lg font-mono font-black text-sm uppercase tracking-wider flex items-center gap-1.5 shrink-0 shadow-lg",
                isBuy
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                  : isSell
                  ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                  : "bg-amber-500/20 text-amber-300 border border-amber-500/40"
              )}
            >
              <Zap className="h-4 w-4" />
              <span>{verdict.verdict}</span>
            </div>
            <div>
              <div className="text-[10px] uppercase font-mono font-semibold text-muted-foreground">
                {isVi ? "Luận Điểm Trưởng Phòng Đầu Tư (Lead PM Thesis)" : "Lead PM Strategic Thesis"}
              </div>
              <p className="text-xs text-foreground mt-0.5 leading-relaxed">
                "{isVi ? verdict.keyThesisVi : verdict.keyThesisEn}"
              </p>
            </div>
          </div>

          {/* Trade Execution Matrix */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs shrink-0">
            <div className="p-2.5 rounded-xl bg-card/60 border border-border/40 font-mono text-xs shadow-[var(--glass-hairline-specular)]">
              <div className="text-[10px] text-muted-foreground uppercase">Entry</div>
              <div className="font-bold text-foreground flex items-center gap-1">
                {verdict.entryPrice ? verdict.entryPrice.toFixed(2) : "POI"}
                <span className="text-[10px] text-emerald-400" title="Grounding Verified">✓</span>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-card/60 border border-border/40 font-mono text-xs shadow-[var(--glass-hairline-specular)]">
              <div className="text-[10px] text-muted-foreground uppercase">Stop Loss</div>
              <div className="font-bold text-rose-400 flex items-center gap-1">
                {verdict.stopLoss ? verdict.stopLoss.toFixed(2) : "Structure"}
                <span className="text-[10px] text-emerald-400" title="Grounding Verified">✓</span>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-card/60 border border-border/40 font-mono text-xs shadow-[var(--glass-hairline-specular)]">
              <div className="text-[10px] text-muted-foreground uppercase">Take Profit</div>
              <div className="font-bold text-emerald-400 flex items-center gap-1">
                {verdict.takeProfit ? verdict.takeProfit.toFixed(2) : "BSL / SSL"}
                <span className="text-[10px] text-emerald-400" title="Grounding Verified">✓</span>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-card/60 border border-border/40 font-mono text-xs shadow-[var(--glass-hairline-specular)]">
              <div className="text-[10px] text-muted-foreground uppercase">R:R / Lot</div>
              <div className="font-bold text-cyan-400">
                {verdict.riskReward ?? "1:2.0"} / {verdict.recommendedLot ?? 0.5}L
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Agent Teams Task DAG Pipeline Status ── */}
      {taskSnapshots && taskSnapshots.length > 0 && (
        <div className="px-4 pt-3 pb-0">
          <div className="flex items-center justify-between text-[10px] font-mono text-muted-foreground uppercase mb-1.5">
            <span>{isVi ? "Tiến trình điều phối DAG (Agent Teams Task Graph)" : "Agent Teams Task DAG Pipeline"}</span>
            <span className="text-emerald-400 font-bold">
              {taskSnapshots.filter((t) => t.status === "completed").length}/{taskSnapshots.length} {isVi ? "hoàn thành" : "done"}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono text-[11px]">
            {taskSnapshots.map((t) => {
              const isCompleted = t.status === "completed";
              const isRunning = t.status === "running";
              const isFailed = t.status === "failed";
              const isBlocked = t.status === "blocked";
              const duration = t.startTime && t.endTime ? `${t.endTime - t.startTime}ms` : null;

              return (
                <div
                  key={t.id}
                  className={cn(
                    "flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-[10px] transition-all",
                    isCompleted && "bg-emerald-500/10 border-emerald-500/25 text-emerald-300",
                    isRunning && "bg-amber-500/10 border-amber-500/30 text-amber-300 animate-pulse",
                    isFailed && "bg-rose-500/10 border-rose-500/30 text-rose-300",
                    isBlocked && "bg-muted/40 border-border/30 text-muted-foreground opacity-60",
                    t.status === "pending" && "bg-muted/30 border-border/30 text-muted-foreground",
                  )}
                >
                  <span className="truncate mr-1 font-semibold">{t.subject.split(" ")[0]}</span>
                  <span className="shrink-0 text-[9px] uppercase font-bold">
                    {isRunning ? "RUNNING" : isCompleted ? (duration || "DONE") : isBlocked ? "LOCK" : isFailed ? "ERR" : "WAIT"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── 4 Specialist Dossier Tabs ── */}
      <div className="p-4 space-y-3">
        <div className="flex items-center gap-1.5 overflow-x-auto p-1.5 rounded-xl bg-muted/30 border border-border/40">
          {[
            { role: "smc", icon: Target, labelVi: "1. SMC Structure", labelEn: "1. SMC Structure" },
            { role: "macro", icon: Globe, labelVi: "2. Macro Sentinel", labelEn: "2. Macro Sentinel" },
            { role: "risk", icon: ShieldCheck, labelVi: "3. Prop Risk Guard", labelEn: "3. Prop Risk Guard" },
            { role: "lead", icon: Scale, labelVi: "4. Lead PM", labelEn: "4. Lead PM" },
          ].map((item) => {
            const Icon = item.icon;
            const isActive = activeSpecialist === item.role;
            return (
              <Button
                key={item.role}
                variant="outline"
                size="sm"
                onClick={() => setActiveSpecialist(item.role as SpecialistRole)}
                className={cn(
                  "h-auto gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold font-mono select-none",
                  isActive
                    ? "border-primary/50 bg-primary/15 text-primary shadow-[0_0_12px_-2px_color-mix(in_oklab,var(--primary)_35%,transparent)] font-bold hover:not-disabled:bg-primary/20 hover:not-disabled:text-primary"
                    : "border-transparent bg-transparent text-muted-foreground hover:not-disabled:text-foreground hover:not-disabled:bg-muted/40 shadow-none"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{isVi ? item.labelVi : item.labelEn}</span>
              </Button>
            );
          })}
        </div>

        {/* Active Specialist Dossier Body */}
        {selectedSpecialistData && (
          <div className="p-3.5 rounded-xl border border-border/40 bg-card/60 space-y-2.5 shadow-[var(--glass-hairline-specular)]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-foreground">
                {isVi ? selectedSpecialistData.titleVi : selectedSpecialistData.titleEn}
              </span>
              <span
                className={cn(
                  "px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase",
                  selectedSpecialistData.bias === "BULLISH"
                    ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                    : selectedSpecialistData.bias === "BEARISH"
                    ? "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                    : "bg-muted/60 text-muted-foreground border border-border/40"
                )}
              >
                {selectedSpecialistData.bias}
              </span>
            </div>

            <p className="text-xs text-foreground/90 leading-relaxed">
              {isVi ? selectedSpecialistData.summaryVi : selectedSpecialistData.summaryEn}
            </p>

            {/* Key Action Points */}
            <div className="pt-1 space-y-1">
              <span className="text-[10px] font-mono uppercase text-muted-foreground">
                {isVi ? "Các điểm mấu chốt:" : "Key observations:"}
              </span>
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-1.5 text-xs text-foreground/90">
                {(isVi ? selectedSpecialistData.keyPointsVi : selectedSpecialistData.keyPointsEn).map((pt, i) => (
                  <li key={i} className="flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shrink-0" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>

      {/* ── Module E: Multi-Platform Strategy Exporter Action Bar ── */}
      <div className="p-3 border-t border-border/40 bg-muted/30 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Code2 className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="text-[11px] font-mono text-muted-foreground uppercase">
            {isVi ? "Xuất Mã Chiến Lược:" : "Export Strategy Code:"}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Pine Script v6 Button */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleCopyPine}
            className="h-7.5 px-3 text-[11px] font-mono border-border/40 bg-muted/40 hover:bg-muted/70 text-foreground shadow-[var(--glass-hairline-specular)] hover:text-emerald-400 hover:border-emerald-500/30"
          >
            {copiedPine ? <Check className="h-3 w-3 mr-1 text-emerald-400" /> : <FileCode className="h-3 w-3 mr-1" />}
            {copiedPine ? "Đã chép Pine v6!" : "Pine Script v6"}
          </Button>

          {/* MT5 MQL5 EA Button */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleCopyMql5}
            className="h-7.5 px-3 text-[11px] font-mono border-border/40 bg-muted/40 hover:bg-muted/70 text-foreground shadow-[var(--glass-hairline-specular)] hover:text-cyan-400 hover:border-cyan-500/30"
          >
            {copiedMql5 ? <Check className="h-3 w-3 mr-1 text-cyan-400" /> : <FileCode className="h-3 w-3 mr-1" />}
            {copiedMql5 ? "Đã chép MQL5 EA!" : "MetaTrader 5 EA"}
          </Button>

          {/* Copy Plan Summary Button */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleCopyPlan}
            className="h-7.5 px-3 text-[11px] font-mono border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 shadow-[var(--glass-hairline-specular)]"
          >
            {copiedPlan ? <Check className="h-3 w-3 mr-1" /> : <Copy className="h-3 w-3 mr-1" />}
            {copiedPlan ? "Đã chép kế hoạch!" : "Sao chép Plan"}
          </Button>
        </div>
      </div>
    </div>
  );
}
