"use client";

import { AlertTriangleIcon, CheckCircle2Icon, ShieldAlertIcon, ShieldCheckIcon, CpuIcon } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type Weights = { feature: string; coef: number; mean: number; std: number };

export interface GateModelData {
  version: string;
  createdAt: string;
  threshold: number;
  trained: {
    rows: number;
    symbol: string;
    timeframe: string;
    from: string;
    to: string;
    horizonBars: number;
    atrMultiple: number;
    trainAccuracy?: number;
    testAccuracy?: number;
    testAuc?: number;
    baseRate?: number;
  };
  weights: Weights[];
}

export interface GateSignalData {
  stance: "buy" | "sell" | "wait";
  setup: string;
  setupNameVi: string;
  executable: boolean;
  rrRatio: number;
  entryPrice: number;
  stopLoss: number;
  takeProfit1: number;
  score: number;
  maxScore: number;
  grade: string;
}

export interface GateVerdictData {
  modelVersion: string;
  probability: number;
  threshold: number;
  allowed: boolean;
  shadow: boolean;
  enforcing: boolean;
  features: number[];
}

interface GateViewProps {
  model: GateModelData | null;
  gate: GateVerdictData | null;
  signal: GateSignalData | null;
  barsCount?: number;
  timeframe?: string;
  className?: string;
}

const pct = (v?: number) => (typeof v === "number" ? `${(v * 100).toFixed(1)}%` : "—");

export function GateView({
  model,
  gate,
  signal,
  barsCount = 0,
  timeframe = "h1",
  className,
}: GateViewProps) {
  const { locale } = useI18n();
  const isVi = locale === "vi";

  if (!model) {
    return (
      <div className={cn("p-6 rounded-2xl bg-zinc-950/60 border border-white/5 backdrop-blur-md text-center space-y-3", className)}>
        <CpuIcon className="w-8 h-8 text-muted-foreground mx-auto opacity-50" />
        <h3 className="text-sm font-semibold text-foreground">
          {isVi ? "Chưa Huấn Luyện Cổng Xác Suất ML" : "ML Probability Gate Not Found"}
        </h3>
        <p className="text-xs text-muted-foreground max-w-md mx-auto">
          {isVi
            ? "Mô hình Logistic Regression lọc tín hiệu Price Action chưa được khởi tạo. Chạy lệnh backfill và train model để kích hoạt."
            : "Logistic regression price-action filter has not been initialized. Run backfill and training scripts to activate."}
        </p>
        <div className="p-3 rounded-xl bg-black/60 border border-white/10 font-mono text-xs text-primary max-w-lg mx-auto text-left space-y-1">
          <div>bun run scripts/backfill-mt5-history.ts --tf h1 --years 8</div>
          <div>bun run scripts/train-gate.ts --tf h1</div>
        </div>
      </div>
    );
  }

  const prob = gate?.probability ?? 0.5;
  const thresh = gate?.threshold ?? model.threshold ?? 0.55;
  const isAllowed = gate ? gate.allowed : prob >= thresh;

  return (
    <div className={cn("space-y-4", className)}>
      {/* Top Row: Model Metadata & Live Probability Verdict */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Card 1: Model Metadata */}
        <div className="p-4 rounded-2xl bg-zinc-950/70 border border-white/5 backdrop-blur-md space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-white/5">
            <div>
              <span className="text-[10px] uppercase font-mono font-semibold tracking-wider text-muted-foreground block">
                {isVi ? "Kiến trúc mô hình" : "Model Architecture"}
              </span>
              <h3 className="text-sm font-bold text-foreground font-mono">{model.version}</h3>
            </div>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-primary/20 text-primary border border-primary/30">
              Logistic Regression
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="p-2 rounded-lg bg-black/40 border border-white/5">
              <span className="text-[10px] text-muted-foreground block">{isVi ? "Mẫu huấn luyện" : "Training Rows"}</span>
              <span className="font-mono font-bold text-foreground">{model.trained.rows.toLocaleString()}</span>
            </div>
            <div className="p-2 rounded-lg bg-black/40 border border-white/5">
              <span className="text-[10px] text-muted-foreground block">{isVi ? "Khoảng thời gian" : "Window Range"}</span>
              <span className="font-mono text-foreground text-[11px] truncate block">
                {model.trained.from.slice(0, 10)} → {model.trained.to.slice(0, 10)}
              </span>
            </div>
            <div className="p-2 rounded-lg bg-black/40 border border-white/5">
              <span className="text-[10px] text-muted-foreground block">Test AUC</span>
              <span className="font-mono font-bold text-emerald-400">
                {model.trained.testAuc?.toFixed(3) ?? "—"}
              </span>
            </div>
            <div className="p-2 rounded-lg bg-black/40 border border-white/5">
              <span className="text-[10px] text-muted-foreground block">{isVi ? "Độ chính xác Test" : "Test Accuracy"}</span>
              <span className="font-mono font-bold text-foreground">{pct(model.trained.testAccuracy)}</span>
            </div>
            <div className="p-2 rounded-lg bg-black/40 border border-white/5">
              <span className="text-[10px] text-muted-foreground block">Base Rate</span>
              <span className="font-mono text-foreground">{pct(model.trained.baseRate)}</span>
            </div>
            <div className="p-2 rounded-lg bg-black/40 border border-white/5">
              <span className="text-[10px] text-muted-foreground block">Barrier / Horizon</span>
              <span className="font-mono text-foreground text-[11px]">
                ±{model.trained.atrMultiple}·ATR / {model.trained.horizonBars} bars
              </span>
            </div>
          </div>

          <p className="text-[11px] text-muted-foreground">
            {isVi
              ? `Đang áp dụng chấm điểm trên ${barsCount.toLocaleString()} nến ${timeframe}.`
              : `Scoring currently evaluated on ${barsCount.toLocaleString()} ${timeframe} candles.`}
          </p>
        </div>

        {/* Card 2: Current Gate Verdict & Score */}
        <div className="p-4 rounded-2xl bg-zinc-950/70 border border-white/5 backdrop-blur-md space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-white/5">
            <div>
              <span className="text-[10px] uppercase font-mono font-semibold tracking-wider text-muted-foreground block">
                {isVi ? "Cổng Xác Suất Hiện Tại" : "Active Probability Gate"}
              </span>
              <h3 className="text-sm font-bold text-foreground">
                {isVi ? "Quyết định thực thi" : "Execution Decision"}
              </h3>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-white/10 text-zinc-300">
                {gate?.shadow ? "SHADOW MODE" : "ENFORCING"}
              </span>
              <span
                className={cn(
                  "px-2 py-0.5 rounded text-[10px] font-mono font-bold border",
                  isAllowed
                    ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/30"
                    : "text-rose-400 bg-rose-500/10 border-rose-500/30"
                )}
              >
                {isAllowed ? (isVi ? "CHO PHÉP (PASS)" : "PASS") : (isVi ? "CHẶN LỆNH (BLOCK)" : "BLOCK")}
              </span>
            </div>
          </div>

          {/* Probability Gauge */}
          <div className="space-y-1.5 pt-1">
            <div className="flex items-baseline justify-between font-mono">
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold tracking-tight text-foreground">
                  {(prob * 100).toFixed(1)}%
                </span>
                <span className="text-xs text-muted-foreground">P(win)</span>
              </div>
              <span className="text-xs text-muted-foreground">
                {isVi ? "Ngưỡng:" : "Threshold:"} {(thresh * 100).toFixed(0)}%
              </span>
            </div>

            <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-300",
                  isAllowed ? "bg-emerald-500" : "bg-rose-500"
                )}
                style={{ width: `${Math.min(100, Math.max(3, prob * 100))}%` }}
              />
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-white/70"
                style={{ left: `${thresh * 100}%` }}
                title={`Threshold ${(thresh * 100).toFixed(0)}%`}
              />
            </div>
          </div>

          {/* Live Signal Details if present */}
          {signal ? (
            <div className="p-3 rounded-xl bg-black/40 border border-white/5 space-y-1.5 text-xs font-mono">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">{isVi ? "Mẫu hình Price Action:" : "Price Action Setup:"}</span>
                <span className="font-bold text-primary">{isVi ? signal.setupNameVi : signal.setup}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-1 border-t border-white/5 text-[11px]">
                <div>
                  <span className="text-muted-foreground block">Direction</span>
                  <span className={cn("font-bold uppercase", signal.stance === "buy" ? "text-emerald-400" : "text-rose-400")}>
                    {signal.stance}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Planned R:R</span>
                  <span className="font-bold text-foreground">{signal.rrRatio.toFixed(2)}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Scorecard</span>
                  <span className="font-bold text-zinc-300">{signal.score}/{signal.maxScore} ({signal.grade})</span>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground italic">
              {isVi ? "Chưa có tín hiệu Price Action đủ điều kiện trên thanh nến hiện tại." : "No active price action signal on current candle."}
            </p>
          )}
        </div>
      </div>

      {/* Bottom: Feature Weights Breakdown Table */}
      <div className="p-4 rounded-2xl bg-zinc-950/70 border border-white/5 backdrop-blur-md space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-xs uppercase font-mono font-semibold tracking-wider text-muted-foreground">
              {isVi ? "Trọng Số Đặc Trưng Chuẩn Hóa (Logistic Weights)" : "Normalized Feature Weights (Coefficients)"}
            </h3>
            <p className="text-[11px] text-muted-foreground">
              {isVi
                ? "Hệ số âm = giảm xác suất vào lệnh; Hệ số dương = gia tăng xác suất thắng; Cột phải = giá trị nến hiện tại."
                : "Negative coefficient = penalty; Positive = boost; Right column = current candle feature value."}
            </p>
          </div>
        </div>

        <div className="space-y-1.5 pt-1">
          {[...model.weights]
            .sort((a, b) => Math.abs(b.coef) - Math.abs(a.coef))
            .map((w, i) => {
              const value = gate?.features?.[model.weights.indexOf(w)];
              const max = Math.max(...model.weights.map((x) => Math.abs(x.coef)), 0.0001);
              const width = (Math.abs(w.coef) / max) * 100;

              return (
                <div
                  key={w.feature}
                  className="grid grid-cols-12 items-center gap-2 text-xs py-1 px-2 rounded-lg bg-black/30 hover:bg-white/5 transition-colors font-mono"
                >
                  <span className={cn("col-span-4 truncate", i === 0 ? "text-primary font-bold" : "text-zinc-300")}>
                    {w.feature}
                  </span>

                  <div className="col-span-5 h-2 w-full rounded-full bg-white/5 overflow-hidden">
                    <div
                      className={cn(
                        "h-full rounded-full",
                        w.coef >= 0 ? "bg-emerald-500/80" : "bg-rose-500/80"
                      )}
                      style={{ width: `${Math.max(4, width)}%` }}
                    />
                  </div>

                  <div className="col-span-3 text-right tabular-nums">
                    <span className={cn("font-bold", w.coef >= 0 ? "text-emerald-400" : "text-rose-400")}>
                      {w.coef >= 0 ? `+${w.coef.toFixed(3)}` : w.coef.toFixed(3)}
                    </span>
                    {typeof value === "number" && (
                      <span className="text-muted-foreground text-[10px] ml-1">({value.toFixed(1)})</span>
                    )}
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}
