---
themeColor: "emerald"
topicLabel: "Chiến thuật Không chỉ báo & Tương quan Phiên"
readTime: "22 phút đọc"
sections:
  - id: "ban-chat-giao-dich-khong-chi-bao"
    label: "Bản chất của giao dịch không chỉ báo trên tài sản thanh khoản cao"
    icon: "LayersIcon"
    cat: "Phần 1, Nền tảng vi mô"
  - id: "nam-chien-thuat-kinh-dien-khong-chi-bao"
    label: "5 chiến thuật kinh điển không dùng chỉ báo và bằng chứng định lượng"
    icon: "BookOpenIcon"
    cat: "Phần 2, Chiến thuật kinh điển"
  - id: "cau-truc-thanh-khoan-theo-mui-gio"
    label: "Cấu trúc thanh khoản theo múi giờ UTC: Vì sao biên độ lệch gấp 2,4 lần"
    icon: "ClockIcon"
    cat: "Phần 3, Bản đồ múi giờ"
  - id: "kiem-chung-tuong-quan-giua-cac-phien"
    label: "Tương quan giữa các phiên giao dịch: Hướng đi gần 0, Biên độ truyền dẫn mạnh"
    icon: "ActivityIcon"
    cat: "Phần 4, Kiểm chứng tương quan"
  - id: "phan-ung-co-dieu-kien-va-nhung-lam-tuong"
    label: "Phản ứng có điều kiện Á, Âu, Mỹ: 4 kịch bản thực chiến trên 2.022 ngày XAUUSD"
    icon: "AlertTriangleIcon"
    cat: "Phần 5, Kịch bản nối tiếp"
  - id: "phong-thi-nghiem-va-ma-tran-thuc-thi"
    label: "Bộ chẩn đoán phiên tương tác và Ma trận thực thi không chỉ báo"
    icon: "SlidersIcon"
    cat: "Phần 6, Ma trận thực thi"
---

```epigraph kicker="Khảo cứu Định lượng, Price Action Thuần túy & Vi cấu trúc Phiên" icon="CompassIcon" author="Charterm Research Desk, Kiểm chứng thực nghiệm trên XAUUSD (2.022 ngày H1 / 3.124 ngày D1), BTCUSD, EURUSD, USDJPY & GBPUSD" date="10/12/2026"
Loại bỏ chỉ báo khỏi biểu đồ không giúp bạn thoát khỏi bài toán xác suất. Thứ quyết định lợi nhuận trên các tài sản thanh khoản cao là nơi cụm lệnh dừng lỗ tập trung, chu kỳ truyền dẫn biến động và kỷ luật chỉ đặt cược khi cấu trúc phiên xác nhận mất cân bằng cung cầu.
```

<!-- section: id="ban-chat-giao-dich-khong-chi-bao" icon="LayersIcon" subtitle="Vì sao chỉ báo đi sau trên Vàng, FX chính và BTC, cùng bốn dữ liệu thô dùng thay công thức làm mượt" -->
## Bản chất của giao dịch không chỉ báo trên tài sản thanh khoản cao

```keyfacts
[
  {
    "value": "2.022 ngày",
    "label": "Mẫu H1 liên tục của XAUUSD (2018–2026) đủ cả 3 phiên Á, Âu, Mỹ, đối chiếu cùng EURUSD, USDJPY, GBPUSD, BTCUSD"
  },
  {
    "value": "r = -0,019 / +0,021",
    "label": "Tương quan hướng tuyến tính Á→Âu và Âu→Mỹ trên XAUUSD (xác suất cùng chiều 50,3%, vô nghĩa thống kê)"
  },
  {
    "value": "r = 0,615 (t=35,0)",
    "label": "Tương quan biên độ Á→Âu trên XAUUSD (Volatility Spillover truyền dẫn mạnh từ phiên trước sang phiên sau)"
  },
  {
    "value": "56,5% vs 49,2%",
    "label": "Xác suất Mỹ tiếp diễn khi London phá range Á: Á rộng (>= Q75) đạt 56,5% (+13,76 bps), Á nén (<= Q25) chỉ 49,2%"
  }
]
```

Phần lớn chỉ báo kỹ thuật phổ thông như RSI, MACD hay Stochastic đều biến đổi toán học từ chính chuỗi giá mở, cao, thấp, đóng cửa (OHLC) đã qua. Trên các tài sản thanh khoản cao như Vàng (`XAUUSD`), FX chính (`EURUSD`, `USDJPY`, `GBPUSD`), chỉ số Mỹ (`US500`, `NAS100`) hay `BTCUSD`, spread mỏng và dòng lệnh tổ chức phản ứng rất nhanh với tin vĩ mô.

Khi đường trung bình hay bộ dao động mới cắt nhau, nửa đầu sạch nhất của nhịp giá thường đã chạy xong. Tuy nhiên, bỏ chỉ báo không đồng nghĩa với nhìn nến bằng cảm tính. Mọi phương pháp không chỉ báo trụ được qua nhiều thập kỷ đều dựa vào bốn biến số thô có thể kiểm chứng:

- Các cực trị giá lịch sử (Swing High/Low, đỉnh đáy N ngày) đánh dấu nơi phe mua và phe bán từng đảo chiều hoặc gom lệnh chờ.
- Mốc tâm lý và số tròn. Nghiên cứu của Carol Osler tại Fed New York (2003) cho thấy trên thị trường FX, lệnh chốt lời dồn dày tại số tròn, còn lệnh dừng lỗ xếp hàng ngay phía ngoài.
- Biên độ thân và râu nến theo ngữ cảnh phiên. Thân nến dài ít bóng cho thấy lực đẩy chủ động (Displacement); bóng nến dài đóng ngược vào vùng cũ cho thấy nỗ lực phá vỡ thất bại.
- Đồng hồ thời gian (UTC Session Clock) giúp tách giờ thanh khoản mỏng khỏi giờ dòng tiền tổ chức dồn vào khớp lệnh tại London và New York.

```divider
```

<!-- section: id="nam-chien-thuat-kinh-dien-khong-chi-bao" icon="BookOpenIcon" subtitle="Cơ chế kiếm tiền, nghiên cứu hậu thuẫn và điểm yếu của từng hệ thống kinh điển" -->
## 5 chiến thuật kinh điển không dùng chỉ báo và bằng chứng định lượng

Bảng dưới đây tổng hợp năm hệ thống giao dịch không chỉ báo có lịch sử kiểm chứng dài nhất trên thị trường tài chính, từ kỷ nguyên sàn giao dịch hàng hóa thập niên 1980 đến dữ liệu định lượng hiện đại:

| Chiến thuật | Dữ liệu thô sử dụng | Cơ chế & Học thuật | Kiểm chứng thực tế |
| --- | --- | --- | --- |
| 1. Donchian N-Bar Breakout (Turtle 1983) | Giá High/Low thuần túy trong 20 hoặc 55 ngày (không làm mượt) | Time-Series Momentum (Moskowitz, Ooi & Pedersen 2012): phản ứng chậm ban đầu và dòng tiền phòng hộ trả phần bù rủi ro | BTCUSD D1 phá đỉnh 20N tăng tiếp 58,4% (+2,34%/5N), nhưng phá đáy 20N trên XAUUSD/BTCUSD thất bại >52% |
| 2. Turtle Soup & Wyckoff Spring / Upthrust | Đỉnh/đáy 20 ngày hoặc phiên trước, râu nến vượt biên rồi đóng ngược vào trong | Cụm Stop-Loss tích tụ ngay ngoài số tròn và đỉnh/đáy cũ (Osler, Fed NY 2003) tạo bẫy thanh khoản khi cầu đuổi hụt hơi | XAUUSD D1 chọc đáy 20N rồi đóng trên đáy (n=70) hồi tăng 55,7% sau 5 ngày, vượt trội so với bán đuổi (42,0%) |
| 3. Opening Range Breakout (Toby Crabel 1990) | High/Low 5–60 phút đầu phiên + khoảng đệm Stretch + ngày nén NR4/NR7 | Dòng tiền tổ chức và tái cân bằng danh mục dồn vào cửa sổ mở cửa tạo mất cân bằng cung cầu tức thời | Zarattini, Barbon & Aziz (2024): ORB 5 phút trên Top 20 cổ phiếu có RVOL cao đạt Sharpe 2,81 (cảnh báo slippage) |
| 4. Cấu trúc thị trường & S/R Flip | Đỉnh/đáy swing (Dow), biên độ thân nến, cú chạm kiểm định đầu tiên (First Retest) | Lo, Mamaysky & Wang (Journal of Finance 2000): mẫu hình cấu trúc mang thông tin gia tăng khi lọc đúng bối cảnh | Vùng cản bị phá bởi thân nến lớn và retest lần đầu giữ cấu trúc sạch hơn vùng đã chạm quá 3 lần |
| 5. Session Liquidity & Killzone Sweeps | Đồng hồ UTC (Á 00–06h, London 07–12h, NY 13–20h) + High/Low phiên trước | Lệch pha thanh khoản giữa các múi giờ (biên độ 13–15h UTC gấp 2,4 lần 04–05h UTC trên XAUUSD) | Đầu London quét đáy Á rồi đóng trong range (n=308) chạm lại đỉnh Á tới 58,1%, nhưng không nên giữ tới cuối Mỹ |

### 2.1 Donchian 20 ngày vs. Turtle Soup: Bất đối xứng tăng và giảm trên Vàng và Bitcoin

Trong nghiên cứu *Time Series Momentum* (Journal of Financial Economics, 2012), Moskowitz, Ooi và Pedersen kiểm định 58 hợp đồng tương lai thanh khoản cao. Họ cho thấy xu hướng tự tương quan theo thời gian tồn tại rõ rệt, vì người đầu cơ nhận phần bù rủi ro từ các tổ chức phòng hộ. Kênh Donchian (chỉ lấy giá cao nhất và thấp nhất 20 ngày, không làm mượt) thể hiện quy luật này ở dạng gốc.

Đi ngược hướng đó, Linda Raschke xây dựng chiến thuật **Turtle Soup** (và Richard Wyckoff mô tả mẫu hình **Spring / Upthrust**) để đánh đảo chiều khi giá vượt đỉnh/đáy 20 ngày rồi đóng cửa quay lại vào trong biên cũ. Khi chạy kiểm chứng song song trên chuỗi D1 dài hạn của Charterm, dữ liệu cho thấy sự lệch pha rất rõ giữa hai chiều mua và bán:

| Tài sản & Chuỗi D1 | Kịch bản 20 ngày (nến chạm đầu tiên) | Số mẫu | Tỷ lệ sau 5 ngày | Lợi suất TB 5 ngày |
| --- | --- | --- | --- | --- |
| BTCUSD D1 (5.002 ngày, 2013–2026) | Phá & đóng cửa trên đỉnh 20 ngày | 185 | 58,4% tăng tiếp | +2,34% |
| BTCUSD D1 (5.002 ngày, 2013–2026) | Phá & đóng cửa dưới đáy 20 ngày | 102 | 47,1% giảm tiếp | -0,58% (bán khống lỗ) |
| XAUUSD D1 (3.124 ngày, 2015–2026) | Phá & đóng cửa trên đỉnh 20 ngày | 119 | 52,9% tăng tiếp | +0,24% |
| XAUUSD D1 (3.124 ngày, 2015–2026) | Phá & đóng cửa dưới đáy 20 ngày | 81 | 42,0% giảm tiếp | -0,26% (bán khống lỗ) |
| XAUUSD D1 (3.124 ngày, 2015–2026) | Chọc đáy 20 ngày & đóng quay vào trong (Turtle Soup) | 70 | 55,7% hồi tăng | 0,00% (chọn điểm thoát sớm) |

```callout variant="warning" title="Bài học thực chiến từ dữ liệu D1 2013–2026"
Trên các tài sản có dòng tiền tích lũy vĩ mô dài hạn như Bitcoin và Vàng, **breakout chiều lên** (phá đỉnh 20 ngày) giữ kỳ vọng dương, trong khi **breakout chiều xuống** (phá đáy 20 ngày) lại có xác suất thất bại quá nửa và cho lợi suất bán khống âm (-0,26% trên Vàng, -0,58% trên Bitcoin sau 5 ngày). Nói ngắn gọn: cùng một quy tắc Donchian nhưng không thể đánh đối xứng mù quáng ở chiều bán khống trên các tài sản có độ lệch dương dài hạn.
```

### 2.2 Opening Range Breakout (Crabel 1990) và điều kiện thanh khoản

Toby Crabel (1990) coi biên độ 5 đến 60 phút đầu phiên là phép đo cân bằng ban đầu. Nghiên cứu của Carlo Zarattini, Andrea Barbon và Andrew Aziz (2024) kiểm định ORB 5 phút trên hơn 7.000 cổ phiếu Mỹ (2016–2023): đánh dàn trải toàn thị trường không thắng nổi phí, nhưng lọc đúng Top 20 cổ phiếu có khối lượng bất thường lúc mở cửa cho Sharpe Ratio 2,81.

FX và Vàng không có phiên khớp lệnh định kỳ như chứng khoán. Cách áp dụng tương đương là **chỉ kích hoạt ORB ở hai cửa sổ bùng nổ thanh khoản: mở cửa London (07:00 UTC) và mở cửa New York (13:00–13:30 UTC)**.

### 2.3 Cấu trúc thị trường (Dow) và S/R Flip (Break &amp; Retest)

Nghiên cứu của Lo, Mamaysky và Wang (*Journal of Finance*, 2000) khẳng định các mẫu hình cấu trúc biểu đồ cổ điển cung cấp thông tin gia tăng thực tế khi đặt trong đúng bối cảnh chế độ thị trường. Trong thực hành không chỉ báo, một ngưỡng hỗ trợ/kháng cự càng bị kiểm định nhiều lần càng mất lực do lệnh chờ đã khớp cạn; điểm vào có tỷ lệ rủi ro trên lợi nhuận sạch nhất là nhịp **kiểm định lại lần đầu (First Retest)** ngay sau khi vùng giá vừa bị xuyên phá bởi một nến thân dài dứt khoát.

```divider
```

<!-- section: id="cau-truc-thanh-khoan-theo-mui-gio" icon="ClockIcon" subtitle="Đo lường trực tiếp biên độ trung bình theo từng giờ trong ngày trên 46.152 nến H1 XAUUSD và 5.566 nến H1 BTCUSD" -->
## Cấu trúc thanh khoản theo múi giờ UTC: Vì sao biên độ lệch gấp 2,4 lần

Trước khi bàn đến việc phiên trước có dự báo được phiên sau hay không, cần nhìn thẳng vào cấu trúc vật lý của dòng tiền theo 24 giờ UTC. Trên 46.152 cây nến H1 của Vàng từ năm 2018 đến tháng 12/2026, độ lớn cây nến không phân bố đều mà tạo thành ba bậc thang rất rõ:

```widget id="SessionHourlyVolatilityChart"
```

- Nhịp sáng Á (01:00–02:00 UTC, 08:00–09:00 giờ Việt Nam): biên độ H1 của Vàng nhích lên 7,95–8,68 USD nhờ lực khớp lệnh từ Tokyo, Hồng Kông và Sàn Vàng Thượng Hải, rồi chùng xuống 5,03–5,34 USD vào trưa Á (04:00–05:00 UTC).
- Cửa sổ London (07:00–09:00 UTC, 14:00–16:00 giờ Việt Nam): biên độ nới lên 7,15–7,69 USD/giờ khi ngân hàng châu Âu vào lệnh và kiểm tra lại cực trị phiên Á.
- Đỉnh giao thoa Âu–Mỹ (13:00–15:00 UTC, 20:00–22:00 giờ Việt Nam): biên độ nhảy lên **12,20–12,88 USD/giờ** (gấp hơn 2,4 lần trưa Á), khớp với tin vĩ mô Mỹ và giờ mở cửa NYSE. Nhịp tương tự lặp lại trên `BTCUSD`: dù chạy 24/7, biên độ 10:00–11:00 UTC chỉ 325–332 USD nhưng vọt lên **596–679 USD/giờ** lúc 13:00–15:00 UTC.

```divider
```

<!-- section: id="kiem-chung-tuong-quan-giua-cac-phien" icon="ActivityIcon" subtitle="Đối chiếu tương quan tuyến tính về lợi suất và tương quan truyền dẫn biến động (Volatility Spillover) qua ba phiên Á, Âu, Mỹ" -->
## Tương quan giữa các phiên giao dịch: Hướng đi gần 0, Biên độ truyền dẫn mạnh

Để kiểm tra giả thuyết phiên này chạy thế nào thì phiên sau chạy theo hướng đó mà không bị thiên lệch nhớ vài kèo đẹp, tôi tách mỗi ngày giao dịch thành ba cửa sổ UTC không chồng lấn: **Phiên Á (00:00–06:59 UTC)**, **Phiên London (07:00–12:59 UTC)** và **Phiên New York (13:00–20:59 UTC)**. Sau đó tính tương quan Pearson (`r`) và thống kê `t` cho cả **hướng lợi suất** lẫn **biên độ dao động**.

```widget id="SessionReturnVsVolatilityChart"
```

| Tài sản | Số ngày | Hướng Á→Âu | Hướng Âu→Mỹ | Hướng Mỹ→Á | Biên độ Á→Âu | Biên độ Âu→Mỹ |
| --- | --- | --- | --- | --- | --- | --- |
| XAUUSD (2018–2026) | 2.022 | -0,0188 (t = -0,85) | +0,0212 (t = +0,95) | +0,0104 (t = +0,46) | 0,6149 (t = 35,04) | 0,4726 (t = 24,10) |
| BTCUSD (2026) | 232 | +0,1718 (t = +2,64) | -0,0932 (t = -1,42) | +0,0654 (t = +0,99) | 0,6305 (t = 12,32) | 0,5436 (t = 9,82) |
| EURUSD (2024–2026) | 183 | -0,0236 (t = -0,32) | +0,0022 (t = +0,03) | -0,1279 (t = -1,73) | 0,2887 (t = 4,06) | 0,2329 (t = 3,22) |
| USDJPY (2026) | 179 | +0,0240 (t = +0,32) | +0,1075 (t = +1,44) | -0,1046 (t = -1,40) | 0,3459 (t = 4,90) | 0,3542 (t = 5,04) |
| GBPUSD (2026) | 132 | +0,0693 (t = +0,79) | +0,0783 (t = +0,90) | -0,2085 (t = -2,42) | 0,1908 (t = 2,22) | 0,0417 (t = 0,48) |

```pillars
[
  {
    "pillarNumber": 1,
    "title": "Biết hướng phiên trước không đoán được hướng phiên sau",
    "badgeColor": "amber",
    "body": "Trên 2.022 ngày XAUUSD, xác suất phiên Mỹ đi cùng dấu với phiên London là **50,3%** ở cả chiều tăng và giảm. Tương quan hướng Á→Âu (`r = -0,0188`) và Âu→Mỹ (`r = +0,0212`) đều nằm gọn trong nhiễu ngẫu nhiên. Nếu một chiến lược chỉ dựa vào việc &ldquo;phiên Á xanh thì mua phiên Âu&rdquo;, kỳ vọng toán học bằng 0 trước phí."
  },
  {
    "pillarNumber": 2,
    "title": "Biên độ truyền dẫn mạnh giữa các múi giờ",
    "badgeColor": "emerald",
    "body": "Ngược lại, biên độ dao động truyền dẫn rất mạnh qua mọi múi giờ: trên XAUUSD đạt `r = 0,615` (Á→Âu, `t = 35,04`), `r = 0,473` (Âu→Mỹ, `t = 24,10`) và `r = 0,577` (Mỹ hôm trước → Á hôm sau, `t = 31,34`). Điều này giúp bạn **định cỡ Stop-Loss và mục tiêu giá** theo độ rộng của phiên vừa qua, thay vì dùng SL cứng."
  }
]
```

```quote context="Đối chiếu từ mô hình Diebold–Yilmaz Spillover & Kiểm chứng 2.022 ngày XAUUSD"
Thị trường thanh khoản cao xóa nhanh tương quan tuyến tính về hướng giữa các múi giờ, vì ai cũng dễ khai thác chênh lệch giá đó, nhưng vẫn giữ nguyên độ lan truyền biến động từ Đông sang Tây.
```

```divider
```

<!-- section: id="phan-ung-co-dieu-kien-va-nhung-lam-tuong" icon="AlertTriangleIcon" subtitle="Khi gạt tương quan tuyến tính sang một bên để kiểm tra hành vi quét đỉnh/đáy và độ nén của phiên trước" -->
## Phản ứng có điều kiện Á, Âu, Mỹ: 4 kịch bản thực chiến trên 2.022 ngày XAUUSD

Nhiều trader vẫn cảm thấy các phiên nối tiếp nhau vì giá không phản ứng tuyến tính mà phản ứng **có điều kiện tại đỉnh và đáy phiên trước**. Bốn kịch bản kiểm chứng trên dữ liệu H1 Vàng cho thấy rõ điều này.

```widget id="SessionConditionalPlaybookChart"
```

### 5.1 Lầm tưởng 1: Á nén chặt (range hẹp) + London phá biên thì Mỹ sẽ bùng nổ?

Khi xếp biên độ phiên Á so với 20 ngày liền trước, dữ liệu cho kết quả ngược hẳn lời khuyên phổ thông. Nếu phiên Á nén chặt (thuộc nhóm 25% thấp nhất, `&le; Q25`) và London đóng cửa phá khỏi vùng Á (`n = 325` ngày), phiên Mỹ chỉ đi tiếp cùng hướng London **49,2%** với lợi suất trung bình **+0,60 bps** (không có ý nghĩa thống kê).

Ngược lại, khi phiên Á **đã mở rộng mạnh từ trước (`&ge; Q75`)** và London giữ được giá đóng cửa ngoài biên Á (`n = 237` ngày), phiên Mỹ đi tiếp đạt **56,5%** với lợi suất trung bình **+13,76 bps**.

### 5.2 Lầm tưởng 2: Đầu phiên London quét đỉnh/đáy Á (Judas Swing) là tín hiệu giữ tới cuối ngày Mỹ?

Tôi kiểm tra đúng bẫy đầu phiên London: trong 2 giờ 07:00–08:59 UTC, giá chỉ quét một đầu range Á rồi nến H1 lúc 08:00 UTC đóng ngược vào trong `[Asia Low, Asia High]`. Khi quét `Asia Low` và rút chân vào trong (`n = 308`), giá hồi lên chạm `Asia High` ngay trong ngày ở **58,1%** số trường hợp.

Khi quét `Asia High` và tụt vào trong (`n = 358`), giá giảm chạm `Asia Low` **52,8%**. Nhưng nếu giữ lệnh Short đó tới đóng cửa New York (20:59 UTC), kết quả trung bình lại âm **-3,44 bps**. **Judas Swing chỉ nên đánh về đối biên trong ngày, không giữ làm lệnh đảo chiều cả ngày.**

### 5.3 6 trạng thái đóng phiên London và phản ứng phiên Mỹ

| Trạng thái London (12:59 UTC) vs Range Á | Tỷ trọng | Phản ứng phiên Mỹ | Mức TB Mỹ | Hàm ý giao dịch |
| --- | --- | --- | --- | --- |
| OnlyHighHold (London đóng > Asia High) | 23,3% (n = 472) | 50,0% Mỹ tăng tiếp | +1,39 bps | Đà tăng giữ được nhưng trung tính ở phiên Mỹ, cần cấu trúc H1/M15 riêng |
| OnlyLowHold (London đóng < Asia Low) | 19,2% (n = 389) | 53,7% Mỹ giảm tiếp | -10,20 bps | Áp lực bán xuyên biên Á có quán tính sang phiên Mỹ rõ nhất |
| OnlyHighFail (Quét Asia High, đóng trong) | 17,5% (n = 354) | 46,6% Mỹ giảm | +6,33 bps | Không giữ short mù tới cuối ngày Mỹ; chỉ chốt tại đối biên Asia Low |
| OnlyLowFail (Quét Asia Low, đóng trong) | 16,0% (n = 323) | 54,5% Mỹ tăng | +7,25 bps | Quét đáy Á trong xu hướng tăng nền tạo phản hồi dương sạch nhất |
| BothSwept (London quét cả 2 đầu Á) | 13,2% (n = 267) | Hỗn loạn 2 chiều | Không ổn định | Thanh khoản 2 đầu đã bị dọn; ưu tiên đứng ngoài chờ cấu trúc mới |
| InsideLondon (Nằm gọn trong range Á) | 10,8% (n = 217) | Nén chờ mở cửa Mỹ | Chờ ORB 13:00 UTC | Áp dụng Opening Range Breakout lúc 13:00–13:30 UTC tại New York |

### 5.4 Lầm tưởng 3 &amp; 4: Phiên Mỹ chạy cực mạnh thì Á hôm sau hồi, và sau 17h UTC còn chạy tiếp không?

Trên nhóm Top 10% ngày phiên Mỹ biến động mạnh nhất của Vàng (`n = 198`), phiên Á sáng hôm sau đảo chiều **54,0%** với mức hồi trung bình chỉ **+2,66 bps** (`t = 0,43`, không đủ bù chi phí spread nếu bán/mua ngược chiều một cách máy móc). Trên `EURUSD` và `GBPUSD` mẫu 2026 (Top 20% Mỹ), tỷ lệ Á sáng hôm sau hồi ngược đạt 64,9% và 66,7% nhưng cỡ mẫu chỉ 27–37 ngày nên cần thêm dữ liệu trước khi chuẩn hóa thành luật cứng.

Cuối cùng, nếu tách phiên Mỹ thành nửa đầu (13:00–16:59 UTC) và nửa sau (17:00–20:59 UTC) trên 2.022 ngày XAUUSD, xác suất nửa sau đi cùng chiều nửa đầu chỉ đạt **49,3%** (lợi suất trung bình **+0,06 bps**). Sau khi sàn London đóng cửa lúc 16:00–17:00 UTC (23:00–00:00 giờ Việt Nam), mọi vị thế breakout mở muộn gần như chỉ giao dịch trong nhiễu ngẫu nhiên.

```divider
```

<!-- section: id="phong-thi-nghiem-va-ma-tran-thuc-thi" icon="SlidersIcon" subtitle="Chọn trạng thái phiên Á, hành vi London và tài sản để đối chiếu chiến thuật kinh điển phù hợp với dữ liệu thực nghiệm" -->
## Bộ chẩn đoán phiên tương tác và Ma trận thực thi không chỉ báo

```mermaid title="Sơ đồ cây quyết định theo trạng thái phiên Á và London" description="Luồng phân nhánh từ lúc kết thúc phiên Á (06:59 UTC) sang lựa chọn chiến thuật Breakout, Judas Sweep hay đứng ngoài."
flowchart TD
  A["Kết thúc Phiên Á (06:59 UTC)<br/>Ghi nhận Asia High / Low &amp; Phân vị biên độ"] --> B{"Phiên Á nén (&le; Q25)<br/>hay mở rộng (&ge; Q75)?"}
  B -- "Á mở rộng &ge; Q75<br/>London đóng giữ ngoài biên" --> C["Kịch bản Thuận dòng<br/>Break &amp; Retest / ORB 13h UTC<br/>(56,5% Mỹ tiếp diễn, +13,76 bps)"]
  B -- "Đầu London (07–08h UTC)<br/>quét 1 đầu Á rồi đóng ngược vào trong" --> D["Kịch bản Judas / Turtle Soup<br/>Nhắm chốt lời tại đối biên range Á<br/>(58,1% chạm đỉnh Á khi quét đáy Á)"]
  B -- "London quét cả 2 đầu Á<br/>(13,2% số ngày)" --> E["Bẫy 2 chiều<br/>Đứng ngoài, chờ cấu trúc sau tin Mỹ"]
  B -- "Á nén &le; Q25<br/>London phá biên mỏng" --> F["Cảnh báo nhiễu<br/>Mỹ tiếp diễn chỉ 49,2% (+0,60 bps)<br/>Không đuổi Breakout sớm"]
```

```widget id="SessionPlaybookLab"
```

```callout variant="success" title="Ba nguyên tắc chốt hạ cho trader bỏ chỉ báo"
Sau khi loại bỏ chỉ báo khỏi biểu đồ, lợi thế giao dịch không đến từ cảm giác nến mà đến từ ba nguyên tắc kỷ luật sau: - Đừng đoán hướng tuyến tính giữa các phiên. Xác suất Á xanh dẫn tới Âu xanh hay Âu tăng dẫn tới Mỹ tăng đều quanh 50%. Hãy dùng phiên trước để đo **kích thước biến động** và đánh dấu **bể thanh khoản (High/Low)**.
- Ghép đúng chiến thuật với trạng thái phiên. Dùng **Turtle Soup / Judas Sweep** khi đầu phiên quét giả để ăn về đối biên range Á. Chỉ dùng **Break & Retest / ORB 13:00 UTC** khi phiên trước đã mở rộng thật sự hoặc giá đóng cửa giữ ngoài biên.
- Theo sát đồng hồ thanh khoản. Tránh đặt SL chặt khi phiên trước có biên độ cao (volatility spillover), và thu hẹp vị thế hoặc ngừng mở breakout mới sau 17:00 UTC.
```
