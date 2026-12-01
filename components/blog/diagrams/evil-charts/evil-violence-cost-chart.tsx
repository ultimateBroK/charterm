"use client";

import { useState } from "react";
import {
  ScaleIcon,
  FlameIcon,
  ShieldAlertIcon,
  LockIcon,
  ZapIcon,
  CheckCircle2Icon,
  FileTextIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/panelui/badge";
import { Card } from "@/components/panelui/card";
import { RollingNumber } from "@/components/panelui/rolling-number";
import { Stat } from "@/components/panelui/stat";
import { Tabs } from "@/components/panelui/tabs";
import { EvilAreaChart } from "@/components/evilcharts/charts/recharts-area-chart";
import type { ChartConfig } from "@/components/evilcharts/ui/recharts-chart";
import { BlogChartFrame } from "../blog-chart-frame";

type CostStage = {
  [key: string]: unknown;
  stage: string;
  shortLabel: string;
  directViolenceCost: number;
  institutionalCost: number;
  selfCensorshipRate: number;
  rebellionRisk: number;
  taxEfficiency: number;
};

const CONTROL_STAGES_DATA: CostStage[] = [
  {
    stage: "GĐ 1: Bạo Lực Trần Trụi",
    shortLabel: "GĐ 1: Súng",
    directViolenceCost: 100,
    institutionalCost: 5,
    selfCensorshipRate: 8,
    rebellionRisk: 88,
    taxEfficiency: 22,
  },
  {
    stage: "GĐ 2: Đẻ Ra 'Khế Ước Xã Hội'",
    shortLabel: "GĐ 2: Sách Luật",
    directViolenceCost: 45,
    institutionalCost: 32,
    selfCensorshipRate: 58,
    rebellionRisk: 28,
    taxEfficiency: 68,
  },
  {
    stage: "GĐ 3: Tự Kiểm Duyệt (Đỉnh Cao)",
    shortLabel: "GĐ 3: Tự Kiểm Duyệt",
    directViolenceCost: 12,
    institutionalCost: 24,
    selfCensorshipRate: 94,
    rebellionRisk: 6,
    taxEfficiency: 96,
  },
];

const VIOLENCE_CONFIG = {
  directViolenceCost: {
    label: "Chi Phí Bạo Lực Trực Tiếp (%)",
    color: "var(--destructive)",
  },
  selfCensorshipRate: {
    label: "Mức Độ Tự Kiểm Duyệt Của Cừu (%)",
    color: "var(--success)",
  },
  rebellionRisk: {
    label: "Rủi Ro Bị Bật Lại / Bạo Loạn (%)",
    color: "var(--warning)",
  },
} satisfies ChartConfig;

export function EvilViolenceCostChart() {
  const [activeMode, setActiveMode] = useState<"comparison" | "mechanisms">("comparison");
  const [selectedStage, setSelectedStage] = useState<number>(2);

  return (
    <BlogChartFrame
      tone="destructive"
      icon={ScaleIcon}
      title="Quy Luật Tối Ưu Chi Phí Bạo Lực & Thu Phục Bầy Cừu"
      description="Mô hình hóa định lượng từ Trại Súc Vật Kỹ Thuật Số (George Orwell x Foucault)"
      badge="QUY LUẬT ORWELL-FOUCAULT"
      footer={
        <>
          <span>&ldquo;Đỉnh cao của sự thống trị là khi nô lệ tin rằng mình đang tự do.&rdquo;</span>
          <Badge variant="destructive" size="sm" className="font-mono">
            Quy luật Orwell-Foucault
          </Badge>
        </>
      }
    >
      <Tabs
        variant="segmented"
        value={activeMode}
        onValueChange={(next) => {
          if (next) setActiveMode(next as "comparison" | "mechanisms");
        }}
      >
        <Tabs.List aria-label="Chế độ xem mô hình bạo lực">
          <Tabs.Trigger value="comparison" className="text-xs font-mono">
            <FlameIcon className="size-3.5" />
            <span>3 Giai Đoạn Đô Hộ</span>
          </Tabs.Trigger>
          <Tabs.Trigger value="mechanisms" className="text-xs font-mono">
            <LockIcon className="size-3.5" />
            <span>Bộ Máy Tẩy Não</span>
          </Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content value="comparison" className="space-y-4 pt-1">
          <div className="h-72 w-full">
            <EvilAreaChart
              data={CONTROL_STAGES_DATA}
              config={VIOLENCE_CONFIG}
              className="h-72 w-full"
            >
              <EvilAreaChart.Grid />
              <EvilAreaChart.XAxis dataKey="shortLabel" />
              <EvilAreaChart.YAxis unit="%" domain={[0, 100]} />
              <EvilAreaChart.Legend isClickable />
              <EvilAreaChart.Tooltip />
              <EvilAreaChart.Area
                dataKey="directViolenceCost"
                variant="gradient"
                strokeVariant="solid"
                isClickable
              />
              <EvilAreaChart.Area
                dataKey="selfCensorshipRate"
                variant="gradient"
                strokeVariant="solid"
                isClickable
              />
              <EvilAreaChart.Area
                dataKey="rebellionRisk"
                variant="gradient"
                strokeVariant="solid"
                isClickable
              />
            </EvilAreaChart>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 font-mono text-xs">
            <Card size="sm" className="p-3.5 border-destructive/25 bg-destructive/5 space-y-1">
              <div className="font-semibold text-destructive flex items-center gap-1.5">
                <ShieldAlertIcon className="size-3.5" />
                <span>GĐ 1: Dùng Bạo Lực</span>
              </div>
              <p className="text-[11.5px] text-muted-foreground leading-relaxed font-sans">
                Tốn kém nhất, rủi ro cao nhất. Bầy cừu căm thù, chỉ chực chờ cơ hội lật đổ.
              </p>
            </Card>
            <Card size="sm" className="p-3.5 border-warning/25 bg-warning/5 space-y-1">
              <div className="font-semibold text-warning flex items-center gap-1.5">
                <FileTextIcon className="size-3.5" />
                <span>GĐ 2: Dùng Luật Pháp</span>
              </div>
              <p className="text-[11.5px] text-muted-foreground leading-relaxed font-sans">
                Hợp thức hóa quyền lực. Thuê Heo tiến sĩ viết luật, chuyển bạo lực thành nghĩa vụ.
              </p>
            </Card>
            <Card size="sm" className="p-3.5 border-success/25 bg-success/5 space-y-1">
              <div className="font-semibold text-success flex items-center gap-1.5">
                <CheckCircle2Icon className="size-3.5" />
                <span>GĐ 3: Tự Kiểm Duyệt</span>
              </div>
              <p className="text-[11.5px] text-muted-foreground leading-relaxed font-sans">
                Hoàn hảo nhất. Cừu tự nguyện ca tụng xiềng xích và tự tố cáo lẫn nhau.
              </p>
            </Card>
          </div>
        </Tabs.Content>

        <Tabs.Content value="mechanisms" className="space-y-4 pt-1 font-mono text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {CONTROL_STAGES_DATA.map((stg, i) => {
              const isSelected = selectedStage === i;
              return (
                <Card
                  key={stg.stage}
                  size="sm"
                  render={
                    <button
                      type="button"
                      onClick={() => setSelectedStage(i)}
                    />
                  }
                  className={cn(
                    "p-3 text-left transition-colors cursor-pointer",
                    isSelected
                      ? "border-destructive/50 bg-destructive/8 text-foreground"
                      : "border-border-subtle bg-muted/20 text-muted-foreground hover:bg-muted/40",
                  )}
                >
                  <div className="font-semibold text-xs text-foreground">{stg.stage}</div>
                  <div className="text-[11px] text-muted-foreground mt-1.5 flex justify-between gap-2">
                    <span>
                      Tự kiểm duyệt:{" "}
                      <strong className="text-success">{stg.selfCensorshipRate}%</strong>
                    </span>
                    <span>
                      Rủi ro: <strong className="text-destructive">{stg.rebellionRisk}%</strong>
                    </span>
                  </div>
                </Card>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <Card size="sm" className="p-4 bg-muted/20 border-border-subtle space-y-2">
              <Stat>
                <Stat.Content>
                  <Stat.Label className="text-xs font-mono flex items-center gap-1.5 text-foreground">
                    <ZapIcon className="size-3.5 text-warning" />
                    <span>Hiệu Suất Vơ Vét (Tax Efficiency)</span>
                  </Stat.Label>
                  <Stat.Value size="md" className="font-mono text-success">
                    <RollingNumber
                      value={CONTROL_STAGES_DATA[selectedStage]!.taxEfficiency}
                      locales="en-US"
                    />
                    <Stat.Unit>%</Stat.Unit>
                  </Stat.Value>
                </Stat.Content>
              </Stat>
              <p className="text-muted-foreground text-[11.5px] leading-relaxed font-sans">
                Ở giai đoạn 3, kẻ cai trị không cần đưa lính đến tận cửa để đòi thuế. Bầy cừu tự kê khai, tự tranh đua nộp phạt vì nghĩ rằng đó là &quot;lòng yêu nước&quot;.
              </p>
            </Card>

            <Card size="sm" className="p-4 bg-muted/20 border-border-subtle space-y-2">
              <Stat>
                <Stat.Content>
                  <Stat.Label className="text-xs font-mono flex items-center gap-1.5 text-foreground">
                    <ShieldAlertIcon className="size-3.5 text-destructive" />
                    <span>Chi Phí Bạo Lực &amp; Duy Trì Hệ Thống</span>
                  </Stat.Label>
                  <Stat.Value size="md" className="font-mono text-destructive">
                    <RollingNumber
                      value={CONTROL_STAGES_DATA[selectedStage]!.directViolenceCost}
                      locales="en-US"
                    />
                    <Stat.Unit>%</Stat.Unit>
                  </Stat.Value>
                </Stat.Content>
              </Stat>
              <p className="text-muted-foreground text-[11.5px] leading-relaxed font-sans">
                Chi phí thực thi giảm từ 100% (giai đoạn cầm roi) xuống chỉ còn 12% (giai đoạn thuật toán và dư luận viên). Lợi nhuận cai trị đạt mức cực đại.
              </p>
            </Card>
          </div>
        </Tabs.Content>
      </Tabs>
    </BlogChartFrame>
  );
}
