---
themeColor: "amber"
topicLabel: "Tâm lý & Kỷ luật Quỹ"
readTime: "18 phút đọc"
sections:
  - id: "buc-tranh-tong-quan"
    label: "Hồ sơ tài khoản MT5: có lợi thế nhưng chưa đậu"
    icon: "BarChart3Icon"
    cat: "Tổng quan"
  - id: "vach-da-overtrading"
    label: "Lỗi #1: Vách đá Overtrading, 9 ngày 5+ lệnh đốt sạch -$685,79"
    icon: "FlameIcon"
    cat: "Tần suất giao dịch"
  - id: "thue-can-thiep-tay"
    label: "Lỗi #2: Thuế can thiệp tay (-$441,04) & bất đối xứng 4,2 lần"
    icon: "HandIcon"
    cat: "Tâm lý thoát lệnh"
  - id: "bat-day-nguoc-song"
    label: "Lỗi #3: Bắt đáy ngược sóng giảm của Vàng & cú short squeeze 02/12"
    icon: "TrendingDownIcon"
    cat: "Đọc cấu trúc xu hướng"
  - id: "ho-den-khung-gio"
    label: "Lỗi #4: Hai hố đen khung giờ (H06–07, H15–16) & Thứ Ba tử thần"
    icon: "ClockIcon"
    cat: "Kỷ luật phiên"
  - id: "bay-can-dich-va-vet-nut-ky-luat"
    label: "Lỗi #5 & #6: Hai lần trượt ở vạch 93% và chuỗi 10 lệnh thua -$409,04"
    icon: "ShieldAlertIcon"
    cat: "Tâm lý cận đích"
  - id: "bo-mo-phong-cai-thien"
    label: "Mô phỏng Counterfactual: Chỉ cần bỏ 1 thói quen để vượt $10.800"
    icon: "CalculatorIcon"
    cat: "Kiểm định dữ liệu"
  - id: "bay-loi-khuyen-hanh-trinh-quy"
    label: "7 lời khuyên sống sót trên hành trình giao dịch quỹ"
    icon: "CompassIcon"
    cat: "Cẩm nang thực chiến"
---

```epigraph kicker="MT5 Forensic Audit, Login 476790922, 114 lệnh XAUUSD.X (Cập nhật 03/12/2026)" icon="TargetIcon" themeColor="amber" author="Charterm Trade Forensics, Dữ liệu thực nghiệm 15/10 – 02/12/2026" date="Cập nhật snapshot 03/12/2026"
Thị trường không đánh bại bạn vì bạn không biết phân tích. Khi hệ thống gốc đã vượt mục tiêu quỹ từ lệnh thứ 74, thứ kéo bạn từ $10.747 về $10.312 chính là bàn tay tự bấm đóng lệnh sớm và cái đầu nóng lao vào 10 lệnh thua liên tiếp sau cú hụt vạch đích.
```

<!-- section: id="buc-tranh-tong-quan" icon="BarChart3Icon" subtitle="Rà soát 114 lệnh XAUUSD.X trong 7 tuần thi Goat Funded Phase 1 ($10.000): lợi thế kỹ thuật đã có sẵn, nhưng lỗi hành vi kéo tài khoản lùi từ đỉnh 93%." -->
## Hồ sơ tài khoản MT5: có lợi thế nhưng chưa đậu

Chuyện thi quỹ cấp vốn (Prop Firm) hay bị gói gọn trong vài câu khuyên chung chung như giữ kỷ luật hay đừng tham lam. Bài này soi thẳng vào lịch sử giao dịch thật trên tài khoản **MT5 Login 476790922** (gói **Goat Funded 2-Step GOAT Phase 1, $10.000**) để xem tiền thực sự chảy đi đâu.

Dữ liệu kéo dài từ **15/10/2026 đến 02/12/2026 15:44 MT5** với 114 lệnh đã đối chiếu xong Shadow Counterfactual. Từng lệnh được so trực tiếp với kịch bản giữ nguyên Stop Loss và Take Profit gốc. Riêng nhật ký thông báo MT5 còn ghi thêm ticket `#55260854` đóng rạng sáng 03/12/2026 03:33, đang chờ đồng bộ chi tiết.

```keyfacts
[
  {
    "value": "+$312,82",
    "label": "Lãi ròng thực tế trên 114 lệnh (Balance $10.312,82, 39,1% mục tiêu Phase 1)"
  },
  {
    "value": "+$753,86",
    "label": "Lãi ròng Shadow đến lệnh #114 (đã vượt $10.800 từ lệnh #74 ngày 18/11 tại $10.915,50)"
  },
  {
    "value": "32,46%",
    "label": "Tỷ lệ thắng thực tế (37W / 77L), Payoff 2,30:1 (Avg Win +$87,57 / Avg Loss -$38,02)"
  },
  {
    "value": "4,04%",
    "label": "Max Drawdown thực tế ($434,20 từ đỉnh $10.747,02), Kỷ lục 10 lệnh thua liên tiếp (-$409,04)"
  },
  {
    "value": "-$441,04",
    "label": "Thuế can thiệp tay ròng (24 lần cắt bảo vệ cứu +$595,00 nhưng 10 lần cắt non mất -$1.036,04)"
  }
]
```

| Chỉ số hồ sơ kiểm toán | Giá trị xác thực từ dữ liệu MT5 (114 lệnh) |
| --- | --- |
| Tài khoản & Broker | Login 476790922, GoatFunded-Server2 (2-Step GOAT Phase 1) |
| Vốn khởi tạo & Quy tắc | $10.000,00, Target +8% ($800), Daily Loss 4% ($400), Static Max DD 10% ($1.000) |
| Chuỗi dữ liệu đã đồng bộ | 15/10/2026 – 02/12/2026 15:44 MT5 (35 ngày, 114 lệnh XAUUSD.X, ticket #55260854 lúc 03/12 03:33 chờ đồng bộ Shadow) |
| Tổng lãi/lỗ gộp & Chi phí | Gross Profit +$3.240,09, Gross Loss -$2.927,27, Commission -$23,69, Swap +$4,61 |
| Chất lượng hệ thống gốc | Profit Factor 1,11, Expectancy +$2,74/lệnh, Avg Planned R:R 7,88 (92/114 lệnh đặt 2,5R–3,5R) |
| Đỉnh Equity & Chuỗi thua | Đỉnh thực tế $10.747,02 (20/11), Chuỗi thắng dài nhất 3, Chuỗi thua dài nhất 10 (-$409,04, 01–02/12) |

### 1.1 Ba nền tảng tốt bạn đã làm đúng, đừng vứt bỏ khi sửa lỗi

Trước khi xem 6 sai lầm, hãy nhìn lại ba điểm làm tốt mà tài khoản này giữ vững suốt 114 lệnh, kể cả giữa chuỗi thua nặng ngày 01–02/12:

```widget id="Mt5ThreePhasesGrid"
```

```widget id="Mt5EquityShadowChart"
```

```callout variant="info" title="Chiến lược gốc đã đậu Phase 1 từ ngày 18/11" icon="CheckCircle2Icon"
Đường xanh lá (Shadow, tức giữ nguyên SL/TP gốc) đã cán **$10.915,50** ngay tại **lệnh thứ 74 (#52448063, 18/11/2026)**, vượt mốc $10.800 của Goat Funded Phase 1 hơn $115 rồi lập đỉnh **$11.162,90** vào ngày 30/11. Nếu đánh tiếp qua chuỗi 10 lệnh thua ngày 01–02/12, tài khoản Shadow vẫn còn **$10.753,86**, gấp 2,41 lần kết quả thật. Đường thực tế màu hổ phách hai lần chạm ngưỡng 93% mục tiêu ($10.747,02 ngày 20/11 và $10.721,86 ngày 30/11) rồi trượt về **$10.312,82**. Chênh lệch **-$441,04** do đóng tay sớm cộng với 6 lỗi hành vi dưới đây lý giải toàn bộ khoảng cách này.
```

<!-- section: id="vach-da-overtrading" icon="FlameIcon" subtitle="46,5% tổng số lệnh (53/114) được bắn ra chỉ trong 9 ngày mất kiểm soát tần suất, kéo Win Rate từ 55,0% rơi thẳng xuống 22,6%." -->
## Lỗi #1: Vách đá Overtrading, 9 ngày 5+ lệnh đốt sạch -$685,79

Điểm tách biệt rõ nhất giữa ngày có lãi và ngày mất tiền trên tài khoản này là **số lệnh mở trong một ngày**. Khi tần suất vượt quá 4 lệnh/ngày, kết quả rơi thẳng đứng:

```widget id="Mt5OvertradingCliffChart"
```

Trong **14 ngày đánh chọn lọc (1–2 lệnh/ngày)**, 20 lệnh mang về **+$767,97** thực tế (Shadow **+$1.006,29**) với tỷ lệ thắng **55,0%**, trung bình **+$54,86** mỗi ngày. Sang **12 ngày đánh vừa (3–4 lệnh/ngày)**, lãi ròng giảm còn **+$230,64** trên 41 lệnh (Win Rate 34,1%, đã tính cả 4 lệnh thua -$163,28 ngày 02/12).

Nhưng hễ chạm ngưỡng **5+ lệnh/ngày** (9 ngày), chất lượng vào lệnh gãy hẳn: **53 lệnh** chỉ thắng 12 (**Win Rate 22,6%**) và mất sạch **-$685,79**. Kể cả khi giữ nguyên SL/TP gốc (Shadow), 9 ngày đó vẫn lỗ **-$561,75**. Vấn đề không nằm ở thoát lệnh mà ở việc bấm quá nhiều làm loãng setup.

### 2.1 Bảng kiểm toán toàn bộ 9 ngày Overtrading (>= 5 lệnh/ngày)

| Ngày | Số lệnh | Thắng / Thua | PnL Thực tế | PnL Shadow | Bối cảnh hành vi ghi nhận |
| --- | --- | --- | --- | --- | --- |
| 16/10/2026 | 6 | 3W / 3L | +$12,81 | -$81,59 | Mở 6 lệnh ngay ngày giao dịch thứ hai, trong đó có 1 lệnh chồng vị thế 0,01 lot (-$8,51). |
| 26/10/2026 | 5 | 1W / 4L | -$68,40 | -$97,28 | Thua liên tiếp từ phiên Á sang phiên Mỹ khi cố bám theo nhịp hồi. |
| 27/10/2026 | 5 | 1W / 4L | -$51,68 | -$44,60 | Có lệnh cắt lãi non #46616189 (+$40,76 thay vì +$79,80) và lệnh SL siêu ngắn 0,1 USD. |
| 04/11/2026 | 5 | 1W / 4L | -$127,16 | -$42,72 | Thiệt hại -$93,68 do cắt non lệnh BUY #48725978 khi giá vừa chạy đúng hướng. |
| 05/11/2026 | 6 | 1W / 5L | -$133,96 | +$118,92 | Đợt sụt giảm đầu tiên (3,58%): hai lệnh #49090371 và #49361988 bị đóng tay làm bay -$270,56. |
| 06/11/2026 | 5 | 2W / 3L | +$51,44 | -$40,84 | Tạm hòa vốn nhờ 1 lệnh thắng +$119,76 nhưng tiêu tốn 5 lần bắn đạn. |
| 20/11/2026 | 9 | 2W / 7L | -$39,08 | -$43,88 | Chạm đỉnh $10.747,02 lúc 19:21 rồi bắn thêm 3 lệnh cuối giờ tối thứ Sáu, thua cả 3 (-$116,92). |
| 23/11/2026 | 6 | 1W / 5L | -$84,00 | -$84,00 | Nối dài chuỗi thua lúc đó lên 8 lệnh liên tiếp (-$320,96) trước khi gỡ lại 1 lệnh cuối ngày. |
| 01/12/2026 | 6 | 0W / 6L | -$245,76 | -$245,76 | Ngày tệ nhất lịch sử tài khoản: 0% thắng trên 6 lệnh ngay sau cú trượt $10.800,30 tối 30/11. |

<!-- section: id="thue-can-thiep-tay" icon="HandIcon" subtitle="Những lần đóng lệnh sớm để bảo vệ vốn có số lượt đúng nhiều hơn (24 vs 10), nhưng mỗi lần cắt sai lại đắt gấp 4,2 lần số tiền bạn giữ lại được." -->
## Lỗi #2: Thuế can thiệp tay (-$441,04) & bất đối xứng 4,2 lần

Mỗi khi trader đóng lệnh bằng tay trước lúc giá chạm SL hay TP trên MT5, kết quả chia làm hai nhánh: **ProtectiveExit** (giá sau đó đi tiếp về SL, nên đóng sớm bớt lỗ hoặc giữ được phần lãi) và **EarlyExit** (giá quay đầu chạy tới TP gốc, nên đóng tay làm mất khoản lãi vốn thuộc về bạn). Riêng 4 lệnh ngày 02/12 không hề cắt tay, nhưng không đủ bù phần thiệt hại trước đó. Trên 114 lệnh đã đồng bộ:

- **80 lệnh kỷ luật hoàn toàn (Disciplined):** Để giá tự chạm SL hoặc TP gốc, thu ròng **+$376,88** (Delta = $0).
- **24 lần thoát bảo vệ thành công (ProtectiveExit):** Thực tế lỗ **-$329,40** thay vì **-$924,40** nếu giữ đến SL, cứu được **+$595,00** (trung bình **+$24,79** mỗi lệnh).
- **10 lần cắt non sai lầm (EarlyExit):** Thực tế thu được **+$265,34** trong khi giữ nguyên SL/TP mang về **+$1.301,38**, đánh rơi **-$1.036,04** (trung bình **-$103,60** mỗi lệnh).

```image src="/images/blog/giai-phau-111-lenh-mt5-xauusd-hanh-trinh-giao-dich-quy/can-thiep-tay-va-ao-giac-kiem-soat.jpg" alt="Biểu đồ cán cân bất đối xứng giữa 24 lần cắt bảo vệ dương nhỏ và 10 cột thiệt hại lớn do đóng lệnh sớm" caption="Bất đối xứng 4,2 lần của ảo giác kiểm soát: 24 thanh xanh bên trái cộng lại cứu được +$595,00 (trung bình +$24,79/lệnh), nhưng bị đè bẹp hoàn toàn bởi 10 thanh hổ phách-đỏ bên phải (-$1.036,04, trung bình -$103,60/lệnh)."
```

Bẫy nằm ở chỗ tỷ lệ đúng **24/34 lần (70,6%)** dễ làm não bạn tin mình đọc nến rất nhạy. Nhưng với hệ thống R:R 1:3, kỳ vọng tiền tệ không đếm theo số lần bạn đoán đúng. Chỉ cần 10 lần hoảng tay cắt non, toàn bộ số tiền tiết kiệm được ở 24 lệnh kia biến mất và tài khoản còn âm ngược thêm **-$441,04**.

### 3.1 Nhóm A: 4 lệnh đóng lỗ non sát SL trước khi giá quay đầu chạm TP (-$621,44)

Bốn lệnh dưới cho thấy rõ nỗi sợ bị quét SL: trader cắt tay khi giá còn cách SL gốc chỉ **1,38 đến 1,79 USD** (hoặc đóng sau đúng 7 phút ở lệnh `#44906586`). Ngay sau đó, giá quay đầu chạy trọn 30 USD về đúng Take Profit:

| Ticket | Mở lệnh (MT5) | Chiều | Entry → Close | SL / TP gốc | Thực tế | Shadow | Thiệt hại |
| --- | --- | --- | --- | --- | --- | --- | --- |
| #49090371 | 05/11, 08:27 | SELL | 4.124,60 | 4.139,60 | -$53,40 | +$119,80 | -$173,20 |
| #50584928 | 11/11, 08:01 | SELL | 4.057,54 | 4.067,54 | -$34,68 | +$119,80 | -$154,48 |
| #52289307 | 18/11, 08:50 | SELL | 3.777,57 | 3.787,57 | -$33,04 | +$119,80 | -$152,84 |
| #44906586 | 19/10, 10:15 | SELL | 4.183,24 | 4.193,24 | -$21,12 | +$119,80 | -$140,92 |

### 3.2 Nhóm B: 6 lệnh chốt lời non trước vạch Take Profit (-$414,60)

Sáu lệnh còn lại đã đi đúng hướng và đều đang có lãi thả nổi từ +$26 đến +$162, nhưng bị đóng sớm ở vùng 1R–2R trước khi chạm TP 3R–5R; đặc biệt là lệnh `#54652417` tối 30/11 đã trực tiếp lấy đi tấm vé đậu Phase 1:

| Ticket | Mở lệnh (MT5) | Chiều | Entry → Close | SL / TP gốc | Thực tế | Shadow | Thiệt hại |
| --- | --- | --- | --- | --- | --- | --- | --- |
| #49361988 | 05/11, 19:19 | SELL | 4.118,92 | 4.128,92 | +$62,44 | +$159,80 | -$97,36 |
| #48725978 | 04/11, 10:44 | BUY | 4.034,51 | 4.024,51 | +$26,12 | +$119,80 | -$93,68 |
| #54652417 | 30/11, 17:09 | SELL | 3.644,33 | 3.654,33 | +$61,28 | +$139,72 | -$78,44 |
| #45332796 | 20/10, 18:18 | SELL | 4.139,06 | 4.149,06 | +$54,20 | +$119,80 | -$65,60 |
| #45559705 | 21/10, 17:32 | SELL | 4.132,47 | 4.142,47 | +$162,78 | +$203,26 | -$40,48 |
| #46616189 | 27/10, 14:09 | BUY | 4.012,04 | 4.002,04 | +$40,76 | +$79,80 | -$39,04 |

<!-- section: id="bat-day-nguoc-song" icon="TrendingDownIcon" subtitle="Trong 7 tuần Vàng trượt từ $4.192 xuống $3.598, các lệnh BUY bắt đáy mang kỳ vọng âm (-$241,11); nhưng đến phiên hồi mạnh +77 USD/oz ngày 02/12, thói quen bán đuổi lại biến thành 4 lệnh SL liên tiếp." -->
## Lỗi #3: Bắt đáy ngược sóng giảm của Vàng & cú short squeeze 02/12

Giai đoạn 15/10 – 01/12/2026 là một pha xả giá mạnh trên Vàng từ đỉnh **$4.192/oz** xuống đáy **$3.598/oz**. Tách 114 lệnh theo chiều BUY và SELL, khoảng cách giữa đánh thuận sóng và bắt đáy hiện lên rất rõ:

| Chiều giao dịch | Số lệnh | Win Rate | Profit Factor | Avg Win / Avg Loss | PnL Thực tế | PnL Shadow |
| --- | --- | --- | --- | --- | --- | --- |
| SELL (Thuận xu hướng) | 85 | 34,1% | 1,26 | +$92,93 | +$553,93 | +$1.097,29 |
| BUY (Bắt đáy ngược sóng) | 29 | 27,6% | 0,69 | +$68,14 | -$241,11 | -$343,43 |

Với 29 lệnh BUY bắt đáy, ngay cả kịch bản Shadow giữ nguyên SL/TP cũng lỗ nặng hơn thực tế (**-$343,43** so với -$241,11). Điều đó cho thấy lợi thế kỹ thuật của các lệnh bắt đáy ngược xu hướng giảm là âm. Ngược lại, 85 lệnh SELL lãi **+$553,93** thực tế (PF **1,26**) và **+$1.097,29** trên Shadow.

Phiên **02/12/2026** nhắc thêm mặt còn lại của bài toán. Sau khi Vàng chạm 3.598,18, giá bật thẳng **+77,79 USD/oz** lên 3.675,97 ngay trong ngày. Trader mở liền 4 lệnh SELL đuổi giá ở các mốc cao dần (`3.598 → 3.606 → 3.634 → 3.665`) mà không chờ nhịp hồi gãy cấu trúc, mất thêm **-$163,28**.

<!-- section: id="ho-den-khung-gio" icon="ClockIcon" subtitle="Hai khung giờ chuyển giao Á→Âu và mở cửa New York chỉ chiếm 27% số lệnh nhưng đốt -$729,59, trong khi toàn bộ lợi nhuận tập trung ở London Core (H10–14)." -->
## Lỗi #4: Hai hố đen khung giờ (H06–07, H15–16) & Thứ Ba tử thần

Khi đổi giờ mở lệnh theo đồng hồ server MT5 (EET/EEST, chậm hơn giờ Việt Nam GMT+7 khoảng 4 tiếng trước ngày 26/10 và 5 tiếng từ 26/10 trở đi), kết quả XAUUSD lệch hẳn theo thanh khoản từng phiên. Ngày 02/12 lại rơi đúng vào hai khung lỗ cũ:

```widget id="Mt5SessionPnlChart"
```

| Giờ MT5 | Quy đổi VN (mùa đông) | Bối cảnh phiên | Lệnh / Win Rate | PnL Thực tế | PnL Shadow |
| --- | --- | --- | --- | --- | --- |
| H04–05 | 09:00–11:00 VN | Phiên Á sớm | 7 | +$222,48 | +$143,48 |
| H06–07 | 11:00–13:00 VN | Chuyển giao Á → Âu (Hố đen 1) | 11 | -$254,95 | -$353,39 |
| H08–09 | 13:00–15:00 VN | Mở cửa London (Cắt non nặng nhất) | 20 | -$80,52 | +$313,36 |
| H10–14 | 15:00–20:00 VN | London Core & Tiền Mỹ (Khung vàng) | 28 | +$709,20 | +$750,64 |
| H15–16 | 20:00–22:00 VN | Mở cửa New York / Quét thanh khoản (Hố đen 2) | 20 | -$474,64 | -$497,28 |
| H17–19 | 22:00–01:00 VN | Giữa phiên Mỹ ổn định cấu trúc | 23 | +$187,37 | +$397,97 |
| H20–22 | 01:00–04:00 VN | Cuối phiên Mỹ / Rollover | 5 | +$3,88 | -$0,92 |

```callout variant="warning" title="Hai phát hiện đắt giá từ bảng khung giờ" icon="AlertTriangleIcon"
- **Hai hố đen quét thanh khoản (H06–07 và H15–16):** H06–07 (11:00–13:00 VN, ngay trước giờ London mở cửa) đạt tỷ lệ thắng vỏn vẹn **9,1%** (1/11 lệnh thắng, lỗ **-$254,95**). H15–16 (20:00–22:00 VN, trùng giờ mở cửa chứng khoán Mỹ) sau hai cú quét SL chỉ trong 43 giây và 76 giây ngày 02/12 đã rơi tiếp xuống Win Rate **15,0%** (3/20 lệnh thắng, lỗ **-$474,64**). Tổng cộng hai khung giờ này đốt **-$729,59** (và lỗ tới -$850,67 ở kịch bản Shadow).
- **Khung London Open (H08–09):** Điểm vào lệnh ở giờ mở cửa London khá tốt (Shadow đạt **+$313,36**), nhưng thực tế lại âm **-$80,52**. Lý do chính là 3 trong 4 cú cắt lỗ non nặng nhất tài khoản (`#49090371`, `#50584928`, `#52289307`) đều bị đóng tay khi London vừa rung lắc đầu phiên, làm mất **-$480,52** ở riêng khung này.
```

### 5.1 Thống kê theo ngày trong tuần: Thứ Ba đốt tiền, Thứ Tư gánh quỹ

| Thứ | Số lệnh / WR | PnL Thực tế | PnL Shadow | Nhận định hành vi |
| --- | --- | --- | --- | --- |
| Thứ Hai | 24 | +$54,64 | +$111,20 | Khởi động ổn định |
| Thứ Ba | 21 | -$216,85 | -$169,93 | Ngày xả máu nặng nhất (gồm cú 0W/6L ngày 01/12) |
| Thứ Tư | 23 | +$387,98 | +$793,94 | Ngày sinh lời chủ lực dù ngày 02/12 mất -$163,28 do chặn tàu |
| Thứ Năm | 15 | +$53,08 | +$275,64 | Cắt non lấy mất +$222,56 lợi nhuận kỳ vọng |
| Thứ Sáu | 31 | +$33,97 | -$256,99 | Mật độ lệnh cao nhất tuần (31 lệnh), dễ tilt cuối phiên |

<!-- section: id="bay-can-dich-va-vet-nut-ky-luat" icon="ShieldAlertIcon" subtitle="Phục dựng từng phút hai lần chạm ngưỡng $10.720–$10.747 rồi mất tấm vé đậu Phase 1, nối tiếp bằng cú xả máu 10 lệnh thua liên tiếp trong 35 giờ (01–02/12) và các vết nứt quy trình." -->
## Lỗi #5 & #6: Hai lần trượt ở vạch 93% và chuỗi 10 lệnh thua -$409,04

### 6.1 Lỗi #5: Hội chứng cận đích & hiệu ứng domino kéo dài sang 02/12

Thời điểm dễ mất bình tĩnh nhất khi thi quỹ là lúc tài khoản chạm vùng **85%–95% mục tiêu**. Bạn vừa sợ mất thành quả đã giữ suốt nhiều tuần, vừa sốt ruột muốn đóng gói vòng thi cho nhanh.

Tài khoản `476790922` sụp đúng hai lần ở vùng giá này. Lần thứ hai kéo dài thành chuỗi **10 lệnh thua liên tiếp (-$409,04)**, đẩy Max Drawdown lên mức mới **4,04% ($434,20)**:

```widget id="Mt5DisciplineCompareGrid"
```

| Ticket (02/12) | Giờ mở (MT5) | Đóng / Thời gian giữ | Entry → Exit (SELL) | Net PnL | Diễn biến cấu trúc & tâm lý |
| --- | --- | --- | --- | --- | --- |
| #55118862 | 02/12, 07:58:41 | 08:30:34 (32 phút) | 3.598,18 | -$40,44 | Lệnh thua #7 của chuỗi, mở ngay cuối khung H07. |
| #55134548 | 02/12, 09:02:27 | 10:01:05 (59 phút) | 3.606,14 | -$40,20 | Lệnh thua #8, bán đuổi khi Vàng hồi từ đáy sáng. |
| #55234565 | 02/12 (15:14:44) | 15:15:27 (43 giây) | 3.634,20 | -$39,80 | Lệnh thua #9, mở đúng giờ NY Open (H15), quét SL 10 USD sau 43 giây. |
| #55254531 | 02/12 (15:43:06) | 15:44:22 (76 giây) | 3.665,33 | -$42,84 | Lệnh thua #10, vào lại sau 28 phút ở giá cao hơn +31 USD, dính SL sau 76 giây. |

```quote context="Ghi nhận trực tiếp từ chuỗi ticket #54652417 (30/11) → #55254531 (02/12)"
Chỉ một cú bấm tay đóng sớm -$78,44 vào tối 30/11 đã biến một tài khoản lẽ ra đang ở trạng thái $10.800,30 (đậu Phase 1) thành một chuỗi 10 lệnh thua liên tiếp -$409,04 trong vòng 35 giờ, kết thúc bằng hai cú quét SL 43 giây và 76 giây giữa giờ mở cửa New York.
```

### 6.2 Lỗi #6: Ba vết nứt quy trình thực thi trên MT5

- **1 lệnh thả rông không Stop Loss (`#46105144`, 23/10, 17:16):** Mở BUY 0,04 lot tại 4.003,99 với SL = 0,00. Chỉ 13 phút sau giá sập về 3.980,98 buộc phải cắt tay tại **-$92,24 (-2,3R)**, đây là khoản lỗ đơn lẻ lớn nhất trong toàn bộ 114 lệnh. Một ngoại lệ duy nhất không cài SL có thể phá hủy cả kỷ luật của 20 lệnh trước đó.
- **4 lần siết SL quá gắt về 0,1–1,0 USD quanh entry:** Các lệnh `#46729176` (SL 0,1 USD → -$0,28), `#46840351` (SL 0,1 USD → +$19,72), `#48481554` (SL 1 USD → +$3,15) và `#49505536` (SL 1 USD → +$119,76) cho thấy xu hướng kéo hòa vốn hoặc đặt dừng lỗ quá sát so với biên dao động 10 USD của Vàng.
- **Phản xạ vào lại ngay dưới 15 phút sau khi dính SL:** Bảng dưới đây cho thấy sự khác biệt giữa việc ép bản thân chờ 15–60 phút sau một lệnh thua so với việc bật ngay lệnh mới trong vòng 15 phút:

| Khoảng nghỉ sau lệnh đóng gần nhất | Số lệnh | Win Rate | PnL Thực tế | PnL Shadow | Ý nghĩa thống kê |
| --- | --- | --- | --- | --- | --- |
| Vào lại <= 15 phút sau khi thua | 13 | 30,8% | -$82,68 | -$19,32 | Phản xạ trả thù ngay lập tức trước khi thị trường tạo cấu trúc mới. |
| Nghỉ 15–60 phút sau khi thua | 23 | 47,8% | +$617,72 | +$864,28 | Khoảng nghỉ lý tưởng để hoàn thành 1–4 cây nến M15 xác nhận lại hướng đi. |
| Nghỉ 60–180 phút sau khi thua | 15 | 13,3% | -$295,48 | -$208,96 | Thường trùng nhịp chuyển giao sang khung giờ mở cửa New York (H15–16). |
| Nghỉ > 180 phút sau khi thua | 25 | 28,0% | +$122,45 | +$128,01 | Chuyển sang phiên sau hoặc ngày hôm sau với trạng thái trung tính. |
| Mở lệnh sau lệnh thắng / lệnh đầu ngày | 38 | 34,2% | -$49,19 | -$10,15 | Tâm lý hưng phấn hoặc chủ quan sau lệnh thắng kéo tỷ lệ thắng về trung bình. |

<!-- section: id="bo-mo-phong-cai-thien" icon="CalculatorIcon" subtitle="Kiểm định trực tiếp trên chính 114 điểm vào lệnh đã khớp: bạn không cần học thêm chỉ báo mới hay tăng lot size, chỉ cần tắt bớt một hành vi sai lầm." -->
## Mô phỏng Counterfactual: Chỉ cần bỏ 1 thói quen để vượt $10.800

Nếu giữ nguyên cách đọc nến và chỉ bật một bộ lọc kỷ luật lên chính 114 lệnh đã khớp trên MT5, kết quả Phase 1 sẽ đổi khác thế nào? Chọn từng kịch bản trong 5 bộ lọc dưới đây:

```widget id="Mt5ScenarioSimulator"
```

<!-- section: id="bay-loi-khuyen-hanh-trinh-quy" icon="CompassIcon" subtitle="Chuyển hóa toàn bộ số liệu thành 7 quy tắc vận hành định lượng để chặn chuỗi thua, quay lại mốc $10.800 ở Phase 1, bảo vệ Phase 2 và rút thưởng bền vững trên tài khoản Funded." -->
## 7 lời khuyên sống sót trên hành trình giao dịch quỹ

Bạn không cần tỷ lệ thắng 70% để đậu quỹ và nhận payout đều. Dữ liệu từ 114 lệnh cho thấy mức Win Rate 32,46% với rủi ro 0,4%/R và R:R 1:3 đã đủ vượt vòng thi nếu trader giữ đúng kỷ luật. Bảy quy tắc sau chuyển thẳng từ các con số đó:

```pillars
[
  {
    "pillarNumber": 1,
    "title": "Khóa trần ngày 3–4 lệnh hoặc -2R cứng",
    "badgeColor": "blue",
    "body": "Dữ liệu 35 ngày cho thấy đường ranh nằm ở lệnh thứ 5: ngày 1–2 lệnh lãi +$767,97 (WR 55,0%), còn ngày 5+ lệnh lỗ -$685,79 (WR 22,6%). Hãy đặt trần cứng: tối đa 3–4 lệnh/ngày hoặc dừng ngay khi chạm -2R (-$80)."
  },
  {
    "pillarNumber": 2,
    "title": "Giữ cơ chế Set & Forget sau khi vào lệnh",
    "badgeColor": "blue",
    "body": "10 lần đóng tay sớm làm mất -$1.036,04, trong khi 24 lần cắt bảo vệ chỉ cứu được +$595,00 (lệch 4,2 lần mỗi lệnh). Đừng đóng lệnh chỉ vì nến giật ngược cách SL 1–2 USD, và đừng cắt non ở +1,5R khi mục tiêu là +3R."
  },
  {
    "pillarNumber": 3,
    "title": "Đọc lại cấu trúc H4/H1 khi biên độ hồi vượt 50 USD/oz",
    "badgeColor": "blue",
    "body": "Trong pha giảm chính, 85 lệnh SELL thu về +$553,93 (PF 1,26) còn 29 lệnh BUY bắt đáy lỗ -$241,11 (PF 0,69). Nhưng ngày 02/12 cho thấy chiều ngược lại: khi Vàng bật tăng thẳng +77 USD từ 3.598 lên 3.676, thói quen bán đuổi không chờ xác nhận đã kéo chuỗi thua lên 10 lệnh."
  },
  {
    "pillarNumber": 4,
    "title": "Cấm giao dịch 2 khung giờ quét thanh khoản H06–07 & H15–16",
    "badgeColor": "blue",
    "body": "Hai khung giờ này chiếm 31 lệnh nhưng chỉ thắng 4 lệnh, đốt -$729,59 (bao gồm 2 cú quét 43 giây và 76 giây ngày 02/12). Hãy dồn toàn lực vào London Core (H10–14 MT5 / 15:00–20:00 VN: +$709,20) và chờ sau H17 (22:00 VN)."
  },
  {
    "pillarNumber": 5,
    "title": "Giảm tốc độ khi chạm 85–90% mục tiêu vòng thi",
    "badgeColor": "blue",
    "body": "Cả hai cú sập nặng nhất (20/11 ở $10.747,02 và 30/11 ở $10.721,86) đều xảy ra khi chỉ còn cách đích chưa tới 1,5R. Khi đạt >= 85% Profit Target, hãy hạ khối lượng xuống 0,02 lot (0,2%/R) và chỉ đánh tối đa 1–2 kèo A+ mỗi ngày."
  },
  {
    "pillarNumber": 6,
    "title": "Áp dụng đồng hồ nghỉ 30 phút sau SL & ngắt chuỗi sau 4 lệnh thua",
    "badgeColor": "blue",
    "body": "Vào lại trong <= 15 phút sau SL kéo tỷ lệ thắng xuống 30,8% (-$82,68). Ngược lại, nghỉ 15–60 phút nâng WR lên 47,8% (+$617,72). Nếu dính 4 lệnh thua liên tiếp, hãy nghỉ hết ngày để chặn chuỗi 10 lệnh thua (-$409,04)."
  },
  {
    "pillarNumber": 7,
    "title": "Cài Stop Loss bắt buộc trên MT5 trước khi gửi lệnh",
    "badgeColor": "blue",
    "body": "113 lệnh có SL giữ mức lỗ trung bình quanh -$38,02. Duy nhất 1 lệnh thả rông không SL (#46105144) đã gây ra khoản lỗ đơn lẻ nặng nhất chuỗi (-$92,24 = -2,3R) chỉ trong 13 phút. Hãy điền sẵn SL trước khi bấm lệnh thị trường."
  }
]
```

```callout variant="success" title="Checklist 4 bước hồi phục từ $10.312,82 trước khi bấm nút lệnh tiếp theo" icon="ShieldCheckIcon"
1. **Ngắt mạch chuỗi 10 lệnh thua ngay lập tức:** Đứng khỏi bàn giao dịch ít nhất 1 phiên sau chuỗi -$409,04 để xóa hoàn toàn tâm lý gỡ gạc; không cố tìm điểm bán chặn tàu khi XAUUSD đang tăng tốc ngược chiều.
2. **Kiểm tra đồng hồ & ngày:** Bỏ qua hai khung giờ **H06–07** (11:00–13:00 VN) và **H15–16** (20:00–22:00 VN), nơi hai lệnh 43s và 76s vừa bị quét. Dồn lệnh vào khung **H10–14** (15:00–20:00 VN).
3. **Giữ trần ngày chặt chẽ:** Giới hạn tối đa 2–3 lệnh/ngày (hoặc dừng ngay ở -2R = -$80), điền sẵn **SL ~10 USD** và **TP ~30 USD** ở 0,04 lot (hạ xuống 0,02 lot khi tài khoản trở lại vùng $10.680+) trước khi xác nhận lệnh.
4. **Cam kết Set & Forget:** Sau khi lệnh khớp, tắt biểu đồ M1/M5. Với biên độ còn lại +$487,18 (~12,2R, tức chỉ cần 4 lệnh thắng R:R 1:3) và sàn Max DD vẫn an toàn ở 4,04%/10%, đích Phase 1 hoàn toàn nằm trong tầm tay nếu để hệ thống gốc tự vận hành.
```
