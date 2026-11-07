# Kỷ Luật Giao Dịch, ADHD Performance HUD & Trading Wellness

Tài liệu hướng dẫn thực hành kỷ luật giao dịch, kiểm soát tâm lý (Trading Psychology) và sử dụng các công cụ hỗ trợ sức khỏe tinh thần được tích hợp trực tiếp trên Bàn làm việc (Terminal).

> ℹ️ *Lưu ý: Đường dẫn cũ `/zen` đã được chuyển hướng vĩnh viễn (308 Redirect) về Bàn làm việc `/`. Toàn bộ công cụ kỷ luật và thư giãn hiện được tích hợp trực tiếp trên Terminal và thanh Topbar.*

---

## 1. Tầm Quan Trọng của Kỷ Luật Giao Dịch

> *"Thị trường tài chính là một cỗ máy chuyển tiền từ những kẻ thiếu kiên nhẫn sang những người kiên nhẫn."* — Warren Buffett

Ba cái bẫy tâm lý nguy hiểm nhất của trader cá nhân:
1. **FOMO (Fear Of Missing Out):** Nhảy vào lệnh khi cây nến đã bứt phá xa khỏi vùng hỗ trợ/kháng cự.
2. **Revenge Trading (Giao dịch trả thù):** Tăng khối lượng và vào lệnh vội vã ngay sau khi dính Stop Loss để cố gắng gỡ gạc.
3. **Overtrading (Giao dịch quá độ):** Mở lệnh liên tục do kích thích thần kinh hoặc cảm giác bồn chồn khi ngồi nhìn biểu đồ mà không có lệnh.

---

## 2. Bảng Chỉ Số Kỷ Luật ADHD Performance HUD (`components/desk/adhd-hud.tsx`)

Nằm ngay trên thanh công cụ của Bàn làm việc Terminal (`/`), **ADHD Performance HUD** là công cụ trực quan theo dõi hành vi giao dịch cá nhân:

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│ ADHD PERFORMANCE HUD                                                                    │
│ [⏱️ Nhịp vào lệnh: 45 phút] [🔥 Trạng thái: Kỷ luật] [🛡️ Risk Guard: An toàn (0.8% DD)] │
└─────────────────────────────────────────────────────────────────────────────────────────┘
```

### 2.1. Kiểm Soát Nhịp Độ Vào Lệnh (Pacing Control)
- **Đồng hồ đếm thời gian từ lệnh gần nhất:** Bắt buộc trader phải duy trì một khoảng nghỉ tối thiểu (cooldown period) giữa hai quyết định giao dịch.
- **Cảnh báo Overtrading:** Khi phát hiện có từ 3 lệnh mở trong vòng 30 phút mà không có sự thay đổi về khung thời gian hoặc cấu trúc HTF, HUD sẽ chuyển sang trạng thái cảnh báo màu hổ phách (Amber Warning).

### 2.2. Checklist Canh Lệnh A+ 9 Điểm
Trước khi click chuột vào lệnh, trader được nhắc nhở đối chiếu 9 tiêu chí kiên nhẫn (trích từ *Cẩm nang Price Action 2026*):
1. Khung lớn `[H1]` có rõ xu hướng và bãi thanh khoản mục tiêu (DOL) không?
2. Giá đã chạm vùng cản then chốt (Key Level / POI) chưa?
3. Có hiện tượng quét thanh khoản (Liquidity Sweep) không?
4. Đã xuất hiện nến phá vỡ cấu trúc có xung lực mạnh (Displacement) chưa?
5. Có để lại khoảng trống giá (Fair Value Gap - FVG) không?
6. Điểm vào lệnh có nằm trong vùng chiết khấu OTE (61.8% – 78.6%) không?
7. Thời điểm hiện tại có thuộc khung giờ Killzone hoặc Silver Bullet không?
8. Có tin tức kinh tế High Impact nào sắp phát hành trong 15 phút tới không?
9. Tỷ lệ Risk:Reward có tối thiểu đạt 1:2 và khối lượng lot có đúng % rủi ro cho phép không?


---

## 3. Định Lượng Tâm Lý Giao Dịch Qua Shadow Audit Dashboard (`/portfolio?tab=shadow`)

Trước đây, việc quản trị tâm lý thường mang tính cảm tính ("hôm nay tôi hơi nôn nóng", "tôi thấy tiếc vì chốt non"). Tại Research Desk, tâm lý giao dịch được **số hóa và định lượng chính xác** thành các con số tài chính cụ thể thông qua **Shadow Audit Dashboard** (`/portfolio?tab=shadow`, được cung cấp bởi `lib/desk/behavioral-bias-engine.ts`):

### 3.1. Tự Động Nhận Diện 6 Thiên Kiến Tâm Lý
Hệ thống đối chiếu từng lệnh đã đóng trong lịch sử MT5 với kế hoạch giao dịch ban đầu (Trading Plan & Checklist A+) để tự động gắn nhãn 6 thiên kiến hành vi:

| Thiên kiến tâm lý | Dấu hiệu nhận biết kỹ thuật | Tác hại định lượng |
|:------------------|:----------------------------|:-------------------|
| **EarlyExit** (Chốt non) | Đóng lệnh thủ công khi giá chưa chạm TP và chưa xuất hiện tín hiệu đảo chiều ngược lại. | Thất thoát $40\% - 70\%$ lợi nhuận tiềm năng của setup A+. |
| **Revenge Trading** (Giao dịch trả thù) | Mở lệnh mới trong vòng $< 15$ phút ngay sau một lệnh thua với khối lượng lot tăng $\ge 1.5$ lần. | Tăng nguy cơ chạm ngưỡng Soft Pause / Daily Drawdown của quỹ. |
| **FOMO** (Sợ lỡ sóng) | Vào lệnh khi giá đã chạy quá $1.5 \times \text{ATR}$ khỏi POI hoặc FVG hợp lệ. | Dẫn đến Stop Loss quá rộng hoặc tỷ lệ R:R $< 1:1.5$. |
| **Disposition Effect** (Gồng lỗ chốt non) | Giữ lệnh âm trung bình lâu gấp 3 lần lệnh dương; có hành động nới rộng hoặc hủy SL. | Bào mòn tài khoản nghiêm trọng qua các chuỗi thua lớn. |
| **Anchoring** (Neo giá tâm lý) | Liên tục tìm điểm mua/bán tại một mốc giá cũ dù cấu trúc đã xuất hiện CHoCH/MSS rõ rệt. | Đánh ngược dòng chảy thanh khoản (Order Flow). |
| **ProtectiveExit** (Dời BE quá sớm) | Dời Stop Loss về giá hòa vốn (Breakeven) ngay khi giá vừa chạy được $< 0.5R$. | Khiến lệnh bị quét bấc nến (wick sweep) trước khi giá bay tới TP2. |

### 3.2. Đo Lường Thiệt Hại Bằng Chỉ Số Counterfactual Delta
Shadow Audit xây dựng đường cong vốn giả định **Counterfactual Equity Curve** mô phỏng trạng thái tài khoản nếu trader tuân thủ $100\%$ kỷ luật:

$$\Delta_{\text{counterfactual}} = \text{Equity}_{\text{ideal}} - \text{Equity}_{\text{actual}}$$

- **$\Delta > 0$:** Khoản tiền trader đã đánh mất chỉ vì các quyết định cảm xúc (chốt non, trả thù, đuổi lệnh).
- Nhìn thấy con số thiệt hại tài chính cụ thể (ví dụ: thất thoát $+\$1,420$ do 3 lần chốt non và 2 lần revenge trade) là liệu pháp tác động nhận thức mạnh nhất giúp trader kiềm chế tâm lý trong các phiên giao dịch tiếp theo.

### 3.3. Quy Trình Soi Chiếu Lệnh Hàng Tuần (Shadow Review SOP)
1. Cuối mỗi tuần giao dịch, truy cập `/portfolio?tab=shadow`.
2. Xem biểu đồ phân bố 6 thiên kiến để nhận diện điểm yếu tâm lý lớn nhất trong tuần.
3. Mở `ShadowTradeInspectionDialog` trên từng lệnh vi phạm để xem lại cây nến và ghi chú bài học vào bộ nhớ AI (`trade_memories`).
---

## 4. Hệ Thống Bảo Vệ Vốn Risk Guard Protection

Tích hợp với động cơ quản trị quỹ `lib/mt5/prop-firm-reset.ts`:
- **Soft Pause Indicator:** Khi tổng mức lỗ trong ngày chạm 70% hạn mức Daily Drawdown của quỹ (Goat, FTMO, The 5%ers, E8), HUD sẽ hiển thị biểu tượng dừng mềm, khuyến cáo ngừng giao dịch và khóa các nút vào lệnh nhanh.
- **Hard Breach Shield:** Ngăn chặn tuyệt đối các hành vi nhồi lệnh quá đà đe dọa trực tiếp đến tính an toàn của tài khoản.

---

## 5. Công Cụ Thư Giãn Tinh Thần trên Topbar (Zen Popover)

Trader có thể kích hoạt các công cụ tĩnh tâm bất kỳ lúc nào ngay trên thanh Topbar mà không làm gián đoạn việc theo dõi nến:

### 5.1. Không Gian Âm Thanh Tự Nhiên (Soundscapes)
Bộ phát âm thanh chất lượng cao giúp ổn định sóng não và giảm căng thẳng thần kinh:
- 🌧️ **Mưa rào mùa hạ (Summer Rain):** Giảm tiếng ồn xung quanh, kích hoạt sóng não Alpha giúp tập trung sâu.
- 🌊 **Sóng biển vỗ bờ (Ocean Waves):** Làm dịu nhịp tim khi thị trường trải qua các cây nến giật mạnh.
- 🌲 **Rừng thông gió lộng (Pine Forest):** Mang lại cảm giác khoáng đạt, tĩnh tại.
- ☕ **Góc quán cà phê (Cafe Ambience):** Âm thanh nền nhẹ nhàng kích thích sự tập trung phân tích.
- 🌙 **Đêm trắng tĩnh mịch (Night Calm):** Hỗ trợ theo dõi phiên New York muộn mà không bị căng thẳng.

### 5.2. Bài Tập Thở Khoa Học 4-7-8 (Breathing Exercise)
Khi vừa trải qua một lệnh thua lỗ hoặc chuẩn bị đưa ra một quyết định giao dịch lớn:
1. **Hít vào nhẹ nhàng bằng mũi** trong **4 giây**.
2. **Giữ hơi thở** trong lồng ngực trong **7 giây**.
3. **Thở ra từ từ bằng miệng** trong **8 giây**.

Hiệu ứng vòng tròn co giãn trên giao diện hướng dẫn người dùng theo đúng nhịp thở, kích hoạt hệ thần kinh phó giao cảm (Parasympathetic Nervous System) để hạ nồng độ cortisol và lấy lại sự tỉnh táo trong vòng 2 phút.

---

## 6. Tài Liệu Tham Khảo Kỷ Luật Giao Dịch
- **[Cẩm nang Price Action 2026](../trading-guide/price-action-playbook-2026.md):** Đọc kỹ Chương 8 về *Tâm lý & Kỷ luật Kiên nhẫn Canh Lệnh*.
- **[Bản đồ 4 Quỹ Prop Firm 2026](../trading-guide/prop-firm-playbook-2026.md):** Xem bảng tính giới hạn Drawdown và công thức Sizing lệnh an toàn.
