# Kế hoạch & Trạng thái: Chart Lab — Research Desk (assistant-ui + tool-ui + DeepSeek V4 Flash)

> **Trạng thái:** Implemented Full Research Desk + Chat Lab MVP (Production Ready) · + Philosophy & Weekly Recap  
> **Ngày cập nhật:** 2026-08-01  
> **Repo:** `chat-test` (Next.js 16 + assistant-ui + Multi-Provider AI + Gate TradFi/Dukascopy + Drizzle SQLite + MinerU OCR)

---

## 1. Mục tiêu hệ thống

**Chart Lab — Research Desk** kết hợp giữa **Research Desk** cá nhân không dựa vào LLM và **Trợ lý AI Chat** chuyên sâu về Forex:

1. **Desk lean** — Xem OHLC snapshot, TradingView charts, lịch kinh tế, phiên giao dịch FX (UTC), ICT killzones (**America/New_York**), Silver Bullet, và phân tích SMC trực tiếp từ API (`GET /api/desk/*`) không cần qua LLM.
2. **Chat UI** — Trợ lý AI hội thoại ngôn ngữ tự nhiên tích hợp `@assistant-ui/react`, `@assistant-ui/react-ai-sdk` và Generative UI (`@tool-ui/*`).
3. **Backend model:** DeepSeek **V4 Flash** (`deepseek-v4-flash`) với chế độ `thinking: ON` và `reasoningEffort: max`.
4. **Nguồn dữ liệu:** Dukascopy OHLC (mặc định) hoặc Gate TradFi; Economic Calendar (Forex Factory / FXEmpire); Open-Meteo (thời tiết).
5. **Môi trường Python:** Sử dụng **Pixi** (`pixi.toml`) cho các script thu thập tin tức Python (`scripts/fetch_forex_news.py`).

---

## 2. Lộ trình & Trạng thái triển khai

### Phase 0 — Môi trường & Scaffold (Hoàn thành)
- [x] Node 20+ / pnpm + Pixi (quản lý Python environment `pixi.toml`)
- [x] Scaffold Next.js 16 App Router + Tailwind CSS 4 + shadcn UI
- [x] `@ai-sdk/deepseek` integration với model `deepseek-v4-flash`
- [x] Dual-theme (Dark AMOLED / Light Cool paper) + Liquid Glass UI tokens

### Phase 1 — Forex Domain & Tools (Hoàn thành)
- [x] Toolkit 7 Forex tools: `analyze_forex`, `compare_forex`, `economic_calendar`, `forex_session`, `forex_smc`, `forex_full`, `forex_correlation`
- [x] Demo UI tools: `get_weather`, `show_stats`, `run_demo_command`
- [x] Domain indicators: Fibonacci Auto TF pivots, AIO pattern S/R, EMA 21/34/89
- [x] ICT Killzones (America/New_York DST-aware) & Silver Bullet windows

### Phase 5 — Extended Tools, Multi-Provider & Image Parsing (Hoàn thành)
- [x] Tool mới `forex_web_analysis` — phân tích tin tức web từ 13 analysis portals + 7 hot news sources (Kitco, Dukascopy, DailyForex, Fastbull, Investing.com...)
- [x] Tool mới `show_plan` — hiển thị luồng xử lý / kế hoạch trước khi gọi tool phức hợp
- [x] **Multi-Provider AI**: hỗ trợ DeepSeek, OpenAI, Google Gemini, Custom endpoint với client API key per-request
- [x] **Fallback chain**: auto-retry qua DeepSeek → OpenAI → Google khi provider chính lỗi
- [x] **MinerU OCR**: tự động trích xuất nội dung từ ảnh MT4/MT5 đính kèm (`lib/ocr/mineru.ts`)
- [x] **MT5 DST detection**: tự động phát hiện mùa hè/đông, inject offset EET/EEST vào system context
- [x] **System Prompt v2**: thêm routing matrix đầy đủ, anti-hallucination rules, output format rules (Mermaid, table, code block tags)

### Phase 2 — Research Desk Navigation & Pages (Hoàn thành)
- [x] `DashboardShell` & responsive topbar/bottomnav với Dual Clock (UTC / UTC+7)
- [x] Routes: Overview (`/`), Watchlist (`/watchlist`), Analyze (`/analyze`), Correlation (`/correlation`), Calendar (`/calendar`), Sessions (`/sessions`), Chat (`/chat`)
- [x] Analyze presets: **Clean**, **Trend** (EMA21 + S/R), **SMC**
- [x] AI Signal Card via `POST /api/desk/interpret`

### Phase 3 — Database & Branding (Hoàn thành)
- [x] Drizzle ORM + `node:sqlite` (`data/chat-lab.sqlite`):
  - `user_preferences` (theme, brandId, data source)
  - `watchlist_items` (custom order, symbols)
  - `chat_sessions` & `chat_messages` (lịch sử trò chuyện)
  - `backtest_runs` & `kv` (Key-Value persistence)
- [x] Suppress experimental SQLite warnings (`lib/db/suppress-sqlite-warning.ts`)
- [x] Brand Presets: 6 logo/brand options (`chat-lab`, `fx-desk`, `gridline`, `pulse-room`, `verdant`, `vertex-lab`)
- [x] Packaging CLI scripts (`pnpm package:check`, `pnpm package:brand`, `pnpm package:dist`)

### Phase 4 — Testing & Packaging (Hoàn thành)
- [x] Suite unit & integration test (`pnpm test`, `pnpm test:forex`, `pnpm test:gate`)
- [x] Live tool smoke testing (`scripts/forex-tool-smoke.mts`)
- [x] Dockerization (`Dockerfile` multi-stage build)

### Phase 6 — Trader's Philosophy & Weekly Recap (Hoàn thành)
- [x] Trang `/philosophy` — Triết lý giao dịch (nội dung song ngữ `lib/philosophy/content.ts`, dễ sửa)
- [x] Inject `SYSTEM_PHILOSOPHY` vào system prompt — AI tư vấn theo triết lý (quy trình, rủi ro 1–2%, R:R ≥ 1:2)
- [x] Tool `weekly_recap` + trang `/recap` — tổng hợp diễn biến tuần: OHLC d1 watchlist (change %, cao/thấp, số ngày tăng/giảm, trend), sự kiện kinh tế có actual/forecast/previous, tin tức web (hot news + analysis)
- [x] Tự động cập nhật: mốc đóng cửa tuần **17:00 NY thứ Sáu** (DST-aware, UTC 21:00/22:00); client poll 5 phút → server rebuild ngay khi trạng thái đóng/mở đổi; cache SQLite `kv` theo ISO week
- [x] API `GET /api/desk/weekly-recap?symbols=&force=` + routing matrix prompt

---

## 3. Kiến trúc hệ thống

```
┌─────────────────────────────────────────────────────────────────┐
│ Browser (DashboardShell · DualClock UTC/UTC+7 · Liquid Glass)   │
│ ├─ Desk Pages (/ · /watchlist · /analyze · /calendar · …)       │
│ │    GET /api/desk/* → lib/desk → lib/forex                      │
│ │    POST /api/desk/interpret → AI Educational Signal            │
│ └─ /chat ChatWorkspace · labToolkit · AssistantRuntime          │
└────────────────────────────────┬────────────────────────────────┘
                                 │ POST /api/chat
┌────────────────────────────────▼────────────────────────────────┐
│ Next.js Route Handler                                           │
│ Multi-Provider: DeepSeek | OpenAI | Google | Custom             │
│ Fallback chain + MinerU OCR (ảnh MT4/MT5) + MT5 DST inject     │
│ tools: analyze_forex | compare_forex | economic_calendar        │
│        forex_session | forex_smc | forex_full | correlation     │
│        forex_web_analysis | show_plan | get_weather             │
└───────────────┬──────────────────┬──────────────────┬───────────┘
                │                  │                  │
         Dukascopy / Gate    Calendar feed        Open-Meteo
         (.cache/forex/…)    (.cache/…)        Web portals (MinerU)
```

---

## 4. Quản lý Môi trường & Scripts

### Node.js / Next.js
```bash
pnpm dev            # Dev server (0.0.0.0:3000)
pnpm build          # Production build
pnpm typecheck      # TypeScript typecheck
pnpm test           # Full unit tests
pnpm test:forex     # Forex domain tests
pnpm test:gate      # Gate TradFi provider tests
pnpm db:clean       # Reset SQLite & re-seed XAUUSD watchlist
pnpm seed:forex     # Seed OHLC history
pnpm package:brand  # List 6 logo/brand presets
pnpm package:check  # Brand + model + path hygiene
pnpm package:dist   # Dist build + product metadata
```

### Python (Pixi Manager)
```bash
pixi run python scripts/fetch_forex_news.py   # Script cào tin tức forex
```

---

## 5. Tài liệu liên quan

- [`README.md`](./README.md) — Hướng dẫn cài đặt & tổng quan stack
- [`docs/README.md`](./docs/README.md) — Mục lục tài liệu tổng quan
- [`docs/1-user-guide/overview.md`](./docs/1-user-guide/overview.md) — Hướng dẫn sử dụng Research Desk
- [`docs/1-user-guide/prompts.md`](./docs/1-user-guide/prompts.md) — Thư viện Prompt & Hướng dẫn hỏi AI
- [`docs/2-architecture/system-spec.md`](./docs/2-architecture/system-spec.md) — Đặc tả kiến trúc & Giao diện
- [`docs/2-architecture/tools-api.md`](./docs/2-architecture/tools-api.md) — Hợp đồng 9 Forex tools & REST APIs (bao gồm `forex_web_analysis`, `show_plan`)
- [`docs/2-architecture/database.md`](./docs/2-architecture/database.md) — Quản lý Database & Drizzle Schema
- [`docs/3-operations/workflows.md`](./docs/3-operations/workflows.md) — Quy trình phối hợp tools (A–G)
- [`docs/3-operations/branding-packaging.md`](./docs/3-operations/branding-packaging.md) — Quản lý Brand, Packaging & Pixi
