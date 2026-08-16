"use client";

import React, { useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Cell,
} from "recharts";
import {
  LayersIcon,
  ShieldAlertIcon,
  FlameIcon,
  UsersIcon,
  LandmarkIcon,
  GlobeIcon,
  RotateCcwIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface HistoricalCase {
  country: string;
  year: string;
  peopleDefiance: number; // Dân ngừng sợ (0 - 100)
  militaryDefection: number; // Súng ngừng tin (0 - 100)
  sponsorAbandon: number; // Bảo trợ buông tay (0 - 100)
  outcome: string;
}

const HISTORICAL_CASES: HistoricalCase[] = [
  {
    country: "Romania (Ceaușescu)",
    year: "1989",
    peopleDefiance: 95,
    militaryDefection: 98,
    sponsorAbandon: 90,
    outcome: "Quân đội quay súng sang phe nhân dân, Ceaușescu bị xử bắn sau vài ngày.",
  },
  {
    country: "Đông Âu (Khối Hiệp ước Warsaw)",
    year: "1989",
    peopleDefiance: 90,
    militaryDefection: 75,
    sponsorAbandon: 100,
    outcome: "Gorbachev tuyên bố không can thiệp, toàn bộ khối sụp đổ như domino.",
  },
  {
    country: "VNCH (Miền Nam)",
    year: "1975",
    peopleDefiance: 60,
    militaryDefection: 90,
    sponsorAbandon: 95,
    outcome: "Mỹ cắt viện trợ, tướng lĩnh tháo chạy đào ngũ, 'Tháng Ba gãy súng'.",
  },
  {
    country: "Iran (Shah Pahlavi)",
    year: "1979",
    peopleDefiance: 95,
    militaryDefection: 80,
    sponsorAbandon: 85,
    outcome: "Mỹ rút bảo trợ, biểu tình rầm rộ toàn quốc, chế độ quân chủ cáo chung.",
  },
];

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
          {/* Fragility Meter */}
          <div className="p-4 rounded-xl border border-rose-500/40 bg-rose-500/10 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div>
              <div className="text-xs text-muted-foreground font-mono">Chỉ Số Rủi Ro Đứt Gãy Hệ Thống</div>
              <div className="text-2xl font-black text-rose-600 dark:text-rose-400 font-mono">
                {regimeFragility}% — {regimeFragility >= 75 ? "🔴 Vùng Nguy Cơ Sụp Đổ Cực Cao" : regimeFragility >= 50 ? "🟡 Vùng Bất Ổn Cấu Trúc" : "🟢 Vùng Kiểm Soát Tạm Thời"}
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
            {/* Slider 1 */}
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
                → Mức độ Dân Ngừng Sợ: <strong className="text-foreground">{peopleFearLoss}%</strong> (Lạm phát, bụng đói vượt ngưỡng giảm đau).
              </div>
            </div>

            {/* Slider 2 */}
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
                → Mức độ Súng Ngừng Tin: <strong className="text-foreground">{gunDisloyalty}%</strong> (Không ai trung thành với lời hứa rỗng).
              </div>
            </div>

            {/* Slider 3 */}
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
                → Tỷ lệ Cường Quốc Buông Tay: <strong className="text-foreground">{abandonFactor}%</strong> (Chi phí bảo trợ vượt lợi ích).
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* History Comparison Chart */
        <div className="space-y-4">
          <div className="h-[280px] w-full pt-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={HISTORICAL_CASES} margin={{ top: 15, right: 15, left: -20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#52525b20" />
                <XAxis
                  dataKey="country"
                  stroke="#a1a1aa"
                  fontSize={11}
                  fontFamily="var(--font-mono)"
                />
                <YAxis
                  stroke="#a1a1aa"
                  fontSize={10}
                  fontFamily="var(--font-mono)"
                  domain={[0, 100]}
                />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload as HistoricalCase;
                      return (
                        <div className="rounded-xl border border-border/80 bg-zinc-950/95 p-3 text-xs shadow-2xl backdrop-blur-md font-mono max-w-xs">
                          <div className="font-bold text-foreground border-b border-border/50 pb-1 mb-2">
                            {data.country} ({data.year})
                          </div>
                          <div className="space-y-1 text-muted-foreground mb-2">
                            <div>Dân Ngừng Sợ: <span className="font-bold text-rose-400">{data.peopleDefiance}%</span></div>
                            <div>Súng Ngừng Tin: <span className="font-bold text-amber-400">{data.militaryDefection}%</span></div>
                            <div>Bảo Trợ Buông Tay: <span className="font-bold text-blue-400">{data.sponsorAbandon}%</span></div>
                          </div>
                          <div className="text-[11px] text-muted-foreground italic border-t border-border/40 pt-1">
                            📌 {data.outcome}
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "8px", fontFamily: "var(--font-mono)" }} />
                <Bar dataKey="peopleDefiance" name="Dân Ngừng Sợ" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                <Bar dataKey="militaryDefection" name="Súng Ngừng Tin" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                <Bar dataKey="sponsorAbandon" name="Cường Quốc Buông Tay" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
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
