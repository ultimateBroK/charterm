---
themeColor: "emerald"
readTime: "12 phút đọc"
sections:
  - id: "tong-quan-tradersyard"
    label: "Pháp nhân Vienna và chuyển trục Futures"
    icon: "Building2Icon"
    cat: "Tổng quan định chế"
  - id: "so-lieu-va-minh-bach"
    label: "Số liệu payout và Due Diligence"
    icon: "BarChart3Icon"
    cat: "Số liệu & Minh bạch"
  - id: "goi-standard-va-premium"
    label: "Gói Standard, Premium và mô phỏng"
    icon: "CalculatorIcon"
    cat: "Cấu trúc tài khoản"
  - id: "co-che-eod-drawdown"
    label: "EoD Trailing 17:00 EST và hậu rút tiền"
    icon: "ShieldCheckIcon"
    cat: "Quản trị rủi ro"
  - id: "luat-consistency-va-rut-thuong"
    label: "Consistency và rút 50% Carry-Forward"
    icon: "CoinsIcon"
    cat: "Thanh toán & Consistency"
  - id: "lo-trinh-live-va-luat-cam"
    label: "Move to Live, Cooldown và luật cấm"
    icon: "ShieldAlertIcon"
    cat: "Quy tắc tuân thủ"
  - id: "futures-khac-gi-cfd"
    label: "Futures khác gì quỹ CFD?"
    icon: "GitBranchIcon"
    cat: "Futures vs. CFD"
  - id: "so-sanh-doi-thu-va-viet-nam"
    label: "So sánh đối thủ và trader Việt Nam"
    icon: "GlobeIcon"
    cat: "Đối chiếu & Địa phương"
  - id: "checklist-va-nguon"
    label: "Nguyên tắc, checklist và nguồn"
    icon: "BookOpenIcon"
    cat: "Thực chiến & Nguồn"
---

```epigraph kicker="HỒ SƠ NGHIÊN CỨU, Q4/2026" themeColor="emerald" author="Charterm Research Desk, TradersYard & CME Futures"
Mua tài khoản Futures $100.000 nhưng số tiền bạn thực sự được phép thua chỉ từ $3.000 đến $4.000. Sơ ý trước luật Consistency cộng dồn hay mức sàn khóa cứng sau payout là đủ kẹt tiền rút.
```

```keyfacts
[
  {
    "value": "$117.120/năm",
    "label": "Giấy phép dữ liệu CME 4 sàn + €610/tháng/sàn",
    "tone": "accent"
  },
  {
    "value": "$49 – $699",
    "label": "Phí thi 1 lần ($25K–$150K), $0/tháng"
  },
  {
    "value": "0% Daily DD",
    "label": "EoD Trailing 3%–4%, khóa tại vốn gốc"
  },
  {
    "value": "100% -> 90%",
    "label": "$300 đầu giữ 100%, trên $300 giữ 90%"
  },
  {
    "value": "$65.209 (30N)",
    "label": "Ví on-chain qua 39 lệnh rút, 8,5/10",
    "tone": "warning"
  }
]
```

<!-- section: id="tong-quan-tradersyard" icon="Building2Icon" subtitle="Rời mảng FX/CFD sau 30/09/2026 để tập trung hẳn vào hợp đồng tương lai CME." -->
## Pháp nhân Vienna và cú chuyển trục 100% Futures

**TradersYard GmbH** đăng ký tại Áo (`FN 543439a`, VAT `ATU77254506`, 1010 Vienna, Kärntnerring 5-7/7). CEO Manuel Sonnleithner từng dựng AgenaTrader, còn đội ngũ khoảng 15 người của quỹ tự viết WebTrader, app iOS và Android thay vì đi thuê white-label.

### 1.1 Hậu thuẫn Andromeda và lộ trình bỏ FX/CFD

Đứng sau quỹ là Andromeda Capital Partners Suisse AG tại Thụy Sĩ (CEO Ingmar Mattus, đồng sáng lập Tickmill). Quỹ này cũng đang nắm cổ phần tại MetroTrade (Mỹ) và Change Securities.

- 2023–2025: gọi vốn hạt giống, mở beta cho 20.000+ trader, huy động €1,5 triệu hè 2025.
- 01/2026: tách riêng gói thi Futures khỏi bộ luật FX/CFD.
- 21–22/09/2026: nhận vòng vốn mới từ Andromeda và công bố đổi hướng.
- Sau 30/09/2026: dừng mảng FX/CFD, chuyển hẳn sang Futures CME và B2B.

### 1.2 Giấy phép dữ liệu CME: lợi thế giá nhưng chưa lên sàn thật

Theo Finance Magnates (biểu phí từ 01/01/2026), bản giấy phép mô phỏng bắt buộc mua đủ 4 sở (`CME`, `CBOT`, `NYMEX`, `COMEX`). Mức phí là **$29.280 mỗi sở một năm** (tổng **$117.120/năm**), cộng €610/tháng/sàn và dự kiến tăng 3,5% năm 2027.

```callout variant="info" title="Dữ liệu chuẩn sàn, khớp lệnh vẫn nội bộ" icon="Building2Icon"
CME đã ngừng cấp mới giấy phép này cho các quỹ sim thuần. TradersYard giữ được nhờ broker thuộc nhóm Andromeda khi đưa trader lên Live, nhưng ở giai đoạn thi và Funded mô phỏng thì lệnh vẫn khớp nội bộ.
```

<!-- section: id="so-lieu-va-minh-bach" icon="BarChart3Icon" subtitle="Đối chiếu dòng tiền on-chain với đánh giá Feefo, FundedTrading và cảnh báo Trustpilot." -->
## Số liệu payout và đánh giá Due Diligence hai chiều

Đặt dữ liệu ví on-chain cạnh phản hồi cộng đồng để nhìn rõ cả bằng chứng chi trả lẫn rủi ro vận hành.

| Chỉ tiêu | Số liệu | Ghi chú đối chiếu |
| --- | --- | --- |
| Pháp nhân & Đăng ký | TradersYard GmbH (FN 543439a) | Vienna, Áo, VAT ATU77254506, CEO Manuel Sonnleithner |
| Quy mô công bố (FX + Futures) | $410.000+, 25.000+ trader | $76 triệu khối lượng thử thách; ~15 nhân sự in-house |
| On-chain Payout (30 ngày) | $65.209 / 39 lệnh | Score 74 (Strong), 16/30 ngày, max $4.000, gap 5 ngày |
| On-chain Payout (90 ngày) | $99.830 / 63 lệnh | Chỉ theo dõi ví on-chain, chưa tính khoản chi fiat qua Rise |
| FundedTrading / Feefo | 8,5/10, 4,4/5 (45 lượt) | Bộ lọc luật được công khai thẳng trên trang chủ |
| Trustpilot & Tuổi đời Futures | Tạm đình chỉ (69 review) | Đã gỡ điểm vì vi phạm và review ảo; mảng Futures mới chạy từ 01/2026 |

```callout variant="warning" title="Ba điểm mờ cần kiểm tra trước khi tăng size" icon="AlertTriangleIcon"
- Trustpilot đang tạm đình chỉ xếp hạng (PropFirmsRadar 09/2026): trên mẫu 69 đánh giá (khoảng 81% 5 sao, 13% 1 sao), nền tảng đã gỡ điểm vì vi phạm và xóa review ảo.
- Có tranh chấp đơn lẻ (quỹ phản hồi qua Discord Payout Proof); mảng Futures mới chạy từ 01/2026 nên dữ liệu dài hạn còn mỏng.
- Một số trang phụ cập nhật chậm: SEO trang chủ còn ghi &ldquo;Up to $125,000&rdquo; dù mục Rules đã mở $150.000; bài 08/2026 ghi chia 80% trên $1.000 thay vì bậc 100% ($300 đầu) và 90%.
```

```divider
```

<!-- section: id="goi-standard-va-premium" icon="CalculatorIcon" subtitle="Hai gói 1-Step với $0 phí tháng và $0 phí kích hoạt." -->
## Gói Standard, Premium và mô phỏng thông số

Gói Standard phí thấp hơn (target 5%, EoD 3%) và bỏ luật Consistency khi lên Funded. Gói Premium cho phép vào gấp đôi hợp đồng (target 6%, EoD 4%, không yêu cầu ngày tối thiểu), nhưng giữ Consistency cộng dồn vĩnh viễn.

```widget id="TradersyardSimulator"
```

### 3.1 Bảng thông số 8 cấu hình Standard và Premium

| Quy mô | Standard (Phí, Target/DD, Contracts, Trần rút) | Premium (Phí, Target/DD, Contracts, Trần rút) |
| --- | --- | --- |
| $25.000 | $49, $1.250 (5%) / $750 (3%), 1 Mini / 10 Micros, $1.000 -> $930 | $109, $1.500 (6%) / $1.000 (4%), 2 Minis / 20 Micros, $2.000 -> $1.830 |
| $50.000 | $99, $2.500 (5%) / $1.500 (3%), 2 Minis / 20 Micros, $1.500 -> $1.380 | $219, $3.000 (6%) / $2.000 (4%), 4 Minis / 40 Micros, $3.000 -> $2.730 |
| $100.000 | $219, $5.000 (5%) / $3.000 (3%), 4 Minis / 40 Micros, $2.500 -> $2.280 | $459, $6.000 (6%) / $4.000 (4%), 8 Minis / 80 Micros, $4.000 -> $3.630 |
| $150.000 | $339, $7.500 (5%) / $4.500 (3%), 6 Minis / 60 Micros, $3.500 -> $3.180 | $699, $9.000 (6%) / $6.000 (4%), 12 Minis / 120 Micros, $5.000 -> $4.530 |

Phí khớp lệnh là $1,50 một chiều ($3,00 khứ hồi) cho Mini và $0,50 một chiều ($1,00 khứ hồi) cho Micro, không thu Swap. Quỹ không giới hạn thời gian thi, chỉ yêu cầu tối thiểu 1 lệnh mỗi 30 ngày. Không có nút Reset (trượt nhận coupon giảm 10%), nhưng được hoàn tiền 100% trong 14 ngày nếu chưa vào lệnh nào.

<!-- section: id="co-che-eod-drawdown" icon="ShieldCheckIcon" subtitle="Sàn cắt lỗ chỉ cập nhật cuối phiên và khóa cứng tại vốn gốc." -->
## EoD Trailing 17:00 EST và bẫy hậu rút tiền

Khác với Intraday Trailing bám sát đỉnh lãi giữa phiên, **EoD Trailing** chỉ cập nhật một lần lúc 17:00 EST và khóa cứng ngay khi chạm vốn gốc (0%).

```widget id="TradersyardEodDrawdownChart"
```

```image src="/images/blog/tradersyard-futures-prop-firm-luat-so-lieu-va-so-sanh-cfd/eod-trailing-drawdown.png" alt="Biểu đồ mô phỏng cơ chế EoD Trailing Drawdown và khóa sàn tại 0% của TradersYard" caption="TK $100K Standard (3% DD): đỉnh Ngày 1 ($102.200) kéo sàn Intraday lên $99.200 và cháy ở $99.150 Ngày 2. Sàn EoD ($98.000) vẫn sống và khóa cứng tại $100.000 từ Ngày 3."
```

```widget id="TradersyardEodExamplesGrid"
```

<!-- section: id="luat-consistency-va-rut-thuong" icon="CoinsIcon" subtitle="Standard dễ thở khi Funded, còn Premium cộng dồn suốt vòng đời." -->
## Luật Consistency và rút 50% Carry-Forward

Quỹ tính tỷ trọng trên lệnh đã đóng theo công thức `(Best Day ÷ Total Closed Profit) × 100`. Vượt ngưỡng chỉ tạm khóa nút pass Eval hoặc nút rút tiền chứ không làm cháy tài khoản.

```callout variant="warning" title="Rủi ro cộng dồn trên Premium Funded" icon="AlertTriangleIcon"
Standard chỉ áp `< 40%` ở vòng Eval; lên Funded được bỏ luật này nhưng cần 5 ngày có lãi đóng ≥0,3% vốn gốc mỗi ngày. Ngược lại, Premium Funded tính `< 40%` **cộng dồn vĩnh viễn**: phần tiền đã rút bị trừ khỏi mẫu số trong khi Best Day giữ nguyên. Ví dụ lãi $4.000 với Best Day $1.400 (35%), rút $2.000 thì mẫu số chỉ còn $2.000.
```

```widget id="TradersyardPayoutCycleChart"
```

```image src="/images/blog/tradersyard-futures-prop-firm-luat-so-lieu-va-so-sanh-cfd/plans-and-payout-carry-forward.png" alt="Cấu trúc gói Standard Premium và cơ chế rút 50% Carry-Forward qua 4 chu kỳ" caption="Trái: so sánh EoD DD và trần rút sau split giữa Standard và Premium. Phải: mô phỏng rút 50% tổng tích lũy qua 4 chu kỳ trên $100K Standard."
```

### 5.1 Quy tắc của một chu kỳ rút thưởng

Cơ chế 50% Carry-Forward buộc bạn kiếm lãi đều tay thay vì thắng đậm một kỳ rồi rút cạn đệm lỗ.

- Mỗi chu kỳ dài 10 ngày (lần rút đầu mở sau 10 ngày).
- Lãi mới tối thiểu 1% vốn gốc mỗi chu kỳ ($1.000 trên $100K) và rút tối thiểu 1%.
- Carry-Forward 50%: bạn rút tối đa 50% tổng lãi trên vốn gốc (gồm phần giữ lại kỳ trước), 50% còn lại cộng dồn cho kỳ sau.
- Chia bậc: bạn giữ 100% ở $300 đầu và 90% phần trên $300 (tài khoản giveaway $10K rút 1 lần trần $500).
- Thời gian duyệt 1–2 ngày làm việc sau KYC (thực tế 4–6 giờ); trễ quá 48 giờ làm việc quỹ thưởng thêm 1% tổng quỹ thưởng (tối đa $500).

```divider
```

<!-- section: id="lo-trinh-live-va-luat-cam" icon="ShieldAlertIcon" subtitle="Không có Scaling Plan mô phỏng; đạt mốc rút sẽ xét duyệt vốn thật." -->
## Move to Live ($12.750 Max) và luật cấm

Khi đạt 10 lần rút tổng, 3 lần rút trên cùng một tài khoản Funded, hoặc $20.000 tổng thưởng trong chu kỳ (tùy mốc tới trước), quỹ sẽ đưa bạn vào diện duyệt lên vốn Live (bàn giao 7–10 ngày). Nếu chưa chuyển ngay, tài khoản sẽ vào **Cooldown 30 ngày** rồi mở lại.

Bạn được gộp tối đa 5 tài khoản Funded (gồm tối đa 2 Premium và 3 Standard) thành 1 tài khoản Live. Mỗi tài khoản góp `min(50% lãi còn dư sau lần rút cuối, 50% Max EoD DD)`, tối đa cả nhóm là **$12.750**.

| Gói Funded | Max EoD DD (3% / 4%) | Trần góp Live (50%) |
| --- | --- | --- |
| $25K Standard / Premium | $750 / $1.000 | $375 / $500 |
| $50K Standard / Premium | $1.500 / $2.000 | $750 / $1.000 |
| $100K Standard / Premium | $3.000 / $4.000 | $1.500 / $2.000 |
| $150K Standard / Premium | $4.500 / $6.000 | $2.250 / $3.000 |

Tài khoản Live cho phép rút hàng ngày không trần theo tỷ lệ 90/10, với Static Loss Limit 90% (sàn dừng cố định ở 10% vốn khởi đầu). Nếu khu vực cư trú vướng pháp lý, quỹ trả đứt một lần 90% vốn Live. Nếu làm cháy tài khoản Live: lần đầu bạn được thi Sim ngay (không coupon), lần hai chờ Cooldown tối thiểu 30 ngày, lần ba quỹ cấm vĩnh viễn.

### 6.1 Hành vi bị cấm: trừ lãi và khóa vĩnh viễn

Lỗi giao dịch thông thường chỉ bị trừ lãi; các vi phạm về IP, copy lệnh hoặc EA ngoài sẽ khiến tài khoản bị khóa vĩnh viễn.

| Mức xử phạt | Quy tắc | Điều kiện chính |
| --- | --- | --- |
| Cấp 1, Trừ lãi | Scalping < 10 giây | Tối đa 30% tổng lãi đóng; nếu phần bị trừ kéo equity xuống dưới sàn DD thì đóng tài khoản. |
| Cấp 1, Trừ lãi | Tin mạnh -10 / +5 phút | Cấm mở, đóng hay đặt lệnh chờ quanh tin; áp dụng vĩnh viễn trên Funded và không khớp SL/TP. |
| Cấp 1, Hạn chế | Qua đêm & Inactivity 30N | Cấm giữ lệnh qua đêm hoặc cuối tuần; vào tối thiểu 1 lệnh mỗi 30 ngày. |
| Cấp 2, Cấm vĩnh viễn | VPN hoặc VPS | Mọi kết nối đi qua VPN/VPS đều bị khóa vĩnh viễn; bắt buộc dùng IP dân cư khớp KYC. |
| Cấp 2, Cấm vĩnh viễn | Copy, Hedge chéo & EA | Cấm copy nhóm, hedge chéo, latency arb, ăn gap, churning và EA bạn không sở hữu mã nguồn. |

### 6.2 Danh mục 66 hợp đồng CME Group

```widget id="TradersyardSymbolsGrid"
```

<!-- section: id="futures-khac-gi-cfd" icon="GitBranchIcon" subtitle="Khác từ sổ lệnh tập trung CME, đơn vị contract đến sức chịu lỗ thực." -->
## Quỹ Futures khác gì quỹ CFD/Forex?

Chuyển từ CFD sang Futures là đổi cả sổ lệnh khớp giá lẫn khoảng đệm chịu lỗ.

```image src="/images/blog/tradersyard-futures-prop-firm-luat-so-lieu-va-so-sanh-cfd/futures-exchange-vs-otc-cfd.jpg" alt="Minh họa giữa sàn Futures tập trung CME và mạng lưới thanh khoản OTC của CFD" caption="Trái: trader Futures khớp trên một sổ lệnh tập trung tại CME Group. Phải: thị trường CFD vận hành OTC, spread và độ trượt phụ thuộc từng broker."
```

| Tiêu chí | Futures (CME) | CFD / Forex (OTC) |
| --- | --- | --- |
| Sở & Giá | Sàn tập trung CME/CBOT/NYMEX/COMEX, chung 1 Order Book. | OTC phân mảnh; spread/trượt phụ thuộc broker & LP. |
| Đơn vị & Phí | Mini/Micro; $3,00 RT Mini, $1,00 RT Micro, $0 Swap. | Lot (1:30–1:100); spread + commission + Swap. |
| Drawdown | Trailing (EoD hoặc Intraday) 3%–4%. | Static 8%–10% + Daily Loss 4%–5%. |
| Vốn rủi ro ($100K) | $3.000–$4.000 (bằng $30K–$40K bên CFD). | $10.000 (rộng gấp 2,5–3,3 lần). |
| Thi & Giữ lệnh | 1-Step, đóng trước 17:00 EST (Day Trading). | 2-Step (8%+5%), thường cho giữ Swing qua đêm. |
| Live & Pháp lý Mỹ | Có Move to Live; thuận khung CME/CFTC. | Đa số B-Book/Sim; bị MetaQuotes siết tại Mỹ. |

```image src="/images/blog/tradersyard-futures-prop-firm-luat-so-lieu-va-so-sanh-cfd/futures-vs-cfd-metrics.png" alt="So sánh vốn rủi ro thực tế và tỷ lệ Target trên Drawdown giữa Futures và CFD" caption="Trên cùng mức danh nghĩa $100K: vốn rủi ro thực của Futures ($3.000–$4.000) chỉ bằng 30%–40% CFD Static 10% ($10.000)."
```

### 7.1 Bốn ngộ nhận thường gặp khi chuyển từ CFD

Đa số tài khoản Futures cháy sớm do trader bê nguyên thói quen tính lot và gồng Swing từ CFD sang CME.

- $100K Futures khác xa $100K CFD: gói CFD Static 10% chịu lỗ $10.000 (giá khoảng $580, tức $58,0 mỗi $1K rủi ro); TradersYard Standard chỉ chịu $3.000 (giá $219, tức $73,0 mỗi $1K rủi ro) nhưng chỉ thi 1 vòng (Target/DD 1,67x) và không có Daily DD.
- Hợp đồng Mini khá nặng cho tài khoản nhỏ: ES chạy $50/điểm, NQ $20/điểm, GC $100/oz (2 NQ với SL 30 điểm đã mất $1.200). An toàn hơn là đánh Micro: MES $5/điểm, MNQ $2/điểm, MGC $10/oz (5 MNQ SL 30 điểm chỉ mất $300).
- Bắt buộc đóng lệnh trước 17:00 EST nên không hợp để giữ Swing qua nhiều ngày; bù lại EoD Trailing khóa cứng tại 0% giúp bạn dễ thở hơn trong phiên.
- Sau khi MetaQuotes siết MT4/MT5 tại Mỹ (2024), cả FTMO (mở Futures tháng 09/2026) lẫn TradersYard đều chuyển hướng sang CME.

```divider
```

<!-- section: id="so-sanh-doi-thu-va-viet-nam" icon="GlobeIcon" subtitle="Đặt TradersYard cạnh Topstep, Apex và FTMO để chọn đúng mô hình." -->
## So sánh đối thủ và lưu ý trader Việt Nam

Điểm khác rõ nhất giữa bốn quỹ này nằm ở mô hình thu phí và kiểu tính drawdown.

| Quỹ | Phí | Drawdown | Daily | Qua đêm | Nền tảng | Hợp với |
| --- | --- | --- | --- | --- | --- | --- |
| TradersYard | 1 lần $49–$699, $0/tháng | EoD 3%–4%, khóa 0% | Không | Cấm | WebTrader / iOS / Android | Day trader 1-Step, thích Micros |
| Topstep | Phí tháng + kích hoạt | EoD Trailing | Có | Cấm | TopstepX / Tradovate | Uy tín lâu năm (từ 2012) |
| Apex | Phí tháng + phí PA | Intraday Trailing | Không | Cấm | Rithmic / Tradovate | Copy nhiều TK (tới 20 TK) |
| FTMO (CFD) | €155–€1.080, hoàn phí rút 1 | Static 10% | 5%/ngày | Cho phép | MT4 / MT5 / cTrader | Swing trader cần đệm rộng |

```callout variant="success" title="Trader tại Việt Nam (11/2026)" icon="CheckCircle2Icon"
- Việt Nam không bị cấm hay bị áp trần $100K (khác Malaysia, Indonesia, Pakistan). Danh sách ngày 02/11/2026 chặn hơn 45 nước, trong đó có Nga, Belarus, Myanmar, Campuchia, Lào và Philippines.
- Rút qua Crypto (USDT/USDC) hoặc Riseworks sau khi KYC Veriff và gửi hóa đơn cho TradersYard GmbH nhanh hơn chuyển khoản SWIFT.
- Đừng bật VPN/VPS khi giao dịch và hãy lưu lại hóa đơn để kê khai thuế khi cần.
```

<!-- section: id="checklist-va-nguon" icon="BookOpenIcon" subtitle="Tóm tắt cách chọn gói, tránh lỗi kỹ thuật và kiểm chứng quỹ trước khi tăng vốn." -->
## Nguyên tắc, checklist 5 bước và nguồn

Muốn giữ tài khoản qua chu kỳ rút đầu, bạn cần chọn đúng gói và tôn trọng khoảng đệm lỗ thực.

```pillars
[
  {
    "pillarNumber": 1,
    "title": "Ưu tiên gói Standard",
    "badgeColor": "emerald",
    "body": "Phí $49–$339, target 5%, lên Funded bỏ Consistency. Gói này hợp với day trader đánh MES, MNQ và MGC."
  },
  {
    "pillarNumber": 2,
    "title": "Cẩn trọng với Premium",
    "badgeColor": "amber",
    "body": "Mức 40% cộng dồn vĩnh viễn dễ khóa payout ngay sau một ngày lãi đậm. Chỉ chọn khi bạn thật sự cần gấp đôi số hợp đồng."
  },
  {
    "pillarNumber": 3,
    "title": "Thử nhỏ trước",
    "badgeColor": "blue",
    "body": "Chạy thử 1 tài khoản $25K ($49) hoặc $50K ($99) qua chu kỳ rút 10 ngày đầu rồi mới mở lên 5 tài khoản."
  }
]
```

```quote context="Charterm Research Desk, TradersYard"
Chuyện đánh quỹ ăn thua ở số lần bạn rút được tiền thật từ khoảng đệm $3.000 mà không phạm luật. Con số $100K trên màn hình chỉ là mức danh nghĩa.
```

```widget id="TradersyardChecklistCard"
```

### 9.1 Nguồn tư liệu đối chiếu (Q4/2026)

| Nguồn | Thời điểm | Phạm vi dữ liệu |
| --- | --- | --- |
| TradersYard Rules & Symbols | 2026 | tradersyard.com/rules (Standard, Premium, Payout, Live) và 66 mã tại tradersyard.com/symbols. |
| Legal & HelpCenter | 08–11/2026 | Imprint (FN 543439a, ATU77254506), Veriff/Riseworks 48h, Country Restrictions (02/11/2026). |
| FinanceFeeds / GlobeNewswire | 21–22/09/2026 | Ngừng FX/CFD sau 30/09/2026, vốn từ Andromeda Capital Partners và lộ trình B2B. |
| Finance Magnates | 2026 | Biểu phí CME từ 01/01/2026 ($117.120/năm + €610/tháng/sàn), phỏng vấn Mattus & Sonnleithner. |
| FundedTrading & PropFirmsRadar | 09–10/2026 | Review 8,5/10, ví on-chain $65.209/30N, cảnh báo Trustpilot suspended. |
