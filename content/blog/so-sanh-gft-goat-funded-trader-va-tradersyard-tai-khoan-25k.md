---
themeColor: "amber"
readTime: "9 phút đọc"
sections:
  - id: "tong-quan-hai-quy"
    label: "Tổng quan: CFD vs. CME Futures"
    icon: "ScaleIcon"
    cat: "Hai mô hình"
  - id: "bang-thong-so-25k"
    label: "Bảng thông số 4 gói $25.000"
    icon: "BarChart3Icon"
    cat: "Thông số $25K"
  - id: "bo-mo-phong-sizing-25k"
    label: "Mô phỏng vào lệnh $25.000"
    icon: "CalculatorIcon"
    cat: "Sizing thực tế"
  - id: "khac-biet-quan-tri-rui-ro"
    label: "Sức chịu lỗ, đòn bẩy & Goat Guard"
    icon: "ShieldAlertIcon"
    cat: "Quản trị rủi ro"
  - id: "khac-biet-thoi-gian-va-tin-tuc"
    label: "Giữ lệnh, tin mạnh & qua tuần"
    icon: "ClockIcon"
    cat: "Thời gian & tin tức"
  - id: "dong-tien-payout-3-chu-ky"
    label: "Dòng tiền payout 3 chu kỳ"
    icon: "CoinsIcon"
    cat: "Payout $25K"
  - id: "ma-tran-chon-quy"
    label: "Chọn quỹ theo phong cách đánh"
    icon: "GitBranchIcon"
    cat: "Quyết định"
  - id: "checklist-va-nguon"
    label: "3 quy tắc chuyển quỹ & nguồn"
    icon: "BookOpenIcon"
    cat: "Thực hành & nguồn"
---

```epigraph kicker="SO SÁNH QUỸ PROP, TÀI KHOẢN $25.000" themeColor="amber" author="Charterm Research Desk, GFT CFD vs. TradersYard Futures"
Cùng bỏ tiền mua gói $25.000, nhưng hai quỹ mở ra hai sân chơi khác hẳn. GFT cho đệm lỗ $2.500 kèm Goat Guard -$500 và buộc giữ lệnh trên 2 phút; TradersYard chỉ cấp $750 đệm EoD trên CME nhưng bỏ hẳn Daily Drawdown.
```

```keyfacts
[
  {
    "value": "$1,16M / $65,2K",
    "label": "Payout on-chain 30N (GFT / TY)",
    "tone": "accent"
  },
  {
    "value": "$2.500 / $750",
    "label": "Max DD thực trên TK $25K",
    "tone": "default"
  },
  {
    "value": "-$500 / 0%",
    "label": "Goat Guard GFT vs. Daily TY",
    "tone": "warning"
  },
  {
    "value": "120s / 10s",
    "label": "Ngưỡng giữ lệnh tối thiểu",
    "tone": "default"
  },
  {
    "value": "MT5 / Web",
    "label": "Nền tảng & hỗ trợ EA/VPS",
    "tone": "default"
  }
]
```

<!-- section: id="tong-quan-hai-quy" icon="ScaleIcon" subtitle="Hai quỹ chạy trên hai cơ chế khớp lệnh khác nhau, nên cách đặt lệnh cũng cần tách riêng." -->
## Tổng quan: CFD vs. CME Futures

Đặt Goat Funded Trader (GFT) cạnh TradersYard thực ra là cân nhắc giữa hai cách chơi: đánh CFD đa tài sản với đệm lỗ rộng, hay đánh hợp đồng tương lai CME có phí giao dịch thấp.

```widget id="GftTySummaryCardsGrid"
```

<!-- section: id="bang-thong-so-25k" icon="BarChart3Icon" subtitle="Đối chiếu phí thi, mục tiêu, giới hạn lỗ và điều kiện rút của GFT (2-Step GOAT, 1-Step) với TradersYard (Standard, Premium)." -->
## Bảng thông số 4 gói $25.000

Bảng dưới đặt bốn gói $25.000 cạnh nhau. Đừng chỉ nhìn giá thi: ba chỗ quyết định cách đánh nằm ở Max DD, Goat Guard và tần suất rút tiền.

| Tiêu chí ($25.000) | GFT 2-Step GOAT | GFT 1-Step | TY Standard | TY Premium |
| --- | --- | --- | --- | --- |
| Phí thi (niêm yết / giảm giá) | ~$158 (~$79, mã FIRSTGFT -50%) | ~$213 (~$149, mã FT30 -30%) | $49 ($0/tháng, $0 kích hoạt) | $109 ($0/tháng, $0 kích hoạt) |
| Mục tiêu lợi nhuận | Vòng 1: $2.000 (8%), Vòng 2: $1.500 (6%) | Vòng 1: $2.500 (10%) | Vòng 1: $1.250 (5%) | Vòng 1: $1.500 (6%) |
| Lỗ ngày (Daily DD) | 4% ($1.000, reset 17:00 EST) | 3% ($750, hoặc 2% lúc checkout) | Không có (0%) | Không có (0%) |
| Lỗ tối đa (Max DD) | 10% Static ($2.500, sàn $22.500) | 6% Static ($1.500, sàn $23.500) | 3% EoD Trailing ($750, khóa ở $25K) | 4% EoD Trailing ($1.000, khóa ở $25K) |
| Lỗ thả nổi (Floating) | Goat Guard 2% (-$500) trên Funded | Goat Guard 2% (-$500) trên Funded | Không (xét EoD 17:00 EST) | Không (xét EoD 17:00 EST) |
| Đòn bẩy / Hợp đồng | Eval FX 1:100, Vàng/Chỉ số 1:20; lên Funded giảm còn nửa | Eval FX 1:100, Vàng/Chỉ số 1:20; lên Funded giảm còn nửa | Tối đa 1 Mini hoặc 10 Micros ($0 Swap) | Tối đa 2 Minis hoặc 20 Micros ($0 Swap) |
| Ngày lãi tối thiểu | 3 ngày Eval; 4 ngày Funded (>=0,5%, $125) | 3 ngày Eval; 4 ngày Funded (>=0,5%, $125) | 0 ngày Eval; 5 ngày Funded (>=0,3%, $75) | Không yêu cầu ở cả Eval lẫn Funded |
| Consistency | Không có | Không có | < 40% ở Step 1; bỏ khi Funded | < 51% ở Step 1; < 40% cộng dồn vĩnh viễn khi Funded |
| Chu kỳ & trần rút | 14 ngày; chia 80% (add-on 100%); 2 kỳ đầu trần 6% ($1.500) | 14 ngày; chia 80% (add-on 100%); 2 kỳ đầu trần 6% ($1.500) | 10 ngày; rút 50% bậc 100/90%; trần $930 net | 10 ngày; rút 50% bậc 100/90%; trần $1.830 net |
| Mở rộng vốn | Scaling Plan lên tới $2.000.000 | Scaling Plan lên tới $2.000.000 | Sau 3 kỳ xét Move to Live (góp tối đa $375) | Sau 3 kỳ xét Move to Live (góp tối đa $500) |

```widget id="GftTradersyard25kRiskChart"
```

```image src="/images/blog/so-sanh-gft-goat-funded-trader-va-tradersyard-tai-khoan-25k/so-sanh-von-rui-ro-25k.png" alt="So sánh định lượng vốn rủi ro thực tế, mục tiêu vòng 1 và phân bổ payout +$2.000 trên tài khoản $25.000 giữa GFT và TradersYard" caption="GFT 2-Step GOAT cấp Max DD $2.500 (gấp 3,3 lần mức $750 của TradersYard Standard), nhưng thêm Vòng 2 và Goat Guard -$500. Biểu đồ bên phải tính số tiền thực nhận khi lãi +$2.000 trong một chu kỳ rút Funded."
```

```divider
```

<!-- section: id="bo-mo-phong-sizing-25k" icon="CalculatorIcon" subtitle="Chọn mã giao dịch và mức rủi ro USD để xem khối lượng lot, số hợp đồng Micro và số lệnh thua chịu được." -->
## Mô phỏng vào lệnh $25.000

Cùng một mức cắt lỗ tính bằng USD, TradersYard chạm trần Max DD nhanh hơn nhiều vì đệm chỉ có $750 hoặc $1.000. Chọn mã và mức rủi ro bên dưới để tự kiểm tra.

```widget id="GftTy25kSimulator"
```

<!-- section: id="khac-biet-quan-tri-rui-ro" icon="ShieldAlertIcon" subtitle="Hai điểm rủi ro toán học khiến trader quen đánh GFT dễ mất tài khoản TradersYard ngay tuần đầu, và ngược lại." -->
## Sức chịu lỗ, đòn bẩy & Goat Guard

### 4.1 Đệm lỗ $2.500 vs. $750 và đòn bẩy GFT giảm một nửa

Cùng đặt $150 rủi ro mỗi lệnh, GFT 2-Step GOAT ($2.500 Static DD) chịu được 16,7 lệnh thua liên tiếp, còn TradersYard Standard ($750 EoD) chỉ chịu nổi 5 lệnh. Sang TradersYard $25K, bạn phải hạ rủi ro xuống $50–$75 một lệnh và chỉ nên đánh Micro (`MGC`, `MNQ`, `MES`).

- GFT cắt đòn bẩy xuống một nửa khi lên Funded: Forex từ `1:100` còn `1:50`, Vàng và Chỉ số từ `1:20` còn `1:10`.
- Trên tài khoản $25K Funded, đòn bẩy 1:10 cho sức mua danh nghĩa $250.000. Ở vùng giá Vàng $2.650–$4.000/oz, trần mở lệnh rơi vào khoảng 0,6–0,9 lot XAUUSD.
- TradersYard không giới hạn bằng tỷ lệ đòn bẩy mà khóa cứng số hợp đồng: tối đa 1 Mini hoặc 10 Micros (Standard), 2 Minis hoặc 20 Micros (Premium).

### 4.2 Goat Guard (-$500) vs. 0% Daily Drawdown

```callout variant="warning" title="Cơ chế Goat Guard trên GFT Funded $25K" icon="AlertTriangleIcon"
GFT theo dõi tổng lỗ thả nổi trên các gói Funded (trừ gói Instant và Pay Later). Khi tổng âm chạm **2% (-$500)**, lần đầu lệnh có thể bị cắt kèm cảnh báo và tỷ lệ chia rớt từ 80% xuống 50%; lần thứ hai tài khoản bị khóa. Nếu mua tùy chọn 1% Floating Loss Limit để giảm phí thi, ngưỡng hạ còn -$250 và khóa ngay lần đầu. TradersYard không có Goat Guard lẫn Daily DD, quỹ chỉ kiểm tra sàn EoD lúc 17:00 EST.
```

<!-- section: id="khac-biet-thoi-gian-va-tin-tuc" icon="ClockIcon" subtitle="Cùng một setup vào lệnh có thể hợp lệ ở quỹ này nhưng bị xóa lãi ở quỹ kia." -->
## Giữ lệnh, tin mạnh & qua tuần

```image src="/images/blog/so-sanh-gft-goat-funded-trader-va-tradersyard-tai-khoan-25k/kich-ban-lenh-25k-xau-mnq.png" alt="So sánh tuổi thọ lệnh và độ tương thích theo phong cách giao dịch trên tài khoản $25.000 giữa GFT và TradersYard" caption="Bên trái: để chịu 10 lệnh thua liên tiếp, TradersYard đòi hỏi rủi ro quanh $75/lệnh; GFT cần lưu ý ngưỡng Goat Guard -$500. Bên phải: điểm tương thích cho 5 phong cách giao dịch."
```

```widget id="GftTyHiddenCostsGrid"
```

<!-- section: id="dong-tien-payout-3-chu-ky" icon="CoinsIcon" subtitle="Ước tính tiền thực nhận sau 30–42 ngày nếu bạn kiếm đều +$1.500 mỗi chu kỳ trên TK $25.000 Funded." -->
## Dòng tiền payout 3 chu kỳ

Tỷ lệ chia 100% ($300 đầu) rồi 90% của TradersYard trông cao hơn mức 80% bên GFT. Tuy nhiên tiền thực nhận về ví còn chịu cơ chế giữ lại 50% Carry-Forward và trần rút từng kỳ.

```widget id="GftTradersyard25kPayoutChart"
```

```widget id="GftTyVnLimitsGrid"
```

<!-- section: id="ma-tran-chon-quy" icon="GitBranchIcon" subtitle="Ưu tiên quỹ khớp với thói quen giữ lệnh và công cụ bạn dùng hàng ngày thay vì chạy theo mã giảm giá." -->
## Chọn quỹ theo phong cách đánh

Bảng dưới tóm tắt quỹ phù hợp nhất cho từng kiểu giao dịch phổ biến ở mức vốn $25.000.

| Phong cách trader | Quỹ phù hợp | Lý do chính |
| --- | --- | --- |
| Scalper nhanh (< 2 phút/lệnh) | TradersYard $25K | GFT Funded xóa lãi lệnh dưới 120 giây (lệnh thua vẫn tính). TradersYard chỉ đặt trần 30% cho lệnh dưới 10 giây. |
| Swing H4/D1 qua cuối tuần | GFT $25K | GFT cho giữ qua đêm và cuối tuần (tránh mở 3h cuối T6, đóng 3h đầu T2). TradersYard cấm giữ qua đêm Futures. |
| Day trader phiên Mỹ (MNQ/MES/MGC) | TradersYard Standard | Phí $49, thi 1 vòng 5%, 0% Daily DD, khớp tập trung trên CME và không có Goat Guard. |
| Dùng MT5, EA tự viết & VPS | GFT $25K | GFT hỗ trợ MT5/cTrader/TradeLocker và EA riêng. TradersYard dùng WebTrader/App nội bộ, cấm VPN/VPS. |
| Đánh tin tức & nhiều lệnh cùng lúc | GFT $25K (size nhỏ) | GFT cho đánh tin (trần lãi 1% = $250/sự kiện), Max DD $2.500 nhưng tổng lỗ thả nổi không chạm -$500. TradersYard cấm tin -10/+5 phút. |
| Ưu tiên lịch sử chi trả dài hạn | GFT $25K | GFT đạt Payout Score 94/100 ($1,16M/30N), Trustpilot 4,8 sao. TradersYard đạt 74/100 và Trustpilot đang tạm đình chỉ. |

```divider
```

<!-- section: id="checklist-va-nguon" icon="BookOpenIcon" subtitle="Ghi nhớ ba điểm này nếu bạn đánh song song hoặc chuyển từ quỹ này sang quỹ kia ở cỡ vốn $25.000." -->
## 3 quy tắc chuyển quỹ & nguồn

```pillars
[
  {
    "pillarNumber": 1,
    "title": "Tính rủi ro theo Max DD",
    "badgeColor": "amber",
    "body": "GFT 2-Step GOAT ($2.500 DD) chịu được $125–$150/lệnh nếu tổng âm thả nổi dưới -$500. Sang TradersYard Standard ($750 DD), hạ về $50–$75/lệnh bằng 1 MGC hoặc 1–2 MNQ."
  },
  {
    "pillarNumber": 2,
    "title": "Tách luật 120s và 17:00 EST",
    "badgeColor": "emerald",
    "body": "Đừng chốt tay trong 45 giây trên GFT Funded kẻo mất lãi kỳ rút. Trên TradersYard, đóng lệnh trước 16:55 EST và tắt VPN/VPS."
  },
  {
    "pillarNumber": 3,
    "title": "Test thực tế bằng phí $49–$79",
    "badgeColor": "blue",
    "body": "GFT (FIRSTGFT ~$79) và TradersYard Standard ($49) đều có phí vào cửa thấp ở size $25K. Dùng lượt thi đầu để kiểm tra trượt giá và tốc độ payout trước khi nâng size."
  }
]
```

```quote context="Charterm Research Desk, GFT vs. TradersYard ($25K)"
GFT $25K ăn điểm ở đệm lỗ rộng, cho giữ swing qua tuần và lịch sử trả $1,16M mỗi tháng. TradersYard $25K hấp dẫn nhờ giá thi $49, không có Daily DD và sổ lệnh CME. Chọn ngược với thói quen giữ lệnh mới là chỗ dễ mất tiền nhất.
```

Tóm lại: hãy chọn **GFT 2-Step GOAT** nếu bạn đánh swing, đánh tin hoặc dùng MT5 kèm EA (nhớ canh Goat Guard -$500 và giữ lệnh trên 120 giây). Hãy chọn **TradersYard $25K Standard** nếu bạn đánh trong ngày trên CME Micros với phí $49 và không muốn dính Daily DD (nhớ tắt VPN/VPS và đứng ngoài khi ra tin đỏ).

### 8.1 Nguồn tư liệu kiểm chứng (Q4/2026)

| Nguồn | Thời điểm | Phạm vi dữ liệu |
| --- | --- | --- |
| Goat Funded Trader HelpCenter | 02/12/2026 | help.goatfundedtrader.com: 2-Step GOAT, 1-Step, Instant Daily, 2-Step Premium, Goat Guard (2% / 1% Floating), Leverage (1:100 -> 1:50 Funded). |
| TradersYard Rules & HelpCenter | 11/2026 | tradersyard.com/rules (Standard & Premium $25K–$150K, EoD Trailing 3–4%, 50% Carry-Forward, Move to Live) và Country Restrictions (02/11/2026). |
| FundedTrading Reviews & Trackers | Q3–Q4/2026 | GFT (8,2/10, Payout Score 94, $1,16M/30N) và TradersYard (8,5/10, Payout Score 74, $65,2K/30N), chi tiết rule dưới 120s và phí. |
| PropTradingVibes / ProEA / PropFirmsRadar | 09–10/2026 | Giá niêm yết $25K GFT 2-Step GOAT (~$158), trần 6% ở 2 lần rút đầu của GFT, cảnh báo Trustpilot của TradersYard. |
