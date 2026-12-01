"use client";

import { useState } from "react";
import { UsersIcon, SearchIcon } from "lucide-react";
import { Badge } from "@/components/panelui/badge";
import { Card } from "@/components/panelui/card";
import { Tabs } from "@/components/panelui/tabs";
import { EvilRadarChart } from "@/components/evilcharts/charts/recharts-radar-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";
import { BlogChartFrame } from "../blog-chart-frame";

type PersonaMetric = {
  [key: string]: unknown;
  subject: string;
  sheep: number;
  outlaw: number;
  predator: number;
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
    color: "var(--warning)",
  },
  sheep: {
    label: "Cừu Ngoan (99% Đám Đông)",
    color: "var(--success)",
  },
  outlaw: {
    label: "Phá Luật Ngu Dốt (Cực Đoan)",
    color: "var(--destructive)",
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
    <BlogChartFrame
      tone="warning"
      icon={UsersIcon}
      title="Ma Trận 3 Kiểu Nhân Vật & Tư Duy 'Cui Bono?' (Ai Thực Sự Hưởng Lợi?)"
      description="So sánh chiến lược sinh tồn: Cừu Ngoan vs Phá Luật vs Sói Mặc Vest (Kẻ Săn Mồi Thận Trọng)"
      badge="CHIẾN LƯỢC CÁ NHÂN • CUI BONO"
      footer={
        <>
          <span>Quy tắc Vàng: Khi một chính sách &apos;vì cộng đồng&apos; ra đời, hãy luôn hỏi: Ai thu tiền phạt?</span>
          <span className="text-warning font-semibold">Cui bono? Is fecit cui prodest</span>
        </>
      }
    >
      <Tabs
        variant="segmented"
        value={activeTab}
        onValueChange={(next) => {
          if (next) setActiveTab(next as "radar" | "cuibono");
        }}
      >
        <Tabs.List aria-label="Chế độ xem ma trận nhân vật">
          <Tabs.Trigger value="radar" className="text-xs font-mono">
            <UsersIcon className="size-3.5" />
            <span>1. Radar 3 Kiểu Nhân Vật</span>
          </Tabs.Trigger>
          <Tabs.Trigger value="cuibono" className="text-xs font-mono">
            <SearchIcon className="size-3.5" />
            <span>2. Bộ Lọc &apos;Cui Bono?&apos; Thực Tế</span>
          </Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content value="radar" className="pt-1">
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
        </Tabs.Content>

        <Tabs.Content value="cuibono" className="pt-1 space-y-3">
          {CUI_BONO_CASES.map((item) => (
            <Card
              key={item.policy}
              size="sm"
              className="p-4 bg-muted/20 border-border-subtle space-y-3"
            >
              <div className="font-semibold text-sm text-foreground font-mono flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-2">
                <span>{item.policy}</span>
                <Badge variant="warning" size="sm" className="font-mono shrink-0">
                  Bản chất dòng tiền
                </Badge>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
                <Card size="sm" className="p-3 border-success/25 bg-success/5">
                  <strong className="text-success font-mono block mb-1">
                    🐑 Góc nhìn Cừu Ngoan:
                  </strong>
                  <div className="italic text-muted-foreground leading-relaxed">
                    {item.sheepView}
                  </div>
                </Card>
                <Card size="sm" className="p-3 border-destructive/25 bg-destructive/5">
                  <strong className="text-destructive font-mono block mb-1">
                    🐺 Kẻ Thực Sự Hưởng Lợi:
                  </strong>
                  <div className="text-muted-foreground leading-relaxed">{item.cuiBono}</div>
                </Card>
                <Card size="sm" className="p-3 border-warning/25 bg-warning/5">
                  <strong className="text-warning font-mono block mb-1">
                    ⏱️ Tại Sao Lại Là Lúc Này?
                  </strong>
                  <div className="text-muted-foreground leading-relaxed">{item.whyNow}</div>
                </Card>
              </div>
            </Card>
          ))}
        </Tabs.Content>
      </Tabs>
    </BlogChartFrame>
  );
}
