<div align="center">

# 📋 Kế hoạch & Trạng thái: Chart Lab — Research Desk
### Next.js 16 + Bun + assistant-ui + AI Copilot (DeepSeek / LM Studio)

<p align="center">
  <a href="./README.md"><b>🏠 Trang chủ</b></a> •
  <a href="./docs/README.md"><b>📚 Mục lục Tài liệu</b></a> •
  <a href="./docs/1-user-guide/overview.md"><b>📖 Hướng dẫn Sử dụng</b></a> •
  <a href="./docs/2-architecture/system-spec.md"><b>🏗️ Kiến trúc</b></a>
</p>

---

</div>

> **Trạng thái:** Production Ready (Research Desk + AI Chat + MT5 Bridge + Telegram Automation + Zen Wellness + Substack Blog Pipeline)  
> **Ngày cập nhật:** 2026-09-05  
> **Repo:** `chat-test` (Next.js 16 + Bun + assistant-ui + DeepSeek/LM Studio + 17 AI Tools + MT5 Webhook + Telegram Bot + Drizzle SQLite + Substack Scraper)  
>
> **🧹 Changelog dọn dẹp 2026-09-05:** Gỡ Weather tool (`get_weather`) & MinerU OCR (ảnh đính kèm không còn được đọc); gộp các trang wrapper vào 4 hub chuẩn (Terminal `/`, Macro `/macro`, Portfolio `/portfolio`, Knowledge `/knowledge`) với redirect 308 cho URL cũ; gỡ dead code (`FloatingChatDrawer`, shims `@deprecated`, bảng `backtest_runs`); chuẩn hóa toàn bộ chart sang EvilCharts; Canvas/Notebook đã bị xóa từ Phase trước.

---

## 1. Mục tiêu Hệ thống

**Chart Lab — Research Desk** là một nền tảng nghiên cứu thị trường tài chính và hỗ trợ giao dịch toàn diện:

1. **Desk lean & Direct APIs** — Xem biểu đồ nến TradingView, snapshot tỷ giá, lịch kinh tế, phiên Forex (UTC), ICT Killzones (New York), Silver Bullet, cấu trúc SMC, dự báo xu hướng trực tiếp từ API (`GET /api/desk/*`) với hiệu năng cao, không bắt buộc qua LLM.
2. **Chat UI & Gen UI** — Trợ lý AI hội thoại tiếng Việt thông minh với `@assistant-ui/react`, `@assistant-ui/react-ai-sdk` và Generative UI components (`@tool-ui/*`), trang bị 17 công cụ phân tích & quản trị rủi ro chuyên sâu.
3. **AI Provider** — DeepSeek (`deepseek-v4-flash`, mặc định) và LM Studio (local, OpenAI-compatible).
4. **MT5 Bridge & Telegram Automation** — Tích hợp hai chiều với MetaTrader 5 qua Webhooks và hệ thống bot Telegram thông minh (bắn tín hiệu, gửi chart, theo dõi tăng trưởng tài khoản).
5. **Trading Psychology & Wellness** — Tích hợp Zen Garden với đồng hồ Pomodoro, bài tập hít thở 4-7-8 và âm thanh thiên nhiên giúp trader ổn định tâm lý và giữ kỷ luật.
6. **Môi trường chuẩn hóa** — Sử dụng **Bun** cho TypeScript/JavaScript và **Pixi** cho các tác vụ Python (`pixi.toml`).

---

## 2. Lộ trình & Tiến độ Triển khai Chi tiết

### Phase 0 — Môi trường & Scaffold (Hoàn thành)
- [x] Node 20+ / Bun + Pixi (quản lý Python environment `pixi.toml`).
- [x] Scaffold Next.js 16 App Router + Tailwind CSS 4 + shadcn UI.
- [x] `@ai-sdk/deepseek`, `@ai-sdk/openai`, `@ai-sdk/react` integration.
- [x] Dual-theme (Dark AMOLED / Light Cool paper) + Liquid Glass UI tokens.

### Phase 1 — Forex Domain & Foundation Tools (Hoàn thành)
- [x] 10 AI Tools nền tảng: `analyze_forex`, `compare_forex`, `economic_calendar`, `forex_session`, `forex_smc`, `forex_full`, `forex_correlation`, `forex_web_analysis`, `show_plan`, `get_weather`.
- [x] Chỉ báo kỹ thuật: Fibonacci Auto TF pivots, AIO pattern S/R, EMA 21/34/89.
- [x] ICT Killzones (America/New_York DST-aware) & Silver Bullet windows.

### Phase 2 — Research Desk Navigation & Pages (Hoàn thành)
- [x] `DashboardShell` & responsive topbar/bottomnav với Dual Clock (UTC / UTC+7).
- [x] Các trang cốt lõi: Overview (`/`), Watchlist (`/watchlist`), Analyze (`/analyze`), Backtest (`/backtest`), Correlation (`/correlation`), Calendar (`/calendar`), Sessions (`/sessions`), Chat (`/chat`), Canvas (`/canvas`), Notebook (`/notebook`).
- [x] Analyze presets: **Clean**, **Trend** (EMA21 + S/R), **SMC**.
- [x] AI Signal Card via `POST /api/desk/interpret`.

### Phase 3 — Database & Branding (Hoàn thành)
- [x] Drizzle ORM + `node:sqlite` (`data/chat-lab.sqlite`):
  - `user_preferences` (theme, brandId, data source)
  - `watchlist_items` (custom order, symbols)
  - `chat_sessions` & `chat_messages` (lịch sử trò chuyện)
  - `backtest_runs` (kết quả kiểm thử chiến lược)
  - `kv` (Key-Value persistence cho snapshot & cache)
- [x] Brand Presets: 6 logo/brand options (`chat-lab`, `fx-desk`, `gridline`, `pulse-room`, `verdant`, `vertex-lab`).
- [x] Packaging CLI scripts (`bun run package:check`, `bun run package:brand`, `bun run package:dist`).

### Phase 4 — Multi-Provider, OCR & System Prompt v2 (Hoàn thành)
- [x] Multi-Provider AI (DeepSeek, OpenAI, Google Gemini, Custom) với fallback chain tự động.
- [x] MinerU OCR: tự động trích xuất nội dung bảng lệnh MT4/MT5 từ ảnh đính kèm.
- [x] MT5 DST Detection tự động điều chỉnh offset múi giờ EET/EEST.
- [x] System Prompt v2: Top-Down Multi-Timeframe analysis (H1 ➔ M15 ➔ M5), explicit TF tagging, anti-hallucination rules.

### Phase 5 — Extended Risk & Trade Analytics Suite (Hoàn thành)
- [x] Tool mới `calculate_position_size` — tính toán lot size và quản trị vốn.
- [x] Tool mới `evaluate_plan` — chấm điểm và đánh giá tính khả thi kế hoạch giao dịch.
- [x] Tool mới `export_trade_journal` — xuất nhật ký lệnh định dạng Markdown/JSON.
- [x] Tool mới `forex_forecast` — dự báo kịch bản phân kỳ và xu hướng đa khung.
- [x] Tool mới `get_risk_exposure` — đo lường rủi ro tổng thể danh mục mở.
- [x] Tool mới `get_trade_analytics` — báo cáo phân tích hiệu suất và tâm lý giao dịch.

### Phase 6 — MT5 Bridge & Telegram Automation (Hoàn thành)
- [x] MT5 Webhook receiver (`/api/mt5/webhook`) và Account Monitor (`/api/mt5/account`).
- [x] Trang giám sát lệnh MT5 Live Dashboard (`/mt5`).
- [x] Live Ticks endpoint (`/api/desk/live-ticks`).
- [x] Telegram Bot Suite (`grammy`):
  - Dispatch Signal (`/api/telegram/dispatch-signal`)
  - Direct Positions (`/api/telegram/send-direct-positions`)
  - Account Snapshot & Charts (`/api/telegram/send-account-snapshot`, `/test-chart`)
  - Account Growth Reports (`/api/telegram/send-account-growth`)

### Phase 7 — Educational Academy, Blog & Aesthetic Modes (Hoàn thành)
- [x] Chuyên trang **Trading Academy** (`/academy` và `/academy/[slug]`) với hệ thống bài học tương tác.
- [x] Chuyên trang **Trading Blog** (`/blog` và `/blog/[slug]`) xuất bản nhận định thị trường.
- [x] **Zen Garden & Wellness** (`/zen`): Focus timer, soundscape audio generator, bài tập thở 4-7-8.
- [x] **Mirror's Edge Mode** (`/mirrors-edge`): Theme giao diện Cyberpunk high-adrenaline.

### Phase 8 — PWA Offline Resilience & Localization (Hoàn thành)
- [x] Service Worker PWA registration (`components/pwa-register.tsx`, `app/offline`).
- [x] Hệ thống đa ngôn ngữ / i18n localization (`lib/i18n`).

### Phase 9 — Interactive Research Blog & Substack Content Pipeline (Hoàn thành)
- [x] Script cào bài viết Substack tự động (`scripts/scrape_article.py` & task `pixi run scrape`).
- [x] Tự động tải, tối ưu hóa và làm phẳng nền trắng cho các ảnh PNG transparent (alpha-composite trong `download_image`).
- [x] Tích hợp 8 bài viết khảo cứu chuyên sâu từ VietTalk với metadata và taxonomy phong phú (`data/articles/*.md`, `lib/blog/posts-data.ts`).
- [x] Hệ thống thành phần đồ họa trực quan hóa tương tác (Evil Charts, Bubble Evolution, Leverage Timeline, Quote Highlights, Audio Player).
- [x] Vỏ bọc bài viết thông minh (`BlogArticleShell`): Đọc tiến trình (Reading Progress Bar), Mục lục động (Dynamic TOC), Kế thừa theme Context và tối ưu hóa độ tương phản Light/Dark mode.

### Phase 10 — Modern Quant & Algorithmic Trading Desk Terminal (Hoàn thành)
- [x] **Zero-Latency Startup**: Loại bỏ 100% hiệu ứng cinematic Netflix (`ChartLabNetflixTransition`, `BlogNetflixTransition`, `NetflixTransition`) và audio synth intro, đưa toàn bộ hệ thống sang cơ chế render tức thì (<50ms).
- [x] **Institutional Quant Navigation**: Tái cấu trúc thanh điều hướng `AppNav` và từ điển `lib/i18n/messages.ts` thành 4 phân khu nghiệp vụ chuẩn mực:
  1. **Bàn Giao Dịch & Khớp Lệnh (Execution & Desk)**: Master Terminal (`/`), Watchlist & Market Depth (`/watchlist`), MT5 Broker Gateway (`/mt5`).
  2. **Phòng Lab Định Lượng & Algo (Quant & Algo Lab)**: Strategy Backtester (`/backtest`), SMC & Multi-TF Lab (`/analyze`), Scenario & Forecast Engine (`/forecast`), Correlation Matrix (`/correlation`), Visual Strategy Flowchart (`/canvas`).
  3. **Thông Tin Vĩ Mô & Rủi Ro (Intelligence & Risk)**: Sessions & ICT Killzones (`/sessions`), Macro Economic Calendar (`/calendar`).
  4. **Trợ Lý AI & Tri Thức (AI Copilot & Research)**: Quant AI Assistant (`/chat`), Research Notebook (`/notebook`), Academy (`/academy`), Research Blog (`/blog`), Mindset Room (`/zen`).
- [x] **High-Density Terminal Styling**: Tối ưu hóa UI/UX với font đơn cách `font-mono` / `tabular-nums`, viền mỏng hairline, và chỉ báo trạng thái realtime theo phong cách Bloomberg Terminal.

---

## 3. Kiến trúc Tổng thể Hệ thống

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ Browser (DashboardShell · DualClock UTC/UTC+7 · Liquid Glass Tokens)        │
│ ├─ Desk Pages (4 hub): Terminal(/) · Macro(/macro) · Portfolio(/portfolio) │
│ │              Knowledge(/knowledge) + Academy · Blog · Zen · Chat(/chat)   │
│ │   GET /api/desk/*   → lib/desk → lib/forex                                │
│ │   POST /api/desk/interpret → AI Educational Signal                         │
│ │   POST /api/mt5/*   → Webhook & Account Tracker                           │
│ └─ /chat  ChatWorkspace · AssistantRuntime · Generative Tool-UI             │
└──────────────────────────────────────┬──────────────────────────────────────┘
                                       │ POST /api/chat
┌──────────────────────────────────────▼──────────────────────────────────────┐
│ Next.js Route Handler (app/api/chat/route.ts)                               │
│ Provider Router: DeepSeek (mặc định) | LM Studio (local)                    │
│ Message Sanitizer (text-only) + MT5 DST Time Offset                         │
│                                                                             │
│ 17 AI Tools Suite:                                                          │
│ ├─ Market & TA: analyze_forex, compare_forex, forex_correlation            │
│ ├─ Timing & ICT: forex_session, forex_smc, forex_full, economic_calendar    │
│ ├─ News & Intelligence: forex_web_analysis, show_plan, forex_forecast,      │
│ │                    forex_interpret                                        │
│ └─ Risk & Journal: calculate_position_size, evaluate_plan, get_risk_exposure│
│                    get_trade_analytics, export_trade_journal, trade_memory  │
└──────────────────┬───────────────────────┬───────────────────┬──────────────┘
                   │                       │                   │
            Gate / Dukascopy         Forex Factory       Telegram Bot
            Live Ticks Engine       Web Portals         MT5 EA Webhook
```

---

## 4. Scripts & Môi trường Vận hành

### Bun (TypeScript / JavaScript)
```bash
bun dev              # Chạy Next.js dev server
bun run build        # Build production bundle
bun run typecheck    # Kiểm tra TypeScript type safety
bun run test         # Chạy toàn bộ unit & integration tests
bun run test:forex   # Chạy test suite riêng cho domain Forex
bun run db:clean     # Dọn dẹp & khởi tạo lại SQLite database
bun run db:generate  # Tạo migration Drizzle ORM
bun run db:studio    # Mở Drizzle Studio trực quan trên web
bun run package:dist # Tạo gói đóng gói sản phẩm hoàn chỉnh
```

### Pixi (Python Manager)
```bash
pixi run fetch-news    # Script cào tin tức thị trường tự động (scripts/fetch_forex_news.py)
pixi run scrape        # Script cào và định dạng bài viết Substack (scripts/scrape_article.py)
```

---

## 5. Danh mục Tài liệu

- [README.md](./README.md) — Hướng dẫn cài đặt & tổng quan stack
- [docs/README.md](./docs/README.md) — Mục lục tài liệu toàn diện
- [docs/1-user-guide/overview.md](./docs/1-user-guide/overview.md) — Hướng dẫn sử dụng Research Desk & Khảo Cứu Blog
- [docs/1-user-guide/mt5-telegram.md](./docs/1-user-guide/mt5-telegram.md) — Hướng dẫn MT5 Webhook & Telegram Bot
- [docs/1-user-guide/zen-wellness.md](./docs/1-user-guide/zen-wellness.md) — Hướng dẫn Zen Garden & Tâm lý giao dịch
- [docs/1-user-guide/prompts.md](./docs/1-user-guide/prompts.md) — Thư viện Prompt & Công thức đặt câu hỏi
- [docs/1-user-guide/concepts.md](./docs/1-user-guide/concepts.md) — Thuật ngữ Forex & ICT
- [docs/2-architecture/system-spec.md](./docs/2-architecture/system-spec.md) — Đặc tả kiến trúc, Giao diện & Content Pipeline
- [docs/2-architecture/tools-api.md](./docs/2-architecture/tools-api.md) — Hợp đồng 17 AI tools & Desk REST APIs
- [docs/2-architecture/database.md](./docs/2-architecture/database.md) — Drizzle SQLite Schema & Persistence
- [docs/3-operations/workflows.md](./docs/3-operations/workflows.md) — Quy trình phối hợp Tools & Content Ingestion (A–K)
- [docs/3-operations/branding-packaging.md](./docs/3-operations/branding-packaging.md) — Brand Presets, Pixi & Packaging
