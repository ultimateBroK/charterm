# Hướng dẫn sử dụng — Research Desk + Chat

Tài liệu dành cho **người dùng cuối**: dùng **desk** (dashboard) và **chat** để nghiên cứu rõ, đúng tool.

> **Lưu ý an toàn:** Mọi phân tích chỉ mang tính **học / demo**. Không phải lời khuyên đầu tư. Không vào lệnh chỉ vì bot “nói xanh”.

---

## 1. Lab này làm gì?

Bạn có **research desk** + **trợ lý chat** cạnh màn hình:

### Desk (không cần AI)

| Tab | Dùng khi |
|-----|----------|
| **Overview** | Nhìn nhanh focus **XAUUSD**, movers, session pulse, tin 24h |
| **Watchlist** | Sửa list cặp (lưu SQLite) · tap → Analyze |
| **Analyze** | Chart nến zoom/scroll · presets Clean/Trend/SMC · AI signal giáo dục |
| **Calendar** | Actual / Forecast / Previous · timeline |
| **Sessions** | Đồng hồ **UTC + UTC+7**, map 24h, phiên FX (UTC), killzone **NY**, Silver Bullet |
| **Corr** | Ma trận tương quan |

### Chat

- Mở chart / ICT / tin bằng ngôn ngữ tự nhiên  
- Tools: `analyze_forex`, `forex_smc`, `forex_full`, `economic_calendar`…  
- DeepSeek V4 Flash · thinking **max** (có thể tắt trong Settings)

Bạn **không** cần nhớ tên tool. Nói rõ **cặp · TF · mục đích**.

IA chi tiết: [DASHBOARD.md](./DASHBOARD.md).

---

## 2. Chuẩn bị

```bash
pnpm install
cp .env.example .env.local   # DEEPSEEK_API_KEY=...
pnpm dev
```

Mở [http://localhost:3000](http://localhost:3000) → **Overview**. Chat: `/chat`.

| Cài đặt UI | Ý nghĩa |
|------------|---------|
| Theme | Sáng / tối (dark = emerald AMOLED) |
| Thinking mode | **Mặc định bật** — reasoning effort **max**. Tắt nếu cần nhanh hơn. |
| Data source | **Dukascopy** (mặc định) hoặc **Gate** (TradFi) — Settings |
| Top bar clock | **UTC · UTC+7** (giờ Việt Nam) song song |

### Watchlist không giữ thay đổi?

1. **Edit** → chọn cặp → **Save** (cần thấy toast success).  
2. API prefs **no-store** — tránh cache cũ.  
3. Reset sạch DB (xóa chat + prefs):

```bash
pnpm db:clean
```

---

## 3. Analyze — chart & presets

Mở `/analyze` (mặc định **XAUUSD · m15**).

| Preset | Bật sẵn |
|--------|---------|
| **Clean** | Chỉ nến |
| **Trend** | **EMA 21** + **S/R** |
| **SMC** | Range / FVG / OB / Liquidity |

**Overlays** (nút More): bật/tắt EMA 34/89, **Fib** pivots, S/R, SMC layers.

### Fib pivots (khi bật “Fib”)

Giống indicator AIO trên TradingView: **type Fibonacci**, **timeframe Auto**:

- Chart M5/M15 → pivot **theo ngày**  
- M30/H1/H4 → pivot **theo tuần**  
- D1 → pivot **theo tháng**  

Trên chart: nhiều đoạn P (cam) / R (xanh) / S (đỏ) theo từng kỳ — không chỉ một đường ngang vô hạn.

### Mẹo chart

- Scroll / pinch để pan-zoom.  
- Đổi Clean ↔ Trend ↔ SMC **không** được làm mất nến (viewport giữ).  
- Lựa chọn overlay được nhớ trên trình duyệt (`localStorage`).

---

## 4. Sessions — giờ phiên vs killzone

| Lớp | Đồng hồ |
|-----|---------|
| Phiên FX (Sydney / Tokyo / London / NY) | **UTC** cố định |
| ICT Killzones (Asia, London, NY AM/Lunch/PM) | **America/New_York** (có DST) — map vẽ trên trục UTC |
| Silver Bullet | **America/New_York** 03–04 · 10–11 · 14–15 |

UI luôn hiện **UTC + UTC+7** để đối chiếu giờ VN.

---

## 5. Cách hỏi chat cho “ra đúng ý” (công thức 4 mảnh)

| Mảnh | Ví dụ đời sống | Trong forex |
|------|----------------|-------------|
| **Cái gì** | “Cà phê sữa” | Cặp: EURUSD, vàng (XAUUSD)… |
| **Khung nhìn** | “Size M hay L” | Timeframe: M15, H1, H4 |
| **Mục đích** | “Uống mang đi / ngồi quán” | Overview / TA / ICT / tin / so sánh |
| **Khoảng thời gian** | “Từ thứ Hai tới nay” | 14 ngày / từ 13/7 / 24h tới |

**Mẫu câu tốt:**

> “Phân tích **vàng XAUUSD khung H1**, 14 ngày gần đây, kiểu **chiến lược TA** (EMA + Fib pivot + S/R), vẽ **nến**.”

**Mẫu câu mơ hồ:**

> “Vàng sao rồi?”  
> → Bổ sung: khung giờ + muốn overview hay setup ICT.

---

## 6. Các “gói dịch vụ” (không cần nhớ tên tool)

### 6.1 Nhìn nhanh giá

- “EURUSD H1 tuần này thế nào, tóm tắt nhanh.”  
- “Giá vàng H1 7 ngày: last, % đổi, trend.”

### 6.2 Chiến lược TA cổ điển

- “XAUUSD H1 strategy: EMA + Fibonacci pivot + support resistance, chart nến.”  
- “GBPUSD từ 13/7 tới nay H1, levels quan trọng.”

| Khái niệm | Ẩn dụ |
|-----------|--------|
| **EMA** | Làn đường trung bình dòng xe |
| **Fib pivot Auto** | Cột mốc km theo ngày/tuần (đổi theo zoom camera) |
| **S/R pattern** | Vùng “phanh / tăng tốc” theo mẫu AIO |

### 6.3 Full ICT / Silver Bullet

- “Full ICT XAUUSD M15, multi-TF H1, Silver Bullet, tin 24h tới.”  
- “GBPUSD H1 + HTF H4: FVG, order block, liquidity, premium/discount.”

| Khái niệm lab | Giống như… |
|---------------|------------|
| **Premium / Discount** | Mua đắt vs rẻ hơn vùng cân bằng |
| **FVG** | Khoảng trống sau “cướp sale” — hay quay lại lấp |
| **Order block** | Vùng “đại gia để lệnh” |
| **Liquidity** | Cụm stop — giá có thể quét rồi mới đi |
| **Killzone / Silver Bullet** | **Giờ cao điểm** (theo giờ NY cho KZ/SB) |
| **Multi-TF** | Bản đồ tỉnh (H4) vs phường (M15) |

Bot nên gọi **`forex_full`** hoặc song song SMC + session + calendar.

### 6.4 Lịch tin

- “24h tới có tin high impact USD không?”  
- “Upcoming high impact liên quan XAUUSD.”

**Giới hạn:** Feed tuần hiện tại (FF free). Không full history nhiều tuần.

### 6.5 So sánh & correlation

- “So sánh XAUUSD, EURUSD, GBPUSD H1 14 ngày.”  
- “Correlation XAUUSD, EURUSD, GBPUSD, DXY H1 30 ngày.”

**n/a** trên correlation ≠ “r = 0” — thường là thiếu mẫu / zero variance.

---

## 7. Timeframe — chọn “zoom camera”

| TF | Giống camera | Dùng khi |
|----|--------------|----------|
| **M5 / M15** | Zoom sát mặt đường | Silver Bullet, scalp học ICT; Fib Auto = **daily** |
| **H1** | Zoom quận | Daily plan; Fib Auto = **weekly** |
| **H4 / D1** | Zoom thành phố / tỉnh | Bias lớn; D1 Fib Auto = **monthly** |

**Quy tắc lab:** Bạn nói M15 → bot **không** tự đổi sang H1.

---

## 8. Đọc câu trả lời (checklist)

1. **Context** — đúng cặp + TF + khoảng ngày?  
2. **Bias** — trend/EMA hoặc HTF+LTF có **mixed** không?  
3. **Levels** — số khớp panel/chart không?  
4. **Tin / phiên** — high-impact / killzone NY / SB?  
5. **Confidence** — cao / TB / thấp?  
6. **Disclaimer** — giáo dục, không phải lệnh  

Nếu tool lỗi (mạng data, cache…): bot phải **nói lỗi**, không bịa số.

---

## 9. Mẹo thực dụng

| Nên | Tránh |
|-----|--------|
| Nêu symbol + TF + mục đích | “Trade giúp tôi, vào long” |
| Một câu một intent chính | Trộn 10 yêu cầu không ưu tiên |
| “Full ICT” khi cần setup | Ép bot đoán tin ngoài feed tuần |
| Xác nhận trên platform của bạn | Copy SL/TP mù quáng |

**Follow-up tốt:** “Chỉ risk tin”, “Đổi M5 cho SB NY AM”, “Thêm correlation DXY”.

---

## 10. Demo tools (không phải forex)

| Hỏi | Tool |
|-----|------|
| Thời tiết Hà Nội | `get_weather` |
| Stats lab / terminal demo | Mock UI — **không** chạy shell máy bạn |

---

## 11. Tài liệu liên quan

| File | Nội dung |
|------|----------|
| [DASHBOARD.md](./DASHBOARD.md) | Routes, APIs, presets, sessions |
| [PROMPT_EXAMPLES.md](./PROMPT_EXAMPLES.md) | Tình huống + prompt copy-paste |
| [FOREX_WORKFLOW.md](./FOREX_WORKFLOW.md) | Pipeline kỹ thuật A–F |
| [SPEC.md](./SPEC.md) | Đặc tả kỹ thuật cho dev |
| [README.md](../README.md) | Setup & stack |

---

## 12. FAQ ngắn

**Q: Bot có đặt lệnh giúp tôi không?**  
A: Không. Chỉ phân tích trong chat / desk.

**Q: Sao killzone khác giờ UTC trên map?**  
A: KZ theo **giờ New York** (DST); map vẽ sau khi chiếu sang UTC.

**Q: Trend preset có pivot không?**  
A: Không — chỉ EMA 21 + S/R. Bật **Fib** trong Overlays nếu cần.

**Q: EMA89 null?**  
A: Thiếu nến — hỏi cửa sổ dài hơn (lab đã auto-bump nhiều TF).

**Q: Correlation n/a?**  
A: Không tính được — **không** hiểu là “r = 0”.

**Q: Đổi nguồn dữ liệu?**  
A: Settings → data source Dukascopy / Gate (lưu SQLite prefs).
