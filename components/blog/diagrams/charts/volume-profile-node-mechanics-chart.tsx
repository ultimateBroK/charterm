"use client";

import { BarChart3Icon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const VP_STRUCTURE_DATA: BarChartDatum[] = [
  {
    zone: "Tail Trên",
    volumeShare: 4,
    priceVelocity: 92,
    note: "Selling Tail (Excess): Từ chối mạnh giá cao, thanh khoản mỏng — giá rút chân cực nhanh",
  },
  {
    zone: "LVN Trên",
    volumeShare: 11,
    priceVelocity: 84,
    note: "Low Volume Node: Vùng trượt giá (Air Pocket) phân tách vùng cân bằng cũ và mới",
  },
  {
    zone: "VAH (+1σ)",
    volumeShare: 42,
    priceVelocity: 48,
    note: "Value Area High: Biên trên của ~70% khối lượng; điểm va chạm giữa Fade & Breakout",
  },
  {
    zone: "HVN / VPOC",
    volumeShare: 96,
    priceVelocity: 14,
    note: "Point of Control & HVN: Đỉnh đồng thuận (Fair Value) — giá bị giữ chân, xoay vòng chậm",
  },
  {
    zone: "VAL (-1σ)",
    volumeShare: 45,
    priceVelocity: 46,
    note: "Value Area Low: Biên dưới của ~70% khối lượng; vùng phản ứng của Responsive Buyers",
  },
  {
    zone: "LVN Dưới",
    volumeShare: 13,
    priceVelocity: 80,
    note: "Low Volume Node dưới: Khe hở thanh khoản, thường dùng làm bệ Pullback khi xu hướng tăng",
  },
  {
    zone: "Poor Low",
    volumeShare: 38,
    priceVelocity: 26,
    note: "Đấu giá chưa hoàn tất: Khối lượng dồn cục ngay đáy thay vì thon dần — dễ bị quét lại",
  },
];

const SERIES_LABELS: Record<string, string> = {
  volumeShare: "Mật độ Khối lượng khớp (Volume Density)",
  priceVelocity: "Tốc độ trượt giá qua vùng (Auction Velocity)",
};

export function VolumeProfileNodeMechanicsChart() {
  return (
    <BlogChartFrame
      tone="info"
      icon={BarChart3Icon}
      title="Quan hệ nghịch đảo giữa Mật độ Volume Profile và Tốc độ Đấu giá (Auction Velocity)"
      description="Tại HVN/VPOC, khối lượng khớp đạt đỉnh (96 đv) khiến giá bị giữ chân và xoay ngang (tốc độ chỉ 14 đv). Ngược lại, tại LVN và Tail, thanh khoản thưa thớt làm giá trượt qua rất nhanh (80–92 đv) — đây là lý do dân chuyên nghiệp tìm điểm vào ở LVN/VAH/VAL chứ không vào giữa VPOC."
      badge="MÔ HÌNH CẤU TRÚC · VOLUME PROFILE"
      footer={
        <>
          <span>
            • VPOC / HVN:{" "}
            <strong className="text-foreground">Vùng chấp nhận (Balance) — nam châm hút &amp; ghìm giá</strong>
          </span>
          <span>
            • LVN / Tail:{" "}
            <strong className="text-indigo-600 dark:text-indigo-400">Vùng từ chối (Imbalance) — bệ phóng hoặc đảo chiều nhanh</strong>
          </span>
          <span>
            • Poor Low:{" "}
            <strong className="text-amber-600 dark:text-amber-400">Khối lượng cụt ngang ở đáy — dấu hiệu đấu giá dang dở</strong>
          </span>
        </>
      }
    >
      <BarChart
        data={VP_STRUCTURE_DATA}
        xDataKey="zone"
        yDomain={[0, 105]}
        height={295}
        cornerRadius={4}
        label="So sánh mật độ khối lượng và tốc độ di chuyển giá qua từng cấu trúc Volume Profile"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="volumeShare" color="info" />
        <BarChart.Bar dataKey="priceVelocity" color="warning" />
        <BarChart.XAxis />
        <BarChart.YAxis format={(v) => `${v.toFixed(0)} đv`} />
        <BarChart.Tooltip
          labels={SERIES_LABELS}
          formatX={(d) => `${d.zone} · ${d.note}`}
          formatValue={(v) => `${v.toFixed(0)} đơn vị chuẩn hóa`}
        />
        <BarChart.Legend labels={SERIES_LABELS} />
      </BarChart>
    </BlogChartFrame>
  );
}
