"use client";

import { useMemo, useState } from "react";
import { ArticleCard } from "@/components/blog/blog-article-shell";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Table } from "@/components/panelui/table";

type BenchCategory = "all" | "ffi" | "cli" | "server";

type BenchRow = {
  id: string;
  cat: Exclude<BenchCategory, "all">;
  catLabel: string;
  workload: string;
  method: string;
  beforeText: string;
  afterText: string;
  speedup: string;
  ratio: number;
};

const BENCHMARK_ROWS: BenchRow[] = [
  {
    id: "smc-scan",
    cat: "ffi",
    catLabel: "Compute FFI",
    workload: "SMC Scan (500 nến)",
    method: "scripts/smc_scanner.py (Pixi) sang charterm_core binary FFI",
    beforeText: "357,1 ms",
    afterText: "0,226 ms",
    speedup: "1.580×",
    ratio: 1580,
  },
  {
    id: "news-help",
    cat: "cli",
    catLabel: "CLI & AI",
    workload: "News Scraper Cold Start (--help)",
    method: "pixi run python fetch_forex_news.py sang charterm_news",
    beforeText: "835,5 ms",
    afterText: "1,46 ms",
    speedup: "572×",
    ratio: 572,
  },
  {
    id: "root-p50",
    cat: "server",
    catLabel: "Server & HTTP",
    workload: "GET / HTML Shell (p50, 50 req)",
    method: "Bun SSR (prod-server.ts) sang charterm_server Static SPA",
    beforeText: "99,164 ms",
    afterText: "0,174 ms",
    speedup: "570×",
    ratio: 570,
  },
  {
    id: "bias-audit",
    cat: "ffi",
    catLabel: "Compute FFI",
    workload: "Behavioral Bias Audit (500 lệnh)",
    method: "TS O(N²) sweep sang charterm_bias_audit_binary O(N log N)",
    beforeText: "58,334 ms",
    afterText: "0,879 ms",
    speedup: "66,4×",
    ratio: 66.4,
  },
  {
    id: "cold-start-root",
    cat: "server",
    catLabel: "Server & HTTP",
    workload: "Server Cold Start đến 200 OK (/)",
    method: "bun run scripts/prod-server.ts sang ./target/release/charterm_server",
    beforeText: "492,3 ms",
    afterText: "12,5 ms",
    speedup: "39,4×",
    ratio: 39.4,
  },
  {
    id: "tts-vi",
    cat: "cli",
    catLabel: "CLI & AI",
    workload: "Neural TTS Tiếng Việt (Piper)",
    method: "tts_worker.py (cold+EN 1.620,1 ms) sang charterm_tts warm VI",
    beforeText: "1.620,1 ms",
    afterText: "65,7 ms",
    speedup: "24,7×",
    ratio: 24.7,
  },
  {
    id: "trading-overview",
    cat: "ffi",
    catLabel: "Compute FFI",
    workload: "Trading Overview Analytics (500 lệnh)",
    method: "TS Date/Intl loop sang charterm_trade_overview_binary",
    beforeText: "17,485 ms",
    afterText: "0,790 ms",
    speedup: "22,1×",
    ratio: 22.1,
  },
  {
    id: "rss-ram",
    cat: "server",
    catLabel: "Server & HTTP",
    workload: "Bộ nhớ thường trú VmRSS (/)",
    method: "Bun SSR runtime (172,8 MB) sang charterm_server (11,6 MB)",
    beforeText: "172,8 MB",
    afterText: "11,6 MB",
    speedup: "14,9×",
    ratio: 14.9,
  },
  {
    id: "cold-start-api",
    cat: "server",
    catLabel: "Server & HTTP",
    workload: "Server Cold Start đến 200 OK (API)",
    method: "/api/desk/session readiness (134,5 ms xuống 11,5 ms)",
    beforeText: "134,5 ms",
    afterText: "11,5 ms",
    speedup: "11,7×",
    ratio: 11.7,
  },
  {
    id: "sr-aio",
    cat: "ffi",
    catLabel: "Compute FFI",
    workload: "Support & Resistance AIO (500 nến)",
    method: "computeSupportResistanceTs sang charterm_sr_binary",
    beforeText: "0,374 ms",
    afterText: "0,032 ms",
    speedup: "11,7×",
    ratio: 11.7,
  },
  {
    id: "api-session-p50",
    cat: "server",
    catLabel: "Server & HTTP",
    workload: "GET /api/desk/session (p50, 50 req)",
    method: "Bun HTTP router sang Axum 0.8 router",
    beforeText: "0,873 ms",
    afterText: "0,132 ms",
    speedup: "6,6×",
    ratio: 6.6,
  },
  {
    id: "pa-backtest",
    cat: "ffi",
    catLabel: "Compute FFI",
    workload: "Price Action Rolling Backtest (1.000 nến)",
    method: "runPriceActionBacktest TS sang charterm_pa_backtest_binary",
    beforeText: "48,867 ms",
    afterText: "8,183 ms",
    speedup: "6,0×",
    ratio: 6.0,
  },
  {
    id: "julia-inference",
    cat: "cli",
    catLabel: "CLI & AI",
    workload: "Julia-1 0.5B Meta-Filter (mốc cutover)",
    method: "julia_meta_filter.py (PyTorch) sang charterm_julia BLAS (bản hiện tại đã nâng lên Julia-2-Flash)",
    beforeText: "5.615,2 ms",
    afterText: "982,5 ms",
    speedup: "5,7×",
    ratio: 5.7,
  },
  {
    id: "ict-smc",
    cat: "ffi",
    catLabel: "Compute FFI",
    workload: "ICT SMC Analysis (500 nến)",
    method: "analyzeSmcTs sang charterm_ict_smc_binary",
    beforeText: "0,329 ms",
    afterText: "0,067 ms",
    speedup: "4,9×",
    ratio: 4.9,
  },
  {
    id: "correlation",
    cat: "ffi",
    catLabel: "Compute FFI",
    workload: "Pearson Correlation (4 cặp × 500 nến)",
    method: "computeCorrelationMatrixTs sang charterm_correlation_binary",
    beforeText: "0,489 ms",
    afterText: "0,229 ms",
    speedup: "2,1×",
    ratio: 2.1,
  },
];

export function RustBenchTableWidget() {
  const [catFilter, setCatFilter] = useState<BenchCategory>("all");

  const filteredRows = useMemo(
    () => (catFilter === "all" ? BENCHMARK_ROWS : BENCHMARK_ROWS.filter((r) => r.cat === catFilter)),
    [catFilter],
  );

  return (
        <ArticleCard className="p-0 sm:p-0 space-y-0 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-border-subtle">
            <div role="group" aria-label="Lọc phép đo theo phân hệ" className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "all", label: "Tất cả", count: BENCHMARK_ROWS.length },
                  { id: "ffi", label: "Compute FFI", count: BENCHMARK_ROWS.filter((r) => r.cat === "ffi").length },
                  { id: "cli", label: "CLI & AI", count: BENCHMARK_ROWS.filter((r) => r.cat === "cli").length },
                  { id: "server", label: "Server & HTTP", count: BENCHMARK_ROWS.filter((r) => r.cat === "server").length },
                ] as const
              ).map((tab) => {
                const active = catFilter === tab.id;
                return (
                  <Button
                    key={tab.id}
                    variant="outline"
                    size="sm"
                    shape="pill"
                    data-blog-pill=""
                    aria-pressed={active}
                    onClick={() => setCatFilter(tab.id)}
                    className="gap-1.5 px-3 text-[12.5px] font-medium text-muted-foreground"
                  >
                    <span>{tab.label}</span>
                    <span className="font-mono text-[11px] tabular-nums opacity-75">({tab.count})</span>
                  </Button>
                );
              })}
            </div>

            <span className="font-mono text-[12px] tabular-nums text-muted-foreground shrink-0">
              Hiển thị {filteredRows.length}/{BENCHMARK_ROWS.length} phép đo
            </span>
          </div>

          <div data-slot="table-flush">
            <Table framed>
              <Table.Header>
                <Table.Row>
                  <Table.Head className="w-[1%] whitespace-nowrap">Phân hệ</Table.Head>
                  <Table.Head>Tác vụ &amp; Cách đo</Table.Head>
                  <Table.Head align="end" className="w-[1%] whitespace-nowrap">
                    Trước
                  </Table.Head>
                  <Table.Head align="end" className="w-[1%] whitespace-nowrap">
                    Sau (Rust)
                  </Table.Head>
                  <Table.Head align="end" className="w-[1%] whitespace-nowrap">
                    Tăng tốc
                  </Table.Head>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {filteredRows.map((row) => (
                  <Table.Row key={row.id}>
                    <Table.Cell className="whitespace-nowrap">
                      <Badge variant="outline" className="font-mono text-[11px] whitespace-nowrap">
                        {row.catLabel}
                      </Badge>
                    </Table.Cell>
                    <Table.Cell className="min-w-0">
                      <div className="text-[13.5px] font-medium leading-snug text-foreground">
                        {row.workload}
                      </div>
                      <div className="mt-0.5 font-mono text-[11.5px] leading-snug text-muted-foreground">
                        {row.method}
                      </div>
                    </Table.Cell>
                    <Table.Cell
                      align="end"
                      className="font-mono text-[13px] tabular-nums text-amber-600 dark:text-amber-400 whitespace-nowrap"
                    >
                      {row.beforeText}
                    </Table.Cell>
                    <Table.Cell
                      align="end"
                      className="font-mono text-[13px] tabular-nums font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap"
                    >
                      {row.afterText}
                    </Table.Cell>
                    <Table.Cell
                      align="end"
                      className="font-mono text-[13px] tabular-nums font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap"
                    >
                      {row.speedup}
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          </div>
        </ArticleCard>
  );
}
