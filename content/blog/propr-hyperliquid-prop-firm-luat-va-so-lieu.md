---
themeColor: "emerald"
topicLabel: "Hạ tầng Quỹ & Perps Onchain"
readTime: "12 phút đọc"
sections:
  - id: "tong-quan-propr"
    label: "Propr là gì và giới hạn pháp lý"
    icon: "LayersIcon"
    cat: "Tổng quan định chế"
  - id: "so-lieu-transparency"
    label: "Số liệu từ Transparency Dashboard"
    icon: "BarChart3Icon"
    cat: "Số liệu onchain"
  - id: "nam-goi-challenge"
    label: "3 gói Perps mở bán & Predictions"
    icon: "CalculatorIcon"
    cat: "Cấu trúc tài khoản"
  - id: "hai-gioi-han-equity"
    label: "Daily Loss v1.0.5 và hai kiểu DD"
    icon: "ShieldAlertIcon"
    cat: "Quản trị rủi ro"
  - id: "ty-le-dau-va-tuoi-tho"
    label: "Pass rate 14,78% và tuổi thọ 1,29 ngày"
    icon: "ActivityIcon"
    cat: "Thống kê thực nghiệm"
  - id: "payout-va-bay-sweep"
    label: "Payout USDC 80% và Full Profit Sweep"
    icon: "CoinsIcon"
    cat: "Thanh toán & KYC"
  - id: "don-bay-va-thi-truong"
    label: "Đòn bẩy, 160+ thị trường và phí"
    icon: "ZapIcon"
    cat: "Thị trường & Phí"
  - id: "duoc-phep-va-bi-cam"
    label: "Tự do giao dịch vs. 12 luật cấm"
    icon: "ScaleIcon"
    cat: "Quy tắc tuân thủ"
  - id: "a-book-b-book-xung-dot"
    label: "A-Book/B-Book và so sánh đối thủ"
    icon: "GitBranchIcon"
    cat: "Cấu trúc thanh khoản"
  - id: "checklist-va-nguon"
    label: "Checklist, Changelog và nguồn"
    icon: "BookOpenIcon"
    cat: "Thực chiến & Kiểm chứng"
---

```epigraph kicker="Official Rulebook v1.0.15, Transparency Audit 01/01/2027" icon="LayersIcon" themeColor="emerald" author="Propr Official Rulebook, Section 14" date="v1.0.15, Hạ phí 1-Step & Ra mắt Predictions (30/12/2026)"
“Hai giới hạn Equity (lỗ ngày và sụt giảm tối đa) là hai luật giao dịch duy nhất. Cách bạn giao dịch trong ranh giới đó hoàn toàn do bạn quyết định.”
```

```keyfacts
[
  {
    "value": "$5,42M",
    "label": "Chi trả USDC, 9.581 giao dịch (~$867K/30 ngày)",
    "tone": "accent"
  },
  {
    "value": "12h 51m",
    "label": "Trung vị payout 7 ngày (264 lệnh, TB 17,78 giờ)"
  },
  {
    "value": "14,78 %",
    "label": "Pass rate Perps trả phí (7.997 / 54.114 lượt)"
  },
  {
    "value": "1,29 ngày",
    "label": "Tuổi thọ trung vị (63 % xong trong 1–3 ngày)",
    "tone": "warning"
  },
  {
    "value": "97,7 / 2,3 %",
    "label": "B-Book vs. A-Book (mốc snapshot 15/12/2026)"
  }
]
```

<!-- section: id="tong-quan-propr" icon="LayersIcon" subtitle="Propr dùng bảng giá Hyperliquid để mở 160+ cặp 24/7, nhưng lệnh của đa số trader vẫn chạy trên sổ mô phỏng nội bộ." -->
## Propr là gì? Pháp nhân BVI và hạ tầng Hyperliquid

**Propr** (`propr.xyz`) ra mắt ngày 14/04/2026 sau khi công bố bộ luật v1.0 vào 25/02/2026. Quỹ xây dựng hợp đồng tương lai vĩnh cửu trên thanh khoản **Hyperliquid** (HIP-3/Perp), mở hơn 160 cặp 24/7 gồm crypto, chỉ số Mỹ, vàng, dầu, FX, cổ phiếu (NVDA, TSLA, AAPL) và mã pre-IPO (OpenAI, SpaceX).

Quỹ vận hành dưới pháp nhân **Propr Limited** (BVI Reg. No. `2211330`, Trinity Chambers, Road Town, Tortola) do CEO Louis Regis điều hành. Đội ngũ từng làm tại Credit Suisse, Rothschild & Co, lọt top 10 ByBit WSOT và nhận hậu thuẫn từ SwissBorg (>1M người dùng, $2 tỷ AUM).

```callout variant="warning" title="4 giới hạn pháp lý tại Disclosures và /facts" icon="AlertTriangleIcon"
- 100 % tài khoản (Challenge và Funded) chạy trên môi trường mô phỏng (Simulated).
- Propr không hoạt động như broker và chưa được BVI FSC hay cơ quan tài chính nào cấp phép.
- Quỹ không chạy hoàn toàn onchain: đa số lệnh nằm ở sổ B-Book nội bộ, chỉ có A-Book/Hedge, ví dự trữ và payout USDC lên chuỗi.
- Tiền bạn rút là thưởng hiệu suất (performance-based reward) trên tài khoản mô phỏng, khác với lợi tức đầu tư.
```

<!-- section: id="so-lieu-transparency" icon="BarChart3Icon" subtitle="Đối chiếu doanh thu, payout và ví dự trữ công khai sau hơn 8 tháng vận hành." -->
## Số liệu thực từ Transparency Dashboard (01/01/2027)

Propr mở API Transparency để công khai doanh thu, chi trả, tỷ lệ đậu và tuổi thọ tài khoản. Bảng dưới cập nhật live ngày 01/01/2027 (chốt hết 31/12/2026); các dòng có dấu `*` giữ mốc snapshot 15/12/2026 vì chưa có endpoint mở.

| Chỉ số (Live 01/01/2027) | Giá trị | Ghi chú |
| --- | --- | --- |
| Doanh thu tích lũy | $7.900.192 | ARR ~$10,98M (giảm từ $16,08M ngày 15/12) |
| Tổng chi trả thưởng | $5.423.377 | 9.581 lệnh USDC (68,6 % doanh thu; $867K/30d) |
| Payout trung bình / Lớn nhất | $445,38 / $30.351 | 7 ngày qua: trung vị 12h 51m, TB 17,78 giờ |
| Dự trữ công khai onchain | $365.085 | Giảm từ $390,5K (đủ ~12,6 ngày ở nhịp $867K/30d) |
| Trader Active 30d / Paid | 4.242 / 7.709 | Funded AUM: $16,99M (15/12: $19,38M) |
| Pass rate tổng (2 cách đo) | 14,78 % / 16,17 % | API slug: 7.997/54.114; Overview: 8.008/49.530 |
| A-Book / B-Book & Affiliate* | 2,3 / 97,7 % | *Snapshot 15/12: lãi gộp $1,97M, affiliate $508,6K |
| Khối lượng tích lũy* | $39,98 tỷ USD | *Snapshot 15/12: 775.460 lệnh trên 294 mã |

```callout variant="info" title="Payout chạm $5,42M nhưng ARR hạ nhiệt và thời gian trả kéo dài" icon="TrendingUpIcon"
Tỷ lệ chi trả trên doanh thu tăng từ 67,1 % lên **68,6 %** ($5,42M / $7,90M). Trong nửa cuối tháng 12, ARR 30 ngày hạ từ $16,08M về $10,98M, còn ví dự trữ nóng lùi từ $390,5K về $365.085 (~12,6 ngày ở nhịp ~$867K/30d). Trung vị trả thưởng 7 ngày tăng từ 9h 56m lên 12h 51m (TB 17,78 giờ), vẫn dưới mốc 24 giờ. Quỹ Propr Christmas ghi $56.791 ở snapshot 15/12.
```

```divider
```

<!-- section: id="nam-goi-challenge" icon="CalculatorIcon" subtitle="Từ v1.0.14 (30/12), Propr chỉ bán Classic 1-Step, Turbo 1-Step, 1-Step Max ($5K–$100K) và mảng mới Polymarket." -->
## 3 gói Perps mở bán, bộ mô phỏng và Predictions

Rulebook v1.0.15 ngừng bán **Pro 1-Step**, **Classic 2-Step** và mệnh giá **$200.000** (tài khoản cũ vẫn giữ luật gốc). Classic và Turbo giảm ~20 % phí; 1-Step Max giữ giá và mở tùy chọn No-DLL.

```widget id="ProprChallengeSimulator"
```

### 3.1 Bảng phí Perps v1.0.14 và drop BTC 100x

Bảng dưới đối chiếu mức phí mới (hiệu lực 30/12/2026) so với giá cũ trên 3 gói Perps còn mở bán. Pro 1-Step, Classic 2-Step và size $200K đã ngừng phát hành.

| Quy mô | Classic 1-Step (10/3/6) | Turbo 1-Step (9/3/3) | 1-Step Max (3% DLL) | 1-Step Max (No-DLL) |
| --- | --- | --- | --- | --- |
| $5.000 | $48 (cũ $60) | $20 (cũ $25) | $49 | $91 |
| $10.000 | $88 (cũ $110) | $40 (cũ $50) | $95 | $177 |
| $25.000 | $220 (cũ $275) | $100 (cũ $125) | $249 | $438 |
| $50.000 | $420 (cũ $495) | $196 (cũ $245) | $495 | $872 |
| $100.000 | $800 (cũ $999) | $360 (cũ $450) | Không bán | Không bán |
| $200.000 | Ngừng bán | Ngừng bán | Không bán | Không bán |

Trên 1-Step Max, phí/trượt giá lúc tự đóng lệnh chạm target không làm mất pass (Mục 9). Rút tiền yêu cầu hủy sạch lệnh chờ, chỉ 1 yêu cầu pending và tạm dừng giao dịch khi xử lý (Mục 11).

### 3.2 Mảng mới: Propr Predictions trên Polymarket (v1.0.10–v1.0.15)

Từ 19/12/2026, Propr mở thử thách 1-Step trên Polymarket (crypto Up/Down 5m–24h, thể thao, chính trị, kinh tế, công nghệ, văn hóa). Gói này cấm cư dân Mỹ, Hàn Quốc và danh sách 33 vùng hạn chế; mã `POLY30` giảm 30 % tới 03/01/2027.

| Gói Predictions | Quy mô | Phí | Target | Daily DD | Total DD | Trần share (1 mã / tổng) |
| --- | --- | --- | --- | --- | --- | --- |
| Mini (v1.0.11) | $1.000 | $18 | $150 (15%) | $40 (4%) | $70 (7%) | 50 / 100 shares |
| Core (v1.0.10) | $5.000 | $89 | $750 (15%) | $200 (4%) | $350 (7%) | 250 / 500 shares |
| Pro (v1.0.10) | $10.000 | $179 | $1.500 (15%) | $400 (4%) | $700 (7%) | 500 / 1.000 shares |
| Elite (v1.0.10) | $25.000 | $449 | $3.750 (15%) | $1.000 (4%) | $1.750 (7%) | 1.250 / 2.500 shares |

- Khớp lệnh trễ 2 giây, giữ tối thiểu 10 giây, cắt lệnh mới 60 giây trước giờ chốt (chỉ crypto Up/Down), chỉ mở/bồi trong biên 10¢–90¢ (bán giá nào cũng được, sửa ở v1.0.13).
- Một chiều mỗi thị trường (gộp cả nhiều tài khoản), trần 1/20 quy mô mỗi mã và 1/10 tổng danh mục; tính phí taker Polymarket, không funding, dừng đồng hồ DD nếu outage >5 phút.
- Payout USDC chia 80 %, từ $20 tới tối đa 5 % vốn/lần, cần 3 ngày lãi ≥+1 % (không liên tiếp); không trần lãi ngày ở Funded (sửa ở v1.0.13).

```callout variant="info" title="Drop BTC 100x (v1.0.8, giới hạn 100 suất)" icon="ZapIcon"
Tối đa 1 suất/người: $5K ($35), $10K ($65), $25K ($159), $50K ($319). Target 18 % (tính khi không còn lệnh mở), Daily 6 %, Static DD 6 %, đòn bẩy 100x BTC, cấm giao dịch ±5 phút quanh tin Mỹ (CPI, PPI, NFP, PCE, GDP, FOMC). Chia thưởng giảm bậc 90 % (0–2 %) / 60 % / 40 % / 20 % / 10 % (>25 %), trần 25 % vốn, 1 lệnh rút/ngày UTC.
```

<!-- section: id="hai-gioi-han-equity" icon="ShieldAlertIcon" subtitle="Hai sàn đều quét theo Equity gồm lãi/lỗ thả nổi và đóng cứng ngay khi chạm ngưỡng." -->
## Max Daily Loss (v1.0.5) và Static vs. Trailing Drawdown

Cả vòng thi lẫn vòng Funded đều áp dụng `Equity = Balance + Unrealized P&L`. Chỉ cần Equity chạm một trong hai sàn trong tích tắc, hệ thống lập tức đóng lệnh và khóa tài khoản, không có soft breach hay reset trả phí. Chiều ngược lại, Performance Target cũng xét theo Equity nên lệnh đang lãi chạm mục tiêu sẽ tự đậu ngay.

```image src="/images/blog/propr-hyperliquid-prop-firm-luat-va-so-lieu/co-che-drawdown-va-equity.jpg" alt="Minh họa Static Drawdown cố định bên trái và Trailing Drawdown theo High Water Mark bị chặn trần ở vốn gốc bên phải" caption="Static Drawdown giữ nguyên sàn từ ngày đầu (trái). Trailing Drawdown của gói 2-Step bám theo đỉnh Equity cao nhất và dừng tại vốn gốc (phải)."
```

### 4.1 Max Daily Loss (v1.0.5): Co theo Balance đầu ngày

Từ 27/07/2026 (v1.0.5), giới hạn lỗ ngày tính lại lúc 00:00 UTC (07:00 sáng VN) theo Start-of-Day Balance đã chốt.

```callout variant="danger" title="Công thức lỗ ngày v1.0.5" icon="ClockIcon"
`Daily Loss Limit = (3 % hoặc 5 %) × Start-of-Day Balance` `Equity Floor = Start-of-Day Balance − Daily Loss Limit` Ví dụ với 2-Step $100K (Daily 5 %): đầu ngày $100K bạn được lỗ $5.000 (sàn $95K). Nếu chốt lỗ về $90K, ngày sau hạn mức co lại còn $4.500 (sàn $85,5K). Chốt lời lên $105K sẽ nới hạn mức lên $5.250, còn lãi nổi +$5K chưa đóng qua 00:00 UTC không được cộng.
```

### 4.2 Static 1-Step vs. Trailing HWM 2-Step

Bốn biến thể 1-Step dùng **Static Drawdown** khóa chết từ đầu. Với Classic $50K, sàn đứng yên ở $47K nên khi kéo vốn lên $60K thì đệm lỗ nở thành $13K, dù hạn mức lỗ ngày vẫn là 3 %. Riêng Classic 2-Step dùng **Trailing HWM 8 %** tính cả lãi nổi rồi khóa trần tại vốn gốc qua 4 bước mô phỏng:

```widget id="ProprTrailingHwmWidget"
```

<!-- section: id="ty-le-dau-va-tuoi-tho" icon="ActivityIcon" subtitle="Perps ổn định quanh 15 %, riêng Predictions mới chỉ đạt 3,42 % và tuổi thọ trung vị Perps là 1,29 ngày." -->
## Pass rate 14,78 % và lý do 63 % tài khoản kết thúc sớm

Trên 54.114 lượt thi Perps trả phí, Propr ghi 7.997 lượt đậu (14,78 %), còn Predictions mới ghi 11/322 (3,42 %). Dữ liệu trích trực tiếp từ API `pass-rates` và `lifespan` ngày 01/01/2027.

```widget id="ProprPassLifespanBars"
```

```image src="/images/blog/propr-hyperliquid-prop-firm-luat-va-so-lieu/vong-doi-tai-khoan-va-ky-luat.jpg" alt="Hành lang lọc sinh tồn của tài khoản prop firm: phần lớn tắt sớm ở 3 cổng đầu" caption="63 % tài khoản kết thúc trong 1–3 ngày đầu (riêng Turbo $25K trung vị chỉ 0,52 ngày, khoảng 76 % xong trong 1–3 ngày)."
```

Tuổi thọ trung vị dừng ở 1,29 ngày vì hai lý do. Propr bỏ Consistency Rule nên nhiều trader mua Turbo rẻ ($20–$100 sau đợt giảm giá v1.0.14) rồi đánh lớn ngày đầu. Ngoài ra, Max DD của Turbo (3 %) bằng đúng Daily Loss (3 %).

```divider
```

<!-- section: id="payout-va-bay-sweep" icon="CoinsIcon" subtitle="Rút on-demand từ $20 trong 24 giờ, nhưng mỗi lần rút đều quét sạch 100 % lãi làm đệm." -->
## Rút tiền USDC 80 %, tốc độ 12h 51m và Full Profit Sweep

Ở vòng Funded Perps, 3 gói chính chia chung **80 % cho trader**. Rút on-demand từ $20, không phí rút, nhận USDC trong 24 giờ. Trong 7 ngày qua (264 lệnh tới 31/12/2026), trung vị xử lý là 12h 51m (TB 17,78 giờ).

```callout variant="warning" title="Cơ chế Full Profit Sweep: Không cho rút một phần" icon="ShieldAlertIcon"
Theo Mục 11, quỹ tính `Payout = (Current Balance − Starting Balance) × 0,80` và yêu cầu bạn đóng sạch lệnh mở lẫn lệnh chờ trước khi rút. Ví dụ Classic 1-Step $50K lên $56K (+$6K): bạn nhận $4.800 USDC (80 %), Propr giữ $1.200. Sau đó Balance quay về $50K, sàn DD lùi về $47K nên đệm lỗ giảm từ $9K xuống còn $3K (6 %).
```

### 6.1 KYC, quốc gia hạn chế và trần vốn $300.000

Mục 16 và Mục 17 trong Rulebook đặt ra ba quy định hành chính trước khi bạn mở tài khoản Funded:

- KYC chỉ bắt buộc sau khi đậu: CCCD/hộ chiếu (bằng lái nhận cho Canada, Úc, Brazil) + selfie; có thể đòi thêm xác minh địa chỉ.
- Cấm 33 quốc gia (v1.0.9 thêm Afghanistan, Bulgaria) cùng Crimea/Donetsk/Luhansk và vùng OFAC; Predictions cấm thêm Mỹ (v1.0.11) và Hàn Quốc (v1.0.12). Việt Nam vẫn được hỗ trợ.
- Trần gộp mỗi cá nhân (gồm cả Perps và Predictions): $200.000 Challenge và $300.000 Funded cùng lúc.

<!-- section: id="don-bay-va-thi-truong" icon="ZapIcon" subtitle="Gần $40 tỷ USD khối lượng tập trung vào 8 tài sản đầu bảng, không có phí duy trì tháng." -->
## Đòn bẩy 160+ thị trường 24/7, 1-Step Max 40x và phí

Propr niêm yết các hợp đồng perpetual trên Hyperliquid có Open Interest trên $1M (160+ mã). Bảng dưới phân tầng đòn bẩy theo Mục 12 giữa gói thường (Classic/Turbo, Pro/2-Step cũ) và 1-Step Max.

| Nhóm tài sản | 4 Gói chuẩn | 1-Step Max | Ghi chú |
| --- | --- | --- | --- |
| FX Perpetuals (EUR, JPY...) | 25x | 25x | Cao nhất ở gói chuẩn |
| BTC / ETH / SOL | 10x | 10x | Drop BTC 100x riêng: 1 % margin |
| S&P 500 & XYZ100 | 10x | 40x (24/7) | Phí 0,001 %/fill trên Max |
| Gold (XAU) & Silver (XAG) | 8x | 20x (Gold) | Không hạ đòn bẩy thứ Sáu |
| Dầu WTI (CL) & Brent | 8x | 10x (Oil) | Chạy 24/7 |
| Chỉ số & Hàng hóa khác | 5x | 5x | Mở từ 11/12/2026 |
| Cổ phiếu & Pre-IPO | 4x | 4x | 50+ mã (NVDA, TSLA, OpenAI, SpaceX) |
| Altcoin khác | 2x | 2x | 90+ mã OI > $1M |

```metric-bars
{
  "title": "Top 8 tài sản chiếm hơn 83 % thanh khoản",
  "subtitle": "Tổng khối lượng $39,98 tỷ USD (775.460 lệnh)",
  "items": [
    { "label": "BTC", "note": "$14,28 tỷ, 169.780 lệnh", "value": 35.71, "max": 40, "displayValue": "35,71 %", "color": "primary" },
    { "label": "XYZ100 (Nasdaq-100)", "note": "$5,83 tỷ, 27.904 lệnh", "value": 14.59, "max": 40, "displayValue": "14,59 %", "color": "muted" },
    { "label": "ETH", "note": "$5,15 tỷ, 56.994 lệnh", "value": 12.87, "max": 40, "displayValue": "12,87 %", "color": "muted" },
    { "label": "GOLD (Vàng)", "note": "$4,00 tỷ, 37.437 lệnh", "value": 10.0, "max": 40, "displayValue": "10,00 %", "color": "muted" },
    { "label": "SOL", "note": "$1,16 tỷ, 30.611 lệnh", "value": 2.9, "max": 40, "displayValue": "2,90 %", "color": "muted" },
    { "label": "HYPE", "note": "$1,04 tỷ, 48.546 lệnh", "value": 2.6, "max": 40, "displayValue": "2,60 %", "color": "muted" },
    { "label": "CL (Dầu WTI)", "note": "$1,00 tỷ, 9.629 lệnh", "value": 2.49, "max": 40, "displayValue": "2,49 %", "color": "muted" },
    { "label": "SP500 (S&P 500)", "note": "$0,94 tỷ, 8.596 lệnh", "value": 2.35, "max": 40, "displayValue": "2,35 %", "color": "muted" }
  ]
}
```

**XYZ100 (Nasdaq-100)** đạt $5,83 tỷ (14,59 %), vượt ETH ($5,15 tỷ) để đứng #2; GOLD đứng #4 ($4,00 tỷ) và SP500 đứng #8 ($0,94 tỷ). Bốn gói chuẩn thu phí khớp theo Hyperliquid (không cộng chênh lệch), gói Max thu 0,001 %/fill (chỉ số, vàng, dầu), BTC 100x thu 0,03 %/fill và đều không có phí ẩn. Hệ thống API (REST/WS, SDK và quỹ $1M Builders Grant) hiện phục vụ hơn 2.000 người dùng cùng 300+ bot/agent.

<!-- section: id="duoc-phep-va-bi-cam" icon="ScaleIcon" subtitle="Thoải mái ở phương pháp vào lệnh, nhưng kiểm soát chặt gian lận và trùng lặp IP/thiết bị." -->
## 8 nhóm tự do giao dịch vs. 12 hành vi bị cấm

```quote context="Propr Official Rulebook, Section 14 (What Is NOT Restricted)"
The two equity limits (daily loss and max drawdown) are the only trading rules. How you trade within those limits is entirely up to you.
```

```comparison-split
{
  "left": {
    "label": "Mục 14",
    "title": "Không bị hạn chế",
    "tone": "positive",
    "items": [
      "Không có Consistency rule: lãi 100 % trong 1 ngày vẫn tính.",
      "Không yêu cầu số ngày giao dịch tối thiểu: pass được trong 1 lệnh.",
      "Không giới hạn thời gian thi (Time limit).",
      "Không giới hạn trần lợi nhuận ở 3 gói Perps mở bán (riêng BTC 100x giới hạn thưởng 25 % vốn).",
      "Tin tức tự do ở Classic/Turbo (Funded 1-Step Max cấm ±2 phút tin mạnh; BTC 100x đóng lệnh ±5 phút tin Mỹ).",
      "Giữ lệnh qua đêm và cuối tuần trên toàn bộ thị trường Hyperliquid 24/7.",
      "Không bắt buộc Stop-Loss, không giới hạn risk/lệnh (chỉ giới hạn đòn bẩy và exposure 40x trên Max).",
      "Hỗ trợ Bot, EA, AI Agent, Copy Trade qua REST/WS API và Python/JS SDK (>2.000 API user, >300 agent)."
    ]
  },
  "right": {
    "label": "Mục 15",
    "title": "12 hành vi Anti-Farming bị cấm",
    "tone": "negative",
    "items": [
      "Khai thác bug hoặc lỗi hiển thị giá.",
      "Chia sẻ hoặc mua bán tài khoản.",
      "Giả mạo danh tính KYC.",
      "Hedge ngược chiều giữa các tài khoản Propr.",
      "Hedge chéo với CEX/DEX ngoài (gồm cặp tương quan như Long ETH / Short SOL).",
      "Thông đồng nhóm bên thứ ba để đánh đối ứng.",
      "Account Cycling (mua lặp lại nhiều gói để đánh all-in kiểu vé số).",
      "Lợi dụng tương tác Payout và Drawdown trên gói 2-Step.",
      "Latency Arbitrage hoặc Tick Sniping theo độ trễ feed.",
      "Wash trading (tự khớp hoặc nhóm phối hợp thổi volume không rủi ro).",
      "Dùng chung thiết bị, IP hoặc cùng hộ gia đình cho nhiều tài khoản.",
      "Chiến lược không sao chép được ra thị trường thật (gây Auto-Deleveraging hoặc biên độ floating P&L cực đoan)."
    ]
  }
}
```

```callout variant="danger" title="Hai lỗi trader Việt Nam dễ vô tình mắc phải" icon="ShieldCheckIcon"
- Dùng chung Wi-Fi hoặc máy tính (Mục 15.11): hai người cùng nhà/phòng trọ mở hai tài khoản trên một mạng dễ bị gắn cờ thông đồng và khóa không hoàn tiền.
- Cửa sổ tin tức ở gói đặc biệt: Funded 1-Step Max cấm mở/đóng lệnh ±2 phút quanh tin mạnh; BTC 100x tự đóng lệnh và chặn giao dịch ±5 phút quanh tin vĩ mô Mỹ (CPI, PPI, NFP, PCE, GDP, FOMC).
```

<!-- section: id="a-book-b-book-xung-dot" icon="GitBranchIcon" subtitle="Gần như toàn bộ lệnh ghi sổ nội bộ, đi kèm 4 xung đột lợi ích được nêu thẳng trong Mục 19." -->
## Mô hình A-Book / B-Book (97,7 %) và so sánh 2026

Propr chạy cơ chế định tuyến lai (Mục 18): mỗi lệnh được đẩy ra Hyperliquid (A-Book, 2,30 % khối lượng ngày 15/12/2026) hoặc giữ nội bộ theo giá Hyperliquid (B-Book, 97,70 %). P&L hiển thị giống nhau và từng lệnh trên dashboard đều gắn nhãn rõ luồng xử lý.

```image src="/images/blog/propr-hyperliquid-prop-firm-luat-va-so-lieu/mo-hinh-abook-bbook-hyperliquid.jpg" alt="Sơ đồ lăng kính tách dòng lệnh A-Book ra Hyperliquid và B-Book vào sổ mô phỏng nội bộ" caption="Tại 15/12/2026: 97,70 % khối lượng ghi B-Book nội bộ, 2,30 % đẩy lên Hyperliquid (A-Book)."
```

Mục 19 tự nêu ra 4 xung đột lợi ích. Trên sổ B-Book, lợi nhuận của quỹ đi ngược với trader. Quỹ thu phí mỗi lần bạn mua lại bài thi nên vẫn có động cơ giữ độ khó. Ngoài ra, Propr giữ lại rebate từ bên thứ ba, và quyết định hedge của quỹ không phải lúc nào cũng khớp lợi ích từng cá nhân.

### 9.1 Đối chiếu các quỹ Perps Prop năm 2026

Nghiên cứu 9 quỹ (26/11/2026) do CMO Propr tự công bố và tự chấm mình 4,2/5 nên cần đọc dè dặt. Các đối thủ cũng có thế mạnh riêng: Breakout đã chi hơn $80M (Turbo $5K giá $20, Trustpilot 4,7/5), Hypernova trả USDC tính bằng giây (trần $10K/ngày beta), còn Vest mở 50x Nasdaq ngày thường với 0 % phí maker.

| Quỹ Perps | Điểm (Propr chấm) | Phí $100K | Chia | Trần Funded | API Bot |
| --- | --- | --- | --- | --- | --- |
| Propr | 4,2 / 5 | $360 – $800 | 80 % | $300.000 | REST/WS + SDK |
| Breakout (Kraken) | 3,7 / 5 | $330 – $800 | 80 % (90 % add-on) | $200.000 | Không |
| Hypernova | 3,5 / 5 | $400 – $1.350 | 80 % | $300.000 | Không (UI) |
| Vest | 3,5 / 5 | Max $50K ($850) | 70 – 95 % | $50.000 / TK | Không |
| My Funded Perps | 3,4 / 5 | $360 – $870 | 80 % (90 % add-on) | $300.000 | Có |

```divider
```

<!-- section: id="checklist-va-nguon" icon="BookOpenIcon" subtitle="Ba nguyên tắc để giảm rủi ro cháy sớm và tránh khóa tài khoản vì lỗi vận hành." -->
## Checklist thực chiến, Changelog và nguồn kiểm chứng

```pillars
[
  {
    "pillarNumber": 1,
    "title": "Chọn Classic 1-Step ($48–$800) trước Turbo",
    "badgeColor": "emerald",
    "body": "Hệ số Target/MaxDD của Classic 1-Step là 1,67x (10 % / 6 % static), dễ thở hơn Turbo (3,00x). Pro 1-Step, 2-Step và $200K đã ngừng bán từ v1.0.14."
  },
  {
    "pillarNumber": 2,
    "title": "Canh 07:00 sáng VN và tách IP/thiết bị",
    "badgeColor": "amber",
    "body": "Daily Loss reset lúc 00:00 UTC (07:00 VN) theo Start-of-Day Balance (hoặc bạn chọn Max No-DLL). Tách mạng Wi-Fi và máy nếu ở chung phòng, né ±2 phút tin mạnh trên Funded Max (±5 phút với BTC 100x)."
  },
  {
    "pillarNumber": 3,
    "title": "Lên kế hoạch trước Full Profit Sweep",
    "badgeColor": "blue",
    "body": "Rút tiền sẽ quét 100 % lãi và đưa sàn về sát gốc. Hoặc rút đều để thu hồi phí, hoặc giữ đệm +4–6 % rồi hạ size sau lần rút đầu."
  }
]
```

### 10.1 Changelog công khai (v1.0 → v1.0.15)

Mục 24 ghi đủ từng bản vá từ v1.0 đến v1.0.15 (trước 19/12/2026 web từng hiển thị sót v1.0.3–v1.0.9) và cam kết không áp dụng hồi tố.

| Phiên bản | Ngày | Thay đổi |
| --- | --- | --- |
| v1.0.15 | 30/12/2026 | Làm rõ Predictions phủ thêm kinh tế, công nghệ, văn hóa ngoài crypto, thể thao, chính trị. |
| v1.0.14 | 30/12/2026 | Hạ phí Classic ($48–$800) & Turbo ($20–$360). Ngừng bán Pro 1-Step, Classic 2-Step và size $200K. |
| v1.0.13 | 30/12/2026 | Sửa Predictions: biên 10¢–90¢ chỉ áp khi mở/bồi (bán tự do); bỏ trần lãi ngày 5 % ở Funded. |
| v1.0.12 | 29/12/2026 | Chặn thêm cư dân Hàn Quốc khỏi Predictions (cùng Mỹ). |
| v1.0.11 | 29/12/2026 | Predictions mở thể thao, chính trị; thêm gói Mini $1K ($18); chặn Mỹ; cắt lệnh 60s chỉ cho crypto. |
| v1.0.10 | 19/12/2026 | Ra mắt Predictions (Polymarket, 15/4/7 static). Làm rõ 2-Step: Step 2 & HWM payout reset về vốn gốc. |
| v1.0.9 | 19/12/2026 | Thêm Afghanistan và Bulgaria vào danh sách 33 quốc gia hạn chế. |
| v1.0.8 | 14/12/2026 | Chính thức hóa drop BTC 100x (100 suất, target 18 % không lệnh mở, chia bậc 90 %→10 %, trần 25 %). |
| v1.0.7 | 11/12/2026 | 1-Step Max mở tùy chọn No-DLL ($91–$872) và toàn bộ 160+ cặp thị trường Propr. |
| v1.0.6 | 25/11/2026 | Thêm 1-Step Max: 10 % / 5 % static / 3 %, 40x index, 20x Gold, 10x Oil, 0,001 %/fill, cấm tin ±2p Funded. |
| v1.0.5 | 27/07/2026 | Daily Loss theo Start-of-Day Balance (00:00 UTC). |
| v1.0.4 | 21/07/2026 | Neo Daily Loss vào max(Starting, Day-Start Balance). |
| v1.0.3 | 29/06/2026 | Ra Turbo (9/3 %) và nâng trần Funded lên $300K. |
| v1.0.2 | 23/04/2026 | Cố định Daily Loss theo gốc (thay ở v1.0.4–v1.0.5). |
| v1.0.1 | 25/02/2026 | Bỏ giới hạn mua nhiều gói cùng mệnh giá. |
| v1.0 | 25/02/2026 | Luật gốc: Static 6 %, Trailing 8 %, chia 80 %. |

### 10.2 Nguồn đối chiếu

| Nguồn | Thời điểm | Phạm vi |
| --- | --- | --- |
| Official Rulebook | v1.0.15, 01/01/2027 | propr.xyz/rules: Perps (24 mục) + Predictions (5 mục) + Changelog v1.0→v1.0.15. |
| Transparency Overview & API | Live, 01/01/2027 | overview, payouts/timeseries, pass-rates, lifespan (chốt hết 31/12/2026). |
| Snapshot phụ (A/B-Book, Top 8) | 15/12/2026 | Chưa có endpoint công khai; giữ mốc cũ 97,7/2,3 %, $39,98B, Xmas $56.791. |
| Facts & Disclosures | 11/12/2026 | Propr Limited (BVI 2211330), SwissBorg, miễn trừ pháp lý. |
| Benchmark Study | 26/11/2026 | So sánh 9 quỹ Perps 2026 do Propr tự chấm. |
