# Hướng dẫn sử dụng Research Desk

Tài liệu hướng dẫn thao tác trên toàn bộ hệ thống giao diện **Research Desk** dành cho người dùng / trader.

> **Lưu ý an toàn:** Mọi phân tích chỉ mang tính **tham khảo và học tập**. Không phải lời khuyên đầu tư tài chính.

---

## 1. Cấu trúc 4 Không Gian Cốt Lõi (Hubs)

Hệ thống được tổ chức thành 4 phân hệ (Hub) chuyên biệt, đáp ứng toàn diện chu trình làm việc của trader:

| Hub chính | Đường dẫn | Phân nhánh / Subtabs | Mô tả & Thành phần tích hợp |
|:----------|:----------|:---------------------|:----------------------------|
| **Trading Terminal** | `/` | `/?symbol=...&tf=...`<br>`/?tab=overview`<br>`/?tab=watchlist` | **Bàn giao dịch hợp nhất:** Biểu đồ phân tích kép (AuroraChart WebGL2 GPU & Lightweight Charts 5), Tùy biến chỉ báo (Clean / Trend / SMC), Fib Auto Pivots, Pattern S/R, Bảng giá Watchlist trượt (`Ctrl+K`), Thẻ tín hiệu AI Educational Signal Card và thanh chỉ số ADHD Performance HUD. |
| **Macro & Intelligence** | `/macro` | `/macro`<br>`/macro?tab=calendar`<br>`/macro?tab=correlation` | **Trung tâm tình báo vĩ mô:** Phiên giao dịch FX & ICT Killzones (New York DST-aware, Silver Bullet, Precision Macros, Đồng hồ kép UTC/UTC+7), Lịch kinh tế tài chính Forex Factory / FXEmpire, và Ma trận tương quan log-returns Pearson đa cặp tiền (2–6 symbol). |
| **Portfolio & Quant** | `/portfolio` | `/portfolio`<br>`/portfolio?tab=backtest` | **Tài khoản & Kiểm thử chiến lược:** Giám sát MT5 Live (Balance, Equity, Margin, Open Positions, History Trades, Prop Firm Reset Guard cho Goat/FTMO/The5ers/E8, Telegram Alerts) và Nhật ký giao dịch Backtest Lab (bộ lọc SMC tags, xuất Markdown/CSV, Trade Chart Review Dialog). |
| **AI Copilot Workspace** | `/chat` | `/chat`<br>`/chat/$threadId` | **Trợ lý AI phân tích:** Không gian đối thoại toàn màn hình hoặc drawer trượt (`@assistant-ui/react`), hỗ trợ mô hình DeepSeek (kèm Thinking ON) hoặc LM Studio cục bộ, tích hợp 16 server tools và bộ nhớ `trade_memory`. |

### Bảng chuyển hướng vĩnh viễn (308 Redirects)
Toàn bộ các đường dẫn URL cũ trước đây được tự động điều hướng vĩnh viễn theo chuẩn HTTP 308 trong `src/routes/$.tsx` (giữ nguyên các query parameters):
- `/terminal`, `/analyze`, `/forecast` ➔ `/`
- `/overview` ➔ `/?tab=overview`
- `/watchlist` ➔ `/?tab=watchlist`
- `/sessions` ➔ `/macro`
- `/calendar` ➔ `/macro?tab=calendar`
- `/correlation` ➔ `/macro?tab=correlation`
- `/mt5` ➔ `/portfolio`
- `/backtest`, `/journal` ➔ `/portfolio?tab=backtest`
- `/knowledge`, `/blog`, `/academy`, `/zen` ➔ `/`

---

## 2. Thiết lập Giao diện & Môi trường

| Cài đặt | Tùy chọn | Mô tả chi tiết |
|:--------|:---------|:---------------|
| **Theme** | AMOLED Obsidian / Cool Paper | Giao diện tối AMOLED Obsidian (đen sâu với điểm nhấn mint/emerald) hoặc giao diện sáng Cool Paper dịu mắt. |
| **Thinking Mode** | Bật / Tắt | Mặc định **Bật** cho DeepSeek (`reasoningEffort: max`). Giúp mô hình suy luận đa bước trước khi ra quyết định kỹ thuật. |
| **AI Provider** | DeepSeek / LM Studio | Lựa chọn giữa DeepSeek Cloud API (`deepseek-chat`, `deepseek-reasoner`) hoặc LM Studio chạy local offline qua cổng OpenAI-compatible `http://127.0.0.1:1234/v1`. |
| **Data Source** | Multi-Tier / Gate / MT5 | Hệ thống mặc định chạy hạ tầng đa tầng (`MarketFeedHub`): tự động ưu tiên MT5 Local MCP (<5ms) ➔ Gate TradFi WebSocket ➔ Gate REST fallback. |
| **Top Bar Clock** | Dual Clock | Đồng hồ hiển thị thời gian thực song song: Giờ chuẩn quốc tế (**UTC**) và Giờ thị trường Việt Nam (**UTC+7**). |
| **PWA & Offline** | Tự động | Hỗ trợ cài đặt ứng dụng Web tiến bộ (PWA) trên macOS, Windows, iOS, Android với khả năng phục hồi dữ liệu khi ngắt kết nối. |

---

## 3. Thao tác trên Bàn Làm Việc Terminal (`/`)

Mặc định khi mở Terminal là cặp tài sản **XAUUSD · M15**.

### 3.1. Động cơ Biểu đồ Kép (Dual Charting Engine)
- **AuroraChart WebGL2 (`components/charts/aurora/`):** Động cơ render nến và volume bằng GPU instanced rendering siêu tốc, hỗ trợ hoạt họa nến mượt mà với suy giảm hàm mũ (`alpha = 1.0 - Math.exp(-k * dt)`), bộ đệm `Float64Array` chống biến dạng số học, và hiển thị vùng nghỉ thị trường (Weekend Break).
- **Lightweight Charts 5 (`components/charts/trading-chart.tsx`):** Thư viện biểu đồ chuẩn phân tích kỹ thuật, phân tầng hiển thị đa lớp (Bands ➔ Sessions ➔ SMC Boxes & Fibs ➔ Zigzag Polylines ➔ Arrows) và cập nhật nến $O(1)$ qua SSE.

### 3.2. Thanh công cụ & Phím tắt nhanh
- **Ẩn/Hiện Bảng Giá:** Nút toggle ở góc trái thanh điều khiển Terminal cho phép mở/đóng thanh trượt `WatchlistSidebar` để tối đa hóa không gian biểu đồ.
- **Command Palette (`Ctrl+K` hoặc `Cmd+K`):** Mở hộp tìm kiếm nhanh để chuyển đổi tức thì cặp tiền (Forex, Vàng, Dầu, Chỉ số, Crypto) và khung thời gian (M1 đến MN1) mà không cần dùng chuột.
- **Đếm ngược nến (`CandleCountdownBadge`):** Hiển thị thời gian còn lại trước khi nến hiện tại đóng cửa, kèm cảnh báo nhấp nháy 10 giây cuối.

### 3.3. Presets Chỉ báo Kỹ thuật (`Indicator Presets`)
- **Clean:** Giao diện tối giản tuyệt đối, chỉ hiển thị nến giá và khối lượng giao dịch.
- **Trend:** Bật sẵn các đường EMA chính (21, 34, 89), các swing high/low cấu trúc và vùng cản **Pattern S/R**.
- **SMC (Smart Money Concepts):** Bật các thành phần dòng tiền thông minh gồm Fair Value Gap (FVG), Order Block (OB), Liquidity Sweeps (BSL/SSL), và Premium/Discount Zone kèm vùng tối ưu vào lệnh OTE (61.8% – 78.6%).

### 3.4. Fibonacci Auto Pivots
Khi kích hoạt tùy chọn **Fib** trong menu Overlays, hệ thống tự động suy diễn chu kỳ tính toán theo khung thời gian đang xem:
- Khung **M5 / M15:** Pivot tính theo khung thời gian **Ngày (Daily)**.
- Khung **M30 / H1 / H4:** Pivot tính theo khung thời gian **Tuần (Weekly)**.
- Khung **D1 / W1:** Pivot tính theo khung thời gian **Tháng (Monthly)**.

Biểu đồ tự động vẽ mức Pivot trung tâm (P màu cam), các ngưỡng kháng cự (R1, R2, R3 màu xanh) và hỗ trợ (S1, S2, S3 màu đỏ) cho từng chu kỳ lịch sử.

### 3.5. ADHD Performance HUD & Kỷ luật
Nằm ngay trên thanh công cụ biểu đồ, **ADHD Performance HUD** theo dõi nhịp độ giao dịch cá nhân:
- Hiển thị khoảng thời gian từ lệnh cuối cùng.
- Cảnh báo trạng thái vào lệnh dồn dập (Overtrading Alert).
- Nhắc nhở kiểm tra Checklist A+ 9 điểm trước khi nhấn nút vào lệnh.

---

## 4. Quản lý Danh sách Theo dõi (Watchlist)

1. **Xem nhanh tại Terminal:** Mở thanh trượt `WatchlistSidebar` bên trái bàn làm việc để theo dõi biến động giá, % thay đổi và xu hướng nến của các cặp tiền yêu thích.
2. **Quản lý chuyên sâu (`/?tab=watchlist`):**
   - Xem bảng giá H1 với đầy đủ spread, biên độ ngày và tín hiệu kỹ thuật.
   - Chọn **Edit** để thêm, bớt hoặc kéo thả thay đổi thứ tự ưu tiên các cặp tiền.
   - Nhấn **Save** để lưu cấu hình trực tiếp vào bảng `watchlist_items` trong cơ sở dữ liệu SQLite.
3. **Khôi phục cấu hình mặc định:**
   ```bash
   bun run db:clean
   ```

---

## 5. Thư Viện Cẩm Nang Giao Dịch Chuyên Sâu (Trading Playbooks 2026)

Thay vì các bài blog trực tuyến rời rạc, toàn bộ tri thức giao dịch cốt lõi của hệ thống được đóng gói thành các **Playbooks chuyên sâu năm 2026** lưu trữ tại `docs/trading-guide/`:

### 5.1. Cẩm nang Price Action 2026 (`price-action-playbook-2026.md`)
- 14 chương thực chiến: Cấu trúc nến, cấu trúc thị trường (BOS / CHoCH / MSS), vùng giá thanh khoản (FVG, Order Block, BSL/SSL).
- Bảng quy đổi Killzones New York theo giờ Việt Nam (UTC+7).
- 6 mô hình setup cốt lõi và 3 kỹ thuật kích hoạt lệnh (Aggressive, Confirmation, Limit Retest).
- Bảng số tính toán Stop Loss & Lot Size chuẩn cho XAUUSD.
- **Chương Kiên nhẫn Canh lệnh:** Checklist A+ 9 điểm và nguyên tắc nhịp độ giao dịch.

### 5.2. Bản đồ 4 Quỹ Prop Firm 2026 (`prop-firm-playbook-2026.md`)
- Bảng so sánh chi tiết 4 quỹ: Goat Funded Trader, FTMO, The 5%ers, E8 Markets.
- Quy tắc Drawdown: Static DD vs Trailing DD, cơ chế chốt mốc Balance/Equity lúc Daily Reset.
- Công thức quản trị rủi ro và sizing lệnh để không bao giờ vi phạm giới hạn ngày.

### 5.3. Cẩm nang Vest Markets 2026 (`vest-markets-guide-2026.md`)
- 15 chương + 3 phụ lục thực tế: Cơ chế Cross Margin, Đòn bẩy từng nhóm sản phẩm, Công thức tính phí Funding.
- Hai lộ trình Vest Capital: Đánh giá thử thách hoặc Instant Funding.
- Cơ chế Max Daily Loss reset lúc 20:00 ET và quy trình rút lợi nhuận 2 bước an toàn.

### 5.4. Đọc Offline qua Bản HTML Trực quan
Mỗi playbook đều có file HTML một-file tự chứa toàn bộ CSS và font nhúng offline:
- `docs/trading-guide/price-action-playbook-2026.html`
- `docs/trading-guide/prop-firm-playbook-2026.html`
- `docs/trading-guide/vest-markets-guide-2026.html`

Bạn có thể mở trực tiếp các file này bằng bất kỳ trình duyệt nào mà không cần kết nối internet hay khởi động server.
