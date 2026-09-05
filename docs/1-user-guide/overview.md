# Hướng dẫn sử dụng Research Desk

Tài liệu hướng dẫn thao tác trên toàn bộ hệ thống giao diện **Research Desk** dành cho người dùng / trader.

> **Lưu ý an toàn:** Mọi phân tích chỉ mang tính **tham khảo và học tập**. Không phải lời khuyên đầu tư.

---

## 1. Danh sách các Trang chức năng trên Research Desk

| Trang | Đường dẫn | Mô tả & Công dụng chính |
|-------|-----------|-------------------------|
| **Overview** | `/` | Command desk tổng quan — Focus hero (**XAUUSD**), session pulse 24h, market board, calendar strip, status rail. |
| **Watchlist** | `/?tab=watchlist` | Quản lý danh sách các cặp tiền theo dõi (bảng H1), chỉnh sửa thứ tự và lưu vào SQLite preferences. Tap vào cặp tiền để chuyển sang Analyze. |
| **Analyze** | `/?symbol=&tf=` | Biểu đồ TradingView tương tác (`TradingChart`), tùy chỉnh presets **Clean / Trend / SMC**, bật/tắt overlays, đọc AI Educational Signal card và các tab deep-dive (Bias, Levels, EMA, Structure). |
| **Backtest** | `/portfolio?tab=backtest` | Giao diện kiểm thử chiến lược giao dịch (Backtesting execution engine & chỉ số Winrate, Profit Factor). |
| **Correlation** | `/macro?tab=correlation` | Ma trận tương quan log-return Pearson giữa 2–6 cặp tiền với cơ chế giao thoa timestamp. |
| **Calendar** | `/macro?tab=calendar` | Lịch kinh tế tổng hợp — thông số Actual / Forecast / Previous & timeline các sự kiện trong ngày/tuần. |
| **Sessions** | `/macro` | Đồng hồ kép **UTC + UTC+7**, sơ đồ 24h, phiên giao dịch FX (UTC), ICT Killzones (**America/New_York**), Silver Bullet windows. |
| **Forecast** | `/?tab=forecast` | Dự báo xu hướng giá và các kịch bản phân kỳ đa khung thời gian. |
| **MT5 Live** | `/portfolio` | Theo dõi trực tiếp tài khoản MetaTrader 5, bảng lệnh đang mở (Open Positions), lịch sử giao dịch và trạng thái kết nối Webhook. |
| **Academy** | `/academy` | Thư viện đào tạo & bài học tương tác về phân tích kỹ thuật, phương pháp SMC, quản trị vốn và tâm lý trading. |
| **Blog** | `/knowledge` & `/blog/[slug]` | Chuyên trang bài viết khảo cứu vĩ mô, cấu trúc thị trường, thể chế & tâm lý; tích hợp mục lục động và biểu đồ Evil Charts tương tác. |
| **Zen Garden** | `/zen` | Không gian tĩnh tâm hỗ trợ kiểm soát tâm lý giao dịch: đồng hồ Pomodoro tập trung, âm thanh tự nhiên (Soundscape) và bài tập thở 4-7-8. |
| **Chat** | `/chat` & `/chat/[threadId]` | Trợ lý AI hội thoại tiếng Việt (DeepSeek / LM Studio · 17 tools chuyên sâu). |

> ℹ️ *URL cũ (`/analyze`, `/forecast`, `/overview`, `/watchlist`, `/sessions`, `/calendar`, `/correlation`, `/mt5`, `/backtest`, `/blog`, `/terminal`) tự động redirect 308 về hub chuẩn.*

---

## 2. Thiết lập Giao diện & Môi trường

| Cài đặt UI | Tùy chọn | Mô tả |
|------------|----------|-------|
| **Theme** | Light / Dark | Giao diện tối (AMOLED black + mint accent) hoặc sáng (Cool paper + deep teal accent). |
| **Thinking Mode** | Bật / Tắt | Mặc định **Bật** — server sử dụng `reasoningEffort: max`. Tắt nếu cần phản hồi nhanh hơn. |
| **Provider** | DeepSeek / LM Studio | Chọn model AI trong Settings. DeepSeek là mặc định; LM Studio chạy local offline qua OpenAI-compatible endpoint. |
| **Data Source** | Gate / Dukascopy | Nguồn dữ liệu OHLC mặc định là **Gate TradFi** hoặc **Dukascopy** (chỉnh trong Settings). |
| **Top bar clock** | Dual Clock | Hiển thị song song giờ **UTC** và giờ **UTC+7** (giờ Việt Nam). |
| **PWA & Offline** | Tự động | Hỗ trợ cài đặt như một ứng dụng desktop/mobile độc lập với bộ nhớ đệm offline. |

---

## 3. Thao tác trên Biểu đồ Analyze (`/analyze`)

Mặc định mở cặp **XAUUSD · m15**.

### Các Presets Chỉ báo (`Indicator Presets`)
- **Clean:** Chỉ hiển thị biểu đồ nến.
- **Trend:** Bật sẵn **EMA 21** và **Pattern S/R**.
- **SMC:** Bật sẵn Range (PD), FVG, Order Block, Liquidity.

### Fib Pivots (Fibonacci Auto Timeframe)
Khi bật chỉ báo **Fib** trong menu Overlays:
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

---

## 5. Chuyên Trang Khảo Cứu & Trực Quan Hóa Bài Viết (`/blog`)

Chuyên trang **Khảo Cứu & Blog** cung cấp trải nghiệm đọc bài nghiên cứu và khảo cứu vĩ mô chuyên sâu:

- **Bộ lọc & Tìm kiếm:** Lọc bài viết nhanh theo 4 danh mục chuyên đề (*Xã hội & Tư pháp*, *Triết học & Game*, *Tâm lý Giao dịch*, *Cấu trúc Thị trường*) hoặc tìm kiếm theo từ khóa / tác giả (`Bocchi981`, `VietTalk`...).
- **Trải nghiệm Đọc Hiện đại (`BlogArticleShell`):**
  - Thanh đo tiến trình đọc mượt mà (`ReadingProgressBar`) trên đỉnh trang.
  - Mục lục thông minh (`Dynamic Table of Contents`) tự động bám theo cuộn trang và highlight phần đang đọc.
  - Tự động điều chỉnh độ tương phản tối ưu cho cả Light Mode (Cool Paper) và Dark Mode (AMOLED).
- **Biểu đồ Trực quan Tương tác (Evil Charts):**
  - Biểu đồ tiến hóa bong bóng tài sản (*Asset Bubble Evolution*).
  - Trục thời gian nợ đòn bẩy (*Leverage Debt Timeline*).
  - Các khối trích dẫn câu nói (*Quote Callouts*) và trình phát âm thanh thu gọn (*Audio Player*).
