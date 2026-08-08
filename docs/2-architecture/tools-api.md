# Hợp đồng Tools & Desk REST APIs

Tài liệu đặc tả chi tiết 10 công cụ AI Chat (Tools Zod Schema), 14 REST Endpoints của Research Desk và hợp đồng ứng xử của AI Model (System Prompt Rules).

---

## 1. Catalog 10 AI Tools (`lib/tools/*.ts`)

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
- **Cơ chế:** Giao thoa timestamp (Timestamp intersection). Nếu số mẫu n < 3 hoặc biến động bằng 0, trả về `pearson: null` (không ghi `0`).

### 1.8 `forex_web_analysis`
- **Mục đích:** Phân tích tin tức và bình luận kỹ thuật từ các nguồn web bên ngoài.
- **Partition `analysis`** (13 portals): Kitco, Dukascopy Technical/Fundamental, DailyForex, Economies.com Gold, FX Leaders, Crux Investor, RoboForex, TradingKey, Forex.com, Investing.com XAUUSD, LiteFinance, Markets.com.
- **Partition `hot_news`** (7 sources): Fastbull Express, Investing.com Economy/Forex/Commodities/Headlines, Telegram @vnwallstreet, @tintucvnws.
- **Input Schema:** `partition?` (`analysis` | `hot_news` | `all`), `category?` (`technical` | `fundamental`), `keyword?`, `symbol?`.
- **Ràng buộc:** Chỉ truy cập các nguồn được liệt kê trên. Không bỏ thêm nguồn khác ngoài danh sách.

### 1.9 `show_plan`
- **Mục đích:** Hiển thị luồng xử lý và kế hoạch phân tích trước khi thực hiện các tool phức hợp (đa bước, đa tool).
- **Quy tắc:** Chỉ gọi **1 lần duy nhất** ở đầu cho câu hỏi phức hợp. Không gọi lại sau khi đã có plan.
- **Input Schema:** `plan` (string — mô tả các bước sẽ thực hiện), `estimatedSteps?` (number).

### 1.10 `get_weather` (Utility Tool)
- **Mục đích:** Tra cứu thời tiết hiện tại và dự báo 5 ngày tới cho địa điểm yêu cầu qua Open-Meteo API.
- **Input Schema:** `location` (string — tên thành phố/địa danh).

---

## 2. Research Desk REST APIs (`app/api/desk/*`)

Tất cả các API này phục vụ dữ liệu trực tiếp cho Desk UI và luôn trả về response với header `cache: "no-store"`:

| Endpoint | Method | Params / Query | Nội dung trả về |
|----------|--------|----------------|-----------------|
| `/api/desk/watchlist` | `GET` | `symbols?`, `timeframe?` | Danh sách nến H1 & thay đổi giá của các cặp trong watchlist |
| `/api/desk/calendar` | `GET` | `scope?`, `currencies?`, `limit?` | Lịch kinh tế tổng hợp |
| `/api/desk/session` | `GET` | — | Snapshot trạng thái phiên FX hiện tại, Killzone & Silver Bullet |
| `/api/desk/series` | `GET` | `symbol`, `timeframe`, `source?` | Chuỗi nến OHLC + EMA + Fib Auto + Pattern S/R |
| `/api/desk/smc` | `GET` | `symbol`, `timeframe`, `htfTimeframe?` | Dữ liệu SMC chi tiết (FVG, OB, Swing, PD, OTE) |
| `/api/desk/correlation` | `GET` | `symbols` (comma-separated) | Ma trận tương quan log-return |
| `/api/desk/prefs` | `GET`/`PUT` | `{ symbols?, dataSource? }` | Lấy/Cập nhật tùy chọn Watchlist & Nguồn dữ liệu |
| `/api/desk/interpret` | `POST` | `{ series, smc }` | Phân tích AI sinh ra Educational Signal Card trên trang Analyze |
| `/api/desk/backtest` | `GET`/`POST` | `symbol`, `timeframe`, `strategy` | Thực thi kiểm thử chiến lược giao dịch & thống kê kết quả |
| `/api/desk/elliott` | `GET` | `symbol`, `timeframe` | Phân tích cấu trúc sóng Elliott Wave tự động |
| `/api/desk/fibonacci` | `GET` | `symbol`, `timeframe` | Tính toán mốc Retracement / Extension Fibonacci |
| `/api/desk/live-ticks` | `GET` | `symbol` | Cập nhật live tick real-time cho các cặp tiền chính |
| `/api/desk/price` | `GET` | `symbol` | Tỷ giá hiện tại và chênh lệch spread |
| `/api/desk/wyckoff` | `GET` | `symbol`, `timeframe` | Nhận diện pha tích lũy / phân phối Wyckoff (Accumulation/Distribution) |

---

## 3. Multi-Provider AI & MinerU OCR (`app/api/chat/route.ts`)

### 3.1 Multi-Provider Support

Route hỗ trợ nhiều provider AI với fallback chain tự động:

| Provider | Model mặc định | Env Key |
|----------|----------------|----------|
| `deepseek` | `deepseek-chat` | `DEEPSEEK_API_KEY` |
| `openai` | `gpt-4o-mini` | `OPENAI_API_KEY` |
| `google` | `gemini-3.6-flash` | `GEMINI_API_KEY` |

Client gửi `{ provider, modelId, apiKey }` trong body request. API key **không bao giờ lưu lại** trên server.

**Fallback chain:** Nếu provider chính lỗi hoặc không có key, tự động thử DeepSeek → OpenAI → Google (chỉ khi có key tương ứng trong env).

### 3.2 MinerU OCR (`lib/ocr/mineru.ts`)

Khi user đính kèm ảnh (MT4/MT5 bảng lệnh, chart, trade terminal), route tự động:
1. Phát hiện `data:image/*` hoặc URL ảnh trong message hiện tại.
2. Gọi MinerU API — trích xuất nội dung thành Markdown (giá, SL, TP, hướng lệnh...).
3. Inject kết quả Markdown vào text part của message trước khi gửi tới model.
4. Sàng lọc (sanitize) tất cả image parts — DeepSeek và Custom provider chỉ nhận text.

### 3.3 MT5 DST Detection

Inject tự động vào system context:
- **Mùa hè (cuối Mar → cuối Oct):** MT5 server = UTC+2 (EET/CEST); MT5 → UTC+7: cộng 5h.
- **Mùa đông (cuối Oct → cuối Mar):** MT5 server = UTC+3 (MSK); MT5 → UTC+7: cộng 4h.

## 4. System Prompt & Hợp đồng Hành vi Model

- **Standard Trader Multi-Timeframe (Top-Down):** Phân tích kế hoạch giao dịch đi theo thứ tự **H1 ➔ M15 ➔ M5**:
  - **H1 (Khung lớn / HTF):** Primary Bias `[H1]`, Cấu trúc chính H1, Major S/R `[H1]`, HTF FVG/OB `[H1]`, BSL/SSL `[H1]`.
  - **M15 (Khung trung / MTF):** Internal Structure `[M15]`, Vùng POI canh mua/bán `[M15]`, Session Killzone / Silver Bullet `[M15]`.
  - **M5 (Khung bé / LTF):** Tín hiệu xác nhận `[M5]` (CHOCH/MSS, FVG M5), Limit Entry Zone `[M5]`, Stop Loss `[M5]`, Take Profit `[M15/H1]`, Risk:Reward ratio (≥ 1:2).
- **Nói rõ nhãn khung thời gian (Explicit Timeframe Tagging):** Bắt buộc đính kèm nhãn `[H1]`, `[M15]`, `[M5]` trước từng nhận định, mốc giá, cản hay tín hiệu trong toàn bộ câu trả lời.
- **Tool Routing Matrix:** Định hướng intent câu hỏi ➞ Tool phù hợp.
- **Chống bịa đặt (Anti-hallucination):** Chỉ trích dẫn thông số có trong `modelBrief`. Khi tool lỗi, phải báo rõ lỗi thay vì tự đoán số.
- **Tôn trọng Timeframe:** Không tự ý đổi khung thời gian người dùng yêu cầu.
- **Xử lý ngày tháng:** Format chuẩn **DD/MM/YYYY**. Giờ luôn kèm UTC+7 trong ngoặc.
- **Cấu trúc câu trả lời:** Top-Down Analysis (1. H1 Bias & Context ➔ 2. M15 MTF POI ➔ 3. M5 Entry & Risk Plan ➔ 4. Risk Warning & Educational Disclaimer).
- **Output format rules:** Code block phải có language tag; table viết markdown thuần; Mermaid diagram có quy tắc làm đan nhãn an toàn (không xuống dòng literal, không bold/italic trong label).
