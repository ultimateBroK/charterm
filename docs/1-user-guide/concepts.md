# Thuật ngữ & Khái niệm Forex / ICT

Tài liệu giải thích ngắn gọn các khái niệm kỹ thuật được sử dụng trong Research Desk, động cơ biểu đồ và các công cụ AI Forex.

---

## 1. Khái niệm Vùng giá & Pivot

| Khái niệm | Ẩn dụ | Giải thích trong Research Desk |
|:----------|:------|:-------------------------------|
| **Fibonacci Pivot (Auto TF)** | Cột mốc km thay đổi theo quy mô camera | Mức cản/hỗ trợ Fibonacci tính theo khung thời gian tự động: Khung ≤M15 ➔ Daily Pivot, Khung Intraday M30/H1/H4 ➔ Weekly Pivot, Khung D1 ➔ Monthly Pivot. |
| **AIO Pattern S/R** | Vùng phanh / tăng tốc | Các vùng hỗ trợ & kháng cự được phát hiện tự động theo mẫu hình nến và cấu trúc nén/bứt phá của Pine Script. |

---

## 2. Khái niệm ICT / Smart Money Concepts (SMC)

| Khái niệm | Ẩn dụ | Giải thích Chuẩn Canonical (2016–2026) |
|:----------|:------|:--------------------------------------|
| **BSL (Buy-Side Liquidity)** | Cụm stop-loss của phe Short | Vùng thanh khoản lệnh Buy Stop nằm **TRÊN các đỉnh** (Swing Highs, Equal Highs EQH, Session Highs). Là đích hút giá tăng (Draw on Liquidity). |
| **SSL (Sell-Side Liquidity)** | Cụm stop-loss của phe Long | Vùng thanh khoản lệnh Sell Stop nằm **DƯỚI các đáy** (Swing Lows, Equal Lows EQL, Session Lows). Là đích hút giá giảm (Draw on Liquidity). |
| **Premium / Discount (PD)** | Mua hàng giá đắt vs giá rẻ | Định vị Dealing Range: Premium (>50% EQ) ưu tiên Bán; Discount (<50% EQ) ưu tiên Mua; 50% là Equilibrium (EQ). |
| **OTE (Optimal Trade Entry)** | Điểm đón vị thế chiết khấu sâu | Vùng thoái lùi Fibonacci (0.618 – **0.705 Sweet Spot** – 0.79) hướng theo sóng đẩy impulse. |
| **FVG (Fair Value Gap)** | Mất cân bằng cung-cầu 3 nến | Khoảng trống giá (BISI cho Tăng / SIBI cho Giảm). Trung điểm 50% là **Consequent Encroachment (CE)** — mốc phản ứng giá quan trọng nhất. |
| **Inversion FVG (IFVG)** | Khoảng trống bị thủng lật cực | FVG bị nến đóng xuyên qua hoàn toàn, lật vai trò (Bullish FVG thủng ➔ Kháng cự; Bearish FVG thủng ➔ Hỗ trợ). |
| **Order Block (OB)** | Khối lệnh gom hàng tổ chức | Cây nến ngược chiều cuối cùng trước nhịp bứt phá. Trung điểm 50% thân nến là **Mean Threshold (MT)** — mốc xác định OB còn hiệu lực hay đã hỏng. |
| **Breaker Block (BB)** | Khối lệnh thất bại sau quét SL | Order Block bị phá vỡ dứt khoát sau khi thị trường đã **quét thanh khoản** (BSL/SSL Sweep). Khối OB đó lật cực tính thành cản đối ứng. |
| **BOS vs CHoCH vs MSS** | Cấp độ phá vỡ cấu trúc | **BOS**: Tiếp diễn xu hướng. **CHoCH**: Chớm gãy đỉnh/đáy sóng hồi. **MSS (Market Structure Shift)**: CHoCH có nến xung lực lớn (Displacement) kèm để lại FVG. |
| **Draw on Liquidity (DOL)** | Nam châm hút giá thuật toán | Bãi thanh khoản (BSL hoặc SSL) hoặc vùng PD Array chưa khai thác mà thuật toán IPDA đang hướng giá tới. |

---

## 3. Khái niệm Khung thời gian & Phiên giao dịch (Timing)

| Khái niệm | Giờ chuẩn | Mô tả chi tiết |
|:----------|:----------|:---------------|
| **FX Sessions** | UTC cố định | 4 phiên chính: Sydney (21:00–06:00), Tokyo (00:00–09:00), London (07:00–16:00), New York (13:00–22:00 UTC). |
| **5 ICT Killzones** | **America/New_York** (DST-aware) | 5 khung giờ vàng: Asia (20:00–00:00), London Open (02:00–05:00), NY AM (08:30–11:00), **NY Lunch (12:00–13:00)**, NY PM (13:30–16:00). |
| **ICT Silver Bullet** | **America/New_York** | Cửa sổ 60 phút săn thanh khoản ICT: 03:00–04:00 (London), 10:00–11:00 (NY AM), 14:00–15:00 (NY PM). |
| **ICT Precision Macros** | **America/New_York** | Cửa sổ 20 phút biến động nhạy cảm cao: 00:50–01:10 (London Early), 02:50–03:10 (London Open), 09:50–10:10 (NY Pre-Open), 13:50–14:10 & 14:50–15:10 (NY PM). |

---

## 4. Lịch Thị Trường & Cơ Chế Ngắt Cuối Tuần (Market Schedule & Weekend Breaks)

Hệ thống phân biệt rõ ràng quy luật hoạt động của từng nhóm tài sản (`lib/forex/market-schedule.ts`):

### 4.1. Phân loại Khung giờ Sàn
- **Forex (24/5):** Mở cửa từ 17:00 Chủ Nhật đến 17:00 Thứ Sáu theo giờ New York (khoảng 04:00/05:00 Thứ Hai đến 04:00/05:00 Thứ Bảy giờ Việt Nam).
- **Vàng & Kim loại quý (Metals 23/5):** Giao dịch trên sàn CME/COMEX. Mở cửa 18:00 Chủ Nhật đến 17:00 Thứ Sáu New York. Có quãng **nghỉ bảo dưỡng kỹ thuật hàng ngày** (Daily Maintenance Break) từ 17:00 đến 18:00 New York (04:00–05:00 hoặc 05:00–06:00 sáng giờ VN).
- **Crypto (24/7/365):** Giao dịch không ngừng nghỉ, không có ngắt cuối tuần và không có ngày lễ.
- **Chỉ số Mỹ (US Indices 23/5):** Giao dịch theo lịch CME Globex, nghỉ giữa ngày 17:00–18:00 New York.

### 4.2. 3 Chế độ Hiển thị Ngắt Cuối Tuần trên Biểu đồ
1. **Historical Separator (Đường chia nến lịch sử):**
   - Vẽ đường phân cách nét đứt tinh tế giữa nến đóng cửa Thứ Sáu và nến mở cửa đầu tuần kế tiếp.
   - Hiển thị badge đo độ chênh lệch Gap (pips) giúp trader đánh giá rủi ro khoảng trống giá sau cuối tuần.
2. **Live Active Halt Projection (Chiếu vùng dừng giao dịch trực tiếp):**
   - Khi thị trường đang đóng cửa vào cuối tuần hoặc quãng nghỉ giữa ngày, biểu đồ tự động chiếu dải bóng mờ từ nến cuối cùng sang sát mép phải màn hình.
   - Đính kèm huy hiệu trạng thái (`Weekend Closed` / `Daily Break`) và đồng hồ đếm ngược chính xác thời gian mở cửa trở lại (theo giờ Việt Nam UTC+7).
3. **Timeframe Adaptation (Tự động thích ứng khung thời gian):**
   - Khung nhỏ M1–H4: Hiển thị đầy đủ để soi chi tiết biến động giá và gap mở phiên.
   - Khung D1: Chỉ hiển thị đường phân cách mỏng để phân chia các tuần giao dịch.
   - Khung W1, MN1 và tài sản Crypto: Tự động ẩn hoàn toàn để không gây nhiễu cấu trúc nến dài hạn.

---

## 5. Quản Trị Rủi Ro & Động Cơ Reset Quỹ Prop Firm (Prop Firm Reset Engine)

Hệ thống tích hợp công cụ kiểm soát vi phạm tài khoản quỹ (`lib/mt5/prop-firm-reset.ts`):
- **Cơ chế Daily Reset:** Mỗi quỹ prop firm có mốc giờ và quy tắc chốt vốn tính drawdown ngày khác nhau:
  - **Goat Funded Trader:** Reset lúc 17:00 EST. Lấy mốc cao hơn giữa Balance và Equity làm điểm chuẩn ngày.
  - **FTMO:** Reset lúc 00:00 CE(S)T (giờ Prague). Lấy số dư đầu ngày trừ đi hạn mức % cố định trên vốn gốc ban đầu.
  - **The 5%ers & E8 Markets:** Reset lúc 00:00 EET (giờ Athens/Server).
- **Phân loại Cảnh báo:**
  - **Soft Pause (Dừng mềm):** Cảnh báo khi mức thua lỗ trong ngày chạm 70–80% hạn mức cho phép. Khuyến nghị đóng lệnh hoặc ngừng giao dịch trong phiên.
  - **Hard Breach (Vi phạm nghiêm trọng):** Cảnh báo tài khoản đã chạm ngưỡng drawdown tối đa, có nguy cơ bị sàn hủy tư cách thi quỹ.
