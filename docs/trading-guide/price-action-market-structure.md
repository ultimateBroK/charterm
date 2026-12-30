# Price Action & Market Structure: Sổ tay tham chiếu

**Đọc cùng Charterm.** Đây là sổ tay thuật ngữ và ví dụ. Để xem quy tắc đang chạy, mở mục *Price action and scoring* trong tài liệu người dùng. Điểm hợp lưu 0–100 trong Chat và bảng 9 điểm của bộ tín hiệu là hai thang khác nhau. Các ví dụ trong bài chưa được kiểm định như một chiến lược của ứng dụng.

> **Mục đích:** Knowledge Base tra cứu nhanh cho hệ thống giao dịch Futures / CFD / Crypto Perp.
> **Nguyên tắc:** chỉ giữ những gì dùng được để ra quyết định: vào lệnh, đặt SL, hoặc từ chối lệnh.
> **Đối tượng:** Scalp (M5–M15), Intraday (H1–M15), Swing (D1–H4), Prop-firm evaluation, Perp có đòn bẩy.

::kpi

---

## 0. Quy ước đọc nhanh (Conventions)

- **Cấu trúc chỉ tính khi NẾN ĐÓNG (close) qua mức:** bóng (wick) xuyên qua không phải phá cấu trúc.
- **Displacement** = 1–3 nến thân lớn, một chiều, ít bóng đối kháng, để lại gap/imbalance phía sau. Không có displacement = không có dòng tiền thật → không có tín hiệu.
- **Dealing Range (DR)** = đoạn giữa 1 Swing High và 1 Swing Low hiện hành; **Premium** = nửa trên (≥ 50%), **Discount** = nửa dưới (≤ 50%). Bán ở Premium, mua ở Discount, không đảo chiều ngược lại.
- **POI (Point of Interest)** = vùng chờ giá: OB, FVG, breaker, mitigation block. Một vùng chỉ có giá trị nếu **chưa bị mitigate** (chưa được giá quay lại test).
- **Nến dùng để phân tích:** luôn chốt khung theo **thân nến**, không theo bóng; nến TF lớn quyết định, nến TF nhỏ chỉ để kích hoạt.
- **Thuật ngữ đồng nghĩa:** BOS ≈ Breakout / Continuation; CHoCH ≈ MSS (Market Structure Shift); BSL/SSL ≈ Buy-Side / Sell-Side Liquidity; FVG ≈ Imbalance / BISI / SIBI; Sweep ≈ SFP / Stop hunt / Turtle soup.
- **Không bao giờ vào lệnh theo indicator:** EMA, RSI, MACD chỉ dùng làm bối cảnh phụ, không phải lý do vào.

---

## 1. Nền tảng cốt lõi (Core Concepts)

### 1.1 Cấu trúc thị trường (Market Structure)

- **Swing High (SH):** nến có bóng trên cao hơn 2 nến bên trái + 2 nến bên phải (fractal 2-2). **Swing Low (SL):** ngược lại.
- **Uptrend:** HH + HL (đỉnh sau cao hơn, đáy sau cao hơn) → chỉ **mua** ở đáy HL.
- **Downtrend:** LH + LL → chỉ **bán** ở đỉnh LH.
- **Range:** HH/HL và LH/LL xen kẽ, SH/SL nằm trong biên độ → **không trade giữa range**, chỉ trade biên hoặc chờ phá.
- **BOS (Break of Structure)** = nến đóng qua SH cũ (uptrend) / qua SL cũ (downtrend) → xu hướng **tiếp diễn**, ưu tiên **entry thuận trend** sau khi giá hồi về POI.
- **CHoCH (Change of Character)** = nến đóng **ngược chiều đầu tiên** của chuỗi cấu trúc (uptrend bị đóng dưới SL gần nhất) → dấu hiệu **đổi xu hướng**, không còn là "nhịp hồi".
- **MSS (Market Structure Shift)** = CHoCH **kèm displacement**, điều kiện cần để một tín hiệu đảo chiều có giá trị. CHoCH không displacement = fakeout.
- **External vs Internal:** external = SH/SL lớn tạo nên xu hướng (cấu trúc chính), internal = các SH/SL nhỏ bên trong nhịp hồi. **BOS external = tiếp diễn đáng tin; BOS internal = nhỏ, dễ bị sweep.**
- **Quy tắc vỡ cấu trúc giả:** nến đóng qua nhưng các nến kế tiếp lập tức đóng ngược lại vào trong biên độ → coi như **chưa phá**, quay về trạng thái cũ.
- **Thứ tự ưu tiên đọc:** HTF structure > HTF POI > LTF structure > LTF entry. Đọc ngược thứ tự này = trade chống thủy triều.

### 1.2 Vùng thanh khoản (Liquidity: BSL / SSL)

- **BSL (Buy-Side Liquidity):** cụm stop-loss của người bán + lệnh chờ mua, nằm **trên các swing high**. Giá thường bị kéo lên chỗ này.
- **SSL (Sell-Side Liquidity):** cụm stop của người mua + lệnh chờ bán, nằm **dưới các swing low**.
- **Thanh khoản "rõ ràng" nhất = Equal Highs / Equal Lows (EQH/EQL)** (2–3 đỉnh/đáy bằng nhau). Càng nhiều đỉnh same-level → càng nhiều stop → xác suất **sweep** càng cao.
- **Liquidity Sweep (Stop Hunt / SFP):** giá xuyên qua đỉnh/đáy, **chạm thanh khoản**, rồi **đóng nến quay lại trong biên độ** (bóng dài + thân đóng ngược) → đó không phải breakout, đó là **thanh khoản bị hút**.
- **Sweep hợp lệ (đáng vào lệnh):** wick xuyên level + nến đóng **ngược chiều** + có **displacement** ngay sau đó + giá có **CHoCH** ở LTF.
- **Sweep vô hiệu:** nến đóng **ngoài** level, khối lượng tăng, giá tiếp tục chạy và không quay lại → đó là BOS thật → **flush, chốt lỗ, không thêm lệnh**.
- **Vị trí thanh khoản là mục tiêu (target), không phải vùng vào:** hỏi "trên đường giá đi tới POI có bao nhiêu cụm thanh khoản chặn giữa?", càng ít càng tốt.
- **Liquidity Void / Inefficiency:** vùng giá đi quá nhanh để lại gap → giá có xu hướng quay lại lấp trước khi tiếp diễn (xem 1.4).

### 1.3 Order Block / Supply-Demand

- **Order Block (OB) tăng:** nến GIẢM cuối cùng (thường là nến cuối của nhịp quét đáy) ngay trước nhịp **displacement tăng** qua cấu trúc. Dấu vết lệnh mua của dòng tiền lớn.
- **Order Block (OB) giảm:** nến TĂNG cuối cùng trước nhịp displacement giảm.
- **OB hợp lệ phải có 4 điều:** (1) nằm ở **đầu** nhịp displacement, (2) **chưa bị mitigate**, (3) nằm trong **Discount (mua)/Premium (bán)** của DR, (4) ngược với vùng EH/EL chặn trước nó.
- **Cách vẽ cho gọn:** thân OB = vùng từ **thân→body** hoặc từ **50% thân nến→wick**; dùng **toàn bộ thân nến** là vùng rộng, **vùng 50% (mid)** là điểm vào tối ưu.
- **Entry chuẩn:** giá quay lại chạm **nửa trên của OB tăng** (hoặc 50% OB giảm), KHÔNG chờ trung bình giá; SL đặt **dưới đáy OB trừ buffer**.
- **Breaker Block:** OB đã **bị phá** rồi nhưng giá quay lại vùng đó theo chiều ngược lại → vùng đảo vai trò (supply → demand hoặc ngược lại). Đây là setup xác suất cao sau một CHoCH.
- **Mitigation Block:** OB bị test lần đầu và giá bật; chỉ lấy **lần chạm đầu tiên**. Lần thứ 2+ giá đã absorb vùng → xác suất giảm mạnh.
- **Supply/Demand (S/D zone):** khái niệm anh em của OB, chỉ khác là vẽ **cả bóng**: RBR (rally-base-rally), RBD, DBR, DBD. Vùng base càng nhỏ và đi kèm displacement càng mạnh → càng chất.
- **Quy tắc chất lượng OB:** displacement sau OB ≥ **1.5× thân trung bình 20 nến** → vùng đáng tin; nhỏ hơn → hạ điểm hoặc bỏ.
- **OB bị "dirty" (giá đã bay xuyên qua 1 lần rồi quay lại):** xóa vùng, vẽ lại theo OB mới, không cố bảo vệ vùng cũ.

### 1.4 Mất cân bằng giá (FVG / Imbalance)

- **FVG (Fair Value Gap):** 3 nến liên tiếp, nến giữa có displacement, **bóng nến 1 và nến 3 không chồng lên nhau** → tạo gap (BISI = tăng, SIBI = giảm).
- **Cách vẽ chuẩn:** lấy **đỉnh bóng nến 1 → đáy bóng nến 3** (FVG tăng) và ngược lại. Vùng lớn = ít điểm vào chính xác, phải dùng **mid (50% / CE - Consequent Encroachment)**.
- **CE (50% FVG)** là điểm vào ưu tiên: giá chạm 50% + LTF CHoCH → vào. Đặt SL ngoài **biên xa** của FVG.
- **FVG trong xu hướng mạnh (trend FVG):** dùng để **vào theo xu hướng**, giá thường chỉ chạm 50% rồi đi tiếp.
- **FVG bị lấp (> 75%):** coi như hết, hủy lệnh chờ.
- **Đếm FVG để đọc xu hướng:**
  - FVG ngày càng **cao hơn và không bị lấp hết** → nhịp tăng còn sức.
  - FVG bị lấp **hoàn toàn** liên tiếp → dòng tiền chững, sắp có CHoCH.
  - Quá **3 FVG chưa lấp** trên cùng một chiều → hết hơi, **không mở lệnh mới theo hướng đó** (có thể xem xét đảo).
- **Gap (khoảng trống cuối tuần / mở phiên):** coi như thanh khoản + imbalance; giá thường về lấp 50–70% gap (không phải quy luật, chỉ là bias).

### 1.5 Bảng thuật ngữ 1 dòng

| Thuật ngữ | Định nghĩa ngắn |
|---|---|
| BOS | Nến đóng qua SH/SL cũ → tiếp diễn |
| CHoCH | Đóng nến ngược chiều đầu tiên → cảnh báo đảo |
| MSS | CHoCH có displacement → đảo có giá trị |
| Sweep / SFP | Xuyên đỉnh/đáy rồi đóng lại trong biên độ → hút thanh khoản |
| EQH / EQL | 2–3 đỉnh/đáy bằng nhau → bẫy thanh khoản |
| Inducement (IDM) | Thanh khoản "mồi" nằm ngay trước POI thật |
| OB | Nến cuối cùng trước displacement |
| FVG / BISI / SIBI | Vùng imbalance 3 nến |
| CE | 50% vùng FVG |
| Breaker | Vùng đảo vai trò sau khi bị phá |
| Premium / Discount | Nửa trên / nửa dưới Dealing Range |
| DR | Dealing Range: biên giữa SH và SL hiện hành |
| Displacement | Nến thân lớn một chiều + để lại imbalance |
| POC / HVN | Vùng giá khớp nhiều nhất (nếu dùng volume profile) |

---

## 2. Quy trình phân tích đa khung thời gian (Top-Down)

### 2.1 Bộ khung thời gian theo phong cách

| Phong cách | Khung bias (HTF) | Khung cấu trúc (MTF) | Khung ra tín hiệu (LTF) | Giữ lệnh điển hình |
|---|---|---|---|---|
| Scalp intraday | H4 | M15 | M1–M5 | 15 phút – 2 giờ |
| Intraday | D1 | H1 | M5–M15 | 2 giờ – 8 giờ |
| Swing | W1–D1 | H4 | H1 | 1 – 5 ngày |
| Prop evaluation | D1 | H1–H4 | M15 (hoặc M5 cho vàng) | 1 – 2 ngày / lệnh, ít lệnh |

**Quy tắc tỷ lệ khung:** HTF : MTF : LTF ≈ **1 : 4 : 16** (1 ngày = 4×H4 = 16×H1/24×M15). Không dùng 2 khung lệch quá 8 lần (ví dụ D1 → M1) vì sai số cấu trúc quá lớn.

### 2.2 Quy trình 8 bước chuẩn (thực hiện mỗi lần trước lệnh)

1. **Bias HTF:** xác định xu hướng D1/W1: HH-HL, LH-LL hay range? → ghi 1 dòng: *"D1 tăng, đang Discount, chờ mua."*
2. **Vẽ Dealing Range HTF:** SH và SL lớn gần nhất → đánh dấu 50% (equilibrium), gạch vùng **Premium** (chỉ bán) và **Discount** (chỉ mua).
3. **Các mục tiêu thanh khoản:** đánh dấu BSL/SSL lớn (EQH/EQL, đỉnh/đáy tuần, đỉnh ngày, mốc tâm lý; vàng: mốc 10 USD, BTC: bội số 1.000 USD).
4. **Xác định POI MTF:** vùng giá CÓ THỂ châm: OB/FVG/breaker chưa mitigate nằm trong Discount (mua) hoặc Premium (bán) → chọn **1–2 vùng**, không phải 10 vùng.
5. **Kiểm tra con đường (path):** từ giá hiện tại tới POI có bao nhiêu cụm thanh khoản giữa đường? Điểm chôn stop của bạn tự nhiên ở đâu → POI phải **nằm sau** vùng người khác đặt stop (inducement).
6. **Chờ giá về POI MTF.** Không có giá về POI = **không có lệnh** (bước quan trọng nhất; đây chính là "kiên nhẫn").
7. **LTF xác nhận (trigger):** giá chạm POI → đổi sang LTF → chờ **sweep nhỏ + CHoCH/MSS có displacement** → vẽ FVG/OB LTF do nhịp displacement để lại → đặt **entry limit tại 50% FVG-LTF** hoặc market sau khi nến đóng xác nhận.
8. **Chốt kế hoạch 4 số:** Entry, SL (ngoài cấu trúc), TP1/TP2, % tài khoản rủi ro. Không đủ 4 số = không vào.

### 2.3 Viết bias và kịch bản (scenario planning)

- **Vàng (XAUUSD), ví dụ khung ngày:**
  - *Bullish:* D1 Discount → sweep SSL của đáy hôm trước → CHoCH H1 → mua ở OB/FVG M15 → TP1 tại BSL gần nhất (EQH), TP2 tại đỉnh D1 cũ.
  - *Invalidation:* nến D1 đóng dưới đáy swing HL gần nhất → bias gãy, chuyển sang chờ bán ở Premium.
- **Crypto perp (BTC/ETH):** thêm bối cảnh thanh khoản tới hạn (funding rate, open interest, thanh lý 24h); funding quá dương + OI tăng nhanh = đám đông đang Long → ưu tiên chiều **quét xuống SSL trước**.
- **Mỗi kịch bản phải có mức vô hiệu hóa (invalidation) viết TRƯỚC khi vào lệnh.** Không viết được mức vô hiệu hóa = chưa hiểu thị trường.

### 2.4 Mẫu entry model (chuẩn hoá duy nhất)

| Thành phần | Nội dung |
|---|---|
| Điều kiện tiên quyết | Giá ở vùng Discount (mua) / Premium (bán) của DR HTF |
| Vùng chờ | OB hoặc FVG (hoặc breaker) MTF chưa mitigate |
| Tripwire | LTF sweep thanh khoản trước POI (inducement bị hút) |
| Xác nhận | LTF CHoCH/MSS + displacement (nến đóng) |
| Entry | 50% FVG LTF hoặc market sau nến xác nhận; thêm spread/slippage |
| SL | Ngoài điểm sweep + 1 ATR(M5) (hoặc 30–50% ATR(M15) với vàng) |
| TP | TP1 = thanh khoản nội bộ gần nhất (≥ 2R); TP2 = BSL/SSL HTF kế tiếp |
| Chia lệnh | 40–50% tại TP1, phần còn lại trail theo cấu trúc (theo CHoCH LTF) |

### 2.5 Giờ vàng và thời điểm được trade

| Khung giờ (giờ VN, mùa hiện tại UTC+7) | Thị trường | Ghi chú |
|---|---|---|
| 07:00 – 10:00 | Châu Á (USDJPY, vàng, crypto) | Biên độ hẹp, dễ sweep 2 chiều, ít vào mới |
| 14:00 – 17:00 | London mở (XAUUSD, EURUSD) | **Chất lượng cao nhất cho sweep + reversal** |
| 15:30 – 16:30 | London fix / tin EU | Tin đỏ → tránh ±5 phút |
| 19:30 – 20:30 | Hoa Kỳ mở (20:30–22:00) | Biến động lớn + CPI/NFP → chỉ trade khi có kịch bản sẵn |
| 22:00 – 03:00 | New York chiều | Trend tiếp diễn, ít sweep hơn, hợp swing intraday |
| Thứ 2 đầu phiên, thứ 6 chiều |  | Không mở lệnh mới; giữ lệnh cũ cần giảm size |

> **Luật:** chỉ **3 cửa sổ** được mở lệnh mới: (1) London mở 14:30–17:00, (2) đầu NY 19:30–22:00, (3) một cửa sổ 30 phút đầu phiên Á với crypto (07:00–07:30). Ngoài giờ → chỉ quản lý lệnh.

---

## 3. Nghệ thuật kiên nhẫn & Kỷ luật canh lệnh

### 3.1 Checklist trước khi vào lệnh (bắt buộc 100%)

- [ ] Bias HTF viết bằng **1 câu**, có mức invalidation cụ thể.
- [ ] Giá đang ở **Discount** (mua) hoặc **Premium** (bán) của DR HTF.
- [ ] POI MTF **chưa bị mitigate**, được tạo bởi **displacement** (≥ 1.5× ATR).
- [ ] Có **inducement** bị hút trước khi giá vào POI.
- [ ] LTF đã **sweep + CHoCH + displacement** (không có → không vào).
- [ ] **Không** có tin đỏ trong ±15 phút tới (hoặc có kịch bản riêng).
- [ ] SL đặt theo **cấu trúc**, không theo cảm giác; SL ≥ 1.5× ATR(LTF).
- [ ] **TP1 ≥ 2R**; nếu < 2R → không vào.
- [ ] Khối lượng tính ra từ **$ rủi ro cố định**, không phải size cảm tính.
- [ ] Có **bay xuống** cho "nếu giá đi ngược ngay lập tức" (không thêm lệnh, không DCA).
- [ ] Lệnh này là **duy nhất** cho đến khi xử lý xong (không mở lệnh cùng chiều nữa).
- [ ] Nếu đang trong ngày có **≥ 2 lệnh thua** → dừng; nếu đang lỗ ≥ 2% trong ngày → dừng hết.

**Xếp hạng A/B/C:**

| Hạng | Điều kiện | Size |
|---|---|---|
| **A+** | 11/12 ô, HTF & MTF cùng chiều, POI Premium/Discount hoàn hảo | 1.0× rủi ro chuẩn |
| **A** | 9–10 ô | 0.75× |
| **B** | 7–8 ô | 0.5× |
| **< 7 ô** | Bỏ | 0 |

> Quy tắc cứng: **không lệnh nào là "bắt buộc phải vào"**. Không có setup hôm nay = **0 lệnh** là kết quả hợp lệ.

### 3.2 Nhận diện bẫy giá (Fakeout / Inducement) để chống FOMO

**Dấu hiệu fakeout (không phải breakout thật):**

- Nến phá mức nhưng **đóng lại trong biên độ** (bóng > 60% thân) → sweep.
- Phá mức **mà không có displacement** phía sau (nến sau nhỏ, đan xen, đối kháng).
- Phá mức **vào giữa phiên Á** (thanh khoản mỏng) → dễ bị bẫy.
- Giá phá **đúng vào thời điểm sát tin đỏ** → nhiễu.
- Có **EQH/EQL ngay trước** mức phá → thanh khoản mồi đã bị hút, breakout thường thất bại.
- **Volume (nếu có) không tăng** khi phá, hoặc volume tăng nhưng giá không giữ được → hết người mua.
- Phá mức mà **lệnh phản đối ở chính LTF nơi bạn nhìn** lại không có CHoCH → bạn đang bị "nhìn bằng 1 khung".

**Inducement (IDM / mồi):**

- Là những **đỉnh/đáy nhỏ rõ ràng** nằm ngay trước POI thật. Khi bạn thấy "SL mình tự nhiên đặt ngay sau cái đỉnh nhỏ đó" → đó là IDM sắp bị hút.
- **Quy tắc vàng:** không đặt SL ngay sau **đỉnh/đáy gần nhất rõ ràng**; đặt xa hơn vùng IDM + buffer.
- **Cách nhận diện nhanh:** từ giá hiện tại tới POI thật, có ít nhất 1 tụ điểm thanh khoản "ngon" mà ai cũng thấy? → giá **sẽ tới đó trước** rồi mới đảo.

**Luật chống FOMO (không thương lượng):**

1. Giá đã đi **> 50% nhịp** từ POI → **không đuổi**, chờ nhịp sau (thị trường không hết cơ hội).
2. Không vào lệnh khi lý do duy nhất là *"cây nến vừa bay mạnh"*.
3. Không vào lệnh khi không vẽ được **invalidation** và **TP1**.
4. Sau **2 lệnh thua liên tiếp** → đóng nền tảng 60 phút, không nhìn chart. Sau **3** → hết ngày.
5. **Không đổi khung** để biện minh cho lệnh: đang định M15 → thấy sai → "thôi nhìn H1 nó cũng tăng mà" → **cấm**.
6. Không trade để **"gỡ lệnh trước"**; hãy trả lời câu hỏi *"nếu mở MT5 và thấy số dư này mà không có lệnh cũ, tôi có vào không?"* Nếu không → cấm vào.
7. Mỗi lệnh phải **giải thích được trong 1 câu** cho một người khác nghe. Không nói được = không vào.

### 3.3 Quản lý vốn (Position Sizing & Risk)

**Công thức chuẩn:**

```
Size (lot/coin) = (Tài khoản × % rủi ro) / (|Entry − SL| × giá trị điểm mỗi lot)
```

Ví dụ thật với tài khoản **10.000 USD, rủi ro 1% = 100 USD**:

| Instrument | Entry/SL | Khối lượng | Ghi chú |
|---|---|---|---|
| XAUUSD | SL 8.00 $ | **0.125 lot** | 1 lot = 100 oz → 1 $ = 100 $/lot |
| XAUUSD | SL 3.00 $ | **0.33 lot** | SL gần → size lớn hơn, nhưng dễ bị nhiễu |
| EURUSD | SL 25 pip | **0.40 lot** | 1 lot = 10 $/pip |
| BTC perp | @95.000, SL 1.200 pts | **0.083 BTC** | notional ≈ 7.917 $ (≈ 0.8× tài khoản) |
| NQ futures | SL 40 pts | **0.125 hợp đồng** (NQ 20 $/pt) | MNQ dùng 1.25 hợp đồng |
| NAS100 CFD | SL 40 pts | **2.5 lot** (1 $/pt) | kiểm tra contract size với broker |

**Bảng đòn bẩy & khoảng cách bị thanh lý (perp, ký quỹ toàn bộ phần còn lại, mmr ~0.5%):**

| Đòn bẩy dùng | Giá đi ngược mới bị thanh lý (xấp xỉ) |
|---|---|
| 3× | ~32.8% |
| 5× | ~19.5% |
| 10× | ~9.5% |
| 20× | ~4.5% |
| 50× | ~1.5% |
| 100× | ~0.5% |

> **Luật perp:** đòn bẩy hiệu dụng = notional / equity. Đặt **SL trước khi kiểm tra đòn bẩy**. Nếu SL bị thanh lý trước → **giảm size**, không giảm SL. Đòn bẩy hiệu dụng mục tiêu cho scalp crypto: **≤ 5×**; không bao giờ để lệch thực tế > 10×.

**Ngân sách rủi ro (risk budget) theo bậc thang:**

| Ngữ cảnh | Rủi ro / lệnh | Rủi ro ngày tối đa | Rủi ro tuần tối đa |
|---|---|---|---|
| Prop-firm evaluation (DD ngày 4–5%, DD tổng 8–10%) | **0.25–0.5%** | 1.5% | 4% |
| Tài khoản funded | 0.5–1% | 2% | 5% |
| Tài khoản cá nhân, size nhỏ | 1% | 3% | 6% |
| Crypto perp (biến động 24/7) | 0.5% | 1.5% | 4% |

> **Vì sao ≤ 0.5% khi thi prop:** sàn ngày 5% ÷ 0.5% = **10 lệnh thua liên tiếp** mới chạm giới hạn (thay vì 5 lệnh với 1%), và quan trọng hơn: với **vốn 10k và mục tiêu 8%**, 0.5% rủi ro × R:R 2.5 × 16 lệnh thắng = đủ mục tiêu, không cần "đánh lớn". Nếu SL bị trượt, hãy giả định **lỗ tối đa 1.3× khối lượng dự kiến** (gap) và tính size theo giả định đó.

### 3.4 Đặt Stop-Loss theo cấu trúc (không theo cảm giác)

- **SL đúng = ngoài điểm cấu trúc đã tạo ra setup**, không phải "chỗ nào tôi chịu được".
- **Mua:** SL dưới **đáy sweep (wick low) − buffer**; nếu OB tăng được vào lệnh ở 50% OB → SL dưới **đáy OB − buffer**.
- **Bán:** SL trên **đỉnh sweep (wick high) + buffer**.
- **Buffer chuẩn:** `0.25–0.5 × ATR(M5)` hoặc `1.0 × spread` (cái nào lớn hơn). Vàng: +1.5–3 USD tối thiểu. BTC: +50–150 USD.
- **Không đặt SL đúng con số tròn** (ngay dưới 2.000.00 / 100.000.00), vì đó là default của mọi người, phải cộng buffer.
- **SL không rộng hơn 1.5 × ATR(Khung tín hiệu):** rộng hơn = cấu trúc đã sai, bỏ setup.
- **Không kéo SL rộng ra** sau khi đã vào lệnh: được phép **thu hẹp** (về hòa/khóa lãi), không bao giờ nới.
- **Không dùng "SL tinh thần":** luôn có lệnh SL thật trên sàn.

### 3.5 R:R, kỳ vọng và toán

- **Kỳ vọng mỗi lệnh:** `E = (Winrate × R thắng) − (1 − Winrate) × 1R lỗ`.
- **Winrate hòa vốn theo R:**

| R:R | Winrate cần để hòa |
|---|---|
| 1 : 1 | 50.0% |
| 1.5 : 1 | 40.0% |
| 2 : 1 | 33.3% |
| 2.5 : 1 | 28.6% |
| 3 : 1 | 25.0% |
| 4 : 1 | 20.0% |

::bars:rr

- **Quy tắc cứng:** chỉ vào lệnh khi **TP1 ≥ 2R**. Muốn vào khi TP1 = 1.5R → phải hạng A+ và có lý do (ví dụ cấu trúc chặn ngay sau TP1).
- **Đừng đo TP2 vào hư không:** TP = **vùng thanh khoản cụ thể** (EQH/EQL, đỉnh/đáy ngày, POI đối lớn). TP không dựa vào level = TP tưởng tượng.
- **Thống kê tối thiểu:** cần **≥ 100 lệnh** cùng setup để nói về winrate; < 30 lệnh = chỉ là cảm tính. Ghi nhật ký mỗi lệnh: setup, R đạt, R thực, rủi ro %, win/loss, lý do.
- **Kết quả kỳ vọng thực tế:** với R:R 2–3 và 35–45% winrate → kỳ vọng dương ~0.2–0.5R/lệnh. Với 1% rủi ro → ~0.2–0.5%/lệnh. 20 lệnh/tháng → 4–10%/tháng trước phí, sau phí/quỹ đòn bẩy thực tế còn thấp hơn. **Đừng tính lãi kép bằng con số mơ tưởng.**

### 3.6 Quản lý lệnh sau khi vào

- **TP1 tại thanh khoản gần nhất (≥ 2R):** đóng **50%**, dời SL phần còn lại về **hòa (breakeven + phí)**.
- **Trail theo cấu trúc:** sau mỗi **BOS/CHoCH LTF** mới, dời SL tới **đáy/đỉnh của nhịp vừa tạo** (không dời theo %, không dời theo nến).
- **Không dời TP ra xa** để "ăn thêm", vì đó là dấu hiệu tham; hoặc chốt TP2, hoặc trail.
- **Không nhồi thêm lệnh** trong lúc lệnh đang chạy (trừ khi đó là **setup rip đúng kế hoạch** và size vẫn trong risk budget).
- **Không mở lệnh ngược chiều** khi lệnh còn sống = hedging vô nghĩa, tăng phí, phá kỷ luật.
- **Thời gian hết hiệu lực (time stop):** lệnh không chạm TP1 sau 2× thời gian trung bình của setup đó → đóng hòa/chốt nhẹ, không chờ.

### 3.7 DCA ĐỀU LOT KHI GIÁ ĐI NGƯỢC: TRẦN TOÁN HỌC (số thật)

Mô phỏng: **XAUUSD, tài khoản 10.000 $, lot 0.10/lần, thêm lệnh mỗi 5 USD giá đi ngược.**

| Số lệnh | Tổng lot | Giá TB cách entry | Lỗ nổi tại đáy | % tài khoản |
|---|---|---|---|---|
| 2 | 0.20 | −2.5 $ | 50 $ | **0.5%** |
| 4 | 0.40 | −7.5 $ | 300 $ | **3.0%** |
| 6 | 0.60 | −12.5 $ | 750 $ | **7.5%** |
| 8 | 0.80 | −17.5 $ | 1.400 $ | **14.0%** |
| 10 | 1.00 | −22.5 $ | 2.250 $ | **22.5%** |
| 12 | 1.20 | −27.5 $ | 3.300 $ | **33.0%** |

::bars:dca

**Ba sự thật không thể tránh khỏi:**

1. **Lỗ nổi tăng theo bình phương:** lỗ = 2.5 × n(n−1) → n nhân đôi thì lỗ **×4**. Lệnh 6 → 12 (đúng gấp 2) thì lỗ từ **7.5% → 33%** tài khoản.
2. **Điểm hòa luôn ở 50% của con trượt:** n lệnh → giá trung bình nằm **giữa** entry đầu và giá thấp nhất → phải hồi lại **50%** chặng đã giảm, không phải 1–2% (với 10 lệnh = cần bật **22.5 $** từ đáy, ≈ 45 $ của chặng giảm 45 $).
3. **Không có "stopper" nào ngoài kích thước lot và số lần:** giới hạn lại bằng **2 con số cứng**:
   - **Max 4 lệnh** (lot bằng nhau, cách 5 USD) → lỗ nổi tối đa **3% tài khoản**.
   - **Max total size = 2× size lệnh đầu** (nếu không dám tăng size, hãy giảm size đầu thay vì tăng số lần).
   - **Cấm thêm lệnh khi đã chạm ngưỡng** dù nguồn tin hay "hỗ trợ tâm lý" thế nào.
   - **Mất khả năng thấp**: nếu DCA 6 lệnh = 7.5% → với prop firm DD tổng 8–10% đó là **một lệnh duy nhất xóa gần hết margin lỗ**. Vì vậy trong **evaluation: DCA bị cấm**, hoặc giới hạn 2 lệnh × 0.25% rủi ro.
- **Kết luận sử dụng:** DCA đều lot chỉ cho phép khi (1) bias HTF còn nguyên, (2) tất cả các lệnh nằm **trong vùng Discount/Premium đã vạch**, (3) có **giới hạn số lần và tổng rủi ro cứng** đã viết ra trước. Ngược lại → đó không phải DCA mà là **bình quân giá xuống trong thua lỗ** và mọi mô hình đều xác suất âm.

---

## 4. Bảng tổng hợp setup xác suất cao

### 4.1 Các setup chính

| # | Setup | Bối cảnh HTF | Điều kiện kích hoạt (Trigger) | SL | TP1 / TP2 | Invalidation (vô hiệu ngay) |
|---|---|---|---|---|---|---|
| 1 | **Liquidity Sweep + CHoCH (SFP): điểm đảo** | HTF đang trend, giá về Premium (bán)/Discount (mua) | LTF quét đỉnh/đáy (EQH/EQL), nến đóng lại trong biên độ → CHoCH có displacement | Ngoài đỉnh/đáy sweep + buffer | TP1 = FVG đối diện ≥ 2R; TP2 = SSL/BSL lớn | Nến đóng **ngoài** điểm sweep và tiếp diễn 2 nến nữa → hủy; chuyển sang lệnh thuận BOS |
| 2 | **BOS Continuation + FVG pullback** | Trend HTF rõ (BOS external vừa xong) | Giá hồi về FVG trong nhịp displacement tạo BOS; hoặc về 50% CE | Dưới đáy FVG/đáy nhịp hồi | TP1 = đỉnh BOS trước đó; TP2 = BSL kế tiếp | Giá lấp >75% FVG hoặc đóng dưới đáy nhịp hồi → setup chết |
| 3 | **OB First Touch (chạm OB lần đầu)** | OB chưa mitigate, trong Discount/Premium, tạo bởi displacement ≥1.5 ATR | Giá về 50% OB (entry) và có LTF sweep nhỏ | Ngoài đáy OB − buffer | TP1 = thanh khoản nội bộ; TP2 = SH/SL đối diện | Nến đóng xuyên qua đáy đỉnh OB → hủy; OB bị "dirty" |
| 4 | **Breaker / Mitigation Block (đảo vai trò)** | Sau 1 CHoCH lớn, OB cũ bị phá | Giá quay lại vùng OB cũ từ phía đối diện, LTF CHoCH lần nữa | Ngoài vùng breaker | TP1 = FVG hình thành khi phá ≥ 2R | Giá đóng ngược qua breaker và tạo cấu trúc mới ngược lại |
| 5 | **Turtle Soup: Quét EQH/EQL đảo chiều** | Range hoặc trend cuối; EQH/EQL rõ trên HTF | Giá vượt EQH (hoặc EQH bị chạm) → nến đóng quay lại dưới đỉnh → CHoCH LTF | Trên đỉnh vừa quét + buffer | TP1 = giữa range/OB đối diện; TP2 = biên đối diện | Nến đóng trên EQH và giữ 2 nến → breakout thật → hủy lệnh |
| 6 | **Sweep phiên (Session open sweep)** | Phiên London/NY mở, giá sát đỉnh/đáy Á | Quét đỉnh/đáy phiên Á trong 30–60 phút đầu → CHoCH M5/M15 | Ngoài đỉnh/đáy vừa quét | TP1 = biên đối diện vùng Á; TP2 = BSL/SSL HTF | Giá giữ trên đỉnh Á và mở rộng (không hồi) → cắt nhanh, không thêm |
| 7 | **FVG Retest 50% CE (kiểu "3 chạm")** | Trend mạnh, FVG chưa lấp | Giá hồi đúng 50% FVG + CHoCH nhỏ M5/M15 | Biên xa FVG + buffer | TP1 = đỉnh nhịp gần nhất; TP2 = FVG kế tiếp | Giá lấp quá 75% hoặc đóng xuyên biên FVG |
| 8 | **OrderBlock + Inducement bị hút (IDM sweep)** | POI thật chưa tới, có đỉnh/đáy nhỏ trước POI | Giá hút IDM, rồi tới POI thật, CHoCH LTF | Ngoài POI thật (không phải ngoài IDM) | TP1 = 2R; TP2 = thanh khoản HTF | Giá vượt POI thật mà không đảo sau 2 nến |
| 9 | **Mean reversion về 50% Dealing Range** | Range rõ trên H4/D1, giá chạm biên | Chạm biên + sweep + CHoCH LTF ngược chiều | Ngoài biên + buffer | TP1 = 50% DR; TP2 = biên đối diện | Nến đóng ngoài biên và không quay vào trong 2 nến |
| 10 | **News spike sweep HTF level (fade)** | Tin đỏ, mức HTF bị xuyên nhanh | Sweep mức HTF trong 1–3 phút, nến đóng quay lại + CHoCH LTF | Ngoài đỉnh/đáy spike (rộng) | TP1 = 1.5–2R; TP2 = mức HTF cũ | Giá giữ ngoài mức sau 5 phút, tin cùng chiều → bỏ, chờ sau 15 phút |
| 11 | **Wedge / Trendline liquidity sweep** | Trend mạnh, đường xu hướng bị người xem nến vẽ | Giá xuyên đường trendline (thanh khoản mồi), đóng lại + CHoCH LTF | Ngoài điểm xuyên | TP1 = 2R; TP2 = đỉnh/đáy lớn | Giá chạy dọc theo hướng phá và tạo cấu trúc mới cùng chiều |
| 12 | **Gap fill (cuối tuần/đầu phiên)** | Gap mở cửa ≠ giá đóng cửa tuần trước | Giá chạm 50% gap và xuất hiện CHoCH LTF | Ngoài biên gap | TP1 = đóng gap; TP2 = mức cấu trúc kế tiếp | Giá tiếp tục chạy cùng hướng gap (trend) → hủy |

### 4.2 Bảng xếp hạng chất lượng (dùng để chấm điểm trước khi bấm nút)

| Tiêu chí | +Điểm | −Điểm |
|---|---|---|
| Setup chính tên trong bảng 4.1 | +2 | — |
| Bias HTF cùng chiều | +2 | Ngược chiều: −3 |
| POI ở Discount/Premium đúng | +2 | Giữa range: −2 |
| Inducement đã bị hút | +1 | Chưa hút: −1 |
| Displacement rõ ≥1.5 ATR | +1 | Không có: −2 |
| TP1 ≥ 2R | +1 | < 2R: −1 |
| Trong khung giờ vàng | +1 | Ngoài giờ: −2 |
| Tin đỏ trong ±15 phút | — | −2 |
| Đang lỗ trong ngày ≥2% / 2 lệnh thua | — | **Không vào** |
| **Tổng ≥ 8** | **A+ (1.0× size)** | **< 4 → bỏ** |

### 4.3 Invalidation chung (dùng khi mô hình không có mục riêng)

- **Gãy cấu trúc:** nến đóng ngược qua SL/đỉnh của POI + thêm 1 nến xác nhận.
- **Phá qua POI mà không CHoCH:** setup chết, không "bắt dao".
- **Gãy bias HTF:** nến D1/H4 đóng qua mức invalidation đã viết → đóng toàn bộ vị thế cùng chiều.
- **Sự kiện macro:** tin đỏ cấp cao (CPI/NFP/FOMC) ngoài kịch bản → cắt trước khi tin, hoặc chấp nhận rủi ro gap.
- **Tuổi của POI:** vùng quá cũ (nhiều phiên, nhiều lần test) → xác suất giảm; thay bằng POI mới hình thành.
- **Thanh khoản mỏng:** phiên Á, ngày lễ, cuối tuần → không mở lệnh mới dù tín hiệu đẹp (spread + wick nhiễu).

---

## 5. Phụ lục

### 5.1 Bảy lỗi giết tài khoản (xếp theo tần suất)

1. Nhìn 1 khung thời gian → gọi sai cấu trúc (đỉnh nội bộ thành đỉnh chính).
2. Vào lệnh trước khi có **displacement/CHoCH** xác nhận → "bắt dao".
3. **SL** đặt đúng sau đỉnh/đáy gần nhất (dính IDM) → bị hút rồi mới đi đúng hướng.
4. Vào lệnh khi giá đã chạy xa POI (>50% nhịp) → R:R teo lại, phải chống trend.
5. Dùng **DCA không giới hạn** → lỗ bình phương (xem 3.7).
6. Đổi khung / đổi setup để hợp lý hóa lệnh đang lỗ.
7. Không ghi nhật ký → không biết setup nào thực sự có edge của mình.

### 5.2 Mẫu nhật ký (mỗi lệnh 1 dòng)

```
| Ngày | Instrument | Setup # | Direction | Entry | SL | TP1 | Risk% | Kết quả R | Điểm (bảng 4.2) | Ghi chú lỗi |
```

### 5.3 Câu hỏi tự kiểm 30 giây trước khi bấm

1. Tôi đang trade **thuận hay ngược** bias D1? Viết ra bằng 1 câu.
2. POI của tôi **đã bị mitigation** chưa? (Nếu CÓ → dừng.)
3. Tôi có đang **đặt SL sau cái đỉnh/đáy mà ai cũng thấy** không?
4. **TP1 có ≥ 2R** và TP1 nằm ở **mức thanh khoản thật** không?
5. Nếu tôi **không thấy số dư** tài khoản, tôi có vào lệnh này không?
6. Nếu lệnh này **thua ngay**, tôi có thêm lệnh nữa không? (Nếu CÓ → dừng, chưa sẵn sàng.)

### 5.4 Quy tắc vàng kết thúc

> **Không có setup = không có lệnh. Có setup nhưng hạng < 4 → bỏ. Có setup A+ → 1 lệnh, 1 kịch bản, 1 niềm tin, và đi theo kế hoạch đến khi thanh khoản bị hút hoặc invalidate.**
>
> *Wyckoff: "Sự thật không phải là điều tôi thấy trong đầu, mà là điều thanh khoản được hút ở đâu."*
> *Michael Steinhardt: "Để kiếm tiền, tôi chỉ cần đúng 60%."*

---

*Knowledge base này là tài liệu tham chiếu kỹ thuật, không phải lời khuyên đầu tư. Mọi con số R, winrate và xác suất đều phải được xác minh lại bằng dữ liệu lịch sử và nhật ký giao dịch của chính bạn trước khi dùng tiền thật.*
