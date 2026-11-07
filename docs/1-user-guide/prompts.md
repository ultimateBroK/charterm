# Thư viện Prompt & Hướng dẫn Hỏi Chat AI

Tài liệu tổng hợp công thức đặt câu hỏi, các mẫu prompt chuẩn cho từng tình huống phân tích Forex, quản trị vốn, kiểm soát tài khoản quỹ và đánh giá kế hoạch giao dịch với **17 AI Tools**.

---

## 1. Công thức 4 Mảnh (Đặt câu hỏi chuẩn)

Để trợ lý AI hiểu chính xác ngữ cảnh và kích hoạt đúng công cụ phân tích (Tool Calling), câu hỏi của trader nên chứa tối thiểu **4 mảnh thông tin cốt lõi**:

| Mảnh | Ý nghĩa | Ví dụ thực tế |
|:---|:---|:---|
| **1. Cặp tài sản (Symbol)** | Cặp tiền tệ, kim loại, dầu hoặc chỉ số | `XAUUSD` (Vàng), `EURUSD`, `GBPUSD`, `US30`, `BTCUSD`... |
| **2. Khung thời gian (Timeframe)** | Zoom camera phân tích kỹ thuật | `m5`, `m15`, `h1`, `h4`, `d1` |
| **3. Mục đích (Intent)** | Kiểu phân tích hoặc tác vụ mong muốn | SMC, Fib Auto Pivots, Top-Down TA, Risk Sizing, Evaluate Plan, Journal, Trade Memory |
| **4. Khoảng thời gian (Window)** | Phạm vi nến / ngày lấy dữ liệu | 24h tới, 7 ngày gần đây, tuần này, phiên London/NY hôm nay |

> [!TIP]
> **Ví dụ mẫu câu chuẩn:**  
> *"Phân tích **XAUUSD khung M15**, dữ liệu 7 ngày gần đây, kiểu **chiến lược SMC** (FVG, Order Block, OTE và Silver Bullet NY), gắn nhãn top-down `[H1]` `[M15]` `[M5]`."*

---

## 2. Thư viện Prompt Copy-Paste Theo Tình Huống (17 Tools)

### 2.1. Nhìn nhanh thị trường & Xu hướng (`analyze_forex`)
- `Overview XAUUSD H1 7 ngày gần đây, tóm tắt bias chính và các mốc EMA 21/34/89.`
- `EURUSD M15 hiện tại thế nào, tóm tắt nhanh giá nến đóng cửa gần nhất, ATR14 và vùng cản Pattern S/R.`
- `Phân tích kỹ thuật GBPUSD H1 14 ngày: bật các modules atr, pivot_fib, sr và vẽ nến trực quan.`

### 2.2. Phân tích SMC & Thời gian Phiên (`forex_smc`, `forex_session`, `forex_full`)
- `Full ICT XAUUSD M15: chạy song song SMC, Killzones New York và tin tức 24h tới.`
- `XAUUSD M5: Quét các vùng FVG, Order Block chưa khai thác và kiểm tra Silver Bullet NY AM hôm nay.`
- `GBPUSD H1 kèm HTF H4: phân tích thanh khoản BSL/SSL, vùng Premium/Discount và điểm đón OTE (61.8%–78.6%).`
- `Kiểm tra các phiên giao dịch hôm nay: Khi nào bắt đầu NY AM Killzone và NY PM Silver Bullet theo giờ Việt Nam?`

### 2.3. Quản trị Vốn & Tính Kích thước Vị thế (`calculate_position_size`)
- `Tính lot size XAUUSD: Vốn tài khoản MT5 là 10,000 USD, chấp nhận rủi ro 1.0%, Entry Buy tại 2650.50, Stop Loss tại 2642.00.`
- `Tôi muốn Sell EURUSD tại 1.0850, SL 1.0880 với tài khoản 50,000 USD quỹ FTMO, rủi ro 0.5%. Hãy tính khối lượng lot và giá trị mỗi pip?`

### 2.4. Đánh giá Kế hoạch Giao dịch (`evaluate_plan`, `show_plan`)
- `Đánh giá kế hoạch này trước khi vào lệnh: Buy XAUUSD M15 tại 2645 (vùng Bullish FVG), SL 2638, TP 2665. Tính tỷ lệ Risk:Reward và chấm điểm khả thi.`
- `Tôi định Sell GBPUSD H1 tại 1.3020 (retest Bearish Order Block), SL 1.3060, TP 1.2900. Đánh giá hợp lưu cấu trúc và các tin tức kinh tế có thể ảnh hưởng.`
- `Hiển thị kế hoạch phân tích Top-Down XAUUSD từ H4 đến M5 trước khi thực hiện các bước.`

### 2.5. Giám sát Rủi ro MT5 & Phân tích Hiệu suất (`get_risk_exposure`, `get_trade_analytics`)
- `Đo lường tổng mức độ rủi ro của toàn bộ các lệnh đang mở trên MT5 và kiểm tra tương quan danh mục.`
- `Tài khoản của tôi có nguy cơ chạm mức Daily Drawdown hôm nay không? Kiểm tra theo luật quỹ Goat Funded Trader.`
- `Thống kê hiệu suất giao dịch cá nhân tháng này: tỷ lệ Win rate, Profit factor, mức thua lỗ trung bình và phân bố lợi nhuận theo phiên.`

### 2.6. Nhật ký & Bộ nhớ Trải nghiệm AI (`export_trade_journal`, `trade_memory`)
- `Xuất nhật ký giao dịch tuần này ra định dạng bảng Markdown kèm các chỉ số PnL và R:R.`
- `Ghi nhớ bài học này vào bộ nhớ AI: Lệnh Buy XAUUSD ngày hôm nay bị SL vì vào lệnh trước tin CPI lúc 19:30, bài học là không bao giờ trade trong vòng 15 phút trước tin đỏ.`
- `Truy xuất các bài học giao dịch trước đây về pattern London Close Reversal của cặp GBPUSD.`

### 2.7. Lịch Kinh tế & Tin tức Thị trường (`economic_calendar`, `forex_web_analysis`)
- `Lịch kinh tế hôm nay: lọc các tin tức High Impact ảnh hưởng trực tiếp đến đồng USD (scope: upcoming_high).`
- `24h tới có bài phát biểu nào của Fed hoặc dữ liệu Non-Farm Payrolls không?`
- `Cào và phân tích tin tức chuyên gia mới nhất về Vàng từ các portal tài chính lớn.`

### 2.8. Tương quan & So sánh Cặp tiền (`forex_correlation`, `compare_forex`)
- `Tính ma trận tương quan Pearson giữa XAUUSD, EURUSD, GBPUSD, USDJPY khung H1 30 ngày gần đây.`
- `So sánh tương quan giá chuẩn hóa base 100 giữa EURUSD và GBPUSD trong 14 ngày qua để tìm kiếm phân kỳ SMT.`


### 2.9. Quét Đa Cặp Tiền & Workflow Tự Động (`batch_scan_workflow`)
- `Quét đồng thời XAUUSD, EURUSD, GBPUSD khung M15, lọc setup có Confluence Score >= 65 và kiểm tra điều kiện Killzone.`
- `Batch scan radar các cặp chính EURUSD, GBPUSD, USDJPY, AUDUSD khung H1, tìm các cơ hội giao dịch bứt phá hoặc pullback có R:R >= 2.0.`
- `Chạy batch scan XAUUSD trên 3 khung M5, M15, H1 để tìm điểm hội tụ đa khung thời gian trong phiên London.`
- `Quét toàn bộ danh sách 6 cặp tiền chính trong Watchlist khung M15, loại bỏ các cặp không có Killzone hợp lệ và trả về top 2 cơ hội A+ rõ nét nhất.`
---

## 3. Checklist Đọc Phản Hồi Từ AI

> [!IMPORTANT]
> **6 Tiêu chí kiểm tra trước khi ra quyết định giao dịch theo khuyến nghị của AI:**
1. **Gắn nhãn Đa khung thời gian:** Nhận định có đủ các mốc `[H1]` (Bias & HTF POI), `[M15]` (Internal Structure), `[M5]` (Confirmation Entry) không?
2. **Tỷ lệ Risk:Reward tối thiểu:** Kế hoạch có đạt tỷ lệ R:R $\ge$ 1:2 không? (Tuyệt đối không vào lệnh khi R:R < 1:1.5).
3. **Quản trị Rủi ro Quỹ:** Khối lượng lot đã được tính đúng theo % vốn (thường 0.5% – 1.0%) và không đe dọa hạn mức Max Daily Loss chưa?
4. **Khoảng thời gian & Tin tức:** Thời điểm vào lệnh có nằm trong khung giờ Killzone hoặc Silver Bullet không? Có bị trùng giờ ra tin tức High Impact đỏ không?
5. **Đồng bộ Thẻ Generative UI:** Các thông số điểm vào lệnh, SL, TP trong bài viết có khớp với các thẻ tương tác hiển thị trên màn hình không?
6. **Kỷ luật Bản thân:** Bạn đã kiểm tra Checklist A+ 9 điểm trên ADHD Performance HUD chưa?
