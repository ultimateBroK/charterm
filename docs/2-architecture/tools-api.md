# Hợp đồng Tools & REST APIs

Tài liệu đặc tả chi tiết 17 công cụ AI Chat (Tools Zod Schema), toàn bộ hệ thống REST Endpoints của Research Desk, MT5 Bridge, Telegram Automation và hợp đồng hành vi của AI Model (System Prompt Rules).

---

## 1. Catalog 17 AI Tools (`lib/tools/*.ts`)

### 1.1 `analyze_forex`
- **Mục đích:** Truy vấn giá OHLC, biểu đồ nến, chỉ số đo lường và các mô hình kỹ thuật cổ điển.
- **Input Schema:** `symbol`, `timeframe?` (m5…d1), `fromDate?`, `toDate?`, `lookbackDays?`, `chartStyle?`, `intent?`, `modules?` (`ema`, `pivot_fib`, `sr`, `session`).
- **Ràng buộc:** Tự động điều chỉnh lookback tối thiểu theo Timeframe để EMA89 có đủ số nến khởi tạo; m5 tối đa ~7 ngày.

### 1.2 `compare_forex`
- **Mục đích:** So sánh sức mạnh tương đối giữa 2–4 cặp tiền (chuẩn hóa giá về base 100).
- **Cơ chế:** Căn chỉnh dữ liệu theo **Timestamp chung** (không slice theo số lượng nến index).

### 1.3 `economic_calendar`
- **Mục đích:** Tra cứu lịch tin tức kinh tế từ Forex Factory / FXEmpire.
- **Scope:** `week` | `today` | `tomorrow` | `next_24h` | `upcoming_high`.
- **Ràng buộc:** Thời gian kết thúc `to` luôn được tính đến cuối ngày UTC (`23:59:59.999Z`). Cache 30 phút.

### 1.4 `forex_session`
- **Mục đích:** Phân tích các phiên giao dịch FX và khung giờ ICT Killzones / Silver Bullet.
- **Default Timeframe:** **m15** (phù hợp theo dõi killzone).
- **Khung giờ Killzone:** Định vị theo **America/New_York** (có DST): Asia (20:00–00:00), London (02:00–05:00), NY AM (08:30–11:00), NY Lunch (12:00–13:00), NY PM (13:30–16:00).
- **Silver Bullet:** 03:00–04:00 / 10:00–11:00 / 14:00–15:00 **America/New_York**.

### 1.5 `forex_smc`
- **Mục đích:** Phân tích cấu trúc SMC (Swings, FVG, BOS/ChoCH, Order Block, Liquidity, Premium/Discount + OTE, Multi-TF).
- **Quy tắc:** Order Block ưu tiên cây nến ngược chiều cuối trước đợt break. OTE tự nhận biết hướng sóng đẩy (up/down).

### 1.6 `forex_full` (Orchestrator Tool)
- **Mục đích:** Thực hiện phân tích toàn diện chỉ trong 1 call = SMC ∥ Session ∥ Calendar (chạy song song).
- **Default:** LTF `m15`, HTF tự suy luận (m15 ➔ h1, h1 ➔ h4), Calendar `next_24h`.

### 1.7 `forex_correlation`
- **Mục đích:** Tính toán ma trận tương quan Pearson dựa trên log-return giữa 2–6 cặp tiền.
- **Cơ chế:** Giao thoa timestamp (Timestamp intersection). Nếu số mẫu n < 3 hoặc biến động bằng 0, trả về `pearson: null`.

### 1.8 `forex_web_analysis`
- **Mục đích:** Phân tích tin tức và bình luận kỹ thuật từ các nguồn web bên ngoài (13 portals phân tích + 7 nguồn hot news).
- **Input Schema:** `partition?` (`analysis` | `hot_news` | `all`), `category?` (`technical` | `fundamental`), `keyword?`, `symbol?`.

### 1.9 `calculate_position_size`
- **Mục đích:** Tính toán kích thước vị thế (Lot Size), số pip dừng lỗ và mức rủi ro tài chính chính xác.
- **Input Schema:** `accountBalance`, `riskPercentage`, `entryPrice`, `stopLossPrice`, `symbol`, `accountCurrency?`.
- **Output:** `lotSize`, `riskAmount`, `stopLossPips`, `pipValue`.

### 1.10 `evaluate_plan`
- **Mục đích:** Đánh giá tính khả thi, tỷ lệ Risk:Reward (RR) và mức độ an toàn của kế hoạch giao dịch dự kiến.
- **Input Schema:** `symbol`, `direction` (`BUY` | `SELL`), `entryPrice`, `stopLoss`, `takeProfit`, `timeframe?`, `strategyReasoning?`.
- **Output:** `riskRewardRatio`, `feasibilityScore` (0–100), `riskWarnings`, `verdict` (`APPROVED` | `CAUTION` | `REJECTED`).

### 1.11 `export_trade_journal`
- **Mục đích:** Xuất nhật ký giao dịch và lịch sử lệnh ra định dạng Markdown bảng tổng hợp hoặc file dữ liệu.
- **Input Schema:** `period?` (`today` | `week` | `month` | `all`), `format?` (`markdown` | `json`), `includeMetrics?`.

### 1.12 `forex_forecast`
- **Mục đích:** Dự báo xu hướng giá và các kịch bản phân kỳ đa khung thời gian.
- **Input Schema:** `symbol`, `timeframe?`, `forecastHorizon?` (`intraday` | `swing` | `weekly`).
- **Output:** `primaryScenario`, `alternativeScenario`, `keyLevels`, `confidenceScore`.

### 1.13 `get_risk_exposure`
- **Mục đích:** Đo lường và cảnh báo mức độ rủi ro tổng hợp của toàn bộ các lệnh đang mở (Open Positions).
- **Input Schema:** `includeDrawdown?`, `groupCorrelation?`.
- **Output:** `totalRiskPercentage`, `maxDrawdownRisk`, `correlatedExposureWarnings`.

### 1.14 `get_trade_analytics`
- **Mục đích:** Thống kê và phân tích chuyên sâu hiệu suất giao dịch cá nhân (Win rate, Profit factor, Sharpe ratio, Avg Win/Loss).
- **Input Schema:** `timeRange?`, `symbol?`.

### 1.15 `show_plan`
- **Mục đích:** Hiển thị luồng xử lý và kế hoạch phân tích trước khi thực hiện các tool phức hợp (đa bước, đa tool).
- **Input Schema:** `plan` (string — mô tả các bước sẽ thực hiện), `estimatedSteps?` (number).

### 1.16 `forex_interpret`
- **Mục đích:** Diễn giải tín hiệu giao dịch đa lớp từ dữ liệu Desk (series + SMC) thành Educational Signal Card.
- **Cơ chế:** `generateObject` (DeepSeek) tổng hợp điểm confluence; khi model lỗi, fallback về deterministic scoring. Đầu ra gồm Desk Score 0-100, regime trending/ranging, family alignment, POI rejection.

### 1.17 `trade_memory`
- **Mục đích:** Ghi/đọc nhật ký giao dịch cho bộ nhớ AI (bảng `trade_memories`): symbol, timeframe, hướng lệnh, Entry/SL/TP, trạng thái, PnL, session, pattern, setup/outcome reason & bài học.
- **Cơ chế:** Được nhúng vào context của AI qua chat context builder để tham chiếu các lệnh và pattern đã học.

---

## 2. Danh mục REST APIs

### 2.1 Desk REST APIs (`app/api/desk/*`)
Tất cả các API này phục vụ dữ liệu trực tiếp cho Desk UI và luôn trả về response với header `cache: "no-store"`:

| Endpoint | Method | Query / Body Params | Nội dung trả về |
|----------|--------|---------------------|-----------------|
| `/api/desk/watchlist` | `GET` | `symbols?`, `timeframe?` | Danh sách nến H1 & thay đổi giá của các cặp trong watchlist |
| `/api/desk/calendar` | `GET` | `scope?`, `currencies?`, `limit?` | Lịch kinh tế tổng hợp |
| `/api/desk/session` | `GET` | — | Snapshot trạng thái phiên FX hiện tại, Killzone & Silver Bullet |
| `/api/desk/series` | `GET` | `symbol`, `timeframe`, `source?` | Chuỗi nến OHLC + EMA + Fib Auto + Pattern S/R |
| `/api/desk/smc` | `GET` | `symbol`, `timeframe`, `htfTimeframe?` | Dữ liệu SMC chi tiết (FVG, OB, Swing, PD, OTE) |
| `/api/desk/correlation` | `GET` | `symbols` (comma-separated) | Ma trận tương quan log-return |
| `/api/desk/forecast` | `GET` | `symbol`, `timeframe?` | Dữ liệu kịch bản dự báo xu hướng |
| `/api/desk/live-ticks` | `GET` | `symbol` | Tỷ giá live tick thời gian thực |
| `/api/desk/prefs` | `GET`/`PUT` | `{ symbols?, dataSource?, theme? }` | Lấy/Cập nhật tùy chọn người dùng & nguồn dữ liệu |
| `/api/desk/interpret` | `POST` | `{ series, smc }` | Phân tích AI sinh ra Educational Signal Card trên trang Analyze |

### 2.2 MT5 & Live APIs (`app/api/mt5/*`)

| Endpoint | Method | Payload / Query | Chức năng |
|----------|--------|-----------------|-----------|
| `/api/mt5/webhook` | `POST` | `{ account, positions }` | Tiếp nhận dữ liệu push trực tiếp từ MetaTrader 5 EA |
| `/api/mt5/account` | `GET` | — | Trả về thông tin số dư, equity và open positions hiện tại |

### 2.3 Telegram Bot APIs (`app/api/telegram/*`)

| Endpoint | Method | Payload / Query | Chức năng |
|----------|--------|-----------------|-----------|
| `/api/telegram/test` | `GET`/`POST` | — | Kiểm tra kết nối bot Telegram |
| `/api/telegram/dispatch-signal` | `POST` | `{ symbol, type, entry, sl, tp, riskReward, reasoning }` | Bắn tín hiệu phân tích giao dịch lên Telegram Channel |
| `/api/telegram/send-positions` | `POST` | — | Gửi danh sách lệnh đang mở về Telegram |
| `/api/telegram/send-account-growth` | `POST` | — | Gửi báo cáo toàn diện tài khoản kèm ảnh biểu đồ tăng trưởng vốn (Growth Chart) |
| `/api/telegram/send-account-snapshot` | `POST` | — | Alias đồng bộ gửi báo cáo toàn diện & biểu đồ tăng trưởng |
| `/api/telegram/test-chart` | `GET`/`POST` | — | Test chức năng sinh biểu đồ và gửi qua bot |

---

## 3. AI Provider Routing (`app/api/chat/route.ts`)

### 3.1 Provider
Route hỗ trợ 2 provider:
- **`deepseek` (mặc định):** Model `deepseek-v4-flash` hoặc `deepseek-chat`.
- **`lmstudio`:** Local LLM qua OpenAI-compatible endpoint (thường không hỗ trợ tool calling — route tự tắt tools).

### 3.2 Message Sanitizer (`lib/chat/message-sanitizer.ts`)
Với provider text-only (deepseek/lmstudio) và model không vision, route làm phẳng toàn bộ messages về pure text parts — các part không phải text (ảnh, file, tool payload) bị loại bỏ trước khi gọi upstream API.

---

## 4. System Prompt v2 & Quy chuẩn Hành vi Model

- **Standard Trader Multi-Timeframe (Top-Down):** Phân tích kế hoạch giao dịch đi theo thứ tự **H1 ➔ M15 ➔ M5**:
  - **H1 (Khung lớn / HTF):** Primary Bias `[H1]`, Cấu trúc chính H1, Major S/R `[H1]`, HTF FVG/OB `[H1]`, BSL/SSL `[H1]`.
  - **M15 (Khung trung / MTF):** Internal Structure `[M15]`, Vùng POI canh mua/bán `[M15]`, Session Killzone / Silver Bullet `[M15]`.
  - **M5 (Khung bé / LTF):** Tín hiệu xác nhận `[M5]` (CHOCH/MSS, FVG M5), Limit Entry Zone `[M5]`, Stop Loss `[M5]`, Take Profit `[M15/H1]`, Risk:Reward ratio (≥ 1:2).
- **Explicit Timeframe Tagging:** Bắt buộc gắn nhãn `[H1]`, `[M15]`, `[M5]` trước từng mốc giá và nhận định.
- **Anti-hallucination:** Chỉ sử dụng số liệu trả về từ tools. Khi tool lỗi, phải báo rõ ràng.
- **Output Format Rules:** Code block có language tag; bảng biểu dùng markdown thuần; Mermaid diagram không dùng thẻ HTML hoặc định dạng in đậm trong nhãn.
