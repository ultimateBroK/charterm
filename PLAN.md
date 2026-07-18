# Kế hoạch: Chat UI Lab — assistant-ui + tool-ui + DeepSeek V4 Flash

> **Trạng thái:** Implemented MVP + shell polish + demo tools (stats/terminal)  
> **Ngày:** 2026-07-19  
> **Repo:** `chat-test` (Next.js + assistant-ui + DeepSeek + Open-Meteo)

---

## 1. Mục tiêu

Xây một **lab chat UI** dùng để:

1. **Tận dụng tối đa** component sẵn có của [assistant-ui](https://github.com/assistant-ui/assistant-ui) (chat UX: thread, composer, streaming, markdown, tool render…).
2. **Tận dụng tối đa** component của [tool-ui](https://github.com/assistant-ui/tool-ui) (generative UI cho tool calls: weather, charts, maps, approvals…).
3. **Backend model:** DeepSeek **V4 Flash** (`deepseek-v4-flash`) qua [DeepSeek API](https://api-docs.deepseek.com/) (OpenAI-compatible).
4. **Lớp visual polish:** [ReUI](https://reui.io/), [React Bits](https://reactbits.dev/), [EvilCharts](https://evilcharts.com/docs), [dot-matrix-animations](https://dot-matrix-animations.vercel.app/) — UI mượt, đẹp, interactive.
5. **MVP chức năng đầu tiên:** tool call thời tiết **Open-Meteo** → map payload → **tool-ui Weather Widget**.

Không phải product chat production ngay; ưu tiên **scaffold đúng kiến trúc**, **tool-call end-to-end**, và **gallery test UI**.

---

## 2. Tóm tắt nghiên cứu thư viện

### 2.1. Chat runtime — assistant-ui

| Hạng mục | Chi tiết |
|----------|----------|
| Repo | [assistant-ui/assistant-ui](https://github.com/assistant-ui/assistant-ui) |
| Docs | [assistant-ui.com/docs](https://www.assistant-ui.com/docs) |
| Cài nhanh | `npx assistant-ui@latest create` (project mới) hoặc `init` (project có sẵn) |
| Core packages | `@assistant-ui/react`, `@assistant-ui/react-ai-sdk` |
| Stack khớp | Next.js + Vercel AI SDK (`ai`) + shadcn/ui |
| Sức mạnh | Streaming, auto-scroll, retry, attachments, markdown/code, generative UI (render tool → React), TypeScript end-to-end |
| Runtime | `useChatRuntime` + `AssistantChatTransport` → route `/api/chat` |

**Khuyến nghị:** scaffold bằng CLI assistant-ui (Next.js App Router), không tự ghép từ zero.

### 2.2. Tool generative UI — tool-ui

| Hạng mục | Chi tiết |
|----------|----------|
| Repo | [assistant-ui/tool-ui](https://github.com/assistant-ui/tool-ui) |
| Docs / Gallery | [tool-ui.com](https://tool-ui.com) |
| Mô hình phân phối | **Copy/paste (shadcn registry)**, không lock package runtime nặng |
| Cài component | `npx shadcn@latest add @tool-ui/<component>` hoặc `npx tool-agent "..."` |
| Mỗi component | Zod schema + `safeParse…` + presets demo |

**Nhóm component (để test dần “hết” UI):**

| Nhóm | Components |
|------|------------|
| **Progress** | Plan, Progress Tracker |
| **Input** | Option List, Parameter Slider, Preferences Panel, Question Flow |
| **Display** | Citation, Geo Map, Item Carousel, Link Preview, Stats Display, Terminal, **Weather Widget** |
| **Artifacts** | Chart, Code Block, Code Diff, Data Table, Instagram/LinkedIn/X Post, Message Draft |
| **Confirmation** | Approval Card, Order Summary |
| **Media** | Audio, Image, Image Gallery, Video |

**MVP:** `Weather Widget` (`@tool-ui/weather-widget`).

Pattern chuẩn (từ quick-start tool-ui):

1. Server: `streamText({ tools: { get_weather: tool({…, execute }) } })`.
2. Client: register `Toolkit` map `get_weather` → parse schema → `<WeatherWidget />`.
3. Payload phải khớp schema component (version, location, units, current, forecast, time, …).

### 2.3. Model — DeepSeek V4 Flash

| Hạng mục | Chi tiết |
|----------|----------|
| Base URL (OpenAI format) | `https://api.deepseek.com` |
| Model id | `deepseek-v4-flash` |
| Auth | `DEEPSEEK_API_KEY` (platform.deepseek.com) |
| Context | 1M context; dual mode Thinking / Non-Thinking |
| Lưu ý deprecation | `deepseek-chat` / `deepseek-reasoner` **retire 2026-07-24** → dùng luôn `deepseek-v4-flash` |
| AI SDK provider | `@ai-sdk/deepseek` → `deepseek("deepseek-v4-flash")` |
| Fallback | `@ai-sdk/openai` + `baseURL: https://api.deepseek.com` (OpenAI-compatible) |

**Tool calling:** DeepSeek API hỗ trợ function/tool calling (OpenAI-compatible). MVP dùng **non-thinking** cho latency ổn khi demo weather; thinking mode có thể bật sau (hiển thị reasoning stream nếu runtime hỗ trợ).

### 2.4. Weather data — Open-Meteo

| Hạng mục | Chi tiết |
|----------|----------|
| Site | [open-meteo.com](https://open-meteo.com) |
| Auth | **Không cần API key** (free tier non-commercial) |
| Forecast | `https://api.open-meteo.com/v1/forecast` |
| Geocoding | `https://geocoding-api.open-meteo.com/v1/search?name=...` |
| Cần lấy | current temp/min/max, wind, precip, `weather_code` (WMO); daily forecast 5–7 ngày; timezone `auto` |

**Adapter bắt buộc:** map **WMO weather_code → WeatherConditionCode** của tool-ui:

`clear | partly-cloudy | cloudy | overcast | fog | drizzle | rain | heavy-rain | thunderstorm | snow | sleet | hail | windy`

Plus derive `localTimeOfDay` ∈ [0, 1] từ timezone địa phương.

### 2.5. UI polish libraries

| Thư viện | Vai trò trong project | Cách dùng |
|----------|----------------------|-----------|
| **[ReUI](https://reui.io/)** | shadcn ecosystem mở rộng (1000+ components, App Shell, Data Grid, Timeline…) | Copy component / CLI; **layout shell** chat (sidebar thread list, settings, empty states) |
| **[React Bits](https://reactbits.dev/)** | Animated backgrounds, text, interactive blocks (Motion/GSAP) | Hero empty state, background chat, micro-interactions composer |
| **[EvilCharts](https://evilcharts.com/docs)** | Chart đẹp trên Recharts + shadcn + Motion | Bổ sung cho tool-ui Chart / demo analytics artifacts (không thay Weather Widget) |
| **[dot-matrix-animations](https://dot-matrix-animations.vercel.app/)** | 60 quiet loaders SVG (CSS only, ~4KB, `prefers-reduced-motion`) | Loading / thinking / streaming / tool-running states (Thinking, Stream, Handshake, Radar…) |

### 2.6. Thư viện bổ sung nên có (research)

| Package | Lý do |
|---------|--------|
| `next` (App Router) | Stack chuẩn assistant-ui CLI |
| `react`, `react-dom` | UI |
| `typescript` | Type-safe tools & schemas |
| `ai` (Vercel AI SDK) | `streamText`, `tool`, UI message stream |
| `@ai-sdk/deepseek` | Provider DeepSeek chính thức cho AI SDK |
| `@assistant-ui/react` | Chat primitives + Toolkit |
| `@assistant-ui/react-ai-sdk` | Bridge AI SDK ↔ assistant-ui |
| `zod` | Schema tool + tool-ui validation |
| `tailwindcss` + `shadcn/ui` | Design system chung (assistant-ui + tool-ui + ReUI + EvilCharts) |
| `class-variance-authority`, `clsx`, `tailwind-merge` | Variant/styling helpers (shadcn standard) |
| `lucide-react` | Icons |
| `motion` (ex Framer Motion) | Animation (React Bits / EvilCharts / micro-UX) |
| `recharts` | Dependency EvilCharts + tool-ui Chart |
| `sonner` / toast | Feedback lỗi API / rate limit |
| `next-themes` | Dark/light mode |
| *(optional)* `@tavily/core` / search tool | Phase sau, không MVP |
| *(optional)* `maplibre-gl` / leaflet | Nếu dùng tool-ui Geo Map full |
| *(optional)* `date-fns` hoặc `dayjs` | Format forecast labels / timezone helpers |

**Không khuyến nghị ngay:** LangGraph/LangChain stack riêng — assistant-ui AI SDK path đã đủ cho lab tool-call.

---

## 3. Kiến trúc đề xuất

```
┌─────────────────────────────────────────────────────────────┐
│  Browser (Next.js Client)                                   │
│  ┌──────────────┐  ┌─────────────┐  ┌────────────────────┐  │
│  │ ReUI Shell   │  │ ThreadList  │  │ React Bits bg /    │  │
│  │ (sidebar,    │  │ Composer    │  │ empty state        │  │
│  │  settings)   │  │ Messages    │  │ Dot-matrix loaders │  │
│  └──────────────┘  └──────┬──────┘  └────────────────────┘  │
│                           │ Toolkit registry                │
│                           │ get_weather → WeatherWidget     │
│                           │ (+ demo tools phase 2+)         │
└───────────────────────────┼─────────────────────────────────┘
                            │ POST /api/chat (UIMessage stream)
┌───────────────────────────▼─────────────────────────────────┐
│  Next.js Route Handler                                      │
│  streamText({                                               │
│    model: deepseek("deepseek-v4-flash"),                    │
│    tools: { get_weather, ... },                             │
│    maxSteps / multi-step tool loop                          │
│  })                                                         │
│         │                                                   │
│         ├─► Open-Meteo Geocoding + Forecast (server-only)   │
│         └─► mapWmoToConditionCode → WeatherWidget payload   │
└─────────────────────────────────────────────────────────────┘
```

**Nguyên tắc:**

- API key DeepSeek **chỉ server-side** (`.env.local`).
- Open-Meteo gọi từ server (tránh CORS / che adapter).
- Tool output **validate Zod** trước khi stream về client.
- Client **không tin raw JSON** — luôn `safeParse` trước khi render widget.

---

## 4. Cấu trúc thư mục đề xuất

```
chat-test/
├── PLAN.md                          # file này
├── .env.local.example
├── .env.local                       # gitignored
├── package.json
├── next.config.ts
├── tailwind.config.ts / postcss
├── components.json                  # shadcn
├── app/
│   ├── layout.tsx
│   ├── page.tsx                     # chat shell
│   ├── globals.css
│   └── api/
│       └── chat/
│           └── route.ts             # streamText + tools
├── components/
│   ├── assistant-ui/                # CLI-generated Thread, Composer…
│   ├── tool-ui/
│   │   └── weather-widget/          # from @tool-ui/weather-widget
│   ├── layout/                      # ReUI app shell pieces
│   ├── effects/                     # React Bits / backgrounds
│   ├── loaders/                     # copied dot-matrix SVGs
│   └── charts/                      # EvilCharts samples (phase 2)
├── lib/
│   ├── ai/
│   │   └── model.ts                 # deepseek provider factory
│   ├── weather/
│   │   ├── open-meteo.ts            # fetch geocode + forecast
│   │   ├── map-condition.ts         # WMO → conditionCode
│   │   └── to-widget-payload.ts     # → WeatherWidgetProps
│   └── tools/
│       └── get-weather.ts           # AI SDK tool definition
├── toolkit/
│   └── index.ts                     # client Toolkit map
└── tests/                           # unit: mapping + payload shape
```

---

## 5. MVP: Weather tool-call (Phase 0–1)

### 5.1. User story

> User: “Thời tiết Hà Nội hôm nay và 5 ngày tới?”  
> Agent: gọi tool `get_weather({ location: "Hà Nội" })`  
> Server: geocode → forecast Open-Meteo → map → schema Weather Widget  
> UI: render **WeatherWidget** (không raw JSON) + text tóm tắt ngắn.

### 5.2. Tool contract (phác thảo)

```ts
// input (LLM)
{ location: string; units?: "celsius" | "fahrenheit" }

// output → WeatherWidgetProps (tool-ui)
{
  version: "3.1",
  id: string,
  location: { name: string },
  units: { temperature: "celsius" | "fahrenheit" },
  current: {
    temperature, tempMin, tempMax,
    conditionCode, windSpeed?, precipitationLevel?, visibility?
  },
  forecast: Array<{ label, tempMin, tempMax, conditionCode }>, // 1–7
  time: { localTimeOfDay: number }, // 0..1
  updatedAt: string // ISO
}
```

### 5.3. Mapping WMO → condition (ý tưởng)

| WMO codes (rút gọn) | conditionCode |
|---------------------|---------------|
| 0 | clear |
| 1–2 | partly-cloudy |
| 3 | cloudy / overcast |
| 45, 48 | fog |
| 51–57 | drizzle |
| 61–67, 80–82 | rain / heavy-rain |
| 71–77, 85–86 | snow |
| 95–99 | thunderstorm |
| 96, 99 (+ hail codes) | hail |
| wind-dominant edge cases | windy |

*(Bảng đầy đủ sẽ implement + unit test trong code.)*

### 5.4. System prompt gợi ý

- Luôn dùng `get_weather` khi user hỏi thời tiết / nhiệt độ / forecast.
- Không bịa số liệu thời tiết.
- Sau tool result: tóm tắt 1–3 câu; UI widget là nguồn chính.

---

## 6. Lộ trình triển khai (sau khi duyệt plan)

### Phase 0 — Môi trường & scaffold (0.5–1 ngày)

- [x] Node 20+ / pnpm (khuyến nghị; assistant-ui monorepo dùng pnpm)
- [x] `npx assistant-ui@latest create` → Next.js + shadcn + Thread UI
- [x] Cài `@ai-sdk/deepseek`, cấu hình `.env.local`
- [x] Verify chat plain text với `deepseek-v4-flash` (không tool)
- [x] Dark mode + theme tokens khớp shadcn
- [x] Git init, `.env*.local` ignore, README stub

### Phase 1 — Weather E2E (1–2 ngày)

- [x] `npx shadcn@latest add @tool-ui/weather-widget`
- [x] `lib/weather/*` Open-Meteo + WMO map + payload builder
- [x] `get_weather` tool trong `/api/chat`
- [x] Client Toolkit register `get_weather` → WeatherWidget
- [x] Unit tests mapping + payload
- [x] Dot-matrix loader khi tool đang chạy / streaming
- [ ] Manual QA: HN, HCM, Tokyo, invalid city, units °C/°F

### Phase 2 — Shell UI polish (1 ngày)

- [x] App Shell: sidebar thread list, header model badge, settings sheet
- [x] Ambient background + branded empty/welcome (subtle)
- [x] Composer polish: send states, stop, retry (assistant-ui defaults)
- [x] `prefers-reduced-motion` respect (loaders + weather effects)

### Phase 3 — Mở rộng tool-ui gallery (iterative)

Mục tiêu “test hết component” theo **từng tool demo** (mock data trước, API thật sau nếu cần):

| Ưu tiên | Component | Tool demo gợi ý | Status |
|---------|-----------|-----------------|--------|
| P1 | Stats Display, Terminal | `show_stats`, `run_demo_command` (mock) | **done** |
| P1 | Chart + EvilCharts | `show_chart` (mock series) | todo |
| P1 | Option List, Approval Card | frontend tools + human-in-loop | todo |
| P2 | Link Preview, Citation | fetch OG / fake sources | todo |
| P2 | Code Block, Code Diff, Data Table | code review demo | todo |
| P2 | Geo Map | lat/lon từ weather / place search | todo |
| P3 | Media (Image/Video/Audio), social posts | mock artifacts | todo |
| P3 | Plan, Progress Tracker, Question Flow | multi-step agent UX | todo |

### Phase 4 — Hardening (optional)

- [x] Error UI basics (missing key, invalid body, stream onError)
- [ ] Thread persistence (localStorage hoặc assistant-cloud)
- [x] Thinking mode toggle cho V4 Flash (settings sheet → request body)
- [ ] E2E Playwright: “hỏi thời tiết → thấy widget”
- [ ] Deploy Vercel + env secrets

---

## 7. Thiết lập môi trường (checklist)

### 7.1. Yêu cầu máy

- Node.js **≥ 20**
- pnpm **≥ 9** (hoặc npm/yarn; docs tool-ui hay dùng pnpm)
- Git
- Trình duyệt modern (Chrome/Firefox) — Weather Widget có WebGL effects

### 7.2. Secrets

```bash
# .env.local
DEEPSEEK_API_KEY=sk-...

# optional
# DEEPSEEK_BASE_URL=https://api.deepseek.com
# DEEPSEEK_MODEL=deepseek-v4-flash
```

File `.env.local.example` commit; `.env.local` không commit.

### 7.3. Lệnh bootstrap dự kiến (sau approve)

```bash
# 1) Scaffold
npx assistant-ui@latest create
# chọn Next.js + shadcn flavor theo prompt CLI

# 2) AI provider
pnpm add ai @ai-sdk/deepseek zod

# 3) Weather widget
npx shadcn@latest add @tool-ui/weather-widget

# 4) Motion / charts (khi vào phase polish)
pnpm add motion recharts next-themes sonner

# 5) Dev
pnpm dev
```

### 7.4. Smoke tests môi trường

1. `GET /` → chat UI render.
2. Message “Xin chào” → stream text từ DeepSeek.
3. Message “Thời tiết Đà Nẵng” → tool call + WeatherWidget.
4. Network tab: không lộ `DEEPSEEK_API_KEY` ra client.

---

## 8. Quyết định thiết kế cần chốt khi duyệt

| # | Câu hỏi | Đề xuất mặc định | Alternatives |
|---|---------|------------------|--------------|
| 1 | Framework | **Next.js App Router** (CLI assistant-ui) | Vite SPA + custom runtime (phức tạp hơn) |
| 2 | Package manager | **pnpm** | npm |
| 3 | Model default | **`deepseek-v4-flash`**, non-thinking | thinking mode / `v4-pro` |
| 4 | Units mặc định | **celsius** (VN) | fahrenheit, auto theo locale |
| 5 | Thread list | local in-memory trước | localStorage / cloud sau |
| 6 | Ngôn ngữ UI | **Tiếng Việt** UI chrome + EN code comments | bilingual |
| 7 | Scope “test hết component” | Phase 1 weather only; gallery mock tools phase 3 | cài hết tool-ui ngay (nặng) |
| 8 | Visual intensity | **Subtle** (loaders + light bg) | full React Bits particle (dễ rối) |

---

## 9. Rủi ro & mitigation

| Rủi ro | Ảnh hưởng | Mitigation |
|--------|-----------|------------|
| DeepSeek tool-calling edge cases với AI SDK version | Tool không fire / schema mismatch | Pin AI SDK versions; test manual; fallback `@ai-sdk/openai` + baseURL |
| Weather Widget schema version (`3.1`) đổi | Render fail | Pin component source; `safeParse` + fallback JSON card |
| Open-Meteo rate limit / downtime | Tool fail | Error result có message rõ; UI sonner + retry |
| WebGL weather effects nặng mobile | Jank | Respect reduced-motion; optional low-fx mode |
| Over-animate (React Bits + loaders) | UX ồn | Chỉ 1–2 effect/slot; design guideline “quiet by default” |
| Cài quá nhiều tool-ui cùng lúc | Diff khổng lồ, khó review | Thêm từng component theo phase |
| API key leak | Security | Server-only env; no client DeepSeek calls |

---

## 10. Tiêu chí xong MVP (Definition of Done)

- [x] Chat stream ổn định với `deepseek-v4-flash`
- [x] Câu hỏi thời tiết kích hoạt **đúng 1 tool** `get_weather`
- [x] Weather Widget hiển thị location, temp, condition, forecast ≥ 5 ngày
- [x] Invalid location → message lỗi thân thiện, không crash
- [x] Không raw tool JSON lộ ra thread khi parse thành công
- [x] Dot-matrix (hoặc spinner chuẩn) khi đang chờ tool
- [x] README: setup env + 3 prompt demo
- [x] Unit test pass cho WMO mapping + payload shape

---

## 11. Tài liệu tham chiếu

| Chủ đề | Link |
|--------|------|
| assistant-ui | https://github.com/assistant-ui/assistant-ui · https://www.assistant-ui.com/docs |
| tool-ui | https://github.com/assistant-ui/tool-ui · https://tool-ui.com/docs/quick-start |
| Weather Widget | https://tool-ui.com/docs/weather-widget |
| DeepSeek API | https://api-docs.deepseek.com/ |
| AI SDK DeepSeek | https://ai-sdk.dev/providers/ai-sdk-providers/deepseek |
| Open-Meteo Forecast | https://open-meteo.com/en/docs |
| Open-Meteo Geocoding | https://open-meteo.com/en/docs/geocoding-api |
| ReUI | https://reui.io/ |
| React Bits | https://reactbits.dev/ |
| EvilCharts | https://evilcharts.com/docs |
| Dot-matrix loaders | https://dot-matrix-animations.vercel.app/ |

---

## 12. Đề nghị bước tiếp theo (sau khi bạn duyệt)

1. Bạn review file này — comment chỉnh **mục 8 (quyết định thiết kế)** nếu khác mặc định.  
2. Approve → implement **Phase 0 + Phase 1** (scaffold + weather E2E).  
3. Sau khi weather OK → Phase 2 polish + Phase 3 gallery tools.

---

## 13. Ghi chú cho reviewer

- Workspace hiện **trống** (chưa có app code) → plan giả định greenfield.  
- “Tận dụng hết component” là **mục tiêu lab dài hơi**; MVP chỉ **chứng minh pipeline** tool-call → generative UI với weather.  
- ReUI / React Bits / EvilCharts / dot-matrix là **lớp vỏ & trạng thái**, không thay runtime chat hay tool schema.  
- Ưu tiên **copy-paste components vào repo** (shadcn style) để custom theme và tránh lock version registry.

---

**Kết luận ngắn:** Stack chuẩn là **Next.js + assistant-ui + AI SDK + `@ai-sdk/deepseek` + tool-ui (copy) + Open-Meteo adapter**. MVP = `get_weather` → Weather Widget. Các thư viện visual gắn vào shell/loading/charts theo phase, không block E2E weather.

Chờ bạn duyệt / chỉnh sửa trước khi code.
)
