# Hướng dẫn sử dụng Research Desk

Tài liệu hướng dẫn thao tác trên toàn bộ hệ thống giao diện **Research Desk** dành cho người dùng / trader.

> [!CAUTION]
> **Lưu ý an toàn & Miễn trừ trách nhiệm:** Mọi phân tích và công cụ trong Research Desk chỉ mang tính **tham khảo, nghiên cứu và học tập**. Đây hoàn toàn không phải lời khuyên đầu tư tài chính.

---

## 1. Cấu trúc 5 Không Gian Cốt Lõi (Hubs)

Hệ thống được tổ chức thành 5 phân hệ (Hub) chuyên biệt, đáp ứng toàn diện chu trình làm việc của trader:

| Hub chính | Đường dẫn | Phân nhánh / Subtabs | Mô tả & Thành phần tích hợp |
|:---|:---|:---|:---|
| **Trading Terminal** | `/` | `/?symbol=...&tf=...`<br>`/?tab=overview`<br>`/?tab=watchlist` | **Bàn giao dịch hợp nhất:** Biểu đồ WebGL2 AuroraChart (single-pass label collision layer & flat badge primitives), Tùy biến chỉ báo (Clean / Trend / SMC), Fib Auto Pivots, Pattern S/R, Vela Bar Replay, Interactive Drawing Tools, Strategy Dock, Bảng giá Watchlist trượt (`Ctrl+K`), ADHD Performance HUD và Mobile Trading Cockpit drawer. |
| **Macro & Intelligence** | `/macro` | `/macro`<br>`/macro?tab=calendar`<br>`/macro?tab=correlation` | **Trung tâm tình báo vĩ mô:** Phiên giao dịch FX & ICT Killzones (New York DST-aware, Silver Bullet, Precision Macros, Đồng hồ kép UTC/UTC+7), Lịch kinh tế tài chính Forex Factory / FXEmpire (kèm hiển thị trạng thái stale cache fallback khi upstream gián đoạn), và Ma trận tương quan log-returns Pearson đa cặp tiền (2–6 symbol). |
| **Portfolio & Quant** | `/portfolio` | `/portfolio`<br>`/portfolio?tab=backtest`<br>`/portfolio?tab=shadow` | **Tài khoản & Phân tích định lượng:** 3 phân hệ chuyên sâu: Giám sát MT5 Live (Balance, Equity, Margin, Open Positions, History Trades, Prop Firm Reset Guard cho Goat/FTMO/The5ers/E8, Telegram Alerts), Nhật ký giao dịch & Backtest Lab (bộ lọc SMC tags, xuất Markdown/CSV, Trade Chart Review Dialog), và **Shadow Audit Dashboard (`/portfolio?tab=shadow`)** (Phát hiện 6 thiên kiến tâm lý định lượng: EarlyExit, Revenge, FOMO, Disposition, Anchoring, ProtectiveExit + dựng đường cong vốn giả định counterfactual). |
| **Price Action Playbook** | `/model-lab` | `/model-lab`<br>`/model-lab?tab=scorecard`<br>`/model-lab?tab=sizing`<br>`/model-lab?tab=audit` | **Phễu 8 Tầng Price Action Trực Tiếp:** Đánh giá cấu trúc đa khung (D1→H1, H4→M15, H1→M5), vùng POI/thanh khoản, giải phẫu nến, Killzone/tin tức, 6 setups, A+ Scorecard 9 điểm, Sizing & bảng rủi ro Anti-DCA, và kiểm toán 100 lệnh MAE/MFE trên XAUUSD, EURUSD, GBPUSD, USDJPY, BTCUSD. Đường dẫn `/playbook` tự động 308 redirect về đây. |
| **AI Copilot Workspace** | `/chat` | `/chat`<br>`/chat/$threadId` | **Trợ lý AI phân tích:** Không gian đối thoại toàn màn hình hoặc drawer trượt (`@assistant-ui/react`), hỗ trợ mô hình DeepSeek (kèm Thinking ON / `reasoningEffort: max`) hoặc LM Studio cục bộ, tích hợp 17 server tools, workflow PtcRunner và bộ nhớ `trade_memory`. |

> [!NOTE]
> **Bảng chuyển hướng vĩnh viễn (308 Permanent Redirects):**  
> Các đường dẫn URL cũ được điều hướng vĩnh viễn theo chuẩn HTTP 308 trong `src/routes/$.tsx` (và `src/routes/_desk.playbook.tsx`):
> - `/terminal`, `/analyze`, `/forecast`, `/overview`, `/watchlist`, `/knowledge`, `/blog`, `/academy` ➔ `/`
> - `/sessions` ➔ `/macro` · `/calendar` ➔ `/macro?tab=calendar` · `/correlation` ➔ `/macro?tab=correlation`
> - `/mt5` ➔ `/portfolio` · `/backtest`, `/journal` ➔ `/portfolio?tab=backtest`
> - `/playbook` ➔ `/model-lab` (giữ nguyên query string)

---

## 2. Thiết lập Giao diện & Môi trường

| Cài đặt | Tùy chọn | Mô tả chi tiết |
|:---|:---|:---|
| **Theme** | AMOLED Obsidian / Cool Paper | Giao diện tối AMOLED Obsidian (đen sâu với điểm nhấn mint/emerald) hoặc giao diện sáng Cool Paper dịu mắt. |
| **Thinking Mode** | Bật / Tắt | Mặc định **Bật** cho DeepSeek (`reasoningEffort: max`). Giúp mô hình suy luận đa bước trước khi ra quyết định kỹ thuật. |
| **AI Provider** | DeepSeek / LM Studio | Lựa chọn giữa DeepSeek Cloud API (`deepseek-chat`, `deepseek-reasoner`) hoặc LM Studio chạy local offline qua cổng OpenAI-compatible `http://127.0.0.1:1234/v1`. |
| **Data Source** | Multi-Tier / Gate / MT5 | Hệ thống mặc định chạy hạ tầng đa tầng (`MarketFeedHub`): tự động ưu tiên MT5 Local MCP (<5ms) ➔ Gate TradFi WebSocket ➔ Gate REST fallback. |
| **Top Bar Clock** | Dual Clock | Đồng hồ hiển thị thời gian thực song song: Giờ chuẩn quốc tế (**UTC**) và Giờ thị trường Việt Nam (**UTC+7**). |
| **PWA & Offline** | Tự động | Hỗ trợ cài đặt ứng dụng Web tiến bộ (PWA) trên macOS, Windows, iOS, Android với khả năng phục hồi dữ liệu khi ngắt kết nối. |

---

## 3. Thao tác trên Bàn Làm Việc Terminal (`/`)

Mặc định khi mở Terminal là cặp tài sản **XAUUSD · M15**.

### 3.1. Động cơ Biểu đồ Aurora Institutional (WebGL2 GPU Engine)
- **AuroraChart WebGL2 (`components/charts/aurora/`):** Động cơ đồ họa tổ chức kết xuất nến và volume bằng GPU instanced rendering siêu tốc, hỗ trợ hoạt họa nến mượt mà với suy giảm hàm mũ (`alpha = 1.0 - Math.exp(-k * dt)`), bộ đệm `Float64Array` chống biến dạng số học, lớp chống đè nhãn 1-lượt (`label-layer.ts`), flat badge primitives, hiển thị vùng nghỉ thị trường (Weekend Break) và tích hợp các lớp chỉ báo kỹ thuật/SMC.
- **Canvas 2D & SVG Fallback:** Tự động chuyển đổi sang chế độ kết xuất Canvas 2D khi không có WebGL2, đồng thời sử dụng `CandlestickChart` (`components/charts/candlestick-chart.tsx`) cho các thẻ biểu đồ nhúng nhẹ trong AI Copilot.
- **Mobile Trading Cockpit Drawer:** Trên màn hình di động, thanh điều khiển gom gọn vào ngăn kéo Cockpit giúp chuyển cặp tiền, xem session/tài khoản và thao tác nhanh mà không che mất biểu đồ.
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

### 3.6. Vela Bar Replay (Tua Lại Nến Lịch Sử Không Lookahead Bias)
Tính năng luyện đọc tape và rèn luyện kỹ năng đọc hành động giá trong quá khứ:
- **Kích hoạt:** Nhấn biểu tượng Replay trên thanh công cụ Terminal hoặc chọn mốc nến bắt đầu tua lại.
- **Nguyên tắc No-Lookahead:** Khi tua lại đến nến $T$, toàn bộ dữ liệu giá và các chỉ báo kỹ thuật sau $T$ bị ẩn hoàn toàn, loại bỏ 100% thiên kiến biết trước tương lai.
- **Thanh điều khiển ReplayToolbar:**
  - **Play / Pause:** Bắt đầu hoặc tạm dừng phát nến tự động.
  - **Step Forward:** Tiến từng nến một để phân tích kỹ lưỡng phản ứng giá tại vùng cản.
  - **Tốc độ:** Tùy chỉnh các mức tốc độ 0.5x, 1x, 2x, 5x, 10x.
  - **Scrubber Slider:** Kéo thanh trượt để nhảy nhanh đến vị trí mong muốn trong lịch sử.

### 3.7. Interactive Drawing Toolbar (Công Cụ Vẽ Tương Tác & Chế Độ Nam Châm)
Thanh công cụ vẽ trực quan nổi bên trái biểu đồ:
- **Chế độ Nam Châm (Magnet Mode):** Khi bật chế độ nam châm, con trỏ vẽ sẽ tự động bắt dính chính xác vào các mốc giá đỉnh (High), đáy (Low), giá mở (Open), hoặc giá đóng (Close) của cây nến gần nhất.
- **Các công cụ vẽ cốt lõi:**
  - **Trendline & Ray:** Kẻ đường xu hướng và tia bứt phá cấu trúc.
  - **Horizontal Line & Ray:** Đánh dấu mốc cản ngang quan trọng hoặc đỉnh/đáy phiên.
  - **FVG & Order Block Box:** Vẽ khối hộp đánh dấu vùng mất cân bằng thanh khoản hoặc vùng khối lệnh của phe mua/bán.
  - **Fib Retracement:** Kéo thước đo tỷ lệ hồi quy Fibonacci, tự động làm nổi bật vùng OTE (61.8% – 70.5% – 78.6%).
  - **Long / Short Position:** Đặt khung đo tỷ lệ R:R trực tiếp trên biểu đồ với các mốc Entry, SL và TP.

### 3.8. Zero-Obstruction Strategy Dock & Popover
Bảng điều khiển chiến lược thông minh được thiết kế không chiếm dụng không gian quan sát biểu đồ:
- **6 Setups Cốt Lõi:** Lựa chọn nhanh giữa `trend_pullback`, `breakout_retest`, `liquidity_sweep_reversal`, `range_fade`, `false_breakout`, và `smc_a_sequence`.
- **3 Execution Models:** Chọn phương thức vào lệnh: `confirmation` (chờ nến đóng), `retest` (chạm biên POI), hoặc `limit_ce` (limit tại 50% Consequent Encroachment).
- **Khảo sát Điểm A+ Scorecard:** Xem chi tiết 9 tiêu chí đánh giá setup và điểm tổng hợp (yêu cầu tối thiểu Grade A $\ge$ 7/9 và R:R $\ge$ 2.0 để kích hoạt).

### 3.9. Khay MT5 Positions & History Trades Dưới Đáy Biểu Đồ
Thanh khay kéo nạp linh hoạt đặt ở cạnh đáy Terminal:
- Cho phép kéo lên để theo dõi các lệnh đang chạy (Open Positions) kèm trạng thái PnL thời gian thực, hoặc lịch sử giao dịch (History Trades).
- Click đúp vào một lệnh bất kỳ để biểu đồ tự động cuộn đến vị trí vào lệnh, hiển thị trực quan các mốc Entry, SL, TP của lệnh đó.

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

---

## 6. Bảng Phân Tích Thiên Kiến Shadow Audit Dashboard (`/portfolio?tab=shadow`)

**Shadow Audit** là công cụ phân tích định lượng tâm lý giao dịch, giúp trader soi chiếu hành vi thực tế so với kế hoạch ban đầu:

### 6.1. Chế Độ Dữ Liệu
- **Live MT5 + Trade Journal:** Sử dụng toàn bộ dữ liệu lịch sử lệnh thật từ tài khoản MetaTrader 5 kết hợp với các ghi chú nhật ký giao dịch.
- **Demo Mode:** Bật chế độ dữ liệu mẫu khi muốn tham quan và làm quen với cách tính toán các chỉ số tâm lý.

### 6.2. Phát Hiện 6 Thiên Kiến Tâm Lý Tự Động
Hệ thống tự động phát hiện và định lượng 6 lỗi tâm lý điển hình:
1. **EarlyExit (Chốt non):** Đóng lệnh trước khi giá chạm mục tiêu Take Profit do tâm lý lo sợ thị trường quay đầu, làm giảm sút tỷ lệ R:R kỳ vọng.
2. **Revenge Trading (Giao dịch trả thù):** Vào lệnh tiếp theo trong vòng dưới 15 phút sau một lệnh thua với khối lượng tăng vọt.
3. **FOMO (Sợ bỏ lỡ cơ hội):** Đuổi lệnh khi giá đã bứt phá xa khỏi vùng cân bằng POI / FVG hợp lệ.
4. **Disposition Effect (Gồng lỗ buông xuôi):** Giữ lệnh âm quá lâu hoặc nới rộng Stop Loss, trong khi chốt lời vội vàng các lệnh xanh.
5. **Anchoring (Neo giá):** Bị cố định tâm lý vào một mức giá trong quá khứ dù cấu trúc thị trường đã đảo chiều rõ rệt.
6. **ProtectiveExit (Dời hòa vốn quá sớm):** Kéo Stop Loss về Breakeven quá sớm khiến lệnh bị quét dính trước khi chạm TP.

### 6.3. Đường Cong Vốn Đối Chứng (Counterfactual Equity Curve)
- Biểu đồ hiển thị song song hai đường cong vốn:
  - **Actual Equity:** Đường cong vốn thực tế dựa trên các lệnh đã đóng.
  - **Counterfactual Equity:** Đường cong vốn giả định nếu trader tuân thủ 100% kế hoạch giao dịch (giữ nguyên SL/TP gốc, không chốt non, không revenge trade).
- **Counterfactual Delta ($\Delta_{\text{counterfactual}}$):** Đo lường trực tiếp số tiền hoặc số pip bị thất thoát do vi phạm kỷ luật.

### 6.4. Hộp Thoại Soi Chiếu Lệnh Vi Phạm (`ShadowTradeInspectionDialog`)
- Nhấn vào bất kỳ lệnh nào trong danh sách vi phạm để mở hộp thoại phân tích chi tiết:
  - Hiển thị biểu đồ nến tại thời điểm vào/đóng lệnh.
  - So sánh điểm thoát lệnh thực tế vs. điểm thoát lệnh lý tưởng theo kế hoạch.
  - Ghi nhận bài học kinh nghiệm và đồng bộ vào bộ nhớ AI (`trade_memories`).
