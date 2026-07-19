# Hướng dẫn sử dụng — Chat Lab Forex

Tài liệu dành cho **người dùng cuối**: cách hỏi chat để nhận phân tích rõ, đúng tool, dễ đọc.

> **Lưu ý an toàn:** Mọi phân tích chỉ mang tính **học / demo**. Không phải lời khuyên đầu tư. Không vào lệnh chỉ vì bot “nói xanh”.

---

## 1. Lab này làm gì?

Hãy tưởng tượng bạn có **một trợ lý đứng cạnh màn hình TradingView**:

- Mở chart đúng cặp, đúng khung giờ bạn nói  
- Đo vài chỉ báo (EMA, pivot, hỗ trợ/kháng cự)  
- Ghi chú “cấu trúc ICT” (khoảng trống giá, block lệnh, vùng premium/discount)  
- Xem **đồng hồ phiên** (London/NY) và **lịch tin** (NFP, CPI…)  
- So hai–ba cặp “ai chạy nhanh hơn” hoặc “chúng có đi cùng nhau không”

Bạn **không** cần biết tên tool kỹ thuật. Chỉ cần **nói rõ ý định** như nói với đồng nghiệp.

---

## 2. Chuẩn bị

```bash
pnpm install
cp .env.example .env.local   # DEEPSEEK_API_KEY=...
pnpm dev
```

Mở [http://localhost:3000](http://localhost:3000).

| Cài đặt UI | Ý nghĩa |
|------------|---------|
| Theme | Sáng / tối |
| Thinking mode | Bật reasoning DeepSeek (chậm hơn, đôi khi cẩn thận hơn) |

---

## 3. Cách hỏi cho “ra đúng ý” (công thức 4 mảnh)

Giống đặt món ở quán: càng rõ, càng ít nhầm.

| Mảnh | Ví dụ đời sống | Trong forex |
|------|----------------|-------------|
| **Cái gì** | “Cà phê sữa” | Cặp: EURUSD, vàng (XAUUSD)… |
| **Khung nhìn** | “Size M hay L” | Timeframe: M15, H1, H4 |
| **Mục đích** | “Uống mang đi / ngồi quán” | Overview / TA / ICT / tin / so sánh |
| **Khoảng thời gian** | “Từ thứ Hai tới nay” | 14 ngày / từ 13/7 / 24h tới |

**Mẫu câu tốt:**

> “Phân tích **vàng XAUUSD khung H1**, 14 ngày gần đây, kiểu **chiến lược TA** (EMA + pivot + S/R), vẽ **nến**.”

**Mẫu câu mơ hồ (bot dễ tóm tắt nông):**

> “Vàng sao rồi?”  
> → Bổ sung: khung giờ + muốn overview hay setup ICT.

---

## 4. Các “gói dịch vụ” (không cần nhớ tên tool)

### 4.1 Nhìn nhanh giá — như check nhiệt độ ngoài trời

**Khi nào:** Sáng mở máy, chỉ muốn biết “nóng/lạnh” thế nào.

**Bạn hỏi kiểu:**

- “EURUSD H1 tuần này thế nào, tóm tắt nhanh.”  
- “Giá vàng H1 7 ngày: last, % đổi, trend.”

**Bạn sẽ thấy:** Chart + snapshot (last, change%, trend).  
**Ẩn dụ:** Xem nhiệt kế — chưa cần dự báo mưa bão.

---

### 4.2 Chiến lược TA cổ điển — như đọc bản đồ đường phố

**Khi nào:** Muốn biết xu hướng “đường trung bình” và các “ngã tư” giá (S/R, pivot).

**Bạn hỏi kiểu:**

- “XAUUSD H1 strategy: EMA 21/34/89 + Fibonacci pivot + support resistance, chart nến.”  
- “GBPUSD từ 13/7 tới nay H1, levels quan trọng.”

**Ẩn dụ:**  
- **EMA** = làn đường trung bình dòng xe (giá hay “chạy trên/dưới làn”).  
- **Pivot / S/R** = cột mốc km trên cao tốc — chỗ hay phanh hoặc tăng tốc.

---

### 4.3 Full ICT / Silver Bullet — như kế hoạch “giờ cao điểm + điểm đón”

**Khi nào:** Học ICT, cần cấu trúc + phiên + tin cùng lúc.

**Bạn hỏi kiểu:**

- “Full ICT EURUSD M15, multi-TF H1, Silver Bullet, tin 24h tới.”  
- “GBPUSD H1 + HTF H4: FVG, order block, liquidity, premium/discount.”

**Ẩn dụ đời sống:**

| Khái niệm lab | Giống như… |
|---------------|------------|
| **Premium / Discount** | Mua “đắt” (premium) hay “rẻ hơn vùng cân bằng” (discount) — như mua vé concert full giá vs sale |
| **FVG (fair value gap)** | Khoảng trống trên kệ siêu thị sau cơn “cướp sale” — giá hay quay lại “lấp” |
| **Order block** | Vùng “đại gia để lệnh” — như chỗ taxi hay đón khách |
| **Liquidity** | Cụm stop loss — như hàng người xếp hàng trước cửa hàng; giá có thể “quét” rồi mới đi |
| **Killzone / Silver Bullet** | **Giờ cao điểm** giao thông (London open, NY) — biến động hay dồn vào khung giờ đó |
| **Multi-TF** | Bản đồ quốc gia (H4) vs bản đồ phường (M15) — đi xa nhìn lớn, vào ngã tư nhìn nhỏ |

Bot nên gọi **`forex_full`** (1 phát đủ 3 lớp) hoặc song song SMC + session + calendar.

---

### 4.4 Lịch tin — như xem lịch họp quan trọng trước khi ra đường

**Khi nào:** Trước NFP/CPI, hoặc “hôm nay có tin USD không?”

**Bạn hỏi kiểu:**

- “24h tới có tin high impact USD không?”  
- “Lịch kinh tế tuần này cho EUR và USD.”  
- “Upcoming high impact liên quan XAUUSD.”

**Ẩn dụ:** Biết **có đám cưới chặn đường** (tin lớn) thì không cố “chạy nhanh” qua đoạn đó — giảm size hoặc đứng ngoài.

**Giới hạn:** Lịch chỉ **tuần Forex Factory hiện tại** (feed free). Không có full history nhiều tuần.

---

### 4.5 So sánh cặp — như so tốc độ 3 xe trên đường đua

**Khi nào:** “EUR hay GBP mạnh hơn tuần này?”

**Bạn hỏi kiểu:**

- “So sánh EURUSD, GBPUSD, USDJPY H1 14 ngày (chuẩn hoá base 100).”

**Ẩn dụ:** Cả 3 xuất phát mốc 100; ai lên cao hơn = **relative strength** mạnh hơn trong cửa sổ đó — không nói “sẽ thắng mãi”.

---

### 4.6 Correlation — như xem hai bạn có hay đi chơi cùng không

**Khi nào:** Basket risk, hedge thô, DXY vs EUR.

**Bạn hỏi kiểu:**

- “Correlation EURUSD, GBPUSD, USDJPY, DXY H1 30 ngày.”

**Ẩn dụ:**

| Pearson (gần đúng) | Đời sống |
|--------------------|----------|
| **+0.9** | Hai người hay **cùng lúc** tới quán (đồng biến) |
| **−0.9** | Một người tới thì người kia **vắng** (nghịch — hay gặp EUR vs DXY) |
| **~0 hoặc n/a** | Không rõ quan hệ / không đủ dữ liệu — **n/a ≠ “không liên quan chắc chắn”** |

---

## 5. Timeframe — chọn “zoom camera”

| TF | Giống camera | Dùng khi |
|----|--------------|----------|
| **M5 / M15** | Zoom sát mặt đường | Silver Bullet, scalp học ICT |
| **H1** | Zoom quận | Daily plan phổ biến |
| **H4 / D1** | Zoom thành phố / tỉnh | Bias lớn, ít nhiễu |

**Quy tắc lab:** Bạn nói M15 → bot **không** tự đổi sang H1.

---

## 6. Đọc câu trả lời của bot (checklist)

1. **Context** — đúng cặp + TF + khoảng ngày chưa?  
2. **Bias** — trend/EMA hoặc HTF+LTF có **mixed** không?  
3. **Levels** — số có khớp panel UI không? (không tự bịa thêm)  
4. **Tin / phiên** — có high-impact sắp tới không?  
5. **Confidence** — cao / TB / thấp?  
6. **Disclaimer** — giáo dục, không phải lệnh mua bán  

Nếu tool lỗi (mạng Dukascopy, cache…): bot phải **nói lỗi**, không bịa số thay.

---

## 7. Mẹo thực dụng

| Nên | Tránh |
|-----|--------|
| Nêu symbol + TF + mục đích | “Trade giúp tôi, vào long” |
| Một câu một intent chính | Trộn 10 yêu cầu không ưu tiên |
| “Full ICT” khi cần setup | Ép bot đoán tin ngoài tuần FF |
| Xác nhận trên platform của bạn | Copy SL/TP mù quáng |

**Follow-up tốt:**

- “Chỉ tóm tắt risk tin, bỏ chart.”  
- “Đổi sang M5 cho Silver Bullet NY AM.”  
- “Thêm correlation với DXY.”

---

## 8. Demo tools (không phải forex)

| Hỏi | Tool |
|-----|------|
| Thời tiết Hà Nội | `get_weather` |
| Stats lab / terminal demo | Mock UI — **không** chạy shell máy bạn |

---

## 9. Tài liệu liên quan

| File | Nội dung |
|------|----------|
| [PROMPT_EXAMPLES.md](./PROMPT_EXAMPLES.md) | Tình huống đời thực + prompt copy-paste |
| [FOREX_WORKFLOW.md](./FOREX_WORKFLOW.md) | Pipeline kỹ thuật A–F |
| [SPEC.md](./SPEC.md) | Đặc tả kỹ thuật cho dev |
| [README.md](../README.md) | Setup & stack |

---

## 10. FAQ ngắn

**Q: Bot có đặt lệnh giúp tôi không?**  
A: Không. Chỉ phân tích trong chat.

**Q: Sao không có tin tuần sau?**  
A: Feed free FF = **tuần này**. Cuối tuần / ngoài tuần có thể trống.

**Q: EMA89 null?**  
A: Thiếu nến (lookback ngắn hoặc TF lớn). Hỏi lại với cửa sổ dài hơn (lab đã auto-bump nhiều trường hợp).

**Q: Correlation n/a?**  
A: Không tính được (biến thiên 0 / mẫu mỏng) — **không** hiểu là “r = 0”.
