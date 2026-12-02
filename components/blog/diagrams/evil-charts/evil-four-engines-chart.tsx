"use client";

import { useState } from "react";
import {
  CoinsIcon,
  BuildingIcon,
  TrendingDownIcon,
} from "lucide-react";
import { Alert } from "@/components/panelui/alert";
import { Badge } from "@/components/panelui/badge";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { Card } from "@/components/panelui/card";
import { Tabs } from "@/components/panelui/tabs";
import { BlogChartFrame, BlogChartStatCard } from "../blog-chart-frame";

const ENGINES_DATA: BarChartDatum[] = [
  {
    engine: "1. FDI Nhân Công Giá Rẻ",
    shortName: "FDI Giá Rẻ",
    goldenEra: 88,
    crisisEra: 32,
  },
  {
    engine: "2. Xuất Khẩu Thô & Lắp Ráp",
    shortName: "Xuất Khẩu",
    goldenEra: 92,
    crisisEra: 45,
  },
  {
    engine: "3. Kiều Hối Hải Ngoại",
    shortName: "Kiều Hối",
    goldenEra: 82,
    crisisEra: 38,
  },
  {
    engine: "4. Bơm Tín Dụng & BĐS",
    shortName: "Tín Dụng BĐS",
    goldenEra: 95,
    crisisEra: 18,
  },
];

const ENGINES_LABELS: Record<string, string> = {
  goldenEra: "Tăng Trưởng Nóng (2015-19)",
  crisisEra: "Đứt Gãy & Cạn Kiệt (2020-26)",
};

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

          <BarChart
            data={ENGINES_DATA}
            xDataKey="shortName"
            yDomain={[0, 100]}
            height={250}
            cornerRadius={4}
            label="So sánh sức khỏe 4 động cơ kinh tế"
          >
            <BarChart.Grid />
            <BarChart.Bar dataKey="goldenEra" color="success" />
            <BarChart.Bar dataKey="crisisEra" color="destructive" texture="dots" />
            <BarChart.XAxis />
            <BarChart.YAxis format={(v) => `${v}`} />
            <BarChart.Tooltip labels={ENGINES_LABELS} />
            <BarChart.Legend labels={ENGINES_LABELS} />
          </BarChart>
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
