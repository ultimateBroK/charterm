---
themeColor: "blue"
readTime: "12 phút đọc"
sections:
  - id: "tong-quan-phap-ly"
    label: "Pháp nhân, sáng lập và 3 thị trường"
    icon: "Building2Icon"
    cat: "Tổng quan"
  - id: "so-lieu-va-due-diligence"
    label: "Số liệu và 5 phát hiện đối chiếu"
    icon: "BarChart3Icon"
    cat: "Số liệu"
  - id: "cau-truc-4-dong-tai-khoan"
    label: "4 dòng tài khoản và bộ mô phỏng"
    icon: "CalculatorIcon"
    cat: "Cấu trúc gói"
  - id: "co-che-eod-va-max-position-loss"
    label: "EoD Trailing, 0,5% và 3 Strikes"
    icon: "ShieldCheckIcon"
    cat: "Quản trị rủi ro"
  - id: "consistency-rut-thuong-va-phi"
    label: "Consistency 30%, rút 50% và phí"
    icon: "CoinsIcon"
    cat: "Payout & Phí"
  - id: "luat-hanh-vi-va-inactivity"
    label: "Scalping 15 giây và luật 8 ngày"
    icon: "ShieldAlertIcon"
    cat: "Quy tắc hành vi"
  - id: "lo-trinh-iq-elite"
    label: "IQ Elite và cooldown 5–10 tuần"
    icon: "AwardIcon"
    cat: "IQ Elite"
  - id: "so-sanh-va-trader-viet"
    label: "So sánh quỹ và lưu ý trader Việt"
    icon: "GlobeIcon"
    cat: "Đối chiếu"
  - id: "ket-luan-va-nguon"
    label: "Chọn gói, checklist và nguồn gốc"
    icon: "BookOpenIcon"
    cat: "Tổng kết"
---

```epigraph kicker="HỒ SƠ QUỸ PROP, CẬP NHẬT 12/2026" themeColor="blue" author="Charterm Research Desk, iqcapital.io"
Giá thi $29–$101 và tỷ lệ chia 90% nhìn khá dễ chịu. Trước khi xuống tiền, bạn vẫn phải tính đủ ba khoản dễ làm hụt vốn: Activation Fee $129–$999, sàn EoD khóa tại vốn gốc sau lần rút đầu, và trần lỗ 0,5% đã cộng sẵn phí lẫn trượt giá.
```

```keyfacts
[
  {
    "value": "20.000+",
    "label": "Trader tại 52 quốc gia (có Việt Nam)"
  },
  {
    "value": "$5,5M+",
    "label": "Payout công bố (TB ~3h, tối đa 48h)",
    "tone": "accent"
  },
  {
    "value": "4,7 / 5",
    "label": "Trustpilot 697 review (reply xấu 12%)",
    "tone": "warning"
  },
  {
    "value": "90 / 10",
    "label": "Chia lãi từ $1 (Rapid: 80/20)"
  },
  {
    "value": "10 TK / $2M",
    "label": "Core CFD/Crypto $2M, Futures $1M"
  }
]
```

<!-- section: id="tong-quan-phap-ly" icon="Building2Icon" subtitle="Mô hình gộp Crypto, CFD và CME Futures." -->
## Pháp nhân Saint Lucia–Dubai, sáng lập và 3 thị trường

**IQ Capital** (`iqcapital.io`) gộp cả Crypto, CFD lẫn CME Futures vào chung một khung quản trị rủi ro. Trên trang Imprint, pháp nhân đứng tên là **BEYOND IQ CAPITAL Ltd.**, đăng ký tại Rodney Bay, Saint Lucia.

Mục 14 trong *Terms of Use* (01/07/2025) chọn luật UAE và tòa án Dubai giải quyết tranh chấp. Mô hình offshore này không đi kèm cơ chế bảo lãnh bán lẻ châu Âu cho tài khoản mô phỏng.

### 1.1 Đội ngũ sáng lập, hậu thuẫn vốn và TÜV Rheinland

```widget id="IqCapitalStrikesGrid"
```

### 1.2 3 đường ống kỹ thuật tách biệt

Lúc mua bạn cần chốt kỹ nền tảng, vì sau khi thanh toán sẽ không đổi được (riêng gói Futures có DLL vẫn chuyển sang Tradovate được).

```image src="/images/blog/iq-capital-prop-firm-luat-so-lieu-va-co-che-2026/kien-truc-da-tai-san-iq-capital.jpg" alt="Sơ đồ kiến trúc đa tài sản của IQ Capital kết nối Crypto, CFD và CME Futures" caption="Ba đường ống độc lập: Volumetrica (FXCM/ByBit), MT5 (BlackBull/GBE Brokers) và Futures (dxFeed/Tradovate)."
```

| Nhánh thị trường | Nguồn giá (LP) | Nền tảng | Qua đêm | Đòn bẩy & phí |
| --- | --- | --- | --- | --- |
| Crypto & CFD (IQC) | FXCM / ByBit | Volumetrica (IQC Trader Web / Desktop) | Được phép (24/7, có bảo trì định kỳ) | Crypto 5x (BTC/ETH/SOL), 3x Altcoins; Maker 0,016% / Taker 0,035% |
| CFD Đa tài sản (MT5) | BlackBull Markets / GBE Brokers | MetaTrader 5 (MT5) | Được phép (có phí Swap qua đêm) | FX 50x, Indices & Commodities 25x; Crypto CFD MT5 phí 0,12% RT |
| Futures (CME) | dxFeed prop / Tradovate | DeepCharts (+Web), ATAS/ATAS-X (macOS), Quantower, Tradovate, TradingView, NinjaTrader | Cấm giữ qua đêm; tự đóng lúc 16:45 NY (04:45 sáng VN mùa đông) | 5 Minis / 50 Micros ($50K), 10 Minis / 100 Micros ($100K) |

```callout variant="info" title="Việt Nam được hỗ trợ đầy đủ" icon="GlobeIcon"
Trader ở Việt Nam vẫn đăng ký bình thường theo `iqcapital.io/countries`; quỹ hiện chặn hơn 20 vùng lãnh thổ bị cấm vận. Dùng VPN lúc đi du lịch được chấp nhận, nhưng giả mạo nơi cư trú sẽ bị khóa và tịch thu tài khoản.
```

<!-- section: id="so-lieu-va-due-diligence" icon="BarChart3Icon" subtitle="Đối chiếu với Trustpilot 697 review, Help Center và Reddit." -->
## Số liệu hoạt động và 5 phát hiện đối chiếu

Trên Trustpilot, IQ Capital giữ điểm **4,7 / 5** (89% là 5 sao) và tự công bố đã trả hơn **$5,5M** trong khoảng 3 giờ mỗi lệnh. Tuy nhiên, khi soi chéo các trang nội bộ vẫn lộ ra 5 điểm cần kiểm tra kỹ.

| Hạng mục | Dữ liệu ghi nhận | Chi tiết đối chiếu |
| --- | --- | --- |
| Pháp nhân & Tài phán | BEYOND IQ CAPITAL Ltd. (Saint Lucia), Luật UAE | Đăng ký tại Rodney Bay, Gros Islet, Saint Lucia; Mục 14 Terms of Use (01/07/2025) chọn luật UAE và tòa án Dubai. |
| Sáng lập & Cố vấn | Christoph Radecker, Patrick Nill, Fabio Valentini | Radecker (+97,3% trong 90 ngày, Á quân WCTC Forex 2022, 4 lần Top 5 Robbins World Cup); Nill (2 lần vô địch WCTC). |
| Hậu thuẫn & Chứng nhận | $10M+ Institutional, TÜV Rheinland | Trustpilot nêu hậu thuẫn $10M+ từ Phemex; trang chủ nêu chứng nhận quy trình từ TÜV Rheinland (Đức), không phải giấy phép broker. |
| Trustpilot (12/2026) | 4,7 / 5 sao, 697 đánh giá (657 trong 12 tháng) | 89% 5 sao, 5% 4 sao, <1% 3 sao, <1% 2 sao, 4% 1 sao. Claimed 09/2025, có mời đánh giá; chỉ trả lời 12% review xấu (>1 tháng). |
| Lệch số liệu nội bộ | 20.000+ / $5,5M+ / Top 1% vs. 2.340+ / $3,5M+ / Top 5% | Trang chủ ghi 20.000+ trader, $5,5M+ và Top 1%; trang /payout ghi 2.340+ verified và Top 5%; bio Trustpilot ghi $3,5M+ và Top 5%. |
| Giảm Max DD Futures (12/2026) | Core Futures 50K: $3.000 xuống $2.000 | Phản ánh ngày 28/11/2026 trên Trustpilot: 50K còn $2.000, 100K còn $3.000; vài trang luật cũ vẫn sót mốc 6%. |

### 2.1 5 điểm rủi ro rút ra từ hồ sơ công khai

Những chênh lệch giữa trang quảng cáo, điều khoản và phản hồi trader cuối năm 2026 gồm:

1. Trễ cập nhật Max DD (12/2026): cuối tháng 11/2026, Core Futures 50K hạ từ $3.000 xuống $2.000 (100K xuống $3.000), nhưng trang `/general-rules` cũ vẫn sót mốc 6% và 5%.
2. Số liệu nội bộ lệch nhau: trang chủ ghi 20.000+ trader, $5,5M+ và Top 1%; trang `/payout` ghi 2.340+ verified traders và Top 5%; bio Trustpilot lại ghi $3,5M+ và Top 5%. Quỹ chưa công khai hash payout on-chain.
3. Activation Fee tách khỏi bảng giá nhanh: trang `/pricing` chỉ hiện phí thi ($29–$225). Khoản phí kích hoạt dòng Core ($129, $149 hoặc $999) chỉ xuất hiện trong thẻ chi tiết tại `/cfd` hoặc `/crypto`.
4. Hậu kiểm sát trần 0,5%: các phản ánh trên `r/PropFirmTester` và nhóm 4% đánh giá 1 sao chủ yếu xoay quanh việc bị trừ thưởng hoặc đóng tài khoản vì lỗ cộng gộp phí, spread và trượt giá chạm đúng 0,5%.
5. Phản hồi chậm và không hoàn tiền: quỹ mới trả lời 12% đánh giá xấu (thường chậm hơn 1 tháng). Mục 09 của Terms of Use áp dụng chính sách No Refund và ràng buộc bảo mật thông tin liên lạc.

```divider
```

<!-- section: id="cau-truc-4-dong-tai-khoan" icon="CalculatorIcon" subtitle="1-Step không ép ngày tối thiểu; tính đủ Activation Fee." -->
## 4 dòng tài khoản và bộ mô phỏng chi phí

Quỹ chia làm 4 nhánh chính: Core/Core-DLL (đánh đường dài, có phí Activation), Flex Futures (ra mắt 01/12/2026, miễn phí Activation nhưng đóng tài khoản sau 5 lần rút), Rapid 1D/3D (chia 80/20, đóng sau 5 lần rút) và Instant. Gói $9 Promo giới hạn mỗi người tối đa 1 CFD/Crypto và 1 Futures suốt đời, không cho reset.

```widget id="IqCapitalSimulator"
```

### 3.1 Bảng đối chiếu 6 biến thể sản phẩm (12/2026)

Bảng dưới tách rõ phí Activation, luật chặn rủi ro và kênh rút tiền của cả sáu biến thể.

| Dòng gói | Phí mua | Activation | Target & EoD | Chặn rủi ro | Payout & Kênh rút |
| --- | --- | --- | --- | --- | --- |
| Core CFD + Crypto | $29–$39 (50K), $75–$100 (100K), $150–$200 (200K) | $129 / $149 / $999 | Target 8%, EoD 6% ($200K: 5%) | Max Pos Loss 1% Eval / 0,5% Funded (3 Strikes) | 90/10, 10 ngày, USDC / Bank |
| Core Futures | $101–$135 (50K), $169–$225 (100K) | $129 / $149 | Target 6%, EoD $2.000 / $3.000 | Max Pos Loss 1% Eval / 0,5% Funded (3 Strikes) | 90/10, 10 ngày, Max 10 TK, Bank / Rise |
| Core-DLL Futures | $101–$135 (50K), $169–$225 (100K) | $129 / $149 | Target 6%, EoD $2.000 / $3.000 | DLL $1.000 / $1.500 (Soft Lock từ 09/11/2026) | 90/10, Tradovate / TV / NT8 |
| Flex Futures (12/2026) | $95 (25K), $139 (50K), $225 (100K) | $0 | Target 6%, EoD $1K / $2K / $3K | DLL $650/$1.300/$1.800 (add-on +$30 No-DLL) | 90/10, 0% Cons., 5 ngày lãi, Max 5 lần |
| Rapid (1D / 3D) | $101–$135 (50K), $169–$225 (100K) | $0 (không Reset) | Target 6%, EoD $2.000 / $3.000 | 1D: DLL (1 vi phạm); 3D: không DLL, 40% Cons. | 80/20, 1D/3D, Max 5 lần, Futures: Bank |
| Instant Funding | $262–$349 (50K), $524–$699 (100K) | $0 (max 2 Reset) | Theo 30% Cons., EoD $3K / $5K | Max Pos Loss 0,5% (hoặc DLL), 3 Strikes | 90/10, 10 ngày active, USDC / Bank |

```callout variant="info" title="Tính tổng chi phí thật" icon="LayersIcon"
Gói Core CFD 200K có giá thi $150–$200, nhưng phí Activation vọt lên **$999** (gấp khoảng 5–6,7 lần giá thi), kéo tổng vốn lên $1.149–$1.199 mà không hoàn phí. Ở cỡ Futures 50K, Flex Futures ($139, không phí Activation) lại rẻ hơn Core Futures ($230–$264 đã gồm Activation) nếu bạn chỉ nhắm 5 lần rút (trần gộp $7.500, thực nhận $6.750 sau chia 90/10).
```

<!-- section: id="co-che-eod-va-max-position-loss" icon="ShieldCheckIcon" subtitle="Đệm rủi ro trước và sau payout đầu tiên." -->
## EoD Trailing, Max Position Loss 0,5% và 3 Strikes

### 4.1 EoD Trailing và khóa sàn lên vốn gốc sau payout 1

Tất cả gói đều dùng EoD Trailing. Gói Core chốt lúc **17:15 EST / 23:15 CET** (05:15 sáng VN mùa đông), còn Rapid chốt lúc 16:45 EST / 22:45 CET (04:45 sáng VN mùa đông). Lãi thả nổi giữa phiên không kéo sàn đi lên.

```widget id="IqCapitalEodFreezeChart"
```

Ngay sau lần rút đầu tiên, sàn khóa cứng ở vốn gốc ($50K, $100K hoặc $200K). Khoảng đệm còn lại đúng bằng phần lãi bạn để lại trên tài khoản. Xét ví dụ tài khoản $100K:

- Khởi tạo tài khoản $100.000 (EoD 6%): sàn đặt tại $94.000.
- Ngày 1 đóng $102.000, sàn nâng lên $96.000. Ngày 2 lùi về $100.500, sàn vẫn giữ nguyên $96.000.
- Ngày 3 đóng $103.000, sàn nâng lên $97.000.
- Ngày 4 rút $1.500 (còn $101.500), sàn lập tức khóa cứng tại $100.000; đệm chịu lỗ thực tế chỉ còn đúng $1.500.

### 4.2 Max Position Loss 0,5%, 3 Strikes và Soft Lock DLL

Gói Core và Instant (bản không DLL) chặn lỗ tối đa 1% khi thi và **0,5% khi Funded** ($250 ở 50K, $500 ở 100K), đã cộng sẵn spread, commission và trượt giá. Mọi lệnh mở trên cùng một mã (như 2 lệnh XAUUSD hay NQ) đều gộp chung thành một vị thế, nên quỹ khuyên chỉ đặt rủi ro 0,25%–0,40%.

```image src="/images/blog/iq-capital-prop-firm-luat-so-lieu-va-co-che-2026/co-che-eod-va-3-strikes.jpg" alt="Minh họa cơ chế End-of-Day Trailing Drawdown và hệ thống 3 Strikes của IQ Capital" caption="Hai lớp bảo vệ: sàn EoD khóa tại vốn gốc sau payout đầu và cơ chế 3 Strikes (2 Soft Breach, lần 3 đóng tài khoản)."
```

- Ở Core (3 Strikes), vi phạm lần 1 và 2 là Soft Breach: hệ thống tự đóng vị thế nhưng tài khoản vẫn sống. Strike không bao giờ reset, chạm lần 3 là Hard Breach đóng tài khoản. Hai lệnh cùng mã đóng cùng lúc chỉ tính 1 strike.
- Ở Core-DLL Futures (áp dụng từ 09/11/2026), quỹ bỏ trần lỗ từng lệnh và thay bằng giới hạn lỗ ngày DLL ($1.000 trên 50K, $1.500 trên 100K). Chạm DLL thì lệnh đóng và khóa tới hết ngày rồi hôm sau mở lại, không đóng tài khoản dù lặp lại. Bạn buộc chọn nhánh này nếu muốn chuyển sang Tradovate, TradingView hay NinjaTrader.

<!-- section: id="consistency-rut-thuong-va-phi" icon="CoinsIcon" subtitle="Quy tắc mở nút payout và chênh lệch phí Volumetrica vs. MT5." -->
## Consistency 30%, rút 50% và biểu phí thực tế

Core Funded và Instant áp luật Consistency 30% (Rapid 3D là 40%, còn Eval Core và Flex là 0%), reset về 0 sau mỗi kỳ rút. Công thức là `Best Day <= 30% × Tổng lãi`, nên ăn một ngày $1.500 sẽ đẩy mục tiêu rút lên $5.000.

### 5.1 Điều kiện mở payout và quy tắc 50% lãi mới

```widget id="IqCapitalChecklistGrid"
```

```widget id="IqCapitalPayoutCapsChart"
```

### 5.2 Phí hoa hồng và đòn bẩy theo nền tảng

Phí giao dịch trừ thẳng vào trần lỗ 0,5%. Đánh Crypto trên MT5 (GBE) mất 0,12% khứ hồi ($120 cho 1 BTC giá $100K), đắt hơn Volumetrica từ 1,7 lần (Taker) đến 3,8 lần (Maker).

| Tài sản / Nền tảng | Đòn bẩy / Volume | Hoa hồng | Lưu ý thực chiến |
| --- | --- | --- | --- |
| Futures (CME Micros) | 50 Micros ($50K), 100 Micros ($100K) | $0,80 / side ($1,60 round turn) | Tính gộp mở + đóng cho 1 MNQ hoặc MGC. Không phí Swap vì bắt đóng trong phiên. |
| Futures (CME Minis) | 5 Minis ($50K), 10 Minis ($100K) | $2,88 / side ($5,76 round turn) | Cao hơn ~92% so với TradersYard ($3,00 round turn), nhưng mở được 5–10 Minis. |
| CFD Forex & Commodities (MT5) | FX 50x, Commodities 25x | $2,50 / lot / side ($5,00 round turn) | 1 lot XAU/USD mất $5,00 commission cộng spread và Swap nếu giữ qua đêm. |
| CFD Indices (MT5) | 25x (cố định) | $0 Commission (Spread + Swap) | Quỹ cảnh báo Swap qua đêm cho NASDAQ rất cao (nhất là 3-day swap). |
| Crypto CFD trên MT5 (GBE) | Tùy cặp trên MT5 | 0,06% / side (0,12% round turn) | 1 BTC giá $100K tốn $120 round turn, trừ thẳng vào Max Pos Loss 0,5%. |
| Crypto trên Volumetrica (IQC) | BTC/ETH/SOL 5x, Altcoins 3x | 0,035% Taker, 0,016% Maker | Có voucher $50 phí khởi đầu. 1 BTC ($100K): $70 (2 Taker), $51 (Taker+Maker), $32 (2 Maker). |

<!-- section: id="luat-hanh-vi-va-inactivity" icon="ShieldAlertIcon" subtitle="Quy định từ 22/10/2026: miễn phí tháng, thêm hạn 8 ngày." -->
## Scalping 15 giây, luật 8 ngày và quy tắc hành vi

Tài khoản mua sau 18:00 ngày 22/10/2026 được bỏ hẳn phí tháng cũ ($5 CFD/Crypto, $19 Futures). Đổi lại, quỹ thêm luật **8 ngày** không hoạt động (tạm dừng đếm nếu bạn đang có lệnh mở) và giới hạn Challenge 90 ngày. Lên Funded và Instant thì không giới hạn thời gian.

| Quy tắc | CFD & Crypto | CME Futures | Chi tiết áp dụng |
| --- | --- | --- | --- |
| Scalping dưới 15 giây | Siết điều kiện Payout | Siết điều kiện Payout | Không Soft Breach ngay; khi rút tiền phải đạt đồng thời >= 50% lãi và >= 50% số lệnh giữ > 15 giây. |
| Không hoạt động (8 ngày) | Hard Breach (đóng TK) | Hard Breach (đóng TK) | Từ 18:00 ngày 22/10/2026 bỏ phí tháng; mở/đóng >= 1 lệnh mỗi 8 ngày dương lịch (lệnh đang mở tạm dừng đồng hồ). |
| Tin mạnh (News) | Được phép | Được phép | Mọi gói đều cho đánh tin, nhưng trượt giá và giãn spread cộng thẳng vào Max Position Loss 0,5%. |
| Qua đêm & cuối tuần | Được phép (24/7) | Cấm; tự đóng lúc 16:45 NY | CFD và Crypto giữ Swing được (tính Swap trên MT5); Futures tự động đóng mọi vị thế lúc 16:45 New York. |
| Hedging | Chỉ trên TK Hedging | Cấm hoàn toàn | Cấm hedge chéo TK/nhóm. Trên Futures cấm cả hedge 2 mã tương quan (vd Long NQ + Short MNQ). |
| Copy Trading & EA | Chỉ giữa TK chính chủ | Chỉ giữa TK chính chủ | Cấm copy tín hiệu ngoài, HFT/latency arb, bot thương mại hộp đen (chỉ dùng EA tự code 100% mã nguồn). |
| Tài khoản Promo ($9) | Tối đa 1 TK / người | Tối đa 1 TK / người | Suốt đời được 1 Promo CFD/Crypto và 1 Promo Futures; cấm reset; tạo nhiều hồ sơ bị khóa toàn bộ. |

```callout variant="warning" title="Scalping 15 giây và giới hạn 5 tài khoản" icon="ClockIcon"
Khi yêu cầu rút tiền, ít nhất 50% số lệnh lẫn 50% tổng lợi nhuận đều phải giữ trên **15 giây**. Hai gói Rapid và Flex giới hạn tối đa 5 tài khoản active, nằm chung trong trần 10 tài khoản Funded.
```

```divider
```

<!-- section: id="lo-trinh-iq-elite" icon="AwardIcon" subtitle="Vốn live $0 khởi điểm, rút hàng tuần 90/10." -->
## IQ Elite: lên vốn thật và cooldown 5–10 tuần

Chương trình **IQ Elite** chuyển các trader có lịch sử ổn định sang giao dịch vốn thật (trang giới thiệu ghi nhận 186 người), kèm Daily Prep, Monthly Flashback và AI Coach.

```image src="/images/blog/iq-capital-prop-firm-luat-so-lieu-va-co-che-2026/lo-trinh-funded-den-iq-elite.jpg" alt="Lộ trình thăng hạng từ Challenge lên Funded mô phỏng và IQ Elite vốn thật" caption="Ba tầng: Challenge 1-Step -> Funded mô phỏng -> hợp nhất thành tài khoản vốn thật IQ Elite rút hàng tuần."
```

- Điều kiện được mời gồm lọt Top 1%–5%, từng đạt Elite trước đó, hoặc tích lũy đủ $25.000 tiền thưởng trên mỗi tài khoản.
- Khi lên Elite, toàn bộ tài khoản mô phỏng cũ sẽ bị tắt. Số dư khởi điểm là $0, chia lãi 90/10, được rút tới 100% lãi mỗi tuần trong khi giữ nguyên mức Fixed Max DD.
- Nếu làm cháy tài khoản Elite, bạn bị tạm khóa quyền mở Challenge lẫn Funded mới từ 5 đến 10 tuần.

Mức Fixed Max DD vốn thật khi gộp tối đa 10 tài khoản Funded (đã có ít nhất 1 lần rút):

| Cỡ TK Funded | 5 TK đầu | TK thứ 6–10 | Tổng Fixed DD (10 TK) |
| --- | --- | --- | --- |
| $25.000 Funded (>= 1 payout) | $1.000 / TK | $1.000 / TK | $10.000 Fixed DD (vốn thật) |
| $50.000 Funded (>= 1 payout) | $2.000 / TK | $1.000 / TK | $15.000 Fixed DD (5×$2K + 5×$1K) |
| $100.000 Funded (>= 1 payout) | $3.000 / TK | $1.000 / TK | $20.000 Fixed DD (5×$3K + 5×$1K) |
| $200.000 Funded (>= 1 payout) | $3.500 / TK | $1.000 / TK | $22.500 Fixed DD (5×$3,5K + 5×$1K) |

<!-- section: id="so-sanh-va-trader-viet" icon="GlobeIcon" subtitle="So với TradersYard, GFT, FTMO và điều chỉnh UTC+7." -->
## So sánh đối thủ và 4 lưu ý cho trader Việt

So sánh cách tính drawdown, giới hạn ngày và cổng rút của bốn quỹ vào cuối năm 2026:

| Quỹ Prop | Thị trường | Drawdown | Giới hạn rủi ro | Chi phí | Rút tiền & Live |
| --- | --- | --- | --- | --- | --- |
| IQ Capital (Core / Flex) | Crypto + CFD + Futures | EoD 5%–6% (Futures $2K–$3K), khóa vốn gốc sau Payout 1 | Core: Max Pos Loss 0,5% (3 Strikes); Core-DLL và Flex: Soft DLL | Core: $29–$169 + Act $129–$999; Flex: $95–$225, $0 Act | 90/10, USDC (CFD/Crypto) / Bank / Rise, ~3h, IQ Elite vốn thật |
| TradersYard (Futures) | 100% CME Futures | EoD 3%–4%, khóa tại vốn gốc khi đạt +3%/+4% | Không có Daily DD; lệnh dưới 10s tối đa 30% lãi | $49–$699 một lần, $0 tháng, $0 Act | 100% ($300 đầu) -> 90%, Rise/Crypto, Live sau 3–10 payout ($12.750 Max) |
| Goat Funded Trader (GFT) | CFD (MT5 / TradeLocker) | Static 10% (2-Step GOAT) / EoD hoặc Static 6% (1-Step) | Daily DD 4% + Goat Guard (trần lãi ngày 2%) | Sale sâu (~$82 cho 25K 2-Step), $0 Act | 80%–100%, Crypto / Rise, 14 ngày / On-demand, Scaling $2M |
| FTMO (Chuẩn mực CFD) | CFD + Futures (09/2026) | Static 10% (2-Step), EoD 10% (1-Step) | Daily DD 5% (2-Step), 3% (1-Step) | ~€155–€1.080, Hoàn 100% phí ở Payout 1 | 80% -> 90%, Bank / Skrill / Crypto, Không trần, Quantlane chọn lọc |

### 8.1 4 điều chỉnh khi giao dịch từ Việt Nam

- Về giờ chốt theo UTC+7: gói Core chốt lúc 05:15 sáng (mùa hè 04:15), còn Futures tự đóng hết lệnh lúc 04:45 sáng (mùa hè 03:45).
- Về kênh rút tiền: Core và Rapid nhánh CFD/Crypto hỗ trợ USDC (ERC-20); Rapid Futures chỉ cho rút Bank Transfer; Futures bản chuẩn có thêm Rise.
- Về nền tảng và khối lượng: đánh Crypto nên chọn Volumetrica (kèm voucher $50 phí) thay vì MT5 thu 0,12%; tài khoản Futures 50K ưu tiên đánh Micro như MNQ và MGC.
- Nếu bạn hay nhồi lệnh, hãy chọn Core-DLL hoặc Flex (thêm $30 bỏ DLL) để giao dịch trên TradingView hoặc Tradovate.

```divider
```

<!-- section: id="ket-luan-va-nguon" icon="BookOpenIcon" subtitle="Tổng kết nhanh và tư liệu đối chiếu 12/2026." -->
## Chọn gói, checklist 5 bước và nguồn gốc

```pillars
[
  {
    "pillarNumber": 1,
    "title": "Flex Futures ($0 phí ẩn)",
    "badgeColor": "emerald",
    "body": "Trả một lần $95–$225, không thu Activation Fee, 0% Consistency và có tùy chọn +$30 bỏ DLL. Gói này hợp nếu bạn nhắm 5 lần rút (cỡ 50K tối đa $6.750 net)."
  },
  {
    "pillarNumber": 2,
    "title": "Core-DLL & Volumetrica",
    "badgeColor": "blue",
    "body": "Muốn đi đường dài lên IQ Elite, hãy chọn Core-DLL (Soft Lock từ 09/11/2026) hoặc Volumetrica để rút qua USDC."
  },
  {
    "pillarNumber": 3,
    "title": "Chừa đệm phí & payout 1",
    "badgeColor": "amber",
    "body": "Với trần 0,5%, mỗi lệnh chỉ nên đặt rủi ro 0,25%–0,35%; sau lần rút đầu hãy chừa lại 6–8R trên tài khoản."
  }
]
```

```quote context="Charterm Research Desk, 12/2026"
Đừng nhìn giá vé $29 hay $101 rồi vội chốt. Chi phí thật còn nằm ở phí Activation, khoảng đệm sau lần rút đầu và cách quỹ cộng trượt giá vào trần lỗ.
```

### 9.1 Checklist 5 bước trước khi thanh toán

1. Cộng đủ Activation Fee ($129–$999 với Core; $0 với Flex, Rapid và Instant).
2. Chốt đúng nền tảng Volumetrica, MT5 hay Futures ngay lúc mua.
3. Kiểm tra lại Max DD trên Dashboard (gói 50K Futures là $2.000).
4. Đặt nhắc lịch 8 ngày và giữ phần lớn lệnh trên 20 giây.
5. Thử rút payout đầu trên gói $50K trước khi mở thêm tài khoản.

### 9.2 Nguồn tư liệu sơ cấp (12/2026)

Các số liệu trên được tổng hợp từ trang luật, Help Center và phản ánh cộng đồng vào đầu tháng 12/2026.

| Nguồn | Thời điểm | Phạm vi dữ liệu |
| --- | --- | --- |
| IQ Capital Rules & Pricing | Q4/2026 | iqcapital.io/general-rules, /pricing, /cfd, /crypto, /futures, /payout. |
| IQ Capital Legal | 07/2025 – 2026 | iqcapital.io/imprint (BEYOND IQ CAPITAL Ltd., Saint Lucia), /terms-of-use (luật UAE, Dubai, No Refund), /countries. |
| Help Center (Intercom) | 11–12/2026 | support.iqcapital.io/en/: Max-Position-Loss, EoD Drawdown, Core/Rapid Rewards, NEW Flex Plan (01/12/2026), Commissions, Inactivity (22/10/2026), Elite. |
| IQ Elite & Advisory | 2026 | iqcapital.io/elite và iqelite.xyz (Christoph Radecker, Patrick Nill, Fabio Valentini, Imre Gams). |
| Trustpilot & Reddit | 28/11 – 03/12/2026 | trustpilot.com/review/iqcapital.io (4,7/5 trên 697 review, 12% reply review xấu) và r/PropFirmTester. |
