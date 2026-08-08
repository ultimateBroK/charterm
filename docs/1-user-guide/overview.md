# Hướng dẫn sử dụng Research Desk

Tài liệu hướng dẫn thao tác trên giao diện **Research Desk** dành cho người dùng / trader.

> **Lưu ý an toàn:** Mọi phân tích chỉ mang tính **tham khảo và học tập**. Không phải lời khuyên đầu tư.

---

## 1. Các trang trên Research Desk

| Trang | Đường dẫn | Mô tả & Công dụng |
|-------|-----------|-------------------|
| **Overview** | `/` | Command desk tổng quan — Focus hero (**XAUUSD**), session pulse 24h, market board, calendar strip, status rail. |
| **Watchlist** | `/watchlist` | Quản lý danh sách các cặp tiền theo dõi (bảng H1), chỉnh sửa và lưu vào SQLite preferences. Tap vào cặp tiền để chuyển sang Analyze. |
| **Analyze** | `/analyze?symbol=&tf=` | Biểu đồ TradingView tương tác (`TradingChart`), tùy chỉnh presets **Clean / Trend / SMC**, bật/tắt overlays, đọc AI Educational Signal card và các tab deep-dive (Bias, Levels, EMA, Structure). |
| **Backtest** | `/backtest` | Giao diện kiểm thử chiến lược giao dịch (Backtesting execution engine & chỉ số Winrate, Profit Factor). |
| **Correlation** | `/correlation` | Ma trận tương quan log-return Pearson giữa 2–6 cặp tiền. |
| **Calendar** | `/calendar` | Lịch kinh tế tổng hợp — thông số Actual / Forecast / Previous & timeline các sự kiện trong ngày/tuần. |
| **Sessions** | `/sessions` | Đồng hồ kép **UTC + UTC+7**, sơ đồ 24h, phiên giao dịch FX (UTC), ICT Killzones (**America/New_York**), Silver Bullet windows. |
| **Chat** | `/chat` | Trợ lý AI hội thoại tiếng Việt (Multi-Provider AI — DeepSeek, OpenAI, Google, Custom · thinking ON · `reasoningEffort: max`). Đính kèm ảnh MT4/MT5 — MinerU OCR tự động trích xuất nội dung. |
| **Canvas** | `/canvas` | Giao diện kéo thả luồng phân tích dạng sơ đồ tư duy / node workflow canvas. |
| **Notebook** | `/notebook` | Sổ tay ghi chú phân tích & lưu trữ ý tưởng giao dịch cá nhân. |

---

## 2. Thiết lập giao diện & Môi trường

| Cài đặt UI | Tùy chọn | Mô tả |
|------------|----------|-------|
| **Theme** | Light / Dark | Giao diện tối (AMOLED black + mint accent) hoặc sáng (Cool paper + deep teal accent). |
| **Thinking Mode** | Bật / Tắt | Mặc định **Bật** — server sử dụng `reasoningEffort: max`. Tắt nếu cần phản hồi nhanh hơn. |
| **Provider** | DeepSeek / OpenAI / Google / Custom | Chọn model AI trong Settings. Client gửi API key per-request; fallback chain tự động khi provider lỗi. |
| **Data Source** | Dukascopy / Gate | Nguồn dữ liệu OHLC mặc định là **Dukascopy** hoặc **Gate TradFi** (chỉnh trong Settings). |
| **Top bar clock** | Dual Clock | Hiển thị song song giờ **UTC** và giờ **UTC+7** (giờ Việt Nam). |

---

## 3. Thao tác trên Biểu đồ Analyze (`/analyze`)

Mặc định mở cặp **XAUUSD · m15**.

### Các Presets Chỉ báo (`Indicator Presets`)
- **Clean:** Chỉ hiển thị biểu đồ nến.
- **Trend:** Bật sẵn **EMA 21** và **Pattern S/R**.
- **SMC:** Bật sẵn Range (PD), FVG, Order Block, Liquidity.

### Fib Pivots (Fibonacci Auto Timeframe)
Khi bật chỉ báo **Fib** trong menu Overlays (More):
- **m5 / m15:** Pivot tính theo khung **ngày (Daily)**.
- **m30 / h1 / h4:** Pivot tính theo khung **tuần (Weekly)**.
- **d1:** Pivot tính theo khung **tháng (Monthly)**.

Biểu đồ tự động vẽ các đoạn Fibonacci Pivot (P màu cam, R1–3 màu xanh, S1–3 màu đỏ) cho từng chu kỳ lịch sử.

---

## 4. Quản lý Watchlist

1. Vào trang `/watchlist` ➔ chọn **Edit**.
2. Thêm/bớt các cặp tiền yêu thích và sắp xếp thứ tự.
3. Nhấn **Save** (thấy thông báo toast thành công).
4. Để reset về danh sách mặc định (ưu tiên XAUUSD):
   ```bash
   bun run db:clean
   ```
