"use client";

import { useState } from "react";
import { ArticleCard } from "@/components/blog/blog-article-shell";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";

type SimModelId = "2step-flagship" | "1step-legacy" | "instant-100k";
type SimScenarioId = "steady" | "big-day" | "floating-pullback";

const SIM_MODELS: {
  id: SimModelId;
  name: string;
  splitPct: number;
  ddType: "Static" | "Trailing";
  maxDdPct: number;
  dailyDdPct: number;
  commission: string;
  newsWindow: string;
}[] = [
  {
    id: "2step-flagship",
    name: "2-Step Flagship ($100K)",
    splitPct: 80,
    ddType: "Static",
    maxDdPct: 10,
    dailyDdPct: 4,
    commission: "$3 / lot (Indices $0)",
    newsWindow: "±5 phút (Thi: Miễn)",
  },
  {
    id: "1step-legacy",
    name: "1-Step Legacy ($100K)",
    splitPct: 80,
    ddType: "Trailing",
    maxDdPct: 6,
    dailyDdPct: 4,
    commission: "$3 / lot (Indices $0)",
    newsWindow: "±2 phút (Thi & Funded)",
  },
  {
    id: "instant-100k",
    name: "Instant Account ($100K)",
    splitPct: 90,
    ddType: "Trailing",
    maxDdPct: 5,
    dailyDdPct: 3,
    commission: "$6 / lot (Indices $0)",
    newsWindow: "±8 phút + Cấm qua tuần",
  },
];

const SIM_SCENARIOS: {
  id: SimScenarioId;
  label: string;
  desc: string;
  peakEquity: number;
  endingEquity: number;
  bestDayProfit: number;
  totalNetProfit: number;
}[] = [
  {
    id: "steady",
    label: "Kịch bản 1: Lãi đều 8 ngày (+$5.000)",
    desc: "Đỉnh Equity chạm $105.000 và chốt đúng mức đó. Ngày thắng cao nhất là $700 (14% tổng lãi).",
    peakEquity: 105000,
    endingEquity: 105000,
    bestDayProfit: 700,
    totalNetProfit: 5000,
  },
  {
    id: "big-day",
    label: "Kịch bản 2: Một ngày ăn lớn +$1.500 (Tổng +$5.000)",
    desc: "Tổng lãi ròng đạt +$5.000 nhưng riêng một ngày đã ăn $1.500 (30% tổng lãi, vượt ngưỡng 15%).",
    peakEquity: 105000,
    endingEquity: 105000,
    bestDayProfit: 1500,
    totalNetProfit: 5000,
  },
  {
    id: "floating-pullback",
    label: "Kịch bản 3: Thả nổi đỉnh $109K rồi hồi về $102K",
    desc: "Tài khoản từng lãi nổi +$9.000 (đỉnh $109.000) nhưng không chốt, rồi giá quay đầu kéo Equity về $102.000.",
    peakEquity: 109000,
    endingEquity: 102000,
    bestDayProfit: 900,
    totalNetProfit: 2000,
  },
];

function formatUsd(n: number): string {
  return `$${Math.round(n).toLocaleString("en-US")}`;
}

export function EquityEdgeSimulator() {
  const [selectedModelId, setSelectedModelId] = useState<SimModelId>("instant-100k");
  const [selectedScenarioId, setSelectedScenarioId] = useState<SimScenarioId>("big-day");

  const model = SIM_MODELS.find((m) => m.id === selectedModelId) ?? SIM_MODELS[2]!;
  const scenario = SIM_SCENARIOS.find((s) => s.id === selectedScenarioId) ?? SIM_SCENARIOS[1]!;

  const baseCapital = 100000;
  const lossFloor =
    model.ddType === "Static"
      ? baseCapital * (1 - model.maxDdPct / 100)
      : Math.round(scenario.peakEquity * (1 - model.maxDdPct / 100));
  const isBreached = scenario.endingEquity <= lossFloor;
  const remainingBuffer = Math.max(0, scenario.endingEquity - lossFloor);

  const isInstant = model.id === "instant-100k";
  const safetyBufferUsd = isInstant ? 3000 : 0; // 3% buffer on $100K Instant
  const minInstantTotal = 3125; // $3,000 + $125
  const reqProfitByConsistency = isInstant ? Math.ceil(scenario.bestDayProfit / 0.15) : 0;
  const consistencyRatioPct =
    scenario.totalNetProfit > 0 ? Math.round((scenario.bestDayProfit / scenario.totalNetProfit) * 100) : 0;

  let statusLabel = "Đủ điều kiện rút tiền";
  let statusVariant: "success" | "warning" | "danger" = "success";
  let netPayoutUsd = 0;
  let explanation = "";

  if (isBreached) {
    statusLabel = "HARD BREACH: CHÁY TÀI KHOẢN";
    statusVariant = "danger";
    netPayoutUsd = 0;
    explanation = `Sàn ${model.ddType} ${model.maxDdPct}% đã trượt theo đỉnh Equity ${formatUsd(scenario.peakEquity)} lên mức ${formatUsd(lossFloor)}. Khi Equity rơi về ${formatUsd(scenario.endingEquity)}, hệ thống đánh cháy tài khoản ngay dù bạn vẫn đang dương ${formatUsd(scenario.endingEquity - baseCapital)} so với vốn gốc.`;
  } else if (isInstant) {
    if (scenario.totalNetProfit < minInstantTotal) {
      statusLabel = `Chưa vượt Buffer 3% + $125 (${formatUsd(minInstantTotal)})`;
      statusVariant = "warning";
      explanation = `Gói Instant buộc bạn giữ lại vùng đệm 3% (${formatUsd(safetyBufferUsd)}) và có ít nhất $125 lãi nằm trên vùng đó. Bạn cần kiếm thêm ${formatUsd(minInstantTotal - scenario.totalNetProfit)} mới mở được nút rút tiền.`;
    } else if (scenario.bestDayProfit > scenario.totalNetProfit * 0.15) {
      statusLabel = `Chưa đạt Consistency 15% (Hiện tại: ${consistencyRatioPct}%)`;
      statusVariant = "warning";
      explanation = `Ngày thắng lớn nhất ${formatUsd(scenario.bestDayProfit)} đang chiếm ${consistencyRatioPct}% tổng lãi, vượt trần 15%. Theo công thức ${formatUsd(scenario.bestDayProfit)} / 0,15, bạn phải nâng tổng lãi ròng lên tối thiểu ${formatUsd(reqProfitByConsistency)} (thiếu ${formatUsd(reqProfitByConsistency - scenario.totalNetProfit)}) trước khi gửi yêu cầu rút.`;
    } else {
      const withdrawableGross = Math.max(0, scenario.totalNetProfit - safetyBufferUsd);
      netPayoutUsd = Math.round((withdrawableGross * model.splitPct) / 100);
      statusLabel = "Đủ điều kiện rút tiền (90% Split)";
      statusVariant = "success";
      explanation = `Bạn đã qua cả luật Consistency 15% (${consistencyRatioPct}%) lẫn vùng đệm 3% (${formatUsd(safetyBufferUsd)}). Phần tiền nằm trên buffer là ${formatUsd(withdrawableGross)}, thực nhận ${formatUsd(netPayoutUsd)} sau mức chia 90% vào ngày lịch thứ 14.`;
    }
  } else {
    netPayoutUsd = Math.round((scenario.totalNetProfit * model.splitPct) / 100);
    statusLabel = "An toàn & Đủ điều kiện rút tiền";
    statusVariant = "success";
    explanation = `Gói ${model.name} không áp luật Consistency 15% hay vùng đệm 3% như Instant. Sàn ${model.ddType} đứng ở ${formatUsd(lossFloor)} (còn đệm ${formatUsd(remainingBuffer)}), nên với lãi ${formatUsd(scenario.totalNetProfit)} bạn sẽ nhận ${formatUsd(netPayoutUsd)} theo tỷ lệ 80% sau 14 ngày.`;
  }

  return (
        <ArticleCard className="p-4 sm:p-5 space-y-4 my-5 border-primary/30">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-mono text-xs uppercase tracking-wider text-primary font-semibold">
                Bộ mô phỏng tương tác, Quy mô $100.000
              </div>
              <div className="font-serif text-base sm:text-lg font-semibold text-foreground">
                Kiểm thử Sàn Drawdown, Consistency 15% &amp; Thực nhận Payout
              </div>
            </div>
            <Badge
              variant={
                statusVariant === "danger"
                  ? "destructive"
                  : statusVariant === "warning"
                    ? "warning"
                    : "success"
              }
            >
              {statusLabel}
            </Badge>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              1. Chọn mô hình tài khoản ($100K)
            </div>
            <div className="flex flex-wrap gap-2">
              {SIM_MODELS.map((m) => (
                <Button
                  key={m.id}
                  type="button"
                  size="sm"
                  variant={selectedModelId === m.id ? "default" : "outline"}
                  onClick={() => setSelectedModelId(m.id)}
                >
                  {m.name}
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              2. Chọn kịch bản giao dịch thực tế
            </div>
            <div className="flex flex-wrap gap-2">
              {SIM_SCENARIOS.map((s) => (
                <Button
                  key={s.id}
                  type="button"
                  size="sm"
                  variant={selectedScenarioId === s.id ? "default" : "outline"}
                  onClick={() => setSelectedScenarioId(s.id)}
                >
                  {s.label}
                </Button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">{scenario.desc}</p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1">
              <div className="text-xs text-muted-foreground">Sàn cắt lỗ ({model.ddType} {model.maxDdPct}%)</div>
              <div className="font-mono text-base font-bold text-foreground tabular-nums">
                {formatUsd(lossFloor)}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1">
              <div className="text-xs text-muted-foreground">Đệm sống sót còn lại</div>
              <div className="font-mono text-base font-bold text-foreground tabular-nums">
                {isBreached ? "$0 (Cháy)" : formatUsd(remainingBuffer)}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1">
              <div className="text-xs text-muted-foreground">Tổng lãi yêu cầu (15% Rule)</div>
              <div className="font-mono text-base font-bold text-foreground tabular-nums">
                {isInstant ? formatUsd(Math.max(minInstantTotal, reqProfitByConsistency)) : "Không áp dụng"}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-1">
              <div className="text-xs text-muted-foreground">Thực nhận ({model.splitPct}% Split)</div>
              <div className="font-mono text-base font-bold text-primary tabular-nums">
                {formatUsd(netPayoutUsd)}
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-muted/20 p-3.5 text-xs sm:text-sm text-muted-foreground leading-relaxed space-y-1">
            <p className="text-foreground font-medium">{explanation}</p>
            <p className="font-mono text-xs text-muted-foreground">
              Thông số kèm theo: Hoa hồng {model.commission}, Khung cấm tin {model.newsWindow}, Daily DD {model.dailyDdPct}% (reset 22:00 UK).
            </p>
          </div>
        </ArticleCard>
  );
}
