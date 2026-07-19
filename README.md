# Chat Lab — assistant-ui · tool-ui · DeepSeek V4 Flash

Lab chat UI để test generative UI: **assistant-ui** (chat runtime) + **tool-ui** widgets + **DeepSeek V4 Flash** + **Open-Meteo**.

Kế hoạch: [`PLAN.md`](./PLAN.md)

## Stack

| Layer | Package / Source |
|-------|------------------|
| Framework | Next.js 16 (App Router) |
| Chat UI | `@assistant-ui/react` + CLI components |
| AI bridge | `@assistant-ui/react-ai-sdk` + AI SDK **v7** |
| Model | `@ai-sdk/deepseek` → `deepseek-v4-flash` |
| Tool UI | weather-widget, stats-display, terminal |
| Weather | Open-Meteo (không API key) |
| Styling | Tailwind CSS 4 + shadcn |

## Setup

```bash
pnpm install
cp .env.example .env.local
# DEEPSEEK_API_KEY=sk-...  from https://platform.deepseek.com/api_keys
pnpm dev
```

Mở [http://localhost:3000](http://localhost:3000).

## Tools

| Tool | UI | Nguồn |
|------|-----|--------|
| `analyze_forex` | Candle + Snapshot + Levels | Dukascopy m5–d1; modules ema/pivot_fib/sr/session |
| `compare_forex` | Chart (normalized, timestamp-aligned) | So sánh 2–4 cặp |
| `economic_calendar` | Calendar panel | FF week; scopes today/tomorrow/next_24h/upcoming_high |
| `forex_session` | Session panel | Phiên + Killzones (UTC) + Silver Bullet (NY); **default m15** |
| `forex_smc` | SMC panel | FVG/OB + Liquidity + PD/OTE (direction-aware) + HTF |
| `forex_full` | SMC + Session + Calendar | One-shot ICT workflow (parallel) |
| `forex_correlation` | Correlation matrix | Pearson log-returns, **timestamp-aligned** |
| `get_weather` | WeatherWidget | Open-Meteo |
| `show_stats` / `run_demo_command` | Demo UI | Mock |

### Tài liệu

| Doc | Nội dung |
|-----|----------|
| [`docs/README.md`](./docs/README.md) | Mục lục tài liệu |
| [`docs/USER_GUIDE.md`](./docs/USER_GUIDE.md) | Hướng dẫn dùng chat (ẩn dụ đời sống) |
| [`docs/PROMPT_EXAMPLES.md`](./docs/PROMPT_EXAMPLES.md) | 12 tình huống + prompt copy-paste |
| [`docs/FOREX_WORKFLOW.md`](./docs/FOREX_WORKFLOW.md) | Pipeline tool A–F |
| [`docs/SPEC.md`](./docs/SPEC.md) | Đặc tả kỹ thuật |

### Prompt demo

- `Full ICT EURUSD m15: Silver Bullet + multi-TF h1 + tin 24h.`
- `Phân tích XAUUSD h1 14 ngày: modules ema+pivot_fib+sr; chart nến.`
- `Lịch kinh tế upcoming high impact USD (scope upcoming_high).`
- `EURUSD m5: Silver Bullet NY AM range hôm nay?`
- `GBPUSD H1 + htfTimeframe h4: liquidity, premium/discount, multi-TF.`
- `Correlation EURUSD, GBPUSD, USDJPY, DXY h1 30 ngày.`
- `Thời tiết Hà Nội hôm nay và 5 ngày tới?`

> Forex tools mang tính giáo dục (heuristic). Không phải lời khuyên đầu tư.

## Scripts

```bash
pnpm dev            # Next.js dev server
pnpm build          # production build
pnpm typecheck      # tsc --noEmit
pnpm test:weather   # unit tests WMO map + payload schema
```

## Architecture

```
Browser  AppShell (Emerald AMOLED Aurora) → Tools(labToolkit)
   │  POST /api/chat  { messages, thinking? }
   ▼
streamText(deepseek-v4-flash)
   ├─ analyze_forex / compare_forex → dukascopy + EMA/pivot/S/R
   ├─ economic_calendar             → FF week + scopes
   ├─ forex_session                 → Sessions + KZ + Silver Bullet
   ├─ forex_smc                     → FVG/OB/Liq/PD + optional HTF
   ├─ forex_full                    → smc ∥ session ∥ calendar
   ├─ forex_correlation             → Pearson log-return matrix
   ├─ get_weather / demos           → Open-Meteo / mock UI
```

## UI

- **Background:** Emerald Aurora (dark) / soft emerald gradient (light); theme toggle light/dark.
- **Charts:** Candlestick (auto Y-domain) + tool-ui line charts (no zero baseline).
- **Sidebar:** collapse + resizable width (persisted).
- **History:** SQLite (`data/chat-lab.sqlite`) via `/api/storage` + auto thread titles from first user message.

### Cache

- App-level OHLC cache: `.cache/dukascopy/`
- dukascopy-node raw cache: `.cache/dukascopy-raw/`

## Settings

Trong UI (icon bánh răng):

- **Thinking mode** — gửi `thinking: true` lên API → DeepSeek thinking on/off
- **Theme** — light / dark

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
