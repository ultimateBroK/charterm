"use client";

import { useState } from "react";
import {
  TrendingUpIcon,
  CalculatorIcon,
  BookOpenIcon,
  ClockIcon,
} from "lucide-react";
import { Alert } from "@/components/panelui/alert";
import { Card } from "@/components/panelui/card";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { Slider } from "@/components/panelui/slider";
import { Tabs } from "@/components/panelui/tabs";
import { EvilComposedChart } from "@/components/evilcharts/charts/recharts-composed-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";
import { BlogChartFrame, BlogChartStatCard } from "../blog-chart-frame";

type ScoreBin = {
  [key: string]: unknown;
  bin: string;
  nationalRate: number;
  ctqCount: number;
  ctqRate: number;
  socialCount: number;
  socialRate: number;
};

const SCORE_DISTRIBUTION_DATA: ScoreBin[] = [
  { bin: "< 5.0", nationalRate: 21.8, ctqCount: 0, ctqRate: 0, socialCount: 0, socialRate: 0 },
  { bin: "5.0 - 5.75", nationalRate: 28.4, ctqCount: 0, ctqRate: 0, socialCount: 0, socialRate: 0 },
  { bin: "6.0 - 6.75", nationalRate: 25.1, ctqCount: 0, ctqRate: 0, socialCount: 0, socialRate: 0 },
  { bin: "7.0 - 7.75", nationalRate: 15.2, ctqCount: 3, ctqRate: 0.9, socialCount: 3, socialRate: 2.0 },
  { bin: "8.0 - 8.75", nationalRate: 7.6, ctqCount: 26, ctqRate: 7.9, socialCount: 22, socialRate: 14.9 },
  { bin: "9.0 - 9.4", nationalRate: 1.6, ctqCount: 82, ctqRate: 25.0, socialCount: 56, socialRate: 37.8 },
  { bin: "9.6 - 9.8", nationalRate: 0.25, ctqCount: 70, ctqRate: 21.3, socialCount: 41, socialRate: 27.7 },
  { bin: "10.0", nationalRate: 0.05, ctqCount: 147, ctqRate: 44.8, socialCount: 26, socialRate: 17.6 },
];

const CTQ_CONFIG = {
  ctqRate: {
    label: "Tỷ lệ CTQ (%)",
    color: "var(--destructive)",
  },
  socialRate: {
    label: "Khối Xã Hội CTQ (%)",
    color: "var(--warning)",
  },
  nationalRate: {
    label: "Phổ chuẩn Toàn Quốc (%)",
    color: "var(--info)",
  },
} satisfies ChartConfig;

export function EvilCtqScoreDistributionChart() {
  const [activeTab, setActiveTab] = useState<"overview" | "social" | "paradox">("overview");
  const [examRooms, setExamRooms] = useState<number>(15);
  const [minutesPerCode, setMinutesPerCode] = useState<number>(30);

  const totalTheoreticalMinutes = Math.round(examRooms * 24 * (minutesPerCode / 15));
  const claimedMinutes = examRooms * 3;

  return (
    <BlogChartFrame
      tone="destructive"
      icon={TrendingUpIcon}
      title="Phân Tích Dị Thường Thống Kê Điểm Thi Toán THPT: Chuyên Tuyên Quang (CTQ)"
      description="Mô hình xác suất Gauss & Đối soát dữ liệu điểm thi tốt nghiệp môn Toán"
      badge="PHÂN TÍCH THỐNG KÊ DỊ THƯỜNG"
      footer={
        <>
          <span>Nguồn dữ liệu: Dữ liệu công bố điểm thi THPT 2026 &amp; Báo Thanh Niên, Lao Động</span>
          <span className="text-destructive font-semibold">Mã định danh SBD: 0801631x – 0801664x</span>
        </>
      }
    >
      <Tabs
        variant="segmented"
        value={activeTab}
        onValueChange={(next) => {
          if (next) setActiveTab(next as "overview" | "social" | "paradox");
        }}
      >
        <Tabs.List aria-label="Chế độ phân tích phổ điểm CTQ">
          <Tabs.Trigger value="overview" className="text-xs font-mono">
            <TrendingUpIcon className="size-3.5" />
            <span>1. Phổ Điểm Toàn Khối (328 TS)</span>
          </Tabs.Trigger>
          <Tabs.Trigger value="social" className="text-xs font-mono">
            <BookOpenIcon className="size-3.5" />
            <span>2. 148 TS Khối Xã Hội (TB 9.0)</span>
          </Tabs.Trigger>
          <Tabs.Trigger value="paradox" className="text-xs font-mono">
            <ClockIcon className="size-3.5" />
            <span>3. Nghịch Lý 24 Mã Đề</span>
          </Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content value="overview" className="space-y-4 pt-1">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <BlogChartStatCard
              tone="destructive"
              label="Điểm 10 Môn Toán (44.8%)"
              value="147 / 328"
              hint="Toàn quốc chỉ 0.05%"
            />
            <BlogChartStatCard
              tone="warning"
              label="Thí sinh đạt ≥ 9.0 (91.2%)"
              value="299 / 328"
              hint="Toàn quốc chỉ ~1.9%"
            />
            <BlogChartStatCard
              tone="info"
              label="Điểm Trung Bình Toán"
              value="9.58"
              hint="Cao nhất toàn quốc (Sàn 6.0)"
            />
            <BlogChartStatCard
              tone="primary"
              label="Xác Suất Ngẫu Nhiên"
              value="P < 10⁻¹⁵"
              hint="Z-Score lệch > 8.8σ"
            />
          </div>

          <div className="h-[320px] w-full pt-1">
            <EvilComposedChart
              data={SCORE_DISTRIBUTION_DATA}
              config={CTQ_CONFIG}
              className="h-[320px] w-full"
            >
              <EvilComposedChart.Grid />
              <EvilComposedChart.XAxis dataKey="bin" />
              <EvilComposedChart.YAxis domain={[0, 50]} unit="%" />
              <EvilComposedChart.Legend isClickable />
              <EvilComposedChart.Tooltip />
              <EvilComposedChart.Bar
                dataKey="ctqRate"
                variant="gradient"
                radius={6}
                isClickable
              />
              <EvilComposedChart.Line
                dataKey="nationalRate"
                strokeVariant="solid"
                curveType="monotone"
                isClickable
              >
                <EvilComposedChart.Dot variant="colored-border" />
              </EvilComposedChart.Line>
            </EvilComposedChart>
          </div>
        </Tabs.Content>

        <Tabs.Content value="social" className="space-y-4 pt-1">
          <Alert tone="warning" variant="plain">
            <Alert.Icon />
            <Alert.Title>Nghịch lý Ban Xã hội</Alert.Title>
            <Alert.Description className="text-xs leading-relaxed">
              Có 148 học sinh chuyên Sử, Địa, GDCD (không học chuyên sâu Lý, Hóa) nhưng điểm trung bình môn Toán vẫn đạt <strong>9,0 điểm</strong>. 123/148 em (~83%) đạt từ 9.0 đến 10.0 điểm Toán trong một đề thi có độ phân hóa cao nhất lịch sử.
            </Alert.Description>
          </Alert>

          <div className="h-[300px] w-full">
            <EvilComposedChart
              data={SCORE_DISTRIBUTION_DATA}
              config={CTQ_CONFIG}
              className="h-[300px] w-full"
            >
              <EvilComposedChart.Grid />
              <EvilComposedChart.XAxis dataKey="bin" />
              <EvilComposedChart.YAxis domain={[0, 45]} unit="%" />
              <EvilComposedChart.Legend isClickable />
              <EvilComposedChart.Tooltip />
              <EvilComposedChart.Bar
                dataKey="socialRate"
                variant="gradient"
                radius={6}
                isClickable
              />
              <EvilComposedChart.Line
                dataKey="nationalRate"
                strokeVariant="dashed"
                curveType="monotone"
                isClickable
              >
                <EvilComposedChart.Dot variant="colored-border" />
              </EvilComposedChart.Line>
            </EvilComposedChart>
          </div>
        </Tabs.Content>

        <Tabs.Content value="paradox" className="space-y-4 pt-1 font-mono text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card size="sm" className="p-4 space-y-3 bg-muted/25 border-border-subtle">
              <div className="font-semibold text-sm text-foreground flex items-center gap-1.5">
                <CalculatorIcon className="size-4 text-destructive" />
                <span>Mô Phỏng Thực Tế 24 Mã Đề Gốc</span>
              </div>

              <Slider
                variant="fill"
                color="destructive"
                size="sm"
                label="Số phòng thi càn quét"
                min={1}
                max={15}
                step={1}
                value={examRooms}
                onValueChange={(v) => setExamRooms(v)}
                format={(v) => `${v} phòng`}
              />

              <Slider
                variant="fill"
                color="warning"
                size="sm"
                label="Giải câu khó / mã đề"
                min={15}
                max={45}
                step={5}
                value={minutesPerCode}
                onValueChange={(v) => setMinutesPerCode(v)}
                format={(v) => `${v} phút`}
              />
            </Card>

            <div className="space-y-2.5">
              <BlogChartStatCard
                tone="destructive"
                label="Thời gian toán học cần thiết"
                value={<RollingNumber value={totalTheoreticalMinutes} locales="en-US" />}
                unit={`phút (${Math.round((totalTheoreticalMinutes / 60) * 10) / 10} tiếng)`}
                hint="24 mã đề đảo lộn hoàn toàn × 5-10 câu phân hóa ≥ 9.0"
              />

              <BlogChartStatCard
                tone="warning"
                label="Thời gian theo lời khai bị cáo Duy"
                value={<RollingNumber value={claimedMinutes} locales="en-US" />}
                unit={`phút (~${claimedMinutes / 60 >= 1 ? `${Math.round((claimedMinutes / 60) * 10) / 10} tiếng` : "Nửa hiệp thi"})`}
                hint='Khai "vào phòng 2-3 phút đứng góc phòng gợi ý cách làm"'
              />
            </div>
          </div>

          <Alert tone="destructive" variant="plain">
            <Alert.Icon />
            <Alert.Title>Kết luận điều tra</Alert.Title>
            <Alert.Description className="text-xs leading-relaxed">
              Tốc độ gợi ý 2-3 phút cho 24 mã đề là bất khả thi về mặt vật lý và logic toán học. Chỉ có 2 kịch bản xảy ra: <strong>(1) Lộ đề từ trước</strong> (giải sẵn ma trận đáp án 24 mã từ phòng tối bên ngoài) hoặc <strong>(2) Can thiệp trực tiếp phiếu trả lời trắc nghiệm</strong> sau giờ thi.
            </Alert.Description>
          </Alert>
        </Tabs.Content>
      </Tabs>
    </BlogChartFrame>
  );
}
