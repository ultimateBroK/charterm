# Chart Lab — Research Desk · DeepSeek V4 Flash

**Research Desk** cá nhân: Overview / Watchlist / Analyze / Calendar / Sessions + tab **Chat** (assistant-ui + tool-ui + **Multi-Provider AI** — DeepSeek, OpenAI, Google, Custom — thinking **ON**, `reasoningEffort: max`).

Kế hoạch: [`PLAN.md`](./PLAN.md) · Dashboard: [`docs/1-user-guide/overview.md`](./docs/1-user-guide/overview.md) · Brand: [`docs/3-operations/branding-packaging.md`](./docs/3-operations/branding-packaging.md)

## Stack

| Layer | Package / Source |
|-------|------------------|
| Framework | Next.js 16 (App Router) |
| Chat UI | `@assistant-ui/react` + CLI components |
| AI bridge | `@assistant-ui/react-ai-sdk` + AI SDK **v7** |
| Model | Multi-Provider: DeepSeek (`deepseek-v4-flash`) + OpenAI + Google Gemini + Custom |
| Tool UI | weather-widget, stats-display, terminal |
| Weather | Open-Meteo (không API key) |
| OCR | MinerU — trích xuất nội dung từ ảnh MT4/MT5 |
| Brand | `lib/brand` presets · `ProductLogo` |
| Styling | Tailwind CSS 4 + shadcn |

## Setup

```bash
pnpm install
cp .env.example .env.local
# DEEPSEEK_API_KEY=sk-...  from https://platform.deepseek.com/api_keys
# OPENAI_API_KEY=sk-...    (tùy chọn — fallback provider)
# GEMINI_API_KEY=...        (tùy chọn — fallback provider)
# Optional brand: NEXT_PUBLIC_BRAND_ID=fx-desk  (see docs/3-operations/branding-packaging.md)
pnpm dev
```

Mở [http://localhost:3000](http://localhost:3000) → **Overview**. Chat: [http://localhost:3000/chat](http://localhost:3000/chat).

## Desk routes

| Path | Mô tả |
|------|--------|
| `/` | Overview — hero XAUUSD, session pulse, market board |
| `/watchlist` | Multi-pair table + editable prefs (SQLite) |
| `/analyze` | TradingChart + presets Clean/Trend/SMC + AI signal + SMC tabs |
| `/correlation` | Pearson log-return matrix |
| `/calendar` | Economic calendar + timeline |
| `/sessions` | FX sessions (UTC) · ICT killzones (**NY**) · Silver Bullet (NY) |
| `/recap` | Tổng kết tuần giao dịch — tự động cập nhật khi thị trường đóng cửa (17:00 NY thứ Sáu) |
| `/philosophy` | Trader's Philosophy — triết lý giao dịch (cũng inject vào AI system prompt) |
| `/chat` | Full AI chat + forex tools |

Desk data: `GET /api/desk/*` (không cần chat). Nguồn OHLC: **Gate TradFi**. Chi tiết: [`docs/2-architecture/system-spec.md`](./docs/2-architecture/system-spec.md).

## Tools

| Tool | UI | Nguồn |
|------|-----|--------|
| `analyze_forex` | Candle + Snapshot + Levels | OHLC m5–d1; modules ema / **pivot_fib (Fib Auto)** / **sr (AIO)** / session |
| `compare_forex` | Chart (normalized, timestamp-aligned) | So sánh 2–4 cặp |
| `economic_calendar` | Calendar panel | FF week (+ FXEmpire domain); scopes today/tomorrow/next_24h/upcoming_high |
| `forex_session` | Session panel | Phiên **UTC** + Killzones **NY (AIO)** + Silver Bullet **NY**; **default m15** |
| `forex_smc` | SMC panel | FVG/OB + Liquidity + PD/OTE (direction-aware) + HTF |
| `forex_full` | SMC + Session + Calendar | One-shot ICT workflow (parallel) |
| `forex_correlation` | Correlation matrix | Pearson log-returns, **timestamp-aligned** |
| `forex_web_analysis` | News card | 13 analysis portals + 7 hot news sources (Kitco, Dukascopy, Investing.com, Fastbull...) |
| `weekly_recap` | Recap card | Tổng hợp diễn biến tuần: OHLC watchlist + sự kiện kinh tế + tin tức; tự cập nhật sau khi đóng cửa cuối tuần |
| `show_plan` | Plan card | Hiển thị luồng xử lý / kế hoạch trước khi chạy tool phức hợp |
| `get_weather` | WeatherWidget | Open-Meteo |
| `show_stats` / `run_demo_command` | Demo UI | Mock |

### Tài liệu

| Doc | Nội dung |
|-----|----------|
| [`docs/README.md`](./docs/README.md) | Mục lục tài liệu tổng quan |
| [`docs/1-user-guide/overview.md`](./docs/1-user-guide/overview.md) | Hướng dẫn sử dụng Research Desk |
| [`docs/1-user-guide/prompts.md`](./docs/1-user-guide/prompts.md) | Thư viện Prompt & Hướng dẫn hỏi AI |
| [`docs/1-user-guide/concepts.md`](./docs/1-user-guide/concepts.md) | Thuật ngữ & Khái niệm Forex / ICT |
| [`docs/2-architecture/system-spec.md`](./docs/2-architecture/system-spec.md) | Đặc tả kiến trúc & Giao diện |
| [`docs/2-architecture/tools-api.md`](./docs/2-architecture/tools-api.md) | Hợp đồng 9 Forex tools & REST APIs |
| [`docs/2-architecture/database.md`](./docs/2-architecture/database.md) | Quản lý Database & Drizzle Schema |
| [`docs/3-operations/workflows.md`](./docs/3-operations/workflows.md) | Quy trình phối hợp tools (A–G) |
| [`docs/3-operations/branding-packaging.md`](./docs/3-operations/branding-packaging.md) | Quản lý Brand, Packaging & Pixi |

### Prompt demo

- `Full ICT XAUUSD m15: Silver Bullet + multi-TF h1 + tin 24h.`
- `Phân tích XAUUSD h1 14 ngày: modules ema+pivot_fib+sr; chart nến.`
- `Lịch kinh tế upcoming high impact USD (scope upcoming_high).`
- `XAUUSD m5: Silver Bullet NY AM range hôm nay?`
- `XAUUSD H1 + htfTimeframe h4: liquidity, premium/discount, multi-TF.`
- `Correlation XAUUSD, EURUSD, GBPUSD, DXY h1 30 ngày.`
- `Tin tức web vàng hôm nay: phân tích kỹ thuật + hot news.` *(forex_web_analysis)*
- `Thời tiết Hà Nội hôm nay và 5 ngày tới?`

> Forex tools mang tính tham khảo và học tập. Không phải lời khuyên đầu tư.

## Scripts

```bash
pnpm dev            # Next.js dev server
pnpm build          # production build
pnpm typecheck      # tsc --noEmit
pnpm test           # unit + forex tests
pnpm test:forex     # forex domain unit tests
pnpm test:gate      # Gate TradFi provider tests
pnpm seed:forex     # seed forex history data
pnpm db:clean       # wipe SQLite chat + re-seed XAUUSD watchlist
pnpm package:brand  # list 6 logo/brand presets
pnpm package:check  # brand + model + path hygiene
pnpm package:dist   # production build + dist-meta/product.json
```

### Python Scripts (Pixi environment)

Quản lý môi trường Python bằng **Pixi** (`pixi.toml`):

```bash
pixi run python scripts/fetch_forex_news.py   # cào tin tức forex
```

### Docker (personal packaging)

```bash
docker build -t chat-lab:local .
docker run --rm -p 3000:3000 --env-file .env.local chat-lab:local
```

## Architecture

```
Browser  DashboardShell (nav · DualClock UTC/UTC+7 · brand)
   ├─ Desk pages (/ · /watchlist · /analyze · /calendar · /sessions · /correlation)
   │      GET /api/desk/*  → lib/desk → lib/forex (lean)
   │      POST /api/desk/interpret → educational AI signal (analyze)
   └─ /chat  ChatWorkspace + AssistantRuntime + labToolkit
          POST /api/chat  { messages, thinking?, provider?, modelId?, apiKey? }
          Multi-Provider: DeepSeek | OpenAI | Google | Custom
          Fallback chain → auto-retry on failure
          MinerU OCR → trích xuất ảnh MT4/MT5 đính kèm thành text
            tools: analyze_forex, forex_smc, forex_full, forex_web_analysis,
                   show_plan, forex_session, forex_correlation, compare_forex,
                   economic_calendar, get_weather
```

## UI

- **Desk nav:** Overview · Watchlist · Analyze · Corr · Calendar · Sessions · Chat.
- **Focus default:** **XAUUSD** (analyze, watchlist order, chat suggestions).
- **Analyze presets:** Clean · Trend (**EMA21 + S/R**) · SMC; Fib Auto overlays on demand.
- **Clocks:** UTC + UTC+7 on topbar, sessions hero, calendar events.
- **Sessions:** FX sessions **UTC** · ICT killzones **America/New_York (AIO)** · Silver Bullet **NY**.
- **Brand:** 6 presets — `NEXT_PUBLIC_BRAND_ID` ([docs/3-operations/branding-packaging.md](./docs/3-operations/branding-packaging.md)).
- **Background:** Static emerald AMOLED; optional aurora `NEXT_PUBLIC_DESK_AURORA=1`.
- **Loaders:** Dot-matrix 5×5 ([dot/matrix](https://dot-matrix-animations.vercel.app/)).
- **SQLite:** Drizzle ORM + `node:sqlite` persistence (`user_preferences`, `watchlist_items`, `chat_sessions`, `chat_messages`, `backtest_runs`, `kv`; `pnpm db:clean` to reset).
- **MinerU OCR:** Tự động trích xuất nội dung bảng lệnh MT4/MT5 từ ảnh đính kèm — model chỉ nhận text, không có vision.
- **Multi-Provider:** Client có thể chọn provider và gửi API key per-request; fallback chain tự động.

### Cache

- App-level OHLC cache: `.cache/forex/` (and provider-specific caches as used)

## Settings

Trong UI (icon bánh răng):

- **Thinking mode** — **mặc định bật**; server dùng `reasoningEffort: max` (đổi bằng `DEEPSEEK_REASONING_EFFORT`)
- **Theme** — light / dark
- **Data source** — Gate TradFi

## Cài thêm tool-ui

```bash
pnpm dlx shadcn@latest add @tool-ui/chart
pnpm dlx shadcn@latest add @tool-ui/approval-card
```

Cập nhật assistant-ui:

```bash
npx assistant-ui@latest update
```

## Ghi chú bảo mật

- **Không commit** `.env.local` (đã ignore).
- API key chỉ dùng server-side trong `app/api/chat/route.ts`.
- Client API key được gửi per-request nhưng **không bao giờ lưu lại trên server**.
- `run_demo_command` **không** thực thi shell thật.
