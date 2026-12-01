"use client";

import { useState } from "react";
import {
  CoinsIcon,
  BuildingIcon,
  TrendingDownIcon,
} from "lucide-react";
import { Alert } from "@/components/panelui/alert";
import { Badge } from "@/components/panelui/badge";
import { Card } from "@/components/panelui/card";
import { Tabs } from "@/components/panelui/tabs";
import { EvilBarChart } from "@/components/evilcharts/charts/recharts-bar-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";
import { BlogChartFrame, BlogChartStatCard } from "../blog-chart-frame";

type EngineMetric = {
  [key: string]: unknown;
  engine: string;
  shortName: string;
  goldenEra: number;
  crisisEra: number;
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
    color: "var(--success)",
  },
  crisisEra: {
    label: "Đứt Gãy & Cạn Kiệt (2020-26)",
    color: "var(--destructive)",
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
    <BlogChartFrame
      tone="warning"
      icon={CoinsIcon}
      title="Khảo Cứu Sức Khỏe 4 Động Cơ Kinh Tế & Cơ Chế Tái Cấu Trúc Nợ"
      description="Nguyên nhân cốt tử của cuộc đại phẫu: Cỗ máy kinh tế cạn kiệt nhiên liệu và quả bom nợ rình rập"
      badge="PHÂN TÍCH TÀI CHÍNH • ĐỘNG CƠ KINH TẾ"
      footer={
        <>
          <span>Động cơ BĐS vốn chiếm 70% tài sản thế chấp hệ thống bank đang tê liệt</span>
          <span className="text-warning font-semibold">Mục tiêu: Đưa FDI &amp; Công nghệ thế chỗ</span>
        </>
      }
    >
      <Tabs
        variant="segmented"
        value={activeTab}
        onValueChange={(next) => {
          if (next) setActiveTab(next as "engines" | "restructure");
        }}
      >
        <Tabs.List aria-label="Chế độ xem 4 động cơ kinh tế">
          <Tabs.Trigger value="engines" className="text-xs font-mono">
            <TrendingDownIcon className="size-3.5" />
            <span>1. So Sánh Sức Khỏe 4 Động Cơ</span>
          </Tabs.Trigger>
          <Tabs.Trigger value="restructure" className="text-xs font-mono">
            <BuildingIcon className="size-3.5" />
            <span>2. 3 Mục Tiêu Tái Cấu Trúc Nợ</span>
          </Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content value="engines" className="space-y-4 pt-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <BlogChartStatCard
              tone="destructive"
              label="Bất Động Sản & Tín Dụng"
              value="-81%"
              hint="Núi trái phiếu rác 20-30%"
            />
            <BlogChartStatCard
              tone="warning"
              label="FDI Nhân Công Giá Rẻ"
              value="-64%"
              hint="Hết dư địa lao động rẻ"
            />
            <BlogChartStatCard
              tone="info"
              label="Kiều Hối Ngoại Tệ"
              value="-54%"
              hint="Đứt gãy liên kết F2-F3"
            />
            <BlogChartStatCard
              tone="primary"
              label="Xuất Khẩu Thô"
              value="-51%"
              hint="Rủi ro thuế quan Trump"
            />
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
        </Tabs.Content>

        <Tabs.Content value="restructure" className="pt-1">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {RESTRUCTURE_OBJECTIVES.map((item) => (
              <Card
                key={item.num}
                size="sm"
                className="p-4 bg-muted/25 border-border-subtle flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <Badge variant="warning" size="sm" className="font-mono">
                    Mục tiêu 0{item.num}
                  </Badge>
                  <div className="font-semibold text-sm text-foreground font-mono">
                    {item.title}
                  </div>
                  <p className="text-muted-foreground text-xs leading-relaxed">
                    {item.action}
                  </p>
                </div>
                <Alert tone="warning" variant="plain" className="p-2.5">
                  <Alert.Icon />
                  <Alert.Description className="text-[11px] leading-relaxed">
                    <strong>Bản chất:</strong> {item.essence}
                  </Alert.Description>
                </Alert>
              </Card>
            ))}
          </div>
        </Tabs.Content>
      </Tabs>
    </BlogChartFrame>
  );
}
