# Quy trình Phối hợp Tools (Forex Workflows)

Tài liệu hướng dẫn phối hợp các công cụ phân tích (Pipelines A–F), mẫu câu trả lời chuẩn và các anti-patterns cần tránh trong quá trình vận hành AI Chat.

---

## 1. Các Chuỗi Pipeline Phối hợp Tool (Pipelines A–F)

### Pipeline A — Nhìn nhanh tổng quan (Quick Overview)
```
analyze_forex(intent=overview, chartStyle=candle)
∥ economic_calendar(scope=next_24h)   # tùy chọn
```
*Tương tự:* Kiểm tra nhiệt độ ngoài trời trước khi ra ngoài — chưa cần xem chi tiết dự báo mưa.

### Pipeline B — Chiến lược TA Cổ điển (Classic TA Strategy)
```
analyze_forex(intent=strategy, modules=[ema, pivot_fib, sr], chartStyle=candle)
```
*Đặc điểm:*
- `pivot_fib` = Fibonacci Auto TF (≤15m Daily, intraday Weekly, D1 Monthly).
- `sr` = Pattern hỗ trợ/kháng cự AIO (`indi-pine/1.pine`).
- Tự động tăng lookback nến cho EMA89 theo Timeframe (H1 ≥ 14 ngày, H4 ≥ 30 ngày, D1 ≥ 90 ngày).

### Pipeline C — Phân tích ICT / Silver Bullet (Ưu tiên cho SMC)
```
forex_full(symbol, timeframe=m5|m15, htfTimeframe?, calendarScope=next_24h)
# Hoặc chạy song song:
forex_smc ∥ forex_session ∥ economic_calendar
```
*Đặc điểm:* Kết hợp bản đồ HTF + LTF + Khung giờ Killzone New York + Lịch tin tức 24h.

### Pipeline D — Kiểm tra Tin tức Kinh tế (News Only)
```
economic_calendar(scope=today|tomorrow|next_24h|upcoming_high, symbol|currencies)
```
*Đặc điểm:* Lấy các sự kiện lịch kinh tế từ feed Forex Factory weekly.

### Pipeline E / F — So sánh Sức mạnh & Tương quan Basket
```
forex_correlation(symbols[2–6]) ∧ compare_forex(symbols[2–4])
➞ Sau đó gọi deep-dive analyze_forex / forex_smc cho cặp dẫn dắt
```

### Pipeline G — Tin tức Web + Đối chiếu TA *(mới)*
```
forex_web_analysis(partition=all|hot_news) ∥ analyze_forex(intent=overview)
# Hoặc:
forex_web_analysis(partition=analysis, category=technical) ∥ forex_smc
```
*Đặc điểm:* Kết hợp quan điểm phân tích từ các portal lớn với dữ liệu OHLC/SMC thực tế để đối chiếu.

---

## 2. Mẫu Cấu trúc Câu Trả lời Tiêu chuẩn (Answer Template)

Mọi phản hồi phân tích từ AI nên tuân theo 7 bước:

1. **Context:** Cặp tiền, Khung thời gian, Cửa sổ quan sát.
2. **Bias:** Xu hướng chính (dựa vào EMA stack hoặc HTF/LTF confluence).
3. **Location:** Vị trí giá hiện tại (Vùng Premium/Discount, Giá so với EMA).
4. **Levels:** Các mốc giá quan trọng (Fibonacci Auto, Pattern S/R, FVG, Order Block).
5. **Timing & News Risk:** Trạng thái phiên Killzone NY / Silver Bullet & Tin tức high-impact.
6. **Scenarios:** Kịch bản dự báo & mốc vi phạm (invalidation level).
7. **Disclaimer:** Tuyên bố miễn trừ trách nhiệm (Phân tích mang tính tham khảo và học tập, không phải lời khuyên đầu tư).

---

## 3. Anti-Patterns Cần Tránh

| Hành vi sai | Cách xử lý đúng |
|-------------|------------------|
| Tìm FVG / Order Block qua `analyze_forex` | Sử dụng `forex_smc` hoặc `forex_full` |
| Tìm Silver Bullet bằng module `session` mỏng | Sử dụng `forex_session` (mặc định **m15**) |
| Giả định Killzone theo giờ UTC cố định kiểu SMC cũ | Killzone **phải** tính theo **America/New_York** (DST-aware) |
| Bịa đặt chỉ số ngoài `modelBrief` | Chỉ trích dẫn số liệu thực tế thu được từ Tool |
| Bịa đặt tin tức ngoài feed tuần | Báo rõ *"Không có tin tức trong feed tuần này"* |
| Trả lời giá/trạng thái lệnh từ bộ nhớ hay ảnh cũ MT4/MT5 | Gọi ngay `forex_smc`(m5) / `analyze_forex`(m5) để lấy giá thực tế |
| Gọi `show_plan` nhiều lần trong 1 luồng | `show_plan` chỉ gọi **1 lần** ở đầu câu hỏi phức hợp |
| Tìm nguồn web ngoài danh sách `forex_web_analysis` | Không bị thêm nguồn, báo rõ giới hạn |

---

## 4. Giới hạn Vận hành (Runtime Limits)

- **AI SDK:** `stepCountIs(10)`, `maxDuration=90s`.
- **OHLC Cap:** Cửa sổ m5 bị giới hạn tối đa ~7 ngày trên server.
- **Calendar Feed:** Chủ yếu lấy tin tức trong tuần hiện tại.
