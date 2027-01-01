---
themeColor: "amber"
topicLabel: "Chiến thuật Intraday, XAUUSD & US500"
readTime: "18 phút đọc"
sections:
  - id: "bai-toan-quy-10k-va-ly-do-chon-hai-cap"
    label: "Bài toán quỹ 10K 2-Step GOAT và lý do chỉ chọn XAUUSD hoặc US500"
    icon: "ShieldCheckIcon"
    cat: "Phần 1, Bài toán Quỹ 10K"
  - id: "hai-ban-tinh-vi-cau-truc-doi-lap"
    label: "Hai bản tính vi cấu trúc đối lập: Động lượng phá vỡ (XAUUSD) vs. Quét thanh khoản (US500)"
    icon: "LayersIcon"
    cat: "Phần 2, Bản tính tài sản"
  - id: "chien-thuat-xauusd-asia-range-breakout"
    label: "Chiến thuật XAUUSD: Asia Range Breakout trong ngày (H1 chuẩn & M15 tăng tốc)"
    icon: "TargetIcon"
    cat: "Phần 3, Chiến thuật XAUUSD"
  - id: "chien-thuat-us500-pdh-pdl-sweep-va-ny-orb"
    label: "Chiến thuật US500: PDH/PDL Liquidity Sweep & NY Open Range Breakout (H1)"
    icon: "ActivityIcon"
    cat: "Phần 4, Chiến thuật US500"
  - id: "quan-tri-von-va-bo-tinh-lot-10k-goat"
    label: "Quản trị vốn 10K 2-Step GOAT, bảng kiểm chứng và bộ tính Lot tương tác"
    icon: "SlidersIcon"
    cat: "Phần 5, Quản trị vốn & Lot"
  - id: "sop-lich-trinh-thuc-chien-gio-vn"
    label: "SOP thực chiến theo giờ Việt Nam (UTC+7) và 6 nguyên tắc không giữ lệnh qua đêm"
    icon: "CalendarClockIcon"
    cat: "Phần 6, SOP Giờ Việt Nam"
---

```epigraph kicker="Chuyên khảo Thực chiến, Giao dịch Trong ngày & Quỹ 10K 2-Step GOAT" icon="CompassIcon" author="Charterm Research Desk, Kiểm chứng thực nghiệm trên dữ liệu H1/M15 XAUUSD (25 tháng) & US500 (1.604 nến H1)" date="10/12/2026"
Trên tài khoản quỹ có trần lỗ ngày 4%, mở nhiều cặp tương quan cùng lúc hoặc ôm lệnh qua đêm làm tài khoản thủng luật nhanh hơn cả chuỗi thua 10 lệnh. Đánh một cặp duy nhất, chọn cơ chế hợp bản tính tài sản đó và đóng sạch trước 20:00 UTC là cách ngắn và nhẹ tâm lý nhất để qua cả hai vòng thi.
```

<!-- section: id="bai-toan-quy-10k-va-ly-do-chon-hai-cap" icon="ShieldCheckIcon" subtitle="Phân tích ràng buộc 4% Daily / 10% Static và kết quả đối chiếu trên 5 cặp tài sản phổ biến" -->
## Bài toán quỹ 10K 2-Step GOAT và lý do chỉ chọn XAUUSD hoặc US500

```keyfacts
[
  {
    "value": "0 lệnh qua đêm",
    "label": "Toàn bộ vị thế đóng cưỡng bức lúc 20:00 UTC (03:00 VN) nếu chưa chạm TP/SL, tránh gap mở cửa và phí swap qua đêm"
  },
  {
    "value": "PF 1,50 → 2,01",
    "label": "XAUUSD Asia Range Breakout thuần trong ngày: H1 25 tháng (322 lệnh, PF 1,50, giữ TB 8,7h) và M15 (57 lệnh, PF 2,01, giữ TB 7,0h)"
  },
  {
    "value": "WR 58%, PF 1,63",
    "label": "US500 PDH/PDL Liquidity Sweep H1 (IS PF 1,24 → OOS PF 2,32, giữ TB 4,1h) đi kèm bổ trợ NY-ORB (IS 1,35 = OOS 1,31)"
  },
  {
    "value": "0,0% lỗi Daily 4%",
    "label": "Khi đánh tập trung 1 cặp, tối đa 1 lệnh/ngày ở mức Risk 1,5% ($150), luôn dư $250 đệm an toàn trước trần Daily Loss $400"
  }
]
```

Một tài khoản quỹ chuẩn **10K 2-Step GOAT** (phí thi $43 hoàn lại ở lần rút đầu, chia lợi nhuận 80% mỗi 2 tuần) đặt ra năm luật chính: lãi **+8% ($800)** ở Phase 1, lãi **+6% ($600)** ở Phase 2, lỗ ngày tối đa **4% ($400)** tính trên đỉnh Equity/Balance đầu ngày, lỗ tổng tĩnh **10% ($1.000, sàn cứng $9.000)**, tắt giới hạn Floating Loss 1% và **không có luật Consistency**.

Việc bỏ luật Consistency có lợi rõ rệt cho hệ thống có phân phối lãi lệch dương (R:R 2:1 trở lên), vì sàn không phạt bạn khi bắt trúng một phiên chạy mạnh. Điểm nghẽn thực sự nằm ở **trần lỗ ngày 4%**.

Trong mô phỏng đa tài sản theo từng nến lịch sử, nếu mở đồng thời 3 lệnh ở mức risk 1,5%/lệnh trên nhiều cặp, chỉ một bản tin CPI hoặc FOMC quét SL cả 3 vị thế cùng ngày là tài khoản mất 4,5%. Tài khoản bị loại ngay dù tổng lỗ còn rất xa ngưỡng 10%.

```callout variant="success" title="Lợi ích thực tế khi chỉ đánh 1 cặp và không giữ qua đêm"
Khi giữ kỷ luật **1 cặp duy nhất, tối đa 1 lệnh/ngày và đóng sạch trước 20:00 UTC (03:00 VN)**, bạn chặn cùng lúc ba rủi ro lớn: lệnh trên các cặp tương quan cùng dính SL, giá nhảy gap lúc chuyển ngày hoặc tin châu Á nửa đêm, và nguy cơ chạm trần lỗ ngày 4%. Với một lệnh thua tối đa 1,5% ($150) hoặc 2,0% ($200), bạn luôn còn cách xa mức -$400.
```

### 1.1 Đối chiếu thực nghiệm 5 cặp tài sản (XAUUSD, US500, GBPUSD, US100, EURUSD)

Khi chạy cùng một khung giả lập 10K 2-Step GOAT (đã trừ đủ spread, hoa hồng và trượt giá thực tế: $0,65 trên XAUUSD, 1,2 điểm trên US500, 3,5 điểm trên US100, 2,4–2,9 pips trên EURUSD/GBPUSD), thứ hạng về hiệu quả và tốc độ pass quỹ hiện ra rất rõ:

| Hạng | Cặp giao dịch | Chiến thuật Intraday phù hợp | Hiệu suất thực nghiệm | Pass 2-Step (1,5%) | Tốc độ TB | Kết luận |
| --- | --- | --- | --- | --- | --- | --- |
| #1 | XAUUSD (H1 / M15) | Asia Range Breakout (EOD 20:00 UTC) | H1: PF 1,50 (322 lệnh), M15: PF 2,01 (57 lệnh) | MC 91%–99%, Rolling 100% | 41–109 ngày GD (~2–4 tháng) | Nhanh nhất và dày dữ liệu nhất; ưu tiên nếu quen nhịp Vàng |
| #2 | US500 (H1) | PDH/PDL Liquidity Sweep + NY-ORB (EOD 20:00 UTC) | Sweep: PF 1,63 (WR 58%), NY-ORB: PF 1,33 | MC 81%–94% (tại 1,5% risk) | 71–73 ngày GD (~3–3,5 tháng) | Lựa chọn tốt nhất ngoài Vàng: nhịp điềm tĩnh, giữ lệnh TB chỉ 4,1h |
| #3 | GBPUSD (M15) | Asia Range Breakout phiên Âu–Mỹ | PF 1,48 (53 lệnh, mẫu ngắn 2,6 tháng) | MC 93% (tụt 69% khi decay) | 52 ngày GD | Nhanh trong nhóm FX nhưng mẫu kiểm chứng còn mỏng, cần forward-test thêm |
| #4 | US100 / NAS100 | H1 Trend Trail / M15 Breakout | M15 BO biến động gắt, chuỗi thua dài | M15 BO chỉ 52% (Static DD fail 46%) | Không ổn định | Râu quét gắt hơn US500 rất nhiều, dễ đâm thủng sàn tĩnh 10% |
| #5 | EURUSD (H1 / H4) | H1 Mean Reversion / H4 Squeeze | Sạch nhưng tần suất thấp (1,5–4,5 lệnh/tháng) | MC 69%–75% | 160–200 ngày GD (~8–10 tháng) | Quá chậm so với mục tiêu hoàn thành 2 vòng thi quỹ trong vài tháng |

Kết quả trả lời rõ câu hỏi nên giữ Vàng hay đổi cặp. **XAUUSD** vẫn đứng đầu về tốc độ pass và độ dày dữ liệu (25 tháng H1 liên tục). Nếu bạn muốn một cặp điềm tĩnh hơn, giữ lệnh ngắn hơn và ít giật gắt hơn Vàng, **US500** vượt xa US100 (ít râu quét phá sàn tĩnh hơn hẳn) và nhanh gấp đôi EURUSD.

```divider
```

<!-- section: id="hai-ban-tinh-vi-cau-truc-doi-lap" icon="LayersIcon" subtitle="Sai lầm lớn nhất của trader đổi cặp là mang nguyên thói quen đánh Vàng áp sang chỉ số S&P 500, trong khi dữ liệu chứng minh hai tài sản này vận hành gần như ngược nhau" -->
## Hai bản tính vi cấu trúc đối lập: Động lượng phá vỡ (XAUUSD) vs. Quét thanh khoản (US500)

Trước khi xem điểm vào lệnh, có một thực tế định lượng cần nhớ: **không có một kiểu vào lệnh chung dùng tốt cho cả Vàng lẫn chỉ số chứng khoán Mỹ**. Dữ liệu lịch sử cho thấy hai tài sản này phản ứng trái ngược ngay tại các vùng thanh khoản trong ngày.

| Tiêu chí vi cấu trúc | XAUUSD (Vàng giao ngay) | US500 (Chỉ số S&P 500) |
| --- | --- | --- |
| Hành vi quanh đỉnh/đáy phiên trước | Khi đóng cửa dứt khoát ngoài biên phiên Á trong xu hướng chính, dòng tiền vật chất & quỹ CTA đẩy tiếp theo quán tính. | Thường xuyên chọc râu quét Stop-Loss ngay ngoài PDH/PDL để hấp thụ thanh khoản rồi giật ngược vào trong biên. |
| Chiến thuật hợp bản tính | Thuận xu hướng: Asia Range Breakout (H1/M15), giữ nguyên TP 2,0R, không dời hòa vốn sớm. | Đảo chiều quét thanh khoản: PDH/PDL Sweep (chủ lực); chỉ đánh Breakout ở cửa sổ NY Open (NY-ORB). |
| Chiến thuật gây lỗ nặng (Cấm dùng) | Bắt đỉnh/đáy ngược xu hướng (Judas Sweep trên 8 năm H1 lỗ -205,8R; Mean-Reversion lỗ -111,3R). | Mua đuổi phá đỉnh 20 nến bất kể giờ giấc (Donchian thuần trên US500 lỗ -21,3R, PF chỉ 0,31). |
| Khung giờ thanh khoản vàng (Giờ VN) | 14:00–22:59 VN (London Open + London/NY Overlap), biên độ mở rộng mạnh nhất 19:00–22:00 VN. | 15:00–01:59 VN cho PDH/PDL Sweep; riêng NY-ORB tập trung đúng 20:00–00:59 VN khi sàn NYSE mở cửa. |
| Thời gian giữ lệnh trung bình | 7,0–8,7 giờ (vào phiên Âu/đầu Mỹ, chốt trong phiên Mỹ hoặc đóng cưỡng bức 03:00 VN). | 4,1–4,2 giờ (gọn trong một nhịp phiên Mỹ, đỡ áp lực chờ lệnh). |

```quote context="Nguyên tắc thiết kế hệ thống thuần trong ngày"
Trên XAUUSD, phần lớn tiền đến từ việc đi theo dòng chảy phá vỡ ngay khi biên độ phiên Á bị bẻ gãy. Trên US500, phần lớn tiền đến từ việc kiên nhẫn chờ các cú quét Stop-Loss quanh đỉnh/đáy ngày trước thất bại, hoặc chỉ đánh phá vỡ đúng 4 giờ đầu mở cửa chứng khoán Mỹ.
```

```callout variant="warning" title="Vì sao dời Stop-Loss về hòa vốn sớm (BE ở 1R) lại hại chiến thuật Breakout?"
Trong các vòng thử nghiệm đối chứng trên cả Vàng lẫn FX/Chỉ số, việc tự động kéo SL về điểm vào ngay khi lệnh mới chạy +1,0R thường đẩy Win Rate nhìn có vẻ tăng lên (trên 50%), nhưng tổng lợi nhuận lại **giảm mạnh hoặc chuyển âm**. Nguyên nhân: giá thường retest lại mép hộp phá vỡ một nhịp trước khi chạy đủ 2,0R; dời BE quá sớm biến hàng loạt lệnh thắng +2,0R thành lệnh hòa +0,0R trong khi mọi lệnh thua vẫn giữ nguyên -1,0R.
```

```divider
```

<!-- section: id="chien-thuat-xauusd-asia-range-breakout" icon="TargetIcon" subtitle="Khai thác sự chênh lệch thanh khoản giữa phiên Á nén biên độ và phiên Âu–Mỹ mở rộng xu hướng, không chỉ báo rườm rà và không giữ qua đêm" -->
## Chiến thuật XAUUSD: Asia Range Breakout trong ngày (H1 chuẩn & M15 tăng tốc)

### 3.1 Cơ chế tạo biên lợi nhuận

Trong phiên Á (**00:00–06:59 UTC**, tức **07:00–13:59 giờ Việt Nam**), khối lượng giao dịch Vàng mỏng hơn phiên Mỹ từ 2 đến 2,5 lần. Giá thường nén trong một hộp rõ ràng giữa đỉnh Á (`Asia High`) và đáy Á (`Asia Low`), nơi cả phe mua lẫn phe bán gom lệnh chờ phá vỡ và dừng lỗ.

Khi thanh khoản London mở cửa lúc **14:00 VN** rồi chồng lấn với New York từ **19:00–22:59 VN**, nến đóng cửa dứt khoát ngoài hộp Á theo xu hướng nền sẽ tạo mất cân bằng dòng lệnh. Đà chạy này thường kéo dài 4–8 tiếng liên tiếp.

### 3.2 Quy tắc thực thi 5 bước (Cả hai phiên bản H1 và M15)

1. Bước 1 (07:00–13:59 VN): kẻ hai đường ngang tại giá cao nhất (`Asia High`) và thấp nhất (`Asia Low`) của các nến từ 00:00 đến 06:59 UTC.
2. Bước 2 (lọc độ rộng hộp bằng ATR(14)): chỉ giao dịch khi biên độ hộp Á nằm trong vùng nén lành mạnh, từ **0,8 đến 5,0 lần ATR(14)** trên **H1**, hoặc **1,5 đến 8,0 lần ATR(14)** trên **M15**. Hộp hẹp hơn ngưỡng tối thiểu cho thấy phiên Á quá lặng và dễ quét 2 đầu; hộp rộng hơn ngưỡng tối đa nghĩa là giá đã tiêu gần hết biên độ ngày.
3. Bước 3 (xác nhận xu hướng nền và nến đóng 14:00–22:59 VN): chỉ vào **BUY** khi nến đóng hẳn phía trên `Asia High` (nến trước đó vẫn trong hộp) và giá nằm trên đường xu hướng nền (EMA 100 trên H1 hoặc 200 trên M15). Với **SELL**, làm ngược lại khi nến đóng dưới `Asia Low` và dưới xu hướng nền. Không vào lệnh khi nến chưa đóng.
4. Bước 4 (đặt SL cấu trúc và TP 2,0R cố định): đặt SL tại mép đối diện của hộp Á (H1 kẹp trong **1,5–3,0x ATR**; M15 dùng 75% độ rộng hộp kẹp trong **2,0–4,0x ATR**). Đặt TP bằng **2,0 lần khoảng SL**. Không dời SL về hòa vốn sớm và không nhồi thêm lệnh.
5. Bước 5 (đóng cuối ngày EOD Flatten 03:00 VN / 20:00 UTC): đúng **20:00 UTC (03:00 sáng giờ VN)**, đóng mọi lệnh chưa chạm TP/SL theo giá thị trường. Mỗi ngày chỉ vào tối đa **1 lệnh**.

```mermaid title="Sơ đồ ra quyết định thực chiến: XAUUSD Asia Range Breakout (Thuần trong ngày)"
flowchart TD
  A["07:00–13:59 VN (00:00–06:59 UTC): Vẽ hộp Asia High / Asia Low"] --> B{"Độ rộng hộp Á hợp lệ?<br/>H1: 0,8–5,0x ATR(14), M15: 1,5–8,0x ATR(14)"}
  B -- "Không (quá hẹp hoặc đã chạy hết biên)" --> X1["Bỏ qua phiên hôm nay"]
  B -- "Hợp lệ" --> C["14:00–22:59 VN: Chờ nến đóng phá vỡ ngoài hộp Á"]
  C --> D{"Thuận xu hướng nền?<br/>Long: Close > Baseline, Short: Close < Baseline"}
  D -- "Ngược xu hướng" --> X2["Bỏ qua tín hiệu, không đánh ngược Vàng"]
  D -- "Thuận xu hướng" --> E["Vào lệnh tại Open nến kế tiếp, Tối đa 1 lệnh/ngày"]
  E --> F["SL đặt phía đối diện hộp Á (kẹp 1,5–3,0x ATR)<br/>TP cố định 2,0R, Không dời BE sớm"]
  F --> G{"Trước 03:00 VN (20:00 UTC)<br/>chạm TP hoặc SL?"}
  G -- "Có" --> H["Hoàn tất ngày, Khóa mở lệnh mới đến 07:00 VN hôm sau"]
  G -- "Chưa" --> I["03:00 VN: Đóng lệnh tại giá thị trường (0 qua đêm)"]
```

### 3.3 Kết quả kiểm chứng định lượng (In-Sample vs. Out-of-Sample)

| Phiên bản chiến thuật | Giai đoạn dữ liệu | Số lệnh | Win Rate | PF (IS → OOS) | Lãi ròng / Max DD | Giữ lệnh TB |
| --- | --- | --- | --- | --- | --- | --- |
| XAUUSD H1: Asia Range BO (EOD 20:00 UTC) | 25 tháng (11/2024–12/2026) | 322 (~12,9/tháng) | 53% | 1,37 → 1,70 (Tổng 1,50) | +44,8R / MaxDD 5,6R | 8,7 giờ (0 qua đêm) |
| XAUUSD M15: Asia Range BO (EOD 20:00 UTC) | 4,2 tháng (08/2026–12/2026) | 57 (~13,6/tháng) | 56% | 1,88 → 2,22 (Tổng 2,01) | +21,1R / MaxDD 6,5R | 7,0 giờ (0 qua đêm) |

```callout variant="info" title="Chọn H1 hay M15 trên XAUUSD?"
**Khung H1** có độ tin cậy thống kê vượt trội (322 lệnh xuyên suốt 25 tháng, PF tăng ổn định từ 1,37 ở giai đoạn huấn luyện lên 1,70 ở giai đoạn kiểm định mù OOS). **Khung M15** vào lệnh sớm hơn nên đạt PF 2,01 và pass 2 vòng chỉ trong ~41 ngày giao dịch, nhưng dữ liệu kiểm định mới dài 4,2 tháng (57 lệnh). Cách dùng thông minh nhất: **lấy H1 làm chuẩn chính**, chỉ chuyển sang M15 khi bạn đã thử nghiệm thực tế ít nhất 2 tuần và spread tài khoản quỹ của bạn thấp hơn $0,30.
```

### 3.4 4 lỗi thường gặp khi đánh XAUUSD

- Đu lệnh theo râu nến chưa đóng. Giờ mở cửa London (14:00–15:00 VN) thường quét râu giả 5–8 giá rồi rút ngược vào hộp. Đợi nến H1/M15 đóng hẳn ngoài biên mới bấm lệnh.
- Đánh ngược xu hướng nền. Bỏ bộ lọc xu hướng để bán bắt đỉnh khi Vàng đang chạy sóng tăng mạnh kéo tỷ lệ thắng từ 53% xuống dưới 38%.
- Mở lệnh sau 23:00 VN (16:00 UTC). Sang nửa sau phiên Mỹ, lực chạy trong ngày hụt rõ; lệnh vào muộn khó chạm 2,0R trước giờ đóng cưỡng bức 03:00 VN.
- Giữ nguyên cỡ lệnh khi Vàng đi ngang kéo dài. Breakout chạy tốt nhất khi Vàng có sóng rõ (2024–2026). Nếu gặp chuỗi tuần đi ngang hẹp và drawdown chạm -4,5%, hạ risk về một nửa (0,75%) thay vì giữ cỡ lệnh cũ.

```divider
```

<!-- section: id="chien-thuat-us500-pdh-pdl-sweep-va-ny-orb" icon="ActivityIcon" subtitle="Hai động cơ bổ trợ nhau trên khung H1, giải quyết dứt điểm trong 4 giờ phiên Mỹ mà không bị cuốn vào bẫy mua đuổi đỉnh của chỉ số chứng khoán" -->
## Chiến thuật US500: PDH/PDL Liquidity Sweep & NY Open Range Breakout (H1)

Khác với Vàng, chỉ số **US500 (S&P 500)** chịu sự chi phối của dòng lệnh phòng hộ quyền chọn (0DTE options), quỹ cân bằng danh mục và các tổ chức tạo lập thị trường tại New York. Thanh khoản thực sự chỉ tập trung quanh **đỉnh/đáy ngày hôm trước (PDH/PDL)** và **cửa sổ mở cửa chứng khoán Mỹ (20:00–00:59 VN)**. Thay vì đánh một mẫu hình duy nhất, trader US500 trong ngày sử dụng hệ thống 2 tầng ưu tiên trên khung **H1**:

```pillars
[
  {
    "pillarNumber": "A",
    "title": "PDH / PDL Liquidity Sweep (H1)",
    "badgeColor": "emerald",
    "body": "Đón cú quét thanh khoản đỉnh hoặc đáy ngày hôm trước trong khung 15:00–01:59 VN (08:00–18:59 UTC). Chờ râu nến H1 chọc thủng PDL (hoặc PDH) rồi đóng cửa quay ngược vào trong biên với lực rút chân chiếm từ 55% độ dài nến trở lên. SL đặt sau đuôi râu + 0,3x ATR (kẹp 1,3–2,8x ATR), TP cố định 2,0R, tự đóng 03:00 VN. WR 58%, PF 1,63 (IS 1,24 → OOS 2,32), Giữ TB 4,1h"
  },
  {
    "pillarNumber": "B",
    "title": "NY Open Range Breakout (H1)",
    "badgeColor": "amber",
    "body": "Nếu giá không quét PDH/PDL, lấy biên độ phiên Âu (15:00–19:59 VN / 08:00–12:59 UTC) làm hộp tham chiếu. Đúng khung mở cửa Mỹ 20:00–00:59 VN (13:00–17:59 UTC), vào lệnh khi nến H1 đóng phá vỡ hộp thuận xu hướng nền (Baseline 100 H1). SL bằng 0,8 lần hộp (kẹp 1,5–3,0x ATR), TP 2,0R, tự đóng 03:00 VN. WR 45%, PF 1,33 (IS 1,35 = OOS 1,31), Giữ TB 4,2h"
  }
]
```

```mermaid title="Sơ đồ phân luồng Setup A (PDH/PDL Sweep) và Setup B (NY-ORB) trên US500 H1"
flowchart TD
  A["Đầu ngày: Đánh dấu PDH / PDL ngày hôm trước<br/>& Hộp phiên Âu (15:00–19:59 VN)"] --> B{"15:00–01:59 VN:<br/>Giá có chọc râu quá PDH hoặc PDL?"}
  B -- "Có" --> C{"Nến H1 đóng quay ngược vào trong biên<br/>và lực rút chân >= 55% thân+râu?"}
  C -- "Đạt chuẩn" --> D["SETUP A (Chủ lực): PDH/PDL Sweep<br/>SL sau râu + 0,3x ATR (1,3–2,8x ATR), TP 2,0R"]
  C -- "Phá thật, không rút chân" --> E["Không bắt dao rơi, chuyển sang canh Setup B"]
  B -- "Không chạm PDH/PDL" --> E
  E --> F{"20:00–00:59 VN (Mở cửa Mỹ):<br/>Nến H1 đóng phá hộp phiên Âu thuận xu hướng?"}
  F -- "Có" --> G["SETUP B (Bổ trợ): NY-ORB<br/>SL 0,8x hộp (1,5–3,0x ATR), TP 2,0R"]
  F -- "Không" --> X["Đứng ngoài, bảo toàn vốn 100%"]
  D --> H["03:00 VN (20:00 UTC): Tự động đóng nếu chưa chạm TP/SL"]
  G --> H
```

### 4.1 Bằng chứng định lượng trên US500 H1 (Đóng sạch trước 20:00 UTC)

| Biến thể US500 H1 (Intraday-Only) | Dữ liệu kiểm chứng | Số lệnh | Win Rate | PF (IS → OOS) | Lãi ròng / Max DD | Giữ TB |
| --- | --- | --- | --- | --- | --- | --- |
| US500 H1: PDH/PDL Liquidity Sweep (Chủ lực) | 09/2026–12/2026 (1.604 nến H1) | 31 (~9,4/tháng) | 58% | 1,24 → 2,32 (Tổng 1,63) | +6,7R / MaxDD 4,1R | 4,1 giờ (0 qua đêm) |
| US500 H1: NY Open Range Breakout (Bổ trợ) | 09/2026–12/2026 (1.604 nến H1) | 44 (~13,3/tháng) | 45% | 1,35 → 1,31 (Tổng 1,33) | +5,2R / MaxDD 3,9R | 4,2 giờ (0 qua đêm) |
| US500 H1: NY Quét Hộp London (Tham khảo) | 09/2026–12/2026 (1.604 nến H1) | 38 (~11,5/tháng) | 53% | 1,22 → 1,64 (Tổng 1,38) | +4,3R / MaxDD 3,8R | 3,7 giờ (0 qua đêm) |

```callout variant="success" title="Điểm sáng tâm lý khi giao dịch US500 thay cho XAUUSD"
Thời gian giữ lệnh trung bình của cả hai Setup trên US500 chỉ **4,1 đến 4,2 giờ**, tức gần như toàn bộ lệnh mở lúc 20:00–22:00 VN đều kết thúc dứt khoát ngay trong buổi tối trước khi đi ngủ, rất ít khi phải thức chờ đến 03:00 sáng. Ngoài ra, lưu ý kiểm tra kỹ quy ước kích thước hợp đồng của quỹ (1 lot US500 có nơi tính $1/điểm, có nơi tính $10/điểm) và đòn bẩy chỉ số thường chỉ là **1:20**.
```

```divider
```

<!-- section: id="quan-tri-von-va-bo-tinh-lot-10k-goat" icon="SlidersIcon" subtitle="Biến lợi thế thống kê thành tỷ lệ pass trên 90% bằng kỷ luật 1 lệnh/ngày, giảm tốc khi drawdown và cắt risk khi cận đích" -->
## Quản trị vốn 10K 2-Step GOAT, bảng kiểm chứng và bộ tính Lot tương tác

### 5.1 Bộ 4 quy tắc khóa rủi ro dành riêng cho tài khoản 10K 2-Step GOAT

1. Mức risk chuẩn giai đoạn thi là **1,50%/lệnh ($150)**, tối đa 1 lệnh/ngày. Kể cả khi trượt giá thêm 15%, lỗ ngày cao nhất chỉ ~1,7% ($170), còn cách trần Daily DD 4% ($400) tới $230. Khi tài khoản đang dương và muốn tăng tốc, chỉ nâng tối đa lên **2,00% ($200)** và không mở lệnh thứ 2 nếu lệnh đầu thua.
2. Giảm tốc theo bậc drawdown (Anti-Martingale). Khi Equity xuống **<= $9.550 (-4,5% DD)**, cắt risk còn **50%** (0,75% = $75/lệnh). Nếu tụt xuống **<= $9.250 (-7,5% DD)**, cắt tiếp xuống **25%** (0,375% = $37,5/lệnh) cho đến khi hồi trên $9.600. Cách chia bậc này làm xác suất chạm sàn tĩnh $9.000 xuống rất thấp.
3. Cắt risk khi gần đích (Target-Proximity Cap). Khi tài khoản ở +6,5% (chỉ thiếu $150 để xong Phase 1 +8%), đừng mạo hiểm $150 để ăn $300. Hạ risk xuống đúng **$80 (0,8%)** để một lệnh TP 2,0R (+$160) đưa bạn vượt đích gọn gàng.
4. Hạ risk khi sang tài khoản cấp vốn (Funded, rút 80% mỗi 2 tuần). Ngay khi nhận tài khoản $10.000, khóa risk cố định ở **0,75%/lệnh ($75)** để giữ tỷ lệ sống sót cả năm (> 95%) và rút tiền đều mỗi 10 ngày giao dịch.

### 5.2 Công cụ tính Lot & Vùng đệm Daily DD 4% cho tài khoản $10.000

```widget id="Intraday10kSizingCalc"
```

### 5.3 Kết quả giả lập 3.000 lượt thi Quỹ 10K 2-Step GOAT (Thuần Intraday)

| Chiến thuật (EOD 20:00 UTC) | Risk | Pass cả 2 vòng | Lỗi Daily 4% | Lỗi Static 10% | Trung vị thời gian Pass | Chi phí lấy quỹ |
| --- | --- | --- | --- | --- | --- | --- |
| XAUUSD H1 Asia BO (EOD 20 UTC) | 1,50% | 91% | 0,0% | 4,3% | 109 ngày GD (75 ngày nếu giữ qua EOD) | $47 |
| XAUUSD M15 Asia BO (EOD 20 UTC) | 1,50% | 99% | 0,0% | 0,2% | 41 ngày GD (~8 tuần) | $43 |
| US500 H1 PDH/PDL Sweep (EOD 20 UTC) | 1,50% | 94% | 0,0% | 1,8% | 73 ngày GD (~3,5 tháng) | $46 |
| US500 H1 NY-ORB (EOD 20 UTC) | 1,50% | 81% | 0,0% | 7,4% | 71 ngày GD (~3,5 tháng) | $53 |

```callout variant="warning" title="Kiểm định thực tế khi chất lượng khớp lệnh suy giảm (-0,10R/lệnh)"
Để tránh ảo tưởng từ backtest đẹp, mọi chiến thuật đều qua thêm bài kiểm tra trừ **-0,10R mỗi lệnh** (mô phỏng trượt giá và sai lệch tâm lý thực tế). Ngay cả ở kịch bản xấu đó, tỷ lệ pass trọn 2 vòng vẫn đạt **67%–97% trên XAUUSD** và **72%–77% trên US500**. Chi phí kỳ vọng để lấy một tài khoản cấp vốn $10.000 chỉ khoảng $44–$65.
```

```divider
```

<!-- section: id="sop-lich-trinh-thuc-chien-gio-vn" icon="CalendarClockIcon" subtitle="Lịch sinh hoạt và checklist gọn nhẹ để giao dịch kỷ luật trên biểu đồ thực tế mà không cần dán mắt vào màn hình cả ngày" -->
## SOP thực chiến theo giờ Việt Nam (UTC+7) và 6 nguyên tắc không giữ lệnh qua đêm

| Khung giờ Việt Nam (UTC+7) | Hành động nếu chọn XAUUSD | Hành động nếu chọn US500 |
| --- | --- | --- |
| 07:00 – 13:59 VN (00:00–06:59 UTC) | Không vào lệnh. Để thị trường tự hình thành hộp Asia High / Asia Low sạch sẽ. | Đánh dấu PDH / PDL ngày hôm qua từ nến D1 hoặc phiên hôm trước. Kiểm tra lịch tin đỏ Mỹ trong ngày. |
| 14:00 – 19:59 VN (07:00–12:59 UTC) | Bắt đầu canh phá vỡ hộp Á trên H1/M15. Khớp tối đa 1 lệnh duy nhất nếu nến đóng thoát hộp thuận xu hướng. | Bắt đầu canh Setup A (PDH/PDL Sweep) từ 15:00 VN; đồng thời để thị trường vẽ xong Hộp phiên Âu (Pre-NY). |
| 20:00 – 22:59 VN (13:00–15:59 UTC) | Cửa sổ vàng cuối cùng của XAUUSD (Overlap Âu–Mỹ). Sau 23:00 VN ngừng mở mới, chỉ quản trị lệnh đang chạy. | Giờ mở cửa chứng khoán Mỹ (NYSE). Ưu tiên Setup A nếu quét PDH/PDL; nếu không có quét thì đánh Setup B (NY-ORB). |
| 23:00 – 03:00 VN (16:00–20:00 UTC) | Không mở lệnh mới. Giữ nguyên SL/TP 2,0R. Nếu đến 03:00 VN chưa chạm TP/SL thì đóng tay toàn bộ. | Ngừng mở NY-ORB sau 01:00 VN, ngừng Sweep sau 02:00 VN. Đúng 03:00 VN đóng sạch vị thế để ngủ ngon, 0 rủi ro qua đêm. |

### 6.1 Checklist 6 điểm bắt buộc trước khi bấm nút vào lệnh

1. Đã kiểm tra lịch tin đỏ (CPI, NFP, FOMC, PPI). Không vào lệnh mới trong 15 phút trước tin đỏ USD; đợi nến sau tin đóng ổn định.
2. Đúng cặp đã cam kết cho cả vòng thi. Chọn XAUUSD thì chỉ nhìn XAUUSD; chọn US500 thì chỉ nhìn US500. Không đổi cặp sau một lệnh thua.
3. Nến tín hiệu đã đóng cửa. XAUUSD cần nến phá sạch hộp Á; US500 cần nến rút chân >= 55% quay lại biên PDH/PDL.
4. Lot size khớp đúng bậc rủi ro hiện tại: 1,5% khi bình thường; 0,75% khi DD >= 4,5%; hạ risk khi cách đích Phase 1/Phase 2 dưới 2%.
5. Đã đặt sẵn SL cứng và TP 2,0R trên sàn. Không nới SL ra xa và không dời BE sớm nếu cấu trúc chưa yêu cầu.
6. Đặt báo thức 02:55 VN (19:55 UTC). Nếu lệnh còn mở gần cuối ngày, chủ động đóng tại giá thị trường lúc 03:00 VN để giữ nguyên kỷ luật không ôm lệnh qua đêm.

```callout variant="success" title="Bước chạy thử trước khi mua gói 10K 2-Step GOAT"
Chạy thử đúng 10 phiên liên tiếp trên tài khoản Demo theo lịch ở Phần 6. Chọn đúng 1 cặp hợp giờ sinh hoạt của bạn: **XAUUSD** nếu rảnh từ 14:00 VN, hoặc **US500** nếu chỉ ngồi máy từ 20:00 VN. Đủ 10 ngày không phá luật 1 lệnh/ngày và 0 giữ qua đêm thì hãy bắt đầu vòng thi thật.
```
