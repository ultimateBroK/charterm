---
themeColor: "indigo"
topicLabel: "Nghiên cứu Quỹ Prop, Hypernova"
readTime: "14 phút đọc"
sections:
  - id: "tong-quan-va-kien-truc"
    label: "Tổng quan & kiến trúc Arbitrum"
    icon: "Building2Icon"
    cat: "Tổng quan & On-Chain"
  - id: "so-lieu-onchain-va-nghich-ly"
    label: "Số liệu on-chain & Tight Risk"
    icon: "BarChart3Icon"
    cat: "Dữ liệu thực tế"
  - id: "bon-goi-thi-va-bo-mo-phong"
    label: "4 gói thi, biểu phí & mô phỏng"
    icon: "CalculatorIcon"
    cat: "Cấu trúc & Chi phí"
  - id: "hai-gioi-han-equity-va-breach"
    label: "Daily Reset & Static Max DD"
    icon: "ShieldCheckIcon"
    cat: "Quản trị rủi ro"
  - id: "payout-onchain-kyc-va-nova-score"
    label: "Payout 6,2s, KYC & Nova Score"
    icon: "CoinsIcon"
    cat: "Payout & Nova Score"
  - id: "thi-truong-don-bay-phi-va-api"
    label: "108 thị trường, phí & API"
    icon: "ZapIcon"
    cat: "Thị trường & Phí"
  - id: "tu-do-va-9-dieu-cam-v1-6"
    label: "10 quyền mở & 9 điều cấm v1.6"
    icon: "ScaleIcon"
    cat: "Quy tắc tuân thủ"
  - id: "so-sanh-propr-va-due-diligence"
    label: "So sánh Propr & rủi ro đối tác"
    icon: "GitBranchIcon"
    cat: "So sánh & Kiểm định"
  - id: "checklist-changelog-va-nguon"
    label: "Checklist, changelog & nguồn"
    icon: "BookOpenIcon"
    cat: "Tổng kết & Nguồn"
---

```epigraph kicker="RULEBOOK v1.6, ON-CHAIN STATS, 04/12/2026" author="Charterm Research Desk"
Hypernova neo luật và payout lên Arbitrum, nhưng 84,4% lượt mua vẫn đổ vào Tight 3% DD với tuổi thọ trung vị 0,2 ngày.
```

```keyfacts
[
  {
    "value": "$4,33M",
    "label": "Payout USDC on-chain (3.877 tx)",
    "tone": "accent"
  },
  {
    "value": "6,2 giây",
    "label": "Thời gian tất toán trung bình"
  },
  {
    "value": "$638,1K",
    "label": "Dự trữ payout USDC công khai"
  },
  {
    "value": "$9,57M",
    "label": "AuM của 149 Funded Trader"
  },
  {
    "value": "21,3% / 0,2N",
    "label": "Pass rate chung / tuổi thọ trung vị",
    "tone": "warning"
  }
]
```

<!-- section: id="tong-quan-va-kien-truc" icon="Building2Icon" subtitle="Vòng $3M Pre-Seed do Lemniscap dẫn đầu, nguồn giá Hyperliquid và phần chạy trên Arbitrum." -->
## Hypernova là gì? Pháp nhân Cayman và kiến trúc Arbitrum

**Hypernova Systems** đặt trụ sở tại *71 Fort Street, George Town, Grand Cayman, KY1-111* và vận hành **Hypernova** (`hypernova.xyz`). Quỹ mở waitlist 24/04, chạy Alpha từ 01/05/2026 và chốt **$3M Pre-Seed** ngày 28/05/2026 do **Lemniscap** dẫn đầu cùng CMS Holdings, Very Early Ventures, Pivot Global. Họ tách $1M lập Payout Reserve.

Hypernova lấy giá và funding thẳng từ Hyperliquid nhưng khớp lệnh mô phỏng nội bộ 100%. Điểm khác là quỹ ghi luật tài khoản, chữ ký Funded và payout USDC lên Arbitrum One.

```image src="/images/blog/hypernova-onchain-prop-firm-luat-so-lieu-va-co-che-2026/kien-truc-onchain-arbitrum-hyperliquid.jpg" alt="Kiến trúc 3 tầng Hypernova kết nối Hyperliquid, Risk Engine nội bộ và Arbitrum One" caption="Ba tầng vận hành của Hypernova: dữ liệu giá từ Hyperliquid (trái), bộ khớp lệnh mô phỏng và risk engine nội bộ (giữa), cùng hợp đồng TradingAccounts, Vault và ví dự trữ USDC trên Arbitrum One (phải)."
```

```widget id="HypernovaOverviewCardsGrid"
```

### 1.1 3 địa chỉ Arbitrum One công khai

Bạn có thể tự kiểm tra số dư dự trữ, thông số khóa luật và lịch sử trả thưởng trên Arbiscan qua ba địa chỉ này.

| Thành phần | Địa chỉ Arbitrum One | Vai trò |
| --- | --- | --- |
| TradingAccounts | 0x429d8f223acb622e5e748f6a7bdf1235b2334fcb | Lưu tài khoản Assessment và Funded, khóa luật khi mở gói, rồi cập nhật Equity, Pass hay Breach. |
| Vault | 0x920973eebffd3bf7da14dd9fb52bd3bea1664c67 | Trả tiền rút theo tỷ lệ 80/20 hoặc 90/10 và chặn mọi lệnh rút vượt phần lãi ghi trên Arbitrum One. |
| Payout Reserve | 0x43c5f0a81d538a527dbf35d27faa583ac7fada07 | Ví dự trữ USDC của Hypernova, khởi tạo từ $1M trong vòng Pre-Seed $3M để bơm thanh khoản sang Vault. |

```callout variant="info" title="Ranh giới on-chain và off-chain" icon="ShieldCheckIcon"
Hợp đồng chặn sửa luật hồi tố và tự xả USDC qua Vault. Dù vậy, `smart-contract.md` thừa nhận khớp lệnh, quét vi phạm và quyền tạm khóa kiểm duyệt vẫn chạy off-chain.
```

<!-- section: id="so-lieu-onchain-va-nghich-ly" icon="BarChart3Icon" subtitle="Phễu 14.122 người đăng ký, đà trả thưởng và lý do 84,4% lượt mua dồn vào Tight Risk." -->
## Số liệu on-chain (04/12/2026) và tuổi thọ 0,2 ngày

Bản chụp `hypernova.xyz/stats` (04/12/2026) ghi **$23,99 tỷ** khối lượng qua 460.547 lệnh và 2.942 trader hoạt động (30 ngày). Quỹ đã trả **$4.331.514** payout qua 3.877 giao dịch về 555 ví, giữ lại $926,2K. Riêng 04/12 họ chi $158.023 (118 lệnh).

### 2.1 Phễu chuyển đổi tích lũy

Nhiều người trả phí rút được tiền vì quỹ bỏ luật nhất quán và không yêu cầu mức rút tối thiểu.

| Tầng phễu | Số lượng | Chuyển đổi | Ghi chú |
| --- | --- | --- | --- |
| 1. Đăng ký (Signups) | 14.122 | 100% | Giai đoạn Private Beta, cần mã giới thiệu. |
| 2. Mở Demo | 3.788 | 26,8% | Dùng thử miễn phí, kèm giải Demo Cup 15 ngày. |
| 3. Trả phí (Paid) | 2.027 | 14,4% (+544/30N) | Trung bình khoảng 5,3 lượt thi mỗi người (10.832 lượt). |
| 4. Lên Funded | 689 | 34,0% Paid | Cao hơn tỷ lệ đậu đơn lẻ (21,3%) vì nhiều người thi lại. |
| 5. Đã nhận Payout | 470 | 68,2% Funded | Chiếm 23,2% nhóm trả phí, đổ về 555 ví nhận. |

```widget id="HypernovaTierPassrateChart"
```

### 2.2 Vì sao tuổi thọ trung vị chỉ 0,2 ngày?

Tuổi thọ trung vị chỉ **0,2 ngày (~4,8 giờ)**, trung bình 2,3 ngày. Trong 10.832 lượt mua có thống kê quy mô, 9.140 lượt (84,4%) chọn Tight Risk ($5K: 92,8%; $200K: 88,2%). Do mục tiêu 9% gấp 3,00x đệm lỗ 3%, Tight chỉ đậu 19,5% (nhóm $5K–$10K: 17,2%–17,3%), thua xa Medium Risk (30,7%, ~1,57x).

```widget id="HypernovaStatsCardsGrid"
```

```divider
```

<!-- section: id="bon-goi-thi-va-bo-mo-phong" icon="CalculatorIcon" subtitle="Bốn gói 1-Step v1.6, giá 6 mức vốn (20/11/2026) và add-on 90/10." -->
## 4 hạng rủi ro, biểu phí USDC và bộ mô phỏng

Cả bốn gói thi 1 vòng, mở 108 thị trường (v1.4) và dùng **Static Max DD**.

| Hạng rủi ro | Mục tiêu | Daily | Max DD | Áp lực | Pass | Trạng thái |
| --- | --- | --- | --- | --- | --- | --- |
| Tight Risk (Precision) | 9% | 3% | 3% Static | 3,00x | 19,5% | Đang mở, chiếm 84,4% lượt mua |
| Low Risk (Conservative) | 10% | 3% | 6% Static | 1,67x | 21,7% | Đang mở, cân đối ngày và tổng |
| Medium Risk (Standard) | 10% | 4% | 7% Static | 1,43x | 30,7% | Đang mở, đậu cao gấp ~1,57x Tight |
| High Risk (Aggressive) | 10% | 5% | 8% Static | 1,25x | Edition | Phát hành giới hạn, không có 90/10 |

### 3.1 Biểu phí chính thức (hiệu chỉnh 20/11/2026)

Tính phí trên mỗi $100 Max DD, rẻ nhất là ba gói **Tight $50K, $100K, $200K** ($13,33). Low $200K ở mức $16,25; Medium $100K là $19,29.

| Vốn | Tight (3% DD) | Low (6% DD) | Medium (7% DD) | Phí / $100 DD (T / L / M) |
| --- | --- | --- | --- | --- |
| $5,000 | $25 (Sàn $4,850) | $60 (Sàn $4,700) | $80 (Sàn $4,650) | $16.67, $20.00, $22.86 |
| $10,000 | $50 (Sàn $9,700) | $110 (Sàn $9,400) | $150 (Sàn $9,300) | $16.67, $18.33, $21.43 |
| $25,000 | $120 (Sàn $24,250) | $275 (Sàn $23,500) | $365 (Sàn $23,250) | $16.00, $18.33, $20.86 |
| $50,000 | $200 (Sàn $48,500) | $500 (Sàn $47,000) | $675 (Sàn $46,500) | $13.33, $16.67, $19.29 |
| $100,000 | $400 (Sàn $97,000) | $1,000 (Sàn $94,000) | $1,350 (Sàn $93,000) | $13.33, $16.67, $19.29 |
| $200,000 | $800 (Sàn $194,000) | $1,950 (Sàn $188,000) | $2,700 (Sàn $186,000) | $13.33, $16.25, $19.29 |

### 3.2 Máy tính chi phí, sàn rủi ro và add-on 90/10

Chọn hạng, quy mô vốn, add-on 90/10 (+15%) và giảm giá Nova Score để xem phí thực trả cùng điểm hòa vốn.

```widget id="HypernovaSimulator"
```

<!-- section: id="hai-gioi-han-equity-va-breach" icon="ShieldCheckIcon" subtitle="Hai giới hạn Equity duy nhất gây cháy tài khoản và lưu ý Breach Price." -->
## Daily Reset 00:00 UTC và Static Max DD

Mục 13 v1.6 chốt rõ Max Daily Loss và Max DD là hai luật duy nhất gây cháy. Cả hai giữ nguyên từ Assessment sang Funded, quét theo `Equity = Balance + PnL thả nổi` (Mark Price Hyperliquid).

```image src="/images/blog/hypernova-onchain-prop-firm-luat-so-lieu-va-co-che-2026/co-che-static-drawdown-va-daily-reset.jpg" alt="Sàn Static Max Drawdown cố định bên dưới đường Equity và Daily Loss reset 00:00 UTC" caption="Khác với Trailing DD bám đỉnh Equity, sàn Max DD của Hypernova đứng yên theo vốn gốc. Càng giữ được nhiều lãi, đệm trước điểm cháy càng rộng."
```

```widget id="HypernovaDrawdownCardsGrid"
```

```widget id="HypernovaDrawdownMechanicsChart"
```

```callout variant="warning" title="3 chi tiết kỹ thuật dễ bỏ sót" icon="AlertTriangleIcon"
- Xét đậu theo Equity thả nổi (v1.4): chạm 9%–10% tự đóng lệnh và ghi pass.
- Không soft breach hay reset. Khiếu nại lỗi qua `legal@hypernova.xyz` trong 7 ngày.
- Giá Breach Price đã tính phí Taker nhưng chưa tính trượt giá, nên hãy đặt SL chừa đệm 15%–20%.
```

<!-- section: id="payout-onchain-kyc-va-nova-score" icon="CoinsIcon" subtitle="Rút USDC Arbitrum, trần beta $10K/ngày và giảm phí tới 80% qua ví Hyperliquid." -->
## Payout 6,2 giây, KYC Sumsub và Nova Score

Khi Funded không còn lệnh mở, bạn chọn rút 25%/50%/75%/Max và ký 1 lần (miễn gas ETH). `Vault` tự chia 80/20 hoặc 90/10 rồi trả USDC trung bình **6,2 giây** (10 tx gần nhất: 50% xong trong 5–7,5s, 40% trong 7,5–10s, 10% trong 10–12,5s).

```image src="/images/blog/hypernova-onchain-prop-firm-luat-so-lieu-va-co-che-2026/luong-payout-6-giay-va-nova-score.jpg" alt="Luồng payout USDC trong 6 giây qua smart contract và hệ thống Nova Score 5 trụ cột" caption="Chữ ký ví tự quản kích hoạt Vault trả USDC sau khoảng 6,2 giây (trái), song song với bảng điểm Nova Score (phải)."
```

### 5.1 Điều kiện rút tiền cần nắm

Không có mức rút tối thiểu, nhưng bạn cần đủ bốn điều kiện sau.

```widget id="HypernovaPayoutConditionsGrid"
```

### 5.2 Nova Score (0–100) và giảm giá ví Hyperliquid

**Nova Score** chấm 30 ngày trượt (bán rã 30 ngày, bỏ dữ liệu quá 180 ngày, mốc 50, cập nhật 00:00 UTC) và đang hiệu chuẩn nên chưa tác động payout. Lợi ích hiện có là giảm **10%–80% phí thi** khi ký xác minh tối đa 3 ví Hyperliquid (chưa cho gỡ ví).

- Performance (35%): sinh lời, Profit Factor, Expectancy.
- Risk Control (30%): DD tổng, DD ngày, biên độ lệnh thua.
- Consistency (20%): ngày dương, tỷ lệ thắng, độ tập trung lãi.
- Discipline (10%): giữ 100 nếu sạch lỗi 30 ngày, về 0 khi breach.
- Activity (5%): tối đa tại 20 lệnh và 8 ngày/30 ngày.

| Điểm ví HL | Giảm giá | Điều kiện / ví dụ |
| --- | --- | --- |
| < 20 | 10% | Cần ít nhất 8 ngày giao dịch, lệnh đầu cách hiện tại >= 20 ngày. |
| 20–29 | 15% | Áp dụng 1 lần mua Assessment cho mỗi ví, tối đa 3 ví. |
| 30–39 | 20% | Chấm riêng trên lịch sử ví Hyperliquid. |
| 40–49 | 30% | Chỉ tính các lệnh Perps ký quỹ stablecoin USD (USDC, USDE, USDH, USDT0). |
| 50–59 | 40% | Mốc trung tính. Ví hòa vốn nhưng giữ rủi ro tốt vẫn được giảm gần nửa. |
| 60–69 | 50% | Ví dụ $100K Low giảm từ $1.000 còn $500. |
| 70–79 | 75% | Ví dụ gói $100K Medium giảm từ $1.350 còn $337,50. |
| 80+ | 80% | Mức giảm tối đa. Gói $100K Low còn $200, $200K Medium còn $540. |

Điểm hiển thị kéo về 50 theo `50 + Confidence × (Raw − 50)`, với `Confidence = min(1, sqrt(Trades/20)) × min(1, Days/8) × Coverage`. Đủ 20 lệnh đóng/30 ngày lên Established: Bronze (0–29), Iron (30–44), Silver (45–54), Gold (55–64), Platinum (65+), Diamond (sắp mở).

<!-- section: id="thi-truong-don-bay-phi-va-api" icon="ZapIcon" subtitle="Danh mục đa tài sản, phí mới, funding giờ UTC và REST API v1." -->
## 108 thị trường Perps 24/7, biểu phí 04/12 và API

Cả **108 cặp Perps** định giá USD và chạy 24/7, gồm cả `SPCX`, `ANT`. Bảng dưới áp phí mới từ 04/12/2026.

| Nhóm tài sản | Mã | Đòn bẩy (Cross) | Position Cap | Maker / Taker |
| --- | --- | --- | --- | --- |
| Crypto Perps | 67 | BTC/ETH/SOL 10x, 64 alt (gồm HYPE) 2x | $25K–$1,0M | 0,015% / 0,045% |
| Equities & ETFs | 31 | Đa số 4x (như NVDA, AAPL, TSLA, SPCX), vài mã 2x–3x | $25K–$1,0M | 0,005% / 0,030% |
| Commodities | 5 | GOLD 10x, SILVER 6x, BRENTOIL/CL 5x, NATGAS 4x | $100K–$1,0M | 0,005% / 0,010% |
| Pre-IPO Perps | 1 | ANT (Anthropic) 3x, chuyển sang Equities sau IPO | $200K | 0,005% / 0,030% |
| Indices | 2 | SP500 & XYZ100 (NASDAQ) 10x | $1,0M | 0,005% / 0,010% |
| Forex (FX) | 2 | EURUSD & USDJPY 20x | $150K | 0,005% / 0,010% |

```widget id="HypernovaMarketFeaturesGrid"
```

Với Cross Margin, quỹ không thanh lý theo MMR mà chỉ đóng khi chạm Daily/Max DD. Lệnh Market có trần trượt giá 3% và tùy chọn Post-Only.

<!-- section: id="tu-do-va-9-dieu-cam-v1-6" icon="ScaleIcon" subtitle="Rào cản Mục 13 đã dỡ bỏ đối chiếu 9 điều khoản Mục 14." -->
## 10 quyền được mở và 9 hành vi cấm vĩnh viễn (v1.6)

Mục 13 dỡ hầu hết rào cản CFD quen thuộc, nhưng v1.5 (20/11) và v1.6 (28/11/2026) siết mạnh hedging đa tài khoản và mã tương quan.

```widget id="HypernovaRulesCompareGrid"
```

```callout variant="warning" title="Rủi ro khóa tài khoản ở Điều 1, 7 và 8" icon="ShieldAlertIcon"
Long `BTC` trên Funded kèm Short `ETH`/`SOL` trên Assessment dễ bị gắn cờ hedging tương quan. Giữ cỡ lệnh và thời gian cầm lệnh đều qua hai vòng để tránh vướng Điều 7–8.
```

```divider
```

<!-- section: id="so-sanh-propr-va-due-diligence" icon="GitBranchIcon" subtitle="Đối chiếu với Propr (propr.xyz), CFD kỳ cựu và 4 rủi ro cần định giá." -->
## So sánh Hypernova với Propr và rủi ro đối tác

Dù cùng lấy dữ liệu giá từ Hyperliquid, Hypernova và Propr (`propr.xyz`) khác nhau rõ ở tốc độ rút tiền, cơ chế drawdown và tỷ lệ chia lời.

| Tiêu chí | Hypernova | Propr | FTMO / The5ers |
| --- | --- | --- | --- |
| Pháp nhân & vốn | Hypernova Systems (Cayman), $3M Pre-Seed (Lemniscap) | Propr (BVI), hậu thuẫn SwissBorg | FTMO (Séc) / The5ers (Israel), 5–10+ năm |
| Payout & minh bạch | $4,33M, dự trữ $638,1K, contract Arbitrum | $4,58M, dashboard on-chain | Khối lượng lớn, nhưng sổ cái chạy off-chain |
| Tốc độ rút | ~6,2 giây USDC Arbitrum (tài trợ gas) | Trung vị 2 giờ 58 phút USDC | 24–48 giờ làm việc |
| Cơ chế DD | 1-Step, Static Max DD (3%–8%), 00:00 UTC | 1-Step & 2-Step, Static / Trailing | Chủ yếu 2-Step Static 10% |
| Chia lời & rút | 80% mặc định, 90% add-on (+15%), rút khi flat | 80% mặc định, có Full Profit Sweep | 80%–100%, chu kỳ ~14 ngày |
| Thị trường | 108 Perps 24/7, Crypto 0,015%/0,045% | 148+ Perps, tới 40x gói Max | CFD Forex/Vàng, nghỉ cuối tuần |
| Giới hạn chính | Mới từ 05/2026, trần $10K/N, dự trữ ~6,7% AuM | Tuổi thọ 1,32 ngày, đậu 14,05%, B-Book 97,7% | Luật tin đỏ, hạn chế bot/copy |

```callout variant="warning" title="4 rủi ro đối tác cần tính trước" icon="AlertTriangleIcon"
- Mới ~7 tháng (Private Beta), nên đánh giá Trustpilot và `r/PropFirmTester` còn mỏng.
- Dự trữ $638,1K USDC trên $9,57M AuM (~6,7%), riêng 04/12 chi $158K.
- Lệnh khớp mô phỏng 100%; trách nhiệm pháp lý của quỹ dừng ở mức bằng phí thi đã đóng.
- Sửa Rulebook 6 lần/8 tháng, tăng phí 04/12/2026 và giữ trần rút $10K/ngày.
```

<!-- section: id="checklist-changelog-va-nguon" icon="BookOpenIcon" subtitle="Nguyên tắc chọn gói, 7 bước kiểm tra và mốc Rulebook v1.0–v1.6." -->
## Chiến lược chọn gói, checklist và nguồn đối chiếu

```pillars
[
  {
    "pillarNumber": 1,
    "title": "Ưu tiên Low / Medium",
    "badgeColor": "indigo",
    "body": "Medium đậu 30,7%, cao hơn ~57% so với Tight (19,5%). Chỉ chọn Tight khi giữ rủi ro &le; 0,25%/lệnh."
  },
  {
    "pillarNumber": 2,
    "title": "Nova Score & 90/10",
    "badgeColor": "emerald",
    "body": "Nối ví Hyperliquid trước thanh toán để giảm 10%–80%. Add-on 90/10 hòa vốn tại 1,5x phí cơ bản (~0,6%–2,4% vốn)."
  },
  {
    "pillarNumber": 3,
    "title": "Theo dõi dự trữ",
    "badgeColor": "amber",
    "body": "Đừng dồn hết vốn một quỹ. Xem số dư dự trữ trên `/stats` trước khi mua $100K–$200K."
  }
]
```

```quote context="Charterm Research Desk, 04/12/2026"
Điểm mạnh của Hypernova nằm ở Static Max DD, bỏ luật nhất quán và rút USDC ~6 giây. Hãy rút lãi đều tay để giảm rủi ro đối tác.
```

Bảy bước cần làm trước khi trả tiền và giao dịch:

1. Tắt VPN, nạp USDC Arbitrum One và sao lưu private key.
2. Kiểm tra giảm giá Nova Score (tối đa 3 ví Hyperliquid) trước thanh toán.
3. Đặt nhắc lịch 07:00 VN (00:00 UTC) và hạn chế giữ lệnh qua mốc tròn giờ UTC.
4. Giữ rủi ro 0,5%–0,75%/lệnh (Low/Med), &le; 0,25% (Tight); chừa đệm SL 15%–20%.
5. Ưu tiên Chase Limit / Post-Only để giảm 2x–6x phí so với Taker (tùy nhóm).
6. Không hedge đối ứng giữa 2 tài khoản; dùng Hedge Mode nội bộ.
7. Duyệt Sumsub sau khi pass. Khi rút, hãy đóng sạch lệnh và đánh 1 lệnh khứ hồi giữa hai lần rút.

### 9.1 Changelog Rulebook v1.0–v1.6

Quỹ không áp luật mới hồi tố cho tài khoản đã mở. Sáu mốc chính gồm:

- v1.6 (28/11/2026): làm rõ Hedge Mode, cấm cross-account cùng chủ, cho chạy bot riêng đa tài khoản.
- v1.5 (20/11/2026): chỉnh phí Low ($10K–$100K), cấm hedging mã tương quan.
- v1.4 (02/11/2026): bỏ trần 2 Assessment, xét đậu theo Equity, mở 108 mã, đặt trần rút $10K/ngày.
- v1.2–1.3 (19/10/2026): mở add-on 90/10 (+15%) và $200K Medium ($2.700).
- v1.1 (04/08/2026): ra mắt Tight Risk (9% / 3% / 3%, từ $25).
- v1.0 (31/03/2026): dựng khung 1-Step Static DD, chia 80%, payout Arbitrum.

### 9.2 Nguồn tài liệu gốc (04/12/2026)

Mọi số liệu trong bài được đối chiếu từ sáu nguồn chính thức:

| Tài liệu | Đường dẫn | Phạm vi trích xuất |
| --- | --- | --- |
| Rulebook v1.6 | https://hypernova.xyz/docs/rulebook | 20 mục luật, 4 hạng, biểu phí, 9 điều cấm, changelog v1.0–v1.6. |
| On-Chain Stats | https://hypernova.xyz/stats | Snapshot 04/12/2026: dự trữ, payout, phễu, pass rate, tuổi thọ. |
| Smart Contracts | https://hypernova.xyz/docs/smart-contract | 3 địa chỉ Arbitrum One, chữ ký Funded, bảo vệ Daily DD. |
| Markets & Fees | https://hypernova.xyz/docs/trading-fees | 108 Perps 24/7, đòn bẩy, Position Cap, phí từ 04/12/2026. |
| Nova Score & API | https://hypernova.xyz/docs/nova-score | 5 trụ cột, Confidence, giảm 10%–80%, TWAP/Chase/API v1. |
| Terms & Blog Alpha | https://hypernova.xyz/blog/hypernova-so-far-2026 | Pháp nhân Cayman, $3M Pre-Seed, OFAC, payout tháng 05–08/2026. |
