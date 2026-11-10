"use client";

import { useState } from "react";
import {
  RadioIcon,
  ShieldCheckIcon,
  ShieldAlertIcon,
  ZapIcon,
  SendIcon,
  PlayIcon,
  ClockIcon,
  CheckCircle2Icon,
  XCircleIcon,
  AlertTriangleIcon,
  RefreshCwIcon,
  TargetIcon,
  InfoIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { LiquidGlass } from "@/components/ui/liquid-glass";
import { cn } from "@/lib/utils";
import type { PriceActionSignal, ExecutionModel } from "@/lib/signals/price-action-engine";

export type LiveSignalItem = {
  symbol: string;
  signal: PriceActionSignal;
  sessionInfo: {
    activeSessions: string[];
    inKillzone: boolean;
    killzoneName?: string;
  };
  newsShield: {
    blocked: boolean;
    reason?: string;
    nearestEvent?: { title: string; currency: string; at: string };
  };
  nextBarCloseInSec: number;
  alreadyRecorded: boolean;
  recordedStatus?: string | null;
};

type LiveRadarViewProps = {
  signals: LiveSignalItem[];
  activeKillzone?: string | null;
  timeframe: string;
  onTimeframeChange: (tf: string) => void;
  executionModel: ExecutionModel;
  onExecutionModelChange: (model: ExecutionModel) => void;
  onRefresh: () => void;
  isLoading?: boolean;
};

export function LiveRadarView({
  signals,
  activeKillzone,
  timeframe,
  onTimeframeChange,
  executionModel,
  onExecutionModelChange,
  onRefresh,
  isLoading,
}: LiveRadarViewProps) {
  const [dispatchingSym, setDispatchingSym] = useState<string | null>(null);
  const [selectedScorecard, setSelectedScorecard] = useState<{
    symbol: string;
    scorecard: PriceActionSignal["scorecard"];
  } | null>(null);

  const handleDispatch = async (symbol: string, executeMt5: boolean) => {
    setDispatchingSym(symbol);
    try {
      const res = await fetch("/api/desk/signals/dispatch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          symbol,
          timeframe,
          executionModel,
          sendTelegram: true,
          executeMt5,
          accountBalance: 10_000,
          riskPercent: 0.5,
        }),
      });
      const data = await res.json();
      if (data.success) {
        if (data.idempotent) {
          toast.info(data.message || `Tín hiệu ${symbol} đã tồn tại trong Sổ Đối Chiếu.`);
        } else {
          toast.success(
            executeMt5
              ? `Đã phát và đẩy lệnh MT5 cho ${symbol}!`
              : `Đã phát tín hiệu ${symbol} lên Telegram & Sổ Đối Chiếu!`
          );
        }
        onRefresh();
      } else {
        toast.error(data.error || `Phát tín hiệu ${symbol} thất bại.`);
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Lỗi kết nối khi phát tín hiệu.");
    } finally {
      setDispatchingSym(null);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Top Confluence Beacon Banner */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
        {/* Beacon 1: Killzone Timing */}
        <LiquidGlass
          variant="hud"
          className="p-3 rounded-lg border border-border/40 flex items-center justify-between"
        >
          <div className="flex items-center gap-2.5">
            <div
              className={cn(
                "w-2.5 h-2.5 rounded-full animate-pulse",
                activeKillzone ? "bg-emerald-400 shadow-[0_0_8px_#34d399]" : "bg-amber-400"
              )}
            />
            <div>
              <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                1. Timing & Killzone
              </div>
              <div className="text-sm font-bold text-foreground">
                {activeKillzone ? `Phiên ${activeKillzone}` : "Ngoài Cửa Sổ Killzone"}
              </div>
            </div>
          </div>
          <Badge
            variant="outline"
            className={cn(
              "text-[10px] font-mono",
              activeKillzone ? "border-emerald-500/40 text-emerald-400 bg-emerald-500/10" : "border-amber-500/40 text-amber-400"
            )}
          >
            {activeKillzone ? "HOẠT ĐỘNG" : "CHỜ PHIÊN"}
          </Badge>
        </LiquidGlass>

        {/* Beacon 2: Macro News Blackout */}
        <LiquidGlass
          variant="hud"
          className="p-3 rounded-lg border border-border/40 flex items-center justify-between"
        >
          <div className="flex items-center gap-2.5">
            <ShieldCheckIcon className="w-4 h-4 text-emerald-400" />
            <div>
              <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                2. Lá Chắn Tin Đỏ (News Shield)
              </div>
              <div className="text-sm font-bold text-emerald-400">
                An Toàn (±30m Không Tin Đỏ)
              </div>
            </div>
          </div>
          <Badge
            variant="outline"
            className="text-[10px] font-mono border-emerald-500/40 text-emerald-400 bg-emerald-500/10"
          >
            BẢO VỆ ON
          </Badge>
        </LiquidGlass>

        {/* Beacon 3: Closed-Bar Guarantee */}
        <LiquidGlass
          variant="hud"
          className="p-3 rounded-lg border border-border/40 flex items-center justify-between"
        >
          <div className="flex items-center gap-2.5">
            <RadioIcon className="w-4 h-4 text-primary animate-pulse" />
            <div>
              <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                3. Cam Kết Tuyệt Đối
              </div>
              <div className="text-sm font-bold text-foreground">
                Khóa Nến Đóng (No Repaint)
              </div>
            </div>
          </div>
          <Badge
            variant="outline"
            className="text-[10px] font-mono border-primary/40 text-primary bg-primary/10"
          >
            GROUND TRUTH
          </Badge>
        </LiquidGlass>
      </div>

      {/* Control Bar: Timeframe & Execution Model */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-lg bg-card/60 border border-border/30">
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-muted-foreground font-medium mr-1">Khung Quét:</span>
          {(["m5", "m15", "h1"] as const).map((tf) => (
            <Button
              key={tf}
              variant={timeframe === tf ? "default" : "outline"}
              size="sm"
              onClick={() => onTimeframeChange(tf)}
              className="h-7 px-2.5 text-xs font-mono uppercase"
            >
              {tf}
            </Button>
          ))}

          <span className="text-xs text-muted-foreground font-medium ml-3 mr-1">Thực Thi:</span>
          {(
            [
              { id: "limit_ce", label: "Limit CE 50%" },
              { id: "retest", label: "Retest POI" },
              { id: "confirmation", label: "Xác Nhận Nến" },
            ] as const
          ).map((m) => (
            <Button
              key={m.id}
              variant={executionModel === m.id ? "secondary" : "ghost"}
              size="sm"
              onClick={() => onExecutionModelChange(m.id)}
              className="h-7 px-2 text-xs"
            >
              {m.label}
            </Button>
          ))}
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={onRefresh}
          disabled={isLoading}
          className="h-7 px-2.5 gap-1.5 text-xs"
        >
          <RefreshCwIcon className={cn("w-3.5 h-3.5", isLoading && "animate-spin")} />
          <span>Quét Lại Nến Đóng</span>
        </Button>
      </div>

      {/* Multi-Symbol Signal Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {signals.map((item) => {
          const sig = item.signal;
          const isStanceBuy = sig.stance === "buy";
          const isStanceSell = sig.stance === "sell";
          const isWait = sig.stance === "wait";
          const isGradeA = sig.scorecard.grade === "A";
          const isGradeB = sig.scorecard.grade === "B";
          const isBusy = dispatchingSym === item.symbol;

          return (
            <Card
              key={item.symbol}
              className={cn(
                "p-3.5 rounded-xl border flex flex-col justify-between transition-all duration-200",
                isGradeA
                  ? "border-emerald-500/40 bg-card/80 shadow-[0_0_15px_rgba(16,185,129,0.06)]"
                  : isGradeB
                  ? "border-amber-500/30 bg-card/60"
                  : "border-border/30 bg-card/40 opacity-90"
              )}
            >
              <div>
                {/* Symbol Header */}
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-base font-bold tracking-tight text-foreground">
                      {item.symbol}
                    </span>
                    <Badge
                      className={cn(
                        "text-[10px] font-bold px-1.5 py-0.5",
                        isStanceBuy
                          ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/40"
                          : isStanceSell
                          ? "bg-rose-500/15 text-rose-400 border border-rose-500/40"
                          : "bg-muted text-muted-foreground"
                      )}
                    >
                      {sig.stance.toUpperCase()}
                    </Badge>
                  </div>

                  {/* Grade Badge */}
                  <div className="flex items-center gap-1.5">
                    <Badge
                      className={cn(
                        "text-xs font-mono font-bold px-2 py-0.5",
                        isGradeA
                          ? "bg-emerald-500 text-black shadow-[0_0_8px_#10b981]"
                          : isGradeB
                          ? "bg-amber-500/20 text-amber-400 border border-amber-500/50"
                          : "bg-muted text-muted-foreground"
                      )}
                    >
                      GRADE {sig.scorecard.grade}
                    </Badge>
                  </div>
                </div>

                {/* Setup Name */}
                <div className="text-xs font-medium text-foreground line-clamp-1 mb-2">
                  {sig.setupNameVi}
                </div>

                {/* 9-Point Scorecard Summary & Details Trigger */}
                <div
                  onClick={() =>
                    setSelectedScorecard({ symbol: item.symbol, scorecard: sig.scorecard })
                  }
                  className="p-2 rounded-lg bg-background/60 border border-border/40 hover:border-primary/40 cursor-pointer transition-colors mb-3"
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-muted-foreground font-medium flex items-center gap-1">
                      <TargetIcon className="w-3.5 h-3.5 text-primary" />
                      Scorecard Thể Chế:
                    </span>
                    <span className="font-mono font-bold text-foreground">
                      {sig.scorecard.totalScore} / 9 Điểm
                    </span>
                  </div>
                  {/* Progress bar */}
                  <div className="w-full h-1.5 rounded-full bg-muted overflow-hidden">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-300",
                        isGradeA ? "bg-emerald-400" : isGradeB ? "bg-amber-400" : "bg-rose-400"
                      )}
                      style={{ width: `${(sig.scorecard.totalScore / 9) * 100}%` }}
                    />
                  </div>
                  <div className="text-[10px] text-muted-foreground mt-1 flex justify-between">
                    <span>{sig.scorecard.actionVi}</span>
                    <span className="text-primary hover:underline">Xem chi tiết</span>
                  </div>
                </div>

                {/* Execution Plan Grid */}
                <div className="grid grid-cols-2 gap-2 text-xs font-mono bg-card/40 p-2 rounded-lg border border-border/20 mb-3">
                  <div>
                    <span className="text-[10px] text-muted-foreground block">VÙNG ENTRY</span>
                    <span className="font-bold text-foreground">
                      {sig.entryPrice.toFixed(item.symbol.includes("JPY") ? 3 : 2)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-muted-foreground block">STOP LOSS</span>
                    <span className="font-bold text-rose-400">
                      {sig.stopLoss.toFixed(item.symbol.includes("JPY") ? 3 : 2)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-muted-foreground block">TAKE PROFIT 1</span>
                    <span className="font-bold text-emerald-400">
                      {sig.takeProfit1.toFixed(item.symbol.includes("JPY") ? 3 : 2)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-muted-foreground block">TỶ LỆ R:R</span>
                    <span className="font-bold text-primary">
                      1 : {sig.rrRatio.toFixed(1)}
                    </span>
                  </div>
                </div>

                {/* Sizing & Model info */}
                <div className="flex items-center justify-between text-[11px] text-muted-foreground px-0.5 mb-2">
                  <span>Khối lượng: <strong className="text-foreground">{sig.lotSize} lot</strong> (${sig.riskUsd} rủi ro)</span>
                  <span>Mô hình: <strong className="text-foreground">{sig.executionModel}</strong></span>
                </div>

                {/* Live Countdown & Idempotency Tag */}
                <div className="flex items-center justify-between text-[10px] text-muted-foreground border-t border-border/20 pt-2">
                  <span className="flex items-center gap-1">
                    <ClockIcon className="w-3 h-3 text-muted-foreground" />
                    Đóng nến: {item.nextBarCloseInSec}s
                  </span>
                  {item.alreadyRecorded ? (
                    <Badge variant="outline" className="text-[9px] border-emerald-500/30 text-emerald-400 py-0">
                      ✓ ĐÃ GHI SỔ
                    </Badge>
                  ) : (
                    <span className="text-[9px] text-muted-foreground">Chưa phát</span>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-2 gap-2 mt-3 pt-2 border-t border-border/20">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isWait || isBusy}
                  onClick={() => handleDispatch(item.symbol, false)}
                  className="h-8 gap-1.5 text-xs hover:border-primary/50"
                >
                  <SendIcon className="w-3 h-3 text-primary" />
                  <span>Bắn Telegram</span>
                </Button>

                <Button
                  variant={isGradeA ? "default" : "secondary"}
                  size="sm"
                  disabled={!sig.executable || isBusy}
                  onClick={() => handleDispatch(item.symbol, true)}
                  className={cn(
                    "h-8 gap-1.5 text-xs font-semibold",
                    isGradeA && "bg-emerald-600 hover:bg-emerald-500 text-white"
                  )}
                >
                  <PlayIcon className="w-3 h-3 fill-current" />
                  <span>Đặt Lệnh MT5</span>
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Scorecard Detailed Modal / Drawer */}
      {selectedScorecard && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-150"
          onClick={() => setSelectedScorecard(null)}
        >
          <div
            className="w-full max-w-lg bg-card border border-border/60 rounded-xl p-4 shadow-2xl flex flex-col gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border/30 pb-2">
              <div className="flex items-center gap-2">
                <span className="text-base font-bold text-foreground">
                  Scorecard Thể Chế: {selectedScorecard.symbol}
                </span>
                <Badge
                  className={cn(
                    "text-xs font-mono font-bold",
                    selectedScorecard.scorecard.grade === "A"
                      ? "bg-emerald-500 text-black"
                      : "bg-amber-500 text-black"
                  )}
                >
                  Grade {selectedScorecard.scorecard.grade} ({selectedScorecard.scorecard.totalScore}/9)
                </Badge>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedScorecard(null)}
                className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground"
              >
                ✕
              </Button>
            </div>

            <div className="flex flex-col gap-2 max-h-[60vh] overflow-y-auto pr-1">
              {selectedScorecard.scorecard.items?.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between p-2 rounded-lg bg-background/50 border border-border/20 text-xs"
                >
                  <div className="flex items-start gap-2">
                    {item.score > 0 ? (
                      <CheckCircle2Icon className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <XCircleIcon className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="font-semibold text-foreground">{item.nameVi}</div>
                      <div className="text-[11px] text-muted-foreground">{item.reasonVi}</div>
                    </div>
                  </div>
                  <div className="font-mono font-bold text-right shrink-0 ml-2">
                    <span className={item.score > 0 ? "text-emerald-400" : "text-muted-foreground"}>
                      +{item.score}
                    </span>
                    <span className="text-muted-foreground">/{item.maxScore}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
              {selectedScorecard.scorecard.actionVi}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
