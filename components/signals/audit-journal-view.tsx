"use client";

import { useState } from "react";
import {
  ShieldCheckIcon,
  RefreshCwIcon,
  CheckCircle2Icon,
  XCircleIcon,
  ClockIcon,
  ActivityIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  AlertCircleIcon,
  LayersIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { LiquidGlass } from "@/components/ui/liquid-glass";
import { cn } from "@/lib/utils";
import type { TradingSignalRecord } from "@/lib/signals/reconciler";

type Metrics = {
  totalSignals: number;
  activeSignals: number;
  pendingSignals: number;
  winCount: number;
  lossCount: number;
  expiredCount: number;
  cancelledCount: number;
  winRate: number;
  averageRr: number;
  totalPips: number;
  profitFactor: number;
  avgMaePips: number;
  avgMfePips: number;
};

type AuditJournalViewProps = {
  signals: TradingSignalRecord[];
  metrics: Metrics;
  onRefresh: () => void;
  isLoading?: boolean;
};

export function AuditJournalView({
  signals,
  metrics,
  onRefresh,
  isLoading,
}: AuditJournalViewProps) {
  const [reconciling, setReconciling] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [symbolFilter, setSymbolFilter] = useState<string>("ALL");

  const handleReconcileNow = async () => {
    setReconciling(true);
    try {
      const res = await fetch("/api/desk/signals/reconcile", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        toast.success(
          data.message || `Đã đối soát xong ${data.data?.totalEvaluated} lệnh đang mở!`
        );
        onRefresh();
      } else {
        toast.error(data.error || "Đối soát thất bại.");
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Lỗi kết nối khi đối soát.");
    } finally {
      setReconciling(false);
    }
  };

  const filteredSignals = signals.filter((s) => {
    if (statusFilter !== "ALL" && s.status !== statusFilter) return false;
    if (symbolFilter !== "ALL" && s.symbol !== symbolFilter) return false;
    return true;
  });

  const uniqueSymbols = Array.from(new Set(signals.map((s) => s.symbol)));

  return (
    <div className="flex flex-col gap-3">
      {/* Institutional Guarantee Banner */}
      <LiquidGlass
        variant="hud"
        className="p-3.5 rounded-xl border border-emerald-500/30 flex flex-wrap items-center justify-between gap-3 bg-emerald-950/20"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center shrink-0">
            <ShieldCheckIcon className="w-6 h-6 text-emerald-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-foreground">
                Sổ Đối Chiếu Nến Đóng — Chứng Thực Tuyệt Đối Không Repaint
              </span>
              <Badge className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px]">
                GROUND TRUTH AUDITED
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Mọi tín hiệu được đóng băng vĩnh viễn lúc nến đóng (Timestamp, Entry, SL, TP1, TP2).
              Engine background đối chiếu từng tick nến tiếp theo, không thể hồi tố hoặc sửa đổi.
            </p>
          </div>
        </div>

        <Button
          onClick={handleReconcileNow}
          disabled={reconciling || isLoading}
          className="gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-lg shadow-emerald-900/30"
        >
          <RefreshCwIcon className={cn("w-3.5 h-3.5", reconciling && "animate-spin")} />
          <span>{reconciling ? "Đang Đối Soát Nến..." : "Đối Soát Ngay (Reconcile)"}</span>
        </Button>
      </LiquidGlass>

      {/* Quant Performance Ribbon */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        <Card className="p-2.5 rounded-lg border border-border/30 bg-card/60 flex flex-col justify-between">
          <span className="text-[10px] text-muted-foreground uppercase font-semibold">Tỷ Lệ Thắng (Win Rate)</span>
          <div className="text-xl font-bold font-mono text-emerald-400 mt-1">
            {metrics.winRate}%
          </div>
          <span className="text-[10px] text-muted-foreground mt-0.5">
            {metrics.winCount} Thắng / {metrics.lossCount} Thua
          </span>
        </Card>

        <Card className="p-2.5 rounded-lg border border-border/30 bg-card/60 flex flex-col justify-between">
          <span className="text-[10px] text-muted-foreground uppercase font-semibold">Tổng Lãi Ròng Pips</span>
          <div
            className={cn(
              "text-xl font-bold font-mono mt-1",
              metrics.totalPips >= 0 ? "text-emerald-400" : "text-rose-400"
            )}
          >
            {metrics.totalPips >= 0 ? `+${metrics.totalPips}` : metrics.totalPips} pips
          </div>
          <span className="text-[10px] text-muted-foreground mt-0.5">
            Profit Factor: {metrics.profitFactor}
          </span>
        </Card>

        <Card className="p-2.5 rounded-lg border border-border/30 bg-card/60 flex flex-col justify-between">
          <span className="text-[10px] text-muted-foreground uppercase font-semibold">Tỷ Lệ R:R Thực Tế</span>
          <div className="text-xl font-bold font-mono text-primary mt-1">
            1 : {metrics.averageRr}
          </div>
          <span className="text-[10px] text-muted-foreground mt-0.5">
            Mục tiêu tối thiểu: 1 : 2.0
          </span>
        </Card>

        <Card className="p-2.5 rounded-lg border border-border/30 bg-card/60 flex flex-col justify-between">
          <span className="text-[10px] text-muted-foreground uppercase font-semibold">Lệnh Đang Chạy (Active)</span>
          <div className="text-xl font-bold font-mono text-cyan-400 mt-1">
            {metrics.activeSignals}
          </div>
          <span className="text-[10px] text-muted-foreground mt-0.5">
            {metrics.pendingSignals} lệnh chờ khớp (Pending)
          </span>
        </Card>

        <Card className="p-2.5 rounded-lg border border-border/30 bg-card/60 flex flex-col justify-between">
          <span className="text-[10px] text-muted-foreground uppercase font-semibold">Rung Lắc Tối Đa (MAE)</span>
          <div className="text-xl font-bold font-mono text-amber-400 mt-1">
            {metrics.avgMaePips} pips
          </div>
          <span className="text-[10px] text-muted-foreground mt-0.5">
            Max Adverse Excursion
          </span>
        </Card>

        <Card className="p-2.5 rounded-lg border border-border/30 bg-card/60 flex flex-col justify-between">
          <span className="text-[10px] text-muted-foreground uppercase font-semibold">Thuận Lợi Tối Đa (MFE)</span>
          <div className="text-xl font-bold font-mono text-emerald-400 mt-1">
            +{metrics.avgMfePips} pips
          </div>
          <span className="text-[10px] text-muted-foreground mt-0.5">
            Max Favorable Excursion
          </span>
        </Card>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-lg bg-card/50 border border-border/30 text-xs">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          <span className="text-muted-foreground font-medium mr-1">Trạng thái:</span>
          {["ALL", "PENDING", "ACTIVE", "TP1_HIT", "TP2_HIT", "SL_HIT", "EXPIRED"].map((st) => (
            <Button
              key={st}
              variant={statusFilter === st ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setStatusFilter(st)}
              className="h-6 px-2 text-[11px]"
            >
              {st === "ALL" ? "Tất Cả" : st}
            </Button>
          ))}
        </div>

        {uniqueSymbols.length > 0 && (
          <div className="flex items-center gap-1">
            <span className="text-muted-foreground font-medium mr-1">Cặp tiền:</span>
            <Button
              variant={symbolFilter === "ALL" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setSymbolFilter("ALL")}
              className="h-6 px-2 text-[11px]"
            >
              Tất Cả
            </Button>
            {uniqueSymbols.map((sym) => (
              <Button
                key={sym}
                variant={symbolFilter === sym ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setSymbolFilter(sym)}
                className="h-6 px-2 text-[11px]"
              >
                {sym}
              </Button>
            ))}
          </div>
        )}
      </div>

      {/* Immutable Ledger Table */}
      <Card className="rounded-xl border border-border/30 overflow-hidden bg-card/60">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-border/30 bg-muted/30 text-muted-foreground font-semibold">
                <th className="py-2.5 px-3">Thời Điểm Nến Chốt</th>
                <th className="py-2.5 px-3">Cặp / Khung</th>
                <th className="py-2.5 px-3">Mẫu Hình (Setup)</th>
                <th className="py-2.5 px-3">Scorecard</th>
                <th className="py-2.5 px-3">Kế Hoạch (Entry / SL / TP)</th>
                <th className="py-2.5 px-3">Trạng Thái</th>
                <th className="py-2.5 px-3 text-right">Kết Quả Thực Tế</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/20 font-mono">
              {filteredSignals.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-muted-foreground font-sans">
                    Chưa có bản ghi tín hiệu nào phù hợp trong Sổ Đối Chiếu. Hãy quét và phát tín hiệu từ Radar Trực Tiếp!
                  </td>
                </tr>
              ) : (
                filteredSignals.map((s) => {
                  const isBuy = s.stance.toLowerCase() === "buy";
                  const isTp = s.status === "TP1_HIT" || s.status === "TP2_HIT";
                  const isSl = s.status === "SL_HIT";
                  const isActive = s.status === "ACTIVE";
                  const isPending = s.status === "PENDING";
                  const dateStr = new Date(s.confirmedBarTime).toLocaleString("vi-VN", {
                    month: "2-digit",
                    day: "2-digit",
                    hour: "2-digit",
                    minute: "2-digit",
                  });

                  return (
                    <tr
                      key={s.id}
                      className="hover:bg-muted/20 transition-colors"
                    >
                      {/* Column 1: Time */}
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="font-semibold text-foreground">{dateStr}</div>
                        <div className="text-[10px] text-muted-foreground font-sans truncate max-w-[120px]" title={s.id}>
                          {s.id}
                        </div>
                      </td>

                      {/* Column 2: Symbol & Direction */}
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 font-bold text-foreground">
                          {s.symbol}
                          <Badge
                            className={cn(
                              "text-[9px] px-1 py-0",
                              isBuy ? "bg-emerald-500/20 text-emerald-400" : "bg-rose-500/20 text-rose-400"
                            )}
                          >
                            {s.stance.toUpperCase()}
                          </Badge>
                        </div>
                        <div className="text-[10px] text-muted-foreground uppercase">
                          {s.timeframe} (HTF {s.htfTimeframe})
                        </div>
                      </td>

                      {/* Column 3: Setup */}
                      <td className="py-2.5 px-3 font-sans">
                        <div className="font-medium text-foreground line-clamp-1 max-w-[200px]" title={s.setupNameVi}>
                          {s.setupNameVi}
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          Model: {s.executionModel}
                        </div>
                      </td>

                      {/* Column 4: Scorecard */}
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <Badge
                            className={cn(
                              "text-[10px] font-bold px-1.5 py-0",
                              s.scoreGrade === "A"
                                ? "bg-emerald-500 text-black"
                                : "bg-amber-500 text-black"
                            )}
                          >
                            Grade {s.scoreGrade}
                          </Badge>
                          <span className="text-xs font-bold text-foreground">
                            {s.scoreTotal}/9
                          </span>
                        </div>
                      </td>

                      {/* Column 5: Plan */}
                      <td className="py-2.5 px-3 whitespace-nowrap text-[11px]">
                        <div>E: <span className="font-bold text-foreground">{s.entryPrice}</span></div>
                        <div className="text-muted-foreground">
                          SL: <span className="text-rose-400">{s.stopLoss}</span> | TP: <span className="text-emerald-400">{s.takeProfit1}</span>
                        </div>
                      </td>

                      {/* Column 6: Status */}
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-[10px] font-bold",
                            isTp && "border-emerald-500/60 text-emerald-400 bg-emerald-500/10",
                            isSl && "border-rose-500/60 text-rose-400 bg-rose-500/10",
                            isActive && "border-cyan-500/60 text-cyan-400 bg-cyan-500/10 animate-pulse",
                            isPending && "border-amber-500/60 text-amber-400 bg-amber-500/10",
                            s.status === "EXPIRED" && "border-muted text-muted-foreground"
                          )}
                        >
                          {s.status}
                        </Badge>
                      </td>

                      {/* Column 7: Outcome */}
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        {isTp || isSl ? (
                          <div>
                            <div
                              className={cn(
                                "text-sm font-bold",
                                isTp ? "text-emerald-400" : "text-rose-400"
                              )}
                            >
                              {(s.pnlPips ?? 0) >= 0 ? `+${s.pnlPips}` : s.pnlPips} pips
                            </div>
                            <div className="text-[10px] text-muted-foreground">
                              R:R 1:{s.realizedRr ?? 0} | MAE: {s.maxAdversePips ?? 0}p
                            </div>
                          </div>
                        ) : isActive ? (
                          <div>
                            <div className="text-xs font-bold text-cyan-400">
                              {(s.pnlPips ?? 0) >= 0 ? `+${s.pnlPips}` : s.pnlPips} pips (floating)
                            </div>
                            <div className="text-[10px] text-muted-foreground">
                              Giá hiện tại: {s.currentPrice}
                            </div>
                          </div>
                        ) : (
                          <span className="text-[11px] text-muted-foreground font-sans">
                            {isPending ? "Chờ chạm Entry" : "Hết hạn"}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
