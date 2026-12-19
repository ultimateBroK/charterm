"use client";

import { GlobeIcon } from "lucide-react";
import { Badge } from "@/components/panelui/badge";
import { Card } from "@/components/panelui/card";
import { RadarChart, type RadarChartDatum } from "@/components/panelui/radar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const TRANSIT_DATA: RadarChartDatum[] = [
  { subject: "Mạng lưới Metro", Hanoi: 10, Beijing: 98, London: 95, Paris: 92 },
  { subject: "Độ phủ Xe buýt", Hanoi: 30, Beijing: 95, London: 90, Paris: 88 },
  { subject: "Quy hoạch TOD", Hanoi: 15, Beijing: 92, London: 88, Paris: 85 },
  { subject: "Lộ trình chuẩn bị", Hanoi: 5, Beijing: 85, London: 95, Paris: 90 },
  { subject: "Không xe cá nhân", Hanoi: 12, Beijing: 90, London: 92, Paris: 89 },
];

export function TransitInfrastructureChart() {
  return (
    <BlogChartFrame
      tone="info"
      icon={GlobeIcon}
      title="So Sánh Năng Lực Hạ Tầng Giao Thông: Hà Nội vs Bắc Kinh vs London vs Paris"
      description="Thang điểm chuẩn hóa 0 - 100 — Sự chênh lệch khổng lồ giữa cấm cưỡng chế và chuẩn bị hạ tầng"
      badge="ĐỐI SÁNH HẠ TẦNG • ĐÔ THỊ"
    >
      <div className="grid grid-cols-1 @min-[48rem]:grid-cols-12 gap-5 items-center">
        <div className="@min-[48rem]:col-span-8 flex justify-center">
          <RadarChart
            data={TRANSIT_DATA}
            axisKey="subject"
            domain={[0, 100]}
            size={190}
            label="So sánh hạ tầng giao thông công cộng"
          >
            <RadarChart.Grid />
            <RadarChart.Axis />
            <RadarChart.Series dataKey="Hanoi" name="Hà Nội (Việt Nam)" color="destructive" />
            <RadarChart.Series dataKey="Beijing" name="Bắc Kinh (Trung Quốc)" color="success" />
            <RadarChart.Series dataKey="London" name="London (Anh)" color="info" />
            <RadarChart.Series dataKey="Paris" name="Paris (Pháp)" color="chart-3" />
            <RadarChart.Tooltip />
            <RadarChart.Legend />
          </RadarChart>
        </div>

        <div className="@min-[48rem]:col-span-4 space-y-2.5 text-xs">
          <Card size="sm" className="p-3 border-destructive/25 bg-destructive/5 space-y-1.5">
            <Badge variant="destructive" dot size="sm" className="font-mono">
              Hà Nội: &apos;Chặt Chân Trước&apos;
            </Badge>
            <p className="text-[11.5px] text-muted-foreground leading-relaxed">
              Cấm xe máy đột ngột khi tàu điện mới có 1 tuyến rìa ngoài, xe buýt không phủ được ngõ 36 phố phường, ép người dân vào xe máy điện.
            </p>
          </Card>

          <Card size="sm" className="p-3 border-success/25 bg-success/5 space-y-1.5">
            <Badge variant="success" dot size="sm" className="font-mono">
              Bắc Kinh: 29 Tuyến Metro 880km
            </Badge>
            <p className="text-[11.5px] text-muted-foreground leading-relaxed">
              Xây dựng 523 nhà ga, 30.000 xe buýt điện, quy hoạch TOD xoay quanh ga tàu và mất hàng thập kỷ phân bổ biển số trước khi siết xe xăng.
            </p>
          </Card>
        </div>
      </div>
    </BlogChartFrame>
  );
}
