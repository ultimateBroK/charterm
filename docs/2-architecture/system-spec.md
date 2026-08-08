# Đặc tả Kiến trúc & Giao diện Hệ thống

Tài liệu kỹ thuật tổng quan về kiến trúc phần mềm, design system và tokens giao diện của **Chart Lab — Research Desk**.

---

## 1. Tổng quan Kiến trúc

Dự án áp dụng mô hình phân tách giữa **Research Desk Lean** (REST API trực tiếp không qua LLM) và **AI Chat Assistant** (Generative UI + DeepSeek LLM):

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

## 2. Phân lớp Thành phần (Architectural Layers)

| Lớp (Layer) | Thư mục / File | Trách nhiệm |
|-------------|----------------|-------------|
| **Desk UI** | `app/(desk)/*`, `components/desk/*` | Các trang Overview, Watchlist, Analyze, Backtest, Correlation, Calendar, Sessions, Chat, Canvas, Notebook |
| **Desk API** | `app/api/desk/*` | 14 REST endpoints phục vụ dữ liệu Desk (`no-store` cache headers) |
| **Desk Domain** | `lib/desk/*` | Quản lý Watchlist, Series nến, SMC, Correlation, Preferences, AI Interpret |
| **Chat Route** | `app/api/chat/route.ts` | Khởi tạo model (multi-provider), System Prompt, đăng ký 10 Zod tools và streamText |
| **Tools Contract**| `lib/tools/*.ts` | Định nghĩa Zod input/output schema và phương thức `execute` (10 tools AI) |
| **Forex Domain** | `lib/forex/*` | Tính toán chỉ báo (EMA, Fib, S/R), SMC, Sessions, News, Data sources |
| **OCR** | `lib/ocr/mineru.ts` | MinerU — trích xuất nội dung ảnh MT4/MT5 thành Markdown text |
| **Generative UI** | `toolkit/forex.tsx`, `components/tool-ui/*` | Map kết quả tool call thành các React Widgets tương tác |
| **Database** | `lib/db/schema.ts`, `lib/db/sqlite.ts` | Drizzle ORM + `node:sqlite` persistence |

---

## 3. Design System & Design Tokens

### Dual-Theme Palette (`app/globals.css`)
Sử dụng các tokens màu sắc tối ưu độ tương phản thay vì Tailwind emerald/red mặc định:

| Mode | Canvas Background | Primary Accent | Bull/Bear Color |
|------|-------------------|----------------|-----------------|
| **Dark** | AMOLED Black `#000000` | Soft Mint `oklch(0.78 0.13 168)` | Brighter Bull / Bear |
| **Light** | Cool Paper `#f8fafc` | Deep Teal `oklch(0.4 0.1 170)` | Darker Bull / Bear |

*Utility classes:* `text-bull`, `text-bear`, `text-warn`, `text-info`, `bg-primary-soft`.

### Liquid Glass Surface System
Hệ thống hiệu ứng kính thủy tinh mờ (`backdrop-filter`) phân cấp:

| Class | Mục đích sử dụng |
|-------|------------------|
| `glass-surface` | Thẻ nội dung tiêu chuẩn (`DeskCard`) |
| `glass-elevated` | Sheets, Composer, Hero cards & AI Signal card |
| `glass-nav` | Sidebar, Topbar, Mobile Bottom Nav, Sticky Headers |
| `glass-inset` | Các vùng lồng bên trong một card |
| `glass-chip` | Pills, Segmented controls, Select inputs |
| `glass-solid` | Nền canvas của biểu đồ nến (tối ưu khả năng đọc nến) |

---

## 4. Multi-Platform Responsive Layout

- **Desktop (≥1024px):** Navigation rail bên trái, biểu đồ Analyze mở rộng full-width, bảng dữ liệu mật độ cao.
- **Tablet (768px - 1023px):** Navigation rail thu gọn thành icon.
- **Mobile (<768px):** Bottom Navigation bar, Hamburger menu full-screen, tối ưu diện tích chạm (≥44px), hiển thị safe-area padding.
- **Loaders:** Hiệu ứng Dot-matrix animations 5x5 (`loading`, `thinking`, `radar`, `scan`, `stream`, `pulse`).

---

## 5. Quy chuẩn chống lỗi Hydration Mismatch (Hydration Safety Standard)

Để xử lý dứt điểm và ngăn ngừa lỗi **Hydration Mismatch** trong Next.js App Router (React 19):

1. **Tuyệt đối không đọc Client Storage/Globals đồng bộ trong JSX**: Không gọi `localStorage`, `window`, `document`, `loadLabSettings()` hay `readDataSource()` trực tiếp trong câu lệnh JSX trong quá trình render.
2. **Khởi tạo State an toàn với SSR**:
   - Sử dụng state mặc định đồng nhất với Server (`DEFAULT_LAB_SETTINGS`, `DEFAULT_INDICATORS`).
   - Đọc dữ liệu từ `localStorage` hoặc Client APIs trong `useEffect` sau khi mount.
3. **Sử dụng Hook `useIsMounted()`**:
   - Sử dụng hook [`hooks/use-mounted.ts`](file:///home/ultimatebrok/Projects/chat-test/hooks/use-mounted.ts) khi cần render thành phần phụ thuộc thông tin Client/Trình duyệt:
   ```tsx
   import { useIsMounted } from "@/hooks/use-mounted";

   const isMounted = useIsMounted();
   if (!isMounted) return <FallbackSkeleton />;
   ```

