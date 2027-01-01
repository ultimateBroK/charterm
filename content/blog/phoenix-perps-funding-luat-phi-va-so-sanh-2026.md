---
themeColor: "amber"
topicLabel: "Nghiên cứu Quỹ Perps"
readTime: "12 phút đọc"
sections:
  - id: "ho-so-va-phap-ly"
    label: "Hồ sơ pháp lý & nguồn gốc Phoenix"
    icon: "Building2Icon"
    cat: "Pháp nhân"
  - id: "ba-goi-thi-va-bo-mo-phong"
    label: "Ba gói thi & bộ mô phỏng phí"
    icon: "CalculatorIcon"
    cat: "Cấu trúc gói"
  - id: "drawdown-daily-va-funding-guarantee"
    label: "Drawdown, Daily & Funding Guarantee"
    icon: "ShieldAlertIcon"
    cat: "Quản trị rủi ro"
  - id: "payout-dem-von-va-van-hanh"
    label: "Payout 90%, đệm vốn & phí rút"
    icon: "CoinsIcon"
    cat: "Thanh toán"
  - id: "thi-truong-don-bay-va-holding-fee"
    label: "144 thị trường, đòn bẩy & phí giữ"
    icon: "ZapIcon"
    cat: "Thị trường"
  - id: "he-sinh-thai-api-va-ai-mcp"
    label: "Odin, 7 SDK & máy chủ AI MCP"
    icon: "CpuIcon"
    cat: "Công nghệ & AI"
  - id: "so-sanh-5-quy-perps-2026"
    label: "So sánh 5 quỹ Perps năm 2026"
    icon: "GitBranchIcon"
    cat: "Đối chiếu"
  - id: "luu-y-thuc-chien-va-nguon"
    label: "Lưu ý thực chiến & nguồn kiểm tra"
    icon: "BookOpenIcon"
    cat: "Tổng kết"
---

```epigraph kicker="Hồ sơ Perps Prop · 31/12/2026" author="Charterm Research Desk" date="31/12/2026"
Phoenix Perpetuals dùng chung khung luật 9%/3%/3% và 10%/6%/3% với Propr và Breakout, nhưng khác hẳn ở cách khóa đệm payout, phí giữ lệnh theo giờ, Funding Guarantee 6 ngày thua và máy chủ AI MCP.
```

```keyfacts
[
  {
    "value": "144 mã",
    "label": "Crypto, cổ phiếu, chỉ số, hàng hóa & FX (24/7 trừ FX)",
    "tone": "accent"
  },
  {
    "value": "90%",
    "label": "Profit split mặc định trên cả Sharp, Steady & Forge"
  },
  {
    "value": "6 ngày",
    "label": "Thua liên tiếp trên Sharp/Steady được cấp funded miễn phí",
    "tone": "warning"
  },
  {
    "value": "1:10 / 1:50",
    "label": "Đòn bẩy tối đa Crypto / FX (đa số mã ở mức 1:2–1:5)"
  },
  {
    "value": "€20.000",
    "label": "Vốn điều lệ Phoenix Perpetuals SAS (RCS Paris)"
  }
]
```

<!-- section: id="ho-so-va-phap-ly" icon="Building2Icon" subtitle="Pháp nhân Pháp công khai đầy đủ mã số doanh nghiệp, nhưng lịch sử payout còn mỏng." -->
## Hồ sơ pháp lý và nguồn gốc Phoenix

Phoenix Perpetuals (phoenixperpsfunding.com) là công ty chị em mảng hợp đồng vĩnh cửu của Phoenix Trader Funding, vốn quen thuộc ở mảng Futures. Quỹ đặt trụ sở tại Pháp và công bố thông tin pháp nhân rõ hơn nhiều sàn prop ẩn danh trên thị trường crypto.

```spec-grid
{
  "title": "Hồ sơ pháp lý công khai",
  "columns": 2,
  "items": [
    {
      "label": "Pháp nhân",
      "value": "Phoenix Perpetuals SAS",
      "hint": "SASU, trụ sở 60 rue François 1er, 75008 Paris"
    },
    {
      "label": "Vốn điều lệ",
      "value": "€20.000",
      "mono": true,
      "hint": "Tách biệt với Phoenix Trader Funding (futures)"
    },
    {
      "label": "Mã đăng ký",
      "value": "RCS Paris 132 046 129",
      "mono": true,
      "hint": "EUID FR7501.132046129 · VAT FR02132046129"
    },
    {
      "label": "Người điều hành",
      "value": "Léon Grimm",
      "hint": "Phoenix Technologies SAS (RCS 938 548 112)"
    },
    {
      "label": "Giám sát tài chính",
      "value": "Không thuộc AMF / ACPR",
      "tone": "warning",
      "hint": "Toàn bộ tài khoản là mô phỏng"
    },
    {
      "label": "Thanh toán đầu vào",
      "value": "Crypto (không hoàn tiền)",
      "tone": "danger",
      "hint": "Refund Policy mục 9"
    }
  ]
}
```

```callout variant="warning" title="Hai điểm cần đọc kỹ trước khi thanh toán" icon="AlertTriangleIcon"
Trang Checkout thu tiền bằng crypto (USDT, USDC, BTC, ETH) và Refund Policy mục 9 ghi rõ khoản đã trả bằng crypto không được hoàn tiền. Ngoài ra, hồ sơ Trustpilot riêng của Phoenix Perpetuals mới có vài đánh giá (quanh 3,9–4,0/5), thấp hơn độ dày lịch sử của Phoenix Trader Funding (~4,5/5 với hơn 250 review). Quỹ cũng chưa mở dashboard chi trả onchain công khai như Propr hay Hypernova.
```

<!-- section: id="ba-goi-thi-va-bo-mo-phong" icon="CalculatorIcon" subtitle="Không có phí kích hoạt, không gia hạn hàng tháng; kèm gói Free Trial 10K mỗi 30 ngày." -->
## Ba gói thi 1-Step và bộ mô phỏng chi phí

Phoenix chỉ bán gói 1 vòng (1-Step): Sharp và Steady có luật cố định, còn Forge cho phép tự chọn mức lỗ tối đa từ 4% đến 8% và mục tiêu từ 4% đến 24% (gấp 1× đến 3× max loss). Mã giảm giá LAUNCH (-30%) đang áp dụng trên giá niêm yết khi khảo sát ngày 31/12/2026.

```widget id="PhoenixFeeSimulator"
```

Hai tùy chọn trả thêm lúc mua đáng cân nhắc theo tần suất đánh. Low Fees (+20%) cắt một nửa cả phí giao dịch lẫn phí giữ lệnh qua giờ trên Sharp và Steady. Soft Daily Limit (+30%) chỉ bán cho Sharp: khi tài khoản Funded chạm lỗ ngày 3%, hệ thống đóng lệnh và khóa giao dịch tới 00:00 New York thay vì hủy tài khoản.

```divider
```

<!-- section: id="drawdown-daily-va-funding-guarantee" icon="ShieldAlertIcon" subtitle="Hai gói cố định dễ hiểu hơn Forge, nhưng cần chú ý thời điểm reset và quy tắc ngày thua." -->
## Drawdown, Daily Loss và Funding Guarantee

Trên Sharp và Steady, mức lỗ tối đa là static: sàn nằm dưới vốn gốc 3% hoặc 6% và không bao giờ chạy theo đỉnh lãi. Cả hai đều đo cả lệnh đang mở (equity) và tính lại giới hạn lỗ ngày lúc 00:00 giờ New York (12:00 trưa giờ Việt Nam mùa đông).

```widget id="PhoenixPerpsRiskGeometryChart"
```

### 3.1 Forge khác biệt ở EOD trailing và Consistency

Forge bỏ hoàn toàn Daily Loss Limit, đổi lại sàn lỗ tối đa chạy theo số dư đóng cửa cuối ngày (EOD) và dừng hẳn khi chạm vốn gốc. Gói này áp Consistency 51% ở vòng thi và 30% ở vòng funded. Vượt mức này không làm cháy tài khoản, bạn chỉ cần giao dịch thêm cho tới khi tỷ lệ hạ xuống.

### 3.2 Cơ chế Funding Guarantee: thua 6 ngày liên tiếp

Phoenix thêm chính sách bảo hiểm thất bại cho người mua Sharp và Steady: chạm 6 ngày thua liên tiếp sẽ tự động mở một tài khoản funded miễn phí, vẫn hưởng split 90% và cùng luật gói đó. Ba điều kiện thực tế cần nhớ trước khi tính toán EV:

- Thua nhiều tài khoản cùng một ngày (00:00–00:00 NY) chỉ được tính 1 ngày duy nhất.
- Đậu bất kỳ bài thi nào giữa chừng sẽ đặt bộ đếm về 0.
- Tài khoản funded miễn phí lấy theo gói và size nhỏ nhất trong 6 ngày đó (trần 1 tài khoản/30 ngày; tài khoản thứ hai xếp hàng chờ).

<!-- section: id="payout-dem-von-va-van-hanh" icon="CoinsIcon" subtitle="Tỷ lệ chia cao hơn đối thủ nhưng bị giữ đệm 3%–6% và bắt buộc 5 ngày lãi cho mỗi lần rút." -->
## Payout 90%, đệm vốn và giới hạn vận hành

Khác với Breakout hay Propr cho rút ngay sau khi có lãi, Phoenix yêu cầu người chơi giữ lại một khoản đệm (cushion) trong tài khoản và chỉ trả 90% phần lãi vượt lên trên. Yêu cầu rút tối thiểu $50, duyệt trong khoảng 2 ngày làm việc qua Rise (riseworks.io) hoặc đổi store credit nhận thêm 5% (hết hạn sau 45 ngày).

```step-timeline
{
  "title": "Lộ trình từ lúc thi đến khi nhận payout",
  "items": [
    {
      "title": "Vượt vòng 1-Step",
      "meta": "Không giới hạn ngày",
      "description": "Chạm mục tiêu 9% (Sharp), 10% (Steady) hoặc mục tiêu tự chọn (Forge) mà không chạm sàn drawdown."
    },
    {
      "title": "Hoàn tất KYC và ký thỏa thuận",
      "meta": "Tối đa $200K funded",
      "description": "Xác minh qua Phoenix Identity và ký Funded Trader Agreement; không thu phí kích hoạt."
    },
    {
      "title": "Tích lũy đệm và đủ ngày lãi",
      "meta": "5 ngày ≥ 0,4%/ngày",
      "description": "Giữ đệm 3% (Sharp) hoặc 6% (Steady) trong tài khoản; Forge yêu cầu không ngày nào vượt 30% tổng lãi."
    },
    {
      "title": "Rút tiền qua Rise (90% split)",
      "meta": "~2 ngày làm việc",
      "description": "Tối thiểu $50 mỗi lần rút; nhận tiền mặt qua Rise hoặc đổi store credit hưởng thêm 5% (hết hạn 45 ngày)."
    }
  ]
}
```

Tổng vốn gốc các tài khoản funded đang hoạt động bị giới hạn ở $200.000 mỗi người (tài khoản mua trước 08/12/2026 không bị tính). Bạn cũng phải khớp ít nhất một lệnh mỗi 30 ngày ở vòng thi và 7 ngày ở vòng funded để tránh bị đóng do không hoạt động.

<!-- section: id="thi-truong-don-bay-va-holding-fee" icon="ZapIcon" subtitle="Mở cửa 24/7 cho cả cổ phiếu và hàng hóa, thay funding rate bằng holding fee cố định theo giờ." -->
## 144 thị trường, đòn bẩy và phí giữ lệnh

Phoenix gom 5 nhóm tài sản vào cùng một tài khoản qua nguồn giá TFeed Perpetuals. Đòn bẩy thấp hơn hẳn các quỹ chuyên altcoin: trên 144 mã niêm yết, 125 mã bị giới hạn từ 1:2 đến 1:5, chỉ có 3 mã lên tới 1:50 (nhóm FX).

| Nhóm | Số mã | Giờ mở | Đòn bẩy max | Phí tối đa | Lưu ý |
| --- | --- | --- | --- | --- | --- |
| Crypto | 70 mã | 24/7 | 1:10 | 0,015% | BTC holding 0,03%/ngày |
| Cổ phiếu | 50 mã | 24/7 | 1:5 | 0,0035% | Giá lệch gốc ngoài giờ sàn |
| Chỉ số | 10 mã | 24/7 (US30 trừ) | 1:12 | 0,0035% | US30 đóng cuối tuần |
| Hàng hóa | 8 mã | 24/7 | 1:10 | 0,0035% | Gồm Vàng, Bạc, Dầu, Đồng |
| FX | 6 mã | 24/5 | 1:50 | 0,002% | Tự đóng 15 phút trước nghỉ |

```metric-bars
{
  "title": "Phân bố đòn bẩy tối đa trên 144 thị trường",
  "subtitle": "Đa số mã (125/144) bị giới hạn trong vùng 1:2 – 1:5; chỉ 3 mã FX đạt trần 1:50.",
  "items": [
    {
      "label": "Đòn bẩy 1:5",
      "value": 54,
      "max": 144,
      "displayValue": "54 mã (38%)",
      "color": "warning"
    },
    {
      "label": "Đòn bẩy 1:2",
      "value": 45,
      "max": 144,
      "displayValue": "45 mã (31%)",
      "color": "muted"
    },
    {
      "label": "Đòn bẩy 1:3 – 1:4",
      "value": 26,
      "max": 144,
      "displayValue": "26 mã (18%)",
      "color": "muted"
    },
    {
      "label": "Đòn bẩy 1:8 – 1:12",
      "value": 13,
      "max": 144,
      "displayValue": "13 mã (9%)",
      "color": "muted"
    },
    {
      "label": "Đòn bẩy 1:25 – 1:50",
      "value": 6,
      "max": 144,
      "displayValue": "6 mã (4%)",
      "note": "Chủ yếu FX",
      "color": "muted"
    }
  ]
}
```

Lệnh limit và market trả chung một mức phí trên giá trị danh nghĩa (không phân biệt maker hay taker), và không có phí dữ liệu. Thay vì funding rate biến động 8 giờ/lần, vị thế mở trả holding fee bằng 1/24 phí ngày mỗi giờ (ví dụ BTC 0,03%/ngày), trừ thẳng vào balance nên ảnh hưởng trực tiếp đến drawdown.

- Được giao dịch tin tức, giữ lệnh qua đêm và cuối tuần (trừ FX, US30 tự đóng 15 phút trước giờ nghỉ).
- Giới hạn lệnh đồng thời: tối đa 15 vị thế mở và 20 lệnh chờ vào lệnh.
- Tốc độ gửi lệnh mở: giãn cách ít nhất 0,5 giây, tối đa 30 lệnh/phút và 250 lệnh/giờ (lệnh đóng không giới hạn).

<!-- section: id="he-sinh-thai-api-va-ai-mcp" icon="CpuIcon" subtitle="Điểm mạnh nhất về công cụ kỹ thuật trong nhóm quỹ Perps tính tới cuối năm 2026." -->
## Odin, 7 SDK và máy chủ AI MCP

Ngoài 4 giao diện giao dịch là Odin (web), Quantower (add-on TFeed), Sierra Chart (tự mua license) và công cụ copy giữa tài khoản cá nhân Thor, Phoenix phát hành bộ 7 SDK mã nguồn mở v1.3.1 trên GitHub (Python, TypeScript, Go, C#, Java, Rust, PHP) kèm sandbox $100.000 miễn phí.

### 6.1 Máy chủ MCP OAuth 2.1 cho trợ lý AI

Địa chỉ mcp.phoenixperpsfunding.com (và /sandbox) cho phép Claude, ChatGPT, Gemini CLI, Cursor, Copilot, Mistral hoặc OpenClaw đọc rủi ro và đặt lệnh qua OAuth 2.1 + PKCE mà không cần dán API key dạng văn bản. Các hàng rào an toàn mặc định gồm:

- Quyền mặc định chỉ đọc (Read); bật Trade trên tài khoản live phải xác nhận thêm mã email.
- Guard rails cứng: lệnh tối đa $10.000, dừng lỗ ngày $2.000, khóa danh sách mã và chế độ reduce-only.
- Preview bắt buộc trước khi gửi lệnh live, yêu cầu xác nhận lại trong vòng 120 giây kèm idempotency_key.
- Cấm hoàn toàn rút tiền, tạo khóa API hay mở tài khoản từ MCP; giới hạn 6 lệnh giao dịch/phút và 60/giờ.

```divider
```

<!-- section: id="so-sanh-5-quy-perps-2026" icon="GitBranchIcon" subtitle="Cùng công thức 1-Step nhưng khác hẳn ở tốc độ rút, đòn bẩy và mức độ chứng minh uy tín." -->
## So sánh Phoenix Perps với 5 quỹ Perps khác

Nếu đặt Phoenix cạnh Propr, Breakout và Hypernova, cấu trúc bài thi gần như giống hệt nhau: 9%/3%/3% hoặc 10%/6%/3%. Khác biệt nằm ở giá sau khuyến mãi, đệm vốn khi rút tiền và lịch sử thanh toán đã được kiểm chứng độc lập.

```widget id="PhoenixPerpsFeeCompareChart"
```

| Quỹ | Hậu thuẫn / Quy mô | Phí 1-Step $100K | Split | Cơ chế payout | Đòn bẩy |
| --- | --- | --- | --- | --- | --- |
| Phoenix Perps | Phoenix SAS (Pháp, mới) | $427 / $927 (LAUNCH -30%: $299 / $649) | 90% | Rise (~2 ngày), min $50, đệm 3–6%, 5 ngày lãi | BTC 1:10, FX 1:50 |
| Propr | Onchain ($5,06M chi trả) | $450 (Turbo) / $999 (Classic) | 80% USDC | Trung vị 9h56m, Full Profit Sweep, min $20 | Chuẩn 10–25x, gói BTC 100x |
| Breakout | Liên kết hạ tầng Kraken | $330 (Turbo) / $800 (Classic) | 80% (+20% → 90%) | USDC 24/7, không đệm, không min days | Tối đa 5x–10x (BTC/ETH 5x) |
| Hypernova | Arbitrum ($4,33M onchain) | $400 (Tight) / $1.000 (Low) | 80% (+15% → 90%) | USDC trung bình 6,2 giây, dự trữ $638,1K | Theo từng cặp (108 mã) |
| HyroTrader | Crypto-native (Bybit/BloFin) | ~$540–$579 (1-Step/2-Step) | 80% → 90% | USDT/USDC, cap 5%/lần trên một số gói | Tới 100:1–150:1 |
| Crypto Fund Trader | Hoạt động từ 2022 | ~$380–$499 (tùy nền tảng) | 80% → 90% | Crypto, min 7 ngày giao dịch | Tới 1:100 (đa tài sản) |

Tóm lại: xét giá niêm yết, Breakout rẻ nhất; nếu áp mã LAUNCH (-30%) và tận dụng split 90% mặc định, Phoenix lại rẻ nhất. Tuy vậy, Breakout không khóa đệm và trả USDC 24/7, Hypernova trả onchain trong vài giây, Propr công khai số liệu minh bạch còn HyroTrader và Crypto Fund Trader vượt trội về đòn bẩy và nền tảng quen thuộc (Bybit, MT5).

<!-- section: id="luu-y-thuc-chien-va-nguon" icon="BookOpenIcon" subtitle="Ba tiêu chí chọn quỹ theo đúng phong cách giao dịch, kèm bảng nguồn đã xác minh." -->
## Lưu ý thực chiến và nguồn kiểm tra

```pillars
[
  {
    "pillarNumber": 1,
    "title": "Hợp khi cần API, AI MCP và đa tài sản",
    "badgeColor": "amber",
    "body": "Phoenix đáng thử nếu bạn đánh bot qua 7 SDK, cần thử MCP trên sandbox $100K hoặc muốn giao dịch cả cổ phiếu, vàng, chỉ số cùng crypto trong một tài khoản 24/7."
  },
  {
    "pillarNumber": 2,
    "title": "Tránh nếu ưu tiên rút nhanh hoặc lịch sử dài",
    "badgeColor": "red",
    "body": "Cân nhắc Breakout (USDC 24/7, không đệm), Hypernova (payout 6,2 giây) hoặc Propr ($5,06M onchain) nếu bạn chưa yên tâm với một thương hiệu perps còn mới và thanh toán crypto không hoàn tiền."
  },
  {
    "pillarNumber": 3,
    "title": "Kiểm soát rủi ro khi mới bắt đầu",
    "badgeColor": "emerald",
    "body": "Chạy Free Trial 10K hoặc Steady $5K trước để đo trượt giá TFeed và phí giữ lệnh qua đêm. Ghi nhớ 4 điều cấm trong Điều 7: không dùng VPN lách vùng, không hedge ngược giữa các tài khoản, không copy tín hiệu nhóm."
  }
]
```

```comparison-split
{
  "left": {
    "label": "Được phép",
    "title": "Tự do giao dịch & tự động hóa",
    "tone": "positive",
    "items": [
      "Giữ lệnh qua đêm, qua cuối tuần (trừ FX và US30 tự đóng sớm 15 phút).",
      "Giao dịch tin tức vĩ mô không bị khóa cửa sổ ±2–5 phút.",
      "Chạy bot qua 7 SDK chính thức và copy giữa các tài khoản cá nhân bằng Thor.",
      "Kết nối trợ lý AI qua MCP với preview bắt buộc trước khi gửi lệnh live."
    ]
  },
  "right": {
    "label": "Bị cấm (Điều 7)",
    "title": "Hành vi dẫn đến đóng tài khoản",
    "tone": "negative",
    "items": [
      "Nhờ người khác giao dịch hộ, bán hoặc chuyển nhượng tài khoản.",
      "Mở nhiều danh tính hoặc dùng VPN lách giới hạn quốc gia.",
      "Đánh đối xứng, hedge ngược chiều giữa các tài khoản kể cả cùng chủ.",
      "Khai thác giá trễ (stale feed) hoặc copy tín hiệu nhóm bên ngoài."
    ]
  }
}
```

### 8.1 Nguồn đối chiếu

| Nguồn | Phạm vi kiểm tra | Ngày |
| --- | --- | --- |
| Phoenix Perpetuals (chính thức) | Trang chủ, Sharp, Steady, Forge, How It Works | 31/12/2026 |
| Văn bản pháp lý Phoenix | Legal Notice, Terms, Refund, Risk, Rewards Rules | 31/12/2026 |
| Phoenix Developer Docs | MCP Server (/mcp) và 7 SDK v1.3.1 (/sdks) | 31/12/2026 |
| Breakout / HyroTrader / CFT | Biểu phí và luật rút công khai đối chiếu 2026 | 31/12/2026 |
| Hồ sơ Charterm nội bộ | Bài Propr (15/12/2026) & Hypernova (04/12/2026) | 12/2026 |
