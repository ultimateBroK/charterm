---
themeColor: "amber"
topicLabel: "Nghiên cứu Định lượng, Fibonacci Pivot Point"
readTime: "15 phút đọc"
sections:
  - id: "giai-ma-nghich-ly-nen-phan-ung-dung-nhung-khong-thay-logic"
    label: "Vì sao nến hay phản ứng sát Fibonacci Pivot dù nhìn qua không thấy logic?"
    icon: "HelpCircleIcon"
    cat: "Phần 1, Phản ứng và logic"
  - id: "giai-phau-toan-hoc-va-dia-ly-pdh-pdl"
    label: "Công thức Fibonacci Pivot, so sánh Classic Floor và vị trí PDH/PDL"
    icon: "CompassIcon"
    cat: "Phần 2, Công thức và PDH/PDL"
  - id: "thuc-nghiem-10791-ngay-va-bi-mat-regime-bien-dong"
    label: "Kiểm chứng 10.791 ngày trên 4 tài sản theo biên độ Nén và Giãn"
    icon: "BarChart3Icon"
    cat: "Phần 3, Dữ liệu 4 tài sản"
  - id: "ba-chien-thuat-thuc-chien-voi-fibonacci-pivot"
    label: "3 cách dùng Fibonacci Pivot như bản đồ bối cảnh thay vì tường bê tông"
    icon: "TargetIcon"
    cat: "Phần 4, 3 cách giao dịch"
  - id: "bo-tinh-fibonacci-pivot-va-chan-doan-regime"
    label: "Bộ tính Fibonacci Pivot Point và nhận diện trạng thái biến động"
    icon: "CalculatorIcon"
    cat: "Phần 5, Bộ tính tương tác"
  - id: "nam-loi-chi-tu-va-checklist-truoc-phien"
    label: "5 lỗi thường gặp khi dùng Pivot và checklist 60 giây trước phiên"
    icon: "ShieldAlertIcon"
    cat: "Phần 6, Lỗi thường gặp & Checklist"
---

```epigraph kicker="Ghi chú Nghiên cứu Vi cấu trúc" author="Charterm Research Desk"
Khi một chỉ báo hay đúng nhưng bạn không giải thích được lý do, phần lớn nguyên nhân nằm ở hình học của biên độ phiên trước và cách mắt bạn tự nhớ lại những lần trúng.
```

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
  },
  {
    "pillarNumber": 4,
    "title": "",
    "badgeColor": "blue",
    "body": ""
  }
]
```

<!-- section: id="giai-ma-nghich-ly-nen-phan-ung-dung-nhung-khong-thay-logic" icon="HelpCircleIcon" subtitle="Tách phần ảo giác thị giác khỏi hình học biên độ và cụm lệnh đứng sau Fibonacci Pivot Point" -->
## Vì sao nến hay phản ứng sát Fibonacci Pivot dù nhìn qua không thấy logic?

Nhiều trader bật Fibonacci Pivot Point lên chart XAUUSD hay EURUSD rồi thấy cùng một chuyện khó chịu: nến cứ rút râu sát `R1`, bật lại ở `PP`, hoặc chững nhịp ngay `S2`. Thế nhưng khi tự hỏi vì sao phép nhân máy móc với `0,382` và `0,618` lại chặn được dòng tiền toàn cầu, bạn không tìm ra câu trả lời thuyết phục.

Cảm giác ngờ vực đó hoàn toàn lành mạnh. Thị trường không chạy theo tỷ lệ vàng. Hiện tượng nến phản ứng sát các đường Pivot đến từ ba nguyên nhân cụ thể: bẫy nhận thức do lưới đường kẻ dày, hình học biên độ của phiên trước, và cụm lệnh chờ tụ quanh những mốc ai cũng thấy giống nhau.

### 1.1 Ảo giác lưới 7 đường và bài kiểm tra Placebo

Một bộ Fibonacci Pivot ngày vẽ sẵn 7 đường ngang từ `S3` đến `R3`, phủ 200% biên độ phiên trước quanh tâm `PP`. Hai đường liền kề chỉ cách nhau từ `0,236 × Range` đến `0,382 × Range`. Lưới dày như vậy nên đỉnh hay đáy trong ngày rất dễ rơi gần một đường nào đó.

Để kiểm tra xem các hệ số Fibonacci có tác dụng riêng nào không, chúng tôi chạy một bài đối chứng (Placebo Test) trên **46.239 nến H1 (2.050 ngày giao dịch từ 11/2018 đến 12/2026)** của XAUUSD trong dữ liệu lịch sử Charterm. Chúng tôi đặt bộ tỷ lệ chuẩn `0,382 / 0,618 / 1,000` cạnh bộ số bịa `0,273 / 0,517 / 0,834` mà không phần mềm hay trader nào dùng:

| Hệ thống đường kẻ (2.050 ngày H1 XAUUSD) | Tầng 1 (R1 / S1) | Tầng 2 (R2 / S2) | Tầng 3 (R3 / S3) | Độ phủ đỉnh/đáy ngày |
| --- | --- | --- | --- | --- |
| Fibonacci Pivot (0,382 / 0,618 / 1,000) | 52,7% đóng ngược, 58,3% đảo 0,2R | 50,0% đóng ngược, 61,0% đảo 0,2R | 50,2% đóng ngược, 59,9% đảo 0,2R | 51,5% đỉnh/đáy ngày rơi trong ±10% Range |
| Lưới Placebo bịa đặt (0,273 / 0,517 / 0,834) | 54,3% đóng ngược, 61,6% đảo 0,2R | 50,9% đóng ngược, 60,5% đảo 0,2R | 53,3% đóng ngược, 65,7% đảo 0,2R | 59,1% đỉnh/đáy ngày rơi trong ±10% Range |
| Classic Floor Pivot (2P−L / P+R / H+2(P−L)) | 51,2% đóng ngược, 61,6% đảo 0,2R | 50,2% đóng ngược, 59,9% đảo 0,2R | 54,2% đóng ngược, 60,0% đảo 0,2R | Biên ngoài giãn quá rộng sau ngày tin lớn |
| Đỉnh/Đáy hôm qua (PDH / PDL độc lập) | 51,1% đóng ngược, 56,4% đảo 0,2R | Không có tầng 2 | Không có tầng 3 | Mốc thanh khoản thật (Stop Pool) rõ nhất |

```callout variant="warning" title="Kết luận từ bài kiểm tra Placebo" icon="ShieldAlertIcon"
Trên 2.050 ngày H1 của Vàng, bộ số bịa `0,273 / 0,517 / 0,834` vẫn cho tỷ lệ rút râu đóng ngược (`50,9%–54,3%`) và tỷ lệ đỉnh/đáy ngày rơi trong vùng `±10% Range` (`59,1%`) ngang ngửa bộ Fibonacci thật (`50,0%–52,7%` và `51,5%`). Cứ kéo giá đi xa khỏi điểm cân bằng rồi đo xác suất giật ngược `0,2 × Range`, đường nào cũng tạo phản ứng khoảng 58%–62% nhờ nhịp hồi ngắn hạn.
```

### 1.2 Hình học biên độ ẩn trong công thức Pivot

Nếu các con số bịa cũng cho phản ứng tương tự, vậy Fibonacci Pivot Point có còn giá trị gì không? **Có.** Bộ ba hệ số `0,382`, `0,618` và `1,000` đặt quanh điểm `PP` vô tình dựng lên một bản đồ khá sát với cấu trúc giá của phiên hôm trước:

- Tâm `PP` ước lượng nhanh vùng giá cân bằng (Value/VWAP). Viết lại `PP = (H + L + C) / 3` ta có `PP = Mid + (C − Mid) / 3`, tức trung điểm hôm qua dịch 1/3 về phía giá đóng cửa. Khi bạn thiếu Volume Profile hoặc sổ lệnh CME, `PP` là thước đo nhanh nhất cho vùng giá công bằng (Fair Value) phiên trước.
- Hành lang `[S1, R1]` có độ rộng gần sát Value Area. Khoảng cách từ `S1` lên `R1` là `0,382 × 2 = 76,4%` biên độ cũ, xấp xỉ mức chuẩn `68%–70%` của VAH/VAL. Trong 3.106 ngày XAUUSD, `R1` nằm gọn trong đỉnh hôm qua (`PDH`) ở **83,1%** số phiên.
- Biên `R2 / S2` rơi vào đúng vùng quét dừng lỗ ngoài đỉnh đáy cũ. Trên một phiên cân bằng (`PP ≈ Mid`), `PDH` cách `PP` `0,500 × Range`, còn `R2` cách `0,618 × Range`, nhô ngoài `PDH` đúng `11,8%` biên độ hôm qua. Thực nghiệm cho thấy **87,3%** ngày XAUUSD có `R2 > PDH`. Khi giá xuyên đỉnh đáy hôm qua để quét stop của phe đánh biên rồi hụt lực, điểm quay đầu thường nằm quanh `R2/S2`.
- Biên `R3 / S3` đo đúng 1 lần biên độ ngày trước. Do `R3 = PP + 1,000 × Range`, khoảng cách từ tâm ra biên ngoài trung bình bằng `1,01 × ADR20` trên XAUUSD. Bạn dùng mốc này để biết giá đang chạy bình thường hay đã giãn quá đà.

### 1.3 Điểm hội tụ chung (Schelling Point) trên sổ lệnh

Trong lý thuyết trò chơi, khi nhiều người cần chọn cùng một mốc giá mà không bàn trước với nhau, họ thường chọn mốc ai cũng nhìn thấy giống hệt nhau (gọi là *Schelling Point*). Khác với Fibonacci Retracement vẽ tay (mỗi trader kéo một đỉnh đáy khác nhau nên ra 10 mức giá), Fibonacci Pivot Point chỉ tính từ đúng 3 con số `H`, `L`, `C` của nến ngày đã đóng.

Chính vì giống nhau trên mọi phần mềm, nhiều bot hồi quy (mean-reversion algo) và trader trên TradingView/MT5 đều kê lệnh Limit hoặc chốt lời quanh `PP` và `R2/S2`. Khi cụm lệnh chờ dày đúng ở vùng quét thanh khoản ngoài `PDH/PDL`, lệnh thị trường va vào tường lệnh Limit tạo ra những cây nến rút râu sắc nét bạn hay gặp trên biểu đồ.

```divider
```

<!-- section: id="giai-phau-toan-hoc-va-dia-ly-pdh-pdl" icon="CompassIcon" subtitle="Cách từng phép tính hoạt động và lý do Fibonacci Pivot hợp hơn với tài sản biên độ rộng như Vàng hay Nasdaq" -->
## Công thức Fibonacci Pivot, so sánh Classic Floor và vị trí PDH/PDL

### 2.1 Công thức chuẩn và từng tầng giá

Fibonacci Pivot Point lấy dữ liệu cố định của phiên đã đóng (Ngày cho đánh Intraday, Tuần cho Swing), gồm Giá cao nhất (`H`), Giá thấp nhất (`L`) và Giá đóng cửa (`C`). Sau khi tính biên độ `Range = H − L`, cả 7 đường giữ nguyên suốt phiên kế tiếp và không đổi (không repaint):

```math title="Hệ công thức Fibonacci Pivot Point (Khóa tĩnh sau khi đóng phiên)" description="PP là trung điểm phiên trước dịch 1/3 về giá đóng cửa; các mức R/S mở rộng đối xứng theo tỷ lệ 38,2%, 61,8% và 100% của Range = H − L."
\begin{aligned}
\text{PP} &= \frac{H + L + C}{3} = \frac{H + L}{2} + \frac{C - \frac{H+L}{2}}{3} \\
R_1 &= \text{PP} + 0.382\,(H - L), \quad R_2 = \text{PP} + 0.618\,(H - L), \quad R_3 = \text{PP} + 1.000\,(H - L) \\
S_1 &= \text{PP} - 0.382\,(H - L), \quad S_2 = \text{PP} - 0.618\,(H - L), \quad S_3 = \text{PP} - 1.000\,(H - L)
\end{aligned}
```

### 2.2 Fibonacci Pivot khác Classic Floor thế nào khi đo theo ADR?

Classic Pivot (Floor Trader Pivot) xuất phát từ sàn hô giá vật lý tại Chicago, dùng phép phản chiếu `R1 = 2×PP − L` và cộng nguyên biên độ `R2 = PP + (H − L)`. Trên các mã chạy mạnh như XAUUSD hay NAS100, sau một ngày ra tin CPI/FOMC biên độ lớn, các mức `R2` và `R3` của Classic bị đẩy ra quá xa so với tầm chạy bình thường.

| Tầng Pivot | Công thức Fibonacci | Công thức Classic | Khoảng cách Fib (ADR20) | Khoảng cách Classic (ADR20) | Ý nghĩa thực chiến |
| --- | --- | --- | --- | --- | --- |
| Tâm cân bằng (PP) | (H + L + C) / 3 | (H + L + C) / 3 | 0,00 ADR | 0,00 ADR | Điểm cân bằng có trọng số giá đóng cửa; 74,5% phiên XAUUSD chạm lại mốc này. |
| Tầng 1 (R1 / S1) | PP ± 0,382 × (H − L) | 2×PP − L  /  2×PP − H | 0,39 ADR | 0,51 ADR | Khoảng [S1, R1] rộng 76,4% biên độ cũ, tương đương Value Area (~70%). Quá hẹp để chặn giá. |
| Tầng 2 (R2 / S2) | PP ± 0,618 × (H − L) | PP ± (H − L) | 0,62 ADR | 1,01 ADR | 87,3% số ngày nằm nhô nhẹ ngoài PDH/PDL, đúng vùng quét dừng lỗ. |
| Tầng 3 (R3 / S3) | PP ± 1,000 × (H − L) | H + 2(PP − L) / L − 2(H − PP) | 1,01 ADR | 1,52 ADR | Trần mở rộng đúng 100% biên độ phiên trước. Classic R3 giãn tới 1,52 ADR nên thường nằm ngoài tầm giá. |

Trên 3.106 ngày XAUUSD, ba tầng `R1 / R2 / R3` của Fibonacci nằm gọn ở `0,39 / 0,62 / 1,01 ADR(20)`, còn Classic giãn tới `0,51 / 1,01 / 1,52 ADR(20)`. Nhờ có mốc trung gian `0,618`, Fibonacci Pivot lấp đúng khoảng trống ngay ngoài `PDH/PDL`, nơi Classic bỏ trống một quãng dài từ `R1` tới `R2`.

### 2.3 Hình dạng nến hôm qua kéo lệch bản đồ hôm nay ra sao?

Nhiều trader đọc `R1/S1` ngày nào cũng như nhau. Thực tế, vì công thức `PP` cộng thêm giá đóng cửa `C`, cả lưới 7 đường sẽ nghiêng về phía phe thắng phiên trước:

| Hình thái phiên trước | Vị trí tâm PP | Vị trí R1 / S1 | Vị trí R2 / S2 | Cách đọc bản đồ phiên hôm nay |
| --- | --- | --- | --- | --- |
| Ngày Cân bằng (Doji / Range, C ≈ Mid) | PP ≈ 50% biên độ hôm qua | R1 = L + 88,2% R, S1 = L + 11,8% R (nằm trong PDH/PDL) | R2 = H + 11,8% R, S2 = L − 11,8% R (quét nhẹ ngoài PDH/PDL) | Lưới đối xứng hai bên. Nếu phiên trước đã giãn rộng, R2/S2 dễ là vùng quét thanh khoản. |
| Ngày Tăng mạnh (Trend Bull, C ≈ H) | PP ≈ L + 66,7% R (vùng hồi 1/3 từ đỉnh) | R1 ≈ H + 4,9% R (sát đỉnh cũ), S1 ≈ L + 28,5% R (vùng Discount) | R2 ≈ H + 28,5% R, S2 ≈ L + 4,9% R (sát đáy cũ PDL) | Cả lưới dịch lên theo xu hướng. PP đỡ nhịp hồi nông, còn S1 rơi vào vùng Discount/OTE (~71,5% sóng tăng). |
| Ngày Giảm mạnh (Trend Bear, C ≈ L) | PP ≈ L + 33,3% R (vùng hồi 1/3 từ đáy) | S1 ≈ L − 4,9% R (sát đáy cũ), R1 ≈ L + 71,5% R (vùng Premium) | S2 ≈ L − 28,5% R, R2 ≈ H − 4,9% R (sát đỉnh cũ PDH) | Cả lưới dịch xuống theo lực bán. Nhịp hồi về PP hoặc R1 (Premium) mới hợp để canh bán tiếp diễn, thay vì bắt đáy ở S1. |

```quote context="Quy tắc dịch chuyển trọng tâm theo giá đóng cửa"
Sau một ngày tăng đóng sát đỉnh, Fibonacci Pivot không gợi ý bạn bán ở R1. Công thức kéo PP lên vùng hồi 1/3 và đặt S1 đúng vùng Discount sâu (~71,5% sóng tăng hôm qua) để bạn chờ mua khi giá hồi.
```

```divider
```

<!-- section: id="thuc-nghiem-10791-ngay-va-bi-mat-regime-bien-dong" icon="BarChart3Icon" subtitle="Dùng một cách đánh cho mọi ngày rất dễ thua; bộ lọc biên độ phiên trước đảo ngược hẳn xác suất chạm mức" -->
## Kiểm chứng 10.791 ngày trên 4 tài sản theo biên độ Nén và Giãn

### 3.1 Xác suất chạm mức trên Vàng, Forex, chỉ số Mỹ và Bitcoin

Chúng tôi quét dữ liệu nến ngày (D1) trong Charterm SQLite gồm **10.791 ngày giao dịch** trên bốn thị trường: XAUUSD (3.106 ngày), EURUSD (1.378 ngày), NAS100 (1.359 ngày) và BTCUSD (4.948 ngày). Kết quả khá đồng đều giữa bốn tài sản khác nhau:

| Tài sản & Cỡ mẫu | Chạm PP | Chạm R1/S1 | Chạm R2/S2 | Chạm R3/S3 | Thiên hướng mở cửa | Đảo chiều theo Regime |
| --- | --- | --- | --- | --- | --- | --- |
| XAUUSD (3.106 ngày, 2015–2026) | 74,5% | 88,8% | 66,2% | 36,1% | Open > PP: 64,8% đóng > PP | Nén: 67,4% tới R3/S3, Giãn: 59,4% kẹt [S2, R2] |
| EURUSD (1.378 ngày, 2021–2026) | 74,8% | 86,3% | 65,4% | 34,7% | Open < PP: 64,9% đóng < PP | Nén: 68,6% tới R3/S3, Giãn: 58,7% kẹt [S2, R2] |
| NAS100 (1.359 ngày, 2022–2026) | 68,7% | 87,5% | 66,7% | 39,4% | Open > PP: 68,5% đóng > PP | Nén: 74,1% tới R3/S3, Giãn: 60,3% kẹt [S2, R2] |
| BTCUSD (4.948 ngày, 2013–2026) | 78,5% | 85,7% | 62,4% | 37,1% | Open > PP: 64,0% đóng > PP | Nén: 59,4% tới R3/S3, Giãn: 60,3% kẹt [S2, R2] |

- Giá quay về chạm lại `PP` ở `68,7%` (NAS100) đến `78,5%` (BTCUSD) số phiên. Khi phiên sáng đẩy giá rời xa `PP` mà chưa chạm, `PP` là mục tiêu chốt lời dễ đạt cho lệnh đánh hồi.
- Có tới 86%–89% số ngày giá xuyên qua `R1` hoặc `S1`. Cố bán chặn đầu hay mua bắt đáy ở hai mốc này là cách mất tiền phổ biến nhất với Pivot.
- Vị trí mở cửa so với `PP` cho thiên hướng khá rõ. Trên NAS100, ngày mở cửa trên `PP` có `68,5%` đóng cửa vẫn nằm trên `PP` (XAUUSD đạt `64,8%`; EURUSD chiều giảm `Open < PP → Close < PP` đạt `64,9%`).

### 3.2 Biên độ phiên trước quyết định nên đánh Fade hay Breakout

Nhiều bài hướng dẫn Pivot bỏ qua đúng chi tiết quan trọng này. Công thức nhân trực tiếp với biên độ hôm qua (`H − L`), nên lưới Pivot hôm nay rộng hay hẹp tùy thuộc vào việc hôm qua yên ắng hay bung tin. Biến động lại thường quay về mức trung bình: ngày nén hẹp hay dẫn sang ngày bùng nổ, còn ngày bung quá mạnh hay dẫn sang ngày co hẹp tích lũy.

```widget id="FibonacciPivotRegimeTouchChart"
```

Trên biểu đồ 3.106 ngày XAUUSD phía trên, hai nhóm ngày tách nhau rất rõ:

- Sau phiên Nén (`PrevRange < 0,70 × ADR20`), các mức Pivot hôm nay dính sát quanh giá mở cửa. Có **97,7%** ngày chạm `R1/S1`, **90,9%** xuyên qua `R2/S2` và **67,4%** đi thẳng tới `R3/S3` (NAS100 đạt **74,1%**). Chỉ `9,1%` số ngày nằm yên trong `[S2, R2]`.
- Sau phiên Giãn mạnh (`PrevRange > 1,30 × ADR20`), các mức Pivot giãn rộng hẳn. Khi đó **59,4%** số ngày nằm gọn trong `[S2, R2]` (NAS100 và BTCUSD đều `60,3%`), và tỷ lệ giá chạy tới `R3/S3` tụt xuống còn **10,0%–12,1%**.

### 3.3 Kiểm chứng 46.239 nến H1 XAUUSD: chạm mù lỗ bao nhiêu?

Chúng tôi chạy thử 4 quy tắc cơ học trên 2.050 ngày H1 của XAUUSD (2018–2026) và đóng toàn bộ lệnh vào cuối ngày nếu chưa chạm SL hoặc TP:

```widget id="FibonacciPivotPlaceboAndBacktestChart"
```

```callout variant="info" title="Bài học từ 8 năm dữ liệu H1 XAUUSD" icon="ActivityIcon"
Đặt Limit chặn đầu mù tại `R1/S1` (`-74,9R`, PF `0,93`) hay `R2/S2` (`-37,7R`, PF `0,94`) đều cho kỳ vọng âm về dài hạn. Đánh ngược ở `R3/S3` còn tệ hơn (`-12,9R`, PF `0,66`) vì giá chạy tới đó thường rơi vào Trend Day mạnh. Khi thêm đúng 3 điều kiện: (1) `PrevRange ≥ 1,0 × ADR20`, (2) vào giờ London/NY (`07:00–17:00 UTC`), và (3) đợi nến H1 quét qua `R2/S2` rồi đóng rút ngược vào trong, kết quả đổi từ âm sang dương (**109 lệnh, PF 1,24, kỳ vọng +0,108R/lệnh, tổng +11,8R**) ngay cả khi chưa tinh chỉnh điểm vào trên M15 hay ghép cấu trúc SMC.
```

```divider
```

<!-- section: id="ba-chien-thuat-thuc-chien-voi-fibonacci-pivot" icon="TargetIcon" subtitle="Gắn các mức Pivot với biên độ Nén/Giãn, Killzone và hành động giá thay vì coi đường kẻ là tường bê tông" -->
## 3 cách dùng Fibonacci Pivot như bản đồ bối cảnh

Bạn nên dùng Fibonacci Pivot để đọc bối cảnh và đo khoảng cách biến động. Đừng bấm lệnh chỉ vì giá vừa chạm một đường kẻ. Trước khi mở lệnh, hãy đi qua cây quyết định 3 nhánh dưới đây:

```mermaid title="Cây quyết định 3 chế độ giao dịch với Fibonacci Pivot Point"
flowchart TD
  A["Mở phiên mới: Tính PrevRange = H − L và tỷ lệ PrevRange / ADR(20)"] --> B{"Tỷ lệ biến động phiên trước?"}
  B -->|"< 0,70 (Ngày Nén / Inside Day)"| C["CHẾ ĐỘ BREAKOUT & EXPANSION"]
  B -->|"0,70 – 1,30 (Ngày Chuẩn)"| D["CHẾ ĐỘ CHỌN LỌC HỢP LƯU"]
  B -->|"> 1,30 (Ngày Giãn mạnh / Sau tin)"| E["CHẾ ĐỘ MEAN REVERSION (FADE)"]

  C --> C1["Cấm đánh ngược ở R1/S1 (97,7% bị xuyên)"]
  C1 --> C2["Đợi phá dứt khoát R1/S1 theo hướng Open vs PP"]
  C2 --> C3["Vào lệnh khi Retest R1/S1 hoặc FVG, Mục tiêu R2 → R3"]

  D --> D1["Chỉ đánh khi PP hoặc R2/S2 trùng Weekly Pivot / PDH-PDL / OB"]
  D1 --> D2["Bắt buộc chờ xác nhận phá cấu trúc M15 (MSS/CHOCH)"]

  E --> E1["59,4% bị nhốt gọn trong [S2, R2], R3 chỉ 12,1%"]
  E1 --> E2["Chờ quét thanh khoản qua PDH/PDL chạm R2/S2 vào Killzone London/NY"]
  E2 --> E3["Nến đóng ngược vào trong biên → SL sau râu + đệm, TP về PP"]
```

### 4.1 Setup 1: Fade tại R2/S2 sau phiên Giãn rộng (≥ 1,0 ADR)

Setup này gom cùng lúc ba lợi thế: biến động có xu hướng thu hẹp sau ngày giãn rộng, vị trí quét dừng lỗ nằm ngay ngoài `PDH/PDL` (`87,3%` số ngày `R2 > PDH`) và giá hay quay về `PP`.

1. Kiểm tra bối cảnh trước tiên. Biên độ ngày hôm qua phải đạt ít nhất `1,0 × ADR(20)` (đẹp nhất trên `1,3 × ADR(20)`) và trong ngày không có tin đỏ như CPI, NFP hay FOMC.
2. Đợi giá vào phiên London hoặc đầu phiên New York quét qua `PDH` chạm vùng `R2` (canh bán), hoặc quét qua `PDL` chạm `S2` (canh mua).
3. Bỏ thói quen đặt Limit mù. Chờ nến M15 hoặc H1 rút râu đóng lại bên trong biên `R2/S2`; đẹp hơn nữa là có nhịp phá cấu trúc nhỏ (MSS/CHOCH) trên M5–M15.
4. Đặt SL sau đỉnh hoặc đáy râu quét, cộng thêm đệm `0,05–0,10 × PrevRange` để tránh bị quét sát vạch `R2`. Chốt 50% tại `R1/S1` rồi dời hòa vốn, phần còn lại hướng về `PP`. Chỉ vào khi R:R đạt ít nhất `2,0 : 1`.

### 4.2 Setup 2: Breakout và Retest R1/S1 sau phiên Nén (< 0,70 ADR)

Ở những ngày sau phiên Nén (Inside Day, biên độ hôm qua dưới `0,70 × ADR20`), dữ liệu H1 ở Phần 3 vẫn cho thấy mua đuổi ngay khi nến H1 đóng vượt `R1/S1` có kỳ vọng hơi âm (`-0,036R`). Nguyên nhân là bạn phải đặt SL khá xa về tận `PP`, trong khi giá hay hồi lại kiểm định mốc vừa phá trước khi đi tiếp.

1. Chọn hướng theo vị trí mở cửa so với `PP` (`Open > PP` ưu tiên mua; `Open < PP` ưu tiên bán) và đồng pha với xu hướng H4.
2. Chờ một nến M15/H1 thân đặc (đóng gần cực trị, ít râu cản) phá dứt khoát qua `R1` hoặc `S1` và để lại khoảng trống giá (FVG).
3. Đừng đuổi theo cây nến phá vỡ. Bạn canh vào khi giá hồi về kiểm định lại đúng đường `R1/S1` vừa phá (giờ đổi vai trò hỗ trợ/kháng cự) hoặc vùng FVG nằm ngay sau mốc đó.
4. Do xác suất chạm `R2/S2` là `90,9%` và tới `R3/S3` lên tới `67,4%–74,1%`, đặt TP1 tại `R2/S2` và giữ phần còn lại nhắm tới `R3/S3` thay vì chốt sớm.

### 4.3 Setup 3: Lọc vùng hợp lưu đa khung (Weekly + Daily + cấu trúc giá)

Để không bị rối bởi lưới 7 đường, hãy loại bớt các đường đứng lẻ loi và chỉ giữ lại **2 vùng giao cắt mạnh nhất trong ngày**:

- Chú ý nơi `Daily R2` trùng sát `Weekly PP` hoặc `Weekly R1`. Lúc đó cả trader trong ngày lẫn trader swing đều theo dõi chung một vùng giá, nên xác suất phản ứng cao hơn đường Daily đứng một mình.
- Sau một ngày tăng đóng sát đỉnh (`Close` nằm trong 25% trên cùng của biên độ), đường `Daily PP` nằm ngay vùng hồi 1/3. Nếu mốc `PP` trùng thêm Order Block hoặc FVG trên H1/M15, bạn có điểm tiếp diễn xu hướng với tỷ lệ R:R đẹp.
- Luôn coi mỗi mức Fibonacci Pivot là một vùng rộng `±0,05 × PrevRange` (khoảng 1,5 đến 3 USD trên Vàng), đừng kẻ một vạch mảnh. Như vậy bạn sẽ không bỏ lỡ lệnh đẹp chỉ vì thiếu 0,5 USD, cũng không cắt non khi râu nến chọc lố 1–2 USD rồi rút về.

```divider
```

<!-- section: id="bo-tinh-fibonacci-pivot-va-chan-doan-regime" icon="CalculatorIcon" subtitle="Nhập High, Low, Close phiên vừa đóng cùng ADR(20) để ra 7 mức giá và chế độ đánh trong 5 giây" -->
## Bộ tính Fibonacci Pivot Point và nhận diện trạng thái biến động

### 5.1 Tính tọa độ và phân loại trạng thái phiên

```widget id="FibPivotCalculator"
```

```divider
```

<!-- section: id="nam-loi-chi-tu-va-checklist-truoc-phien" icon="ShieldAlertIcon" subtitle="Tránh sai múi giờ đóng nến, vẽ quá nhiều đường và thói quen chặn đầu xu hướng" -->
## 5 lỗi thường gặp khi dùng Pivot và checklist 60 giây trước phiên

### 6.1 5 lỗi khiến trader dùng Fibonacci Pivot vẫn thua đều

1. Đừng đặt Limit mù tại `R1` hoặc `S1`. Trên cả 4 tài sản (Vàng, EURUSD, NAS100, BTCUSD), giá chạm và xuyên `R1/S1` ở `85,7%–88,8%` số ngày. Backtest 8 năm XAUUSD H1 cho thấy Fade mù ở `R1/S1` lỗ nặng nhất (`-74,9R`). Dùng `R1/S1` để xác nhận phá vỡ hoặc chốt lời một phần, đừng chặn đầu.
2. Tránh bắt đỉnh hay đáy tại `R3/S3` vì nghĩ giá đã đi xa. Dữ liệu cho thấy cản tàu ở `R3/S3` có Profit Factor tệ nhất (`0,66`, winrate `35,7%`). Khi giá đủ lực tới `R3/S3`, phần lớn đó là ngày tin vĩ mô hoặc Trend Day.
3. Kiểm tra múi giờ đóng nến D1 giữa sàn Forex/CFD và chuẩn New York. Fibonacci Pivot phụ thuộc vào `H, L, C` lúc chốt ngày. Thị trường liên ngân hàng Forex và Vàng chốt nến lúc **17:00 giờ New York (04:00 sáng VN mùa hè / 05:00 sáng VN mùa đông)**, khớp máy chủ GMT+2/+3. Nếu dùng sàn chốt theo UTC 00:00 (07:00 sáng VN), cả bộ `PP, R1–R3, S1–S3` sẽ lệch khỏi bản đồ đa số đang xem. Riêng Crypto 24/7 luôn tính theo UTC 00:00.
4. Không bật cùng lúc Daily, Weekly và Monthly Pivot. Nhét 21 đường ngang lên chart M15 khiến giá đi đâu cũng vướng cản, dễ tê liệt phân tích hoặc viện cớ cho lệnh thua. Chỉ bật **Daily Pivot** và đánh dấu tay tối đa 1–2 đường **Weekly Pivot** gần giá nhất.
5. Đừng ép dùng Pivot thứ Sáu khi thứ Hai mở Gap lớn. Nếu Gap đầu tuần vượt `0,5 × ADR` do tin cuối tuần, bộ Pivot từ nến thứ Sáu bị bỏ xa và mất liên kết với phiên hiện tại. Ngày đó hãy đọc Opening Range trong phiên thay vì dựa vào Pivot cũ.

### 6.2 Checklist 60 giây trước phiên giao dịch

```callout variant="success" title="5 bước kiểm tra nhanh trước khi bấm lệnh với Fibonacci Pivot" icon="CheckCircle2Icon"
- Tính `PrevRange / ADR(20)` để chọn chế độ phiên. Dưới `0,70` chỉ canh Breakout + Retest; trên `1,30` canh Fade `R2/S2` về `PP`; ở giữa chỉ đánh khi hợp lưu rõ.
- Xem giá mở cửa đang ở trên hay dưới `PP`, đồng thời kiểm tra `R1/S1` và `R2/S2` nằm trong hay ngoài `PDH/PDL`.
- Gạch bớt 5 đường nhiễu, giữ đúng 2 vùng trọng tâm. Khoanh vùng rộng `±0,05 × PrevRange` quanh mốc hợp lưu cao nhất (ví dụ `R2` ngoài `PDH` hoặc `PP` trùng FVG/Weekly Pivot).
- Chờ đúng giờ London hoặc New York và đợi nến đóng xác nhận (rút râu đóng ngược vào biên cho lệnh Fade, hoặc nến đặc kèm Retest cho lệnh Breakout).
- Giữ khối lượng cố định `0,25%–0,50%` tài khoản. Đặt SL sau râu quét kèm đệm biến động và chỉ vào lệnh khi mục tiêu (`PP` hoặc `R2/R3`) cho R:R tối thiểu `2,0 : 1`.
```
