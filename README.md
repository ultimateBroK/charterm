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
| `get_weather` | WeatherWidget | Open-Meteo thật |
| `show_stats` | StatsDisplay | Demo metrics |
| `run_demo_command` | Terminal | Mock command (không chạy shell) |

### Prompt demo

- `Thời tiết Hà Nội hôm nay và 5 ngày tới như thế nào?`
- `Cho tôi xem stats demo của lab (latency, tool calls, uptime).`
- `Chạy demo command kiểm tra health của chat lab.`
- `What's the weather in Tokyo right now and the next few days?`

## Scripts

```bash
pnpm dev            # Next.js dev server
pnpm build          # production build
pnpm typecheck      # tsc --noEmit
pnpm test:weather   # unit tests WMO map + payload schema
```

## Architecture

```
Browser  AppShell → useChatRuntime + Tools(labToolkit)
   │  POST /api/chat  { messages, thinking? }
   ▼
streamText(deepseek-v4-flash)
   ├─ get_weather        → Open-Meteo → WeatherWidget
   ├─ show_stats         → StatsDisplay
   └─ run_demo_command   → Terminal
```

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
