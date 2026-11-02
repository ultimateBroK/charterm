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
import { TradingTable, type ColumnDef } from "@/components/trading/trading-table";
import { DirectionBadge, PipDisplay } from "@/components/trading/trading-atoms";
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
      <Card className="rounded-xl border border-border/30 overflow-hidden bg-card/60 p-0">
        <TradingTable
          variant="surface"
          data={filteredSignals}
          rowKey={(s) => s.id}
          emptyText="Chưa có bản ghi tín hiệu nào phù hợp trong Sổ Đối Chiếu. Hãy quét và phát tín hiệu từ Radar Trực Tiếp!"
          columns={[
            {
              id: "time",
              header: "Thời Điểm Nến Chốt",
              accessorKey: "confirmedBarTime",
              sortable: true,
              cell: (s) => {
                const dateStr = new Date(s.confirmedBarTime).toLocaleString("vi-VN", {
                  month: "2-digit",
                  day: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                });
                return (
                  <div className="whitespace-nowrap">
                    <div className="font-semibold text-foreground">{dateStr}</div>
                    <div className="text-[10px] text-muted-foreground font-sans truncate max-w-[120px]" title={s.id}>
                      {s.id}
                    </div>
                  </div>
                );
              },
            },
            {
              id: "symbol",
              header: "Cặp / Khung",
              accessorKey: "symbol",
              sortable: true,
              cell: (s) => (
                <div className="whitespace-nowrap">
                  <div className="flex items-center gap-1.5 font-bold text-foreground">
                    {s.symbol}
                    <DirectionBadge type={s.stance} size="xs" />
                  </div>
                  <div className="text-[10px] text-muted-foreground uppercase">
                    {s.timeframe} (HTF {s.htfTimeframe})
                  </div>
                </div>
              ),
            },
            {
              id: "setup",
              header: "Mẫu Hình (Setup)",
              cell: (s) => (
                <div className="font-sans">
                  <div className="font-medium text-foreground line-clamp-1 max-w-[200px]" title={s.setupNameVi}>
                    {s.setupNameVi}
                  </div>
                  <div className="text-[10px] text-muted-foreground">
                    Model: {s.executionModel}
                  </div>
                </div>
              ),
            },
            {
              id: "scorecard",
              header: "Scorecard",
              accessorKey: "scoreTotal",
              sortable: true,
              cell: (s) => (
                <div className="flex items-center gap-1 whitespace-nowrap">
                  <Badge
                    className={cn(
                      "text-[10px] font-bold px-1.5 py-0",
                      s.scoreGrade === "A"
                        ? "bg-bull text-black"
                        : "bg-amber-500 text-black",
                    )}
                  >
                    Grade {s.scoreGrade}
                  </Badge>
                  <span className="text-xs font-bold text-foreground">
                    {s.scoreTotal}/9
                  </span>
                </div>
              ),
            },
            {
              id: "plan",
              header: "Kế Hoạch (Entry / SL / TP)",
              cell: (s) => (
                <div className="whitespace-nowrap text-[11px]">
                  <div>E: <span className="font-bold text-foreground">{s.entryPrice}</span></div>
                  <div className="text-muted-foreground">
                    SL: <span className="text-bear">{s.stopLoss}</span> | TP: <span className="text-bull">{s.takeProfit1}</span>
                  </div>
                </div>
              ),
            },
            {
              id: "status",
              header: "Trạng Thái",
              accessorKey: "status",
              sortable: true,
              cell: (s) => {
                const isTp = s.status === "TP1_HIT" || s.status === "TP2_HIT";
                const isSl = s.status === "SL_HIT";
                const isActive = s.status === "ACTIVE";
                const isPending = s.status === "PENDING";

                return (
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-[10px] font-bold whitespace-nowrap",
                      isTp && "border-bull/60 text-bull bg-bull/10",
                      isSl && "border-bear/60 text-bear bg-bear/10",
                      isActive && "border-primary/60 text-primary bg-primary/10 animate-pulse",
                      isPending && "border-amber-500/60 text-amber-400 bg-amber-500/10",
                      s.status === "EXPIRED" && "border-muted text-muted-foreground",
                    )}
                  >
                    {s.status}
                  </Badge>
                );
              },
            },
            {
              id: "outcome",
              header: "Kết Quả Thực Tế",
              align: "right",
              cell: (s) => {
                const isTp = s.status === "TP1_HIT" || s.status === "TP2_HIT";
                const isSl = s.status === "SL_HIT";
                const isActive = s.status === "ACTIVE";
                const isPending = s.status === "PENDING";

                if (isTp || isSl) {
                  return (
                    <div className="whitespace-nowrap text-right">
                      <PipDisplay pips={s.pnlPips} size="xs" className="text-sm font-bold" />
                      <div className="text-[10px] text-muted-foreground">
                        R:R 1:{s.realizedRr ?? 0} | MAE: {s.maxAdversePips ?? 0}p
                      </div>
                    </div>
                  );
                }
                if (isActive) {
                  return (
                    <div className="whitespace-nowrap text-right">
                      <div className="text-xs font-bold text-primary">
                        {(s.pnlPips ?? 0) >= 0 ? `+${s.pnlPips}` : s.pnlPips} pips (floating)
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        Giá hiện tại: {s.currentPrice}
                      </div>
                    </div>
                  );
                }
                return (
                  <span className="text-[11px] text-muted-foreground font-sans whitespace-nowrap">
                    {isPending ? "Chờ chạm Entry" : "Hết hạn"}
                  </span>
                );
              },
            },
          ]}
        />
      </Card>
    </div>
  );
}
