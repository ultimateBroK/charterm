"use client";

import { BarChart3Icon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const REGIME_TOUCH_DATA: BarChartDatum[] = [
  {
    level: "Chạm PP",
    compressed: 86.5,
    normal: 77.1,
    expanded: 53.9,
    note: "Xác suất giá trong ngày chạm lại điểm cân bằng trung tâm PP = (H + L + C) / 3",
  },
  {
    level: "Chạm R1 / S1",
    compressed: 97.7,
    normal: 90.1,
    expanded: 75.2,
    note: "Biên 0,382 × Range: bị xuyên qua trong đại đa số phiên, đặc biệt ngày nén (97,7%)",
  },
  {
    level: "Chạm R2 / S2",
    compressed: 90.9,
    normal: 64.9,
    expanded: 40.6,
    note: "Biên 0,618 × Range: phân hóa cực mạnh giữa ngày nén (90,9%) và ngày giãn (40,6%)",
  },
  {
    level: "Chạm R3 / S3",
    compressed: 67.4,
    normal: 31.1,
    expanded: 12.1,
    note: "Biên 1,000 × Range: sau phiên giãn mạnh, chỉ 12,1% phiên tiếp theo đi hết 100% biên độ cũ",
  },
  {
    level: "Giữ trong [S2, R2]",
    compressed: 9.1,
    normal: 35.1,
    expanded: 59.4,
    note: "Toàn bộ nến D1 nằm trọn giữa S2 và R2: cơ sở thống kê cho chiến thuật Fade ngày giãn",
  },
];

const SERIES_LABELS: Record<string, string> = {
  compressed: "Ngày sau phiên Nén (PrevRange < 0,70 ADR20 · n=768)",
  normal: "Ngày sau phiên Chuẩn (0,70–1,30 ADR20 · n=1.685)",
  expanded: "Ngày sau phiên Giãn mạnh (PrevRange > 1,30 ADR20 · n=653)",
};

export function FibonacciPivotRegimeTouchChart() {
  return (
    <BlogChartFrame
      tone="info"
      icon={BarChart3Icon}
      title="Phân bố chạm mức Fibonacci Pivot theo Regime Biến động (XAUUSD D1 · 3.106 ngày)"
      description="Cùng công thức 0,382 / 0,618 / 1,000 nhưng xác suất đảo ngược hoàn toàn theo độ rộng phiên trước: sau ngày Nén (< 0,70 ADR20), 90,9% phiên tiếp theo phá qua R2/S2 và 67,4% chạm tới R3/S3. Ngược lại, sau ngày Giãn mạnh (> 1,30 ADR20), 59,4% phiên bị nhốt gọn trong [S2, R2] và chỉ 12,1% chạm R3/S3."
      badge="THỰC NGHIỆM D1 · 3.106 NGÀY XAUUSD"
      footer={
        <>
          <span>
            • Ngày sau phiên Nén:{" "}
            <strong className="text-destructive">90,9% phá R2/S2, cấm đánh Fade ngược xu hướng</strong>
          </span>
          <span>
            • Ngày sau phiên Giãn:{" "}
            <strong className="text-emerald-600 dark:text-emerald-400">59,4% giữ trong [S2, R2], vùng đẹp để săn đảo chiều</strong>
          </span>
          <span>
            • Ngoại suy đa tài sản:{" "}
            <strong className="text-foreground">Cùng quy luật trên EURUSD (1.378d), NAS100 (1.359d), BTCUSD (4.948d)</strong>
          </span>
        </>
      }
    >
      <BarChart
        data={REGIME_TOUCH_DATA}
        xDataKey="level"
        yDomain={[0, 105]}
        height={305}
        cornerRadius={4}
        label="So sánh tỷ lệ chạm các mức Fibonacci Pivot theo ba chế độ biến động trên XAUUSD D1"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="compressed" color="destructive" />
        <BarChart.Bar dataKey="normal" color="info" />
        <BarChart.Bar dataKey="expanded" color="success" />
        <BarChart.XAxis />
        <BarChart.YAxis format={(v) => `${v.toFixed(0)}%`} />
        <BarChart.Tooltip
          labels={SERIES_LABELS}
          formatX={(d) => `${d.level} · ${d.note}`}
          formatValue={(v) => `${v.toFixed(1)}% số ngày`}
        />
        <BarChart.Legend labels={SERIES_LABELS} />
      </BarChart>
    </BlogChartFrame>
  );
}
