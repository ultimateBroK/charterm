# Đặc tả Kiến trúc & Giao diện Hệ thống

Tài liệu kỹ thuật tổng quan về kiến trúc phần mềm, design system, tokens giao diện và quy chuẩn an toàn của **Chart Lab — Research Desk**.

---

## 1. Tổng quan Kiến trúc Đa Tầng

Dự án áp dụng mô hình phân tách giữa **Research Desk Lean** (REST API trực tiếp không qua LLM), **AI Chat Assistant** (Generative UI + 16 Tools), **MT5 Bridge / Live Ticks** và **Telegram Bot Automation**:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ Browser Client (DashboardShell · DualClock UTC/UTC+7 · Liquid Glass Tokens) │
│ ├─ Desk Pages: Overview · Watchlist · Analyze · Backtest · Corr · Calendar │
│ │              Sessions · Forecast · MT5 · Academy · Blog · Zen · Canvas    │
│ │   GET /api/desk/*   → lib/desk → lib/forex                                │
│ │   POST /api/mt5/*   → MT5 Webhook & Account Tracker                       │
│ │   POST /api/desk/interpret → AI Educational Signal                         │
│ └─ /chat  ChatWorkspace · AssistantRuntime · Generative Tool-UI             │
└──────────────────────────────────────┬──────────────────────────────────────┘
                                       │ POST /api/chat
┌──────────────────────────────────────▼──────────────────────────────────────┐
│ Next.js Route Handler (app/api/chat/route.ts)                               │
│ Multi-Provider Router: DeepSeek | OpenAI | Google Gemini | Custom           │
│ Auto Fallback Chain + MinerU OCR Image Parsing + MT5 DST Time Offset        │
│                                                                             │
│ 16 AI Tools Suite:                                                          │
│ ├─ Market & TA: analyze_forex, compare_forex, forex_correlation, weather   │
│ ├─ Timing & ICT: forex_session, forex_smc, forex_full, economic_calendar    │
│ ├─ News & Intelligence: forex_web_analysis, show_plan, forex_forecast       │
│ └─ Risk & Journal: calculate_position_size, evaluate_plan, get_risk_exposure│
│                    get_trade_analytics, export_trade_journal                │
└──────────────────┬───────────────────────┬───────────────────┬──────────────┘
                   │                       │                   │
            Gate / Dukascopy         Forex Factory       Telegram Bot
            Live Ticks Engine       Web Portals (OCR)   MT5 EA Webhook
```

---

## 2. Phân lớp Thành phần (Architectural Layers)

| Lớp (Layer) | Thư mục / File | Trách nhiệm chính |
|-------------|----------------|-------------------|
| **Desk UI** | `app/(desk)/*`, `components/desk/*` | Các trang chức năng: Overview, Watchlist, Analyze, Backtest, Correlation, Calendar, Sessions, Forecast, MT5, Academy, Blog, Zen, Canvas, Notebook |
| **Blog & Visualizers**| `app/(desk)/blog/*`, `components/blog/*`, `lib/blog/*` | Không gian bài viết, mục lục động (TOC), thanh tiến trình đọc, biểu đồ Evil Charts |
| **Content Pipeline** | `scripts/scrape_article.py`, `data/articles/*` | Tự động cào Substack, tối ưu hóa ảnh PNG transparent & cấu trúc Markdown |
| **Desk REST APIs** | `app/api/desk/*` | 15+ REST endpoints phục vụ dữ liệu trực tiếp cho Desk (`no-store` cache) |
| **MT5 APIs** | `app/api/mt5/*` | Nhận webhook từ EA MT5, lưu trữ trạng thái tài khoản & danh sách vị thế |
| **Telegram Suite** | `app/api/telegram/*`, `lib/telegram/*` | Dispatch tín hiệu, snapshot tài khoản, tạo chart và gửi báo cáo Telegram |
| **Chat Route** | `app/api/chat/route.ts` | Multi-provider router, System Prompt v2, đăng ký 16 Zod tools và streamText |
| **Tools Contract**| `lib/tools/*.ts` | Định nghĩa Zod input/output schema và phương thức `execute` (16 tools AI) |
| **Forex Domain** | `lib/forex/*` | Tính toán chỉ báo (EMA, Fib, S/R), SMC, Sessions, News, Data feeds |
| **OCR Service** | `lib/ocr/mineru.ts` | MinerU — trích xuất nội dung ảnh bảng lệnh MT4/MT5 thành text |
| **Generative UI** | `toolkit/forex.tsx`, `components/tool-ui/*` | Map kết quả tool call thành các React Widgets tương tác trực quan |
| **Wellness Engine**| `components/wellness/*`, `components/zen/*` | Focus timer (Pomodoro), bộ phát soundscapes và bài tập thở 4-7-8 |
| **PWA & Offline** | `components/pwa-register.tsx`, `app/offline` | Service Worker đăng ký PWA và hỗ trợ giao diện offline |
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
| `glass-elevated` | Sheets, Composer, Hero cards, AI Signal card & Modal |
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

## 5. Quy chuẩn Chống Lỗi Hydration Mismatch (Hydration Safety Standard)

Để xử lý dứt điểm và ngăn ngừa lỗi **Hydration Mismatch** trong Next.js App Router (React 19):

1. **Tuyệt đối không đọc Client Storage/Globals đồng bộ trong JSX**: Không gọi `localStorage`, `window`, `document`, `loadLabSettings()` hay `readDataSource()` trực tiếp trong câu lệnh JSX trong quá trình render.
2. **Khởi tạo State an toàn với SSR**:
   - Sử dụng state mặc định đồng nhất với Server (`DEFAULT_LAB_SETTINGS`, `DEFAULT_INDICATORS`).
   - Đọc dữ liệu từ `localStorage` hoặc Client APIs trong `useEffect` sau khi mount.
3. **Sử dụng Hook `useIsMounted()`**:
   - Sử dụng hook [hooks/use-mounted.ts](file:///home/ultimatebrok/Projects/chat-test/hooks/use-mounted.ts) khi cần render thành phần phụ thuộc thông tin Client/Trình duyệt:
   ```tsx
   import { useIsMounted } from "@/hooks/use-mounted";

   const isMounted = useIsMounted();
   if (!isMounted) return <FallbackSkeleton />;
   ```
