# Quy trình Phối hợp Tools (Forex Workflows)

Tài liệu hướng dẫn phối hợp các công cụ phân tích (Pipelines A–O), kiểm thử MT5 MCP, tự động hóa Telegram, mẫu câu trả lời chuẩn và các anti-patterns cần tránh trong quá trình vận hành hệ thống.

---

## 1. Các Chuỗi Pipeline Phối hợp Tool (Pipelines A–O)

### Pipeline A — Nhìn nhanh tổng quan (Quick Overview)
```text
analyze_forex(intent="overview", chartStyle="candle")
  ∥ economic_calendar(scope="next_24h")   # Tùy chọn kiểm tra tin sắp tới
```

### Pipeline B — Vùng cản & Pivot Tự Động (S/R + Fib)
```text
analyze_forex(intent="strategy", modules=["atr", "pivot_fib", "sr"], chartStyle="candle")
```
- `pivot_fib` = Fibonacci Auto TF (≤M15 Daily, Intraday M30/H1/H4 Weekly, D1 Monthly).
- `sr` = Pattern hỗ trợ/kháng cự nén và bứt phá.
- `atr` = ATR14 đo nén (<0.5 ATR) / displacement (>1.2 ATR) và làm đệm đặt Stop Loss theo biến động thực tế.

### Pipeline C — Phân tích One-Shot ICT / Silver Bullet (SMC & Timing)
```text
forex_full(symbol, timeframe="m15", htfTimeframe="h1", calendarScope="next_24h")
# Hoặc chạy song song đa module:
forex_smc ∥ forex_session ∥ economic_calendar
```
Kết hợp đồng thời: Cấu trúc Swing HTF/LTF + Fair Value Gap + Order Block + Khung giờ Killzone New York + Cửa sổ Silver Bullet + Lịch tin tức 24h.

### Pipeline D — Kiểm tra Tin tức Kinh tế (News & Impact)
```text
economic_calendar(scope="upcoming_high", currencies=["USD", "EUR"])
```

### Pipeline E / F — So sánh Sức mạnh & Tương quan Basket
```text
forex_correlation(symbols=["XAUUSD", "EURUSD", "GBPUSD", "USDJPY"])
  ∧ compare_forex(symbols=["EURUSD", "GBPUSD"])
  ➔ Sau đó gọi deep-dive analyze_forex / forex_smc cho cặp dẫn dắt (Leader)
```

### Pipeline G — Tin tức Web & Đối chiếu Kỹ thuật
```text
forex_web_analysis(partition="all", keyword="Gold") ∥ analyze_forex(symbol="XAUUSD")
```

### Pipeline H — Quản trị Rủi ro & Vào Lệnh (Risk Management & Sizing)
```text
forex_smc(symbol="XAUUSD", timeframe="m15")
  ➔ calculate_position_size(accountBalance=10000, riskPercentage=1.0, entry=2650, sl=2642, symbol="XAUUSD")
  ➔ evaluate_plan(symbol="XAUUSD", direction="BUY", entry=2650, sl=2642, tp=2670, timeframe="m15")
```
Quy trình tính toán khối lượng lot chuẩn xác theo % vốn tài khoản MT5, kiểm duyệt tỷ lệ R:R $\ge$ 1:2 trước khi xác nhận kế hoạch.

### Pipeline I — Tự động Phát Tín hiệu Telegram (Telegram Signal Dispatch)
```text
forex_full(symbol="XAUUSD", timeframe="m15")
  ➔ evaluate_plan(verdict="APPROVED")
  ➔ POST /api/telegram/dispatch-signal
```
Tự động hóa luồng phân tích, kiểm duyệt điều kiện an toàn và đẩy thông báo HTML định dạng chuẩn về kênh Telegram của trader.

### Pipeline J — Tổng kết Hiệu suất & Nhật ký AI (Journal & Memory)
```text
get_risk_exposure() ∥ get_trade_analytics(timeRange="month")
  ➔ export_trade_journal(period="week", format="markdown")
  ➔ trade_memory(action="record", lesson="...")
```
Đo lường rủi ro danh mục mở, đánh giá thống kê hiệu suất lệnh đã đóng và lưu trữ bài học kinh nghiệm vào cơ sở dữ liệu SQLite cho bộ nhớ AI.

### Pipeline K — Đọc & Đồng bộ Cẩm nang Trading Playbooks (`docs/trading-guide/` & `/model-lab`)
Các bản đọc HTML một-file tự chứa đã được đóng gói sẵn trong `docs/trading-guide/`:
- `docs/trading-guide/price-action-playbook-2026.html`
- `docs/trading-guide/prop-firm-playbook-2026.html`
- `docs/trading-guide/vest-markets-guide-2026.html`

Ngoài ra, bộ phễu 8 tầng từ `price-action-playbook-2026.md` được thực thi trực tiếp trên dữ liệu nến sống tại hub `/model-lab` thông qua `GET /api/desk/playbook`.

### Pipeline L — Batch Scan & PTC Workflow (`batch_scan_workflow` + PtcRunner)
```text
batch_scan_workflow(
  targets=[{symbol: "XAUUSD", timeframe: "m15"}, {symbol: "EURUSD", timeframe: "m15"}, {symbol: "GBPUSD", timeframe: "m15"}],
  minConfluence=65,
  sessionCheck=true
)
```
Thực thi quy trình quét đồng loạt đa cặp tiền và khung thời gian thông qua mô hình Plan-Then-Commit (`PtcRunner`). Tự động sàng lọc hợp lưu, kiểm tra điều kiện Killzone và trả về danh sách setup A+ chất lượng cao.

### Pipeline M — Price Action Playbook 8-Stage & Signal Evaluation (`/api/desk/playbook`, `/api/desk/price-action-signal`)
```text
GET /api/desk/playbook?symbol=XAUUSD&timeframe=m15&htf=h4&executionModel=limit_ce
  ➔ Chạy phễu 8 tầng (Structure ➔ POI ➔ Candle Anatomy ➔ Timing/News ➔ 6 Setups ➔ A+ Scorecard ➔ Sizing/Anti-DCA ➔ MAE/MFE Audit)
GET /api/desk/price-action-signal?symbol=XAUUSD&timeframe=m15
  ➔ Đánh giá tín hiệu nến đóng + đối chiếu news window & tùy chọn Logistic Gate (models/signal-gate.json)
```
Chu trình khép kín đánh giá cấu trúc đa khung, chấm điểm 9 tiêu chí A+, tính bảng rủi ro Anti-DCA và kiểm chứng hiệu suất 100 lệnh lịch sử (`/api/desk/price-action-backtest`).

### Pipeline N — Behavioral Bias Audit & Counterfactual Review (`/portfolio?tab=shadow`)
```text
Đọc dữ liệu MT5 closed trades + trade journal
  ➔ Behavioral Bias Engine (lib/desk/behavioral-bias-engine.ts phát hiện 6 thiên kiến)
  ➔ Dựng đường cong vốn Counterfactual Equity & tính thất thoát Delta
  ➔ Mở ShadowTradeInspectionDialog soi chiếu từng nến vi phạm
```
Định lượng hóa các sai lệch tâm lý (EarlyExit, Revenge, FOMO, Disposition, Anchoring, ProtectiveExit), biến tổn thất cảm xúc thành số liệu có thể đo đạc và khắc phục.

### Pipeline O — Vela Bar Replay Tape Reading Practice
```text
Chọn symbol & timeframe (XAUUSD M15) ➔ Kích hoạt chế độ Vela Replay
  ➔ Chọn nến xuất phát (No-lookahead buffer)
  ➔ Step Forward / Điều chỉnh tốc độ 0.5x..10x để đọc tape & ghi nhật ký
```
Luyện tập kỹ năng đọc hành động giá trong quá khứ mà không bị rò rỉ dữ liệu nến tương lai.

---

## 2. Quy Trình Vận Hành & Kiểm Thử Hệ Thống (Operations & Testing)

### 2.1. Kiểm Tra Kết Nối MT5 Native MCP (Ports 22345–22350)
1. Mở phần mềm MetaTrader 5 trên máy tính. Đảm bảo tính năng Native MCP Server đã bật (hoặc chạy EA cầu nối).
2. Kiểm tra log khởi động của Research Desk (`bun dev`):
   ```text
   [MT5 MCP] Attempting handshake on port 22345... Connected!
   [MT5 MCP] Session established. Tick streaming active.
   ```
3. Truy cập `/portfolio`, kiểm tra thẻ trạng thái kết nối MT5 hiển thị màu xanh (Connected).
4. Kiểm tra tài khoản & giá trực tiếp từ MT5:
   ```bash
   curl http://localhost:3000/api/mt5/account
   curl "http://localhost:3000/api/mt5/price?symbol=XAUUSD"
   ```

### 2.2. Kiểm Tra & Đồng Bộ Telegram Notification Suite
1. Kiểm tra cấu hình bot token trong `.env.local`:
   ```bash
   curl -X POST http://localhost:3000/api/telegram/test
   ```
2. Thử nghiệm sinh ảnh biểu đồ nến và gửi qua bot:
   ```bash
   curl -X POST http://localhost:3000/api/telegram/test-chart
   ```
3. Thử nghiệm gửi báo cáo tổng quan tài khoản kèm biểu đồ tăng trưởng vốn:
   ```bash
   curl -X POST http://localhost:3000/api/telegram/send-account-growth
   ```

### 2.3. Bộ Lệnh Kiểm Thử Toàn Diện
Trước khi triển khai hoặc sau khi chỉnh sửa mã nguồn, bắt buộc chạy các lệnh kiểm thử:
```bash
# 1. Kiểm tra cú pháp & tính tương thích TypeScript toàn bộ dự án
bun run typecheck

# 2. Chạy toàn bộ test suite (1386 tests pass trên 153 test suites)
bun test

# 3. Chạy test suite chuyên biệt cho domain Forex (SMC, Indicators, Schedule, Risk)
bun run test:forex

# 4. Chạy unit tests hệ thống dưới Bun test runner (risk calc, calendar, SMC bridge)
bun run test:bun

# 5. Alias tương đương test:forex cho domain integration suite
bun run test:gate
```

---

## 3. Mẫu Cấu Trúc Phản Hồi Tiêu Chuẩn (Top-Down Multi-Timeframe)

Mọi nhận định phân tích từ AI Chat cần tuân thủ cấu trúc 4 tầng với nhãn khung thời gian rõ ràng:

1. **Bối cảnh & Xu hướng Khung Lớn `[H1]` (HTF Context):** Xác định Bias chính (`Bullish` / `Bearish` / `Ranging`), cấu trúc Swing chính, Major S/R, HTF FVG/OB và bãi thanh khoản mục tiêu (`BSL` / `SSL`).
2. **Khu vực Quan tâm Khung Trung `[M15]` (MTF Setup):** Cấu trúc nội bộ (Internal Structure), các vùng POI tiềm năng, trạng thái phiên Killzone New York và cửa sổ Silver Bullet.
3. **Kế hoạch Kích hoạt & Quản trị Rủi ro Khung Nhỏ `[M5]` (LTF Execution):** Tín hiệu xác nhận (CHOCH/MSS kèm displacement), điểm Entry Limit, mức Stop Loss cụ thể, Take Profit (theo HTF POI), tỷ lệ Risk:Reward ($\ge$ 1:2) và khối lượng lot size khuyến nghị.
4. **Cảnh báo Lịch Tin & Tuyên bố Miễn trừ (Risk & Disclaimer):** Khung giờ tin tức High Impact sắp diễn ra và lưu ý phân tích chỉ mang tính học tập/nghiên cứu.

---

## 4. Anti-Patterns Cần Tránh

| Hành vi sai | Cách xử lý chuẩn xác |
|:---|:---|
| Dùng `analyze_forex` để tìm FVG hoặc Order Block | Sử dụng `forex_smc` hoặc `forex_full`. |
| Tìm Silver Bullet bằng module `session` thông thường | Sử dụng `forex_session` (mặc định khung **M15**). |
| Giả định khung giờ Killzone theo giờ UTC cố định | Killzone **phải** tính theo **America/New_York** có tính đến giờ mùa hè/mùa đông (DST-aware). |
| Tự suy diễn mốc giá ngoài dữ liệu trả về từ tools | Chỉ trích dẫn số liệu thực tế thu được từ 17 Tools (xác thực qua GroundingGate). |
| Báo điểm vào lệnh không có mức Stop Loss cụ thể | Bắt buộc có SL rõ ràng và tỷ lệ R:R tối thiểu đạt 1:2. |
| Gọi `show_plan` nhiều lần trong một phiên hội thoại | `show_plan` chỉ được gọi **duy nhất 1 lần** ở đầu chuỗi câu hỏi phức hợp. |
| Giao dịch ngay trước thềm tin tức High Impact | Cảnh báo trader đứng ngoài thị trường 15 phút trước và sau tin đỏ. |

---

## 5. Giới Hạn Vận Hành Hệ Thống (Runtime Limits)

- **AI SDK Multi-Step:** Tối đa 10 bước (`MAX_TOOL_STEPS = 10`), timeout `maxDuration = 90s`.
- **Dữ liệu Nến M5:** Cửa sổ dữ liệu M5 giới hạn tối đa ~7 ngày trên server để tối ưu bộ nhớ.
- **Tốc độ Truy vấn Gate REST:** Giới hạn qua Token Bucket Rate Limiter $\le 2$ requests/giây.
- **Giới hạn Lịch Kinh tế:** Cache dữ liệu 30 phút để tránh spam API Forex Factory.
