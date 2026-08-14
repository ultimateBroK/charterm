# Thư viện Prompt & Hướng dẫn Hỏi Chat AI

Tài liệu tổng hợp công thức đặt câu hỏi, các mẫu prompt chuẩn cho từng tình huống phân tích Forex, quản trị vốn và đánh giá kế hoạch giao dịch.

---

## 1. Công thức 4 Mảnh (Đặt câu hỏi chuẩn)

Để trợ lý AI trả lời đúng ý và gọi đúng tool phân tích, câu hỏi nên chứa đủ **4 mảnh thông tin**:

| Mảnh | Ý nghĩa | Ví dụ |
|------|---------|-------|
| **1. Cặp tài sản (Symbol)** | Cặp tiền hoặc hàng hóa cần phân tích | `XAUUSD` (vàng), `EURUSD`, `GBPUSD`... |
| **2. Khung thời gian (Timeframe)** | Zoom camera phân tích | `m15`, `h1`, `h4`, `d1` |
| **3. Mục đích (Intent)** | Kiểu phân tích mong muốn | Overview / TA / ICT SMC / Risk Sizing / Evaluate Plan / Journal |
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

### 2.4. Quản trị Vốn & Tính Lot Size (`calculate_position_size`)
- `Tính lot size XAUUSD: Vốn 10,000 USD, chấp nhận rủi ro 1.5%, Entry 2380.50, Stop Loss 2374.00.`
- `Tôi muốn vào lệnh Buy EURUSD tại 1.0850, SL 1.0820 với tài khoản 5000 USD, rủi ro 1%. Tính lot size giúp tôi?`

### 2.5. Đánh giá Kế hoạch Giao dịch (`evaluate_plan`)
- `Đánh giá kế hoạch này: Buy XAUUSD M15 tại 2385 (vùng FVG), SL 2378, TP 2405. Đánh giá tính khả thi và RR.`
- `Kế hoạch Sell GBPUSD H1: Entry 1.2950, SL 1.3000, TP 1.2800. Đánh giá hợp lưu xu hướng và cấu trúc SMC.`

### 2.6. Dự báo Xu hướng & Kịch bản Giá (`forex_forecast`)
- `Dự báo kịch bản giá XAUUSD 3 ngày tới trên khung H4 và D1.`
- `Forex forecast EURUSD tuần này: xu hướng chính và các vùng đảo chiều tiềm năng.`

### 2.7. Quản lý Rủi ro Danh mục & Xuất Nhật ký (`get_risk_exposure`, `export_trade_journal`)
- `Đo lường mức độ rủi ro hiện tại của tài khoản MT5 và các lệnh đang mở.`
- `Xuất nhật ký giao dịch tuần này của tôi ra định dạng Markdown bảng tổng hợp.`

### 2.8. Tra cứu Lịch Tin & Tin tức Kinh tế (`economic_calendar`, `forex_web_analysis`)
- `Lịch kinh tế upcoming high impact USD (scope upcoming_high).`
- `24h tới có tin tức high impact nào ảnh hưởng đến XAUUSD không?`
- `Tin tức vàng hôm nay: phân tích kỹ thuật và hot news từ các portal lớn.`

### 2.9. So sánh Cặp tiền & Correlation (Tương quan)
- `Correlation XAUUSD, EURUSD, GBPUSD, DXY h1 30 ngày.`
- `So sánh XAUUSD, EURUSD, GBPUSD 14 ngày gần đây khung H1.`

---

## 3. Quy tắc Đọc Phản hồi Từ AI

Khi AI trả lời, hãy kiểm tra theo checklist 6 bước:

1. **Context:** Đã đúng cặp tiền + Timeframe + khoảng ngày yêu cầu chưa?
2. **Top-Down Confluence:** Có sự đồng thuận đa khung thời gian `[H1]` ➔ `[M15]` ➔ `[M5]` không?
3. **Risk & Sizing:** Tỷ lệ Risk:Reward có tối thiểu 1:2 và khối lượng lot có đúng tỷ lệ vốn không?
4. **News & Timing:** Có tin tức high-impact hoặc phiên Killzone NY / Silver Bullet nào sắp diễn ra không?
5. **Levels & UI Card:** Các mốc giá phân tích có khớp với thông số hiển thị trên thẻ Generative UI card không?
6. **Disclaimer:** Phân tích mang tính tham khảo và học tập, không phải lời khuyên đầu tư.
