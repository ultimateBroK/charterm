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
    label: "Bức tranh toàn cảnh: Vì sao một Trading Terminal phải rời Python & Bun SSR?",
    icon: ActivityIcon,
    cat: "Phần 1 · Đặt vấn đề",
  },
  {
    id: "kien-truc-sau-crates-rust",
    label: "Kiến trúc mới gồm 6 Crates Rust: Từ FFI không cấp phát thừa đến 47/47 API Routes",
    icon: LayersIcon,
    cat: "Phần 2 · Kiến trúc 6 Crates",
  },
  {
    id: "so-sanh-compute-ffi-va-cli",
    label: "Thực nghiệm Compute FFI & CLI/AI: Tăng tốc từ 2,1× đến 1.580×",
    icon: GaugeIcon,
    cat: "Phần 3 · Đo Compute & CLI",
  },
  {
    id: "so-sanh-server-va-dung-luong",
    label: "Hạ tầng Server & Dung lượng: Từ 3,4+ GB & 172,8 MB RAM xuống 16,8 MB & 11,6 MB",
    icon: ServerIcon,
    cat: "Phần 4 · Đo Server & RAM",
  },
  {
    id: "bang-doi-chieu-tuong-tac",
    label: "Bảng đối chiếu 14 phép đo trực tiếp theo từng phân hệ",
    icon: CpuIcon,
    cat: "Phần 5 · Khám phá số liệu",
  },
  {
    id: "don-dep-hau-cutover-va-luu-y",
    label: "Dọn dẹp ~9,0 GB hậu cutover, những điểm cần giữ lại & Lệnh tái kiểm chứng",
    icon: ShieldCheckIcon,
    cat: "Phần 6 · Hậu kiểm & Dọn dẹp",
  },
];

const ARCH_DIAGRAM = `flowchart LR
  subgraph LEGACY["Trước: Runtime phân mảnh (Bun + Pixi/Python)"]
    direction TB
    L_UI["TanStack Start SSR\\nprod-server.ts (172,8 MB RAM)"]
    L_API["47 app/api/*.ts + TS Compute\\nDate/Intl O(N²)"]
    L_PY["6 Python Scripts via Pixi (2,7 GB)\\nsmc_scanner · news · tts · julia · ws"]
    L_UI --> L_API --> L_PY
  end

  subgraph RUST["Sau: Workspace 6 Crates Rust + Static SPA"]
    direction TB
    R_SRV["charterm_server (Axum 0.8 · 11,6 MB RAM)\\nStatic SPA dist/client + 47 API + 13 AI Tools"]
    R_CORE["charterm_core (cdylib · Float64Array FFI)\\nSMC · PA Backtest · Bias Audit · S/R · Correlation"]
    R_BINS["4 Binaries độc lập (Zero Python)\\nws_bridge · charterm_news · charterm_tts · charterm_julia"]
    R_SRV --> R_CORE
    R_SRV --> R_BINS
  end

  LEGACY -->|"95 commits · feat/rust-server"| RUST`;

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
    method: "scripts/smc_scanner.py (Pixi) → charterm_core binary FFI",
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
    method: "pixi run python fetch_forex_news.py → charterm_news",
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
    method: "Bun SSR (prod-server.ts) → charterm_server Static SPA",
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
    method: "TS O(N²) sweep → charterm_bias_audit_binary O(N log N)",
    beforeText: "58,334 ms",
    afterText: "0,879 ms",
    speedup: "66,4×",
    ratio: 66.4,
  },
  {
    id: "cold-start-root",
    cat: "server",
    catLabel: "Server & HTTP",
    workload: "Server Cold Start → 200 OK (/)",
    method: "bun run scripts/prod-server.ts → ./target/release/charterm_server",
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
    method: "tts_worker.py (cold+EN 1.620,1 ms) → charterm_tts warm VI",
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
    method: "TS Date/Intl loop → charterm_trade_overview_binary",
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
    method: "Bun SSR runtime (172,8 MB) → charterm_server (11,6 MB)",
    beforeText: "172,8 MB",
    afterText: "11,6 MB",
    speedup: "14,9×",
    ratio: 14.9,
  },
  {
    id: "cold-start-api",
    cat: "server",
    catLabel: "Server & HTTP",
    workload: "Server Cold Start → 200 OK (API)",
    method: "/api/desk/session readiness (134,5 ms → 11,5 ms)",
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
    method: "computeSupportResistanceTs → charterm_sr_binary",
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
    method: "Bun HTTP router → Axum 0.8 router",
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
    method: "runPriceActionBacktest TS → charterm_pa_backtest_binary",
    beforeText: "48,867 ms",
    afterText: "8,183 ms",
    speedup: "6,0×",
    ratio: 6.0,
  },
  {
    id: "julia-inference",
    cat: "cli",
    catLabel: "CLI & AI",
    workload: "Julia-1 0.5B Meta-Filter Inference",
    method: "julia_meta_filter.py (PyTorch) → charterm_julia (BLAS)",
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
    method: "analyzeSmcTs → charterm_ict_smc_binary",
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
    method: "computeCorrelationMatrixTs → charterm_correlation_binary",
    beforeText: "0,489 ms",
    afterText: "0,229 ms",
    speedup: "2,1×",
    ratio: 2.1,
  },
];

const CRATE_SUMMARY_ROWS = [
  {
    crateName: "charterm_core",
    role: "Thư viện cdylib (libcharterm_core.so) cho Bun FFI & charterm_server",
    replaces: "SMC, PA Backtest, Bias Audit, Overview, S/R, Correlation, ORB, Fingerprint",
    size: "1,3 MB",
  },
  {
    crateName: "charterm_server",
    role: "HTTP/SSE Axum 0.8 + Dual SQLite WAL + 47/47 API + 13 AI Chat Tools + Static SPA",
    replaces: "scripts/prod-server.ts + 47 route trong app/api/** + Bun SSR",
    size: "13 MB",
  },
  {
    crateName: "charterm_ws_bridge",
    role: "WebSocket bridge dùng libcurl FFI cho Propr.xyz",
    replaces: "scripts/propr_ws_bridge.py",
    size: "496 KB",
  },
  {
    crateName: "charterm_news",
    role: "Crawler & phân tích tin tức vĩ mô đa nguồn (RSS/HTML) không cần Pixi",
    replaces: "scripts/fetch_forex_news.py",
    size: "676 KB",
  },
  {
    crateName: "charterm_tts",
    role: "Daemon NDJSON phát âm Kokoro (EN) & Piper (VI) qua ORT + eSpeak FFI",
    replaces: "scripts/tts_worker.py",
    size: "624 KB",
  },
  {
    crateName: "charterm_julia",
    role: "Suy luận mô hình ngôn ngữ Julia-1 0.5B Safetensors thuần BLAS/Rust",
    replaces: "scripts/julia_meta_filter.py (PyTorch)",
    size: "712 KB",
  },
];

const VERIFY_SNIPPET = `# 1. Kiểm tra toàn bộ workspace Rust (6 crates, offline locked)
cargo test --workspace --locked --offline

# 2. Build static SPA + toàn bộ release binaries
bun run build:prod

# 3. Khởi chạy server pure-Rust tại port 3000 (tự load .env / .env.local)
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
        kicker="Kỹ thuật Hệ thống · Rust Migration"
        quote="95 commits trên nhánh feat/rust-server đã chuyển toàn bộ lõi tính toán, công cụ CLI/AI và 47 API routes của Charterm từ Bun/TypeScript + Python/Pixi sang 6 workspace crates Rust. Toàn bộ số liệu dưới đây được đo trực tiếp Trước vs Sau trên cùng một máy Linux x86_64."
        author="Charterm Engineering"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 my-6">
        <ArticlePillarCard pillarNumber={1} kicker="SMC Scan 500 nến" title="1.580× nhanh hơn" badgeColor="emerald">
          Python Pixi mất <strong>357,1 ms</strong> vì phải nạp interpreter và pandas; <code>charterm_core</code> FFI xử lý trong <strong>0,226 ms</strong>.
        </ArticlePillarCard>
        <ArticlePillarCard pillarNumber={2} kicker="Phát HTML (GET /)" title="570× nhanh hơn" badgeColor="emerald">
          Bun SSR render mất <strong>99,164 ms</strong> (p50); <code>charterm_server</code> phát static SPA + gzip LRU trong <strong>0,174 ms</strong>.
        </ArticlePillarCard>
        <ArticlePillarCard pillarNumber={3} kicker="Bias Audit 500 lệnh" title="66,4× nhanh hơn" badgeColor="blue">
          Loại bỏ vòng lặp <code>O(N²)</code> và parse chuỗi ngày tháng trong JS: <strong>58,334 ms → 0,879 ms</strong>.
        </ArticlePillarCard>
        <ArticlePillarCard pillarNumber={4} kicker="RAM Server & Image" title="14,9× nhẹ RAM" badgeColor="indigo">
          Bộ nhớ thường trú giảm từ <strong>172,8 MB → 11,6 MB</strong>; 6 binary Rust chỉ nặng tổng cộng <strong>16,8 MB</strong>.
        </ArticlePillarCard>
      </div>

      <ArticleSection
        id="toan-canh-cuoc-di-cu-sang-rust"
        title="Bức tranh toàn cảnh: Vì sao một Trading Terminal phải rời Python & Bun SSR?"
        subtitle="Ba nút thắt thực tế khi ghép TypeScript SSR với các worker Python chạy qua Pixi"
        icon={ActivityIcon}
      >
        <ArticleCard>
          <ArticleParagraph>
            Trước khi chuyển sang Rust, Charterm hoạt động trên ba lớp runtime chồng lên nhau: giao diện TanStack Start render SSR qua Bun (<code>scripts/prod-server.ts</code>), tầng tính toán Price Action / Portfolio bằng TypeScript, và 6 script Python chạy trong môi trường Pixi cho SMC, tin tức vĩ mô, neural TTS, WebSocket bridge và mô hình quyết định Julia-1. Kiến trúc ghép nối này giúp phát triển tính năng rất nhanh ở giai đoạn đầu, nhưng nhanh chóng bộc lộ ba điểm nghẽn chí mạng khi chạy thực chiến:
          </ArticleParagraph>

          <ArticleList ordered>
            <li>
              <strong>Chi phí khởi tạo subprocess Python + Pixi quá lớn:</strong> Mỗi lần gọi <code>pixi run python ...</code> để quét 500 nến SMC hay lấy tin tức vĩ mô, thời gian khởi động môi trường đã ngốn từ <strong>357 ms đến 835 ms</strong> — thậm chí lên tới <strong>5.615 ms</strong> khi nạp PyTorch cho <code>julia_meta_filter.py</code>.
            </li>
            <li>
              <strong>Áp lực parse ngày giờ và thuật toán <code>O(N²)</code> trong JS/TS:</strong> Các bài toán tưởng chừng nhẹ như kiểm tra 6 thiên kiến hành vi (Revenge, FOMO, Disposition…) trên 500 lệnh MT5 hay backtest cuộn 1.000 nến phải gọi <code>new Date(...)</code> và <code>Intl.DateTimeFormat</code> hàng chục nghìn lần, kéo độ trễ lên <strong>48–87 ms</strong> mỗi lượt tính.
            </li>
            <li>
              <strong>Container production cồng kềnh và tốn RAM:</strong> Ảnh runtime cũ buộc phải mang theo <code>node_modules</code> (<strong>723 MB</strong>) và môi trường <code>.pixi</code> (<strong>2,7 GB</strong>), đồng thời tiến trình Bun SSR tiêu tốn <strong>172,8 MB</strong> RAM chỉ để phục vụ giao diện tĩnh và API.
            </li>
          </ArticleList>

          <ArticleQuote quote="Mục tiêu của cuộc di cư sang Rust không phải là viết lại mọi dòng code cho đẹp, mà là triệt tiêu hoàn toàn độ trễ IPC/interpreter, giữ nguyên 100% tính tương thích dữ liệu (differential parity) với Dual SQLite và React UI hiện có." />
        </ArticleCard>
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="kien-truc-sau-crates-rust"
        title="Kiến trúc mới gồm 6 Crates Rust: Từ FFI không cấp phát thừa đến 47/47 API Routes"
        subtitle="Mọi nhánh fallback cũ được thay thế bằng workspace Rust thống nhất chạy với --locked"
        icon={LayersIcon}
      >
        <ArticleCard>
          <ArticleParagraph>
            Toàn bộ hệ thống backend và compute engine giờ đây nằm gọn trong 6 workspace crates dưới thư mục <code>crates/</code>, biên dịch bằng profile release <code>opt-level = 3</code>, <code>lto = &quot;thin&quot;</code>, <code>strip = &quot;symbols&quot;</code>. Toàn bộ React UI (~221K dòng code trong <code>components/</code> và <code>src/</code>) được build thành Static SPA thuần túy tại <code>dist/client</code>.
          </ArticleParagraph>

          <MermaidDiagram
            title="Kiến trúc trước và sau khi chuyển sang workspace 6 crates Rust"
            chart={ARCH_DIAGRAM}
          />

          <ArticleSubheading
            id="ff-nhi-phan-charterm-core"
            badge="2.1"
            title="charterm_core: Truyền buffer nhị phân Float64Array thay vì serialize JSON đầu vào"
          />
          <ArticleParagraph>
            Thay vì đóng gói hàng nghìn cây nến thành chuỗi JSON khổng lồ rồi parse lại ở phía Rust, <code>lib/forex/native-core.ts</code> nén dữ liệu OHLCV trực tiếp thành <code>Float64Array</code> liên tiếp trong bộ nhớ và truyền con trỏ sang <code>charterm_core</code> qua Bun FFI (<code>dlopen</code>). Các hàm như <code>charterm_smc_scan_binary</code>, <code>charterm_pa_backtest_binary</code>, <code>charterm_bias_audit_binary</code> và <code>charterm_trade_overview_binary</code> đọc thẳng lát cắt bộ nhớ zero-copy và trả kết quả gọn nhẹ về caller.
          </ArticleParagraph>

          <ArticleSubheading
            id="axum-charterm-server"
            badge="2.2"
            title="charterm_server: Axum 0.8, Dual SQLite WAL và 13 công cụ AI Chat streaming"
          />
          <ArticleParagraph>
            <code>charterm_server</code> thay thế đồng thời cả <code>scripts/prod-server.ts</code> lẫn toàn bộ 47 API routes trong <code>app/api/**</code>. Engine AI tại <code>crates/charterm_server/src/ai/</code> giữ nguyên byte-0 DeepSeek KV prompt cache, <code>reasoning_content</code>, incremental markdown unwrapper, vòng lặp gọi tool tối đa 8 bước (<code>MAX_TOOL_STEPS = 8</code>), và phát chuẩn stream SSE của AI SDK v7 cho <code>@assistant-ui/react-ai-sdk</code>. Toàn bộ truy vấn <code>rusqlite</code> chạy trong <code>tokio::task::spawn_blocking</code> để không bao giờ block event loop hay giữ mutex qua điểm <code>.await</code>.
          </ArticleParagraph>

          <div
            data-slot="table-flush"
            className="mt-4 -mx-3.5 -mb-3.5 sm:-mx-5 sm:-mb-5 border-t border-border-subtle"
          >
            <Table framed>
              <Table.Header>
                <Table.Row>
                  <Table.Head className="w-[1%] whitespace-nowrap">Crate</Table.Head>
                  <Table.Head>Vai trò trong kiến trúc Rust</Table.Head>
                  <Table.Head>Thay thế trực tiếp</Table.Head>
                  <Table.Head align="end" className="w-[1%] whitespace-nowrap">
                    Dung lượng
                  </Table.Head>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {CRATE_SUMMARY_ROWS.map((row) => (
                  <Table.Row key={row.crateName}>
                    <Table.Cell className="whitespace-nowrap font-mono text-[13px] font-semibold text-emerald-600 dark:text-emerald-400">
                      {row.crateName}
                    </Table.Cell>
                    <Table.Cell className="text-[13px] leading-snug text-foreground/90">
                      {row.role}
                    </Table.Cell>
                    <Table.Cell className="font-mono text-[12px] leading-snug text-muted-foreground">
                      {row.replaces}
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
        title="Thực nghiệm Compute FFI & CLI/AI: Tăng tốc từ 2,1× đến 1.580×"
        subtitle="Đo trung vị 5 lượt chạy trên dữ liệu tổng hợp chuẩn hóa và kịch bản production"
        icon={GaugeIcon}
      >
        <ArticleCard>
          <ArticleParagraph>
            Để tránh số liệu ước lượng cảm tính, toàn bộ phép đo phía TypeScript được kích hoạt cờ <code>CHARTERM_FORCE_TS=1</code> chạy trên cùng đầu vào 500–1.000 nến và 500 lệnh MT5, sau đó đối chiếu với đường dẫn Rust FFI mặc định. Với các CLI Python, phép đo thực hiện qua lệnh <code>pixi run python ...</code> đối đầu trực tiếp với binary trong <code>target/release/</code>.
          </ArticleParagraph>

          <RustMigrationComputeSpeedupChart />

          <ArticleCallout title="Điểm sáng lớn nhất: Phá vỡ giới hạn độ trễ dưới 1 ms cho phân tích giao dịch">
            Trong mọi tác vụ cốt lõi của màn hình terminal — từ quét cấu trúc SMC (<strong>0,226 ms</strong>), dò Support/Resistance AIO (<strong>0,032 ms</strong>), tính ma trận tương quan 4 cặp tiền (<strong>0,229 ms</strong>), đến Audit 6 thiên kiến hành vi trên 500 lệnh (<strong>0,879 ms</strong>) — phần tính toán thuần đều rơi xuống ngưỡng dưới 1 millisecond. Ngay cả suy luận mô hình ngôn ngữ <code>Julia-1 0.5B</code> cũng rút ngắn từ <strong>5,62 giây</strong> (Python + PyTorch) xuống <strong>0,98 giây</strong> (Rust BLAS), cắt sạch 4,6 giây chờ đợi vô ích mỗi lượt hỏi.
          </ArticleCallout>
        </ArticleCard>
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="so-sanh-server-va-dung-luong"
        title="Hạ tầng Server & Dung lượng: Từ 3,4+ GB & 172,8 MB RAM xuống 16,8 MB & 11,6 MB"
        subtitle="So sánh song song ./target/release/charterm_server và bun run scripts/prod-server.ts"
        icon={ServerIcon}
      >
        <ArticleCard>
          <ArticleParagraph>
            Sự khác biệt rõ rệt nhất khi đưa lên production nằm ở tầng HTTP server và dấu chân bộ nhớ. Khi đo thực tế trên hai cổng localhost riêng biệt (50 request ấm sau khi khởi động), <code>charterm_server</code> không chỉ rút ngắn thời gian boot xuống còn <strong>12,5 ms</strong> (so với <strong>492,3 ms</strong> của Bun SSR) mà còn giữ mức RAM <code>VmRSS</code> ổn định ở <strong>11,6 MB</strong> — tức giảm <strong>93,3%</strong> bộ nhớ so với <strong>172,8 MB</strong> của Bun.
          </ArticleParagraph>

          <RustMigrationServerFootprintChart />

          <ArticleParagraph>
            Về mặt đóng gói Docker (<code>Dockerfile</code>), image runtime <code>debian:bookworm-slim</code> giờ đây chỉ chứa <code>dist/client</code> (<strong>86 MB</strong>), thư mục <code>public/</code> + <code>drizzle/</code> và 6 file binary/shared-lib Rust (tổng <strong>16,8 MB</strong>). Toàn bộ <strong>723 MB</strong> <code>node_modules</code> và <strong>2,7 GB</strong> <code>.pixi</code> đã biến mất hoàn toàn khỏi môi trường chạy chính thức.
          </ArticleParagraph>
        </ArticleCard>
      </ArticleSection>

      <ArticleDivider />

      <ArticleSection
        id="bang-doi-chieu-tuong-tac"
        title="Bảng đối chiếu 14 phép đo trực tiếp theo từng phân hệ"
        subtitle="Lọc theo lớp FFI, CLI/AI hoặc HTTP Server để xem chi tiết từng phép đo"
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
                  <Table.Head>Tác vụ &amp; Phương pháp đo</Table.Head>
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
        title="Dọn dẹp ~9,0 GB hậu cutover, những điểm cần giữ lại & Lệnh tái kiểm chứng"
        subtitle="Nhật ký dọn rác an toàn và những phụ thuộc cần chú ý trước khi xóa hẳn lớp legacy"
        icon={ShieldCheckIcon}
      >
        <ArticleCard>
          <ArticleParagraph>
            Sau khi toàn bộ bộ test workspace Rust vượt qua (<code>cargo test --workspace --locked --offline</code>) và các bản release đã được biên dịch hoàn chỉnh tại <code>target/release/</code>, dự án đã dọn dẹp an toàn khoảng <strong>9,0 GB</strong> file trung gian mà không làm gãy bất kỳ kiểm thử nào:
          </ArticleParagraph>

          <ArticleList>
            <li>
              <strong>Đã xóa an toàn (~9,0 GB):</strong> <code>target/debug</code> (<strong>8,9 GB</strong>), <code>dist/server</code> (<strong>43 MB</strong>), <code>.cache/auction</code> và <code>.cache/forex</code> (<strong>6,8 MB</strong>), 24 tài liệu plan cũ tại <code>docs/superpowers/plans/</code> (<strong>1,5 MB</strong>), <code>.hermes/plans/</code>, <code>.zcode/plans/</code>, <code>scripts/__pycache__/</code>, <code>.tanstack/</code>, <code>tsconfig.tsbuildinfo</code> và <code>.worktrees/</code>.
            </li>
            <li>
              <strong>Giữ lại có chủ đích để bảo toàn 100% tính năng &amp; test:</strong> Thư mục <code>.cache/tts/</code> (<strong>398 MB</strong> chứa model ONNX Kokoro/Piper), <code>.pixi/</code> (vì <code>charterm_tts</code> đang nạp <code>libonnxruntime.so.1.28.0</code> từ đây do máy chưa cài ONNX Runtime toàn cục), cùng <code>app/api/**</code> và 6 script Python cũ để 43/43 test trong <code>bun run test:bun</code> và các bài differential parity tiếp tục xanh.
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
