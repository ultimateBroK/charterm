"use client";

import React, { useState } from "react";
import {
  CoinsIcon,
  BuildingIcon,
  TrendingDownIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { EvilBarChart } from "@/components/evilcharts/charts/recharts-bar-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";

type EngineMetric = {
  [key: string]: unknown;
  engine: string;
  shortName: string;
  goldenEra: number; // 2015-2019 (Thang 100)
  crisisEra: number; // 2020-2026
  flaw: string;
};

const ENGINES_DATA: EngineMetric[] = [
  {
    engine: "1. FDI Nhân Công Giá Rẻ",
    shortName: "FDI Giá Rẻ",
    goldenEra: 88,
    crisisEra: 32,
    flaw: "Lương tối thiểu tăng, cạn kiệt lao động giá rẻ, dịch chuyển chuỗi cung ứng sang Ấn Độ/Indonesia.",
  },
  {
    engine: "2. Xuất Khẩu Thô & Lắp Ráp",
    shortName: "Xuất Khẩu",
    goldenEra: 92,
    crisisEra: 45,
    flaw: "Cây gậy thuế quan của chính quyền Trump, sức ép phân tách chuỗi cung ứng tách khỏi Trung Quốc.",
  },
  {
    engine: "3. Kiều Hối Hải Ngoại",
    shortName: "Kiều Hối",
    goldenEra: 82,
    crisisEra: 38,
    flaw: "Kinh tế toàn cầu giảm tốc, thế hệ kiều bào F2-F3 đứt gãy sợi dây liên kết với quê hương.",
  },
  {
    engine: "4. Bơm Tín Dụng & BĐS",
    shortName: "Tín Dụng BĐS",
    goldenEra: 95,
    crisisEra: 18,
    flaw: "Đóng băng thanh khoản, trái phiếu rác lãi suất 20-30% (SCB, VTP, Tân Hoàng Minh) đe dọa bank run.",
  },
];

const ENGINES_CONFIG = {
  goldenEra: {
    label: "Tăng Trưởng Nóng (2015-19)",
    color: "#10b981",
  },
  crisisEra: {
    label: "Đứt Gãy & Cạn Kiệt (2020-26)",
    color: "#f43f5e",
  },
} satisfies ChartConfig;

const RESTRUCTURE_OBJECTIVES = [
  {
    num: "1",
    title: "Tái Cấu Trúc Nợ & Thanh Lý Tài Sản",
    action: "Gộp bảng cân đối kế toán liên tỉnh: Lấy 'đất vàng' tỉnh khỏe (A) để bán gán nợ xấu cho tỉnh cận kề vỡ nợ (B).",
    essence: "Nghiệp vụ tài chính cấp vùng để tránh nguy cơ vỡ nợ công khai và dọn sạch nợ xấu hệ thống.",
  },
  {
    num: "2",
    title: "Tạo Sân Chơi Siêu Địa Phương",
    action: "Quy hoạch vùng liên tỉnh (hàng chục ngàn hecta) với một 'Siêu Bí thư' toàn quyền quyết định nhanh chóng.",
    essence: "Đáp ứng yêu cầu phê duyệt siêu tốc cho các đại bàng công nghệ và các dự án tỷ đô từ Mỹ/EU.",
  },
  {
    num: "3",
    title: "Siết Tuyệt Đối Mọi Nguồn Thu Thuế",
    action: "Loại bỏ cấp trung gian, hóa đơn điện tử kết nối thuế theo thời gian thực, truy quét hộ kinh doanh nhỏ lẻ.",
    essence: "Ngăn chặn 'sứ quân' địa phương giữ lại tiền; gom từng đồng thuế tươi về trực tiếp Trung ương.",
  },
];

export function EvilFourEnginesChart() {
  const [activeTab, setActiveTab] = useState<"engines" | "restructure">("engines");

  return (
    <div className="my-6 rounded-2xl border border-amber-500/30 bg-card/95 p-4 sm:p-6 shadow-xl backdrop-blur-md">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/50 pb-4 mb-4">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-xl bg-amber-500/20 text-amber-500">
            <CoinsIcon className="size-5" />
          </div>
          <div>
            <h4 className="text-sm sm:text-base font-bold text-foreground font-mono">
              Khảo Cứu Sức Khỏe 4 Động Cơ Kinh Tế &amp; Cơ Chế Tái Cấu Trúc Nợ
            </h4>
            <p className="text-xs text-muted-foreground">
              Nguyên nhân cốt tử của cuộc đại phẫu: Cỗ máy kinh tế cạn kiệt nhiên liệu và quả bom nợ rình rập
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 self-start sm:self-auto px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-[11px] font-mono text-amber-600 dark:text-amber-400 font-semibold">
          <span className="size-1.5 rounded-full bg-amber-500" />
          <span>PHÂN TÍCH TÀI CHÍNH • ĐỘNG CƠ KINH TẾ</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-4">
        <button
          type="button"
          onClick={() => setActiveTab("engines")}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold font-mono transition-all cursor-pointer",
            activeTab === "engines"
              ? "bg-amber-600 text-white shadow-md shadow-amber-600/20"
              : "bg-muted/60 text-muted-foreground hover:text-foreground hover:bg-muted"
          )}
        >
          <TrendingDownIcon className="size-3.5" />
          <span>1. So Sánh Sức Khỏe 4 Động Cơ (2015-2019 vs 2020-2026)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("restructure")}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold font-mono transition-all cursor-pointer",
            activeTab === "restructure"
              ? "bg-amber-600 text-white shadow-md shadow-amber-600/20"
              : "bg-muted/60 text-muted-foreground hover:text-foreground hover:bg-muted"
          )}
        >
          <BuildingIcon className="size-3.5" />
          <span>2. 3 Mục Tiêu Tái Cấu Trúc &amp; Thanh Lý Nợ</span>
        </button>
      </div>

      {activeTab === "engines" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-center">
              <div className="text-xl font-black text-rose-600 dark:text-rose-400">-81%</div>
              <div className="text-[11px] font-bold text-foreground">Bất Động Sản &amp; Tín Dụng</div>
              <div className="text-[10px] text-muted-foreground">Núi trái phiếu rác 20-30%</div>
            </div>
            <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 text-center">
              <div className="text-xl font-black text-amber-600 dark:text-amber-400">-64%</div>
              <div className="text-[11px] font-bold text-foreground">FDI Nhân Công Giá Rẻ</div>
              <div className="text-[10px] text-muted-foreground">Hết dư địa lao động rẻ</div>
            </div>
            <div className="p-3 rounded-xl border border-blue-500/30 bg-blue-500/10 text-center">
              <div className="text-xl font-black text-blue-600 dark:text-blue-400">-54%</div>
              <div className="text-[11px] font-bold text-foreground">Kiều Hối Ngoại Tệ</div>
              <div className="text-[10px] text-muted-foreground">Đứt gãy liên kết F2-F3</div>
            </div>
            <div className="p-3 rounded-xl border border-purple-500/30 bg-purple-500/10 text-center">
              <div className="text-xl font-black text-purple-600 dark:text-purple-400">-51%</div>
              <div className="text-[11px] font-bold text-foreground">Xuất Khẩu Thô</div>
              <div className="text-[10px] text-muted-foreground">Rủi ro thuế quan Trump</div>
            </div>
          </div>

          <div className="h-[280px] w-full pt-1">
            <EvilBarChart
              data={ENGINES_DATA}
              config={ENGINES_CONFIG}
              className="h-[280px] w-full"
            >
              <EvilBarChart.Grid />
              <EvilBarChart.XAxis dataKey="shortName" />
              <EvilBarChart.YAxis domain={[0, 100]} />
              <EvilBarChart.Legend isClickable />
              <EvilBarChart.Tooltip />
              <EvilBarChart.Bar
                dataKey="goldenEra"
                variant="gradient"
                radius={4}
                isClickable
              />
              <EvilBarChart.Bar
                dataKey="crisisEra"
                variant="gradient"
                radius={4}
                isClickable
              />
            </EvilBarChart>
          </div>
        </div>
      ) : (
        /* Restructure Objectives */
        <div className="space-y-3 font-mono text-xs">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {RESTRUCTURE_OBJECTIVES.map((item) => (
              <div
                key={item.num}
                className="p-4 rounded-xl border border-border/60 bg-muted/20 space-y-2 flex flex-col justify-between"
              >
                <div>
                  <div className="size-6 rounded-lg bg-amber-500/20 text-amber-500 flex items-center justify-center font-bold text-xs mb-2">
                    {item.num}
                  </div>
                  <div className="font-bold text-sm text-foreground mb-1.5">
                    {item.title}
                  </div>
                  <p className="text-muted-foreground text-[11.5px] leading-relaxed mb-3">
                    {item.action}
                  </p>
                </div>
                <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-900 dark:text-amber-300 text-[11px] leading-relaxed">
                  💡 <strong>Bản chất:</strong> {item.essence}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Footer Info */}
      <div className="mt-4 pt-3 border-t border-border/40 text-[11px] font-mono text-muted-foreground flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
        <span>Động cơ BĐS vốn chiếm 70% tài sản thế chấp hệ thống bank đang tê liệt</span>
        <span className="text-amber-600 dark:text-amber-400 font-bold">Mục tiêu: Đưa FDI &amp; Công nghệ thế chỗ</span>
      </div>
    </div>
  );
}
