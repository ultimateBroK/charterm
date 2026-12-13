"use client";

import { GaugeIcon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const COMPUTE_SPEEDUP_DATA: BarChartDatum[] = [
  {
    workload: "SMC Scan 500",
    beforeMs: 357.1,
    afterMs: 0.226,
    note: "Python smartmoneyconcepts (357,1 ms) → charterm_core FFI (0,226 ms) · Nhanh hơn 1.580×",
  },
  {
    workload: "News CLI Help",
    beforeMs: 835.5,
    afterMs: 1.46,
    note: "Python fetch_forex_news.py cold-start (835,5 ms) → charterm_news (1,46 ms) · Nhanh hơn 572×",
  },
  {
    workload: "Bias Audit 500",
    beforeMs: 58.334,
    afterMs: 0.879,
    note: "TypeScript O(N²) (58,33 ms) → charterm_bias_audit_binary O(N log N) (0,879 ms) · Nhanh hơn 66,4×",
  },
  {
    workload: "TTS VI Piper",
    beforeMs: 1620.1,
    afterMs: 65.7,
    note: "Python tts_worker.py (1.620,1 ms cold+EN) → charterm_tts warm VI (65,7 ms) · Nhanh hơn 24,7×",
  },
  {
    workload: "MT5 Overview",
    beforeMs: 17.485,
    afterMs: 0.79,
    note: "TypeScript Date/Intl (17,49 ms) → charterm_trade_overview_binary (0,79 ms) · Nhanh hơn 22,1×",
  },
  {
    workload: "PA Backtest 1k",
    beforeMs: 48.867,
    afterMs: 8.183,
    note: "TypeScript rolling window (48,87 ms) → charterm_pa_backtest_binary (8,18 ms) · Nhanh hơn 6,0×",
  },
];

const SERIES_LABELS: Record<string, string> = {
  beforeMs: "Trước: TypeScript / Python (ms — thấp hơn là tốt)",
  afterMs: "Sau: Rust Native FFI / Binary (ms — thấp hơn là tốt)",
};

export function RustMigrationComputeSpeedupChart() {
  return (
    <BlogChartFrame
      tone="info"
      icon={GaugeIcon}
      title="Độ trễ Compute & CLI: Trước (TS/Python) vs Sau (Rust Native)"
      description="Đo trực tiếp trên Linux x86_64 cùng đầu vào: bỏ qua chi phí khởi tạo interpreter Python/PyTorch và vòng lặp Date/Intl trong V8/JSC giúp độ trễ tính toán SMC, Audit tâm lý hành vi và Backtest 1.000 nến giảm từ vài trăm ms xuống mức dưới 1–9 ms."
      badge="ĐO THỰC NGHIỆM · FFI & CLI"
      footer={
        <>
          <span>
            • Nhảy vọt lớn nhất:{" "}
            <strong className="text-emerald-600 dark:text-emerald-400">SMC Scan 500 nến tăng tốc 1.580× (357,1 ms → 0,226 ms)</strong>
          </span>
          <span>
            • Không còn Python subprocess:{" "}
            <strong className="text-foreground">News CLI 572× · Behavioral Bias 66,4× · Overview 22,1×</strong>
          </span>
        </>
      }
    >
      <BarChart
        data={COMPUTE_SPEEDUP_DATA}
        xDataKey="workload"
        yDomain={[0, 1750]}
        height={305}
        cornerRadius={4}
        label="So sánh độ trễ tính bằng millisecond giữa TypeScript/Python và Rust Native trên 6 tác vụ cốt lõi"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="beforeMs" color="warning" />
        <BarChart.Bar dataKey="afterMs" color="success" />
        <BarChart.XAxis />
        <BarChart.YAxis format={(v) => `${v.toFixed(0)} ms`} />
        <BarChart.Tooltip
          labels={SERIES_LABELS}
          formatX={(d) => `${d.workload} · ${d.note}`}
          formatValue={(v) => `${v.toFixed(v < 10 ? 3 : 1)} ms`}
        />
        <BarChart.Legend labels={SERIES_LABELS} />
      </BarChart>
    </BlogChartFrame>
  );
}
