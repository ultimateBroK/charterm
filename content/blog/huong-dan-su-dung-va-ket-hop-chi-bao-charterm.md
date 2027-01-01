---
themeColor: "emerald"
topicLabel: "Chỉ báo & Chiến lược Hợp lưu"
readTime: "20 phút đọc"
sections:
  - id: "nguyen-ly-hop-luu-truc-giao"
    label: "Nguyên lý Hợp lưu Trực giao: Tại sao 90% trader dùng chỉ báo vẫn thua?"
    icon: "LayersIcon"
    cat: "Tư duy nền tảng"
  - id: "ban-do-9-chi-bao-charterm"
    label: "Cách hoạt động của 9 chỉ báo trong Charterm theo 4 lớp"
    icon: "CompassIcon"
    cat: "Chi tiết công cụ"
  - id: "sau-preset-va-cach-chon-che-do"
    label: "6 Preset biểu đồ & nghệ thuật đổi kính lọc theo từng bước phân tích"
    icon: "SlidersIcon"
    cat: "Cấu hình biểu đồ"
  - id: "minh-hoa-thuc-chien-tren-bieu-do"
    label: "Minh họa tương tác: Đọc một kèo XAU/USD M15 từ nến trơn đến Entry 3.0R"
    icon: "CandlestickIcon"
    cat: "Minh họa tương tác"
  - id: "ba-combo-kiem-tien-thuc-chien"
    label: "3 Bộ Combo kết hợp chỉ báo kiếm tiền bền vững (Kèm điều kiện bỏ qua)"
    icon: "TargetIcon"
    cat: "3 Bộ Combo Kiếm Tiền"
  - id: "toan-hoc-kiem-tien-va-quan-tri-von"
    label: "Toán học kiếm tiền: Expectancy, Position Sizing và kỷ luật Set & Forget"
    icon: "CalculatorIcon"
    cat: "Toán học & Quản trị vốn"
  - id: "bo-cham-diem-hop-luu-tuong-tac"
    label: "Phòng thực hành: Bộ chấm điểm Hợp lưu A+ (Thang 9 điểm)"
    icon: "CheckCircle2Icon"
    cat: "Phòng thực hành A+"
  - id: "nam-cai-bay-chet-nguoi-va-quy-trinh-ngay"
    label: "5 lỗi hay gặp khi ghép chỉ báo và quy trình 15 phút trước phiên"
    icon: "ShieldAlertIcon"
    cat: "Kỷ luật thực chiến"
---

```epigraph kicker="Charterm Indicator Guide, Pure Price Action & Confluence Engineering" icon="CompassIcon" themeColor="emerald" author="Charterm Strategy Desk, Tài liệu thực hành hệ thống 9 chỉ báo" date="Cập nhật Tháng 12, 2026"
Chỉ báo không đoán trước được tương lai. Giá trị thật của một bộ chỉ báo gọn là nén bốn câu hỏi phức tạp thành một quyết định có kỷ luật trong chưa đầy ba mươi giây: thị trường đang nghiêng về đâu, giá đang đắt hay rẻ, thanh khoản nằm ở đâu và đây có phải giờ tiền lớn làm việc hay không.
```

<!-- section: id="nguyen-ly-hop-luu-truc-giao" icon="LayersIcon" subtitle="Vấn đề thường không nằm ở công thức toán học của chỉ báo, mà ở việc ghép 3–4 công cụ cùng đo một biến quá khứ rồi tưởng mình có xác suất thắng cao." -->
## Nguyên lý Hợp lưu Trực giao: Tại sao 90% trader dùng chỉ báo vẫn thua?

Hầu hết người mới đánh Forex, Vàng hay Crypto đều trải qua cùng một vòng lặp. Ban đầu bạn nhìn biểu đồ trơn và liên tục bị quét Stop Loss. Sau đó bạn thêm RSI, MACD, Bollinger Bands rồi Stochastic. Cuối cùng màn hình phủ kín đường màu đến mức khó nhìn thấy thân nến, nhưng tài khoản vẫn lỗ đều.

Lý do không phải vì chỉ báo vô dụng. Vấn đề là nhiều chỉ báo đang đo cùng một thứ, vi phạm nguyên tắc quan trọng nhất khi ghép công cụ: **Hợp lưu Trực giao (Orthogonal Confluence)**.

```keyfacts
[
  {
    "value": "9 chỉ báo",
    "label": "Hệ thống hiển thị trực quan trên Charterm chia thành 4 lớp trực giao không trùng lặp"
  },
  {
    "value": "4 lớp lọc",
    "label": "Xu hướng (Bias) × Vị trí (Location) × Dòng tiền (Execution) × Thời điểm (Timing)"
  },
  {
    "value": "6 Presets",
    "label": "Từ Quét Xu Hướng, 3 Combo trực giao, Cổng A+ Hợp Lưu tới Nến Trơn (đã loại bỏ preset đơn lẻ & Full gây nhiễu)"
  },
  {
    "value": ">= 7 / 9",
    "label": "Ngưỡng điểm A+ Scorecard tối thiểu trước khi bấm lệnh (Auto Engine yêu cầu >= 8/9)"
  },
  {
    "value": "R:R >= 2.0",
    "label": "Tỷ lệ Lợi nhuận / Rủi ro tối thiểu với mức rủi ro chuẩn quỹ 0,25% – 0,50% vốn mỗi lệnh"
  }
]
```

Trong thống kê, việc ghép nhiều công cụ đo cùng một biến được gọi là **bẫy đa cộng tuyến (Multicollinearity Trap)**. RSI, Stochastic và MACD đều tính từ chuỗi giá đóng cửa quá khứ. Khi một nến tăng mạnh xuất hiện, cả ba cùng báo quá mua hoặc phân kỳ một lúc. Bạn tưởng có ba bằng chứng độc lập, nhưng thực chất chỉ là **một tín hiệu trễ lặp lại ba lần**.

Vì vậy Charterm áp dụng **Pure Price Action (Gate 6)**: bỏ các chỉ báo dao động trễ khỏi hệ thống chấm điểm tín hiệu và chia 9 công cụ hiển thị thành **4 lớp trực giao (4 Orthogonal Lenses)**. Mỗi lớp trả lời một câu hỏi riêng, không chồng chéo với ba lớp kia.

```image src="/images/blog/huong-dan-su-dung-va-ket-hop-chi-bao-charterm/bon-lop-hop-luu-truc-giao.jpg" alt="Minh họa kiến trúc 4 thấu kính hợp lưu trực giao: Xu hướng, Vị trí, Dòng tiền và Thời điểm hội tụ vào một điểm vào lệnh" caption="Bốn thấu kính trực giao: Xu hướng (Bias) × Vị trí (Location) × Dòng tiền (Execution) × Thời điểm (Timing) hội tụ thành một vùng Entry duy nhất."
```

```pillars
[
  {
    "pillarNumber": 1,
    "title": "Lớp 1, Xu hướng (Bias): Đánh chiều nào?",
    "badgeColor": "emerald",
    "body": "Trả lời câu hỏi về hướng dòng chảy chính trên các khung thời gian lớn bằng **MTF Dashboard** và **EMA 89**. Lớp này không dùng để bấm lệnh ngay, mà để loại bỏ 70% kèo bắt đáy/bắt đỉnh ngược sóng lớn."
  },
  {
    "pillarNumber": 2,
    "title": "Lớp 2, Vị trí (Location): Đánh ở giá nào?",
    "badgeColor": "blue",
    "body": "Trả lời câu hỏi giá đang đắt hay rẻ bằng **HTF Key Levels** (PDH/PDL, PWH/PWL), **Anchored VWAP ±1.5σ** và **Fibonacci Pivot MTF**. Lệnh chỉ có lợi thế toán học khi xuất phát tại ranh giới giá trị, không phải giữa đường."
  },
  {
    "pillarNumber": 3,
    "title": "Lớp 3, Dòng tiền (Execution): Bẫy ở đâu?",
    "badgeColor": "amber",
    "body": "Đọc dấu chân dòng tiền lớn qua **SMC Order Blocks / Breaker Blocks (50% MT)** và **Liquidity Sweeps**. Đây là lớp quyết định vị trí chính xác để đặt Entry và giấu Stop Loss khỏi các cú quét thanh khoản."
  },
  {
    "pillarNumber": 4,
    "title": "Lớp 4, Thời điểm (Timing): Bấm nút lúc nào?",
    "badgeColor": "indigo",
    "body": "Khoanh vùng giờ vàng thanh khoản qua **ICT Killzones** (London, NY AM, NY PM) và cảnh báo khoảng nghỉ **Market Breaks (>= 12 giờ)** để không lãng phí đạn vào giờ thị trường đi ngang chết."
  }
]
```

```widget id="IndicatorLayerMatrixChart"
```

```callout variant="info" title="Nguyên tắc vàng của Hợp lưu Trực giao" icon="CheckCircle2Icon"
Hiệu quả của bộ chỉ báo đi theo đường cong chữ U ngược: **1 chỉ báo đơn** thiếu bối cảnh, **3 chỉ báo trùng lớp** tạo ảo giác tự tin, còn **bật cả 9 chỉ báo** gây tê liệt quyết định. Điểm ngọt lợi nhuận nằm ở việc chọn **1 đại diện ở mỗi lớp (tổng 3–4 lớp trực giao)**.
```

<!-- section: id="ban-do-9-chi-bao-charterm" icon="CompassIcon" subtitle="Hiểu cách từng công cụ trên Terminal tính toán, từ mốc reset 05:00 giờ Việt Nam đến độ dài swing thích ứng và cảnh báo SL Exposure." -->
## Cách hoạt động của 9 chỉ báo trong Charterm theo 4 lớp

Khác với thư viện chỉ báo mặc định chỉ vẽ công thức cứng lên đồ thị, bộ công cụ của Charterm neo theo cấu trúc phiên giao dịch thực tế và múi giờ Việt Nam (UTC+7). Bảng dưới đây tóm tắt cách tính, cách đọc và lỗi hay gặp của từng chỉ báo.

| Chỉ báo | Lớp | Cơ chế tính | Cách dùng kiếm tiền | Sai lầm cần tránh |
| --- | --- | --- | --- | --- |
| EMA 89 (Display-Only Filter) | Lớp 1, Xu hướng (Bias) | Đường trung bình hàm mũ chu kỳ 89 đóng vai trò thước đo cân bằng động trên khung đang xem. Tách biệt hoàn toàn khỏi chấm điểm tự động (Gate 1). | Nhìn trong 1 giây xem giá đang nằm trên (ưu tiên BUY) hay dưới (ưu tiên SELL) vùng cân bằng động và đo độ giãn của giá. | Giao cắt giá-EMA không phải tín hiệu vào lệnh; khi giá đi ngang quấn quanh EMA 89 phải chuyển sang đánh biên. |
| MTF Confluence Dashboard | Lớp 1, Xu hướng (Bias) | Tổng hợp trạng thái xu hướng đa khung (D1 / H4 / H1 / M15 / M5) bằng thuật toán Twin Trend Volatility, trả về % đồng thuận và cờ hasConflict. | Kiểm tra đồng thuận đa khung >= 75% trước khi mở lệnh thuận xu hướng; tránh bắt dao rơi khi H4/H1 ngược chiều M15. | Cố tìm lệnh breakout khi bảng MTF báo hasConflict (xung đột khung lớn và khung nhỏ). |
| HTF Key Levels (PDH/PDL, 2D, PWH/PWL) | Lớp 2, Vị trí (Location) | Tự động neo đỉnh/đáy ngày hôm trước (PDH/PDL), 2 ngày (2D H/L) và tuần trước (PWH/PWL) theo ranh giới ngày 05:00 sáng giờ VN (UTC+7). | Xác định vùng nam châm thanh khoản nơi các tổ chức lớn kích hoạt lệnh dừng lỗ hoặc chốt lời theo ngày/tuần. | Đặt Take Profit vượt quá PDH/PDL hoặc đặt Stop Loss ngay sát mép PDH/PDL khiến lệnh bị quét trước khi chạy đúng hướng. |
| Anchored VWAP ±1.5σ | Lớp 2, Vị trí (Location) | Tính giá trung bình gia quyền theo khối lượng từ đầu phiên ngày (05:00 VN) hoặc đầu tuần, kèm dải biên độ lệch chuẩn ±1,5 SD. | Đo giá trị hợp lý (Fair Value) trong ngày. Khi xu hướng mạnh, giá hồi về đường VWAP trung tâm là điểm tiếp diễn đẹp; khi biên độ hẹp, chạm ±1,5σ dễ đảo chiều về VWAP. | Dùng VWAP Daily trên khung D1/W1 hoặc mua đuổi khi giá đã giãn ra ngoài dải +1,5σ. |
| Fibonacci Pivot Points MTF | Lớp 2, Vị trí (Location) | Tự động tính trục xoay P và các mốc R1–R5 / S1–S5 theo tỷ lệ Fibonacci (0,382, 0,618, 1,000) với Auto Anchor: <=M15 dùng Daily, H1–H4 dùng Weekly, D1 dùng Monthly. | Đặt mục tiêu chốt lời định lượng (TP1 tại R1/S1, TP2 tại R2/S2) và tìm điểm hợp lưu giá khi P hoặc S1/R1 trùng với Order Block. | Chặn tàu tại R1/S1 ngược xu hướng khi xung lực phá vỡ (Displacement) vừa xuyên thẳng qua trục Pivot P. |
| SMC Order Blocks & Breaker Blocks | Lớp 3, Dòng tiền (Execution) | Xác định vùng cung/cầu tổ chức (+OB/-OB) và khối đảo chiều (+BB/-BB) kèm đường 50% Mean Threshold (MT), lọc nhiễu theo ATR và độ dài swing thích ứng (M1–M15: 3, M30–H1: 4, >=H4: 5). | Thu hẹp vùng vào lệnh từ hàng chục pip xuống dải 50% MT của khối OB/BB chưa bị khai thác (fresh, có Displacement + FVG). | Vào lệnh ở mọi OB kể cả khối đã bị giá chạm nhiều lần (mitigated) hoặc không có phá vỡ cấu trúc đi kèm. |
| Liquidity Sweeps & SL Exposure | Lớp 3, Dòng tiền (Execution) | Theo dõi các bể thanh khoản EQH/EQL, Swing H/L, Asia H/L và PDH/PDL theo 4 trạng thái (unswept, sweeping_live, swept, broken) và 2 kiểu quét (wick_1bar, reclaim_2bar), đồng thời cảnh báo vị thế có SL đặt quá gần bể thanh khoản. | Chỉ kích hoạt lệnh đảo chiều sau khi thấy tín hiệu quét thanh khoản rõ ràng (swept) và kiểm tra SL không nằm trong vùng tử thần. | Đoán đỉnh đáy trước khi cú quét thanh khoản xảy ra, hoặc kéo SL lên ngay dưới EQL/EQH gần nhất. |
| ICT Killzones (4 Cửa sổ Phiên) | Lớp 4, Thời điểm (Timing) | Đóng khung 4 phiên thanh khoản theo giờ New York (tự động bù DST): Asia (20:00–00:00 NY), London (02:00–05:00 NY), NY AM (08:30–11:00 NY), NY PM (13:30–16:00 NY). | Tập trung giao dịch vào phiên London (14:00–17:00 VN mùa đông / 13:00–16:00 VN mùa hè) và NY AM (20:30–23:00 VN / 19:30–22:00 VN); dùng đỉnh/đáy phiên Á làm bẫy thanh khoản. | Mở lệnh breakout vào giờ trưa chuyển giao hoặc cuối phiên NY khi thanh khoản cạn, spread giãn và nến đi ngang giả. |
| Market Breaks (Phiên nghỉ >= 12 giờ) | Lớp 4, Thời điểm (Timing) | Đánh dấu ranh giới các khoảng nghỉ thị trường kéo dài tối thiểu 12 giờ (cuối tuần, ngày lễ thanh khoản thấp). | Nhắc trader không kéo nhầm vùng Order Block/FVG xuyên qua khoảng trống cuối tuần (Weekend Gap) và chờ giá ổn định cấu trúc phiên mới. | Giữ lệnh qua cuối tuần hoặc tính biên độ ATR/VWAP bị nhiễu ngay nến mở cửa đầu tuần. |

### 2.1 Hai chi tiết kỹ thuật làm nên lợi thế của Charterm

```widget id="IndicatorFourLayersGrid"
```

<!-- section: id="sau-preset-va-cach-chon-che-do" icon="SlidersIcon" subtitle="Trader chuyên nghiệp không nhìn một màn hình duy nhất suốt cả ngày, mà chuyển Preset theo trình tự từ trên xuống dưới (Top-Down) để giữ biểu đồ luôn sạch sẽ." -->
## 6 Preset biểu đồ & nghệ thuật đổi kính lọc theo từng bước phân tích

Charterm tinh gọn bộ công cụ thành **6 Preset cấu hình nhanh** bám sát nguyên lý Hợp lưu Trực giao, loại bỏ các preset đơn lẻ (`vwap`, `pivots`, `key_levels`, `smc_blocks`) và chế độ quá tải `full` để tránh bẫy đa cộng tuyến lẫn tê liệt thị giác. Thay vì tự tay bật tắt từng chỉ báo mỗi lần đổi khung, hãy xem mỗi Preset là một chiếc kính lọc chuyên dụng cho một giai đoạn ra quyết định:

| Preset | Chỉ báo kích hoạt | Giai đoạn sử dụng | Mục đích thực chiến |
| --- | --- | --- | --- |
| Quét Xu Hướng | MTF Dashboard, EMA 89, Breaks | Bước 1, Xác định Bias chính (H4/H1) | Lọc nhanh cặp tiền hoặc vàng đang có xu hướng đồng thuận >= 75% hay đang xung đột đa khung. |
| Combo 1, Thuận Sóng (Mặc định) | MTF, EMA 89, VWAP ±1.5σ, OB/BB, Killzones, Breaks | Bước 2–3, Đủ 4 lớp đánh thuận xu hướng | Canh giá hồi về hợp lưu Anchored VWAP và 50% Mean Threshold của Order Block ngay trong phiên London/NY. |
| Combo 2, Săn Sweep | HTF Levels, OB/BB, Liquidity Sweeps, Killzones, Breaks | Bước 2–3, Đảo chiều quét thanh khoản | Săn cú quét PDH/PDL hoặc đỉnh/đáy phiên Á rồi vào lại tại 50% Breaker Block trong 60 phút đầu phiên. |
| Combo 3, Biên VWAP | MTF, VWAP ±1.5σ, Fib Pivots, Liquidity Sweeps, Breaks | Bước 2–3, Khắc chế thị trường đi ngang | Khi MTF báo hasConflict = true, đánh hồi quy về trục Pivot P / VWAP khi giá rướn chạm ±1,5σ & R2/S2. |
| Cổng A+ Hợp Lưu | MTF, EMA 89, HTF, Pivots, OB/BB, Liq, KZ, Breaks | Bước 4, Pre-Trade Gate (30 giây trước khi bấm lệnh) | Bật nhanh trên khung vào lệnh để chấm đủ >= 7/9 điểm A+ và kiểm tra SL Exposure, sau đó thu gọn lại. |
| Nến Trơn (Clean) | Tất cả TẮT (0/9) | Bước 0 & Bước 5, Cấu trúc thô & Set & Forget | Đọc cấu trúc nến sạch đầu giờ và giữ biểu đồ trống sau khi đã đặt cứng SL/TP để chống cắt lãi non. |

```quote context="Quy tắc chuyển kính lọc 4 nhịp (Bias → Combo → Gate A+ → Set & Forget)"
Bắt đầu ngày mới trên H4/H1 bằng trend_mtf để chốt hướng đánh. Hạ xuống M15/M5 với đúng 1 Combo hợp bối cảnh (trend_pullback khi thuận sóng, sweep_reversal khi săn quét thanh khoản hoặc range_reversion khi đi ngang). Trước khi bấm lệnh, bật nhanh smc_pro 30 giây chấm đủ 7/9 điểm A+ rồi chuyển về clean giữ kỷ luật Set & Forget.
```

<!-- section: id="minh-hoa-thuc-chien-tren-bieu-do" icon="CandlestickIcon" subtitle="Hãy thử tự tay tắt tất cả lớp phủ trên biểu đồ bên dưới rồi bật lại từng lớp một để hiểu ngay vì sao hợp lưu làm SL ngắn lại và TP xa hơn." -->
## Minh họa tương tác: Đọc một kèo XAU/USD M15 từ nến trơn đến Entry 3.0R

Xét một kịch bản thực chiến điển hình trên **Vàng (XAU/USD) khung M15** trong phiên London đến đầu phiên Mỹ. Trước giờ mở cửa London, bảng **MTF Dashboard** ghi nhận đồng thuận tăng **75%** (D1/H4/M15 tăng) và giá nằm trên **EMA 89**. Thay vì mua đuổi ngay lúc mở cửa, chúng ta đặt từng lớp chỉ báo lên biểu đồ để bóc tách điểm vào tối ưu:

```widget id="IndicatorConfluenceSetupChart"
```

### 4.1 Đọc từng lớp trên kèo XAU/USD 2638.50 → 2662.50

```widget id="IndicatorPresetsGrid"
```

```mermaid title="Sơ đồ phễu ra quyết định 6 bước từ MTF Dashboard đến Set & Forget" description="Luồng lọc tuần tự giúp loại bỏ các kèo yếu trước khi bạn phải tính đến khối lượng vào lệnh."
flowchart TD
    A["1. Nến Trơn & MTF Dashboard (H4/H1)"] --> B{"Đồng thuận >= 75% hay Xung đột?"}
    B -- "Thuận xu hướng (>= 75%)" --> C["2. Bật Key Levels + VWAP: Đánh dấu PDH/PDL & Giá trị hợp lý"]
    B -- "Xung đột (hasConflict = true)" --> D["2b. Hạ volume 50% hoặc chuyển sang VWAP ±1.5σ / Pivot Mean-Reversion"]
    C --> E["3. Chờ ICT Killzone (London hoặc NY AM)"]
    D --> E
    E --> F{"4. Đã có Sweep thanh khoản hoặc Pullback về +OB/-OB 50% MT?"}
    F -- "Chưa quét / Chưa chạm POI" --> G["Đứng ngoài, không FOMO giữa đường"]
    F -- "Đã Sweep / Chạm POI + Displacement" --> H["5. Chấm điểm A+ (>= 7/9) & Kiểm tra SL Exposure"]
    H --> I{"R:R >= 2.0:1 & Risk <= 0.5%?"}
    I -- "Đạt chuẩn" --> J["6. Đặt Limit/Market + Cứng SL/TP → Set & Forget"]
    I -- "Không đạt" --> G
```

<!-- section: id="ba-combo-kiem-tien-thuc-chien" icon="TargetIcon" subtitle="Bạn không cần 20 chiến lược cho 20 trạng thái thị trường. Chỉ cần nắm thuần thục đúng 3 bộ kết hợp dưới đây để phủ trọn cả thị trường có xu hướng, đảo chiều quét thanh khoản và đi ngang." -->
## 3 Bộ Combo kết hợp chỉ báo kiếm tiền bền vững (Kèm điều kiện bỏ qua)

Mỗi bộ combo đều theo đúng 4 lớp trực giao, đi cùng 3 cách khớp lệnh của Charterm (`limit_ce`, `retest`, `confirmation`) và ghi rõ khi nào nên **bỏ qua** để tránh những ngày cấu trúc nhiễu.

```pillars
[
  {
    "pillarNumber": 1,
    "title": "",
    "badgeColor": "blue",
    "body": ""
  },
  {
    "pillarNumber": 2,
    "title": "",
    "badgeColor": "blue",
    "body": ""
  },
  {
    "pillarNumber": 3,
    "title": "",
    "badgeColor": "blue",
    "body": ""
  }
]
```

<!-- section: id="toan-hoc-kiem-tien-va-quan-tri-von" icon="CalculatorIcon" subtitle="Chỉ báo chỉ tạo ra xác suất; tỷ lệ R:R và quy tắc quản trị vốn mới là thứ chuyển hóa xác suất đó thành tiền rút về tài khoản." -->
## Toán học kiếm tiền: Expectancy, Position Sizing và kỷ luật Set & Forget

Rất nhiều trader học thuộc lòng mọi mô hình Order Block hay VWAP nhưng tài khoản vẫn giậm chân tại chỗ. Nguyên nhân nằm ở hai phương trình toán học cơ bản nhất của giao dịch định lượng: **Kỳ vọng toán học (Expectancy)** và **Định cỡ vị thế (Position Sizing)**.

```math title="1. Kỳ vọng toán học trên mỗi 1R rủi ro (Expectancy)" description="W là tỷ lệ thắng (Win Rate), R_avg là tỷ lệ Lợi nhuận / Rủi ro trung bình của lệnh thắng. Hệ thống chỉ kiếm được tiền dài hạn khi E > 0."
E = W \cdot R_{\text{avg}} - (1 - W) \cdot 1
```

```math title="2. Công thức tính Lot chuẩn cố định % rủi ro" description="Dù SL của kèo M15 rộng $8 hay $15 trên Vàng, số tiền mất khi chạm SL luôn cố định ở mức r% = 0,25% – 0,50% vốn."
\text{Lot} = \frac{\text{Equity} \times r\%}{\text{SL}_{\text{pts}} \times \text{PointValue}}
```

Thay số trực tiếp vào công thức sẽ thấy ngay lý do: với **R:R = 1:2,5**, bạn chỉ cần thắng **35%** số lệnh là đã có kỳ vọng dương `E = 0,35 × 2,5 - 0,65 = +0,225R/lệnh`. Nhưng nếu bạn vào đúng kèo 4 lớp hợp lưu (Win Rate 43%) rồi run tay cắt non ở **R:R = 1:1,1**, kỳ vọng tụt ngay về âm `E = 0,43 × 1,1 - 0,57 = -0,097R/lệnh`.

```widget id="IndicatorExpectancyCurveChart"
```

| Kịch bản thực thi | Win Rate | R:R thực tế | Kỳ vọng / lệnh | Sau 60 lệnh (0,5%/R) | Kết luận |
| --- | --- | --- | --- | --- | --- |
| 1 chỉ báo đơn (RSI hoặc EMA cắt) | 31% | 1:1,5 | -0,23R / lệnh | -13,5R (-6,75%) | Kỳ vọng âm: càng đánh nhiều càng bào tài khoản |
| 3 chỉ báo trùng lớp (RSI + Stoch + MACD) | 33% | 1:1,6 | -0,14R / lệnh | -8,5R (-4,25%) | Ảo giác xác nhận: vào trễ, SL rộng, TP hẹp |
| 4 lớp hợp lưu nhưng cắt non bằng tay | 43% | 1:1,1 | -0,10R / lệnh | -5,8R (-2,90%) | Lấy mất toàn bộ phần thưởng R:R của hệ thống tốt |
| 4 lớp trực giao + Set & Forget (>= 7/9 điểm) | 43% | 1:2,5 | +0,51R / lệnh | +30,3R (+15,15%) | Đậu Phase 1 (+8%) quanh lệnh #32, rút thưởng bền vững |

```callout variant="warning" title="Bài học từ kiểm toán 111 lệnh MT5 thực tế" icon="ScaleIcon"
Dữ liệu kiểm toán nhật ký MT5 thực chiến trên Charterm cho thấy cùng một hệ thống điểm vào lệnh hoàn toàn có thể vượt mốc quỹ +8% ngay tại lệnh thứ 74 nếu giữ nguyên SL/TP (Shadow Equity), nhưng lại bị ghìm chân ở nửa đường chỉ vì **10 lần đóng tay sớm (-$1.036,04)** và **9 ngày overtrading trên 5 lệnh/ngày (-$685,79)**. Chỉ báo giỏi đến đâu cũng vô nghĩa nếu bạn không khóa trần 1–3 lệnh/ngày và giữ kỷ luật Set & Forget.
```

<!-- section: id="bo-cham-diem-hop-luu-tuong-tac" icon="CheckCircle2Icon" subtitle="Trước khi bấm nút mở lệnh trên Terminal, hãy tích thử các điều kiện mà biểu đồ hiện tại đang có để biết thiết lập đó xứng đáng đi 0,5% vốn hay nên đứng ngoài." -->
## Phòng thực hành: Bộ chấm điểm Hợp lưu A+ (Thang 9 điểm)

Hệ thống chấm điểm tự động của Charterm sử dụng chuẩn **A+ Scorecard 9 điểm**: từ **7/9** là đạt hạng A để cân nhắc giao dịch thủ công có xác nhận, còn từ **8/9** trở lên (`MIN_EXECUTABLE_SCORE = 8`) mới đạt chuẩn thực thi tự động hạng A+. Hãy thử bấm chọn từng tiêu chí bên dưới để quan sát cách phân hạng và định cỡ rủi ro thay đổi theo mức độ hợp lưu:

```widget id="ConfluenceScorecardLab"
```

<!-- section: id="nam-cai-bay-chet-nguoi-va-quy-trinh-ngay" icon="ShieldAlertIcon" subtitle="Biết cách bật chỉ báo chỉ chiếm 30% thành công; 70% còn lại là biết lúc nào nên tắt bớt, giữ tay khỏi nút chuột và đóng máy đúng giờ." -->
## 5 lỗi hay gặp khi ghép chỉ báo và quy trình 15 phút trước phiên

### 8.1 5 thói quen khiến trader đủ công cụ vẫn lỗ

```pillars
[
  {
    "pillarNumber": 1,
    "title": "Bật chế độ Full 9 chỉ báo rồi đứng hình vì xung đột",
    "badgeColor": "blue",
    "body": "Khi màn hình phủ kín đường VWAP, Pivot R1–R5, EMA 89, hàng loạt hộp OB và nhãn Killzone, bất kỳ vùng giá nào cũng có một đường nằm gần đó. Hệ quả là bạn luôn tìm thấy lý do để sợ hãi, bỏ lỡ kèo chuẩn hoặc vào lệnh khi xung lực đã kết thúc. Quy tắc: chỉ dùng tối đa 1 preset theo từng bước."
  },
  {
    "pillarNumber": 2,
    "title": "Nhân bản cùng một lớp thông tin (Ảo giác đa cộng tuyến)",
    "badgeColor": "blue",
    "body": "Đặt 3 chỉ báo dao động động lượng (như RSI, Stochastic, MACD) cạnh nhau không tạo ra 3 phiếu xác nhận độc lập, vì cả 3 chỉ đang vẽ lại cùng một biến tốc độ giá quá khứ dưới 3 góc nhìn khác nhau. Hợp lưu thật phải kết hợp 4 câu hỏi khác nhau: Xu hướng (MTF/EMA) + Vị trí (HTF/VWAP) + Thanh khoản (OB/Sweep) + Giờ (Killzone)."
  },
  {
    "pillarNumber": 3,
    "title": "Đặt Stop Loss ngay trên mũi bể thanh khoản (Lỗi SL Exposure)",
    "badgeColor": "blue",
    "body": "Nhiều trader tìm đúng Order Block nhưng lại đặt SL sát rạt ngay dưới đáy Equal Lows (EQL) hoặc PDL cách đó chỉ vài pip. Thuật toán săn thanh khoản thường chọc xuyên qua mốc đó đúng 5–10 pip rồi mới đảo chiều. Luôn đẩy SL ra ngoài ranh giới bể thanh khoản cộng thêm 0,25 ATR."
  },
  {
    "pillarNumber": 4,
    "title": "Đánh theo tín hiệu Order Block ở khung giờ thanh khoản chết",
    "badgeColor": "blue",
    "body": "Một khối +OB rất đẹp hình thành lúc 12:00 trưa VN (giữa khoảng nghỉ Á–Âu) hoặc 02:00 sáng (cuối phiên Mỹ) không có dòng tiền tổ chức đứng sau để đẩy giá đi xa. Kèo hợp lưu chỉ có xác suất cao khi kích hoạt trong London hoặc NY AM/PM Killzone."
  },
  {
    "pillarNumber": 5,
    "title": "Dùng chỉ báo để biện minh cho việc dời SL và cắt lãi non",
    "badgeColor": "blue",
    "body": "Thấy giá chạm đường R1 hoặc EMA 89 trên khung M1 rồi vội đóng tay lệnh đang hướng tới +3R ở H1 là cách nhanh nhất biến hệ thống có kỳ vọng dương (+0,51R) thành lỗ ròng. Khi đã chấm >= 7/9 điểm và bấm lệnh, hãy khóa kịch bản Set & Forget đến khi chạm SL hoặc TP."
  }
]
```

### 8.2 Quy trình 5 bước mỗi ngày (15 phút chuẩn bị trước giờ London)

```widget id="IndicatorRoutineCard"
```

```callout variant="success" title="Checklist hành động ngay sau khi đọc xong bài viết" icon="TrendingUpIcon"
1. Mở Terminal Charterm tại `/`, chuyển Preset mặc định sang **`trend_mtf`** trên khung H4/H1 để đọc hướng chính trước khi nhìn M15.
2. Chọn **đúng 1 Combo** phù hợp với khung giờ rảnh của bạn (London 14:00–17:00 VN hoặc NY AM 20:30–23:00 VN) và ghi rõ điều kiện bỏ qua ra giấy.
3. Đưa mọi lệnh trong 20 giao dịch tới qua **Bộ chấm điểm A+ (>= 7/9)**, cố định rủi ro **0,25%–0,50%/lệnh** và không can thiệp tay trước khi giá chạm SL hoặc TP.
```
