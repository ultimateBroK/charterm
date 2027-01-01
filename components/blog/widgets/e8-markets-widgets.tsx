"use client";

import { useState } from "react";
import { ShieldAlertIcon, ShieldCheckIcon, TrendingUpIcon } from "lucide-react";
import { ArticleCallout, ArticleCard, ArticleList } from "@/components/blog/blog-article-shell";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";

type SimModelId = "e8-one-100k" | "e8-pro-100k" | "e8-classic-50k";
type SimScenarioId = "steady" | "spiky" | "aggressive";

interface SimModelSpec {
  id: SimModelId;
  label: string;
  size: number;
  splitPct: number;
  fee: number;
  ddFloorInitial: number;
  ruleTag: string;
}

const SIM_MODELS: Record<SimModelId, SimModelSpec> = {
  "e8-one-100k": {
    id: "e8-one-100k",
    label: "E8 One $100K (6% Dyn, 40% Best Day)",
    size: 100000,
    splitPct: 80,
    fee: 488,
    ddFloorInitial: 94000,
    ruleTag: "Split 80% preset ($488), Min rút >$2.000, Tự chừa Buffer",
  },
  "e8-pro-100k": {
    id: "e8-pro-100k",
    label: "E8 Pro $100K (8% Static, Cap 2%, 50/50)",
    size: 100000,
    splitPct: 100,
    fee: 488,
    ddFloorInitial: 92000,
    ruleTag: "0% Best Day, Cap $2K/ngày, Giữ 50%, Add-on 100% (preset $488 là 80%)",
  },
  "e8-classic-50k": {
    id: "e8-classic-50k",
    label: "E8 Classic v.2 $50K (4% Static, 0% Cons)",
    size: 50000,
    splitPct: 90,
    fee: 449,
    ddFloorInitial: 48000,
    ruleTag: "Static $48K cố định, Không Buffer, Add-on 90% (preset $449 là 80%)",
  },
};

const SIM_SCENARIOS: Record<
  SimScenarioId,
  { id: SimScenarioId; label: string; day1: number; day2: number; day3: number; withdrawRatio: number }
> = {
  steady: {
    id: "steady",
    label: "Đều tay (+$1.8K / +$1.6K / +$1.7K)",
    day1: 1800,
    day2: 1600,
    day3: 1700,
    withdrawRatio: 0.55,
  },
  spiky: {
    id: "spiky",
    label: "1 ngày đỉnh (+$3.2K / +$900 / +$900)",
    day1: 3200,
    day2: 900,
    day3: 900,
    withdrawRatio: 0.7,
  },
  aggressive: {
    id: "aggressive",
    label: "Rút 100% (+$2.4K / +$2.4K / +$1.2K)",
    day1: 2400,
    day2: 2400,
    day3: 1200,
    withdrawRatio: 1.0,
  },
};

function formatUsd(val: number): string {
  return `$${Math.round(val).toLocaleString("en-US")}`;
}

export function E8MarketsSimulator() {
  const [simModel, setSimModel] = useState<SimModelId>("e8-one-100k");
  const [simScenario, setSimScenario] = useState<SimScenarioId>("spiky");

  const model = SIM_MODELS[simModel];
  const scenario = SIM_SCENARIOS[simScenario];

  const scaleFactor = model.size / 100000;
  const rawDays = [
    Math.round(scenario.day1 * scaleFactor),
    Math.round(scenario.day2 * scaleFactor),
    Math.round(scenario.day3 * scaleFactor),
  ];

  // Apply E8 Pro 2% daily profit cap per day
  const dailyCapUsd = model.id === "e8-pro-100k" ? model.size * 0.02 : Number.POSITIVE_INFINITY;
  const countedDays = rawDays.map((d) => Math.min(d, dailyCapUsd));
  const forfeitedUsd = rawDays.reduce((acc, d, i) => acc + Math.max(0, d - countedDays[i]!), 0);
  const totalCountedProfit = countedDays.reduce((a, b) => a + b, 0);
  const bestDayUsd = Math.max(...countedDays);
  const bestDaySharePct = totalCountedProfit > 0 ? (bestDayUsd / totalCountedProfit) * 100 : 0;

  let eligibilityStatus = "Đủ điều kiện rút ngay";
  let requiredTotalProfit = totalCountedProfit;
  let maxRequestableGross = totalCountedProfit;
  let recommendedPayoutNet = 0;
  let floorAfterPayout = model.ddFloorInitial;
  let bufferAfterPayout = 0;
  let simNote = "";

  if (model.id === "e8-one-100k") {
    requiredTotalProfit = Math.ceil(bestDayUsd / 0.4);
    const passesBestDay = bestDaySharePct <= 40.0001;
    const minPayoutNet = model.size * 0.02 + 0.01; // >50% of 4% daily DD
    const grossRequested = Math.round(totalCountedProfit * scenario.withdrawRatio);
    const netReceived = Math.round((grossRequested * model.splitPct) / 100);
    const dynamicDdAmount = model.size * 0.06;
    floorAfterPayout =
      totalCountedProfit >= dynamicDdAmount
        ? model.size
        : model.size - (dynamicDdAmount - totalCountedProfit);
    const balanceAfter = model.size + totalCountedProfit - grossRequested;
    bufferAfterPayout = balanceAfter - floorAfterPayout;

    if (!passesBestDay) {
      eligibilityStatus = `Chưa đủ 40% Best Day (cần thêm ${formatUsd(requiredTotalProfit - totalCountedProfit)})`;
      recommendedPayoutNet = 0;
      simNote = `Ngày lãi lớn nhất ${formatUsd(bestDayUsd)} đang chiếm ${bestDaySharePct.toFixed(1)}%, vượt ngưỡng 40%. Quỹ không khóa tài khoản, nhưng bạn phải giao dịch thêm để đẩy tổng lãi lên ${formatUsd(requiredTotalProfit)}.`;
    } else if (netReceived < minPayoutNet) {
      eligibilityStatus = `Chưa đạt mức rút tối thiểu (>${formatUsd(2000)} net)`;
      recommendedPayoutNet = 0;
      simNote = `Bạn đã qua luật 40% Best Day nhưng phần rút ròng ${formatUsd(netReceived)} vẫn thấp hơn mức tối thiểu ($2.000,01, tức trên 50% Daily DD).`;
    } else if (bufferAfterPayout <= 0) {
      eligibilityStatus = "Cảnh báo cháy tài khoản khi rút 100%";
      recommendedPayoutNet = netReceived;
      simNote = `Nếu rút sạch ${formatUsd(grossRequested)}, Balance sẽ rơi đúng về Loss Level ${formatUsd(floorAfterPayout)}. Lớp đệm về $0 nên tài khoản cháy ngay. Hãy chừa lại 2% đến 3%.`;
    } else {
      eligibilityStatus = "Đủ điều kiện & an toàn";
      recommendedPayoutNet = netReceived;
      simNote = `Rút ${formatUsd(grossRequested)} sẽ cho thực nhận ${formatUsd(netReceived)} ở mức chia ${model.splitPct}%. Balance còn ${formatUsd(balanceAfter)}, sàn đứng ở ${formatUsd(floorAfterPayout)} và đệm an toàn còn ${formatUsd(bufferAfterPayout)}.`;
    }
  } else if (model.id === "e8-pro-100k") {
    const minCycleProfit = model.size * 0.01;
    maxRequestableGross = Math.round(totalCountedProfit * 0.5);
    recommendedPayoutNet = Math.round((maxRequestableGross * model.splitPct) / 100);
    floorAfterPayout = model.size;
    bufferAfterPayout = totalCountedProfit - maxRequestableGross;
    eligibilityStatus =
      totalCountedProfit < minCycleProfit
        ? `Cần tối thiểu 1% lãi (${formatUsd(minCycleProfit)})`
        : "Đủ điều kiện rút hằng ngày (50/50)";
    simNote = `${forfeitedUsd > 0 ? `Phần vượt trần 2%/ngày (${formatUsd(forfeitedUsd)}) sẽ bị cắt lúc 00:00 giờ server. ` : ""}Bạn được rút 50% (${formatUsd(maxRequestableGross)}) ở mức chia mô phỏng ${model.splitPct}%, và giữ lại 50% (${formatUsd(bufferAfterPayout)}) làm đệm trên sàn khóa $100.000.`;
  } else {
    const minNet = 100;
    const grossRequested = Math.round(totalCountedProfit * scenario.withdrawRatio);
    const netReceived = Math.round((grossRequested * model.splitPct) / 100);
    floorAfterPayout = 48000;
    const balanceAfter = model.size + totalCountedProfit - grossRequested;
    bufferAfterPayout = balanceAfter - floorAfterPayout;
    eligibilityStatus =
      netReceived >= minNet ? "Đủ điều kiện rút (không Buffer)" : "Chưa đạt tối thiểu $100 net";
    recommendedPayoutNet = netReceived >= minNet ? netReceived : 0;
    simNote = `Sàn Static 4% ($48.000) đứng yên kể cả sau khi bạn rút tiền. Khi rút ${scenario.withdrawRatio === 1 ? "100%" : `${Math.round(scenario.withdrawRatio * 100)}%`} lãi (${formatUsd(grossRequested)}, thực nhận ${formatUsd(netReceived)} ở mức chia ${model.splitPct}%), bạn vẫn giữ nguyên đệm $2.000 gốc.`;
  }

  return (
        <ArticleCard variant="blue" className="space-y-5 my-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                Bộ mô phỏng Payout, Best Day, Buffer
              </div>
              <h4 className="font-serif text-lg font-semibold text-foreground mt-1">
                {model.label}
              </h4>
            </div>
            <Badge variant="info" size="sm" className="font-mono">
              {model.ruleTag}
            </Badge>
          </div>

          <div className="space-y-3">
            <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              1. Chọn dòng tài khoản
            </div>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(SIM_MODELS) as SimModelId[]).map((id) => (
                <Button
                  key={id}
                  size="xs"
                  variant={simModel === id ? "default" : "outline"}
                  onClick={() => setSimModel(id)}
                >
                  {SIM_MODELS[id].label}
                </Button>
              ))}
            </div>

            <div className="text-xs font-mono uppercase tracking-wider text-muted-foreground pt-1">
              2. Chọn kịch bản 3 phiên (Performance)
            </div>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(SIM_SCENARIOS) as SimScenarioId[]).map((id) => (
                <Button
                  key={id}
                  size="xs"
                  variant={simScenario === id ? "default" : "outline"}
                  onClick={() => setSimScenario(id)}
                >
                  {SIM_SCENARIOS[id].label}
                </Button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-1">
            <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
              <div className="text-[11px] font-mono text-muted-foreground">Lãi 3 phiên (sau Cap)</div>
              <div className="font-mono text-base sm:text-lg font-bold text-foreground mt-1 tabular-nums">
                {formatUsd(totalCountedProfit)}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
              <div className="text-[11px] font-mono text-muted-foreground">Tỷ trọng Best Day</div>
              <div className="font-mono text-base sm:text-lg font-bold text-primary mt-1 tabular-nums">
                {bestDaySharePct.toFixed(1)}%
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
              <div className="text-[11px] font-mono text-muted-foreground">Lãi vượt Cap</div>
              <div className="font-mono text-base sm:text-lg font-bold text-warn mt-1 tabular-nums">
                {forfeitedUsd > 0 ? formatUsd(forfeitedUsd) : "$0"}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
              <div className="text-[11px] font-mono text-muted-foreground">Thực nhận (Net)</div>
              <div className="font-mono text-base sm:text-lg font-bold text-bull mt-1 tabular-nums">
                {formatUsd(recommendedPayoutNet)}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
              <div className="text-[11px] font-mono text-muted-foreground">Sàn Loss sau rút</div>
              <div className="font-mono text-base sm:text-lg font-bold text-foreground mt-1 tabular-nums">
                {formatUsd(floorAfterPayout)}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background/60 p-2.5 sm:p-3">
              <div className="text-[11px] font-mono text-muted-foreground">Đệm còn lại</div>
              <div className="font-mono text-base sm:text-lg font-bold text-primary mt-1 tabular-nums">
                {formatUsd(bufferAfterPayout)}
              </div>
            </div>
          </div>

          <ArticleCallout
            variant={bufferAfterPayout <= 0 && model.id === "e8-one-100k" ? "danger" : "info"}
            title={`Kết quả: ${eligibilityStatus}`}
            icon={ShieldCheckIcon}
          >
            {simNote}
          </ArticleCallout>
        </ArticleCard>
  );
}

export function E8MarketsChecklistCard() {
  return (
        <ArticleCard className="p-4 sm:p-5 space-y-3 my-4">
          <div className="flex items-center gap-2 font-serif font-semibold text-foreground">
            <TrendingUpIcon className="h-4 w-4 text-primary shrink-0" />
            <span>Checklist 5 bước trước khi mua E8 Markets</span>
          </div>
          <ArticleList ordered spacing="tight">
            <li>Hoàn tất KYC E8X để mở MT5, kiểm tra trần $200.000 (E8 One) và trạng thái Futures.</li>
            <li>Đặt ngưỡng dừng ngày thấp hơn Daily DD ít nhất 20% để chừa trượt giá.</li>
            <li>Chụp Loss Level lúc 05:00 sáng VN (mùa hè 04:00) để đối chất khi lệch số.</li>
            <li>Không rút 100% lãi trên E8 One; chừa đệm tối thiểu 2% đến 3%.</li>
            <li>Đảm bảo email E8X trùng Rise hoặc WorkMarket, và đóng ít nhất 1 lệnh mỗi 60 ngày (Futures là 7 ngày).</li>
          </ArticleList>
        </ArticleCard>
  );
}
