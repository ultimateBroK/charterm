# Hợp đồng Tools & REST APIs

Tài liệu đặc tả chi tiết 17 công cụ AI Chat (Tools Zod Schema), toàn bộ hệ thống 35 REST Endpoints của Research Desk, khung điều phối AI Workflow (PtcRunner, Task DAG, Grounding Gate), MT5 Native MCP Bridge, Telegram Automation và hợp đồng hành vi của AI Model (System Prompt Rules).

---

## 1. Catalog 17 AI Tools (`lib/tools/*.ts`)

Hệ thống cung cấp 17 công cụ AI được đăng ký trực tiếp trong `TOOLS` (`lib/ai/prompts/constants.ts`) và nạp vào hàm `streamText` của AI SDK v7:

| # | Tool | Phạm vi & Chức năng | Output UI Component | Thời gian phản hồi |
|---:|:---|:---|:---|:---:|
| 1 | `analyze_forex` | Truy vấn OHLC, EMA, ATR, Fib Pivots, Pattern S/R | Candle + Snapshot + Levels | <50ms |
| 2 | `compare_forex` | So sánh giá chuẩn hóa base 100 giữa 2–4 cặp tiền | Normalized Chart | ~100ms |
| 3 | `economic_calendar` | Lịch tin tức kinh tế Forex Factory / FXEmpire | Calendar Panel | <100ms (cache) |
| 4 | `forex_session` | Phiên giao dịch UTC, ICT Killzones & Silver Bullet | Session Panel | <10ms |
| 5 | `forex_smc` | FVG, Order Block, BOS/CHoCH, Liquidity, OTE | SMC Panel | <0.2ms (Rust FFI) |
| 6 | `forex_full` | One-shot ICT song song (SMC ∥ Session ∥ Calendar) | Full ICT Panel | ~150ms |
| 7 | `forex_correlation` | Ma trận tương quan log-returns Pearson | Correlation Matrix | ~80ms |
| 8 | `forex_interpret` | Diễn giải tín hiệu AI đa lớp (Desk Score 0–100) | Interpretation Card | ~500ms |
| 9 | `forex_web_analysis` | Cào & phân tích 13 cổng chuyên gia + 7 kênh hot news | News Card | ~1.2s |
| 10 | `show_plan` | Hiển thị kế hoạch thực thi trước khi chạy task phức hợp | Plan Card | <5ms |
| 11 | `evaluate_plan` | Đánh giá tính khả thi, tỷ lệ R:R ($\ge$ 1:2) và rủi ro | Plan Evaluator Card | ~300ms |
| 12 | `calculate_position_size` | Tính lot size và pip stop theo % rủi ro MT5 | Position Size Card | <5ms |
| 13 | `get_risk_exposure` | Đo lường rủi ro tổng hợp của các lệnh mở MT5 | Risk Exposure Card | <20ms |
| 14 | `get_trade_analytics` | Báo cáo chuyên sâu hiệu suất giao dịch cá nhân | Analytics Card | <50ms |
| 15 | `export_trade_journal` | Trích xuất nhật ký và lịch sử lệnh ra Markdown/JSON | Journal Card | <30ms |
| 16 | `trade_memory` | Ghi/đọc kinh nghiệm giao dịch vào SQLite | Trade Memory Card | <10ms |
| 17 | `batch_scan_workflow` | Quét đồng loạt đa cặp & đa khung kèm lọc Killzone | Scanner Panel | ~250ms |
### 1.1 `analyze_forex`
- **Mục đích:** Truy vấn giá OHLC, biểu đồ nến, chỉ số đo lường biến động và các mô hình kỹ thuật cổ điển.
- **Input Schema:** `symbol` (string), `timeframe?` (`m1`…`d1`), `fromDate?`, `toDate?`, `lookbackDays?`, `chartStyle?`, `intent?`, `modules?` (`atr`, `pivot_fib`, `sr`, `session`).
- **Ràng buộc:** Khung `m5` tối đa ~7 ngày; ATR14 cần tối thiểu ~15 nến lịch sử. Tự động trả về nến, EMA 21/34/89, ATR, Fibonacci Pivots và Pattern S/R.

### 1.2 `compare_forex`
- **Mục đích:** So sánh sức mạnh tương đối giữa 2–4 cặp tiền (chuẩn hóa giá về base 100).
- **Cơ chế:** Căn chỉnh dữ liệu theo **Timestamp chung** (Timestamp intersection), không slice theo số lượng nến index để tránh sai lệch múi giờ giao dịch.

### 1.3 `economic_calendar`
- **Mục đích:** Tra cứu lịch tin tức kinh tế tài chính từ Forex Factory / FXEmpire.
- **Scope:** `week` | `today` | `tomorrow` | `next_24h` | `upcoming_high`.
- **Ràng buộc:** Thời gian kết thúc `to` luôn được tính đến cuối ngày UTC (`23:59:59.999Z`). Cache dữ liệu 30 phút.

### 1.4 `forex_session`
- **Mục đích:** Phân tích các phiên giao dịch FX và khung giờ ICT Killzones / Silver Bullet.
- **Default Timeframe:** **M15** (khung chuẩn để quan sát phản ứng tại Killzone).
- **Khung giờ Killzone (DST-aware America/New_York):**
  - Asia KZ: 20:00–00:00 (07:00–11:00 UTC+7)
  - London KZ: 02:00–05:00 (13:00–16:00 UTC+7)
  - NY AM KZ: 08:30–11:00 (19:30–22:00 UTC+7)
  - NY Lunch: 12:00–13:00 (23:00–00:00 UTC+7)
  - NY PM KZ: 13:30–16:00 (00:30–03:00 UTC+7 hôm sau)
- **Silver Bullet Windows:** 03:00–04:00 (London), 10:00–11:00 (NY AM), 14:00–15:00 (NY PM).

### 1.5 `forex_smc`
- **Mục đích:** Phân tích cấu trúc Smart Money Concepts chuyên sâu: Swings, Fair Value Gap (FVG), BOS/CHoCH, Order Block, Liquidity Sweeps, Premium/Discount + OTE.
- **Quy tắc:** Order Block ưu tiên cây nến ngược chiều cuối cùng trước nhịp bứt phá; OTE tự nhận biết hướng sóng đẩy (up/down) và trả về vùng tối ưu 61.8% – 70.5% – 78.6%.

### 1.6 `forex_full` (Orchestrator Tool)
- **Mục đích:** Thực hiện phân tích One-shot ICT toàn diện chỉ trong 1 lần gọi, thực thi song song: `SMC` ∥ `Session` ∥ `Calendar`.
- **Default:** LTF `m15`, HTF tự suy luận (`m15` ➔ `h1`, `h1` ➔ `h4`), Calendar `next_24h`.

### 1.7 `forex_correlation`
- **Mục đích:** Tính toán ma trận tương quan Pearson dựa trên log-returns giữa 2–6 cặp tiền.
- **Cơ chế:** Giao thoa timestamp nghiêm ngặt. Nếu số mẫu $n < 3$ hoặc phương sai bằng 0, trả về `pearson: null`.

### 1.8 `forex_interpret`
- **Mục đích:** Diễn giải tín hiệu giao dịch AI đa lớp từ dữ liệu Desk (series + SMC) thành **Educational Signal Card**.
- **Cơ chế:** Sử dụng `generateObject` tổng hợp điểm hợp lưu; khi model quá tải hoặc lỗi, tự động fallback về thuật toán tính điểm tất định (deterministic scoring). Đầu ra gồm Desk Score (0–100), market regime (trending/ranging), family alignment, POI rejection.

### 1.9 `forex_web_analysis`
- **Mục đích:** Cào và phân tích tin tức, bình luận thị trường từ 13 cổng phân tích chuyên gia và 7 kênh hot news thị trường.
- **Input Schema:** `partition?` (`analysis` | `hot_news` | `all`), `category?` (`technical` | `fundamental`), `keyword?`, `symbol?`.

### 1.10 `show_plan`
- **Mục đích:** Hiển thị luồng thực thi và các bước dự kiến trước khi AI gọi các tool phức hợp (đa bước, đa nguồn).
- **Input Schema:** `plan` (mô tả các bước phân tích sẽ thực hiện), `estimatedSteps?` (số bước dự kiến, tối đa 10).

### 1.11 `evaluate_plan`
- **Mục đích:** Đánh giá tính khả thi, tỷ lệ Risk:Reward (RR $\ge$ 1:2) và rủi ro của kế hoạch giao dịch dự kiến.
- **Input Schema:** `symbol`, `direction` (`BUY` | `SELL`), `entryPrice`, `stopLoss`, `takeProfit`, `timeframe?`, `strategyReasoning?`.
- **Output:** `riskRewardRatio`, `feasibilityScore` (0–100), `riskWarnings`, `verdict` (`APPROVED` | `CAUTION` | `REJECTED`).

### 1.12 `calculate_position_size`
- **Mục đích:** Tính toán khối lượng vào lệnh (Lot Size), số pip dừng lỗ và mức rủi ro tiền tệ chính xác theo số dư tài khoản MT5.
- **Input Schema:** `accountBalance`, `riskPercentage`, `entryPrice`, `stopLossPrice`, `symbol`, `accountCurrency?`.
- **Output:** `lotSize`, `riskAmount`, `stopLossPips`, `pipValue`.

### 1.13 `get_risk_exposure`
- **Mục đích:** Đo lường và cảnh báo mức độ rủi ro tổng hợp của toàn bộ các vị thế đang mở trên tài khoản MT5.
- **Input Schema:** `includeDrawdown?`, `groupCorrelation?`.
- **Output:** `totalRiskPercentage`, `maxDrawdownRisk`, `correlatedExposureWarnings`.

### 1.14 `get_trade_analytics`
- **Mục đích:** Thống kê và phân tích chuyên sâu hiệu suất giao dịch cá nhân (Win rate, Profit factor, Sharpe ratio, Avg Win/Loss, phân bố theo phiên).
- **Input Schema:** `timeRange?`, `symbol?`.

### 1.15 `export_trade_journal`
- **Mục đích:** Trích xuất nhật ký giao dịch và lịch sử lệnh ra định dạng bảng Markdown hoặc file JSON để lưu trữ / chia sẻ.
- **Input Schema:** `period?` (`today` | `week` | `month` | `all`), `format?` (`markdown` | `json`), `includeMetrics?`.

### 1.16 `trade_memory`
- **Mục đích:** Ghi hoặc đọc kinh nghiệm và bài học giao dịch vào SQLite cho bộ nhớ AI (bảng `trade_memories`).
- **Input Schema:** `action` (`recall` | `record`), `symbol?`, `timeframe?`, `direction?`, `lesson?`, `pattern?`.
- **Cơ chế:** AI tự động truy vấn bộ nhớ khi bắt đầu phiên làm việc để không lặp lại sai lầm trong quá khứ.

### 1.17 `batch_scan_workflow`
- **Mục đích:** Quét đồng loạt danh sách cặp tiền và khung thời gian, tính toán điểm hội tụ (Confluence Score) và kiểm tra điều kiện Killzone để tìm các setup A+ tốt nhất.
- **Input Schema (`BatchScanInputSchema`):**
  - `targets`: Mảng 1–10 đối tượng `{ symbol: string, timeframe: string }`.
  - `minConfluence?`: Ngưỡng điểm hội tụ tối thiểu (0–100, mặc định: 60).
  - `sessionCheck?`: Kiểm tra phiên giao dịch và Killzone hợp lệ (mặc định: true).
- **Output (`BatchScanResult`):**
  - `kind`: `"batch_scan_workflow"`.
  - `scannedCount`, `qualifiedCount`, `durationMs`.
  - `topSetups`: Danh sách `ScannedSetup` (symbol, timeframe, bias, confluenceScore, keyZone, entryPrice, stopLoss, takeProfit, riskReward, activeKillzone, notes).
  - `discarded`: Danh sách mục bị loại kèm lý do `reason`.
- **Cơ chế:** Thực thi qua khung điều phối `PtcRunner` (`lib/ai/workflow/ptc-runner.ts`) đảm bảo tính phân tích có cấu trúc.

### 1.18 Khung Kiến Trúc AI Workflow
Bên cạnh các single-step tools, hệ thống trang bị bộ khung điều phối cấp cao cho các chuỗi tác vụ phức hợp:
- **PtcRunner (`lib/ai/workflow/ptc-runner.ts`):** Mô hình Plan-Then-Commit thực thi workflow nhiều bước có kiểm soát. Giai đoạn Plan định nghĩa các bước và giả định; giai đoạn Commit thực thi từng bước và tổng hợp kết quả cuối cùng.
- **TaskDag (`lib/ai/workflow/task-dag.ts`):** Điều phối đồ thị có hướng không chu trình (Directed Acyclic Graph) cho phép các tác vụ độc lập chạy song song và kết nối dữ liệu phụ thuộc một cách an toàn.
- **GroundingGate (`lib/ai/workflow/grounding-gate.ts`):** Bộ lọc chống hallucination, đối chiếu số liệu giá, mốc thời gian và tin tức lịch kinh tế với dữ liệu thực tế từ Desk trước khi trả lời người dùng.
- **SwarmCommittee (`lib/ai/workflow/swarm-committee.ts`):** Hội đồng đa góc nhìn (Risk Guardian, SMC Quant, Macro Analyst, Trading Psychologist) đưa ra phản biện đa chiều cho các quyết định giao dịch lớn.

---

## 2. Danh Mục Toàn Bộ 35 REST APIs

Toàn bộ các yêu cầu HTTP được multiplex qua route `src/routes/api.$.ts` trỏ tới các route module tương ứng tại `app/api/`:

### 2.1 Desk REST & Streaming APIs (`app/api/desk/*`)
Tất cả các API này phục vụ dữ liệu trực tiếp cho giao diện người dùng và mang header `cache: "no-store"`:

| Endpoint | Method | Query / Body Params | Nội dung trả về |
|:---|:---:|:---|:---|
| `/api/desk/candle-stream` | `GET` | `symbol`, `tf` | **SSE Live Candle Stream:** Luồng sự kiện nến `text/event-stream`, lọc giờ đóng cửa thị trường, ping keepalive 15s. |
| `/api/desk/series` | `GET` | `symbol`, `timeframe`, `source?` | Chuỗi nến OHLC + EMA 21/34/89 + ATR + Fib Auto Pivots + Pattern S/R. |
| `/api/desk/smc` | `GET` | `symbol`, `timeframe`, `htfTimeframe?` | Dữ liệu cấu trúc SMC chi tiết (Swings, FVG, OB, BOS/CHoCH, OTE, PD). |
| `/api/desk/smc-quant` | `GET` | `symbol`, `tf` | Dữ liệu định lượng SMC đa khung thời gian phục vụ thuật toán tự động. |
| `/api/desk/price-action-signal` | `GET` | `symbol`, `tf` | Quét tín hiệu nến Price Action (Pinbar, Engulfing, Fakey, Confluence Score). |
| `/api/desk/price-action-backtest`| `GET` | `symbol`, `tf`, `days` | Kiểm thử định lượng chiến lược Price Action (Winrate, Profit Factor, Drawdown). |
| `/api/desk/signals/live` | `GET` | `symbol?`, `timeframe?` | Quét radar trực tiếp 6 setups Price Action thời gian thực trên các cặp tiền. |
| `/api/desk/signals/history` | `GET` | `limit?`, `status?` | Lịch sử tín hiệu và các chỉ số thống kê hiệu suất định lượng (Win rate, avg R:R). |
| `/api/desk/signals/dispatch` | `POST` | `SignalDispatchPayload` | Lưu tín hiệu vào DB (bảng `trading_signals`), bắn Telegram và đẩy MT5 với nến neo `confirmed_bar_time`. |
| `/api/desk/signals/reconcile` | `POST` | `SignalReconcilePayload` | Đối chiếu giá nến mới, cập nhật trạng thái lệnh (TP1/TP2/SL) và tính PnL/realized R:R. |
| `/api/desk/calendar` | `GET` | `scope?`, `currencies?`, `limit?` | Lịch kinh tế tài chính Forex Factory / FXEmpire. |
| `/api/desk/session` | `GET` | — | Snapshot trạng thái phiên FX hiện tại, ICT Killzone & Silver Bullet. |
| `/api/desk/correlation` | `GET` | `symbols` (comma-separated) | Ma trận tương quan log-returns Pearson giữa các cặp tiền. |
| `/api/desk/watchlist` | `GET` | `symbols?`, `timeframe?` | Danh sách nến H1 & thay đổi giá của các cặp trong watchlist. |
| `/api/desk/live-ticks` | `GET` | `symbol` | Tỷ giá tick thời gian thực (<50ms). |
| `/api/desk/mt5-drift` | `GET` | `symbol` | Đo độ lệch giá và spread giữa nguồn nến MT5 nội bộ và Gate TradFi. |
| `/api/desk/watchdog` | `GET` | — | Kiểm tra nhịp tim của các background workers, độ trễ feed và cảnh báo lỗi. |
| `/api/desk/cache` | `GET`/`DELETE` | `key?` | Kiểm tra hoặc xóa cache dữ liệu nến / lịch thị trường. |
| `/api/desk/prefs` | `GET`/`PUT` | `{ symbols?, dataSource?, theme? }` | Lấy hoặc cập nhật tùy chọn người dùng lưu trong SQLite. |
| `/api/desk/interpret` | `POST` | `{ series, smc }` | Phân tích AI sinh ra Educational Signal Card trên trang Analyze. |

### 2.2 MT5 Native MCP & Risk Guard APIs (`app/api/mt5/*`)

| Endpoint | Method | Payload / Query | Chức năng kỹ thuật |
|:---|:---:|:---|:---|
| `/api/mt5/config` | `GET`/`POST` | `{ endpoint, apiKey, enabled, candidatePorts, mtMarketDataKey }` | Cấu hình MT5 Native MCP Server, quản lý dải cổng quét (22345–22350) và khóa MarketData. |
| `/api/mt5/risk-guard` | `GET`/`POST` | `{ firmId, initialBalance, maxDailyDdPercent, maxTotalDdPercent }` | Cấu hình bộ quy tắc Prop Firm Reset Guard (Goat, FTMO, The5ers, E8) và truy vấn trạng thái Soft Pause / Hard Breach. |
| `/api/mt5/account` | `GET` | — | Trả về số dư (Balance), vốn (Equity), ký quỹ (Margin), đòn bẩy và danh sách lệnh mở từ MT5. |
| `/api/mt5/price` | `GET` | `symbol` | Lấy tỷ giá bid/ask trực tiếp từ MT5 terminal. |
| `/api/mt5/webhook` | `POST` | `{ account, positions, history }` | Endpoint tiếp nhận dữ liệu webhook dự phòng từ MT5 Expert Advisor (EA). |
| `/api/mt5/trade-chart` | `GET` | `ticket`, `symbol`, `tf` | Sinh ảnh PNG biểu đồ nến kèm điểm vào lệnh (Entry), SL, TP của một vị thế MT5 qua thư viện Sharp. |

### 2.3 Telegram Notification Suite (`app/api/telegram/*`)

| Endpoint | Method | Payload / Query | Chức năng kỹ thuật |
|:---|:---:|:---|:---|
| `/api/telegram/test` | `GET`/`POST` | — | Kiểm tra kết nối bot Telegram và chat ID cấu hình. |
| `/api/telegram/dispatch-signal` | `POST` | `{ symbol, type, entry, sl, tp, riskReward, reasoning }` | Bắn tín hiệu phân tích giao dịch định dạng HTML chuẩn lên kênh Telegram. |
| `/api/telegram/send-positions` | `POST` | — | Gửi danh sách các lệnh đang mở về Telegram. |
| `/api/telegram/send-direct-positions`| `POST` | — | Gửi danh sách lệnh mở dạng tin nhắn văn bản thuần túy không đính kèm biểu đồ. |
| `/api/telegram/send-position-charts` | `POST` | — | Tự động sinh ảnh biểu đồ kỹ thuật cho từng lệnh đang mở và gửi về Telegram. |
| `/api/telegram/send-account-growth` | `POST` | — | Gửi báo cáo toàn diện tài khoản kèm ảnh biểu đồ tăng trưởng vốn (Growth Chart) định kỳ. |
| `/api/telegram/send-account-snapshot`| `POST` | — | Đồng bộ dữ liệu tài khoản và gửi snapshot nhanh về Telegram. |
| `/api/telegram/test-chart` | `GET`/`POST` | — | Test chức năng vẽ biểu đồ nến máy chủ bằng Sharp và gửi qua bot. |

### 2.4 Hệ Thống & Lưu Trữ Client APIs

| Endpoint | Method | Payload / Query | Chức năng kỹ thuật |
|:---|:---:|:---|:---|
| `/api/chat` | `POST` | `UIMessage[]` | Endpoint chính của AI Copilot, tích hợp 17 tools qua StreamText AI SDK v7. |
| `/api/models` | `GET` | — | Trả về danh sách model khả dụng từ các provider (DeepSeek `deepseek-chat`, `deepseek-reasoner` và LM Studio local). |
| `/api/storage` | `GET`/`PUT`/`DELETE` | Key-Value qua header `X-Client-ID` | Lưu trữ và đồng bộ hóa trạng thái phiên chat `assistant-ui` và settings phía server. |

## 3. Định Tuyến AI Provider & Bộ Lọc Dữ Liệu (`app/api/chat/route.ts`)

### 3.1 Provider Routing
- **`deepseek` (mặc định):** Sử dụng model `deepseek-chat` (hoặc `deepseek-reasoner` khi bật Thinking Mode / `reasoningEffort: max`). Hỗ trợ đầy đủ 17 server tools và `maxToolSteps: 10`.
- **`lmstudio`:** Kết nối tới Local LLM qua endpoint tương thích OpenAI `http://127.0.0.1:1234/v1`. Khi chạy local LLM không hỗ trợ function calling, route tự động tắt đăng ký tools để tránh lỗi phân tích cú pháp.

### 3.2 Message Sanitizer
Đối với các provider chạy text-only, hệ thống tự động làm sạch mảng tin nhắn trước khi gửi lên API thượng nguồn: loại bỏ các attachment ảnh/file nhị phân và chuẩn hóa tool call payloads thành text block rõ ràng.

### 3.3 Dynamic Context & MT5 DST Time Offset
Hệ thống tự động inject thông tin ngữ cảnh thời gian thực vào System Prompt trước mỗi lượt chat:
- Giờ hiện tại theo chuẩn UTC, Giờ New York (kèm trạng thái DST Mùa Hè/Mùa Đông), và Giờ Việt Nam (UTC+7).
- Bảng quy đổi múi giờ máy chủ MT5 (thường là EET/EEST):
  - *Mùa hè (DST, cuối tháng 3 đến cuối tháng 10):* MT5 Server là UTC+2 ➔ Giờ UTC = MT5 − 2h, Giờ VN = MT5 + 5h.
  - *Mùa đông (Non-DST, cuối tháng 10 đến cuối tháng 3):* MT5 Server là UTC+3 ➔ Giờ UTC = MT5 − 3h, Giờ VN = MT5 + 4h.

---

## 4. System Prompt Rules & Tiêu Chuẩn Phân Tích

1. **Phân tích Top-Down Chuẩn Trader (H1 ➔ M15 ➔ M5):**
   - **`[H1]` Khung lớn (HTF):** Xác định Bias chính (`Bullish` / `Bearish` / `Ranging`), cấu trúc Swing chính, các vùng cản chính Major S/R, HTF FVG/OB và bãi thanh khoản mục tiêu (BSL/SSL).
   - **`[M15]` Khung trung (MTF):** Cấu trúc nội bộ (Internal Structure), các vùng POI canh mua/bán, khung giờ Killzone và Silver Bullet.
   - **`[M5]` Khung nhỏ (LTF):** Tín hiệu xác nhận (CHOCH/MSS kèm nến displacement mạnh để lại FVG), vùng vào lệnh Limit Entry, điểm Stop Loss an toàn, mục tiêu Take Profit (theo HTF POI), và tỷ lệ Risk:Reward $\ge$ 1:2.
2. **Explicit Timeframe Tagging:** Bắt buộc gắn tiền tố `[H1]`, `[M15]`, `[M5]` trước mỗi mốc giá kỹ thuật và nhận định xu hướng.
3. **Anti-Hallucination:** Tuyệt đối không tự suy diễn số liệu giá hoặc lịch tin tức ngoài kết quả trả về từ 17 tools. Khi tool lỗi hoặc không có dữ liệu, phải thông báo minh bạch cho người dùng. GroundingGate tự động xác thực các phát biểu số liệu.
4. **Output Format Rules:** Sử dụng bảng biểu Markdown gọn gàng; định dạng tiền tệ và pip chính xác; không bọc thẻ HTML lạ vào Mermaid diagrams.
