# Hợp đồng Tools & Desk REST APIs

Tài liệu đặc tả chi tiết 7 công cụ Forex AI (Tools Zod Schema), các REST Endpoints của Research Desk và hợp đồng ứng xử của AI Model (System Prompt Rules).

---

## 1. Catalog 7 Forex Tools (`lib/tools/*.ts`)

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

---

## 3. System Prompt & Hợp đồng Hành vi Model (`app/api/chat/route.ts`)

- **Tool Routing Matrix:** Định hướng intent câu hỏi ➔ Tool phù hợp.
- **Chống bịa đặt (Anti-hallucination):** Chỉ trích dẫn thông số có trong `modelBrief`. Khi tool lỗi, phải báo rõ lỗi thay vì tự đoán số.
- **Tôn trọng Timeframe:** Không tự ý đổi khung thời gian người dùng yêu cầu (ví dụ: `M15` ➔ giữ nguyên `m15`).
- **Xử lý ngày tháng:** "13/7" ➔ tự động bổ sung năm hiện tại theo giờ UTC.
- **Cấu trúc câu trả lời:** Context ➔ Bias ➔ Location ➔ Levels ➔ News/Timing ➔ Scenarios ➔ Educational Disclaimer.
