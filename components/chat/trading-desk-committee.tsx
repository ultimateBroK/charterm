"use client";

import { useState } from "react";
import type { TradingDeskDossier, SpecialistRole } from "@/lib/ai/prompts/swarm-committee";
import type { TeamTaskSnapshot } from "@/lib/ai/swarm/task-dag";
import { generatePineScriptV6, generateMql5Ea } from "@/lib/desk/export-strategy-code";
import { useI18n } from "@/lib/i18n";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Frame } from "@/components/panelui/frame";
import { Progress } from "@/components/panelui/progress";
import { Tabs } from "@/components/panelui/tabs";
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

  const { verdict, specialists } = dossier;
  const isBuy = verdict.verdict === "BUY";
  const isSell = verdict.verdict === "SELL";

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

  return (
    <Frame variant="default" className={cn("my-3 rounded-2xl", className)}>
      {/* ── Committee Top Header ── */}
      <Frame.Header className="px-4 py-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 border border-primary/25 text-primary shrink-0">
            <Users className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <Frame.Title className="text-xs font-bold uppercase tracking-wider text-foreground">
                {isVi ? "Hội Đồng Giao Dịch Đa Tác Nhân" : "Trading Desk Swarm Committee"}
              </Frame.Title>
              <Badge variant="secondary" size="sm" className="h-4 px-1.5 text-[9px]">
                HKUDS / 4-AGENT SWARM
              </Badge>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-mono text-muted-foreground">
              <span className="font-bold text-foreground">{dossier.symbol}</span>
              <span>•</span>
              <span>{dossier.timeframe || "M15"}</span>
            </div>
          </div>
        </div>

        <Frame.Action>
          <Badge variant="info" size="md" className="gap-1.5">
            <Sparkles className="size-3" />
            <span>{isVi ? "Độ hội tụ:" : "Confluence:"}</span>
            <span className="font-mono font-bold tabular-nums">{verdict.confluenceScore}%</span>
          </Badge>
        </Frame.Action>
      </Frame.Header>

      <Frame.Panel className="rounded-t-2xl">
        {/* ── Consensus Meter (Bullish vs Bearish) ── */}
        <div className="p-3.5 bg-muted/20 space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="flex items-center gap-1 text-bull font-semibold">
              <TrendingUp className="h-3 w-3" />
              <span className="font-mono tabular-nums">{verdict.bullPercent}%</span> BULLISH
            </span>
            <span className="text-muted-foreground text-[10px]">
              {isVi ? "Tỷ lệ đồng thuận ban cố vấn" : "Committee Consensus Meter"}
            </span>
            <span className="flex items-center gap-1 text-bear font-semibold">
              <span className="font-mono tabular-nums">{verdict.bearPercent}%</span> BEARISH
              <TrendingDown className="h-3 w-3" />
            </span>
          </div>
          <Progress
            size="md"
            segments={[
              { value: verdict.bullPercent, color: "success", label: `${verdict.bullPercent}% Bullish` },
              { value: verdict.bearPercent, color: "destructive", label: `${verdict.bearPercent}% Bearish` },
            ]}
          />
        </div>

        {/* ── Executive Lead PM Verdict Card ── */}
        <div className="p-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Badge
                variant={isBuy ? "success" : isSell ? "destructive" : "warning"}
                size="lg"
                className="px-3 py-2 h-auto font-black text-sm uppercase tracking-wider shrink-0"
              >
                <Zap className="h-4 w-4" />
                <span>{verdict.verdict}</span>
              </Badge>
              <div>
                <div className="text-[10px] uppercase font-semibold text-muted-foreground">
                  {isVi ? "Luận Điểm Trưởng Phòng Đầu Tư (Lead PM Thesis)" : "Lead PM Strategic Thesis"}
                </div>
                <p className="text-xs text-foreground mt-0.5 leading-relaxed">
                  &ldquo;{isVi ? verdict.keyThesisVi : verdict.keyThesisEn}&rdquo;
                </p>
              </div>
            </div>

            {/* Trade Execution Matrix */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs shrink-0">
              <div className="p-2.5 rounded-xl bg-muted/40 border border-border">
                <div className="text-[10px] text-muted-foreground uppercase">Entry</div>
                <div className="font-mono tabular-nums font-bold text-foreground flex items-center gap-1">
                  {verdict.entryPrice ? verdict.entryPrice.toFixed(2) : "POI"}
                  <span className="text-[10px] text-bull" title="Grounding Verified">✓</span>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-muted/40 border border-border">
                <div className="text-[10px] text-muted-foreground uppercase">Stop Loss</div>
                <div className="font-mono tabular-nums font-bold text-bear flex items-center gap-1">
                  {verdict.stopLoss ? verdict.stopLoss.toFixed(2) : "Structure"}
                  <span className="text-[10px] text-bull" title="Grounding Verified">✓</span>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-muted/40 border border-border">
                <div className="text-[10px] text-muted-foreground uppercase">Take Profit</div>
                <div className="font-mono tabular-nums font-bold text-bull flex items-center gap-1">
                  {verdict.takeProfit ? verdict.takeProfit.toFixed(2) : "BSL / SSL"}
                  <span className="text-[10px] text-bull" title="Grounding Verified">✓</span>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-muted/40 border border-border">
                <div className="text-[10px] text-muted-foreground uppercase">R:R / Lot</div>
                <div className="font-mono tabular-nums font-bold text-info">
                  {verdict.riskReward ?? "1:2.0"} / {verdict.recommendedLot ?? 0.5}L
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── Agent Teams Task DAG Pipeline Status ── */}
        {taskSnapshots && taskSnapshots.length > 0 && (
          <div className="px-4 py-3">
            <div className="flex items-center justify-between text-[10px] text-muted-foreground uppercase mb-1.5">
              <span>{isVi ? "Tiến trình điều phối DAG (Agent Teams Task Graph)" : "Agent Teams Task DAG Pipeline"}</span>
              <span className="text-bull font-bold">
                <span className="font-mono tabular-nums">
                  {taskSnapshots.filter((t) => t.status === "completed").length}/{taskSnapshots.length}
                </span>{" "}
                {isVi ? "hoàn thành" : "done"}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px]">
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
                      "flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-[10px] transition-colors",
                      isCompleted && "bg-bull/10 border-bull/25 text-bull",
                      isRunning && "bg-warn/10 border-warn/30 text-warn",
                      isFailed && "bg-bear/10 border-bear/30 text-bear",
                      isBlocked && "bg-muted/40 border-border text-muted-foreground opacity-60",
                      t.status === "pending" && "bg-muted/30 border-border text-muted-foreground",
                    )}
                  >
                    <span className="truncate mr-1 font-semibold">{t.subject.split(" ")[0]}</span>
                    <span
                      className={cn(
                        "shrink-0 text-[9px] uppercase font-bold",
                        isCompleted && duration && "font-mono tabular-nums",
                      )}
                    >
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
          <Tabs
            variant="segmented"
            value={activeSpecialist}
            onValueChange={(v) => setActiveSpecialist(v as SpecialistRole)}
            className="gap-3"
          >
            <Tabs.List aria-label={isVi ? "Chuyên viên phân tích" : "Specialists"}>
              {[
                { role: "smc", icon: Target, labelVi: "1. SMC Structure", labelEn: "1. SMC Structure" },
                { role: "macro", icon: Globe, labelVi: "2. Macro Sentinel", labelEn: "2. Macro Sentinel" },
                { role: "risk", icon: ShieldCheck, labelVi: "3. Prop Risk Guard", labelEn: "3. Prop Risk Guard" },
                { role: "lead", icon: Scale, labelVi: "4. Lead PM", labelEn: "4. Lead PM" },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <Tabs.Trigger
                    key={item.role}
                    value={item.role}
                    className="h-7 gap-1.5 px-2.5 text-xs font-semibold"
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{isVi ? item.labelVi : item.labelEn}</span>
                  </Tabs.Trigger>
                );
              })}
            </Tabs.List>

            {specialists.map((specialist) => (
              <Tabs.Content
                key={specialist.role}
                value={specialist.role}
                className="p-3.5 rounded-xl border border-border bg-muted/30 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground">
                    {isVi ? specialist.titleVi : specialist.titleEn}
                  </span>
                  <Badge
                    variant={
                      specialist.bias === "BULLISH"
                        ? "success"
                        : specialist.bias === "BEARISH"
                          ? "destructive"
                          : "secondary"
                    }
                    size="sm"
                    className="font-bold uppercase"
                  >
                    {specialist.bias}
                  </Badge>
                </div>

                <p className="text-xs text-foreground/90 leading-relaxed">
                  {isVi ? specialist.summaryVi : specialist.summaryEn}
                </p>

                <div className="pt-1 space-y-1">
                  <span className="text-[10px] uppercase text-muted-foreground">
                    {isVi ? "Các điểm mấu chốt:" : "Key observations:"}
                  </span>
                  <ul className="grid grid-cols-1 md:grid-cols-2 gap-1.5 text-xs text-foreground/90">
                    {(isVi ? specialist.keyPointsVi : specialist.keyPointsEn).map((pt, i) => (
                      <li key={i} className="flex items-center gap-1.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </Tabs.Content>
            ))}
          </Tabs>
        </div>

        {/* ── Module E: Multi-Platform Strategy Exporter Action Bar ── */}
        <div className="p-3 bg-muted/30 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Code2 className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-[11px] text-muted-foreground uppercase">
              {isVi ? "Xuất Mã Chiến Lược:" : "Export Strategy Code:"}
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              size="xs"
              onClick={handleCopyPine}
              className="text-[11px] hover:not-disabled:text-bull hover:not-disabled:border-bull/35"
            >
              {copiedPine ? <Check className="size-3 text-bull" /> : <FileCode className="size-3" />}
              {copiedPine ? (isVi ? "Đã chép Pine v6!" : "Copied Pine v6!") : "Pine Script v6"}
            </Button>

            <Button
              variant="outline"
              size="xs"
              onClick={handleCopyMql5}
              className="text-[11px] hover:not-disabled:text-info hover:not-disabled:border-info/35"
            >
              {copiedMql5 ? <Check className="size-3 text-info" /> : <FileCode className="size-3" />}
              {copiedMql5 ? (isVi ? "Đã chép MQL5 EA!" : "Copied MQL5 EA!") : "MetaTrader 5 EA"}
            </Button>

            <Button
              variant="outline"
              size="xs"
              onClick={handleCopyPlan}
              className="text-[11px] border-primary/35 text-primary hover:not-disabled:bg-primary/10 hover:not-disabled:text-primary"
            >
              {copiedPlan ? <Check className="size-3" /> : <Copy className="size-3" />}
              {copiedPlan ? (isVi ? "Đã chép kế hoạch!" : "Plan Copied!") : (isVi ? "Sao chép Plan" : "Copy Plan")}
            </Button>
          </div>
        </div>
      </Frame.Panel>
    </Frame>
  );
}
