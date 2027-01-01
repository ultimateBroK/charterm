---
themeColor: "amber"
topicLabel: "Hướng dẫn Thực chiến, CME Futures"
readTime: "11 phút đọc"
sections:
  - id: "vi-sao-re-khong-dong-nghia-de"
    label: "Bài toán $49: GFT vs. TradersYard $25K"
    icon: "ScaleIcon"
    cat: "Chi phí"
  - id: "giai-phau-hop-dong-vang-cme"
    label: "Quy đổi hợp đồng Vàng XAUUSD sang MGC"
    icon: "LayersIcon"
    cat: "Hợp đồng"
  - id: "bo-quy-doi-lot-sang-contract"
    label: "Bộ quy đổi Lot sang MGC ($750 EoD)"
    icon: "CalculatorIcon"
    cat: "Bộ quy đổi"
  - id: "basis-rollover-va-so-lenh-cme"
    label: "4 khác biệt kỹ thuật sàn CME Futures"
    icon: "GitBranchIcon"
    cat: "Cơ chế CME"
  - id: "dong-ho-phien-cme-gio-viet-nam"
    label: "Đồng hồ phiên CME (VN) & cửa sổ tin"
    icon: "ClockIcon"
    cat: "Phiên VN"
  - id: "van-hanh-lenh-va-eod-consistency"
    label: "EoD Trailing, Consistency & co đệm"
    icon: "ShieldCheckIcon"
    cat: "Quản trị"
  - id: "quy-trinh-vao-lenh-mgc-thuc-chien"
    label: "6 bước vào lệnh MGC trên WebTrader"
    icon: "WorkflowIcon"
    cat: "Quy trình"
  - id: "lo-trinh-chuyen-doi-30-ngay"
    label: "Lộ trình 30 ngày chuyển sang $25K"
    icon: "CompassIcon"
    cat: "Lộ trình"
  - id: "checklist-va-nguon"
    label: "Checklist 7 điểm & nguồn kiểm chứng"
    icon: "BookOpenIcon"
    cat: "Checklist"
---

```epigraph kicker="Chuyển từ CFD XAUUSD sang CME Futures, Cập nhật 12/2026" author="Charterm Research Desk" date="3 Tháng 12, 2026"
Rủi ro lớn nhất khi bỏ $49 mua TradersYard $25K nằm ở thói quen quản trị vốn. Bạn quen đệm $2.500 Static, nhưng sang đây chỉ còn $750 EoD Trailing và lệnh nhỏ nhất đã cố định ở 1 MGC (0,10 lot).
```

```keyfacts
[
  {
    "value": "1 MGC = 0,10 lot",
    "label": "10 troy oz, $1/tick, $10/$1 giá",
    "tone": "accent"
  },
  {
    "value": "$49 vs. $79–$158",
    "label": "Phí $25K: TY 1-Step vs. GFT GOAT",
    "tone": "default"
  },
  {
    "value": "$750 vs. $2.500",
    "label": "Max DD: EoD Trailing vs. Static",
    "tone": "warning"
  },
  {
    "value": "$1,00 RT, $0 Swap",
    "label": "Phí 1 MGC (1 GC là $3,00 RT)",
    "tone": "default"
  },
  {
    "value": "04:55 VN, -10/+5p",
    "label": "Đóng lệnh mùa đông & cấm tin Funded",
    "tone": "danger"
  }
]
```

<!-- section: id="vi-sao-re-khong-dong-nghia-de" icon="ScaleIcon" subtitle="Vé thi $49 của TradersYard rẻ hơn một nửa so với GFT, nhưng đệm lỗ thực tế nhỏ hơn 3,3 lần." -->
## Bài toán $49: GFT vs. TradersYard $25K

Gói TradersYard $25K 1-Step Standard có giá $49, không thu phí tháng, không phí kích hoạt và bỏ luôn Daily DD. Nếu bạn quen đánh GFT 2-Step GOAT ($25.000), mức giá đó dễ khiến bạn bấm mua ngay. Khoan thanh toán vội: hãy nhìn vào số tiền tối đa được phép thua (Max DD) thay vì con số $25.000 trên màn hình.

GFT 2-Step GOAT cho bạn **$2.500 đệm lỗ Static (10%)**. TradersYard Standard chỉ cho **$750 EoD Trailing (3%)**, sức chịu lỗ ngang tài khoản CFD $7.500. Tính trên mỗi $1.000 rủi ro thực, GFT khi giảm 50% (~$79 với mã `FIRSTGFT`) tốn $31,6 (giá gốc $158 tốn $63,2), còn TradersYard $49 tốn $65,3.

```widget id="FuturesRiskUnitComparisonChart"
```

TradersYard lợi hơn ở giá mua thấp và chỉ cần thi 1 vòng (+$1.250). Bảng dưới đặt cạnh nhau các luật ảnh hưởng thẳng tới cách bạn đi lệnh ở ba gói $25K.

| Thông số ($25K) | GFT 2-Step GOAT (CFD) | TradersYard Standard | TradersYard Premium |
| --- | --- | --- | --- |
| Phí thi 1 lần ($25K) | ~$158 (~$79 code FIRSTGFT -50%) | $49 ($0/tháng, $0 kích hoạt) | $109 ($0/tháng, $0 kích hoạt) |
| Số vòng & Target | 2 vòng: +$2.000 (8%) / +$1.500 (6%) | 1 vòng: +$1.250 (5%) | 1 vòng: +$1.500 (6%) |
| Daily DD | 4% ($1.000, reset 17:00 EST) | Không có (0% Daily DD) | Không có (0% Daily DD) |
| Max DD | 10% Static ($2.500, sàn $22.500) | 3% EoD Trailing ($750, khóa $25.000) | 4% EoD Trailing ($1.000, khóa $25.000) |
| Phí / $1.000 rủi ro thực | $31,6 (sale $79) / $63,2 (gốc $158) | $65,3 ($49 / $0,75K) | $109,0 ($109 / $1,0K) |
| Đòn bẩy / trần hợp đồng | Eval 1:20, Funded giảm 50% (1:10) | Tối đa 1 Mini (GC) / 10 Micros (MGC) | Tối đa 2 Minis (GC) / 20 Micros (MGC) |
| Lỗ thả nổi & giữ lệnh ngắn | Goat Guard -$500 (2%), giữ >=120s khi Funded | Không giới hạn lỗ thả nổi; tối đa 30% lãi từ lệnh <10s | Không giới hạn lỗ thả nổi; tối đa 30% lãi từ lệnh <10s |
| Consistency & Min Days | Không áp dụng; 3 ngày Eval, 4 ngày Funded (>=$125/ngày) | <40% ở Step 1; bỏ khi Funded (5 ngày >=$75) | <51% ở Step 1; <40% cộng dồn vĩnh viễn khi Funded |
| Tin mạnh & qua đêm/tuần | Đánh tin ±5p (trần lãi 1% = $250); cho giữ qua đêm | Cấm tin -10/+5p (Funded không khớp SL/TP); cấm qua đêm | Cấm tin -10/+5p (Funded không khớp SL/TP); cấm qua đêm |

```callout variant="info" title="Hai bài nền tảng nên đọc song song" icon="CompassIcon"
Bài này chỉ bàn về kỹ thuật chuyển từ CFD XAUUSD sang Futures. Hồ sơ pháp lý TradersYard GmbH và dòng tiền payout 3 chu kỳ nằm ở hai bài sau: TradersYard Futures 2026 So sánh GFT vs. TradersYard $25K
```

<!-- section: id="giai-phau-hop-dong-vang-cme" icon="LayersIcon" subtitle="CME Futures không có 0,01 hay 0,05 lot: bạn chỉ đặt số nguyên hợp đồng MGC hoặc GC." -->
## Quy đổi hợp đồng Vàng XAUUSD sang MGC

Trên MT5 của GFT, bạn nhập lẻ `0,05` hay `0,12 lot XAUUSD` cho vừa mức rủi ro. Sang COMEX (CME Group), bạn chỉ đặt được số nguyên hợp đồng theo hai cỡ là MGC (Micro Gold) và GC (Standard Gold).

```image src="/images/blog/huong-dan-giao-dich-futures-tu-cfd-xauusd-sang-tradersyard-25k/xauusd-sang-mgc-gc-anatomy.jpg" alt="Sơ đồ quy đổi từ Lot XAUUSD CFD sang hợp đồng GC và MGC trên sàn CME COMEX" caption="1 GC = 1,00 lot XAUUSD (100 troy oz = $100/$1 giá); 1 MGC = 0,10 lot (10 troy oz = $10/$1 giá). Trên $25K ($750 EoD), tránh hẳn hợp đồng GC."
```

| Thuộc tính | XAUUSD (CFD, GFT) | MGC (Micro, CME) | GC (Standard, CME) |
| --- | --- | --- | --- |
| Quy mô 1 đơn vị | 1,00 lot = 100 troy oz (lẻ tới 0,01 lot = 1 oz) | 1 MGC = 10 troy oz (không chia nhỏ dưới 1) | 1 GC = 100 troy oz (= 10 MGC) |
| Quy đổi sang CFD Lot | 0,10 lot = 10 oz, 0,05 lot = 5 oz | 1 MGC = đúng 0,10 lot XAUUSD | 1 GC = đúng 1,00 lot XAUUSD |
| Bước giá (Tick) | $0,01/oz (theo feed broker) | $0,10/oz = $1,00 / tick | $0,10/oz = $10,00 / tick |
| Biến động $1,00 giá Vàng | $100 (1 lot), $10 (0,10), $1 (0,01) | $10,00 / hợp đồng ($1 cho mỗi 0,1 giá) | $100,00 / hợp đồng ($10 cho mỗi 0,1 giá) |
| Chi phí giao dịch chuẩn | Spread ~$0,20–$0,60/oz + Comm + Swap | $1,00 RT (TY) + ~1 tick, $0 Swap | $3,00 RT (TY) + ~1 tick, $0 Swap |
| Trần TY $25K Standard | GFT Vàng 1:20 Eval, 1:10 Funded | Tối đa 10 MGC (nên đánh 1–2 MGC) | Tối đa 1 GC (không nên đánh ở $25K vì SL $7,5 là cháy) |

```callout variant="warning" title="Giới hạn lệnh tối thiểu 1 MGC trên tài khoản $25K" icon="AlertTriangleIcon"
Ở GFT, gặp kèo H1 cần SL $12 giá thì bạn hạ xuống 0,04 lot ($48 rủi ro) là xong. Sang CME, tối thiểu phải vào **1 MGC (= 0,10 lot)**. Cũng SL $12 đó, lệnh này ngốn $120 cộng $1 phí, tức **$121** hay 16,1% đệm $750 EoD chỉ sau một kèo. Muốn giữ tài khoản sống, hãy ép SL theo cấu trúc M1/M5 xuống $4,0–$7,5 giá, hoặc đổi sang mã Micro nhẹ hơn.
```

### 2.1 Các hợp đồng Micro dự phòng khi Vàng giãn biên độ

Hôm nào ATR Vàng giãn quá rộng khiến SL 1 MGC vượt ngân sách rủi ro, bốn mã Micro dưới đây giúp bạn giữ nguyên kỷ luật tài khoản:

| Mã hợp đồng | Sở | Tick & giá trị điểm | SL ($25K) | Ghi chú |
| --- | --- | --- | --- | --- |
| MGC (Micro Gold) | COMEX | $1,00 / tick ($0,10), $10 / $1 giá | $4,0–$7,5 ($40–$75) | Dùng thay XAUUSD; nên tránh phiên Á vì thanh khoản mỏng. |
| MNQ (Micro Nasdaq 100) | CME | $0,50 / tick (0,25 pt), $2 / điểm | 20–35 điểm ($40–$70) | Dễ chia nhỏ hơn MGC khi ATR Vàng quá rộng. |
| MES (Micro S&P 500) | CME | $1,25 / tick (0,25 pt), $5 / điểm | 8–14 điểm ($40–$70) | Ít quét râu hơn MGC và MNQ đầu phiên Mỹ. |
| M6E (Micro EUR/USD) | CME | $1,25 / tick (0,0001 = 1 pip) | 20–40 pips ($25–$50) | Hợp khi Vàng nén biên hoặc chờ tin USD gắt. |
| QI / SIL (Silver) | COMEX | QI 2.500 oz ($31,25/tick), SIL 1.000 oz | Quá lớn với đệm $750 EoD | Bỏ qua ở tài khoản $25K vì riêng 1 tick QI đã mất $31,25. |

```divider
```

<!-- section: id="bo-quy-doi-lot-sang-contract" icon="CalculatorIcon" subtitle="Tính số hợp đồng MGC an toàn và tuổi thọ chuỗi thua dựa trên Max DD thực thay vì vốn danh nghĩa." -->
## Bộ quy đổi Lot sang MGC ($750 EoD)

Đừng quen tay tính 1% của $25.000 ($250 một lệnh), vì 3 lệnh thua liên tiếp là bay TradersYard Standard. Bạn hãy lấy **5–10% của Max DD thực** cho mỗi lệnh, tức $37,5–$75 trên gói Standard.

```widget id="FuturesMgcSizingSimulator"
```

<!-- section: id="basis-rollover-va-so-lenh-cme" icon="GitBranchIcon" subtitle="Hết lệch spread giữa các broker, nhưng phải quen Basis, lịch đáo hạn tháng và volume thật." -->
## 4 khác biệt kỹ thuật sàn CME Futures

Bốn khác biệt cơ chế dưới đây là lý do chính khiến trader quen đánh Vàng CFD khớp lệch giá hoặc tốn phí ngay tuần đầu trên COMEX:

1. Độ vênh Basis ($15–$40+): giá GC và MGC thường cao hơn Spot XAUUSD do chi phí vốn và lưu kho (Cost of Carry). Đừng xem `OANDA:XAUUSD` rồi quay sang đặt Limit trên WebTrader; hãy đọc chart trực tiếp trên `COMEX:MGC1!` hoặc đúng tháng đang giao dịch.
2. Lịch đáo hạn và Rollover: hợp đồng MGC/GC tập trung ở 6 tháng G, J, M, Q, V, Z. Trước *First Notice Day* 1–2 tuần, dòng tiền lớn chuyển sang kỳ hạn kế tiếp; đánh cố tháng cũ rất dễ dính giãn spread.
3. Sổ lệnh tập trung (CLOB/DOM): mọi lệnh khớp trên một sổ lệnh duy nhất tại COMEX Globex. Volume là số hợp đồng khớp thật nên Volume Profile, Anchored VWAP và hấp thụ lệnh (Absorption) đáng tin hơn tick volume bên CFD.
4. Phí cố định và $0 Swap: TradersYard thu $0,50 một chiều ($1,00 khứ hồi) cho 1 MGC và $3,00 khứ hồi cho 1 GC, miễn phí qua đêm. Trader vào 25–100 lệnh mỗi tháng tiết kiệm rõ chi phí ma sát so với spread CFD lúc mở cửa phiên Mỹ.

### 4.1 6 tháng giao dịch chính của Vàng COMEX (GC / MGC)

| Ký tự mã | Tháng đáo hạn | Thời điểm Rollover |
| --- | --- | --- |
| G | Tháng 2 | Cuối T1 chuyển sang J (T4) |
| J | Tháng 4 | Cuối T3 chuyển sang M (T6) |
| M | Tháng 6 | Cuối T5 chuyển sang Q (T8) |
| Q | Tháng 8 | Cuối T7 chuyển sang V (T10) |
| V | Tháng 10 | Cuối T9 chuyển sang Z (T12) |
| Z | Tháng 12 | Cuối T11 chuyển sang G (T2 năm sau) |

```widget id="FuturesGoldCostComparisonChart"
```

<!-- section: id="dong-ho-phien-cme-gio-viet-nam" icon="ClockIcon" subtitle="Hai khung giờ phải thuộc theo giờ Việt Nam (UTC+7): nghỉ bảo trì 17:00 ET và cửa sổ tin đỏ TradersYard." -->
## Đồng hồ phiên CME (VN) & cửa sổ tin

Sàn COMEX Globex mở 23 giờ mỗi ngày, từ Chủ nhật 18:00 ET tới Thứ Sáu 17:00 ET, nghỉ bảo trì 60 phút mỗi ngày lúc 17:00–18:00 ET. TradersYard chốt số dư cuối ngày đúng 17:00 EST/EDT để tính EoD Trailing DD, và bạn phải đóng hết lệnh trước mốc đó.

```image src="/images/blog/huong-dan-giao-dich-futures-tu-cfd-xauusd-sang-tradersyard-25k/dong-ho-phien-cme-gio-viet-nam.jpg" alt="Đồng hồ phiên giao dịch COMEX Gold Futures ánh xạ sang giờ Việt Nam UTC+7" caption="Phiên Vàng Futures theo giờ VN (mùa đông): khung đẹp nhất rơi vào 20:20–23:30 tối, hạn đóng sạch lệnh là 04:55 sáng hôm sau (03:55 mùa hè Mỹ)."
```

| Phiên / sự kiện | Giờ Mỹ (ET) | VN (Mùa đông) | VN (Mùa hè) | Ghi chú |
| --- | --- | --- | --- | --- |
| Mở ngày CME | 18:00 ET | 06:00 sáng | 05:00 sáng | Mới mở lại sau 60 phút bảo trì nên spread hay giãn 2–4 tick. |
| Phiên Á | 18:00–02:00 ET | 06:00–14:00 | 05:00–13:00 | Sổ lệnh MGC mỏng hơn CFD Spot, chỉ nên đánh khi M15 rõ cấu trúc. |
| London Killzone | 03:00–05:00 ET | 15:00–17:00 | 14:00–16:00 | Thanh khoản bắt đầu dày, hợp đánh quét đỉnh hoặc đáy phiên Á. |
| COMEX Pit & NY Open | 08:20–11:30 ET | 20:20–23:30 | 19:20–22:30 | Thanh khoản dày nhất ngày (spread ~1 tick), khung giờ đẹp nhất cho trader VN. |
| Cửa sổ cấm tin Funded TY | -10p đến +5p | Thường 20:30 / 02:00 | Thường 19:30 / 01:00 | Funded TY không khớp cả SL lẫn TP trong suốt 15 phút này. |
| Hạn đóng hết lệnh (Flatten) | 16:55 ET | 04:55 hôm sau | 03:55 hôm sau | Đóng hết lệnh trước 17:00 ET để qua giờ nghỉ 60 phút và chốt EoD. |

<!-- section: id="van-hanh-lenh-va-eod-consistency" icon="ShieldCheckIcon" subtitle="Không có Daily DD giúp tránh bị sút vì giật râu, nhưng lại dễ cháy trọn $750 nếu thiếu trần lỗ tự đặt." -->
## EoD Trailing, Consistency & co đệm

```widget id="FuturesEodRulesGrid"
```

```widget id="Futures25kPassTrajectoryChart"
```

```callout variant="warning" title="Co đệm rủi ro sau payout đầu tiên (50% Carry-Forward)" icon="AlertTriangleIcon"
Khi Funded Standard đóng phiên trên $25.750, sàn EoD khóa cứng tại $25.000. Giả sử bạn đánh lên $26.000 rồi rút tối đa 50% ($500, thực nhận $300 × 100% + $200 × 90% = $480), số dư về $25.500 trong khi sàn vẫn ở $25.000. Đệm lỗ lúc này co từ $750 còn **$500**. Sau mỗi lần rút, bạn nên đánh đúng 1 MGC (SL <= $5,0 = $50) cho đến khi số dư vượt lại $25.750.
```

Trên TradersYard WebTrader, bạn hãy gắn sẵn mẫu OCO Bracket (SL và TP tự động) để phòng rớt mạng. Về thời gian giữ lệnh, GFT Funded hủy lãi nếu đóng dưới 120 giây, còn TradersYard cho đóng sau **10 giây** (lệnh dưới 10 giây chỉ được chiếm tối đa 30% tổng lãi).

```divider
```

<!-- section: id="quy-trinh-vao-lenh-mgc-thuc-chien" icon="WorkflowIcon" subtitle="Quy đổi một kèo quét thanh khoản + phá cấu trúc M5 quen thuộc thành lệnh 1 MGC chuẩn COMEX." -->
## 6 bước vào lệnh MGC trên WebTrader

```image src="/images/blog/huong-dan-giao-dich-futures-tu-cfd-xauusd-sang-tradersyard-25k/quy-trinh-lenh-mgc-webtrader.jpg" alt="Chu trình 6 bước vào lệnh Micro Gold MGC trên TradersYard WebTrader" caption="Sáu bước từ tắt VPN, lọc tin đỏ -10/+5p, đọc COMEX:MGC1!, định cỡ 1 MGC (SL <= $7,5) tới đóng phẳng trước 04:55 sáng VN."
```

Xét một kèo tối phiên Mỹ lúc 21:05 giờ VN khi số dư đang là $25.360, sàn EoD ở $24.610 (còn $750 đệm). Lệnh đi 1 MGC và mang về R:R thực 1:2,44 (+$149 sau phí):

```widget id="FuturesSampleTradeCard"
```

<!-- section: id="lo-trinh-chuyen-doi-30-ngay" icon="CompassIcon" subtitle="Dùng gói $49 làm bài test có kiểm soát thay vì dồn ngân sách lớn ngay từ đầu." -->
## Lộ trình 30 ngày chuyển sang $25K

Dữ liệu ví on-chain từ *FundedTrading* (11/2026) cho thấy GFT trả khoảng **$1,16M trong 30 ngày** (1.825 lệnh, Score 94). Nhánh Futures của TradersYard (từ 01/2026) còn nhỏ hơn nhiều ở mức **$65.209 trong 30 ngày** (39 lệnh, Score 74), trong khi Trustpilot đang tạm đình chỉ rà soát. Vì vậy bạn nên đi theo 3 chặng:

1. Ngày 1–7 luyện trên Paper hoặc Bar Replay: chưa vội mua thi. Tập đọc `COMEX:MGC1!` khung 20:20–23:30 VN, giữ quy tắc SL <= $7,5 và tự tập nghỉ khi chạm +$420 hoặc -$150.
2. Ngày 8–20 mua 1 gói $25K Standard ($49): tránh chọn Premium kẻo dính Consistency vĩnh viễn khi Funded. Đánh đúng 1 MGC qua 4–6 phiên xanh để vượt mục tiêu +$1.250.
3. Ngày 21–30+ làm KYC Veriff và rút thử: đủ 5 ngày lãi >= $75 và chạm +1% ($25.250+) sau chu kỳ 10 ngày thì rút thử qua Crypto (USDC/USDT) hoặc Riseworks để tự kiểm chứng tốc độ chi trả trước khi lên $50K–$100K.

### 8.1 Chọn chuyển hẳn, ở lại GFT, hay chạy song song?

```pillars
[
  {
    "pillarNumber": 1,
    "title": "Chuyển sang TradersYard $25K",
    "badgeColor": "emerald",
    "body": "Hợp nếu bạn đánh trong ngày buổi tối VN (20:20–23:30), giữ lệnh từ 1 phút tới vài giờ (né luật <120s của GFT), thích thi 1 vòng $49 và sổ lệnh CME."
  },
  {
    "pillarNumber": 2,
    "title": "Giữ nguyên GFT 2-Step GOAT",
    "badgeColor": "amber",
    "body": "Hợp nếu bạn đánh Swing qua đêm hoặc cuối tuần, cần SL rộng $12–$20 với lot lẻ 0,03–0,05, hay ưu tiên đệm $2.500 Static và payout $1,16M/tháng."
  },
  {
    "pillarNumber": 3,
    "title": "Chạy song song Hybrid",
    "badgeColor": "blue",
    "body": "Giữ GFT $25K cho kèo H4/D1 qua tuần, kèm thêm 1 gói TradersYard $25K ($49) chuyên đánh M5 NY Open bằng 1 MGC để xoay vòng payout mỗi 10 ngày."
  }
]
```

```divider
```

<!-- section: id="checklist-va-nguon" icon="BookOpenIcon" subtitle="Rà lại bảy mục này trước khi mở WebTrader mỗi tối để không mất tài khoản vì lỗi kỹ thuật." -->
## Checklist 7 điểm & nguồn kiểm chứng

```widget id="FuturesChecklistCard"
```

```quote context="Charterm Research Desk, Ghi chú chuyển đổi CFD sang Futures"
Đổi sang CME Futures không ép bạn đổi cách đọc Price Action. Bạn chỉ cần đổi thước đo từ Lot sang MGC, đóng sạch lệnh trước 04:55 sáng giờ VN và tôn trọng đệm $750 EoD.
```

### 9.1 Nguồn tư liệu đối chiếu (Q4/2026)

| Nguồn kiểm chứng | Thời điểm | Phạm vi dữ liệu |
| --- | --- | --- |
| CME Group, MGC & GC Specs | Q4/2026 | Quy mô 10 oz vs. 100 oz, Tick $0,10/oz ($1 vs. $10), 6 tháng G/J/M/Q/V/Z, nghỉ 17:00–18:00 ET. |
| TradersYard Official Rules | 11–12/2026 | $25K Standard ($49, 5%/3% EoD, $930 cap) & Premium ($109, 6%/4% EoD), phí $1,00 RT Micro, cấm tin -10/+5p, 50% Carry-Forward & Move to Live. |
| Goat Funded Trader Help Center | 11–12/2026 | 2-Step GOAT: Target 8%/6%, 10% Static DD, 4% Daily DD, Goat Guard 2% (-$500), giảm 50% đòn bẩy Funded, giữ lệnh 120s, tin ±5p trần 1%. |
| FundedTrading On-Chain Tracker | 11/2026 | Payout 30N: GFT $1,16M (Score 94) vs. TradersYard $65.209 (Score 74, Futures từ 01/2026, Trustpilot tạm đình chỉ). |
