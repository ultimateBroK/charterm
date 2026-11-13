# Macro Hub — Chẩn đoán & Giải pháp thiết kế

> **Trạng thái:** đề xuất, chưa thực thi. Ngày đo: 2026-11-14, `/macro` bản WIP trong worktree.
> **Phạm vi:** `/macro` (sessions · calendar · correlation) + `MacroPulseBar` + các khối dùng chung.
> **Không đổi:** theme/token trong `app/globals.css`, route `/macro?tab=…`, API `/api/desk/*`, cấu trúc i18n.
> **Có đổi:** bố cục, số tầng điều hướng, thang chữ, hợp đồng màu, những khối bị lặp.
> **Bản dựng hình:** `macro-redesign-2026.html` (cùng thư mục, dựng từ builder `scripts/build_macro_redesign_page.py`).

---

## 1. Kết luận ngắn

Ba tab của Macro đang là **ba trang độc lập dùng chung một route**, không phải một workspace. Mỗi trang tự dựng lại một "cockpit": dải trạng thái riêng, hàng segmented control riêng, rail trái riêng, canvas riêng. Sau đó một tầng thứ tư (`MacroPulseBar`) được gắn lên trên để "thống nhất" — nhưng nó lặp lại đúng những gì các panel bên dưới đã hiển thị.

Hệ quả đo được: **cùng một trạng thái xuất hiện 3 lần trên một màn hình**, chữ bị ép xuống 8–10 px, màu ngữ nghĩa chồng lên nhau, và vì layout khoá zero-scroll nên phần dư bị **cắt cụt im lặng** (scrollbar ẩn).

Đó là lỗi kiến trúc thông tin, không phải lỗi mỹ thuật. Sửa bằng cách bỏ tầng, không bằng cách thêm hiệu ứng.

---

## 2. Bằng chứng đo được

Đo bằng chromium headless (`--window-size`) trên dev server, ba kích thước: **1680×1050**, **1280×720**, **430×932**.

| # | Hiện tượng | Bằng chứng | Nơi phát sinh |
|---|---|---|---|
| 1 | Trạng thái lặp 3 lần | "New York / NY Lunch / NY PM SB 1h 14m" có ở dải trên, ở hàng lane của day-map, và ở panel "Trading Windows"; "Tier-1" có ở dải trên, ở CalendarHero, và ở badge của CommandBar | `macro-pulse-bar.tsx`, `sessions-page.tsx`, `calendar-page.tsx`, `command-bar.tsx` |
| 2 | Chữ quá nhỏ | **219** chỗ `text-[Npx]` viết tay trên 9 file macro; **205** chỗ ≤ 11 px; nhỏ nhất **8 px** (`text-[8px]`), có 8 px, 8.5 px, 9 px, 9.5 px, 10 px, 10.5 px | toàn bộ surface macro |
| 3 | Hai token cùng một màu | `--primary: oklch(0.78 0.145 160)` và `--bull: oklch(0.75 0.155 158)` — lệch 2° hue, mắt người không phân biệt. Chip "đang chọn" (primary) và ô tương quan dương (bull) nằm cạnh nhau trong cùng một thẻ | `app/globals.css`, `correlation-page.tsx`, `correlation-panel.tsx` |
| 4 | Nội dung bị cắt cụt | 1280×720 · tab Correlation: hàng chip footer ("1 pairs / 2 pairs / 1 pairs") bị cắt đôi ở mép dưới; Calendar: dòng sự kiện "Fri 13 Nov" cắt giữa; Sessions: dòng "NY First PM…" cắt sau 6 ký tự. `main` là `lg:overflow-hidden`, card con dùng `overflow-y-auto scrollbar-thin` (scrollbar mảnh gần như vô hình) | `desk-shell.tsx`, `sessions-page.tsx`, `calendar-timeline.tsx` |
| 5 | Mật độ ngược | Ô ma trận tương quan ~260×140 px nhưng số chỉ **11 px**; bảng Calendar 7 cột (luật của desk là ≤ 5) trong đó cột ACTUAL gần như luôn trống; panel "Trading Windows" để trống ~120 px cuối thẻ | `correlation-panel.tsx`, `calendar-timeline.tsx`, `sessions-page.tsx` |
| 6 | Tab lồng tab | Hub (3) → `sectionMode` (2: Radar / 7 ngày) → `windowTab` (4: Now & Next / Sessions / KZ / Macros) = 3 tầng segmented control trên một màn hình, mỗi tầng vẽ một kiểu khác nhau | `macro-intelligence-page.tsx`, `sessions-page.tsx` |
| 7 | Ba bộ "vỏ" card khác nhau | Sessions dùng `DeskCard`; Calendar dùng PanelUI `Card`/`Kpi`/`HeatmapChart`; Correlation dùng `<section>` thô + `rounded-xl border border-border bg-card` viết tay → ba kiểu tiêu đề, ba mức padding, ba cách vẽ hairline | 3 file trang |
| 8 | Mobile không dùng được | 430×932: dải trạng thái chiếm **175/932 px (19%)** trước khi tới nội dung; ma trận bị cắt cột XAUUSD; dock symbol cắt ngang; nhãn tab thành "Sessions / Calendar / Corr" | `macro-pulse-bar.tsx`, `correlation-page.tsx`, `command-bar.tsx` |
| 9 | Overlay đè dữ liệu | Toast cài PWA `fixed inset-x-3 z-50` đè lên card ở **cả ba tab**, cả desktop lẫn mobile, chỉ tắt được bằng nút X (ghi localStorage) | `install-prompt.tsx` |
| 10 | Chuỗi tiếng Anh hard-code trong UI Việt | `"Off-Hours"`, `` `LIVE (${m}m)` ``, `aria-label="Asset Class"`, `"1 pairs"` (sai số nhiều) | `macro-pulse-bar.tsx`, `correlation-page.tsx`, `correlation-panel.tsx` |

### Ngân sách chiều cao thực tế

```
720 px viewport
- 36 px  CommandBar (pointer-fine)
- 24 px  StatusBar
- 12 px  main padding (p-1.5)
= 648 px cho /macro
  - 44 px  MacroPulseBar + 8 px gap
  - 34 px  sub-bar Sessions (Radar / 7 ngày + overlap + tuần) + 10 px gap
= 552 px cho canvas → mỗi card con còn ~520 px, trong đó day-map dùng 5 lane + thước + legend
```

Không có chỗ nào trong chuỗi này được phép tràn — nên cái gì tràn sẽ bị cắt, và người dùng không biết.

---

## 3. Sáu lỗi gốc

### 3.1 Ba tầng chrome nói cùng một chuyện
`MacroPulseBar` (dải trên) → sub-bar của từng tab → header của từng card. Cùng một câu "đang ở phiên New York, killzone NY Lunch, còn 1h14m tới NY PM Silver Bullet" được nói lại ba lần với ba kiểu chip khác nhau. Thông tin không tăng, chỉ tăng diện tích chrome.

### 3.2 Thang chữ tự phát
Không có type scale. Mỗi tác giả chọn số px theo cảm tính, kết quả là 10 cỡ chữ khác nhau, sàn 8 px. Ở 8–10 px, chữ số tabular (giờ, giá, r) mất khả năng đọc trên màn 1440p và hoàn toàn vô nghĩa trên mobile.

### 3.3 Hợp đồng màu sụp
Năm accent (`primary`, `bull`, `bear`, `warn`, `info`) được dùng cho ba loại dữ liệu khác nhau (phiên · killzone · macro · tin · tương quan), và `primary` ≈ `bull` về sắc. Kết quả: màu không còn mã hoá thông tin, nó chỉ trang trí. Người dùng phải đọc chữ để hiểu chip đỏ nghĩa là "killzone đang mở" hay "tin sắp nổ" hay "r âm".

### 3.4 Zero-scroll mà không fit
`desk-shell` khoá `overflow-hidden` cho `/macro`, các card con tự cuộn với `scrollbar-thin`. Nhưng "tự cuộn" ở đây là **cuộn vô hình**: không gradient, không chỉ báo "còn N mục", không viền cắt. Ở 720 px, ba cột nội dung đều bị cắt giữa phần tử, trông như lỗi render.

### 3.5 Mật độ ngược
Khối to — chữ bé. Ô ma trận 260×140 px chứa đúng một số 11 px. Bảng 7 cột trong đó cột ACTUAL rỗng 90% thời gian. Panel danh sách windows cao 400 px nhưng chỉ chứa 4 dòng, để trống 120 px cuối. Diện tích đắt nhất trên màn hình đang được cấp cho container chứ không cho dữ liệu.

### 3.6 Tab lồng tab + ba bộ component
Ba tầng segmented control trên một màn hình (vi phạm luật "no tabs inside tabs" đã ghi trong spec desk v2), và ba bộ vỏ card khác nhau khiến cùng một hub trông như ba sản phẩm ghép lại.

---

## 4. Năm luật cho `/macro`

1. **Một dải trạng thái duy nhất.** Chỉ `MacroPulseBar` được nói: giờ, trạng thái thị trường, phiên/killzone hiện tại, tin Tier-1 gần nhất, hành động. Mọi bản sao trong thân trang bị xoá. Một trạng thái, một nơi, một kiểu chữ.
2. **Mỗi tab có đúng một trục chủ đạo.** Sessions = trục 24 giờ. Calendar = trục tuần. Correlation = ma trận. Trục đó là hero: **≥ 55% bề ngang** và **≥ 320 px cao** (hoặc toàn bộ chiều cao còn lại ở desktop).
3. **Không tab trong tab.** Hub (3 tab) là tầng điều hướng duy nhất. Mỗi tab có **tối đa một hàng điều khiển** (segmented ≤ 5 mục, hoặc chip row), đặt trong header của hero card.
4. **Sàn chữ 11 px, chỉ ba cỡ.** 11 px (nhãn/meta) · 13 px (nội dung) · 20–28 px mono tabular (số liệu). Cấm 8/8.5/9/9.5/10/10.5 px.
5. **Màu phải mã hoá, không trang trí.** Trong một card chỉ dùng một ngôn ngữ màu. Khi hai token cùng hue (`primary` ≈ `bull`), phân biệt bằng **hình thức**: fill = giá trị, outline = lựa chọn. Zero-scroll chỉ được giữ nếu mọi vùng cuộn có chỉ báo "còn N mục" hoặc gradient cắt.

---

## 5. Ba phương án

| | A. Một dải · một trục · một canvas *(khuyến nghị)* | B. Dashboard 3 cột kiểu Bloomberg | C. Giữ bố cục, chỉ sửa token & typography |
|---|---|---|---|
| Bỏ được tầng chrome | 3 → 1 | 3 → 2 (thêm cột) | 0 |
| Hero ≥ 55% bề ngang | ✅ | ❌ (3 cột bằng nhau) | ❌ |
| Fit ở 720 px | ✅ (có ngân sách chiều cao) | ❌ | ❌ |
| Công sức | trung bình, chạm 8 file | lớn, chạm 12+ file | nhỏ, chạm 4 file |
| Rủi ro | thay đổi bố cục người dùng đã quen 2 tuần | cao — quay lại hướng "HUD dày" đã bị bác | để lại lỗi gốc: vẫn 3 tầng, vẫn cắt cụt |

**Chọn A.** B bị loại vì lặp lại đúng thứ đã bị bác ở `/geopolitics` (dày, nhiều widget cùng trọng lượng). C bị loại vì chỉ làm đẹp lỗi, không sửa lỗi.

---

## 6. Đặc tả — tab Sessions

```
┌ dải trạng thái: 00:45:31 UTC+7 · 17:45 UTC │ ● Desk Open │ New York · NY Lunch │ ⚠ Core CPI còn 2h15m │ ⟳  Chat ┐
├─────────────────────────────────────────────── 24H MAP (hero, ≥55% w) ────────────────────────────┬── TIẾP THEO (320) ──┤
│  thước 00 ── 03 ── 06 ── 09 ── 12 ── 15 ── 18 ── 21 ── 24 (UTC+7)                    ▲now         │ ● ĐANG MỞ           │
│  PHIÊN      [ Sydney ][ Tokyo ][ London ][ New York ]                                             │ New York 4h14m      │
│  KILLZONE   [── Asia ──][── LDN ──][ NY AM ][ Lunch ]                                             │ ─────────────────   │
│  MACRO ICT        ○        ○          ○      ○     ○                                              │ TIẾP THEO           │
│  TIN        ▲                ▲                    ▲                                               │ NY PM SB 1h14m      │
│  (1 lane = 1 loại sự kiện, không legend riêng — nhãn nằm ở đầu lane)                               │ London Close 4h30m  │
│                                                                                                   │ ─────────────────   │
│                                                                                                   │ Gợi ý: NY Lunch —   │
│                                                                                                   │ thanh khoản mỏng,   │
│                                                                                                   │ tránh phá vỡ giả.   │
└───────────────────────────────────────────────────────────────────────────────────────────────────┴─────────────────────┘
```

**Thay đổi so với hiện tại**

| Khối hiện tại | Xử lý |
|---|---|
| sub-bar "Radar 24h / Lịch 7 ngày" + overlap bar + dải 7 ô tuần | Gộp thành **một nút "7 ngày"** trên header hero (mở sheet chứa `MarketScheduleChart`). Thanh overlap chuyển vào rail "Tiếp theo" dưới dạng 1 dòng. Dải 7 ô tuần: giữ, nhưng thu về 7 chấm trong header hero, không chiếm một hàng riêng. |
| Panel "Trading Windows" + 4 tab (Now & Next / Sessions / KZ / Macros) | **Xoá.** Nội dung đã nằm trong lane của 24H MAP. Rail phải chỉ giữ tối đa 3 dòng "đang mở / tiếp theo". |
| `SessionWindowList` (380 dòng, 3 lần render cho 3 tab) | Xoá khỏi trang; dữ liệu `selectFocusedWindows` chuyển vào rail (2 mục) và tooltip của lane. |
| `SilverBulletDock` (card riêng, 3 cột) | Thu thành 1 dòng trong rail "Tiếp theo" (SB gần nhất + countdown). |
| Legend `SessionTimelineLegend` + legend mobile riêng | Xoá; nhãn viết ở đầu lane. |
| `closedReason` banner | Giữ, nhưng render **trong dải trạng thái** (đổi màu chip "Desk Open" → "Nghỉ lễ: …"), không chiếm một khối riêng. |

**Ngân sách chiều cao (720 px):** dải 44 + gap 8 + hero header 32 + lanes 4×34 + thước 28 = ~250 px cho hero, còn 300 px cho rail và khoảng thở. Rail không bao giờ cần cuộn.

---

## 7. Đặc tả — tab Calendar

```
┌ dải trạng thái (như trên, tab calendar dùng chung 100%) ─────────────────────────────────────────────────────────────┐
├ hàng lọc DUY NHẤT: [Hôm nay][Mai][High][Tuần] │ Impact: ○Low ●Med ●High │ USD EUR GBP JPY + │ Phiên: All Asia LDN NY ┤
├ tuần:  T2 10 ·3    T3 11 ·5   [T4 12 ·7]  T5 13 ·9   T6 14 ·2   T7 15 ·–   CN 16 ·–        (chấm đỏ = có tin high)     │
├─────────────────────────────────────────────── BẢNG (hero, 5 cột) ──────────────────────────────────────────────────┤
│ GIỜ (UTC+7/UTC)   SỰ KIỆN (impact · ccy · tên)                    DỰ BÁO   THỰC TẾ   AI                          │
│ ▸ 12 tin đã qua (T2 10 – T4 12) — bấm để mở                                                                    │
│ ── BÂY GIỜ ──────────────────────────────────────────────────────────────────────────────────────────────────── │
│ 20:30 13:30       ●HIGH USD  Core CPI m/m                          0.3%     0.4% ▲    (icon)                      │
│ 20:30 13:30       ●HIGH USD  CPI m/m                               0.4%     0.4%      (icon)                      │
└──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

**Thay đổi so với hiện tại**

| Khối hiện tại | Xử lý |
|---|---|
| Rail trái 310 px gồm 5 khối (CalendarHero · FilterBar · Feed Breakdown · Heatmap · Scope) | **Xoá rail.** Scope/impact/currency/session gộp thành **một hàng lọc** trên bảng; mật độ tuần thành **dải 7 ô ngày** mang luôn số tin (thay heatmap). |
| `CalendarHero` (spotlight Tier-1 + "Calm Macro Regime") | Nội dung Tier-1 đã ở dải trạng thái. Giữ lại đúng **một** con số có giá trị riêng: "surprise" của tuần (actual vs forecast lệch lớn nhất). |
| `Feed Breakdown` (HIGH/MED/LOW + progress bar) | Xoá — bảng đã có chấm impact. |
| `HeatmapChart` mật độ tuần | Thay bằng dải 7 ô ngày ở trên; heatmap giữ trong sheet "Tuần". |
| Bảng 7 cột (time · impact·ccy · event · actual · forecast · previous · AI) | **5 cột**: time · sự kiện (impact dot + ccy + tên gộp 1 ô) · dự báo · thực tế · AI. `previous` chuyển vào tooltip/dòng mở rộng. |
| Danh sách mở ở nhóm ngày cũ nhất | Nhóm ngày **đã qua thu thành 1 dòng gập** ("12 tin đã qua"); nhóm chứa `now` luôn ở đầu vùng nhìn. |

**Ngân sách chiều cao:** dải 44 + lọc 36 + tuần 52 + header bảng 28 = 160 px chrome, còn ~430 px cho ~12 dòng 36 px. Đủ, không cần cuộn ẩn.

---

## 8. Đặc tả — tab Correlation

```
┌ dải trạng thái (dùng chung) ───────────────────────────────────────────────────────────────────────────────────────┐
├ hàng điều khiển: Rổ: [Core 4][G7+Gold][Majors][Vàng][JPY] │ TF: M5 M15 [H1] H2 H4 D1 │ 30D ▾ │ 🔍 │ 4/6 ┤
├──────────────────────────────── MA TRẬN (hero, ô vuông) ───────────────────────────────────┬── CHI TIẾT CẶP (320) ─┤
│            EURUSD   GBPUSD   USDJPY   XAUUSD                                                │ EURUSD ↔ GBPUSD      │
│  EURUSD     1.00    +0.84    −0.43    +0.34                                                │ r 0.84 · 30 ngày · H1│
│  GBPUSD    +0.84     1.00    −0.43    +0.34                                                │ ▁▂▃▅▆▇  rolling 30  │
│  USDJPY    −0.43    −0.43     1.00    −0.21                                                │ Cảnh báo: mua cả    │
│  XAUUSD    +0.34    +0.34    −0.21     1.00                                                │ hai = gấp đôi rủi ro │
│                                                                                             │ ─────────────────    │
│                                                                                             │ XẾP HẠNG |r|         │
│                                                                                             │ +0.84 GBPUSD         │
│                                                                                             │ +0.34 XAUUSD         │
└─────────────────────────────────────────────────────────────────────────────────────────────┴─────────────────────┘
```

**Thay đổi so với hiện tại**

| Khối hiện tại | Xử lý |
|---|---|
| "Studio Command Strip" 2 tầng (presets + TF + lookback + counter, rồi asset class + search + dock 40 symbol 2 hàng) | Gộp thành **một hàng**: presets · TF · lookback · search · counter. Dock symbol chuyển vào **popover "Chọn cặp"** (mở từ counter `4/6`). Bỏ hàng asset-class — phân loại nằm trong popover. |
| Ô ma trận 260×140 px | Ô **vuông**, tối thiểu 72 px, số **20 px mono**, nền theo dấu (fill), không viền dày. |
| 3 widget xếp chồng bên phải (Basket Coupling radar · Top Diverge · pair detail) | **1 rail**: chi tiết cặp đang chọn + 3 dòng xếp hạng `|r|`. Radar coupling xoá (đo lại bằng 1 câu trong rail: "rổ đang là 1 cược"). |
| Footer chip "1 pairs / 2 pairs" | Sửa số nhiều (`1 cặp`), gộp thành 1 dòng `12/15 cặp · cập nhật 12s trước`, nằm trong card (không trôi khỏi mép). |
| Mobile: ma trận 4×4 bị cắt cột | Dưới 768 px: chuyển sang **danh sách cặp xếp theo |r|** (cặp · r · mini-bar), có nút "Xem ma trận" mở chế độ cuộn ngang có snap cột đầu. |

---

## 9. Mobile (≤ 768 px) và laptop thấp (≤ 800 px)

**Dải trạng thái mobile = 2 dòng, không hơn:**

```
00:45 UTC+7   ● Open   NY · NY Lunch        ⟳
⚠ Core CPI còn 2h15m            Tier-1: 3 hôm nay
```

Chip "NY PM SB 1h14m", dải 7 ô tuần và thanh overlap **không** hiển thị ở mobile — chúng thuộc rail "Tiếp theo" của tab tương ứng.

**Laptop thấp (620–800 px chiều cao):** giữ 2 cột, nhưng rail phải chuyển từ card sang **danh sách 3 dòng inline dưới hero** (không cột riêng), để hero giữ được ≥ 320 px. Đây là ngưỡng hiện đang vỡ ở 720 px.

**Ngưỡng bắt buộc kiểm:** 1680×1050 · 1440×900 · 1280×720 · 1024×768 · 430×932.

---

## 10. Thang chữ & hợp đồng màu

### Thang chữ (chỉ 3 cỡ, áp cho toàn bộ `components/macro` + 3 trang)

| Vai trò | Cỡ | Class | Dùng cho |
|---|---|---|---|
| Số liệu | 20–28 px | `font-mono tabular-nums text-xl/2xl` | countdown, giá trị r, số tin high |
| Nội dung | 13 px | `text-[13px] leading-snug` | tên sự kiện, tên cặp, nhãn lane |
| Nhãn/meta | 11 px | `text-[11px] uppercase tracking-wider` | header cột, chip, đơn vị |
| **Cấm** | < 11 px | — | 8 / 8.5 / 9 / 9.5 / 10 / 10.5 hiện có 205 chỗ phải nâng hoặc xoá |

### Hợp đồng màu (trong `/macro`)

| Token | Nghĩa **trong macro** | Không dùng cho |
|---|---|---|
| `primary` (mint) | lựa chọn đang bật, hành động, "đang mở" | dấu tương quan dương |
| `bull` | r > 0, actual tốt hơn dự báo | trạng thái phiên |
| `bear` | r < 0, impact HIGH, tin ≤ 15 phút | killzone, phiên |
| `warn` | tin trong 15–60 phút | chọn lựa |
| `info` | metadata trung tính (macro ICT, giờ phụ) | cảnh báo |
| `border` / `muted-foreground` | phiên và killzone **không hoạt động**, lane, thước | — |

**Luật bổ sung:** `primary` và `bull` gần như cùng hue → **không bao giờ** dùng hai màu này cạnh nhau để phân biệt hai nghĩa khác nhau trong cùng một card. Chọn = outline + chữ màu; giá trị = fill. Hình thức gánh nghĩa, màu chỉ nhấn.

---

## 11. Bảng di trú khối (old → new home)

| Khối | Số lần xuất hiện hiện tại | Nhà mới |
|---|---|---|
| Clock + market state | 1 | Dải trạng thái (giữ) |
| Chip phiên / killzone / macro | 3 (dải, lane, window list) | Lane trong 24H MAP |
| Tier-1 hazard | 3 (dải, CalendarHero, CommandBar badge) | Dải trạng thái |
| Trading Windows (4 tab) | 1 | Xoá; rail "Tiếp theo" 2 dòng |
| SilverBulletDock | 1 | 1 dòng trong rail |
| Legend phiên / KZ / macro | 2 | Xoá; nhãn đầu lane |
| Scope + impact + currency + session (Calendar) | 5 khối trong rail trái | 1 hàng lọc |
| Feed breakdown HIGH/MED/LOW | 1 | Xoá |
| Heatmap mật độ tuần | 1 | Dải 7 ô ngày (sheet "Tuần" giữ heatmap) |
| Basket coupling radar | 1 | 1 câu trong rail chi tiết cặp |
| Top divergence list | 1 | 3 dòng xếp hạng trong rail |
| Symbol dock 40 chip | 1 | Popover "Chọn cặp" |
| InstallPrompt (fixed overlay) | mọi trang | Settings → "Cài ứng dụng", hoặc toast 1 lần không đè dữ liệu |

---

## 12. Checklist nghiệm thu (đo được, không cảm tính)

- [ ] `grep -c "text-\[[0-9.]*px\]"` trên `components/macro` + 3 trang: **không còn giá trị < 11**.
- [ ] Ở 1280×720: `document.documentElement.scrollHeight === clientHeight` và **không phần tử nào** có `rect.bottom > innerHeight` (trừ overlay được chủ động gọi).
- [ ] Mỗi màn hình `/macro`: **1** tầng segmented control (không tính hub tab).
- [ ] Mỗi màn hình: **≤ 3** accent khác nhau.
- [ ] Bảng Calendar hiển thị **≤ 5** cột.
- [ ] 430×932: dải trạng thái **≤ 2 dòng**; ma trận có chế độ danh sách; không có phần tử `fixed` đè dữ liệu.
- [ ] Không còn chuỗi tiếng Anh hard-code: `grep -n 'Off-Hours\|LIVE (\|Asset Class\|1 pairs'` → 0.
- [ ] Hero mỗi tab: `width ≥ 55%` container, `height ≥ 320px`.
- [ ] `git diff --stat app/globals.css` rỗng.

---

## 13. Thứ tự thực thi (commit theo nhóm logic)

| # | Commit | Nội dung | File chính |
|---|---|---|---|
| 1 | `refactor(macro): single status strip` | Gộp `MacroPulseBar`, xoá hazard badge trùng trong `CommandBar`, i18n hoá chuỗi hard-code | `macro-pulse-bar.tsx`, `command-bar.tsx`, i18n |
| 2 | `refactor(macro): sessions hero day-map` | Bỏ sub-bar + 4 tab windows + SilverBulletDock card; lane hoá day-map | `sessions-page.tsx`, `session-timeline.tsx`, `session-window-list.tsx` (xoá) |
| 3 | `refactor(macro): calendar full-width table` | Bỏ rail trái, bảng 5 cột, gập nhóm đã qua, dải 7 ô ngày | `calendar-page.tsx`, `calendar-timeline.tsx` |
| 4 | `refactor(macro): correlation matrix hero` | Ma trận ô vuông, popover chọn cặp, rail 1 widget, mobile list mode | `correlation-page.tsx`, `correlation-panel.tsx` |
| 5 | `style(macro): 3-step type scale + color contract` | Thay toàn bộ cỡ chữ < 11 px, siết accent | 3 trang + components macro |
| 6 | `fix(shell): install prompt vào Settings` | Bỏ overlay `fixed` | `install-prompt.tsx`, settings sheet |
| 7 | `docs: macro redesign spec` | README + cặp `.md`/`.html` | `docs/` |

**Lưu ý khi thực thi:** worktree đang có WIP chưa commit ở đúng 3 trang này (`git status` hiển thị `M`). Không `git add -A`, không reset; commit theo bảng trên sau khi WIP hiện tại được chốt.

---

## 14. Rủi ro & điều không làm

- **Không đụng `app/globals.css`.** Lỗi `primary ≈ bull` là lỗi token toàn cục — sửa nó sẽ đổi màu toàn desk (terminal, portfolio, model-lab). Trong đợt này chỉ áp luật "phân biệt bằng hình thức" ở macro; nếu ổn mới bàn tới token.
- **Không đổi route/query.** `/macro?tab=calendar`, `?tab=events`, `?tab=matrix` phải tiếp tục hoạt động (deep-link từ dải trạng thái và từ `$`-redirect).
- **Không thêm thư viện.** Ma trận, lane, thước đều là div + CSS grid; `recharts`/evilcharts không cần cho ba surface này.
- **Không làm mất dữ liệu.** Mọi khối bị xoá đều có nhà mới trong bảng §11 — nếu một khối không tìm được nhà, giữ nó lại và ghi vào đây thay vì xoá.
