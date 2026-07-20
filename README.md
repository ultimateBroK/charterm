# Chat Lab — Research Desk · DeepSeek V4 Flash

**Research Desk** cá nhân: Overview / Watchlist / Analyze / Calendar / Sessions + tab **Chat** (assistant-ui + tool-ui + **DeepSeek V4 Flash**, thinking **ON**, `reasoningEffort: max`).

Kế hoạch: [`PLAN.md`](./PLAN.md) · Dashboard: [`docs/DASHBOARD.md`](./docs/DASHBOARD.md) · Brand: [`docs/BRAND.md`](./docs/BRAND.md)

## Stack

| Layer | Package / Source |
|-------|------------------|
| Framework | Next.js 16 (App Router) |
| Chat UI | `@assistant-ui/react` + CLI components |
| AI bridge | `@assistant-ui/react-ai-sdk` + AI SDK **v7** |
| Model | `@ai-sdk/deepseek` → `deepseek-v4-flash` + **reasoning max** |
| Tool UI | weather-widget, stats-display, terminal |
| Weather | Open-Meteo (không API key) |
| Brand | `lib/brand` presets · `ProductLogo` |
| Styling | Tailwind CSS 4 + shadcn |

## Setup

```bash
pnpm install
cp .env.example .env.local
# DEEPSEEK_API_KEY=sk-...  from https://platform.deepseek.com/api_keys
# Optional brand: NEXT_PUBLIC_BRAND_ID=fx-desk  (see docs/BRAND.md)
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
| `/chat` | Full AI chat + forex tools |

Desk data: `GET /api/desk/*` (không cần chat). Nguồn OHLC: **Dukascopy** (default) hoặc **Gate** (Settings). Chi tiết: [`docs/DASHBOARD.md`](./docs/DASHBOARD.md).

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
| `get_weather` | WeatherWidget | Open-Meteo |
| `show_stats` / `run_demo_command` | Demo UI | Mock |

### Tài liệu

| Doc | Nội dung |
|-----|----------|
| [`docs/README.md`](./docs/README.md) | Mục lục tài liệu |
| [`docs/DASHBOARD.md`](./docs/DASHBOARD.md) | Research Desk IA, APIs, sessions, prefs |
| [`docs/USER_GUIDE.md`](./docs/USER_GUIDE.md) | Hướng dẫn desk + chat |
| [`docs/PROMPT_EXAMPLES.md`](./docs/PROMPT_EXAMPLES.md) | Tình huống + prompt copy-paste |
| [`docs/FOREX_WORKFLOW.md`](./docs/FOREX_WORKFLOW.md) | Pipeline tool A–F |
| [`docs/SPEC.md`](./docs/SPEC.md) | Đặc tả kỹ thuật |
| [`docs/BRAND.md`](./docs/BRAND.md) | Logo presets + packaging |

### Prompt demo

- `Full ICT XAUUSD m15: Silver Bullet + multi-TF h1 + tin 24h.`
- `Phân tích XAUUSD h1 14 ngày: modules ema+pivot_fib+sr; chart nến.`
- `Lịch kinh tế upcoming high impact USD (scope upcoming_high).`
- `XAUUSD m5: Silver Bullet NY AM range hôm nay?`
- `XAUUSD H1 + htfTimeframe h4: liquidity, premium/discount, multi-TF.`
- `Correlation XAUUSD, EURUSD, GBPUSD, DXY h1 30 ngày.`
- `Thời tiết Hà Nội hôm nay và 5 ngày tới?`

> Forex tools mang tính giáo dục (heuristic). Không phải lời khuyên đầu tư.

## Scripts

```bash
pnpm dev            # Next.js dev server
pnpm build          # production build
pnpm typecheck      # tsc --noEmit
pnpm test           # unit + forex tests
pnpm db:clean       # wipe SQLite chat + re-seed XAUUSD watchlist
pnpm package:brand  # list 6 logo/brand presets
pnpm package:check  # brand + model + path hygiene
pnpm package:dist   # production build + dist-meta/product.json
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
          POST /api/chat  { messages, thinking? }  # default thinking=true
          streamText(deepseek-v4-flash, reasoningEffort=max)
            tools: analyze_forex, forex_smc, forex_full, …
```

## UI

- **Desk nav:** Overview · Watchlist · Analyze · Corr · Calendar · Sessions · Chat.
- **Focus default:** **XAUUSD** (analyze, watchlist order, chat suggestions).
- **Analyze presets:** Clean · Trend (**EMA21 + S/R**) · SMC; Fib Auto overlays on demand.
- **Clocks:** UTC + UTC+7 on topbar, sessions hero, calendar events.
- **Sessions:** FX sessions **UTC** · ICT killzones **America/New_York (AIO)** · Silver Bullet **NY**.
- **Brand:** 6 presets — `NEXT_PUBLIC_BRAND_ID` ([docs/BRAND.md](./docs/BRAND.md)).
- **Background:** Static emerald AMOLED; optional aurora `NEXT_PUBLIC_DESK_AURORA=1`.
- **Loaders:** Dot-matrix 5×5 ([dot/matrix](https://dot-matrix-animations.vercel.app/)).
- **SQLite:** chat history + watchlist + dataSource prefs (`pnpm db:clean` to reset).

### Cache

- App-level OHLC cache: `.cache/dukascopy/` (and provider-specific caches as used)
- dukascopy-node raw cache: `.cache/dukascopy-raw/`

## Settings

Trong UI (icon bánh răng):

- **Thinking mode** — **mặc định bật**; server dùng `reasoningEffort: max` (đổi bằng `DEEPSEEK_REASONING_EFFORT`)
- **Theme** — light / dark
- **Data source** — Dukascopy (default) · Gate TradFi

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
- `run_demo_command` **không** thực thi shell thật.
