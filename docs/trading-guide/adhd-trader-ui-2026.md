# ADHD Trading Desk — Đặc tả UI & Layout linh hoạt (FX, 2026)

> **Trạng thái:** đề xuất thay thế shell hiện tại của `chat-test`.
> **Đối chiếu mã nguồn:** commit `7b2a4f3` — 2026-10-16 (`feat(mt5): add RiskGuardCard…`).
> **Ngày soạn:** 2026-10-17. Mọi con số "hiện trạng" đều đo trực tiếp từ repo.

---

## 0. TL;DR — 7 quyết định

1. **Bỏ mô hình topbar + tab + sub-tab.** Thay bằng 3 vùng ổn định: **Rail** (56 → 232px), **Canvas**, **Context rail** (280–420px). Điều hướng chuyển vào rail + command palette, không nằm trong topbar.
2. **Workspace thay cho trang.** Bốn workspace: `Execute`, `Analyze`, `Review`, `Journal`. Mỗi workspace là một **route thật** (`/execute`, `/analyze`, `/review`, `/journal`), không phải `?tab=`.
3. **Layout là dữ liệu, không phải JSX.** Mỗi panel là widget có `id`, `min`, `max`, `priority`; layout lưu JSON theo workspace, khôi phục sau reload, reset bằng double-click.
4. **Một hành động chính mỗi màn.** `NextActionCard` trả lời "làm gì bây giờ" bằng một câu + một nút. Mọi thứ khác là thứ cấp.
5. **Friction có chủ đích ở nơi nguy hiểm, zero friction ở nơi an toàn.** Vé vào lệnh 3 bước + preview bằng USD; đóng panel, đổi symbol, đổi timeframe phải tức thì.
6. **Một accent duy nhất.** Teal cho hành động/hành trình; bull/bear chỉ cho giá và P&L; amber chỉ cho thời gian & rủi ro. Vàng gold hiện tại (`oklch(0.82 0.165 85)`) bị giáng cấp khỏi vai trò accent.
7. **Shell không phụ thuộc Next.js.** Repo đang chuyển sang TanStack Router (`src/compat/next-link.tsx`); shell mới chỉ dùng `Link`/`useRouterState` qua lớp compat, không import `next/*`.

---

## 1. Hiện trạng: vì sao shell này không phục vụ ADHD

Đo từ repo tại commit nêu trên:

| # | Hiện trạng (đã kiểm) | Tác động lên ADHD | Luật thay thế |
|---|---|---|---|
| 1 | 4 hub × 10 sub-tab; sub-tab nằm trong `?tab=` của cùng một route | Phải nhớ "tab nào chứa gì"; back/refresh rơi về tab mặc định, mất ngữ cảnh | Route thật + rail phẳng 5 mục + command palette |
| 2 | `UnifiedTerminalPage` xếp dọc: watchlist `lg:w-72` + Analyze + Forecast bật/tắt | 3 vùng tranh chỗ; bật forecast đẩy chart khỏi màn hình | Grid 3 vùng + panel resizable, không stack |
| 3 | `components/ui/resizable.tsx` tồn tại nhưng **0 nơi sử dụng** | Không có layout linh hoạt thật, chỉ có bật/tắt | `react-resizable-panels@4.12` (đã có trong deps) + persistence |
| 4 | Topbar cao `h-12` (48px) chứa logo, dock, nav, clock live, model badge, theme, settings, chat | Quá tải thị giác ở đúng dải mắt nhìn nhiều nhất | Command bar 44px: route + symbol + clock + ⌘K; còn lại vào rail |
| 5 | `app/globals.css` 922 dòng, 2 theme; dark dùng nền AMOLED `#000` + accent gold | Gold vừa là thương hiệu vừa là màu cảnh báo → não không phân biệt "nhấn" và "chú ý" | Token semantic 3 tầng, accent tách khỏi warning |
| 6 | 30 primitive UI, ~40 component desk chồng chéo (nhiều card "hero", nhiều bảng watchlist) | Mỗi màn một kiểu trình bày → phải học lại giao diện | Bộ khung panel + 9 widget chuẩn, một kiểu số liệu |
| 7 | Chuyển dịch Next → TanStack đang diễn ra (`src/compat/*`, Vite 8.3.4, React 19.2) | Shell cũ import `next/navigation`, `next/link` → chặn đường migration | Shell mới router-agnostic, một lớp `Link` duy nhất |

**Kết luận:** vấn đề không phải "thiếu đẹp". Vấn đề là **cấu trúc thông tin tuyến tính** (topbar → tab → sub-tab → panel) trong khi trader ADHD cần **cấu trúc không gian** (mọi thứ ở đúng một chỗ, nhìn là thấy, không phải nhớ).

---

## 2. Tám ràng buộc ADHD → tám luật UI

Không có "giao diện cho ADHD" chung chung. Có các ràng buộc cụ thể, mỗi ràng buộc sinh ra một luật kiểm chứng được.

| Đặc điểm | Biểu hiện khi trade FX | Luật UI | Thành phần chịu trách nhiệm |
|---|---|---|---|
| Working memory nhỏ (~3–5 mục) | Quên SL/TP, quên lý do vào lệnh, quên tin sắp ra | Không bao giờ ẩn ngữ cảnh quyết định; context rail luôn hiện setup + risk + thời gian | `ContextRail`, `RiskMeter` |
| Time blindness | Giữ lệnh quá lâu, vào lệnh sát giờ tin, bỏ lỡ killzone | Thời gian phải là **đồng hồ đếm ngược**, không phải mốc "14:30" | `SessionClock`, `NewsBlackout`, `CandleTimer` |
| Khó bắt đầu (task initiation) | Mở app rồi lướt 20 phút không vào việc | Một nút "Bắt đầu phiên" sinh checklist 3 bước | `NextActionCard` |
| Hyperfocus + attention residue | Mở 6 tab, đổi symbol liên tục, mất mạch phân tích | Một workspace active; Focus mode; tạm dừng thông báo không thiết yếu | `FocusMode`, notification tiers |
| Impulsivity | Vào lệnh không kế hoạch, DCA ngược khi giá đi xa | Friction 3 bước + risk tính bằng USD + cooldown sau lệnh thua | `TradeTicket`, `LossStreakGuard` |
| Điều hoà cảm xúc kém | Revenge trade ngay sau khi bị SL | Khoá mềm 60s sau 2 lệnh thua liên tiếp; bắt buộc ghi 1 câu lý do | `LossStreakGuard`, `JournalPrompt` |
| Dopamine thấp | Over-trading để tìm cảm giác; chán khi thị trường đi ngang | Thay novelty bằng tiến độ: phiên đã hoàn thành, checklist đã tick | `SessionProgress`, `Streak` (không kiểu casino) |
| Quá tải giác quan | Chart + 12 badge + marquee + toast cùng lúc | Ngân sách thị giác: 1 accent, tối đa 2 badge động, marquee mặc định tắt | design tokens + `MotionPolicy` |

**Căn cứ ngoài repo (đã kiểm):**

- W3C **COGA — Making Content Usable for People with Cognitive and Learning Disabilities** (Working Group Note, 2021) đưa ra objective/pattern bổ trợ cho WCAG 2.2, trong đó nhấn mạnh giảm phụ thuộc trí nhớ, giữ nội dung đơn giản và nhất quán. Đây là tài liệu nền cho mục 9.
- **WCAG 2.2 SC 2.5.8 Target Size (Minimum)**, Level AA: vùng chạm tối thiểu **24×24 CSS px** (hoặc khoảng cách đủ). Rail icon 32px, hàng bảng 32–40px đều thoả.
- **Alonso Virgós et al., IJIMAI 2026** — *Exploring Web Accessibility and Usability for Users with ADHD*: kết luận nhiều guideline chuẩn cho kết quả **khác** kỳ vọng khi test với người ADHD, nên "đừng giả định guideline chung là đủ"; phải test với chính người dùng. Hệ quả: mục 12 bắt buộc telemetry + A/B, không tin cảm tính.
- Nghiên cứu về gamblification trong fintech (2025–2026) cho thấy gamification + giao dịch tức thời tạo vòng phản hồi dopamine giống cờ bạc, làm tăng tần suất giao dịch. Hệ quả: **không** dùng streak/level/confetti cho lệnh; phần thưởng chỉ gắn với **quy trình** (hoàn thành checklist), không gắn với **kết quả lệnh**.

---

## 3. Ngôn ngữ thị giác: "Calm Instrument"

### 3.1 Ba lớp bề mặt

| Lớp | Dùng cho | Nền | Viền | Blur |
|---|---|---|---|---|
| Canvas | nền workspace | `--bg` (AMOLED `#000` hoặc ink `oklch(0.14 0.006 240)`) | không | không |
| Panel | chart, bảng, card | `--panel` = canvas +4% L | 1px hairline `--line` | **không** |
| Overlay | sheet, dialog, palette | `--overlay` + 8% L | 1px `--line-strong` | 12px, chỉ ở đây |

Hiện tại `glass-surface` phủ blur khắp nơi; panel thường chỉ cần hairline. Blur chỉ dành cho overlay để mắt còn phân biệt "nổi lên" với "nằm trên mặt bàn".

### 3.2 Palette (token semantic)

```css
/* app/tokens.css — dark (mặc định cho desk) */
:root[data-theme="dark"] {
  --bg:            oklch(0.145 0.006 240);
  --bg-inset:      oklch(0.125 0.006 240);
  --panel:         oklch(0.175 0.007 240);
  --panel-hover:   oklch(0.195 0.008 240);
  --line:          oklch(0.34 0.008 240 / 0.55);
  --line-strong:   oklch(0.42 0.01 240 / 0.8);
  --fg:            oklch(0.94 0.008 240);
  --fg-muted:      oklch(0.68 0.012 240);
  --fg-faint:      oklch(0.52 0.012 240);

  --accent:        oklch(0.74 0.11 185);   /* teal — hành động, hành trình */
  --accent-weak:   oklch(0.74 0.11 185 / 0.14);
  --bull:          oklch(0.74 0.14 155);
  --bear:          oklch(0.65 0.19 25);
  --warn:          oklch(0.79 0.14 78);    /* CHỈ thời gian / rủi ro */
  --danger:        oklch(0.62 0.2 22);

  --radius: 10px;
  --row-h: 36px;
  --rail-w: 56px;
  --rail-w-open: 232px;
  --context-w: 320px;
  --bar-h: 44px;
  --status-h: 28px;
}
```

**Quy tắc cứng:** `--warn` không bao giờ dùng cho trang trí, badge thương hiệu, hay trạng thái "mới". `--accent` không bao giờ dùng cho P&L. Nếu một màn hình có hơn 3 màu bão hoà, màn hình đó sai.

### 3.3 Chữ & số

| Vai trò | Size / line-height | Weight | Ghi chú |
|---|---|---|---|
| Số liệu chính (giá, P&L) | 20/24 → 28/32 | 600 | `tabular-nums`, căn phải, mono |
| Nhãn bảng | 11/16 | 500 | uppercase, tracking `.08em`, `--fg-muted` |
| Nội dung | 14/20 | 400 | sans |
| Tiêu đề panel | 15/20 | 600 | không uppercase |
| Số phụ (spread, pip) | 12/16 | 400 | mono, `--fg-muted` |

Mọi cột số phải cùng `font-variant-numeric: tabular-nums` và căn phải, để mắt không phải quét lại khi giá nhảy.

### 3.4 Mật độ (người dùng chọn, lưu theo workspace)

| Mức | Row height | Padding panel | Khi nào |
|---|---|---|---|
| Focus | 48px | 16px | đang canh lệnh, 1–2 panel |
| Standard | 36px | 12px | mặc định |
| Scan | 28px | 8px | xem nhiều cặp, không thao tác |

### 3.5 Motion

- 120ms cho hover/focus, 180ms cho panel enter, 240ms cho đổi layout.
- Chỉ animate `transform` + `opacity` + `grid-template-columns` (không animate `width`, không animate số tiền).
- Giá nhảy: flash nền 300ms rồi tắt; **không** nhấp nháy lặp.
- `prefers-reduced-motion: reduce` → mọi transition về 0ms, counter hiện giá trị cuối ngay.
- Không parallax, không aurora WebGL mặc định (repo đã tắt sẵn — giữ nguyên).

---

## 4. Layout linh hoạt — đặc tả

### 4.1 Anatomy

```
┌──────────────────────────────────────────────────────────────────────┐
│ CommandBar 44px  /execute · XAUUSD M15 · LDN 3h12m · ⌘K              │
├──────┼──────────────────────────────────────────┼────────────────────┤
│ Rail │ ┌────────────────────┬─────────────────┐ │ ┌────────────────┐ │
│ 56   │ │ Chart · XAUUSD M15 │ Insight         │ │ │ NextAction     │ │
│ ▣    │ │ resizable · min 480│ SMC/FVG         │ │ ├────────────────┤ │
│ ◫    │ ├────────────────────┴─────────────────┤ │ │ Risk · 1,8R    │ │
│ ◱    │ │ Positions & lệnh                     │ │ ├────────────────┤ │
│ ◲    │ │ 2 mở · +0,42R · SL 3.412             │ │ │ SessionClock   │ │
│ ≡    │ └──────────────────────────────────────┘ │ │ News · CPI 42m │ │
│      │                                          │ └────────────────┘ │
├──────┼──────────────────────────────────────────┼────────────────────┤
│ StatusBar 28px  MT5 ● · 42ms · risk 0,5% · saved 14:02               │
└──────────────────────────────────────────────────────────────────────┘
```

Bốn workspace dùng **cùng một khung**, khác nhau ở panel mặc định. Đây là điểm mấu chốt: người dùng học khung **một lần**, không học lại 10 trang.

### 4.2 Grid & breakpoints

| Breakpoint | Rail | Canvas | Context | Hành vi |
|---|---|---|---|---|
| `< 640` | 0 | 1 cột, full-bleed | 0 — mở bằng sheet | Mobile dock 4 slot ở đáy; chart cao 45svh |
| `640–1023` | 56 (icon) | 1 cột, chart 380px | sheet | Panel thứ 3 trở đi vào sheet |
| `1024–1439` | 56 | `1fr` | 0 hoặc 300 (toggle) | Resizable ngang, tối đa 2 cột |
| `1440–1919` | 56 | `1fr` | 320 | Layout 3 vùng mặc định |
| `≥ 1920` | 232 (mở) | `1fr` min 720 | 360 | Cho phép panel Insight thành rail thứ 3 (4 vùng) |

CSS khung:

```css
.shell {
  display: grid;
  grid-template-columns: var(--rail-w) minmax(0, 1fr) var(--context-w);
  grid-template-rows: var(--bar-h) minmax(0, 1fr) var(--status-h);
  grid-template-areas:
    "bar   bar   bar"
    "rail  main  ctx"
    "stat  stat  stat";
  height: 100dvh;
  gap: 6px;
  padding: 6px;
  background: var(--bg);
}
.shell[data-ctx="off"] { --context-w: 0px; }
.shell[data-rail="open"] { --rail-w: var(--rail-w-open); }
@media (max-width: 1023px) {
  .shell { grid-template-columns: var(--rail-w) minmax(0, 1fr) 0; }
  .shell .ctx { display: none; }
}
```

### 4.3 Hợp đồng Panel

Mỗi panel là một đối tượng dữ liệu; workspace chỉ là danh sách id + kích thước. Không hard-code JSX cho từng workspace.

```ts
// lib/shell/panels.ts
export type PanelId =
  | "chart" | "insight" | "positions" | "orders"
  | "watchlist" | "news" | "session" | "risk"
  | "journal" | "stats" | "calendar" | "ai";

export type PanelDef = {
  id: PanelId;
  title: string;
  rail: "left" | "right" | "canvas";
  min: number;          // % chiều rộng tối thiểu trong canvas
  max: number;
  priority: 1 | 2 | 3;  // 1 = luôn hiện, 3 = chỉ khi có chỗ
  lazy?: boolean;       // mount khi visible
  fetcher?: string;     // key trong SWR/desk-cache
};

export const PANELS: Record<PanelId, PanelDef> = {
  chart:     { id: "chart",     title: "Biểu đồ",       rail: "canvas", min: 40, max: 78, priority: 1 },
  positions: { id: "positions", title: "Vị thế & Lệnh", rail: "canvas", min: 22, max: 60, priority: 1 },
  insight:   { id: "insight",   title: "SMC & Tín hiệu",rail: "canvas", min: 20, max: 40, priority: 2, lazy: true },
  watchlist: { id: "watchlist", title: "Bảng giá",      rail: "left",   min: 14, max: 22, priority: 1 },
  risk:      { id: "risk",      title: "Rủi ro",        rail: "right",  min: 20, max: 30, priority: 1 },
  session:   { id: "session",   title: "Phiên",         rail: "right",  min: 18, max: 28, priority: 1 },
  news:      { id: "news",      title: "Tin sắp ra",    rail: "right",  min: 18, max: 28, priority: 2 },
  ai:        { id: "ai",        title: "Copilot",       rail: "right",  min: 24, max: 40, priority: 3, lazy: true },
  journal:   { id: "journal",   title: "Nhật ký",       rail: "canvas", min: 30, max: 70, priority: 2 },
  stats:     { id: "stats",     title: "Hiệu suất",     rail: "canvas", min: 30, max: 70, priority: 2 },
  calendar:  { id: "calendar",  title: "Lịch kinh tế",  rail: "canvas", min: 30, max: 70, priority: 2 },
  orders:    { id: "orders",    title: "Lệnh chờ",      rail: "canvas", min: 22, max: 45, priority: 2 },
};
```

### 4.4 Preset workspace

| Workspace | Route | Panel mặc định | Mục tiêu thời gian |
|---|---|---|---|
| **Execute** | `/execute` | chart 62% + positions 38% / rail: watchlist, risk, session | Vào/khớp/thoát lệnh trong < 60s |
| **Analyze** | `/analyze` | chart 58% + insight 42% / rail: watchlist, news, ai | Dựng setup, không đặt lệnh |
| **Review** | `/review` | stats + journal / rail: risk, session | Đóng sổ cuối phiên, 5 phút |
| **Journal** | `/journal` | journal full + calendar / rail: stats | Ghi lại, tìm pattern |

`Review` là workspace bắt buộc sau phiên: nó biến việc "nhìn lại" thành một không gian, không phải một quyết định.

### 4.5 Resizable + persistence

Dùng `react-resizable-panels@4.12` (đã có trong `package.json`), không tự viết splitter.

```tsx
// components/shell/shell-canvas.tsx
"use client";
import { Group, Panel, Separator } from "react-resizable-panels";
import { useWorkspaceLayout } from "@/lib/shell/use-workspace-layout";
import { PANELS } from "@/lib/shell/panels";

export function ShellCanvas({ ws }: { ws: WorkspaceKey }) {
  const { layout, setLayout, reset } = useWorkspaceLayout(ws);
  return (
    <Group
      direction="horizontal"
      autoSaveId={`desk:${ws}`}
      onLayout={setLayout}
      className="h-full"
    >
      <Panel id="chart" minSize={PANELS.chart.min} defaultSize={layout.chart ?? 62}>
        <ChartPanel />
      </Panel>
      <Separator
        className="w-px bg-[var(--line)] hover:bg-[var(--accent)] transition-colors
                   focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        aria-label="Kéo để đổi kích thước biểu đồ"
        onDoubleClick={reset}
      />
      <Panel id="positions" minSize={PANELS.positions.min} defaultSize={layout.positions ?? 38}>
        <PositionsPanel />
      </Panel>
    </Group>
  );
}
```

```ts
// lib/shell/use-workspace-layout.ts
const KEY = "desk:layout:v2";
type Store = Record<string, Record<string, number>>;

export function useWorkspaceLayout(ws: WorkspaceKey) {
  const [store, setStore] = useState<Store>(() => read(KEY, {}));
  const layout = store[ws] ?? {};
  const setLayout = useCallback((next: Record<string, number>) => {
    setStore((prev) => {
      const merged = { ...prev, [ws]: { ...prev[ws], ...next } };
      write(KEY, merged);
      return merged;
    });
  }, [ws]);
  const reset = () => setLayout({});
  return { layout, setLayout, reset };
}
```

Yêu cầu bắt buộc cho splitter:

- `role="separator"`, `aria-orientation`, `tabIndex=0`.
- Phím `←/→` dịch 2%, `Shift` + phím dịch 8%, `Home`/`End` về min/max.
- Double-click = reset về preset của workspace.
- Không cho panel nào co xuống dưới `min`; nếu viewport hẹp hơn tổng `min`, panel `priority: 3` tự ẩn (không tạo scrollbar ngang).

### 4.6 Focus mode

`⌘/Ctrl + .` hoặc nút trên header panel → panel chiếm toàn canvas, các panel khác `display:none` (giữ state, không unmount). `Esc` thoát. Khi vào Focus mode: tạm dừng animation, ẩn badge động, giữ status bar. Đây là công cụ chống phân tán rẻ nhất và hiệu quả nhất.

### 4.7 Mô hình state

| Loại state | Nơi lưu | Ví dụ | Lý do |
|---|---|---|---|
| Route | URL path | `/execute`, `/review` | Back/forward, bookmark, deep link |
| Ngữ cảnh thị trường | URL search | `?sym=XAUUSD&tf=M15` | Chia sẻ được, F5 không mất |
| Layout & density | `localStorage` (`desk:layout:v2`) | tỉ lệ panel, rail mở/đóng | Thuộc về máy, không làm bẩn URL |
| Dữ liệu | cache tầng `lib/desk` + fetch hook | watchlist, positions | Không fetch lại khi đổi layout |
| Tạm thời | component state | hover, draft note | Không persist |

Cấm: `?tab=` lồng nhau. Nếu một thứ cần một URL riêng, nó là một route.

### 4.8 Trạng thái rỗng / tải / lỗi

- **Rỗng:** một dòng giải thích + một nút. Không minh hoạ lớn.
- **Tải:** skeleton đúng chiều cao cuối (không nhảy layout). Chart skeleton vẽ trục giả.
- **Lỗi:** nói nguyên nhân + hành động. Ví dụ: "MT5 chưa kết nối — mở Settings › Kết nối". Không "Đã xảy ra lỗi".

### 4.9 Mobile

- Dock 4 slot: Execute · Analyze · Review · Copilot. Không nhồi 10 mục.
- Chart full-bleed, cao `45svh`; panel dưới dạng sheet với snap point 50% / 92%.
- Không split view dọc trên mobile — một việc một lúc.
- Nút "Bắt đầu phiên" là FAB duy nhất; các FAB khác bị cấm.

---

## 5. Danh mục widget bắt buộc

| # | Widget | Trả lời câu hỏi | Dữ liệu | Vị trí | A11y |
|---|---|---|---|---|---|
| 1 | `NextActionCard` | "Giờ làm gì?" | checklist phiên, trạng thái risk | Context rail, đầu tiên | `role=region`, 1 nút chính |
| 2 | `RiskMeter` | "Còn bao nhiêu R hôm nay?" | equity, risk/ngày, DD còn lại | Context rail | số + thanh, `aria-valuenow` |
| 3 | `SessionClock` | "Còn bao lâu tới đóng cửa/killzone?" | lịch phiên ICT | Context rail + command bar | đếm ngược, không đọc 2s/lần |
| 4 | `NewsBlackout` | "Có tin gì chặn tôi?" | lịch kinh tế | Context rail, banner khi < 30m | `role=status`, `aria-live=polite` |
| 5 | `ChartPanel` | "Cấu trúc đang thế nào?" | OHLC + SMC | Canvas chính | lightweight-charts v5, bàn phím cho crosshair |
| 6 | `PositionsPanel` | "Tôi đang mở gì, lời/lỗ bao nhiêu?" | MT5 positions | Canvas dưới | bảng, cột P&L mono |
| 7 | `TradeTicket` | "Nếu vào, tôi mất bao nhiêu?" | risk calc, SL/TP | Overlay | 3 bước, focus trap, Esc huỷ |
| 8 | `LossStreakGuard` | "Tôi có nên dừng?" | lịch sử lệnh | Overlay chặn | khoá mềm 60s, có nút "Tôi hiểu" |
| 9 | `JournalPrompt` | "Vì sao tôi vào lệnh này?" | note | Overlay sau khi đóng lệnh | 1 textarea, 10s, skip được |
| 10 | `FocusTimer` | "Còn bao lâu nữa được nghỉ?" | Pomodoro 25/5 (đã có Zen) | Command bar | đếm ngược + 1 nút |

Nguyên tắc: **mỗi widget chỉ trả lời một câu hỏi.** Widget nào trả lời hai câu thì tách.

---

## 6. Luồng vào lệnh có friction (3 bước)

Mục tiêu: không chặn người dùng giỏi, nhưng buộc bộ não impulsivity phải đi qua một cửa có số.

```
[1] SETUP            [2] RISK              [3] CONFIRM
Cặp · Hướng          SL (pip) · TP (pip)   Risk $ · % equity
Entry · TF           Size (auto từ risk)   R:R · news conflict
        │                    │                      │
        └── preview chart ───┴── preview impact ────┘
                              │
                     nếu risk > 1% equity → gõ "OK" để xác nhận
```

Quy tắc:

1. **Risk luôn bằng tiền trước, pip sau.** "Mất 42 USD (0,42%)" hiệu quả hơn "SL 18 pip".
2. SL/TP pre-fill từ cấu trúc SMC gần nhất (repo đã có `lib/forex/smc`), người dùng sửa được.
3. Không có nút "Mua nhanh"/"Bán nhanh". Nếu cần vào lệnh trong 2 giây, đó là dấu hiệu không nên vào.
4. Nếu `news` trong 15 phút tới → banner vàng trong bước 3, yêu cầu tick "Tôi biết tin đang ra".
5. Sau khi lệnh khớp: toast 1 dòng + journal prompt (skippable). Không confetti.
6. Sau 2 SL liên tiếp: `LossStreakGuard` khoá nút gửi lệnh 60 giây, hiện "2 lệnh thua liên tiếp. Nghỉ 60s." Không giảng đạo.
7. DCA ngược chiều: nếu lệnh mới cùng chiều ngược hướng lệnh đang lỗ và khoảng cách < 0.5×ATR → cảnh báo "Đây là DCA ngược. Tổng risk sẽ thành X%." Người dùng vẫn làm được, nhưng phải thấy số.

---

## 7. Mã khung shell

```tsx
// components/shell/desk-shell.tsx
export function DeskShell({ workspace, children }: { workspace: WorkspaceKey; children: ReactNode }) {
  const [railOpen, setRailOpen] = usePersistentState("desk:rail", false);
  const [ctxOpen, setCtxOpen] = usePersistentState("desk:ctx", true);
  const [focus, setFocus] = useState<PanelId | null>(null);

  return (
    <div
      className="shell"
      data-rail={railOpen ? "open" : "closed"}
      data-ctx={ctxOpen ? "on" : "off"}
      data-focus={focus ?? undefined}
    >
      <CommandBar onToggleRail={() => setRailOpen(!railOpen)} onToggleCtx={() => setCtxOpen(!ctxOpen)} />
      <RailNav open={railOpen} workspace={workspace} />
      <main className="min-w-0 overflow-hidden">{children}</main>
      <ContextRail hidden={!ctxOpen} workspace={workspace} />
      <StatusBar />
    </div>
  );
}
```

Điều hướng rail (5 mục, không hơn):

| Icon | Route | Nhãn | Ghi chú |
|---|---|---|---|
| ▣ | `/execute` | Thực thi | mặc định |
| ◫ | `/analyze` | Phân tích | |
| ◱ | `/review` | Nhìn lại | có dot khi phiên chưa review |
| ◲ | `/journal` | Nhật ký | |
| ⚙ | `/settings` | Cài đặt | sheet, không phải trang |

Bên dưới rail: avatar + trạng thái kết nối (một dot, tooltip). Không có mục thứ 6.

---

## 8. Bàn phím & command palette

| Phím | Hành động |
|---|---|
| `⌘K` / `Ctrl K` | Command palette: đổi cặp, timeframe, workspace, panel, lệnh |
| `⌘.` | Focus mode panel đang trỏ |
| `Esc` | Thoát focus / đóng overlay |
| `[` `]` | Workspace trước / sau |
| `1..4` | Chọn preset layout trong workspace |
| `G` rồi `E/A/R/J` | Nhảy workspace (kiểu Vim) |
| `?` | Bảng phím tắt |
| `←/→` trên separator | Resize 2% (`Shift` 8%) |

Palette là **đường đi tắt duy nhất** cho hành động hiếm. Không có menu 3 tầng nào khác.

---

## 9. Checklist accessibility + cognitive

| # | Yêu cầu | Căn cứ | Cách kiểm |
|---|---|---|---|
| 1 | Mọi target ≥ 24×24 CSS px | WCAG 2.2 SC 2.5.8 (AA) | audit bounding box |
| 2 | Focus ring 2px, offset 2px, tương phản ≥ 3:1 | WCAG 2.2 SC 1.4.11, 2.4.11 | screenshot + computed style |
| 3 | Chữ thường ≥ 4.5:1, chữ lớn ≥ 3:1 | WCAG 2.2 SC 1.4.3 | contrast probe |
| 4 | Không dùng màu làm tín hiệu duy nhất (P&L có dấu +/−) | SC 1.4.1 | review component |
| 5 | Không tự chạy marquee/carousel quá 5s | SC 2.2.2 | mặc định tắt |
| 6 | Đếm ngược không đọc bằng screen reader mỗi giây | COGA + SC 4.1.3 | `aria-live=off`, đọc mỗi phút |
| 7 | Không bắt nhớ dữ liệu giữa 2 bước (mang số sang bước sau) | COGA | walkthrough 3 bước |
| 8 | Nội dung quan trọng không nằm sau hover | COGA | keyboard-only pass |
| 9 | Ngôn ngữ đơn giản, câu < 20 từ cho nhãn hành động | COGA | copy review |
| 10 | Reduced motion tôn trọng ở mọi animation | SC 2.3.3 | `prefers-reduced-motion` test |

---

## 10. Ngân sách hiệu năng

| Hạng mục | Mục tiêu | Cách đạt |
|---|---|---|
| JS shell ban đầu | ≤ 180 KB gzip | Không import chart lib trong shell; panel `lazy` |
| LCP | ≤ 2.0s (4G, máy tầm trung) | Chart mount sau khung; skeleton tĩnh |
| INP | ≤ 200ms | Không re-render cả workspace khi resize (chỉ panel) |
| CLS | ≤ 0.05 | Mọi panel có `min-height` cố định |
| Chuyển workspace | ≤ 100ms | Prefetch route, giữ state panel |
| Fetch watchlist (cache hit) | ≤ 50ms | Cache tầng `lib/desk` |
| Số request khi mở app | ≤ 4 | Gộp config, watchlist, positions, session |

---

## 11. Lộ trình thay thế (6 bước, ship được từng bước)

| Phase | Việc | File | Gate |
|---|---|---|---|
| 0 | Token + khung shell sau flag `NEXT_PUBLIC_DESK_V2` | `app/tokens.css`, `components/shell/*` | Trang cũ vẫn chạy nguyên |
| 1 | Route thật + redirect `?tab=` cũ | `src/routes/_desk.execute.tsx` … | Deep link cũ không 404 |
| 2 | Panel registry + resizable + persistence; port chart/watchlist/positions | `lib/shell/*`, `components/panels/*` | Reload giữ đúng tỉ lệ |
| 3 | Widget quyết định: NextAction, Risk, SessionClock, News | `components/widgets/*` | Mỗi widget có test dữ liệu rỗng |
| 4 | Trade ticket friction + LossStreakGuard + journal prompt | `components/trade/*` | Không thể gửi lệnh khi thiếu SL |
| 5 | Xoá shell cũ | xoá `dashboard-shell.tsx`, `app-nav.tsx`, `unified-terminal-page.tsx` | Không còn import `next/navigation` trong shell |

Bảng ánh xạ file:

| Hiện tại | Thay bằng |
|---|---|
| `components/layout/dashboard-shell.tsx` (134 dòng) | `components/shell/desk-shell.tsx` + `shell-canvas.tsx` |
| `components/layout/desk-topbar.tsx` (364) | `components/shell/command-bar.tsx` |
| `components/layout/app-nav.tsx` (436) | `components/shell/rail-nav.tsx` + `lib/shell/nav.ts` |
| `components/terminal/unified-terminal-page.tsx` (169) | `src/routes/_desk.execute.tsx` + `components/workspaces/execute.tsx` |
| `components/layout/mobile-bottom-nav.tsx` (16) | `components/shell/mobile-dock.tsx` |
| `components/layout/settings-sheet.tsx` (723) | giữ, thêm tab "Giao diện" (density, layout reset) |
| `app/globals.css` (922) | `app/tokens.css` + `app/shell.css` + `app/legacy.css` (thu hẹp dần) |
| `lib/lab-settings.ts` | thêm `workspaceLayouts`, `density`, `focusMode` |

Nguyên tắc migration: **không big-bang.** Mỗi phase phải chạy được với dữ liệu MT5 thật và có đường lùi bằng flag.

---

## 12. Đo lường (bắt buộc, vì guideline không đủ)

| Event | Thuộc tính | Câu hỏi trả lời |
|---|---|---|
| `workspace_open` | ws, từ đâu (rail/palette/deep link) | Người dùng thật sự vào workspace nào? |
| `panel_resize` | panel, tỉ lệ cũ/mới, ws | Layout mặc định có đúng? |
| `panel_toggle` | panel, hành động | Panel nào bị tắt ngay → thiết kế sai |
| `next_action_click` | action_id, thời điểm từ khi mở app | Time-to-first-action |
| `trade_ticket_step` | step, thời gian mỗi bước, huỷ ở đâu | Friction có quá tay? |
| `impulse_cancel` | lý do (risk cao, news, tự huỷ) | Friction có tác dụng? |
| `focus_mode` | thời lượng, panel | Có ai dùng không? |
| `journal_prompt` | skip/submit, độ dài | Có bị coi là phiền? |

Năm chỉ số chính (mục tiêu sau 4 tuần):

1. `time_to_first_action` ≤ 20s (từ mở app tới tương tác đầu tiên có nghĩa).
2. `context_switch_count` / phiên ≤ 8 (đo số lần đổi workspace + panel).
3. `impulse_cancel_rate` 15–30% (thấp hơn = friction vô dụng; cao hơn = chặn quá tay).
4. `revenge_trade_rate` (lệnh mới < 60s sau SL) ≤ 5%.
5. `review_completion_rate` ≥ 70% phiên có giao dịch.

Guardrail: nếu `trade_ticket_step` trung bình > 25s hoặc tỉ lệ huỷ ở bước 3 > 40%, nới friction ngay. Số liệu thắng ý kiến.

---

## 13. Anti-patterns (đừng làm)

| Anti-pattern | Vì sao | Thay bằng |
|---|---|---|
| Gold/amber làm accent thương hiệu | Trùng màu cảnh báo → mất tín hiệu | Teal cho accent, amber chỉ cho thời gian/rủi ro |
| Marquee giá auto chạy | Chuyển động ngoại vi liên tục phá tập trung | Ticker tĩnh, cập nhật tại chỗ, hoặc tắt mặc định |
| Badge "LIVE"/"AI" nhấp nháy | Tạo cảm giác khẩn cấp giả | Dot tĩnh + tooltip |
| Confetti/streak khi lệnh thắng | Gắn dopamine vào kết quả → tăng tần suất giao dịch | Thưởng quy trình: checklist xong, review xong |
| Toast cho mọi thứ | Mỗi toast là một lần ngắt mạch | 3 tầng: P0 fill/stop, P1 risk, P2 im lặng |
| Popup tin tức tự bật | Cướp focus giữa lệnh | Chỉ banner trong 30 phút trước tin |
| Bảng 10 cột mặc định | Quá tải, phải quét mắt | 5 cột, cột phụ mở bằng disclosure |
| Split view dọc trên mobile | Không đủ chỗ, gây cuộn lạc | Một panel + sheet |
| "Mua nhanh / Bán nhanh" | Bỏ qua risk | Chỉ có "Vào lệnh" mở ticket 3 bước |
| Blur toàn bộ bề mặt | Giảm tương phản, tăng chi phí GPU | Hairline cho panel, blur cho overlay |

---

## 14. Definition of Done

- [ ] 4 workspace chạy được, deep link, back/forward đúng.
- [ ] Rail 5 mục; không còn sub-tab trong URL.
- [ ] Resizable bằng chuột **và** bàn phím; double-click reset; reload giữ tỉ lệ.
- [ ] `priority: 3` tự ẩn khi hẹp, không sinh scrollbar ngang.
- [ ] Mọi panel có skeleton đúng chiều cao, empty state 1 dòng + 1 nút.
- [ ] Một accent; P&L chỉ bull/bear; amber chỉ time/risk (kiểm bằng grep token).
- [ ] Đếm ngược đọc mỗi phút, không mỗi giây.
- [ ] Focus mode bằng `⌘.`, `Esc` thoát, giữ state panel.
- [ ] Trade ticket 3 bước, chặn gửi khi thiếu SL, hiện risk bằng USD.
- [ ] LossStreakGuard + journal prompt có đường skip.
- [ ] `prefers-reduced-motion` tắt toàn bộ animation; không mất thông tin.
- [ ] Contrast AA pass; target 24px pass; keyboard-only đi hết luồng vào lệnh.
- [ ] Không import `next/*` trong `components/shell/*`.
- [ ] Telemetry 8 event chạy, có dashboard 5 chỉ số.

---

## 15. Nguồn

1. W3C, *Making Content Usable for People with Cognitive and Learning Disabilities* (COGA, Working Group Note 29/04/2021) — https://www.w3.org/TR/coga-usable/
2. W3C, *Understanding SC 2.5.8: Target Size (Minimum)* (WCAG 2.2, AA) — https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html
3. Alonso Virgós, Morales Gil, Rodriguez Baena, Pascual Espada, González Crespo, *Exploring Web Accessibility and Usability for Users with Attention Deficit Hyperactivity Disorder*, IJIMAI (2026), DOI 10.9781/ijimai.2026.3563 — https://www.ijimai.org/index.php/ijimai/article/view/3563
4. *The digital transformation of investment behavior: a systematic review of gambling tendencies in modern financial markets*, Cogent Economics & Finance (2025) — https://www.tandfonline.com/doi/full/10.1080/23322039.2025.2568643
5. Mã nguồn `chat-test` @ `7b2a4f3`: `components/layout/*`, `components/terminal/unified-terminal-page.tsx`, `app/globals.css`, `package.json`, `src/compat/*`.

---

*Tài liệu này là đặc tả quyết định, không phải danh sách mong muốn. Mỗi mục có gate kiểm được; mục nào không kiểm được thì cắt.*
