# Thư viện Prompt & Hướng dẫn Hỏi Chat AI

Tài liệu tổng hợp công thức đặt câu hỏi, các mẫu prompt chuẩn cho từng tình huống phân tích Forex.

---

## 1. Công thức 4 Mảnh (Đặt câu hỏi chuẩn)

Để trợ lý AI trả lời đúng ý và gọi đúng tool phân tích, câu hỏi nên chứa đủ **4 mảnh thông tin**:

| Mảnh | Ý nghĩa | Ví dụ |
|------|---------|-------|
| **1. Cặp tài sản (Symbol)** | Cặp tiền hoặc hàng hóa cần phân tích | `XAUUSD` (vàng), `EURUSD`, `GBPUSD`... |
| **2. Khung thời gian (Timeframe)** | Zoom camera phân tích | `m15`, `h1`, `h4`, `d1` |
| **3. Mục đích (Intent)** | Kiểu phân tích mong muốn | Overview / TA cổ điển / ICT SMC / Lịch tin / So sánh |
| **4. Khoảng thời gian (Window)** | Phạm vi nến / ngày lấy dữ liệu | 24h tới / 7 ngày gần đây / từ 13/7 |

**Ví dụ mẫu câu chuẩn:**
> *"Phân tích **vàng XAUUSD khung H1**, 14 ngày gần đây, kiểu **chiến lược TA** (EMA + Fib pivot + S/R), vẽ nến."*

---

## 2. Thư viện Prompt Copy-Paste Theo Tình Huống

### 2.1. Nhìn nhanh thị trường (Quick Overview)
- `Overview XAUUSD H1 7 ngày gần đây, tóm tắt trend và mức thay đổi giá.`
- `EURUSD m15 hiện tại thế nào, tóm tắt nhanh giá last và xu hướng.`

### 2.2. Chiến lược Phân tích Kỹ thuật Cổ điển (Classic TA)
- `Phân tích XAUUSD h1 14 ngày: modules ema+pivot_fib+sr; chart nến.`
- `GBPUSD h1 chiến lược TA: EMA21/34/89 + Fibonacci pivot Auto + vùng hỗ trợ kháng cự pattern.`

### 2.3. Phân tích Chuẩn ICT / Silver Bullet (SMC & Timing)
- `Full ICT XAUUSD m15: Silver Bullet + multi-TF h1 + tin 24h.`
- `XAUUSD m5: Silver Bullet NY AM range hôm nay và các vùng FVG/Order Block quan trọng.`
- `GBPUSD h1 + htfTimeframe h4: liquidity, premium/discount, order block, multi-TF confluence.`

### 2.4. Tra cứu Lịch Tin & Tin tức Kinh tế
- `Lịch kinh tế upcoming high impact USD (scope upcoming_high).`
- `24h tới có tin tức high impact nào ảnh hưởng đến XAUUSD không?`

### 2.5. So sánh Cặp tiền & Correlation (Tương quan)
- `Correlation XAUUSD, EURUSD, GBPUSD, DXY h1 30 ngày.`
- `So sánh XAUUSD, EURUSD, GBPUSD 14 ngày gần đây khung H1.`

### 2.6. Tin tức Web & Bình luận Kỹ thuật Từ Nguồn Ngoài
- `Tin tức vàng hôm nay: phân tích kỹ thuật và hot news.`
- `XAUUSD phân tích kỹ thuật từ các portal lớn (Kitco, Dukascopy, DailyForex).`
- `Hot news hôm nay ảnh hưởng USD? (partition=hot_news)`
- `Vàng: đối chiếu nhận định từ web + phân tích OHLC h1.` *(forex_web_analysis ∥ analyze_forex)*

---

## 3. Quy tắc Đọc Phản hồi Từ AI

Khi AI trả lời, hãy kiểm tra theo checklist 6 bước:

1. **Context:** Đã đúng cặp tiền + Timeframe + khoảng ngày yêu cầu chưa?
2. **Bias:** Trend EMA hoặc HTF/LTF có đồng thuận (confluence) không hay bị suy yếu?
3. **Levels:** Các mức giá (Fib, S/R, FVG) có khớp với thẻ Generative UI card bên trên không?
4. **News & Timing:** Có tin high-impact hoặc phiên Killzone NY / Silver Bullet đang diễn ra không?
5. **Confidence:** Độ tin cậy (Cao / Trung bình / Thấp) dựa trên hợp lưu kỹ thuật và tin tức.
6. **Disclaimer:** Phân tích mang tính tham khảo và học tập, không phải lời khuyên đầu tư.
