"use client";

import { useState } from "react";
import {
  GaugeIcon,
  ZapIcon,
  ActivityIcon,
  FlameIcon,
} from "lucide-react";
import { Alert } from "@/components/panelui/alert";
import { Tabs } from "@/components/panelui/tabs";
import { EvilRadarChart } from "@/components/evilcharts/charts/recharts-radar-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";
import { BlogChartFrame, BlogChartStatCard } from "../blog-chart-frame";

type SystemMetric = {
  [key: string]: unknown;
  attribute: string;
  threeTier: number;
  twoTier: number;
};

const SYSTEM_COMPARISON_DATA: SystemMetric[] = [
  { attribute: "Tốc Độ Truyền Lệnh", threeTier: 25, twoTier: 95 },
  { attribute: "Độ Nhạy Cảm Biến Cơ Sở", threeTier: 30, twoTier: 90 },
  { attribute: "Tập Quyền & Chỉ Huy", threeTier: 40, twoTier: 98 },
  { attribute: "Bộ Đệm Giảm Chấn", threeTier: 85, twoTier: 15 },
  { attribute: "Rủi Ro Sụp Đổ Domino (F1)", threeTier: 20, twoTier: 92 },
];

const SPEED_CONFIG = {
  threeTier: {
    label: "Mô hình 3 Cấp (Cũ)",
    color: "var(--info)",
  },
  twoTier: {
    label: "Mô hình 2 Cấp Siêu Tốc (Mới)",
    color: "var(--destructive)",
  },
} satisfies ChartConfig;

export function EvilAdministrativeSpeedChart() {
  const [activeTab, setActiveTab] = useState<"radar" | "feedback">("radar");

  return (
    <BlogChartFrame
      tone="warning"
      icon={GaugeIcon}
      title="So Sánh Mô Hình Quản Trị: 3 Cấp (Cũ) vs 2 Cấp Siêu Tốc (Mới)"
      description="Đánh đổi giữa bộ đệm giảm chấn và tốc độ đường ống F1 — Hiệu ứng sụp đổ Domino khi xảy ra biến cố"
      badge="VẬN HÀNH THỂ CHẾ • DÒNG LỆNH"
      footer={
        <>
          <span>Quy luật điều khiển học: Tăng tốc độ đáp ứng luôn đi kèm với việc làm giảm độ ổn định</span>
          <span className="text-warning font-semibold">Rủi ro: Đứt xích toàn hệ thống</span>
        </>
      }
    >
      <Tabs
        variant="segmented"
        value={activeTab}
        onValueChange={(next) => {
          if (next) setActiveTab(next as "radar" | "feedback");
        }}
      >
        <Tabs.List aria-label="Chế độ xem tốc độ quản trị">
          <Tabs.Trigger value="radar" className="text-xs font-mono">
            <ActivityIcon className="size-3.5" />
            <span>1. Radar Đối Sánh 5 Trục Vận Hành</span>
          </Tabs.Trigger>
          <Tabs.Trigger value="feedback" className="text-xs font-mono">
            <ZapIcon className="size-3.5" />
            <span>2. Cơ Chế Feedback Loop &amp; Nguy Cơ Quá Tải</span>
          </Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content value="radar" className="space-y-4 pt-1">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <BlogChartStatCard
              tone="success"
              label="Tốc Độ Truyền Lệnh"
              value="Gấp 4 Lần"
              hint="Đường ống thẳng không qua Huyện"
            />
            <BlogChartStatCard
              tone="destructive"
              label="Bộ Đệm Giảm Chấn"
              value="85% → 15%"
              hint="Xóa sổ rào chắn an toàn cấp Huyện"
            />
            <BlogChartStatCard
              tone="warning"
              label="Rủi Ro Đứt Gãy Domino"
              value="92 / 100"
              hint="Cỗ máy giòn tan như xe đua F1"
            />
          </div>

          <div className="h-[310px] w-full">
            <EvilRadarChart
              data={SYSTEM_COMPARISON_DATA}
              config={SPEED_CONFIG}
              className="h-[310px] w-full"
            >
              <EvilRadarChart.PolarGrid />
              <EvilRadarChart.PolarAngleAxis dataKey="attribute" />
              <EvilRadarChart.PolarRadiusAxis domain={[0, 100]} />
              <EvilRadarChart.Legend isClickable />
              <EvilRadarChart.Tooltip />
              <EvilRadarChart.Radar
                dataKey="threeTier"
                variant="filled"
                isClickable
              />
              <EvilRadarChart.Radar
                dataKey="twoTier"
                variant="filled"
                isClickable
              />
            </EvilRadarChart>
          </div>
        </Tabs.Content>

        <Tabs.Content value="feedback" className="pt-1">
          <Alert tone="warning" variant="plain">
            <Alert.Icon>
              <FlameIcon />
            </Alert.Icon>
            <Alert.Title>
              Nghịch Lý Hệ Thống: Càng Siêu Tốc Càng Dễ Nổ Tung Khi Quá Tải
            </Alert.Title>
            <Alert.Description className="text-xs leading-relaxed space-y-2">
              <p>
                Mô hình 3 cấp cũ tuy rườm rà, quan liêu nhưng có <strong>cơ chế tự dập lửa tại chỗ</strong> (Cấp huyện hấp thụ các cuộc khiếu kiện đất đai, đình công).
              </p>
              <p>
                Khi xóa bỏ cấp huyện, mọi làn sóng bất mãn từ cơ sở (xã) sẽ <strong>phản hồi thẳng lên cấp Tỉnh và Trung ương</strong> mà không hề có bộ giảm chấn. Nếu Trung ương chậm trễ xử lý 1 mắt xích, toàn bộ cỗ máy sẽ đứt gãy tức thì.
              </p>
            </Alert.Description>
          </Alert>
        </Tabs.Content>
      </Tabs>
    </BlogChartFrame>
  );
}
