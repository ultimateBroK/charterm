<div align="center">

# 📊 Charterm — Research Desk
### Nền Tảng Nghiên Cứu Forex Chuyên Sâu · AI Copilot (DeepSeek / LM Studio)

<p align="center">
  <a href="./docs/README.md"><b>📚 Mục lục Tài liệu</b></a> •
  <a href="./docs/1-user-guide/overview.md"><b>📖 Hướng dẫn Sử dụng</b></a> •
  <a href="./docs/2-architecture/system-spec.md"><b>🏗️ Kiến trúc Hệ thống</b></a> •
  <a href="./docs/3-operations/branding-packaging.md"><b>🎨 Thương hiệu & Đóng gói</b></a>
</p>

---

</div>

**Research Desk** chuyên sâu cá nhân: 5 Hubs cốt lõi (Terminal `/`, Macro & Intelligence `/macro`, Portfolio & Quant `/portfolio`, Price Action Playbook `/model-lab`, AI Copilot `/chat`) + **AI Chat** (assistant-ui + Generative tool-ui + **DeepSeek / LM Studio** — thinking **ON**, `reasoningEffort: max`).

---

## ⚡ Tech Stack

| Tầng | Công nghệ / Thư viện chính |
|:-----|:---------------------------|
| **Framework** | TanStack Start (Rsbuild / Rspack) + React 19 + TypeScript 5.9 |
| **Package Manager** | **Bun** (JS/TS) + **Pixi** (Python scripts) |
| **Chat UI & Gen UI** | `@assistant-ui/react` + `@assistant-ui/react-ai-sdk` + AI SDK **v7** + `@tool-ui/*` |
| **AI Providers** | DeepSeek (`deepseek-chat`, `deepseek-reasoner` với Thinking ON / `reasoningEffort: max`) + LM Studio (Local LLM, OpenAI-compatible) |
| **AI Workflow** | PtcRunner (Plan-Then-Commit), Swarm Committee, Task DAG, Grounding Gate anti-hallucination |
| **SMC Acceleration** | Rust FFI Core (`crates/charterm_core` qua Bun FFI dlopen) với 3 tầng fallback (Rust FFI <0.2ms ➔ TypeScript in-memory ~1ms ➔ Python subprocess ~600ms) |
| **Charts & Rendering** | WebGL2 AuroraChart (Instanced GPU SDF rendering, label collision layer, exponential decay), SVG/Canvas `CandlestickChart`, PanelUI (`components/panelui/*`), EvilCharts (Recharts 3), `@xyflow/react` 12 |
| **Database** | Dual SQLite Architecture: Drizzle ORM (`data/charterm.sqlite`) + Dedicated WAL Candle DB (`data/market-history.sqlite`) |
| **Data Feeds & Streaming** | 3-Tier Multi-Feed (MT5 Local MCP <5ms → Gate TradFi WS → Gate REST token-bucket), SSE candle stream (`/api/desk/candle-stream`), `lib/market/contract-spec.ts`, Forex Factory (stale cache fallback) / FXEmpire |
| **MT5 & Automation** | MT5 Native MCP Client (ports 22345–22350, JSON-RPC HTTP), Prop Firm Reset Guard (Goat, FTMO, The5ers, E8), MT5 Webhooks, Telegram Bot Suite (`grammy` + Sharp charts) |
| **Styling & PWA** | Tailwind CSS 4 + AMOLED Obsidian flat tokens (`#000000`) + Motion (`motion/react`) + WebGL2 shaders + PWA (`public/sw.js`, `components/install-prompt.tsx`) |

---

## 🚀 Cài đặt & Khởi chạy

```bash
# 1. Cài đặt dependencies (Sử dụng Bun)
bun install

# 2. Tạo file cấu hình môi trường
cp .env.example .env.local

# Cấu hình API keys & bảo mật trong .env.local:
# DEEPSEEK_API_KEY=sk-...     (chính)
# LMSTUDIO_BASE_URL=http://127.0.0.1:1234/v1 (chạy local offline)
# LAN_ACCESS_PIN=...         (bảo vệ truy cập nhạy cảm qua mạng LAN)
# MT5_MCP_API_KEY=...        (khóa bảo mật MT5 MCP server)
# MT5_WEBHOOK_SECRET=...     (khóa xác thực webhook từ MT5 EA)
# TELEGRAM_BOT_TOKEN=...     (tùy chọn - Telegram alert)
# TELEGRAM_CHAT_ID=...       (tùy chọn - Telegram alert)

# 3. Chạy server phát triển
bun dev
```

Mở trình duyệt tại [http://localhost:3000](http://localhost:3000) để vào **Trading Terminal**.  
Chat trực tiếp: [http://localhost:3000/chat](http://localhost:3000/chat).

---

## 🧭 Danh mục 5 Không Gian Cốt Lõi (Hubs)

| Đường dẫn | Tên phân hệ (Hub) | Mô tả & Thành phần tích hợp |
|:---|:---|:---|
| `/` | **Trading Terminal** | **Bàn Giao Dịch Hợp Nhất:** Biểu đồ WebGL2 AuroraChart (single-pass label collision layer & flat badge primitives), Vela Bar Replay (tua lại nến lịch sử không lookahead bias), Interactive Drawing Tools (nam châm snap nến OHLC, trendline, FVG/OB box, Fib retracement), Strategy Dock (6 setups, 3 execution models), Khay MT5 Positions / History Trades dưới đáy biểu đồ, Watchlist trượt (`/?tab=watchlist`), Market Overview (`/?tab=overview`), ADHD Performance HUD & Mobile Cockpit Drawer. |
| `/macro` | **Macro & Intelligence** | **Tình Báo Vĩ Mô & Phiên:** Phiên giao dịch ICT (`/macro`, NY Killzones DST-aware, Silver Bullet, Precision Macros, Đồng hồ kép UTC/UTC+7), Lịch kinh tế tài chính (`/macro?tab=calendar` kèm trạng thái stale cache fallback) & Ma trận tương quan Pearson log-returns (`/macro?tab=correlation`). |
| `/portfolio` | **Portfolio & Quant** | **Tài Khoản & Lab Chiến Lược:** 3 phân hệ chuyên sâu: MT5 Live (`/portfolio`: Summary cards, Open positions, History trades, Risk Guard với prop firm rules, Telegram config, MCP config) + Nhật ký giao dịch & kiểm thử (`/portfolio?tab=backtest`: SMC tags, bộ lọc kết quả, xuất CSV/Markdown, Trade Chart Review Dialog) + **Shadow Audit Dashboard (`/portfolio?tab=shadow`)** (Phát hiện 6 thiên kiến tâm lý: EarlyExit, Revenge, FOMO, Disposition, Anchoring, ProtectiveExit + đường cong vốn đối chứng counterfactual). |
| `/model-lab` | **Price Action Playbook** | **Phễu 8 Tầng Price Action Trực Tiếp (`/api/desk/playbook`):** Hiện thực hóa quy trình từ `price-action-playbook-2026.md` trên XAUUSD, EURUSD, GBPUSD, USDJPY, BTCUSD với 4 tab: Phễu 8 bước (`/model-lab`), A+ Scorecard 9 điểm (`?tab=scorecard`), Lot Sizing & Anti-DCA (`?tab=sizing`), và Kiểm toán 100 lệnh MAE/MFE (`?tab=audit`). Đường dẫn `/playbook` tự động 308 redirect về đây. |
| `/chat` & `/chat/$threadId` | **AI Copilot Workspace** | Trợ lý phân tích thông minh toàn màn hình hoặc drawer trượt (`@assistant-ui/react`), DeepSeek / LM Studio, tích hợp 17 server tools và bộ nhớ giao dịch `trade_memory`. |
| *Bàn làm việc* | **ADHD HUD & Risk Guard** | Thanh chỉ số kỷ luật hiển thị trực tiếp trên Canvas, kiểm soát nhịp độ vào lệnh, đếm ngược nến và cảnh báo vi phạm drawdown quỹ. |

> [!NOTE]
> Toàn bộ các URL cũ (`/terminal`, `/analyze`, `/forecast`, `/overview`, `/watchlist`, `/sessions`, `/calendar`, `/correlation`, `/mt5`, `/backtest`, `/journal`, `/knowledge`, `/blog`, `/academy`) được tự động chuyển hướng vĩnh viễn (308 Redirect) về hub chuẩn tương ứng theo `src/routes/$.tsx`, và `/playbook` chuyển hướng 308 về `/model-lab` theo `src/routes/_desk.playbook.tsx`.

---

## 🛠️ Danh mục 17 AI Tools (`lib/tools/`)

| # | Tool | UI Component | Chức năng & Nguồn dữ liệu |
|---:|:---|:---|:---|
| 1 | `analyze_forex` | Candle + Snapshot + Levels | Truy vấn OHLC, EMA 21/34/89, Fib Auto Pivots, Cản Pattern S/R |
| 2 | `compare_forex` | Normalized Chart | So sánh tương quan giá chuẩn hóa base 100 giữa 2–4 cặp tiền theo timestamp chung |
| 3 | `economic_calendar` | Calendar Panel | Lịch tin Forex Factory / FXEmpire (scopes: week, today, tomorrow, next_24h, upcoming_high) |
| 4 | `forex_session` | Session Panel | Phiên giao dịch UTC, ICT Killzones (America/New_York) & Silver Bullet windows |
| 5 | `forex_smc` | SMC Panel | Nhận diện FVG, Order Block, BOS/CHOCH, Liquidity, Premium/Discount + OTE |
| 6 | `forex_full` | SMC + Session + Calendar | Phân tích One-shot ICT toàn diện chạy song song đa module (SMC ∥ Session ∥ Calendar) |
| 7 | `forex_correlation` | Correlation Matrix | Ma trận tương quan Pearson log-returns căn chỉnh timestamp |
| 8 | `forex_interpret` | Interpretation Card | Diễn giải tín hiệu AI đa lớp (Desk Score 0–100, confluence, regime) với fallback deterministic |
| 9 | `forex_web_analysis` | News Card | Cào & phân tích 13 cổng tin tức chuyên gia + 7 kênh hot news thị trường |
| 10 | `show_plan` | Plan Card | Hiển thị luồng thực thi kế hoạch trước khi chạy các tác vụ phức hợp |
| 11 | `evaluate_plan` | Plan Evaluator Card | Đánh giá tính khả thi, điểm vào lệnh, tỷ lệ RR (≥ 1:2) và rủi ro của kế hoạch trading |
| 12 | `calculate_position_size` | Position Size Card | Tính toán khối lượng vào lệnh (lot size) chuẩn theo % rủi ro tài khoản MT5 |
| 13 | `get_risk_exposure` | Risk Exposure Card | Đo lường và cảnh báo tổng mức độ rủi ro của toàn bộ vị thế đang mở |
| 14 | `get_trade_analytics` | Analytics Card | Báo cáo phân tích chuyên sâu hiệu suất giao dịch và hành vi cá nhân |
| 15 | `export_trade_journal` | Journal Card | Trích xuất nhật ký giao dịch và lịch sử lệnh ra định dạng Markdown/JSON |
| 16 | `trade_memory` | Trade Memory Card | Đọc/ghi kinh nghiệm và bài học giao dịch vào SQLite cho bộ nhớ AI (`trade_memories`) |
| 17 | `batch_scan_workflow` | Scanner Panel | Quét đồng thời đa cặp tiền & khung thời gian, lọc điểm hội tụ tối thiểu (Confluence Score) và kiểm tra phiên/killzone qua PtcRunner |

---

## 🤖 MT5 Native MCP & Telegram Suite

Hệ thống cung cấp sẵn bộ kết nối trực tiếp MetaTrader 5 và tự động hóa với Telegram:
- **MT5 Native MCP Client (`lib/mt5/mcp-client.ts`):** Giao thức JSON-RPC qua HTTP kết nối trực tiếp vào máy chủ MCP của MT5 trên dải cổng 22345–22350, tự động dò tìm cổng (`mcp-detector.ts`) và chạy ngầm 24/7.
- **Prop Firm Reset & Risk Guard (`lib/mt5/prop-firm-reset.ts`):** Quản lý quy tắc reset hàng ngày cho Goat Funded Trader (17:00 EST), FTMO (00:00 CE(S)T), The 5%ers (00:00 EET), E8 Markets; phát hiện cảnh báo tạm dừng Soft Pause và vi phạm Hard Breach.
- **MT5 Webhook (`/api/mt5/webhook`):** Tiếp nhận dữ liệu vị thế, balance, equity trực tiếp từ MetaTrader 5 EA.
- **Telegram Dispatch Signal (`/api/telegram/dispatch-signal`):** Gửi tín hiệu phân tích kèm biểu đồ và mốc giá SL/TP lên kênh Telegram.
- **Telegram Snapshot & Growth (`/api/telegram/send-account-growth`):** Gửi báo cáo toàn diện tài khoản MT5 kết hợp ảnh biểu đồ tăng trưởng vốn (sinh qua Sharp).

👉 *Chi tiết xem tại:* [Hướng dẫn MT5 & Telegram](./docs/1-user-guide/mt5-telegram.md).

---

## 🛡️ Kỷ Luật Giao Dịch & Trading Wellness

Không gian kiểm soát tâm lý và quản trị cảm xúc trader được tích hợp trực tiếp trên Bàn làm việc (Terminal):
- **ADHD Performance HUD (`components/desk/adhd-hud.tsx`):** Đồng hồ nhịp độ hiển thị trực tiếp trên Canvas, kiểm soát tần suất vào lệnh, cảnh báo overtrading và duy trì kỷ luật.
- **Risk Guard Protection:** Tự động cảnh báo dừng mềm khi chạm ngưỡng rủi ro ngày, bảo vệ an toàn tài khoản quỹ.
- **Trading Playbooks 2026:** Thư viện cẩm nang giao dịch chuyên sâu tại `docs/trading-guide/` (Checklist A+ 9 điểm, luật nhịp giao dịch, bản đồ 4 quỹ prop firm và cẩm nang Vest Markets).

👉 *Chi tiết xem tại:* [Hướng dẫn Tâm lý Giao dịch & ADHD HUD](./docs/1-user-guide/zen-wellness.md).

---

## 📜 Các Lệnh Scripts Thường Dùng

### Phát triển & Kiểm thử (Bun)
```bash
bun dev              # Chạy dev server TanStack Start (Rsbuild)
bun run build        # Build production bundle
bun run typecheck    # Kiểm tra TypeScript toàn bộ dự án
bun test             # Chạy toàn bộ test suites (Bun test runner)
bun run test:bun     # Chạy bộ test tính toán tài chính & bridge
bun run test:forex   # Chạy test suite riêng cho domain Forex
bun run test:gate    # Kiểm tra kết nối Gate TradFi data feed
bun run db:clean     # Reset SQLite database & seed lại dữ liệu mặc định
bun run db:generate  # Tạo migration Drizzle ORM
bun run db:studio    # Mở Drizzle Studio trực quan trên web
bun run seed:forex   # Nạp dữ liệu lịch sử nến mẫu
```

### Đóng gói & Huấn luyện Gate
```bash
bun run package:brand           # Xem danh sách 6 logo/brand presets có sẵn
bun run package:check           # Kiểm tra chuẩn hóa code, model & brand hygiene
bun run package:dist            # Build gói phân phối production + metadata
bun run scripts/train-gate.ts   # Huấn luyện model logistic signal gate (models/signal-gate.json)
```

### Python Scripts & Pipelines (Pixi Environment)
```bash
pixi run fetch-news    # Chạy script cào tin tức thị trường tự động (scripts/fetch_forex_news.py)
```

### Docker Container
```bash
docker build -t charterm:local .
docker run --rm -p 3000:3000 --env-file .env.local charterm:local
```

---

## 📚 Hệ thống Tài liệu

| Phân loại | Tài liệu | Nội dung tóm tắt |
|:---|:---|:---|
| **Tổng quan** | [docs/README.md](./docs/README.md) | Sơ đồ và cây thư mục toàn bộ tài liệu dự án |
| **Người dùng** | [docs/1-user-guide/overview.md](./docs/1-user-guide/overview.md) | Hướng dẫn thao tác chi tiết 5 Hubs (`/`, `/macro`, `/portfolio`, `/model-lab`, `/chat`) & Trading Playbooks |
| **Người dùng** | [docs/1-user-guide/mt5-telegram.md](./docs/1-user-guide/mt5-telegram.md) | Cấu hình MT5 Native MCP (ports 22345–22350), Risk Guard & Telegram Suite |
| **Người dùng** | [docs/1-user-guide/zen-wellness.md](./docs/1-user-guide/zen-wellness.md) | Quản trị tâm lý giao dịch, ADHD Performance HUD & Kỷ luật vốn |
| **Người dùng** | [docs/1-user-guide/prompts.md](./docs/1-user-guide/prompts.md) | Công thức đặt câu hỏi & kho prompt mẫu cho 17 AI tools |
| **Người dùng** | [docs/1-user-guide/concepts.md](./docs/1-user-guide/concepts.md) | Giải thích thuật ngữ ICT, Lịch thị trường (Market Schedule), 3 chế độ ngắt cuối tuần |
| **Kiến trúc** | [docs/2-architecture/system-spec.md](./docs/2-architecture/system-spec.md) | Kiến trúc WebGL2 AuroraChart, PanelUI, Vela Replay, Rust FFI, Multi-tier streaming & Market Schedule |
| **Kiến trúc** | [docs/2-architecture/tools-api.md](./docs/2-architecture/tools-api.md) | Zod Schema 17 AI tools, 31 REST APIs `/api/desk/*`, `/api/mt5/*`, `/api/telegram/*`, PtcRunner & Task DAG |
| **Kiến trúc** | [docs/2-architecture/database.md](./docs/2-architecture/database.md) | Dual SQLite DBs: Drizzle ORM (`kv`, `trade_memories`, `trading_signals`) + Dedicated WAL Candle DB (`historical_candles`) |
| **Vận hành** | [docs/3-operations/workflows.md](./docs/3-operations/workflows.md) | Các chuỗi tác vụ AI tools, Playbook & Signal pipelines, kiểm thử MT5 MCP, Telegram alerting & Anti-patterns |
| **Vận hành** | [docs/3-operations/branding-packaging.md](./docs/3-operations/branding-packaging.md) | Brand presets, Pixi tasks, Playbooks HTML offline & Docker / PWA |

> [!CAUTION]
> **Tuyên bố miễn trừ trách nhiệm:** Toàn bộ công cụ và thông tin phân tích được sinh ra chỉ nhằm mục đích nghiên cứu, học tập và hỗ trợ góc nhìn kỹ thuật cá nhân. Đây hoàn toàn **không phải lời khuyên đầu tư tài chính**.
