---
themeColor: "emerald"
topicLabel: "Orderflow, NY ORB & FVG"
readTime: "14 phút đọc"
sections:
  - id: "nghich-ly-orderflow-tren-cfd-va-futures"
    label: "Khác biệt dữ liệu Orderflow giữa CME Futures, Propr Hyperliquid và CFD"
    icon: "DatabaseIcon"
    cat: "Phần 1, Hạ tầng dữ liệu"
  - id: "co-che-ny-orb-va-fvg-imbalance"
    label: "Cơ chế đằng sau NY ORB(30m) và vùng mất cân bằng FVG"
    icon: "LayersIcon"
    cat: "Phần 2, Cơ chế chiến thuật"
  - id: "quy-tac-co-hoc-5-buoc-chuan-hoa"
    label: "Bộ quy tắc 5 bước và tham số SL/TP cho 4 tài sản"
    icon: "TargetIcon"
    cat: "Phần 3, Quy tắc vào lệnh"
  - id: "kiem-chung-cme-vs-propr-vs-gate-10k"
    label: "Kiểm chứng trên CME, Propr và tài khoản $10.000 Gate TradFi"
    icon: "ActivityIcon"
    cat: "Phần 4, Dữ liệu thực nghiệm"
  - id: "bo-mo-phong-von-10k-va-bai-hoc-loai-tru"
    label: "Quản trị vốn $10.000, bộ tính Lot và các mô hình nên tránh"
    icon: "SlidersIcon"
    cat: "Phần 5, Quản trị vốn $10K"
  - id: "ket-luan-va-sop-phien-my-gio-vn"
    label: "Kết luận và lịch giao dịch phiên Mỹ theo giờ Việt Nam"
    icon: "CalendarClockIcon"
    cat: "Phần 6, Kết luận & SOP"
---

```epigraph kicker="Orderflow Thực Nghiệm, Vàng & Chỉ Số Mỹ" icon="ShieldCheckIcon"
Bạn không cần nhìn Footprint 24/24 để đọc dấu vết dòng tiền. Trên cả CME Futures có volume lẫn CFD không volume, lực của tổ chức lộ rõ nhất trong 30 phút mở cửa sàn Mỹ và khoảng trống FVG ngay sau nhịp phá vỡ.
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

```divider
```

<!-- section: id="nghich-ly-orderflow-tren-cfd-va-futures" icon="DatabaseIcon" subtitle="Cùng một cách đánh, nhưng volume trên CME, Hyperliquid và Gate TradFi lại phản ánh 3 thứ khác nhau" -->
## Khác biệt dữ liệu Orderflow giữa CME Futures, Propr Hyperliquid và CFD

### 1.1 Đối chiếu 3 nguồn dữ liệu đã đo

Khi test Orderflow cho **Vàng (XAUUSD)** và 3 chỉ số Mỹ (**NAS100, US500, US30**), vướng mắc đầu tiên nằm ở nguồn dữ liệu khối lượng (volume). Trong lịch sử CFD tại sàn Gate TradFi, cả ba chỉ số `NAS100`, `US500`, `US30` đều có `volume = 0`; chỉ `XAUUSD` có tick volume.

Ngược lại, dữ liệu từ hợp đồng tương lai **CME (`GC=F`, `NQ=F`, `ES=F`, `YM=F`)** và sàn perp on-chain **Hyperliquid (`xyz:GOLD`, `xyz:XYZ100`, `xyz:SP500`)** mà quỹ Propr đang dùng đều có volume ở 100% số nến. Tuy nhiên, ý nghĩa của hai nguồn volume đó khác xa nhau.

| Nguồn dữ liệu | Mã hỗ trợ | Chất lượng Volume | Độ trễ đo thực tế | Vai trò trong Orderflow |
| --- | --- | --- | --- | --- |
| CME Futures (Yahoo 60 ngày) | GC=F, NQ=F, ES=F, YM=F | 100% Volume sàn CME thật | Trễ 601–609 giây (~10 phút) | Backtest chuẩn Volume Profile, VWAP và bộ lọc Volume Impulse; không dùng đặt lệnh trực tiếp real-time |
| Propr (Hyperliquid xyz:*) | xyz:GOLD, xyz:XYZ100, xyz:SP500 (thiếu US30) | Volume perp nội sàn 24/7 ($80,4M–$661,5M/24h) | Real-time 0–1s (L2 20 tầng + Tick B/A) | Giá bám Oracle tốt cho ORB và FVG; tránh dùng volume nội sàn để lọc Breakout |
| Gate TradFi CFD | XAUUSD, NAS100, US500, US30 | XAUUSD có tick vol; Indices vol = 0 | Real-time REST/WS (Spread: $0,09–1,18 pts) | Hợp chạy thuần cấu trúc NY ORB(30m) + FVG trên m5 (Gold/NAS/SP500) và m15 (US30) |
| Tradovate / Rithmic / Databento | CME Globex đầy đủ (MGC, GC, MNQ, NQ, MES, ES, MYM, YM) | Volume và MBO/DOM cấp sàn chính thống | Real-time mili-giây | Phí data CME Non-Pro từ $4–$48/tháng (Tradovate) hoặc qua tài khoản quỹ Futures; Databento từ $199/tháng |

### 1.2 Dữ liệu CME miễn phí và feed của Propr thực tế ra sao?

```callout variant="warning" title="Không có nguồn CME real-time (<1s) miễn phí"
Đo ngay trong phiên CME đang mở, các nguồn công khai như Yahoo Finance bị trễ đúng **601–609 giây (~10 phút)** do phí bản quyền của sàn CME Group. Muốn có stream CME mili-giây để đọc Footprint/DOM trực tiếp, bạn cần mua data qua broker hoặc vendor như **Tradovate** ($4–$48/tháng Non-Pro), **Rithmic**, **IBKR** hoặc **Databento** ($199/tháng).
```

Feed của **Propr (`api.hyperliquid.xyz/info`)** trả về độ trễ **0–1 giây** kèm sổ lệnh L2 20 tầng và luồng Buy/Sell tính được CVD nội sàn. Thanh khoản 24h đạt `$633,3M` trên `xyz:XYZ100`, `$661,5M` trên `xyz:SP500` và `$80,4M` trên `xyz:GOLD` (không niêm yết `US30`). Vì đây là phái sinh bám Oracle nên Market Maker tự kéo thanh khoản theo giá gốc; **volume Hyperliquid không đại diện cho dòng tiền tổ chức trên CME**.

```divider
```

<!-- section: id="co-che-ny-orb-va-fvg-imbalance" icon="LayersIcon" subtitle="Đọc mất cân bằng dòng lệnh qua cửa sổ mở cửa sàn tiền mặt và khoảng trống FVG" -->
## Cơ chế đằng sau NY ORB(30m) và vùng mất cân bằng FVG

### 2.1 Opening Range 09:30–10:00 NY: khung giờ thanh khoản va chạm mạnh nhất

Lúc **09:30 giờ New York** (sàn chứng khoán Mỹ mở cửa phiên tiền mặt), dòng vốn ETF, lệnh tái cân bằng rổ chỉ số, quỹ phòng hộ và thanh khoản thuật toán đồng loạt vào thị trường. Trong 30 phút đầu (`09:30–10:00 NY`), mức cao nhất (`ORH`) và thấp nhất (`ORL`) tạo nên **vùng cân bằng đấu giá ban đầu (Initial Balance)**.

Ngay trên `ORH` và ngay dưới `ORL` dồn hai nhóm lệnh đối nghịch: lệnh dừng lỗ (Buy/Sell Stop) của phe giữ vị thế trong biên và lệnh phá vỡ của phe đánh theo xu hướng.

### 2.2 Fair Value Gap (FVG): dấu vết của lệnh thị trường chủ động

Khi một phe chiếm ưu thế sau 10:00 NY, các lệnh thị trường chủ động (Aggressive Market Orders) quét sạch thanh khoản trên sổ lệnh nhanh tới mức vùng giá ở giữa không kịp khớp hai chiều. Trên biểu đồ nến, phần mất cân bằng này (**Orderflow Imbalance**) hiện ra thành khoảng trống 3 nến gọi là **Fair Value Gap (FVG)**.

```quote context="Nguyên lý thực thi Imbalance"
Thay vì mua đuổi ngay lúc nến phá vỡ đóng cửa (dễ kẹt ở đỉnh nhịp đẩy), bạn đặt Limit ngay mép FVG để chờ giá quay lại kiểm định vùng mất cân bằng trước khi đi tiếp.
```

```divider
```

<!-- section: id="quy-tac-co-hoc-5-buoc-chuan-hoa" icon="TargetIcon" subtitle="Chỉ vào lệnh khi nến đã đóng đủ điều kiện, đúng khung giờ và đúng tỷ lệ R:R" -->
## Bộ quy tắc 5 bước và tham số SL/TP cho 4 tài sản

### 3.1 Lưu đồ ra quyết định từ 09:30 đến 12:30 NY

```mermaid title="Lưu đồ quyết định NY ORB(30m) + FVG" description="Quy trình cơ học 5 bước của chiến thuật NY ORB(30m) + FVG (chỉ tối đa 1 lệnh/ngày/mã)"
flowchart LR
    A["09:30–10:00 NY<br/>Đo ORH & ORL"] --> B["10:00–12:30 NY<br/>Chờ nến đóng phá OR"]
    B --> C{"Có FVG 3 nến<br/>tại điểm phá?"}
    C -- "Không" --> D["Bỏ qua ngày hôm đó"]
    C -- "Có" --> E["Đặt Limit tại mép FVG<br/>SL sau đáy/đỉnh FVG, TP 2R"]
    E --> F{"Khớp trong<br/>10 nến?"}
    F -- "Không / Chạm SL" --> G["Hủy lệnh chờ"]
    F -- "Có" --> H["Giữ cố định tới TP 2R hoặc SL"]
```

### 3.2 Thông số chi tiết cho chiều Mua (chiều Bán đảo ngược tương ứng)

1. Dùng khung **m5** cho `XAUUSD`, `NAS100`, `US500` và khung **m15** cho `US30` để lọc bớt râu nhiễu trên Dow Jones.
2. Đo `ORH` và `ORL` từ các nến nằm trong 30 phút mở cửa `09:30–10:00 NY`.
3. Từ `10:00–12:30 NY`, tại nến đóng `i`, yêu cầu nến giữa `i-1` là nến tăng, có khoảng trống `high[i-2] < low[i]`, nến `i` đóng trên `ORH` và `low[i-2] <= ORH * 1,005`.
4. Đặt **Buy Limit** tại `low[i]` (cạnh trên FVG). Sau **10 nến** chưa khớp, hoặc giá chạy chạm `SL`/`TP` trước khi hồi về, hủy lệnh.
5. Đặt `SL` dưới `min(low[i-2], low[i-1])` trừ thêm `max(spread, 0,25 * ATR14)`. Bỏ lệnh nếu SL quá hẹp (dưới $0,8 Vàng, 1,5 pt US500, 6 pt NAS100, 10 pt US30) hoặc quá rộng (`> 4,5 * ATR14`). Giữ cố định mục tiêu **TP = 2,0R**.

```divider
```

<!-- section: id="kiem-chung-cme-vs-propr-vs-gate-10k" icon="ActivityIcon" subtitle="Kiểm định không lookahead, không tính TP cùng nến khớp lệnh, trừ đủ spread và trượt giá" -->
## Kiểm chứng trên CME, Propr và tài khoản $10.000 Gate TradFi

### 4.1 Volume CME thật khác gì Volume Perp trên Propr?

Chạy thử trên 71 ngày dữ liệu CME (`~13.500` nến `5m` mỗi mã), khi thêm bộ lọc **Volume nến giữa FVG > 1,1x SMA20** bằng volume CME thật, **Profit Factor tăng trên cả 4 mã lên vùng 1,67 đến 2,18**. Ngược lại, trên dữ liệu Propr/Hyperliquid (`5.000` nến gần nhất), bật bộ lọc volume lại kéo hiệu quả đi xuống ở `xyz:GOLD` (PF 2,10 → 1,52), `xyz:XYZ100 15m` (PF 2,25 → 1,42) và `xyz:SP500 15m` (PF 1,36 → 1,19).

| Hợp đồng CME (5m, 71 ngày) | ORB + FVG thuần | ORB + FVG + CME Vol > 1,1x | Mức cải thiện thực tế |
| --- | --- | --- | --- |
| GC=F (COMEX Gold 5m) | 43 lệnh, WR 46,5%, +15,34R, PF 1,66, DD 3,63% | 31 lệnh, WR 48,4%, +12,84R, PF 1,80, DD 2,08% | Giảm gần một nửa MaxDD (3,63% → 2,08%), PF tăng lên 1,80 |
| NQ=F (CME Nasdaq 5m) | 37 lệnh, WR 48,6%, +15,81R, PF 1,83, DD 1,50% | 19 lệnh, WR 52,6%, +10,66R, PF 2,18, DD 1,00% | Đạt Win Rate 52,6% và PF 2,18 với MaxDD chỉ 1,00% |
| ES=F (CME S&P 500 5m) | 43 lệnh, WR 39,5%, +6,27R, PF 1,24, DD 1,72% | 32 lệnh, WR 46,9%, +11,64R, PF 1,67, DD 1,51% | Tổng lợi nhuận R tăng gần gấp đôi (+6,27R → +11,64R) |
| YM=F (CBOT Dow 5m) | 40 lệnh, WR 37,5%, +3,87R, PF 1,15, DD 3,99% | 21 lệnh, WR 47,6%, +8,48R, PF 1,77, DD 1,50% | Tổng R tăng hơn gấp đôi và cắt MaxDD từ 3,99% xuống 1,50% |

### 4.2 Hiệu suất thực tế trên tài khoản $10.000 với dữ liệu Gate TradFi (65 ngày)

Trên 65 ngày dữ liệu đồng bộ trực tiếp từ API **Gate TradFi** (`2026-10-06 → 2026-12-10`, ~`12.870` nến `m5`/mã), chiến thuật thuần cấu trúc giá `NY ORB(30m) + FVG` dương trên cả 4 mã khi chọn đúng khung thời gian:

| Mã & Khung | Lệnh | WR% | PF | Tổng R | Risk 0,5% ($50) | Risk 1,0% ($100) |
| --- | --- | --- | --- | --- | --- | --- |
| XAUUSD m5 | 42 | 52,4% | 2,13 | +22,62R | $11.183,30 (+$1.183 / +11,83%), DD 4,01% | $12.474,80 (+$2.475 / +24,75%), DD 7,90% |
| NAS100 m5 | 34 | 50,0% | 1,92 | +15,76R | $10.809,04 (+$809 / +8,09%), DD 1,50% | $11.660,22 (+$1.660 / +16,60%), DD 2,98% |
| US500 m5 | 39 | 41,0% | 1,33 | +7,61R | $10.377,12 (+$377 / +3,77%), DD 1,64% | $10.746,41 (+$746 / +7,46%), DD 3,30% |
| US30 m15 | 21 | 47,6% | 1,80 | +8,80R | $10.443,47 (+$443 / +4,43%), DD 2,48% | $10.893,06 (+$893 / +8,93%), DD 4,91% |
| US30 m5 | 38 | 39,5% | 1,27 | +6,32R | $10.310,75 (+$311 / +3,11%), DD 4,45% | $10.609,91 (+$610 / +6,10%), DD 8,74% |
| XAUUSD m15 (Tránh) | 28 | 32,1% | 0,93 | -1,40R | $9.923,69 (-$76 / -0,76%), DD 5,38% | $9.834,84 (-$165 / -1,65%), DD 10,51% |
| Portfolio gộp 4 mã (m5) | 153 | 45,8% | 1,63 | +52,32R | $12.933,75 (+$2.934 / +29,34%), DD 5,49% | $16.584,99 (+$6.585 / +65,85%), DD 10,75% |

```divider
```

<!-- section: id="bo-mo-phong-von-10k-va-bai-hoc-loai-tru" icon="SlidersIcon" subtitle="Vì sao 0,5%/lệnh hợp với danh mục đa mã và những mô hình Orderflow nào đã thua khi kiểm chứng" -->
## Quản trị vốn $10.000, bộ tính Lot và các mô hình nên tránh

### 5.1 Công cụ tính khối lượng & Rủi ro trùng pha cho tài khoản $10.000

```widget id="NyOrb10kCalculator"
```

### 5.2 So sánh với các chiến thuật Orderflow khác đã kiểm chứng

| Chiến thuật Orderflow | Hành vi trên Vàng | Hành vi trên Chỉ số Mỹ | Kết luận sàng lọc |
| --- | --- | --- | --- |
| VWAP ±1,5σ Mean-Reversion Fade | Thua nặng: -27,46R (CFD m5), -18,52R (CME 15m), -38,07R (Propr 15m) | Chỉ dương trên ES=F 15m (37L, PF 1,53, +12,60R); NQ=F 15m âm -10,56R | Tránh đánh ngược biên VWAP trên Vàng và Nasdaq; chỉ giữ cho S&P 500 15m |
| NY Open Judas Sweep (09:30–12:00 NY) | Âm đều: -6,41R (CFD m5), -4,46R (CME 5m), -4,12R (Propr 5m) | Sắc bén trên Nasdaq (NAS100 m5 PF 3,58; NQ=F 5m PF 1,64); YM=F PF 0,09 | Chỉ dùng riêng cho NAS100/NQ trong phiên sáng Mỹ, không áp sang Vàng hoặc Dow |
| PrevDay VA/POC Volume Rejection | m5 nhiễu (PF 0,35–0,42); nâng lên m15 CFD đạt PF 1,75 (+9,08R, 20L) | Âm đa phần trên 5m/15m CME (PF 0,51–1,00) | Chỉ tham khảo khung m15 cho Vàng với bộ lọc volume >= 1,25x SMA20 |

```divider
```

<!-- section: id="ket-luan-va-sop-phien-my-gio-vn" icon="CalendarClockIcon" subtitle="Những điểm giữ được lợi thế thống kê khi chạy tài khoản $10.000" -->
## Kết luận và lịch giao dịch phiên Mỹ theo giờ Việt Nam

### 6.1 Lịch thực chiến 1 phiên duy nhất mỗi tối (giờ Việt Nam UTC+7)

| Giờ Việt Nam (UTC+7) | Giờ New York | Thao tác chuẩn |
| --- | --- | --- |
| 20:30–21:00 (Hè) / 21:30–22:00 (Đông) | 09:30–10:00 NY | Quan sát Cash Open Mỹ. Đánh dấu đỉnh cao nhất (ORH) và đáy thấp nhất (ORL) trên khung m5 (XAUUSD, NAS100, US500) hoặc m15 (US30). Không bấm lệnh. |
| 21:00–23:30 (Hè) / 22:00–00:30 (Đông) | 10:00–12:30 NY | Chờ nến đóng vượt ORH hoặc thủng ORL kèm FVG 3 nến. Đặt 1 lệnh Limit tại mép FVG, SL sau cấu trúc FVG, TP 2,0R. Giới hạn hiệu lực 10 nến. |
| Sau 23:30 (Hè) / Sau 00:30 (Đông) | Sau 12:30 NY | Hủy các lệnh Limit chưa khớp. Lệnh đã khớp thì giữ nguyên SL cứng và TP 2,0R, không nhồi thêm lệnh thứ 2 trong ngày. |

### 6.2 4 điểm cần nhớ trước khi áp dụng

1. NY ORB(30m) + FVG thắng đều trên cả 3 nguồn dữ liệu độc lập (CME, Hyperliquid/Propr, Gate TradFi). Khung này dựa vào giờ mở cửa thanh khoản của sàn Mỹ và khoảng trống FVG thay vì lệ thuộc tick volume của broker.
2. Chọn đúng khung theo từng mã: đánh **m5** cho `XAUUSD` (PF 2,13), `NAS100` (PF 1,92), `US500` (PF 1,33), và chuyển sang **m15** cho `US30` (PF 1,80). Bỏ qua `XAUUSD m15` (PF 0,93).
3. Chỉ bật lọc `Volume FVG > 1,1x SMA20` khi bạn có feed CME trả phí (`Tradovate`, `Rithmic`, `Databento`) để nâng Profit Factor lên `1,67–2,18`. Khi giao dịch trên Gate TradFi hoặc Propr, chạy thuần cấu trúc giá `ORB + FVG`.
4. Giữ rủi ro `0,5%/lệnh` cho tài khoản $10.000. Ở mức $50/lệnh, danh mục 4 mã đạt `+$2.933,75 (+29,34%)` với MaxDD `5,49%` trong 65 ngày. Nâng lên `1,0%` khi đánh cả 3 chỉ số Mỹ cùng lúc sẽ kéo MaxDD lên `10,75%` vì lệnh dễ đồng pha lúc 10:00 NY.

```callout variant="success" title="Giới hạn dữ liệu và bước kiểm chứng tiếp theo"
Mẫu hiện tại dài 60–71 ngày (giai đoạn biến động cao cuối năm 2026). Trước khi tăng vốn hoặc ghép vào tài khoản quỹ thực, hãy forward-test ít nhất 30 phiên liên tiếp với **cặp ưu tiên XAUUSD (m5) + NAS100 (m5)** ở mức risk cố định 0,5%/lệnh.
```
