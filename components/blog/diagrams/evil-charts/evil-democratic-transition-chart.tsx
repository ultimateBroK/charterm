"use client";

import { useState } from "react";
import {
  CompassIcon,
  ActivityIcon,
  ShieldCheckIcon,
} from "lucide-react";
import { Alert, type AlertTone } from "@/components/panelui/alert";
import { Card } from "@/components/panelui/card";
import { Tabs } from "@/components/panelui/tabs";
import { EvilRadarChart } from "@/components/evilcharts/charts/recharts-radar-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";
import { BlogChartFrame } from "../blog-chart-frame";

type TransitionMetric = {
  [key: string]: unknown;
  factor: string;
  spain1975: number;
  korea1987: number;
  syria2011: number;
};

const TRANSITION_RADAR_DATA: TransitionMetric[] = [
  { factor: "Tầng Lớp Trung Lưu", spain1975: 85, korea1987: 90, syria2011: 25 },
  { factor: "Rạn Nứt Nội Bộ", spain1975: 95, korea1987: 85, syria2011: 15 },
  { factor: "Quân Đội Trung Lập", spain1975: 90, korea1987: 80, syria2011: 10 },
  { factor: "Xã Hội Dân Sự", spain1975: 75, korea1987: 95, syria2011: 30 },
  { factor: "Áp Lực Quốc Tế", spain1975: 95, korea1987: 85, syria2011: 20 },
];

const TRANSITION_CONFIG = {
  spain1975: {
    label: "Tây Ban Nha 1975 (Thành công)",
    color: "var(--success)",
  },
  korea1987: {
    label: "Hàn Quốc 1987 (Thành công)",
    color: "var(--info)",
  },
  syria2011: {
    label: "Syria 2011 (Thất bại / Nội chiến)",
    color: "var(--destructive)",
  },
} satisfies ChartConfig;

const VACUUM_SCENARIOS: {
  title: string;
  desc: string;
  risk: string;
  tone: AlertTone;
}[] = [
  {
    title: "1. Nội Chiến Đẫm Máu (Civil War)",
    desc: "Các phe phái quân sự, sắc tộc, tôn giáo lao vào tranh giành cái xác của chế độ cũ. Bài học nhãn tiền từ Syria, Libya.",
    risk: "Cực kỳ cao khi thiếu xã hội dân sự và quân đội bị chia rẽ phe phái.",
    tone: "destructive",
  },
  {
    title: "2. Bạo Chúa Mới / Vòng Lặp Trật Tự (New Tyrant)",
    desc: "Một vị tướng từ chế độ cũ bước ra, dùng bàn tay sắt 'khôi phục trật tự' khi đám đông kiệt quệ vì hỗn loạn. Vòng lặp bạo quyền tái sinh.",
    risk: "Phổ biến nhất khi dân chúng vẫn mang tâm lý thèm khát 'Người cầm đèn'.",
    tone: "warning",
  },
  {
    title: "3. Hạ Cánh Mềm & Dân Chủ Hóa (Pacted Transition)",
    desc: "Phe cải cách trong chế độ bắt tay với phe đối lập ôn hòa, tổ chức bầu cử tự do và bảo đảm an toàn cho các bên tham gia.",
    risk: "Chỉ xảy ra khi tầng lớp trung lưu lớn mạnh và quân đội giữ vị thế trung lập.",
    tone: "success",
  },
];

export function EvilDemocraticTransitionChart() {
  const [activeTab, setActiveTab] = useState<"radar" | "vacuum">("radar");

  return (
    <BlogChartFrame
      tone="info"
      icon={CompassIcon}
      title="Điều Kiện Chuyển Đổi Dân Chủ & Nghịch Lý 'Chân Không Quyền Lực'"
      description="So sánh 5 điều kiện tiên quyết: Tây Ban Nha 1975, Hàn Quốc 1987 vs Thất bại Syria 2011"
      badge="CHUYỂN ĐỔI THỂ CHẾ • HỌC THUYẾT LINZ"
      footer={
        <>
          <span>Sự sụp đổ của một bạo chúa chỉ là 10% chặng đường; 90% còn lại là xây dựng luật chơi mới</span>
          <span className="text-info font-semibold">Quy luật chuyển tiếp Juan Linz</span>
        </>
      }
    >
      <Tabs
        variant="segmented"
        value={activeTab}
        onValueChange={(next) => {
          if (next) setActiveTab(next as "radar" | "vacuum");
        }}
      >
        <Tabs.List aria-label="Chế độ phân tích chuyển đổi dân chủ">
          <Tabs.Trigger value="radar" className="text-xs font-mono">
            <ActivityIcon className="size-3.5" />
            <span>1. Radar Đối Soát 5 Điều Kiện Chuyển Đổi</span>
          </Tabs.Trigger>
          <Tabs.Trigger value="vacuum" className="text-xs font-mono">
            <ShieldCheckIcon className="size-3.5" />
            <span>2. 3 Kịch Bản Sau Sụp Đổ</span>
          </Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content value="radar" className="pt-1">
          <div className="h-[320px] w-full">
            <EvilRadarChart
              data={TRANSITION_RADAR_DATA}
              config={TRANSITION_CONFIG}
              className="h-[320px] w-full"
            >
              <EvilRadarChart.PolarGrid />
              <EvilRadarChart.PolarAngleAxis dataKey="factor" />
              <EvilRadarChart.PolarRadiusAxis domain={[0, 100]} />
              <EvilRadarChart.Legend isClickable />
              <EvilRadarChart.Tooltip />
              <EvilRadarChart.Radar
                dataKey="spain1975"
                variant="filled"
                isClickable
              />
              <EvilRadarChart.Radar
                dataKey="korea1987"
                variant="filled"
                isClickable
              />
              <EvilRadarChart.Radar
                dataKey="syria2011"
                variant="filled"
                isClickable
              />
            </EvilRadarChart>
          </div>
        </Tabs.Content>

        <Tabs.Content value="vacuum" className="pt-1">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {VACUUM_SCENARIOS.map((item) => (
              <Card
                key={item.title}
                size="sm"
                className="p-4 bg-muted/25 border-border-subtle flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="font-semibold text-sm text-foreground font-mono">
                    {item.title}
                  </div>
                  <p className="text-muted-foreground text-xs leading-relaxed">
                    {item.desc}
                  </p>
                </div>
                <Alert tone={item.tone} variant="plain" className="p-2.5">
                  <Alert.Icon />
                  <Alert.Description className="text-[11px] leading-relaxed">
                    <strong>Rủi ro:</strong> {item.risk}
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
