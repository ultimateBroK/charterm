# Chat Lab — assistant-ui · tool-ui · DeepSeek V4 Flash

Lab chat UI để test generative UI: **assistant-ui** (chat runtime) + **tool-ui Weather Widget** + **DeepSeek V4 Flash** + **Open-Meteo**.

Kế hoạch chi tiết: [`PLAN.md`](./PLAN.md)

## Stack (bản mới nhất lúc scaffold)

| Layer | Package / Source |
|-------|------------------|
| Framework | Next.js 16 (App Router) |
| Chat UI | `@assistant-ui/react` + CLI components |
| AI bridge | `@assistant-ui/react-ai-sdk` + AI SDK **v7** |
| Model | `@ai-sdk/deepseek` → `deepseek-v4-flash` |
| Tool UI | `@tool-ui/weather-widget` (shadcn registry) |
| Weather | Open-Meteo (không API key) |
| Styling | Tailwind CSS 4 + shadcn |

## Setup

### 1. Cài dependencies

```bash
pnpm install
```

### 2. Environment

```bash
cp .env.example .env.local
```

Điền key từ [DeepSeek Platform](https://platform.deepseek.com/api_keys):

```env
DEEPSEEK_API_KEY=sk-...
# optional:
# DEEPSEEK_MODEL=deepseek-v4-flash
# DEEPSEEK_THINKING=disabled
```

### 3. Chạy dev

```bash
pnpm dev
```

Mở [http://localhost:3000](http://localhost:3000).

### Prompt demo

- `Thời tiết Hà Nội hôm nay và 5 ngày tới như thế nào?`
- `What's the weather in Tokyo right now and the next few days?`
- `Cho tôi biết nhiệt độ và khả năng mưa ở TP. Hồ Chí Minh.`

Agent sẽ gọi tool `get_weather` → Open-Meteo → render **WeatherWidget** (tool-ui).

## Scripts

```bash
pnpm dev            # Next.js dev server
pnpm build          # production build
pnpm typecheck      # tsc --noEmit
pnpm test:weather   # unit tests WMO map + payload schema
```

## Architecture (MVP)

```
Browser  useChatRuntime + Tools(weatherToolkit)
   │  POST /api/chat
   ▼
streamText(deepseek-v4-flash)
   └─ tool get_weather
         ├─ geocoding-api.open-meteo.com
         ├─ api.open-meteo.com/v1/forecast
         └─ map WMO → WeatherWidgetPayload v3.1
   ▼
Client render WeatherWidget (standalone tool UI)
```

## Cài thêm component tool-ui

Registry đã cấu hình trong `components.json` (`@tool-ui`):

```bash
pnpm dlx shadcn@latest add @tool-ui/chart
pnpm dlx shadcn@latest add @tool-ui/approval-card
# …
```

Cập nhật assistant-ui packages:

```bash
npx assistant-ui@latest update
```

## Ghi chú

- API key **chỉ** dùng server-side (`app/api/chat/route.ts`).
- Thinking mode DeepSeek mặc định **disabled** (demo tool nhanh); bật bằng `DEEPSEEK_THINKING=enabled`.
- File generated WebGL của weather widget có `// @ts-nocheck` (minified).
- Phase UI polish (ReUI / React Bits / EvilCharts / full dot-matrix set) xem `PLAN.md` Phase 2–3.
