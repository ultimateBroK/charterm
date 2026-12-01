"use client";

import React, { useState } from "react";
import {
  UsersIcon,
  SearchIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/panelui/badge";
import { EvilRadarChart } from "@/components/evilcharts/charts/recharts-radar-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";

type PersonaMetric = {
  [key: string]: unknown;
  subject: string;
  sheep: number;     // Cừu Ngoan
  outlaw: number;    // Phá Luật Ngu Dốt
  predator: number;  // Sói Mặc Vest (Kẻ Săn Mồi Thận Trọng)
};

const PERSONA_RADAR_DATA: PersonaMetric[] = [
  { subject: "Khả Năng Sinh Tồn", sheep: 15, outlaw: 25, predator: 95 },
  { subject: "Tỉnh Táo Phản Biện", sheep: 5, outlaw: 20, predator: 95 },
  { subject: "Dự Trữ Nguồn Lực & Vàng", sheep: 20, outlaw: 15, predator: 90 },
  { subject: "Tuân Thủ Mù Quáng", sheep: 98, outlaw: 5, predator: 35 },
  { subject: "Rủi Ro Bị Triệt Hạ", sheep: 90, outlaw: 95, predator: 15 },
];

const PERSONA_CONFIG = {
  predator: {
    label: "Sói Mặc Vest (Kẻ Săn Mồi)",
    color: "#f59e0b",
  },
  sheep: {
    label: "Cừu Ngoan (99% Đám Đông)",
    color: "#10b981",
  },
  outlaw: {
    label: "Phá Luật Ngu Dốt (Cực Đoan)",
    color: "#f43f5e",
  },
} satisfies ChartConfig;

const CUI_BONO_CASES = [
  {
    policy: "1. Đề xuất cấm xe máy nội đô (Vành Đai 1)",
    sheepView: "“Ủng hộ! Để đường phố văn minh, sạch đẹp như bên Tây!”",
    cuiBono: "Doanh nghiệp sản xuất xe điện độc quyền, liên danh bãi đỗ xe ngầm.",
    cashFlow: "Tiền ngân sách hỗ trợ lãi vay, tiền phạt ANPR chảy vào túi sân sau.",
    whyNow: "Giải cứu bức tường nợ đáo hạn 2026 và tạo cú sốc doanh thu cưỡng bức.",
  },
  {
    policy: "2. Chiến dịch liên tục đổi phôi thẻ CCCD (ADN/Mống mắt)",
    sheepView: "“Chuyển đổi số hiện đại 4.0, tiện lợi tích hợp giấy tờ!”",
    cuiBono: "Công ty sân sau trúng thầu thiết bị đọc sinh trắc học, in phôi thẻ, bảo mật máy chủ.",
    cashFlow: "Chi ngân sách công hàng nghìn tỷ, tiền xử phạt khi quá hạn đổi thẻ.",
    whyNow: "Tạo dòng tiền thanh toán tức thời từ kho bạc nhà nước.",
  },
  {
    policy: "3. Bắt buộc lắp trạm sạc điện tại hầm chung cư / tiêu chuẩn PCCC siêu ngặt",
    sheepView: "“An toàn cháy nổ là trên hết, ủng hộ siết chặt!”",
    cuiBono: "Công ty dịch vụ PCCC liên kết độc quyền, doanh nghiệp cung ứng vật liệu đạt chuẩn.",
    cashFlow: "Phí nghiệm thu PCCC, phí quản lý chung cư đội giá do cư dân gánh.",
    whyNow: "Lấp đầy chỉ tiêu thu thuế và phí dịch vụ khi nguồn thu đất đai đóng băng.",
  },
];

export function EvilPersonaRadarChart() {
  const [activeTab, setActiveTab] = useState<"radar" | "cuibono">("radar");

  return (
    <div className="my-6 rounded-2xl border border-amber-500/30 bg-card/95 p-4 sm:p-6 shadow-xl backdrop-blur-md">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/50 pb-4 mb-4">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-xl bg-amber-500/20 text-amber-500">
            <UsersIcon className="size-5" />
          </div>
          <div>
            <h4 className="text-sm sm:text-base font-bold text-foreground font-mono">
              Ma Trận 3 Kiểu Nhân Vật &amp; Tư Duy &apos;Cui Bono?&apos; (Ai Thực Sự Hưởng Lợi?)
            </h4>
            <p className="text-xs text-muted-foreground">
              So sánh chiến lược sinh tồn: Cừu Ngoan vs Phá Luật vs Sói Mặc Vest (Kẻ Săn Mồi Thận Trọng)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 self-start sm:self-auto px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-[11px] font-mono text-amber-600 dark:text-amber-400 font-semibold">
          <span className="size-1.5 rounded-full bg-amber-500" />
          <span>CHIẾN LƯỢC CÁ NHÂN • CUI BONO</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-4">
        <button
          type="button"
          onClick={() => setActiveTab("radar")}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold font-mono transition-all cursor-pointer",
            activeTab === "radar"
              ? "bg-amber-600 text-white shadow-md shadow-amber-600/20"
              : "bg-muted/60 text-muted-foreground hover:text-foreground hover:bg-muted"
          )}
        >
          <UsersIcon className="size-3.5" />
          <span>1. Radar 3 Kiểu Nhân Vật (Khả Năng Sinh Tồn)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("cuibono")}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold font-mono transition-all cursor-pointer",
            activeTab === "cuibono"
              ? "bg-amber-600 text-white shadow-md shadow-amber-600/20"
              : "bg-muted/60 text-muted-foreground hover:text-foreground hover:bg-muted"
          )}
        >
          <SearchIcon className="size-3.5" />
          <span>2. Ứng Dụng Bộ Lọc &apos;Cui Bono?&apos; Vào Thực Tế</span>
        </button>
      </div>

      {activeTab === "radar" ? (
        <div className="space-y-4">
          <div className="h-[320px] w-full">
            <EvilRadarChart
              data={PERSONA_RADAR_DATA}
              config={PERSONA_CONFIG}
              className="h-[320px] w-full"
            >
              <EvilRadarChart.PolarGrid />
              <EvilRadarChart.PolarAngleAxis dataKey="subject" />
              <EvilRadarChart.PolarRadiusAxis domain={[0, 100]} />
              <EvilRadarChart.Legend isClickable />
              <EvilRadarChart.Tooltip />
              <EvilRadarChart.Radar
                dataKey="predator"
                variant="filled"
                isClickable
              />
              <EvilRadarChart.Radar
                dataKey="sheep"
                variant="filled"
                isClickable
              />
              <EvilRadarChart.Radar
                dataKey="outlaw"
                variant="filled"
                isClickable
              />
            </EvilRadarChart>
          </div>
        </div>
      ) : (
        /* Cui Bono Table */
        <div className="space-y-3 font-mono text-xs">
          <div className="grid grid-cols-1 gap-3">
            {CUI_BONO_CASES.map((item, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl border border-border/60 bg-muted/20 space-y-2.5"
              >
                <div className="font-bold text-sm text-foreground flex items-center justify-between gap-2 border-b border-border/40 pb-2">
                  <span>{item.policy}</span>
                  <Badge variant="outline" className="text-[10px] text-amber-500 border-amber-500/30 shrink-0">
                    Bản chất dòng tiền
                  </Badge>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[11.5px]">
                  <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-900 dark:text-emerald-300">
                    <strong>🐑 Góc nhìn Cừu Ngoan:</strong>
                    <div className="mt-1 italic">{item.sheepView}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-900 dark:text-rose-300">
                    <strong>🐺 Kẻ Thực Sự Hưởng Lợi:</strong>
                    <div className="mt-1">{item.cuiBono}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-900 dark:text-amber-300">
                    <strong>⏱️ Tại Sao Lại Là Lúc Này?</strong>
                    <div className="mt-1">{item.whyNow}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Footer Rule */}
      <div className="mt-4 pt-3 border-t border-border/40 text-[11px] font-mono text-muted-foreground flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
        <span>Quy tắc Vàng: Khi một chính sách &apos;vì cộng đồng&apos; ra đời, hãy luôn hỏi: Ai thu tiền phạt?</span>
        <span className="text-amber-600 dark:text-amber-400 font-bold">Cui bono? Is fecit cui prodest</span>
      </div>
    </div>
  );
}
