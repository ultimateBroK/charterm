"use client";

import React, { useState } from "react";
import {
  LayersIcon,
  FlameIcon,
  LandmarkIcon,
  RotateCcwIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { EvilBarChart } from "@/components/evilcharts/charts/recharts-bar-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";

type HistoricalCase = {
  [key: string]: unknown;
  country: string;
  year: string;
  peopleDefiance: number; // Dân ngừng sợ (0 - 100)
  militaryDefection: number; // Súng ngừng tin (0 - 100)
  sponsorAbandon: number; // Bảo trợ buông tay (0 - 100)
  outcome: string;
};

const HISTORICAL_CASES: HistoricalCase[] = [
  {
    country: "Romania (1989)",
    year: "1989",
    peopleDefiance: 95,
    militaryDefection: 98,
    sponsorAbandon: 90,
    outcome: "Quân đội quay súng sang phe nhân dân, Ceaușescu bị xử bắn sau vài ngày.",
  },
  {
    country: "Đông Âu (1989)",
    year: "1989",
    peopleDefiance: 90,
    militaryDefection: 75,
    sponsorAbandon: 100,
    outcome: "Gorbachev tuyên bố không can thiệp, toàn bộ khối sụp đổ như domino.",
  },
  {
    country: "VNCH (1975)",
    year: "1975",
    peopleDefiance: 60,
    militaryDefection: 90,
    sponsorAbandon: 95,
    outcome: "Mỹ cắt viện trợ, tướng lĩnh tháo chạy đào ngũ, 'Tháng Ba gãy súng'.",
  },
  {
    country: "Iran (1979)",
    year: "1979",
    peopleDefiance: 95,
    militaryDefection: 80,
    sponsorAbandon: 85,
    outcome: "Mỹ rút bảo trợ, biểu tình rầm rộ toàn quốc, chế độ quân chủ cáo chung.",
  },
];

const REGIME_CONFIG = {
  peopleDefiance: {
    label: "Dân Ngừng Sợ",
    color: "#f43f5e",
  },
  militaryDefection: {
    label: "Súng Ngừng Tin",
    color: "#f59e0b",
  },
  sponsorAbandon: {
    label: "Cường Quốc Buông Tay",
    color: "#3b82f6",
  },
} satisfies ChartConfig;

export function EvilRegimeCollapseChart() {
  const [activeTab, setActiveTab] = useState<"simulator" | "history">("simulator");

  // Simulator Sliders (0 - 100)
  const [economicPain, setEconomicPain] = useState<number>(75); // Bụng đói & lạm phát
  const [treasuryHealth, setTreasuryHealth] = useState<number>(35); // Khả năng trả lương quân đội
  const [sponsorSupport, setSponsorSupport] = useState<number>(40); // Mức độ bảo trợ quốc tế

  // Derived Indices
  const peopleFearLoss = Math.min(100, Math.round(economicPain * 1.15)); // Dân ngừng sợ
  const gunDisloyalty = Math.min(100, Math.round((100 - treasuryHealth) * 0.9 + economicPain * 0.2)); // Súng ngừng tin
  const abandonFactor = Math.min(100, 100 - sponsorSupport); // Bảo trợ buông tay

  // Overall Regime Fragility Index (0 - 100)
  const regimeFragility = Math.min(
    100,
    Math.round((peopleFearLoss * 0.35 + gunDisloyalty * 0.45 + abandonFactor * 0.2))
  );

  return (
    <div className="my-6 rounded-2xl border border-rose-500/30 bg-card/95 p-4 sm:p-6 shadow-xl backdrop-blur-md">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/50 pb-4 mb-4">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-xl bg-rose-500/20 text-rose-500">
            <LayersIcon className="size-5" />
          </div>
          <div>
            <h4 className="text-sm sm:text-base font-bold text-foreground font-mono">
              Mô Hình Động Lực Học: 3 Trụ Cột Sụp Đổ Của Chế Độ Độc Tài
            </h4>
            <p className="text-xs text-muted-foreground">
              Dân Ngừng Sợ (Bụng đói) → Súng Ngừng Tin (Hết ngân khố) → Cường Quốc Buông Tay
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 self-start sm:self-auto px-2.5 py-1 rounded-full bg-rose-500/10 border border-rose-500/30 text-[11px] font-mono text-rose-600 dark:text-rose-400 font-semibold">
          <span className="size-1.5 rounded-full bg-rose-500" />
          <span>XÃ HỘI HỌC CHÍNH TRỊ • ĐỘNG LỰC HỌC</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-4">
        <button
          type="button"
          onClick={() => setActiveTab("simulator")}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold font-mono transition-all cursor-pointer",
            activeTab === "simulator"
              ? "bg-rose-600 text-white shadow-md shadow-rose-600/20"
              : "bg-muted/60 text-muted-foreground hover:text-foreground hover:bg-muted"
          )}
        >
          <FlameIcon className="size-3.5" />
          <span>1. Mô Phỏng 3 Chân Kiềng (Interactive Simulator)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("history")}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold font-mono transition-all cursor-pointer",
            activeTab === "history"
              ? "bg-rose-600 text-white shadow-md shadow-rose-600/20"
              : "bg-muted/60 text-muted-foreground hover:text-foreground hover:bg-muted"
          )}
        >
          <LandmarkIcon className="size-3.5" />
          <span>2. Đối Soát Lịch Sử (Romania, Đông Âu, VNCH, Iran)</span>
        </button>
      </div>

      {activeTab === "simulator" ? (
        <div className="space-y-4">
          <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/10 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div>
              <div className="text-xs font-mono font-semibold text-rose-300 uppercase">
                Chỉ Số Nguy Cơ Sụp Đổ Toàn Diện (Fragility Index)
              </div>
              <div className="text-2xl sm:text-3xl font-black font-mono text-rose-500 mt-0.5">
                {regimeFragility}%
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setEconomicPain(75);
                setTreasuryHealth(35);
                setSponsorSupport(40);
              }}
              className="text-[11px] font-mono flex items-center gap-1 px-2.5 py-1 rounded bg-background/80 hover:bg-background border text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <RotateCcwIcon className="size-3" /> Mặc định
            </button>
          </div>

          {/* Sliders Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 font-mono text-xs">
            <div className="p-3.5 rounded-xl border border-border/60 bg-muted/20 space-y-2">
              <div className="flex justify-between font-bold text-foreground">
                <span>1. Khủng Hoảng Kinh Tế:</span>
                <span className="text-rose-500">{economicPain}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={economicPain}
                onChange={(e) => setEconomicPain(Number(e.target.value))}
                className="w-full accent-rose-500"
              />
              <div className="text-[11px] text-muted-foreground">
                → Mức độ Dân Ngừng Sợ: <strong className="text-foreground">{peopleFearLoss}%</strong>
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-border/60 bg-muted/20 space-y-2">
              <div className="flex justify-between font-bold text-foreground">
                <span>2. Ngân Khố Trả Lương:</span>
                <span className="text-amber-500">{treasuryHealth}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={treasuryHealth}
                onChange={(e) => setTreasuryHealth(Number(e.target.value))}
                className="w-full accent-amber-500"
              />
              <div className="text-[11px] text-muted-foreground">
                → Mức độ Súng Ngừng Tin: <strong className="text-foreground">{gunDisloyalty}%</strong>
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-border/60 bg-muted/20 space-y-2">
              <div className="flex justify-between font-bold text-foreground">
                <span>3. Bảo Trợ Ngoại Giao:</span>
                <span className="text-blue-500">{sponsorSupport}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={sponsorSupport}
                onChange={(e) => setSponsorSupport(Number(e.target.value))}
                className="w-full accent-blue-500"
              />
              <div className="text-[11px] text-muted-foreground">
                → Tỷ lệ Cường Quốc Buông Tay: <strong className="text-foreground">{abandonFactor}%</strong>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* History Comparison Chart */
        <div className="space-y-4">
          <div className="h-[280px] w-full pt-1">
            <EvilBarChart
              data={HISTORICAL_CASES}
              config={REGIME_CONFIG}
              className="h-[280px] w-full"
            >
              <EvilBarChart.Grid />
              <EvilBarChart.XAxis dataKey="country" />
              <EvilBarChart.YAxis domain={[0, 100]} />
              <EvilBarChart.Legend isClickable />
              <EvilBarChart.Tooltip />
              <EvilBarChart.Bar
                dataKey="peopleDefiance"
                variant="gradient"
                radius={4}
                isClickable
              />
              <EvilBarChart.Bar
                dataKey="militaryDefection"
                variant="gradient"
                radius={4}
                isClickable
              />
              <EvilBarChart.Bar
                dataKey="sponsorAbandon"
                variant="gradient"
                radius={4}
                isClickable
              />
            </EvilBarChart>
          </div>
        </div>
      )}

      {/* Analytical Footnote */}
      <div className="mt-4 pt-3 border-t border-border/40 text-[11px] text-muted-foreground flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 font-mono">
        <span>Quy luật Lưỡng nan: Đàn áp quá mạnh tạo thánh tử đạo; đàn áp yếu dân nổi dậy</span>
        <span className="text-rose-600 dark:text-rose-400 font-bold">Điểm gãy cốt tử: Quân đội đổi phe</span>
      </div>
    </div>
  );
}
