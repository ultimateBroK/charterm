# Quy trình Phối hợp Tools (Forex Workflows)

Tài liệu hướng dẫn phối hợp các công cụ phân tích (Pipelines A–J), mẫu câu trả lời chuẩn và các anti-patterns cần tránh trong quá trình vận hành AI Chat & Automation.

---

## 1. Các Chuỗi Pipeline Phối hợp Tool (Pipelines A–J)

### Pipeline A — Nhìn nhanh tổng quan (Quick Overview)
```
analyze_forex(intent=overview, chartStyle=candle)
∥ economic_calendar(scope=next_24h)   # tùy chọn
```

### Pipeline B — Chiến lược TA Cổ điển (Classic TA Strategy)
```
analyze_forex(intent=strategy, modules=[ema, pivot_fib, sr], chartStyle=candle)
```
- `pivot_fib` = Fibonacci Auto TF (≤15m Daily, intraday Weekly, D1 Monthly).
- `sr` = Pattern hỗ trợ/kháng cự AIO.
- Tự động tăng lookback nến cho EMA89 theo Timeframe (H1 ≥ 14 ngày, H4 ≥ 30 ngày, D1 ≥ 90 ngày).

### Pipeline C — Phân tích ICT / Silver Bullet (Ưu tiên cho SMC)
```
forex_full(symbol, timeframe=m5|m15, htfTimeframe?, calendarScope=next_24h)
# Hoặc chạy song song:
forex_smc ∥ forex_session ∥ economic_calendar
```
Kết hợp bản đồ HTF + LTF + Khung giờ Killzone New York + Lịch tin tức 24h.

### Pipeline D — Kiểm tra Tin tức Kinh tế (News Only)
```
economic_calendar(scope=today|tomorrow|next_24h|upcoming_high, symbol|currencies)
```

### Pipeline E / F — So sánh Sức mạnh & Tương quan Basket
```
forex_correlation(symbols[2–6]) ∧ compare_forex(symbols[2–4])
➞ Sau đó gọi deep-dive analyze_forex / forex_smc cho cặp dẫn dắt
```

### Pipeline G — Tin tức Web + Đối chiếu TA
```
forex_web_analysis(partition=all|hot_news) ∥ analyze_forex(intent=overview)
# Hoặc:
forex_web_analysis(partition=analysis, category=technical) ∥ forex_smc
```

### Pipeline H — Quản trị Rủi ro & Vào Lệnh (Risk Management & Sizing)
```
forex_smc(symbol, timeframe=m15)
  ➔ calculate_position_size(accountBalance, riskPercentage, entry, sl, symbol)
  ➔ evaluate_plan(symbol, direction, entry, sl, tp, timeframe)
```
Quy trình tính toán kích thước vị thế chuẩn xác, đảm bảo tỷ lệ RR ≥ 1:2 trước khi xác nhận kế hoạch.

### Pipeline I — Tự động Phát Tín hiệu Telegram (Telegram Signal Dispatch)
```
forex_full(symbol=XAUUSD, timeframe=m15)
  ➔ evaluate_plan(verdict=APPROVED)
  ➔ POST /api/telegram/dispatch-signal
```
Tự động hóa luồng phân tích, kiểm duyệt điều kiện an toàn và đẩy thông báo trực tiếp về kênh Telegram của trader.

### Pipeline J — Tổng kết Hiệu suất & Xuất Nhật ký (Journal & Exposure Review)
```
get_risk_exposure() ∥ get_trade_analytics()
  ➔ export_trade_journal(period=week, format=markdown)
```
Đo lường rủi ro danh mục mở, đánh giá thống kê lệnh đã đóng và xuất báo cáo nhật ký hoàn chỉnh.

### Pipeline K — Quy trình Cào & Xuất bản Bài viết Nghiên cứu (Substack Ingestion & Interactive Publishing)
```
pixi run python scripts/scrape_article.py <Substack-URL>
  ➔ Tải & làm phẳng nền trắng ảnh PNG transparent (public/images/blog/<slug>/)
  ➔ Tạo bài viết Markdown chuẩn hóa (data/articles/<slug>.md)
  ➔ Khai báo metadata & taxonomy (lib/blog/posts-data.ts)
  ➔ Nhúng biểu đồ Evil Charts / Interactive Visualizers (components/blog/diagrams/evil-charts/*)
```
Quy trình tự động hóa tiếp nhận và xuất bản các bài viết khảo cứu vĩ mô, cấu trúc thể chế tài chính từ Substack/VietTalk sang định dạng trực quan hóa sinh động.

---

## 2. Mẫu Cấu trúc Câu Trả lời Tiêu chuẩn (Top-Down Multi-Timeframe)

Mọi phản hồi phân tích từ AI cần tuân thủ cấu trúc 4 phần với nhãn khung thời gian rõ ràng:

1. **Bối cảnh & Xu hướng HTF `[H1]`:** Xác định cấu trúc chính, Primary Bias `[H1]`, các mốc cản lớn và vùng FVG/OB khung lớn.
2. **Khu vực Quan tâm MTF `[M15]`:** Cấu trúc nội bộ, vùng POI tiềm năng, trạng thái phiên Killzone NY / Silver Bullet.
3. **Kế hoạch Vào lệnh & Quản trị Rủi ro LTF `[M5]`:** Tín hiệu xác nhận (CHOCH/MSS), điểm Entry, Stop Loss, Take Profit, tỷ lệ RR (≥ 1:2) và kích thước lot size khuyến nghị.
4. **Cảnh báo Tin tức & Tuyên bố Miễn trừ (Educational Disclaimer):** Lịch tin tức high-impact sắp tới và tuyên bố mang tính nghiên cứu/học tập.

---

## 3. Anti-Patterns Cần Tránh

| Hành vi sai | Cách xử lý đúng |
|-------------|------------------|
| Tìm FVG / Order Block qua `analyze_forex` | Sử dụng `forex_smc` hoặc `forex_full` |
| Tìm Silver Bullet bằng module `session` mỏng | Sử dụng `forex_session` (mặc định **m15**) |
| Giả định Killzone theo giờ UTC cố định | Killzone **phải** tính theo **America/New_York** (DST-aware) |
| Bịa đặt chỉ số ngoài `modelBrief` | Chỉ trích dẫn số liệu thực tế thu được từ Tool |
| Báo điểm vào lệnh không có Stop Loss | Bắt buộc có SL cụ thể và tỷ lệ RR tối thiểu 1:2 |
| Gọi `show_plan` nhiều lần trong 1 luồng | `show_plan` chỉ gọi **1 lần** ở đầu câu hỏi phức hợp |
| Tìm nguồn web ngoài danh mục cho phép | Báo rõ phạm vi giới hạn của tool `forex_web_analysis` |

---

## 4. Giới hạn Vận hành (Runtime Limits)

- **AI SDK:** `stepCountIs(10)`, `maxDuration=90s`.
- **OHLC Cap:** Cửa sổ m5 bị giới hạn tối đa ~7 ngày trên server.
- **Calendar Feed:** Chủ yếu lấy tin tức trong tuần hiện tại.
