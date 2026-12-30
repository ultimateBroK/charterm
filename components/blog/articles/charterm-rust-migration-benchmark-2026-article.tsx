"use client";

import { useMemo, useState } from "react";
import {
  ActivityIcon,
  CpuIcon,
  GaugeIcon,
  LayersIcon,
  ServerIcon,
  ShieldCheckIcon,
} from "lucide-react";
import {
  ArticleCallout,
  ArticleCard,
  ArticleCodeBlock,
  ArticleDivider,
  ArticleEpigraph,
  ArticleList,
  ArticleParagraph,
  ArticlePillarCard,
  ArticleQuote,
  ArticleSection,
  ArticleSubheading,
  BlogArticleShell,
  type BlogSectionItem,
} from "../blog-article-shell";
import { MermaidDiagram } from "../diagrams/mermaid-diagram";
import { RustMigrationComputeSpeedupChart } from "../diagrams/charts/rust-migration-compute-speedup-chart";
import { RustMigrationServerFootprintChart } from "../diagrams/charts/rust-migration-server-footprint-chart";
import { Badge } from "@/components/panelui/badge";
import { Button } from "@/components/panelui/button";
import { Table } from "@/components/panelui/table";

const SECTIONS: BlogSectionItem[] = [
  {
    id: "toan-canh-cuoc-di-cu-sang-rust",
    label: "Vì sao phải rời Python & Bun SSR?",
    icon: ActivityIcon,
    cat: "Phần 1: Đặt vấn đề",
  },
  {
    id: "kien-truc-sau-crates-rust",
    label: "Kiến trúc hiện tại: 7 crate Rust & 50 API",
    icon: LayersIcon,
    cat: "Phần 2: Kiến trúc 7 Crates",
  },
  {
    id: "so-sanh-compute-ffi-va-cli",
    label: "Số liệu Compute FFI & CLI lúc cutover",
    icon: GaugeIcon,
    cat: "Phần 3: Đo Compute & CLI",
  },
  {
    id: "so-sanh-server-va-dung-luong",
    label: "RAM, tốc độ HTTP & dung lượng thật",
    icon: ServerIcon,
    cat: "Phần 4: Đo Server & RAM",
  },
  {
    id: "bang-doi-chieu-tuong-tac",
    label: "Bảng 15 phép đo theo từng phân hệ",
    icon: CpuIcon,
    cat: "Phần 5: Khám phá số liệu",
  },
  {
    id: "don-dep-hau-cutover-va-luu-y",
    label: "Trạng thái repo hiện tại & lệnh kiểm tra",
    icon: ShieldCheckIcon,
    cat: "Phần 6: Hiện trạng & Kiểm chứng",
  },
];

const ARCH_DIAGRAM = `flowchart LR
  subgraph LEGACY["Trước cutover: Bun SSR + Python/Pixi"]
    direction TB
    L_UI["TanStack Start SSR\\nprod-server.ts (172,8 MB RAM)"]
    L_API["API TypeScript + vòng lặp Date/Intl"]
    L_PY["6 script Python trong .pixi (2,7 GB)\\nsmc_scanner, news, tts, julia, ws"]
    L_UI --> L_API --> L_PY
  end

  subgraph RUST["Hiện tại: 7 crate Rust + Static SPA"]
    direction TB
    R_SRV["charterm_server (Axum 0.8, 19 MB binary)\\n50 API + 12 AI Tools + Static SPA 84 MB"]
    R_CORE["charterm_core (rlib + cdylib 1,3 MB)\\nSMC, PA Backtest, Bias, S/R, ORB, Correlation"]
    R_CURL["charterm_curl (1.059 dòng)\\nlibcurl HTTP/WS FFI dùng chung"]
    R_BINS["4 binary phụ trợ (3,1 MB tổng)\\nws_bridge, news, tts, julia (Julia-2-Flash)"]
    R_SRV --> R_CORE
    R_SRV --> R_CURL
    R_SRV --> R_BINS
  end

  LEGACY -->|"Cutover & mở rộng"| RUST`;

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

const CRATE_SUMMARY_ROWS = [
  {
    crateName: "charterm_server",
    loc: "65.748",
    role: "Server Axum 0.8 phục vụ 50 /api/*, /healthz, /readyz, /metrics, Dual SQLite WAL, 12 công cụ AI, rasterize ảnh SVG/PNG cho Telegram, Gate Demo, Propr và static SPA",
    size: "19 MB",
  },
  {
    crateName: "charterm_core",
    loc: "13.367",
    role: "Lõi SMC, PA Backtest, Bias Audit, Overview, S/R, Correlation, ORB và Strategy Fingerprint (nhúng rlib trong server, xuất cdylib cho Bun FFI)",
    size: "1,3 MB",
  },
  {
    crateName: "charterm_julia",
    loc: "3.147",
    role: "Worker và CLI chạy cục bộ mô hình Julia-2-Flash (kiến trúc Qwen3.5 hybrid, packed int4/int8 safetensors, rayon pool song song)",
    size: "1,2 MB",
  },
  {
    crateName: "charterm_tts",
    loc: "2.606",
    role: "Daemon NDJSON phát âm Kokoro (EN) và Piper (VI) qua ONNX Runtime và eSpeak NG",
    size: "656 KB",
  },
  {
    crateName: "charterm_news",
    loc: "1.925",
    role: "Thu thập và lọc tin vĩ mô đa nguồn (RSS/HTML/Telegram), dùng chung charterm_curl",
    size: "736 KB",
  },
  {
    crateName: "charterm_curl",
    loc: "1.059",
    role: "Crate mới tách riêng, gom binding libcurl HTTP/WebSocket FFI an toàn cho server, news và ws_bridge",
    size: "rlib",
  },
  {
    crateName: "charterm_ws_bridge",
    loc: "254",
    role: "Cầu nối WebSocket cho Propr.xyz dựa trên charterm_curl",
    size: "520 KB",
  },
];

const VERIFY_SNIPPET = `# 1. Chạy bộ test cho cả 7 crate Rust (locked)
cargo test --workspace --locked

# 2. Build gói @auroragl/*, SPA tĩnh (dist/client) và release binaries
bun run build
cargo build --release --workspace --locked

# 3. Chạy server thuần Rust tại port 3000 (tự nạp .env / .env.local)
./target/release/charterm_server`;

export function ChartermRustMigrationBenchmark2026Article() {
  const [catFilter, setCatFilter] = useState<BenchCategory>("all");

  const filteredRows = useMemo(
    () => (catFilter === "all" ? BENCHMARK_ROWS : BENCHMARK_ROWS.filter((r) => r.cat === catFilter)),
    [catFilter],
  );

  return (
    <BlogArticleShell
      themeColor="emerald"
      readTime="12 phút đọc"
      sections={SECTIONS}
    >
      <ArticleEpigraph
        kicker="Kỹ thuật Hệ thống (Rust Migration)"
        quote="Charterm đã bỏ hẳn lớp Bun SSR và 6 script Python/Pixi, gom toàn bộ backend về 7 crate Rust (88.106 dòng code) với 50 route /api/* và 12 công cụ AI thống nhất. Số liệu tốc độ bên dưới giữ nguyên mốc đo Trước vs Sau lúc cutover; phần kiến trúc và dung lượng đã cập nhật theo bản release hiện tại."
        author="Charterm Engineering"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 my-6">
        <ArticlePillarCard pillarNumber={1} kicker="SMC Scan 500 nến" title="1.580× nhanh hơn" badgeColor="emerald">
          Lúc cutover, Python Pixi mất <strong>357,1 ms</strong> vì phải nạp interpreter và pandas. Đường <code>charterm_core</code> FFI chạy xong trong <strong>0,226 ms</strong>.
        </ArticlePillarCard>
        <ArticlePillarCard pillarNumber={2} kicker="Phát HTML (GET /)" title="570× nhanh hơn" badgeColor="emerald">
          Bun SSR render mất <strong>99,164 ms</strong> (p50). <code>charterm_server</code> phát SPA tĩnh kèm gzip LRU trong <strong>0,174 ms</strong>.
        </ArticlePillarCard>
        <ArticlePillarCard pillarNumber={3} kicker="Bias Audit 500 lệnh" title="66,4× nhanh hơn" badgeColor="blue">
          Bỏ vòng lặp <code>O(N²)</code> và parse ngày giờ liên tục trong JS giúp thời gian giảm từ <strong>58,334 ms xuống 0,879 ms</strong>.
        </ArticlePillarCard>
        <ArticlePillarCard pillarNumber={4} kicker="RAM Server & Binary" title="14,9× nhẹ RAM" badgeColor="indigo">
          RAM thường trú lúc cutover giảm từ <strong>172,8 MB xuống 11,6 MB</strong>. Bản release hiện tại gồm 6 file thực thi/shared-lib nặng tổng <strong>24 MB</strong>.
        </ArticlePillarCard>
      </div>

      <ArticleSection
        id="toan-canh-cuoc-di-cu-sang-rust"
        title="Vì sao một Trading Terminal phải rời Python & Bun SSR?"
        subtitle="Ba nút thắt thực tế khi ghép TypeScript SSR với các worker Python chạy qua Pixi"
        icon={ActivityIcon}
      >
        <ArticleCard>
          <ArticleParagraph>
            Ở bản đầu, Charterm chạy trên ba lớp runtime chồng lên nhau: giao diện TanStack Start render SSR qua Bun (<code>scripts/prod-server.ts</code>), logic tính toán viết bằng TypeScript, và 6 script Python nằm trong môi trường Pixi cho SMC, tin vĩ mô, neural TTS, WebSocket bridge và mô hình quyết định. Cách ghép này giúp dựng tính năng rất nhanh, nhưng khi dùng thật thì ba điểm nghẽn lộ rõ ngay:
          </ArticleParagraph>

          <ArticleList ordered>
            <li>
              <strong>Khởi tạo subprocess Python và Pixi quá chậm:</strong> mỗi lần gọi <code>pixi run python ...</code> để quét 500 nến SMC hay lấy tin vĩ mô đã mất <strong>357 ms đến 835 ms</strong> chỉ để dựng môi trường, chưa nói nạp PyTorch tốn tới <strong>5.615 ms</strong>.
            </li>
            <li>
              <strong>Parse ngày giờ và thuật toán <code>O(N²)</code> trong JS/TS:</strong> kiểm tra 6 thiên kiến hành vi (Revenge, FOMO, Disposition…) trên 500 lệnh MT5 hay backtest cuộn 1.000 nến phải gọi <code>new Date(...)</code> và <code>Intl.DateTimeFormat</code> hàng chục nghìn lần, kéo độ trễ lên <strong>48 đến 87 ms</strong> mỗi lượt.
            </li>
            <li>
              <strong>Bản đóng gói production nặng và tốn RAM:</strong> container cũ phải gánh <code>node_modules</code> (<strong>723 MB</strong>) cùng <code>.pixi</code> (<strong>2,7 GB</strong>), và riêng tiến trình Bun SSR ngốn <strong>172,8 MB</strong> RAM chỉ để phục vụ HTML và API.
            </li>
          </ArticleList>

          <ArticleQuote quote="Lý do chuyển sang Rust rất thực tế: cắt bỏ thời gian chờ interpreter và IPC, nhưng vẫn giữ tương thích dữ liệu với Dual SQLite và giao diện React hiện có." />
        </ArticleCard>
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="kien-truc-sau-crates-rust"
        title="Kiến trúc hiện tại: 7 crate Rust & 50 route /api/*"
        subtitle="Từ bản cutover 6 crate ban đầu, repo đã tách thêm charterm_curl và nâng Julia lên Julia-2-Flash"
        icon={LayersIcon}
      >
        <ArticleCard>
          <ArticleParagraph>
            Sau đợt cutover đầu (6 crate, 47 API), workspace Rust đã lớn lên thành <strong>7 crate</strong> với <strong>88.106 dòng code Rust</strong> dưới thư mục <code>crates/</code>. Profile release trong <code>Cargo.toml</code> hiện đặt <code>opt-level = 3</code>, <code>lto = false</code>, <code>codegen-units = 16</code> và <code>strip = &quot;symbols&quot;</code> để cân bằng tốc độ biên dịch lặp lại với kích thước binary chấp nhận được. Phía trình duyệt (khoảng 309K dòng TS/TSX không tính file test trong <code>components/</code>, <code>src/</code>, <code>lib/</code> và <code>packages/</code>) build ra static SPA <strong>84 MB</strong> tại <code>dist/client</code>.
          </ArticleParagraph>

          <MermaidDiagram
            title="So sánh kiến trúc trước cutover và workspace 7 crate Rust hiện tại"
            chart={ARCH_DIAGRAM}
          />

          <ArticleSubheading
            id="ff-nhi-phan-charterm-core"
            badge="2.1"
            title="charterm_core: truyền buffer nhị phân Float64Array thay vì JSON"
          />
          <ArticleParagraph>
            Thay vì biến hàng nghìn cây nến thành chuỗi JSON rồi parse lại ở phía Rust, <code>lib/forex/native-core.ts</code> xếp dữ liệu OHLCV thẳng vào <code>Float64Array</code> liên tiếp trong bộ nhớ và chuyển con trỏ sang <code>libcharterm_core.so</code> qua Bun FFI (<code>dlopen</code>). Các hàm như <code>charterm_smc_scan_binary</code>, <code>charterm_pa_backtest_binary</code>, <code>charterm_bias_audit_binary</code> và <code>charterm_trade_overview_binary</code> đọc trực tiếp vùng nhớ đó, còn trong bản server production thì <code>charterm_core</code> được link tĩnh dưới dạng <code>rlib</code>.
          </ArticleParagraph>

          <ArticleSubheading
            id="axum-charterm-server"
            badge="2.2"
            title="charterm_server: Axum 0.8, Dual SQLite WAL và 12 công cụ AI"
          />
          <ArticleParagraph>
            <code>charterm_server</code> giờ gánh toàn bộ <strong>50 route <code>/api/*</code></strong> cùng <code>/healthz</code>, <code>/readyz</code> và <code>/metrics</code>. Phần AI trong <code>crates/charterm_server/src/ai/</code> phục vụ <strong>12 công cụ thống nhất</strong> (giới hạn <code>MAX_TOOL_STEPS = 8</code>), giữ nguyên DeepSeek KV prompt cache, <code>reasoning_content</code> và luồng SSE chuẩn AI SDK v7 cho <code>@assistant-ui/react</code>. Mọi truy vấn <code>rusqlite</code> đều chạy trong <code>tokio::task::spawn_blocking</code> để không chặn event loop và không giữ mutex qua điểm <code>.await</code>.
          </ArticleParagraph>

          <ArticleSubheading
            id="crate-moi-charterm-curl-julia"
            badge="2.3"
            title="Hai thay đổi lớn sau cutover: charterm_curl và Julia-2-Flash"
          />
          <ArticleParagraph>
            Khi mở rộng Propr WebSocket và 20 nguồn tin vĩ mô, việc lặp lại mã FFI <code>libcurl</code> ở từng binary bắt đầu khó bảo trì. Repo đã tách riêng crate <code>charterm_curl</code> (1.059 dòng) để <code>server</code>, <code>news</code> và <code>ws_bridge</code> dùng chung một lớp HTTP/WS đã kiểm thử giới hạn kích thước phản hồi và header. Cùng lúc, <code>charterm_julia</code> được nâng từ bản Julia-1 cũ lên worker cục bộ <strong>Julia-2-Flash</strong> (kiến trúc Qwen3.5 hybrid, đọc checkpoint packed int4/int8 safetensors và chạy nhánh suy luận song song qua rayon pool).
          </ArticleParagraph>

          <div
            data-slot="table-flush"
            className="mt-4 -mx-3.5 -mb-3.5 sm:-mx-5 sm:-mb-5 border-t border-border-subtle"
          >
            <Table framed>
              <Table.Header>
                <Table.Row>
                  <Table.Head className="w-[1%] whitespace-nowrap">Crate</Table.Head>
                  <Table.Head align="end" className="w-[1%] whitespace-nowrap">Dòng Rust</Table.Head>
                  <Table.Head>Vai trò hiện tại trong workspace</Table.Head>
                  <Table.Head align="end" className="w-[1%] whitespace-nowrap">
                    Release
                  </Table.Head>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {CRATE_SUMMARY_ROWS.map((row) => (
                  <Table.Row key={row.crateName}>
                    <Table.Cell className="whitespace-nowrap font-mono text-[13px] font-semibold text-emerald-600 dark:text-emerald-400">
                      {row.crateName}
                    </Table.Cell>
                    <Table.Cell align="end" className="whitespace-nowrap font-mono text-[12.5px] tabular-nums text-muted-foreground">
                      {row.loc}
                    </Table.Cell>
                    <Table.Cell className="text-[13px] leading-snug text-foreground/90">
                      {row.role}
                    </Table.Cell>
                    <Table.Cell align="end" className="whitespace-nowrap font-mono text-[13px] tabular-nums text-foreground/90">
                      {row.size}
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          </div>
        </ArticleCard>
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="so-sanh-compute-ffi-va-cli"
        title="Số liệu Compute FFI & CLI lúc cutover"
        subtitle="Đo trung vị 5 lượt chạy Trước vs Sau trên cùng máy Linux x86_64"
        icon={GaugeIcon}
      >
        <ArticleCard>
          <ArticleParagraph>
            Vì các script Python cũ và <code>app/api</code> đã được gỡ khỏi repo, các biểu đồ tốc độ bên dưới giữ nguyên số đo thực tế ghi nhận lúc cutover (dùng cờ <code>CHARTERM_FORCE_TS=1</code> để so TS với Rust FFI trên cùng 500 đến 1.000 nến và 500 lệnh MT5, và chạy <code>pixi run python ...</code> đối chiếu với binary trong <code>target/release/</code>).
          </ArticleParagraph>

          <RustMigrationComputeSpeedupChart />

          <ArticleCallout title="Mọi tác vụ terminal chính đều rơi xuống dưới 1 ms">
            Quét cấu trúc SMC (<strong>0,226 ms</strong>), dò Support/Resistance AIO (<strong>0,032 ms</strong>), tính ma trận tương quan 4 cặp (<strong>0,229 ms</strong>) và audit 6 thiên kiến hành vi trên 500 lệnh (<strong>0,879 ms</strong>) đều xong trong dưới 1 millisecond. Phép thử <code>Julia-1 0.5B</code> lúc cutover cũng giảm từ <strong>5,62 giây</strong> (Python + PyTorch) xuống <strong>0,98 giây</strong> (Rust BLAS); bản hiện tại đã chuyển sang <code>Julia-2-Flash</code> với pool rayon song song.
          </ArticleCallout>
        </ArticleCard>
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="so-sanh-server-va-dung-luong"
        title="RAM, tốc độ HTTP & dung lượng thật"
        subtitle="Giữ mốc đo runtime lúc cutover và cập nhật dung lượng binary sau khi thêm tính năng"
        icon={ServerIcon}
      >
        <ArticleCard>
          <ArticleParagraph>
            Khi chạy thử hai cổng localhost riêng biệt (50 request ấm sau khi boot) ở thời điểm cutover, <code>charterm_server</code> khởi động trong <strong>12,5 ms</strong> thay vì <strong>492,3 ms</strong> của Bun SSR, và mức RAM <code>VmRSS</code> nằm quanh <strong>11,6 MB</strong> thay vì <strong>172,8 MB</strong> (giảm <strong>93,3%</strong>).
          </ArticleParagraph>

          <RustMigrationServerFootprintChart />

          <ArticleParagraph>
            Điểm đáng nói thẳng: sau khi <code>charterm_server</code> nhận thêm động cơ Gate Demo, cổng Propr.xyz, rasterizer biểu đồ SVG/PNG thuần Rust cho Telegram và hệ thống log quan sát mặc định, file binary release đã tăng từ <strong>13 MB</strong> lúc mới cutover lên <strong>19 MB</strong> hôm nay (tổng 6 file thực thi và <code>libcharterm_core.so</code> là <strong>24 MB</strong>, riêng <code>charterm_julia</code> là <strong>1,2 MB</strong>). Trong <code>Dockerfile</code>, image <code>debian:bookworm-slim</code> giờ có hai cấu hình: mặc định <code>WITH_LOCAL_AI=1</code> (đủ TTS và Julia) và bản gọn <code>WITH_LOCAL_AI=0</code> chỉ phục vụ web/API.
          </ArticleParagraph>
        </ArticleCard>
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="bang-doi-chieu-tuong-tac"
        title="Bảng 15 phép đo theo từng phân hệ"
        subtitle="Lọc nhanh theo Compute FFI, CLI/AI hoặc HTTP Server (số liệu mốc cutover)"
        icon={CpuIcon}
      >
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
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="don-dep-hau-cutover-va-luu-y"
        title="Trạng thái repo hiện tại & lệnh kiểm tra"
        subtitle="Thứ gì đã gỡ hẳn, thứ gì vẫn giữ trên máy dev và cách tự chạy lại toàn bộ kiểm thử"
        icon={ShieldCheckIcon}
      >
        <ArticleCard>
          <ArticleParagraph>
            Kiểm tra trực tiếp trên cây thư mục hiện tại cho thấy phần lớn lớp legacy đã biến mất thật, nhưng một vài thư mục phục vụ phát triển và AI cục bộ vẫn nằm trên máy dev:
          </ArticleParagraph>

          <ArticleList>
            <li>
              Đã gỡ khỏi repo: <code>app/api</code>, <code>scripts/prod-server.ts</code>, 6 script worker Python và môi trường <code>.pixi/</code> không còn tồn tại trên đĩa.
            </li>
            <li>
              Vẫn giữ cho môi trường dev và tính năng TTS cục bộ: <code>.cache/tts/</code> (<strong>398 MB</strong> chứa model ONNX Kokoro/Piper), <code>target/debug</code> (<strong>8,0 GB</strong> do chạy <code>cargo test</code>) và <code>dist/server</code> (<strong>37 MB</strong> sinh ra kèm bước SSR của <code>rsbuild build</code>).
            </li>
            <li>
              Phạm vi còn dùng Python: chỉ còn các script tiện ích offline trong <code>scripts/</code> dùng để xuất tài liệu HTML hoặc xử lý âm thanh, không nằm trong đường chạy production.
            </li>
          </ArticleList>

          <ArticleCodeBlock
            title="Lệnh kiểm chứng và chạy production server Rust"
            language="bash"
            code={VERIFY_SNIPPET}
          />
        </ArticleCard>
      </ArticleSection>
    </BlogArticleShell>
  );
}
