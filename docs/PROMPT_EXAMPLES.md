# Ví dụ prompt theo tình huống đời thực

Mỗi mục: **câu chuyện** → **bạn đang cần gì** → **prompt copy-paste** → **bot nên làm gì** → **kỳ vọng câu trả lời**.

> Copy nguyên prompt vào chat lab. Có thể đổi symbol/TF cho phù hợp.

---

## Mục lục tình huống

1. [Sáng thứ Hai mở máy — “thời tiết thị trường”](#1-sáng-thứ-hai-mở-máy)
2. [Trước giờ “tan tầm” London — có nên vội không?](#2-trước-giờ-tan-tầm-london)
3. [Đêm khuya Việt Nam — Silver Bullet NY](#3-đêm-khuya-việt-nam--silver-bullet-ny)
4. [Ngày NFP — kiểm tra lịch họp lớn](#4-ngày-nfp--kiểm-tra-lịch-họp-lớn)
5. [Vàng và “đô mạnh” — hai bạn có đi cùng không?](#5-vàng-và-đô-mạnh)
6. [Chọn “xe” nào trong đua majors](#6-chọn-xe-nào-trong-đua-majors)
7. [Học ICT: bản đồ tỉnh + bản đồ phường](#7-học-ict-bản-đồ-tỉnh--bản-đồ-phường)
8. [Pivot & “cột mốc km” cho plan H1](#8-pivot--cột-mốc-km-cho-plan-h1)
9. [Từ ngày sinh nhật — range cố định](#9-từ-ngày-cố-định)
10. [Câu hỏi kém → sửa lại cho rõ](#10-câu-hỏi-kém--sửa-lại)
11. [Multi-step follow-up như hội thoại thật](#11-multi-step-follow-up)
12. [Demo ngoài forex](#12-demo-ngoài-forex)

---

## 1. Sáng thứ Hai mở máy

### Câu chuyện
Bạn vừa pha cà phê, mở laptop. Chưa muốn “setup đầy đủ” — chỉ muốn biết **EURUSD tuần qua nóng hay lạnh**, giống nhìn app thời tiết trước khi ra đường.

### Cần gì
Overview nhanh, chart nến H1.

### Prompt

```
EURUSD khung H1, 7 ngày gần đây: tóm tắt last, % thay đổi, trend, vẽ chart nến.
Chỉ overview — chưa cần ICT hay tin chi tiết.
```

### Bot nên gọi
`analyze_forex` · `intent=overview` · `chartStyle=candle` · `timeframe=h1` · `lookbackDays≈7`

### Kỳ vọng trả lời
- Context: EURUSD H1, from→to  
- last / change% / trend  
- 1–2 câu “giống nhiệt kế”  
- Không bịa FVG/OB  

---

## 2. Trước giờ “tan tầm” London

### Câu chuyện
Giống tan tầm 17h–18h đường kẹt: **London session / killzone** hay biến động. Bạn trade GBP, muốn biết **phiên London hôm nay range ra sao** trước khi “lao vào đường”.

### Cần gì
Session stats + killzone (TF mịn hơn H1).

### Prompt

```
GBPUSD M15: phiên London và New York hôm nay (trong series) range H/L và % thay đổi thế nào?
Killzone nào đang active? Silver Bullet NY có đang mở không?
Giải thích ngắn như "giờ cao điểm giao thông".
```

### Bot nên gọi
`forex_session` · `symbol=GBPUSD` · `timeframe=m15` · `includeSilverBullet=true`

### Kỳ vọng
- activeSessions / activeKillzones  
- H/L/range từng session  
- SB windows + activeNow  
- Note: ICT killzones theo **America/New_York** (AIO); phiên FX market theo UTC; SB theo giờ New York  
 

---

## 3. Đêm khuya Việt Nam — Silver Bullet NY

### Câu chuyện
Khoảng 21h–22h giờ VN (tuỳ DST), “cửa sổ 1 giờ” NY AM Silver Bullet mở — giống **suất chiếu phim đúng 1 tiếng**. Bạn muốn setup ICT gọn trong cửa sổ đó cho EURUSD.

### Cần gì
Full pack: structure + time + tin (tránh “vào phim” đúng lúc báo cháy = tin high impact).

### Prompt

```
Tôi muốn học setup Silver Bullet NY AM trên EURUSD.
Dùng M5, multi-timeframe bias H1, full ICT:
- FVG, order block, liquidity, premium/discount + OTE
- Session + Silver Bullet ranges
- Tin high impact liên quan EUR/USD trong 24h tới
Trả lời theo: context → bias HTF/LTF → PD/OTE → levels → timing → news risk → 2 kịch bản if-then.
Nhắc đây là giáo dục, không phải lệnh.
```

### Bot nên gọi
**`forex_full`** (ưu tiên) với `timeframe=m5`, `htfTimeframe=h1`, `calendarScope=next_24h`  
*hoặc* `forex_smc` ∥ `forex_session` ∥ `economic_calendar`

### Kỳ vọng
- modelBrief gộp SMC + SESSION + CAL  
- Confidence thấp nếu tin lớn sắp tới / confluence mixed  
- Không invent FVG  

---

## 4. Ngày NFP — kiểm tra lịch họp lớn

### Câu chuyện
Giống **sếp gọi họp all-hands 20:30**: không phải lúc bàn story sprint chi tiết. Bạn chỉ muốn biết **có tin USD đỏ (high impact) sắp tới không**.

### Cần gì
Calendar, scope rõ.

### Prompt A — 24h tới

```
Trong 24 giờ tới (UTC) có tin high impact USD nào không?
Liệt kê giờ (ISO), tên tin, forecast/previous nếu có.
Nói rõ nếu không có trong feed tuần này.
```

### Prompt B — liên quan vàng

```
Lịch high impact sắp tới liên quan XAUUSD (USD).
Scope upcoming_high. Có nên tránh trade quanh tin không — chỉ mang tính giáo dục.
```

### Bot nên gọi
`economic_calendar` · `scope=next_24h|upcoming_high` · `currencies=["USD"]` hoặc `symbol=XAUUSD`

### Kỳ vọng
- events=0 là hợp lệ (nói thẳng)  
- Không bịa NFP nếu không có trong list  
- Disclaimer: chỉ tuần FF hiện tại  

---

## 5. Vàng và “đô mạnh”

### Câu chuyện
Bạn nghe “đô mạnh thì vàng yếu” như **hai người hay cãi nhau / hiếm khi đi bar cùng**. Muốn **đo** correlation XAUUSD vs DXY (và có thể EURUSD).

### Cần gì
Ma trận Pearson ~30 ngày H1.

### Prompt

```
Tính correlation Pearson log-return H1 30 ngày giữa: XAUUSD, DXY, EURUSD.
Giải thích như mối quan hệ "đi chơi cùng / đi ngược", |r| gần 1 nghĩa là gì.
n/a khác 0 như thế nào.
```

### Bot nên gọi
`forex_correlation` · `symbols=["XAUUSD","DXY","EURUSD"]` · `lookbackDays=30` · `timeframe=h1`

### Kỳ vọng
- Cặp sắp theo |r|  
- XAU vs DXY thường nghịch (không cam kết luôn đúng)  
- n=alignedBars trong brief  

---

## 6. Chọn “xe” nào trong đua majors

### Câu chuyện
Ba người bạn đua xe 14 ngày: EUR, GBP, JPY (qua các cặp USD). Bạn muốn biết **ai dẫn** rồi mới “zoom” xe dẫn.

### Cần gì
Compare base 100 → optional deep-dive.

### Prompt (bước 1)

```
So sánh relative strength H1 14 ngày: EURUSD, GBPUSD, USDJPY.
Chart chuẩn hoá base 100. Xếp hạng ai mạnh/yếu trong cửa sổ này.
```

### Prompt (bước 2 — follow-up)

```
Lấy cặp mạnh nhất ở trên, phân tích strategy H1: EMA + pivot fib + S/R, chart nến.
```

### Bot nên gọi
1) `compare_forex`  
2) `analyze_forex` intent=strategy modules=ema,pivot_fib,sr  

### Kỳ vọng
- Ranking từ change%/trend  
- Deep-dive chỉ số từ tool  

---

## 7. Học ICT: bản đồ tỉnh + bản đồ phường

### Câu chuyện
Đi du lịch: **bản đồ tỉnh (H4)** cho hướng, **bản đồ phường (H1)** cho ngã tư. Bạn học bias multi-TF trên GBPUSD.

### Prompt

```
GBPUSD:
- LTF H1, HTF H4
- SMC đầy đủ: BOS/ChoCH, FVG active, OB (kể breaker), liquidity chưa swept,
  premium/discount + OTE (nêu impulse up/down)
- Nêu confluence aligned hay mixed
Giải thích short như "tỉnh vs phường".
```

### Bot nên gọi
`forex_smc` · `timeframe=h1` · `htfTimeframe=h4` · `lookbackDays≈14`

### Kỳ vọng
- MTF narrative  
- OTE618/705 trong brief  
- last price  

---

## 8. Pivot & “cột mốc km” cho plan H1

### Câu chuyện
Bạn lái xe đường dài, cần **cột mốc** (pivot R/S) chứ chưa cần “giờ cao điểm”. Classic TA đủ.

### Prompt

```
XAUUSD H1, ít nhất 14 ngày (đủ EMA89):
intent strategy, modules ema + pivot_fib + sr, chart nến.
Nêu: stack EMA, giá đang trên/dưới EMA nào,
Fib pivot Auto (H1 → weekly) P/R1-R3/S1-S3, S/R pattern gần giá.
2 kịch bản if-then + invalidation. Giáo dục only.
```

### Bot nên gọi
`analyze_forex` · lookback auto ≥14 · modules đầy đủ · chartStyle=candle  

### Kỳ vọng
- emaWarnings nếu có  
- R3/S3 trong brief; pivot_fib = Fibonacci + Auto TF  
- S/R = AIO pattern (fallback swing)  
- Không gọi forex_smc trừ khi user xin ICT  
 

---

## 9. Từ ngày cố định

### Câu chuyện
Bạn nhớ “từ ngày 13/7 giá vàng lạ” — giống “từ sinh nhật em, mối quan hệ thay đổi”. Muốn range **fromDate**, không phải “14 ngày mơ hồ”.

### Prompt

```
Phân tích XAUUSD M15 từ 13/7 tới nay (năm hiện tại).
Chart nến, intent levels: pivot + S/R (và EMA nếu đủ nến).
Bám đúng fromDate, không đổi sang H1.
```

### Bot nên gọi
`analyze_forex` · `timeframe=m15` · `fromDate=YYYY-MM-DD` (năm inject) · `chartStyle=candle` · `intent=levels`

### Kỳ vọng
- Range bắt đầu ~13/7  
- TF vẫn m15  

---

## 10. Câu hỏi kém → sửa lại

| Hỏi mơ hồ | Vấn đề | Prompt sửa |
|-----------|--------|------------|
| “Vàng sao?” | Thiếu TF + mục đích | “XAUUSD H1 7d overview + chart nến” |
| “Vào long EUR giúp” | Xin tín hiệu trade | “Phân tích EURUSD H1 giáo dục: bias + levels + risk tin; không ra lệnh” |
| “ICT đi” | Thiếu symbol/TF | “Full ICT EURUSD M15 + HTF H1 + tin 24h” |
| “Có tin không?” | Thiếu currency/scope | “High impact USD next_24h” |
| “Corr giúp” | Thiếu list cặp | “Corr EURUSD GBPUSD DXY H1 30d” |

---

## 11. Multi-step follow-up

Giống hội thoại với mentor:

**Turn 1**
```
Full ICT EURUSD M15 + H1 bias + tin 24h. Giáo dục.
```

**Turn 2**
```
Chỉ giữ phần news risk và Silver Bullet — bỏ giải thích FVG dài.
Confidence hiện tại cao/TB/thấp?
```

**Turn 3**
```
Thêm correlation EURUSD với DXY và GBPUSD H1 14 ngày để xem risk basket USD.
```

Bot: không cần gọi lại full SMC nếu user chỉ xin thu gọn; gọi `forex_correlation` ở turn 3.

---

## 12. Demo ngoài forex

### Thời tiết (kiểm tra tool UI)

```
Thời tiết Hà Nội hôm nay và 5 ngày tới, độ C.
```

→ `get_weather`

### Stats lab

```
Hiện stats dashboard lab.
```

→ `show_stats` (số giả lập)

---

## Bảng tra nhanh: tình huống → tool

| Tình huống đời sống | Tool chính |
|---------------------|------------|
| Check nhiệt độ giá | `analyze_forex` overview |
| Bản đồ đường + cột mốc | `analyze_forex` strategy |
| Giờ cao điểm + suất 1h SB | `forex_session` / `forex_full` |
| Kế hoạch ICT full | **`forex_full`** |
| Họp lớn / NFP | `economic_calendar` |
| Đua xe relative | `compare_forex` |
| Hai bạn đi cùng không | `forex_correlation` |
| Mưa ngoài trời (demo) | `get_weather` |

---

## Disclaimer (dán cuối mọi phân tích nghiêm túc)

Phân tích heuristic mang tính giáo dục, dựa trên dữ liệu tool (Dukascopy / Forex Factory).  
**Không phải lời khuyên đầu tư.** Xác nhận trên nền tảng giao dịch của bạn.
