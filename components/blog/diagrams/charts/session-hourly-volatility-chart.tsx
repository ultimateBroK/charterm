"use client";

import { ClockIcon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const XAUUSD_HOURLY_VOLATILITY: BarChartDatum[] = [
  { hour: "00h", avgRange: 5.7, avgBody: 2.82, note: "Mở ngày Á (07h VN) · Thanh khoản mỏng" },
  { hour: "01h", avgRange: 7.95, avgBody: 3.91, note: "Mở cửa Tokyo / Thượng Hải (08h VN)" },
  { hour: "02h", avgRange: 8.68, avgBody: 4.41, note: "Đỉnh biến động sáng Á (09h VN)" },
  { hour: "04h", avgRange: 5.03, avgBody: 2.35, note: "Trưa Á (11h VN) · Đáy thanh khoản ban ngày" },
  { hour: "05h", avgRange: 5.34, avgBody: 2.7, note: "Cuối phiên Á (12h VN)" },
  { hour: "07h", avgRange: 7.27, avgBody: 3.54, note: "Mở cửa Frankfurt / London (14h VN)" },
  { hour: "08h", avgRange: 7.69, avgBody: 3.65, note: "Giờ khớp lệnh London Killzone (15h VN)" },
  { hour: "10h", avgRange: 6.31, avgBody: 2.88, note: "Nghỉ trưa London (17h VN)" },
  { hour: "12h", avgRange: 7.22, avgBody: 3.47, note: "Tiền mở cửa New York (19h VN)" },
  { hour: "13h", avgRange: 12.2, avgBody: 6.14, note: "Mở cửa NY & Tin vĩ mô Mỹ (20h VN)" },
  { hour: "14h", avgRange: 12.88, avgBody: 6.22, note: "Đỉnh giao thoa London–NY (21h VN)" },
  { hour: "15h", avgRange: 12.63, avgBody: 6.13, note: "Chốt London Fix & Chứng khoán Mỹ (22h VN)" },
  { hour: "16h", avgRange: 9.44, avgBody: 4.55, note: "Đóng cửa London (23h VN)" },
  { hour: "17h", avgRange: 7.3, avgBody: 3.48, note: "Cuối phiên Mỹ (00h VN) · Đà xu hướng giảm" },
  { hour: "20h", avgRange: 6.35, avgBody: 3.21, note: "Đóng cửa New York (03h VN)" },
  { hour: "21h", avgRange: 4.37, avgBody: 2.08, note: "Rollover cuối ngày · Thanh khoản thấp nhất" },
];

const SERIES_LABELS: Record<string, string> = {
  avgRange: "Biên độ High–Low trung bình H1 (USD/oz)",
  avgBody: "Thân nến |Close–Open| trung bình H1 (USD/oz)",
};

export function SessionHourlyVolatilityChart() {
  return (
    <BlogChartFrame
      tone="warning"
      icon={ClockIcon}
      title="Bản đồ biến động theo từng giờ UTC trên XAUUSD (46.152 nến H1 · 2018–2026)"
      description="Biên độ giờ mở cửa New York và giao thoa Âu–Mỹ (13:00–15:00 UTC) đạt 12,20–12,88 USD/giờ, gấp hơn 2,4 lần vùng trũng trưa Á (04:00–05:00 UTC, chỉ 5,03–5,34 USD/giờ)."
      badge="XAUUSD · 46.152 NẾN H1"
      footer={
        <>
          <span>
            • Vùng trũng Á (04h–05h UTC):{" "}
            <strong className="text-foreground">$5,03–$5,34 / giờ</strong>
          </span>
          <span>
            • Mở cửa London (07h–08h UTC):{" "}
            <strong className="text-info">$7,27–$7,69 / giờ</strong>
          </span>
          <span>
            • Đỉnh Âu–Mỹ (13h–15h UTC):{" "}
            <strong className="text-warning">$12,20–$12,88 / giờ</strong>
          </span>
        </>
      }
    >
      <BarChart
        data={XAUUSD_HOURLY_VOLATILITY}
        xDataKey="hour"
        yDomain={[0, 14]}
        height={280}
        cornerRadius={4}
        label="Biên độ H1 và thân nến trung bình theo giờ UTC của XAUUSD giai đoạn 2018–2026"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="avgRange" color="warning" />
        <BarChart.Bar dataKey="avgBody" color="info" />
        <BarChart.XAxis />
        <BarChart.YAxis format={(v) => `$${v.toFixed(0)}`} />
        <BarChart.Tooltip
          labels={SERIES_LABELS}
          formatX={(d) => `${d.hour} UTC · ${d.note}`}
          formatValue={(v) => `$${v.toFixed(2)}`}
        />
        <BarChart.Legend labels={SERIES_LABELS} />
      </BarChart>
    </BlogChartFrame>
  );
}
