---
themeColor: "indigo"
readTime: "13 phút đọc"
sections:
  - id: "kiem-toan-va-diem-sua-12-2026"
    label: "Kiểm toán 10–12/2026: 5 điểm cập nhật"
    icon: "FileSearchIcon"
    cat: "Kiểm toán 12/2026"
  - id: "so-sanh-nhanh-4-quy"
    label: "Đối chiếu 4 quỹ và 6 quy tắc tốn tiền"
    icon: "ScaleIcon"
    cat: "So sánh 4 quỹ"
  - id: "co-che-drawdown-song-con"
    label: "Drawdown: 4 sàn tổng và bộ mô phỏng"
    icon: "CalculatorIcon"
    cat: "Cơ chế Drawdown"
  - id: "dong-ho-reset-gio-viet-nam"
    label: "Giờ reset tại Việt Nam và lịch DST"
    icon: "ClockIcon"
    cat: "Đồng hồ giờ VN"
  - id: "ho-so-ftmo-va-the5ers"
    label: "Hồ sơ FTMO và The5ers: cỡ 50K–100K"
    icon: "ShieldCheckIcon"
    cat: "FTMO & The5ers"
  - id: "ho-so-gft-va-e8-markets"
    label: "Hồ sơ GFT và E8 Markets: luật kỹ thuật"
    icon: "LayersIcon"
    cat: "GFT & E8 Markets"
  - id: "rui-ro-doi-tac-va-trustpilot"
    label: "Chi phí trên $1K DD và Trustpilot"
    icon: "ShieldAlertIcon"
    cat: "Rủi ro & Trustpilot"
  - id: "giai-dap-8-mau-thuan"
    label: "8 mâu thuẫn đã đối chiếu lại"
    icon: "CheckCircle2Icon"
    cat: "8 Mâu thuẫn"
  - id: "ma-tran-chon-quy-va-nguon"
    label: "Chọn quỹ theo phong cách và nguồn gốc"
    icon: "CompassIcon"
    cat: "Chọn quỹ & Nguồn"
---

<!-- section: id="kiem-toan-va-diem-sua-12-2026" icon="FileSearchIcon" subtitle="Rà soát 32 gói của 4 quỹ từ 10/2026 đến 05/12/2026" -->
## Kiểm toán 10/2026 → 12/2026: 5 điểm đã cập nhật

```epigraph kicker="Lưu ý pháp lý" icon="AlertTriangleIcon" author="Charterm Research Desk, 05/12/2026" date="Gốc 16–29/10/2026"
Mọi tài khoản ở GFT, FTMO, The5ers và E8 đều là mô phỏng (simulated accounts): bạn mua hợp đồng đánh giá, không quản lý tiền thật từ ngày đầu.
```

Số liệu lấy từ Help Center của 4 quỹ (16/10/2026) và giờ server MT5 đo ngày 29/10/2026. Đợt rà soát 05/12/2026 cập nhật toàn bộ theo giờ mùa đông và luật mới.

```keyfacts
[
  {
    "value": "4 quỹ, 32 gói",
    "label": "GFT, FTMO, The5ers, E8 (10/2026 → 05/12/2026)",
    "tone": "accent"
  },
  {
    "value": "05:00 / 06:00",
    "label": "Reset VN mùa đông: GFT/5ers/E8, FTMO"
  },
  {
    "value": "$4.000/ngày",
    "label": "Trần lãi funded mới trên challenge chính GFT"
  },
  {
    "value": "max(Bal, Eq)",
    "label": "Công thức ngày của The5ers & GFT (≠ $ cố định)"
  },
  {
    "value": "4,8 vs. Flagged",
    "label": "Trustpilot 12/2026: FTMO/5ers, GFT ~3,5, E8 ẩn",
    "tone": "warning"
  }
]
```

### 1.1 5 thay đổi chính từ tháng 10 sang tháng 12/2026

5 điểm thay đổi giữa bản tháng 10 và đợt kiểm chứng 05/12/2026:

| Hạng mục | Bản gốc (16–29/10/2026) | Xác thực (05/12/2026) | Trạng thái |
| --- | --- | --- | --- |
| Công thức Daily Loss The5ers | Ghi 'chưa công bố công thức' (Mục #1) | Dùng max(Balance, Equity) lúc 00:00 EET trừ X%, cùng họ với GFT | Đã xác minh |
| GFT: cap $4.000 và gói mới | Ghi $3.000/ngày; chưa có Instant Daily & 2-Step Premium | Nâng trần funded lên $4.000/ngày (challenge chính); thêm 2-Step Premium (85% split) & Instant Daily (3% trailing khóa vốn gốc, rút sau 24h) | Cập nhật mới |
| Giờ reset tại Việt Nam | Đo 29/10/2026 (Mỹ còn DST): GFT/E8 04:00, The5ers 05:00, FTMO 06:00 | Từ 01/11/2026 Mỹ hết DST: GFT, E8 (UTC+2) và The5ers (EET UTC+2) về 05:00 VN; FTMO (CET UTC+1) giữ 06:00 VN | Đã chuyển mùa |
| E8: Classic v.2, ELEV8 & VN | Chưa rõ ELEV8; tưởng Classic đã bỏ; thiếu trần KYC VN | ELEV8 ngừng; Classic (v.2) quay lại (4% static, đủ 5 dòng 1-Phase); Signature/Zero tối đa 4 payout; KYC VN trần $200K E8 One & hạn chế CME Futures | Cập nhật 05/12 |
| Uy tín chi trả & Trustpilot | Chưa đối chiếu hồ sơ đánh giá độc lập ngoài trang bán | FTMO 4,8/5 (59K+ review), The5ers 4,8/5 (46K+ review), GFT ~3,5/5 (tranh chấp copy/VPN), E8 tạm ẩn điểm (PropFirmMatch 4,8/5) | Bổ sung 12/2026 |

```callout variant="warning" title="Luật áp theo ngày mua" icon="AlertTriangleIcon"
Các đợt đổi luật như FTMO Consistency 50% (12/10/2026), GFT cấm VPN/VPS kèm giữ lệnh 1 phút (06/10/2026), GFT 1-Step daily 3% (01/08/2026) hay E8 Signature 150K (01/10/2026) đều tính từ lúc bạn kích hoạt đơn. Chụp lại trang Checkout trước khi trả tiền.
```

<!-- section: id="so-sanh-nhanh-4-quy" icon="ScaleIcon" subtitle="32 gói đặt cạnh nhau từ target, drawdown đến Trustpilot" -->
## Đối chiếu 4 quỹ trên 14 chỉ tiêu và 6 quy tắc tốn tiền

Phí thi và tỷ lệ chia 80%–100% chỉ là bề mặt. Thứ thật sự quyết định bạn giữ được tiền hay không là công thức tính sàn ngày, kiểu trailing và các trần lãi ẩn.

| Chỉ tiêu | Goat Funded Trader | FTMO | The5ers | E8 Markets |
| --- | --- | --- | --- | --- |
| Gói đang bán | 2-Step Standard/GOAT/Premium, 1-Step, GOAT BLITZ, Pay Later + 7 gói Instant (gồm Instant Daily) | 2-Step, 1-Step, Instant (+ Futures Growth / Pro) | High Stakes (New & Classic), Growth (Pro & Hyper), Bootcamp, Summer Plan (+ Futures) | E8 One, E8 Pro, E8 Classic (v.2), E8 Signature, E8 Zero (5 dòng 1-Phase SimFi™) |
| Target lợi nhuận | 2-Step: 10%/5%, GOAT: 8%/6%, Premium: 8%/5–6%, 1-Step: 10%, Blitz: 3%, Instant: không | 2-Step: 10%/5%, 1-Step: 10%, Instant: không, Futures: $3K/$6K/$9K | HS: 10%/5% (New) hoặc 8%/5% (Classic), Growth: 10%, Bootcamp: 6%×3 | One: 6–21% (1,5× DD), Pro: 8%, Classic v.2: 8%, Signature: 6%, Zero: 6–6,75% |
| Sàn ngày (Daily) | 5% (2-Step), 3–5% (Premium), 3% (1-Step từ 01/08/2026, Blitz, Instant), $30 cố định (Goat $1) | 5% (2-Step), 3% (1-Step, Instant), Futures Growth eval: không | 5% (HS 2,5K–25K), 4% (HS 50K–100K), 3% (Growth/Summer), 3% soft (Hyper/Bootcamp funded) | One: 3–9,2% (hard), Pro: 2,5% (hard), Classic v.2: 2% hoặc Không, Signature: 2% Daily Pause (soft) |
| Sàn tổng (Max Loss) | 10% static (2-Step/Premium), 6% static (1-Step), 5% trailing (Blitz/HERO), 3% trailing khóa vốn gốc (Instant Daily) | 2-Step: 10% static, 1-Step: 10% EOD trailing, Instant: 10% trailing balance (không reset) | HS: 10% static (8% ở 50K–100K), Growth: 6% static, Bootcamp: 5%/4%, Futures: 4% EOD | One: 4–14% dynamic (khóa vốn gốc), Pro: 6–10% static, Classic v.2: 4% static vĩnh viễn, Signature/Zero: 3–4% EOD |
| Công thức ngày | max(Balance, Equity) lúc 17:00 NY trừ X% | Balance lúc 00:00 CET trừ (X% × vốn gốc) | max(Balance, Equity) lúc 00:00 EET trừ X% (đo equity) | One/Pro: Balance đầu ngày trừ (X% × vốn gốc), Classic v.2 (2%): max(Balance, Equity) |
| Ngày lãi tối thiểu | 3 ngày >=0,5% (4 ngày funded đơn 25–27/07/2026); Instant/Blitz 5–6 ngày | 2-Step: 4 ngày giao dịch, 1-Step & Instant: không, Futures: 4–5 ngày theo P&L | High Stakes: 3 ngày >=0,5%, Pro Growth: 3 ngày, Hyper/Bootcamp eval: không | Eval: không yêu cầu (Signature Performance cần 5 ngày >=0,3% giữa payout) |
| Luật Consistency | 2-Step & 1-Step: không, Blitz/HERO/Stride/Goat $1: 15%, Instant PRO: 20%, Pay Later: 20–30% | 2-Step: không, 1-Step: 50% (từ 12/10/2026), Instant: 30%, Futures: 40–50% | High Stakes & Growth: không, Summer Plan: 50%, Futures: 40%/lệnh | One Performance: 40%, Signature Performance: 35%, Pro: không (cap 2%/ngày), Zero eval: 40% |
| Chia lợi nhuận | 80% mặc định (HERO & Stride 90%; add-on 100%) | 2-Step: 80% → 90%, 1-Step, Instant & Futures: 90% | High Stakes: 80% → 100%, Pro Growth: 75%, Hyper/Bootcamp: 50% → 75–100% | 80% mặc định; 90%/100% là add-on trả phí |
| Chu kỳ & phí rút | 14 ngày (Instant PREMIUM 14 ngày từ 21/09/2026), Phí 3%, min $100 | Từ ngày 14 kể từ lệnh đầu, Phí 0%, min $20 (bank) / $50 (crypto) | 14 ngày sau funded, sau đó mỗi 2 tuần, Phí 3,5% (0% Hub Credits), min $150 | One/Signature: on-demand, Pro/Zero: hằng ngày, Phí 0%, min $100 |
| Reset VN (12/2026) | 05:00 sáng (17:00 EST / UTC+2), 04:00 từ 14/03/2027 | 06:00 sáng (00:00 CET / UTC+1), 05:00 từ 28/03/2027 | 05:00 sáng (00:00 EET / UTC+2), 04:00 từ 28/03/2027 | 05:00 sáng (00:00 server UTC+2), 04:00 từ 14/03/2027 |
| Giao dịch tin tức | Được trade; lệnh mở/đóng ±5 phút quanh tin đỏ cap lãi 1%/lệnh | Eval & Swing miễn, Standard Account cấm ±2 phút quanh tin trọng yếu | Cấm đặt/khớp ±2 phút quanh tin high-impact (trừ lãi, giữ lỗ) | One Performance cấm ±5 phút, Signature/Pro/Zero tự do (cấm straddle/surge) |
| Đòn bẩy | Eval FX 1:100 → funded 1:50; indices/hàng hóa 1:20 → 1:10; crypto 1:2 | Standard 1:100, Swing 1:30 | 1:100 (High Stakes, Summer), 1:30 (Growth, Bootcamp) | FX 1:30, Indices/kim loại/năng lượng 1:15, Crypto 1:1 |
| Nền tảng | MT5, cTrader, TradeLocker, MatchTrader, Volumetrica | MT4, MT5, cTrader, TradingView | MT5 Hedge (+ Futures hợp đồng riêng) | MT5, cTrader, TradeLocker, MatchTrader, E8 Terminal, Tradovate |
| Trustpilot (12/2026) | ~3,5 / 5 (>1.000 review, tranh chấp copy/VPN) | ~4,8 / 5 (59.000+ review) | ~4,8 / 5 (46.000+ review) | Tạm ẩn điểm & cảnh báo fake reviews (PropFirmMatch 4,8/5) |

### 2.1 6 quy tắc tốn tiền nhất

Nếu không muốn trượt vòng thi hay kẹt payout vì lỗi kỹ thuật, hãy nắm kỹ 6 quy tắc dưới trước khi xuống tiền:

1. GFT 2-Step, FTMO 2-Step và The5ers HS giữ sàn tổng cố định. Ngược lại, FTMO 1-Step dùng trailing EOD, FTMO Instant dùng trailing balance không reset, GFT Blitz/HERO đuổi đỉnh equity, còn E8 One khóa trần ở vốn gốc.
2. GFT và The5ers tính sàn ngày bằng `max(Balance, Equity)` lúc reset, trong khi FTMO và E8 One/Pro trừ khoản $ cố định theo vốn gốc.
3. GFT yêu cầu 3 ngày lãi ≥0,5% (4 ngày funded đơn 25–27/07/2026), FTMO 2-Step cần 4 ngày giao dịch, The5ers HS cần 3 ngày ≥0,5%.
4. Consistency không làm cháy tài khoản nhưng khóa payout: FTMO 1-Step 50%, Instant 30%, E8 One/Signature (Performance) 40%/35%, GFT Blitz/HERO/Stride 15%, Instant PRO 20%.
5. GFT áp trần $4.000/ngày trên challenge chính funded và cap 2 payout đầu ở 6% hoặc $10.000 (4% ở 5K); E8 Pro cắt lãi >2%/ngày và giữ 50% làm buffer.
6. Từ 06/10/2026, GFT cấm VPN/VPS khi đặt lệnh, cấm hedging và martingale. FTMO cấm gap trading và giữ lệnh Standard qua kỳ nghỉ trên 2 giờ. The5ers cấm bulk trading và one-sided bets.

<!-- section: id="co-che-drawdown-song-con" icon="CalculatorIcon" subtitle="Phân biệt sàn ngày, sàn tổng và mốc khóa vốn gốc" -->
## Cơ chế Drawdown: 4 sàn tổng, 2 công thức ngày và bộ mô phỏng

Mỗi tài khoản chịu 3 lớp giám sát: Daily Loss, Max Overall Loss và trần lỗ thả nổi riêng như Goat Guard 2% của GFT.

### 3.1 Bốn kiểu sàn tổng trên 32 gói

Khi tài khoản mới mở, gói Static và Trailing trông khá giống nhau. Sự khác biệt lộ rõ ngay khi bạn bắt đầu có lãi.

| Kiểu sàn tổng | Công thức | Quỹ và gói áp dụng | Lưu ý |
| --- | --- | --- | --- |
| Static (cố định vốn gốc) | Vốn gốc - X% | FTMO 2-Step, GFT 2-Step/Premium & 1-Step, The5ers HS & Growth, E8 Classic v.2 (4% vĩnh viễn), E8 Pro (trước payout 1) | Lãi không kéo sàn lên, càng lãi đệm càng dày |
| Intraday Equity Trailing | Đỉnh equity/balance trong ngày - X% | GFT GOAT BLITZ (5%), Instant HERO (5%, khóa vốn gốc & reset sau payout), Instant Daily (3%, khóa vốn gốc) | Chặt nhất: lãi nổi quay đầu trong phiên là sàn chạm lệnh |
| Closed-Balance Trailing | Đỉnh balance đã đóng - X% | FTMO Instant (10%, real-time, không reset khi rút), E8 One Dynamic (4–14%, khóa ở vốn gốc) | Không đuổi theo lãi nổi; riêng FTMO Instant không khóa sàn |
| End-of-Day (EOD) Trailing | Đỉnh cuối ngày - X% | FTMO 1-Step (10%, reset khi rút), E8 Signature (3–4%, khóa vốn gốc/payout 1), E8 Zero (3%, không khóa), Goat $1 (6% EOD) | Thoải mái trong phiên, sàn nhích lên lúc chốt ngày |

```widget id="PropFourWayDrawdownFloorChart"
```

Trên tài khoản $100K dùng Intraday Equity Trailing 5%, đỉnh lãi nổi chạm $106.500 sẽ kéo sàn lên $101.500. Giá quay đầu về $101.500 là cháy dù bạn vẫn lãi +$1.500. Ở FTMO Instant 10%, rút $9.000 từ $111.000 xuống $102.000 cũng chỉ còn đúng $1.000 đệm.

### 3.2 Hai họ công thức sàn ngày

GFT và The5ers nhân tỷ lệ với `max(Balance, Equity)` lúc reset. Ngược lại, FTMO và E8 One/Pro luôn trừ một khoản $ cố định tính theo vốn gốc.

```widget id="PropFourWayDailyFloorChart"
```

```callout variant="info" title="Gồng lãi nổi qua giờ reset" icon="BarChart3Icon"
Giả sử tài khoản $100K có Bal $105.000 và Eq $107.000 lúc 05:00 sáng VN. FTMO giữ sàn ở $100.000 ($105K − $5K). Với GFT và The5ers (5%), sàn nhảy lên $101.650 ($107K × 95%), nên đóng hòa $105K là đệm chỉ còn $3.350 thay vì $5.250.
```

```image src="/images/blog/ban-do-4-quy-prop-firm-2026-gft-ftmo-the5ers-e8-markets/co-che-4-kieu-drawdown-va-san-ngay.jpg" alt="Sơ đồ bốn kiểu sàn tổng drawdown trên tài khoản quỹ prop" caption="Bốn hình thái sàn tổng: Static cố định, EOD theo bậc thang, Dynamic khóa vốn gốc và Intraday Trailing bám đỉnh equity."
```

```divider
```

Dùng bộ mô phỏng bên dưới để tính sàn ngày thực tế và phần đệm còn lại từ Balance qua giờ reset.

```widget id="DailyFloorSimulator"
```

<!-- section: id="dong-ho-reset-gio-viet-nam" icon="ClockIcon" subtitle="Số đo MT5 ngày 29/10/2026 và giờ mùa đông sau 01/11/2026" -->
## Đồng hồ reset theo giờ Việt Nam và cửa sổ lệch DST

Chữ EST ở nhiều quỹ thực ra là giờ New York, tự chuyển sang EDT (UTC-4) mùa hè. Khi đo `GoatFunded-Server2` lúc 10:41 UTC ngày 29/10/2026, đồng hồ báo 13:41 (UTC+3). Từ 01/11/2026 hết DST Mỹ, GFT, The5ers và E8 reset lúc 05:00 sáng VN; FTMO ở 06:00.

| Quỹ | Mốc gốc | Múi giờ đông (12/2026) | Giờ VN hiện tại | Mùa hè 2027 | Nguồn kiểm chứng |
| --- | --- | --- | --- | --- | --- |
| Goat Funded Trader | 17:00 New York (17:00:01 ngày mới) | UTC+2 (NY đang EST = UTC-5) | 05:00 sáng | 04:00 (từ 14/03/2027) | Đo MT5 GoatFunded-Server2 ngày 29/10/2026 (UTC+3 lúc EDT) |
| The5ers | 00:00 server (EET) | EET = UTC+2 (từ 25/10/2026) | 05:00 sáng | 04:00 (từ 28/03/2027) | Bảng Trading Hours (EET) tại asset-specifications |
| E8 Markets | 00:00 server (theo 17:00 NY) | UTC+2 (hè: UTC+3) | 05:00 sáng | 04:00 (từ 14/03/2027) | Tài liệu Server Time & Loss Level trên dashboard E8X |
| FTMO (CFD) | 00:00 CE(S)T (Prague) | CET = UTC+1 (từ 25/10/2026) | 06:00 sáng | 05:00 (từ 28/03/2027) | Account MetriX & đồng hồ server MT4/MT5 |

```callout variant="warning" title="Lệch pha 2 tuần tháng 3/2027" icon="ClockIcon"
Từ 14/03 đến 28/03/2027, Mỹ đổi sang giờ mùa hè sớm hơn châu Âu hai tuần. Lúc này GFT và E8 lùi về 04:00 sáng VN, trong khi The5ers giữ 05:00 và FTMO giữ 06:00. Nhớ chỉnh lại giờ bot vào ngày 15/03/2027.
```

```image src="/images/blog/ban-do-4-quy-prop-firm-2026-gft-ftmo-the5ers-e8-markets/dong-ho-reset-dst-4-quy-gio-viet-nam.jpg" alt="Sơ đồ đồng hồ reset của bốn quỹ prop theo giờ Việt Nam" caption="Mốc reset mùa đông (05/12/2026): GFT, The5ers và E8 cùng ở 05:00 sáng giờ VN; FTMO theo CET ở 06:00 sáng."
```

<!-- section: id="ho-so-ftmo-va-the5ers" icon="ShieldCheckIcon" subtitle="Hai quỹ Trustpilot cao nhất nhưng vẫn đổi luật theo cỡ tài khoản" -->
## Hồ sơ FTMO và The5ers: đa dòng CFD/Futures và cỡ 50K–100K

### 5.1 FTMO: 3 gói CFD, 2 gói Futures và Premium

FTMO thu phí một lần cho 3 dòng CFD: 2-Step (€89–€1.080, vốn 10K–200K), 1-Step (€79–€999) và Instant (€169–€2.999, vốn 5K–100K). Kèm theo là gói Futures trả phí tháng: Growth $119–$229 và Pro $139–$269 (50K–150K). Hiện chỉ 2-Step được hoàn phí.

- FTMO 2-Step đặt mục tiêu 10%/5%, daily 5% cố định, 10% static, tối thiểu 4 ngày, không consistency, split 80% → 90%.
- FTMO 1-Step đặt mục tiêu 10%, daily 3%, 10% EOD (reset về 90% khi rút), split 90%, Consistency 50% (12/10/2026).
- FTMO Instant không có target, daily 3%, 10% trailing balance không reset, Consistency 30%, split 90%.
- Vòng Eval và tài khoản Swing (1:30) miễn luật tin. Standard (1:100) cấm tin ±2p, cấm nghỉ qua cuối tuần/lễ >2 giờ, cấm gap trading và giới hạn 2.000 req/ngày. Lên Prime tăng trần $400K → $600K (chia 90%, thi lại miễn phí). Lên Supreme ($1M) bỏ Max Daily Loss, rút tức thì; cao nhất là Quantlane Prague.

```divider
```

### 5.2 The5ers: thông số siết chặt ở cỡ 50K–100K

The5ers chạy 6 dòng trên MT5 Hedge gồm High Stakes ($19–$455), Pro Growth ($52–$329), Hyper Growth ($260–$850), Bootcamp ($22+$50 đến $225+$350), Summer Plan và Futures (25K–50K). Lưu ý gói High Stakes cỡ 50K–100K bị siết điều kiện lỗ so với cỡ nhỏ:

- Phí FX là $4/lot hai chiều, indices $0, hàng hóa đòn bẩy 1:5. Swap cuối tuần nhân ×10 (hàng hóa) hoặc ×3 (indices).
- Rút tối thiểu $150 kèm phí 3,5% (crypto trần $1.500/lần, đổi Hub Credits 0%). Quỹ cấm tin ±2p, bulk trading và one-sided bets.

<!-- section: id="ho-so-gft-va-e8-markets" icon="LayersIcon" subtitle="Phí rẻ hơn, đổi lại điều khoản kiểm duyệt payout dày hơn" -->
## Hồ sơ GFT và E8 Markets: luật kỹ thuật và giới hạn VN

### 6.1 Goat Funded Trader: 13 model, cap $4.000 và lệnh cấm VPN

Sau khi dừng 2-Step PRO (13/06/2026) và 3-Step (12/08/2026), GFT còn 13 model. Nhóm thi gồm 6 gói (Standard, GOAT, Premium 85%, 1-Step, BLITZ, Pay Later), nhóm cấp vốn ngay gồm 7 gói Instant (Daily, GOAT, PREMIUM, PRO, HERO, Stride và Goat $1 giới hạn 1 tài khoản mỗi người).

- Gói Instant Daily mới dùng 3% trailing khóa vốn gốc, 1% trần lỗ thả nổi, không min ngày hay consistency, rút sau 24h (1%–3%/lần, 60% → 80%, 30 ngày).
- Trần lãi ngày nâng từ $3.000 lên **$4.000/ngày** trên challenge chính funded (1-Step, 2-Step GOAT/Std/Premium, 3-Step); vượt chỉ trừ phần dôi.
- Trên challenge chuẩn, Goat Guard 2% hạ split còn 50% ở lần chạm đầu và khóa tài khoản ở lần thứ 2. Các gói Instant, Blitz và Pay Later thì bị đóng cứng ngay ở mức 1%–2% lỗ nổi.
- Hai payout đầu giới hạn 6% hoặc $10.000 lấy số nhỏ hơn (4% ở 5K từ 25/07/2026), min $100, phí 3%, chu kỳ 14 ngày.
- Từ 06/10/2026, GFT cấm VPN/VPS/proxy khi giao dịch (trừ đăng nhập đầu), cấm trùng IP/ví và bắt giữ lệnh ≥1 phút (đơn cũ 2 phút; đóng sớm xóa lãi, giữ lỗ). Giao dịch quanh tin đỏ ±5p bị cap lãi 1%/lệnh. Đòn bẩy funded giảm một nửa (FX 1:50, indices 1:10), đồng thời cấm hedging, martingale, grid và EA riêng (Copier $2/tháng).

```divider
```

### 6.2 E8 Markets: 5 gói SimFi™ 1-Phase và trần Việt Nam $200K

E8 đã bỏ Classic 2-Step (8%/5%) và ELEV8 ($2,4M), hiện chạy 5 dòng 1-Phase SimFi™: E8 One (chuẩn 9%/4%/6%), E8 Pro, E8 Classic v.2, E8 Signature và E8 Zero (Futures).

- E8 One cho rút on-demand từ ngày 3 (best day ≤40%, lãi ròng >50% daily DD) nhưng không reset sàn. E8 Pro rút hằng ngày (min 1%), giữ 50% buffer, nâng sàn sau payout 1 và cắt lãi vượt 2%/ngày (00:00–01:00 server). Classic v.2 giữ 4% static vĩnh viễn, bỏ consistency và rút hằng ngày min $100 net.
- E8 Signature (Performance) dùng 2% Daily Pause (soft), buộc đóng lệnh lúc 23:00 server và cần 5 ngày ≥0,3% từ payout 2. Riêng trần **4 payout** (đơn từ 01/10/2026, sau đó cấp challenge miễn phí cùng size) áp dụng cho cả E8 Signature và E8 Zero.
- Trên Classic Markets, E8 cho phép Martingale/Grid và EA riêng nhưng giới hạn 50 lot/lệnh (XAUUSD 20 lot), 100 lệnh mở, ≤50% giữ <1p và 2.000 req/ngày.
- Trần phân bổ toàn cầu là $500K/market ($3,9M/hộ); riêng KYC Việt Nam khóa E8 One ở $200K và hạn chế CME Futures (Signature/Zero).

<!-- section: id="rui-ro-doi-tac-va-trustpilot" icon="ShieldAlertIcon" subtitle="Quy đổi phí thi theo sức chịu lỗ thật ($6K–$10K)" -->
## Chi phí trên $1.000 Max DD và Trustpilot 12/2026

Chia phí thi cho vốn danh nghĩa $100K dễ làm bạn tưởng gói rẻ là hời. Quy đổi phí trên mỗi $1.000 Max DD và đặt cạnh điểm Trustpilot 12/2026 sẽ lộ rõ thứ hạng thật.

```widget id="PropFourWayCostAndTrustChart"
```

<!-- section: id="giai-dap-8-mau-thuan" icon="CheckCircle2Icon" subtitle="7 mục (#1–#7) đã rõ; mục #8 giữ 2 điểm chốt ở checkout" -->
## 8 mâu thuẫn đã đối chiếu lại

Trong 8 câu hỏi còn lệch từ bản 29/10/2026, 7 mục (#1–#7) đã đối chiếu xong. Riêng mục #8 vẫn còn 2 điểm bạn cần kiểm lại ngay lúc thanh toán.

| Mục | Câu hỏi gốc (10/2026) | Kết luận (12/2026) | Trạng thái |
| --- | --- | --- | --- |
| #1 | Công thức sàn ngày của The5ers? | max(Balance, Equity) lúc 00:00 EET trừ X% (5% HS ≤25K, 4% HS 50K–100K, 3% Growth/Summer/Bootcamp funded). Đo real-time trên equity. | Đã xác minh |
| #2 | Trần vốn Hyper Growth ($4M vs. $500K) và split đầu? | High Stakes trần $500.000 (split 80% → 100%). Hyper Growth và Bootcamp scale tới $4.000.000 (Hyper Growth ×2 mỗi 10% lãi, split đầu 50% → 75/90/100%). | Đã xác minh |
| #3 | The5ers có cho tự copy nội bộ giữa TK của chính mình? | Được phép trong trần vốn (trừ Bootcamp phải khác phương pháp). Cấm copy người khác hoặc tín hiệu công cộng. | Đã xác minh |
| #4 | Gói Instant Funding (0-step) của The5ers còn bán? | Đã ngừng. URL /instant-funding/ hiện chuyển hướng sang Growth (1 bước). | Đã xác minh |
| #5 | Server E8 đã lùi từ UTC+3 về UTC+2 chưa? | Đúng: UTC+2 mùa đông (theo 17:00 EST NY) và UTC+3 mùa hè. Từ đầu 11/2026 đến 14/03/2027 reset lúc 05:00 VN. | Đã xác minh |
| #6 | Preset mặc định E8 One là 6/3/4 hay 9/4/6? | Cấu hình chuẩn hiển thị là 9% target / 4% daily / 6% dynamic (target = 1,5 × DD; mức 6/3/4 là tùy chọn thấp nhất). E8 cũng khôi phục Classic v.2. | Đã xác minh |
| #7 | Chương trình scaling ELEV8 ($2,4M) còn hiệu lực? | Đã ngừng. E8 thay bằng bán size tới $500.000/thị trường và gộp tài khoản Performance. | Đã xác minh |
| #8 | Cap lãi $4.000/ngày GFT áp cho Instant? Giá sale cuối cùng? | Hai điểm kiểm tra khi mua: (1) Cap $4.000 ghi rõ cho 1-Step, 2-Step GOAT/Standard/Premium, 3-Step; còn Instant Daily giới hạn rút 1%–3%/lần và các Instant cũ cap 6% (4% ở 5K). (2) Chụp giá sau mã giảm ngay trước khi trả tiền. | Chốt ở checkout |

<!-- section: id="ma-tran-chon-quy-va-nguon" icon="CompassIcon" subtitle="Chọn bộ luật hợp thói quen vào lệnh thay vì tìm quỹ tốt nhất" -->
## Chọn quỹ theo phong cách giao dịch và nguồn gốc

```pillars
[
  {
    "pillarNumber": 1,
    "title": "Xem công thức sàn trước",
    "badgeColor": "indigo",
    "body": "Nếu hay giữ lệnh qua 05:00 sáng hoặc swing dài, hãy chọn FTMO 2-Step (Static và khoản $ cố định), tránh GFT BLITZ hay HERO."
  },
  {
    "pillarNumber": 2,
    "title": "Né luật khắc phong cách",
    "badgeColor": "amber",
    "body": "Đánh scalping dưới 1 phút thì né GFT và E8. Nếu đánh tin, chọn FTMO Swing thay cho Standard, The5ers hay E8 One."
  },
  {
    "pillarNumber": 3,
    "title": "Định giá rủi ro đối tác",
    "badgeColor": "emerald",
    "body": "Tiết kiệm $100–$150 phí thi chẳng bù nổi một payout $3K–$5K bị từ chối. Phần vốn chính nên đặt ở FTMO hoặc The5ers (~4,8/5)."
  }
]
```

### 9.1 Gợi ý theo chân dung trader

Bảng gợi ý nhanh theo phong cách vào lệnh, gói phù hợp và rủi ro cần canh:

| Chân dung | Lựa chọn | Lý do | Cần canh chừng |
| --- | --- | --- | --- |
| Ưu tiên an toàn chi trả, đánh dài hạn, cần hoàn phí | FTMO 2-Step (10K–200K) | 10% static DD, 5% daily $ cố định, không consistency, hoàn phí payout 1, Trustpilot 4,8/5 (59K+ review). | Tối thiểu 4 ngày giao dịch; Standard cấm tin ±2p và nghỉ >2h (dùng Swing nếu giữ qua tuần). |
| Phí thấp nhưng vẫn cần uy tín cao (size ≤25K) | The5ers High Stakes Classic (2,5K–25K) | Giá 5K $39, 25K $195; target 8%/5%, static 10%, không consistency, Trustpilot 4,8/5 (46K+ review). | Lên 50K–100K bị siết 4% daily / 8% max loss. Cấm bulk trading và tin ±2p. |
| Ngân sách mỏng, chấp nhận rủi ro đối tác cao hơn | GFT 2-Step GOAT ($36–$263 sau mã) | Rẻ nhất theo đệm lỗ ($26,3/$1K DD ở 100K), static 10%, có Goat Guard cứu lần đầu 2% floating. | Cấm VPN/VPS từ 06/10/2026; giữ lệnh ≥1p; cap tin đỏ 1%; Trustpilot ~3,5/5. |
| Đánh 1-Step, không thích daily cứng hoặc dùng Grid/Martingale | E8 Classic v.2 (4% Static) hoặc E8 Pro | Classic v.2 giữ 4% static vĩnh viễn, không buffer/consistency; E8 không cấm tường minh Martingale/Grid trên Classic Markets. | Trustpilot tạm ẩn điểm; KYC VN trần $200K E8 One & hạn chế CME Futures; E8 Pro cắt lãi >2%/ngày. |
| Giữ lệnh ngắn <60 giây hoặc né luật consistency | The5ers Hyper Growth hoặc FTMO 2-Step | FTMO 2-Step không consistency và không min hold 1 phút; Hyper Growth dùng 3% Daily Pause soft, không min ngày. | The5ers cấm tick scalping/HFT; Hyper Growth khởi điểm split 50% trước khi scale. |

```quote context="Charterm Research Desk, 12/2026"
Điều quyết định tài khoản sống hay chết không phải target 8% hay 10%, mà là sàn ngày có kéo theo lãi nổi lúc 05:00, sàn tổng có khóa vốn gốc, và kỳ rút có duyệt cách bạn đánh.
```

### 9.2 Nguồn gốc và mốc kiểm chứng

| Quỹ | Tài liệu gốc (16/10/2026) | Kiểm chứng (29/10 – 05/12/2026) |
| --- | --- | --- |
| Goat Funded Trader | help.goatfundedtrader.com (2-Step Std/GOAT/Premium, 1-Step, Blitz, Instant Daily/HERO, Goat Guard, VPN Ban 06/10/2026) | Đo server MT5 GoatFunded-Server2 (29/10/2026); kiểm lại cap $4.000, Instant Daily & Trustpilot (~3,5/5) ngày 05/12/2026 |
| FTMO | ftmo.com/en (Trading Objectives, Futures Growth/Pro, Forbidden Practices, Premium Programme, Update 08/10/2026) | Đối chiếu reset Instant vs. 1-Step, Consistency 50% (12/10/2026) & Trustpilot 4,8/5 (59K+ review) ngày 05/12/2026 |
| The5ers | the5ers.com (/high-stakes/, /hyper-growth/, /bootcamp/, /summer-plan/, /futures/, /asset-specifications/, FAQ 15/09/2026) | Xác nhận max(Balance, Equity), siết 4%/8% ở 50K–100K, trần $4M & Trustpilot 4,8/5 (46K+ review) ngày 05/12/2026 |
| E8 Markets | help.e8markets.com (E8 One, Pro, Classic v.2, Signature, Zero, Drawdown, Daily Pause, Server Time) | Xác nhận ngừng ELEV8, thêm Classic v.2, trần 4 payout, KYC VN $200K & Trustpilot ẩn điểm ngày 05/12/2026 |
