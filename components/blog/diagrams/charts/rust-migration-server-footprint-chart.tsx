"use client";

import { ServerIcon } from "lucide-react";
import { BarChart, type BarChartDatum } from "@/components/panelui/bar-chart";
import { BlogChartFrame } from "../blog-chart-frame";

const SERVER_FOOTPRINT_DATA: BarChartDatum[] = [
  {
    metric: "Cold Start (/)",
    bunBefore: 492.3,
    rustAfter: 12.5,
    unit: "ms",
    note: "Thời gian từ khi spawn tiến trình đến HTTP 200 OK đầu tiên tại /: 492,3 ms → 12,5 ms (39,4×)",
  },
  {
    metric: "Cold Start (API)",
    bunBefore: 134.5,
    rustAfter: 11.5,
    unit: "ms",
    note: "Thời gian sẵn sàng endpoint /api/desk/session: 134,5 ms → 11,5 ms (11,7×)",
  },
  {
    metric: "RSS RAM (/)",
    bunBefore: 172.8,
    rustAfter: 11.6,
    unit: "MB",
    note: "Bộ nhớ vật lý VmRSS sau 50 request phục vụ giao diện: 172,8 MB → 11,6 MB (tiết kiệm 14,9×)",
  },
  {
    metric: "GET / p50",
    bunBefore: 99.164,
    rustAfter: 0.174,
    unit: "ms",
    note: "Bun SSR render mỗi request (99,16 ms) vs charterm_server phát static SPA + gzip LRU (0,174 ms · 570×)",
  },
];

const SERIES_LABELS: Record<string, string> = {
  bunBefore: "Trước: Bun SSR (scripts/prod-server.ts)",
  rustAfter: "Sau: Rust Axum (charterm_server + Static SPA)",
};

export function RustMigrationServerFootprintChart() {
  return (
    <BlogChartFrame
      tone="info"
      icon={ServerIcon}
      title="Hạ tầng Production: Bun SSR (prod-server.ts) vs Rust Axum (charterm_server)"
      description="Chuyển từ kiến trúc SSR qua Bun sang Axum server thuần Rust phục vụ Static SPA (dist/client) và 47/47 API routes giúp xóa bỏ toàn bộ node_modules (723 MB) lẫn .pixi (2,7 GB) khỏi production container, giảm 14,9× RAM và tăng tốc phát HTML gấp 570×."
      badge="HẠ TẦNG SERVER · 50 REQUEST WARM"
      footer={
        <>
          <span>
            • Phản hồi trang chủ p50:{" "}
            <strong className="text-emerald-600 dark:text-emerald-400">99,16 ms → 0,174 ms (nhanh hơn 570×)</strong>
          </span>
          <span>
            • Bộ nhớ thường trú:{" "}
            <strong className="text-foreground">172,8 MB → 11,6 MB (giảm 93,3% RAM)</strong>
          </span>
        </>
      }
    >
      <BarChart
        data={SERVER_FOOTPRINT_DATA}
        xDataKey="metric"
        yDomain={[0, 540]}
        height={295}
        cornerRadius={4}
        label="So sánh thời gian khởi động, độ trễ p50 và RAM tiêu thụ giữa Bun SSR và Rust Axum"
      >
        <BarChart.Grid />
        <BarChart.Bar dataKey="bunBefore" color="destructive" />
        <BarChart.Bar dataKey="rustAfter" color="success" />
        <BarChart.XAxis />
        <BarChart.YAxis format={(v) => `${v.toFixed(0)}`} />
        <BarChart.Tooltip
          labels={SERIES_LABELS}
          formatX={(d) => `${d.metric} · ${d.note}`}
          formatValue={(v) => `${v.toFixed(v < 10 ? 3 : 1)}`}
        />
        <BarChart.Legend labels={SERIES_LABELS} />
      </BarChart>
    </BlogChartFrame>
  );
}
