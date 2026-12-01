"use client";

import { useState } from "react";
import {
  LayersIcon,
  FlameIcon,
  LandmarkIcon,
  RotateCcwIcon,
} from "lucide-react";
import { Button } from "@/components/panelui/button";
import { Card } from "@/components/panelui/card";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { Slider } from "@/components/panelui/slider";
import { Stat } from "@/components/panelui/stat";
import { Tabs } from "@/components/panelui/tabs";
import { EvilBarChart } from "@/components/evilcharts/charts/recharts-bar-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";
import { BlogChartFrame } from "../blog-chart-frame";

type HistoricalCase = {
  [key: string]: unknown;
  country: string;
  year: string;
  peopleDefiance: number;
  militaryDefection: number;
  sponsorAbandon: number;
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
    color: "var(--destructive)",
  },
  militaryDefection: {
    label: "Súng Ngừng Tin",
    color: "var(--warning)",
  },
  sponsorAbandon: {
    label: "Cường Quốc Buông Tay",
    color: "var(--info)",
  },
} satisfies ChartConfig;

export function EvilRegimeCollapseChart() {
  const [activeTab, setActiveTab] = useState<"simulator" | "history">("simulator");

  const [economicPain, setEconomicPain] = useState<number>(75);
  const [treasuryHealth, setTreasuryHealth] = useState<number>(35);
  const [sponsorSupport, setSponsorSupport] = useState<number>(40);

  const peopleFearLoss = Math.min(100, Math.round(economicPain * 1.15));
  const gunDisloyalty = Math.min(100, Math.round((100 - treasuryHealth) * 0.9 + economicPain * 0.2));
  const abandonFactor = Math.min(100, 100 - sponsorSupport);

  const regimeFragility = Math.min(
    100,
    Math.round(peopleFearLoss * 0.35 + gunDisloyalty * 0.45 + abandonFactor * 0.2),
  );

  return (
    <BlogChartFrame
      tone="destructive"
      icon={LayersIcon}
      title="Mô Hình Động Lực Học: 3 Trụ Cột Sụp Đổ Của Chế Độ Độc Tài"
      description="Dân Ngừng Sợ (Bụng đói) → Súng Ngừng Tin (Hết ngân khố) → Cường Quốc Buông Tay"
      badge="XÃ HỘI HỌC CHÍNH TRỊ • ĐỘNG LỰC HỌC"
      footer={
        <>
          <span>Quy luật Lưỡng nan: Đàn áp quá mạnh tạo thánh tử đạo; đàn áp yếu dân nổi dậy</span>
          <span className="text-destructive font-semibold">Điểm gãy cốt tử: Quân đội đổi phe</span>
        </>
      }
    >
      <Tabs
        variant="segmented"
        value={activeTab}
        onValueChange={(next) => {
          if (next) setActiveTab(next as "simulator" | "history");
        }}
      >
        <Tabs.List aria-label="Chế độ phân tích sụp đổ chế độ">
          <Tabs.Trigger value="simulator" className="text-xs font-mono">
            <FlameIcon className="size-3.5" />
            <span>1. Mô Phỏng 3 Chân Kiềng</span>
          </Tabs.Trigger>
          <Tabs.Trigger value="history" className="text-xs font-mono">
            <LandmarkIcon className="size-3.5" />
            <span>2. Đối Soát Lịch Sử (Romania, Đông Âu, VNCH, Iran)</span>
          </Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content value="simulator" className="space-y-4 pt-1">
          <Card size="sm" className="border-destructive/30 bg-destructive/6 p-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <Stat>
                <Stat.Content>
                  <Stat.Label className="text-xs font-mono uppercase text-destructive">
                    Chỉ Số Nguy Cơ Sụp Đổ Toàn Diện (Fragility Index)
                  </Stat.Label>
                  <Stat.Value size="md" className="font-mono text-destructive">
                    <RollingNumber value={regimeFragility} locales="en-US" />
                    <Stat.Unit>%</Stat.Unit>
                  </Stat.Value>
                </Stat.Content>
              </Stat>

              <Button
                variant="outline"
                size="xs"
                onClick={() => {
                  setEconomicPain(75);
                  setTreasuryHealth(35);
                  setSponsorSupport(40);
                }}
                className="font-mono self-start sm:self-auto"
              >
                <RotateCcwIcon className="size-3" />
                <span>Mặc định</span>
              </Button>
            </div>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 font-mono text-xs">
            <Card size="sm" className="p-3.5 bg-muted/25 border-border-subtle space-y-2.5">
              <Slider
                variant="fill"
                color="destructive"
                size="sm"
                label="1. Khủng hoảng kinh tế"
                min={0}
                max={100}
                value={economicPain}
                onValueChange={(v) => setEconomicPain(v)}
                format={(v) => `${v}%`}
              />
              <p className="text-[11px] text-muted-foreground">
                → Mức độ Dân Ngừng Sợ: <strong className="text-foreground">{peopleFearLoss}%</strong>
              </p>
            </Card>

            <Card size="sm" className="p-3.5 bg-muted/25 border-border-subtle space-y-2.5">
              <Slider
                variant="fill"
                color="warning"
                size="sm"
                label="2. Ngân khố trả lương"
                min={0}
                max={100}
                value={treasuryHealth}
                onValueChange={(v) => setTreasuryHealth(v)}
                format={(v) => `${v}%`}
              />
              <p className="text-[11px] text-muted-foreground">
                → Mức độ Súng Ngừng Tin: <strong className="text-foreground">{gunDisloyalty}%</strong>
              </p>
            </Card>

            <Card size="sm" className="p-3.5 bg-muted/25 border-border-subtle space-y-2.5">
              <Slider
                variant="fill"
                color="info"
                size="sm"
                label="3. Bảo trợ ngoại giao"
                min={0}
                max={100}
                value={sponsorSupport}
                onValueChange={(v) => setSponsorSupport(v)}
                format={(v) => `${v}%`}
              />
              <p className="text-[11px] text-muted-foreground">
                → Cường Quốc Buông Tay: <strong className="text-foreground">{abandonFactor}%</strong>
              </p>
            </Card>
          </div>
        </Tabs.Content>

        <Tabs.Content value="history" className="space-y-4 pt-1">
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
        </Tabs.Content>
      </Tabs>
    </BlogChartFrame>
  );
}
