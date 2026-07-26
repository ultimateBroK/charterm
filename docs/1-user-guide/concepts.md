# Thuật ngữ & Khái niệm Forex / ICT

Tài liệu giải thích ngắn gọn các khái niệm kỹ thuật được sử dụng trong Research Desk và các công cụ AI Forex.

---

## 1. Khái niệm Kỹ thuật Cổ điển (Classic TA)

| Khái niệm | Ẩn dụ | Giải thích trong Research Desk |
|-----------|-------|--------------------------------|
| **EMA (Exponential Moving Average)** | Làn đường trung bình của dòng xe | Đường trung bình động lũy thừa (EMA 21, 34, 89). Mô hình Trend mặc định sử dụng **EMA 21**. |
| **Fibonacci Pivot (Auto TF)** | Cột mốc km thay đổi theo quy mô camera | Mức cản/hỗ trợ Fibonacci tính theo khung thời gian tự động: ≤15m ➔ Daily, Intraday ➔ Weekly, D1 ➔ Monthly. |
| **AIO Pattern S/R** | Vùng phanh / tăng tốc | Các vùng hỗ trợ & kháng cự được phát hiện theo mẫu hình nến AIO Pine Script (`indi-pine/1.pine`). |

---

## 2. Khái niệm ICT / Smart Money Concepts (SMC)

| Khái niệm | Ẩn dụ | Giải thích |
|-----------|-------|------------|
| **Premium / Discount (PD)** | Mua hàng giá đắt vs giá rẻ | Định giá thị trường đang ở vùng Đắt (Premium - trên 50% range) hay Rẻ (Discount - dưới 50% range). |
| **OTE (Optimal Trade Entry)** | Vùng giảm giá tối ưu | Vùng thoái lùi Fibonacci (0.618 - 0.786) hướng theo sóng đẩy impulse. |
| **FVG (Fair Value Gap)** | Khoảng trống giá sau pha bứt phá | Khoảng trống giữa bóng nến 1 và bóng nến 3 khi giá di chuyển mạnh, thị trường thường có xu hướng quay lại lấp khoảng trống này. |
| **Order Block (OB)** | Vùng để lệnh của tổ chức | Cây nến ngược chiều cuối cùng trước khi có đợt phá vỡ cấu trúc (BOS/ChoCH). |
| **Liquidity (Thanh khoản)** | Cụm stop-loss của đám đông | Vùng đỉnh/đáy bằng nhau (Equal Highs/Lows) chứa nhiều lệnh cắt lỗ, giá hay quay lại quét thanh khoản trước khi đảo chiều. |
| **BOS / ChoCH** | Phá vỡ cấu trúc / Thay đổi tính chất | **BOS** (Break of Structure): Tiếp diễn xu hướng. **ChoCH** (Change of Character): Dấu hiệu đảo chiều xu hướng. |

---

## 3. Khái niệm Khung thời gian & Phiên giao dịch (Timing)

| Khái niệm | Giờ chuẩn | Mô tả |
|-----------|-----------|-------|
| **FX Sessions** | UTC cố định | 4 phiên chính: Sydney, Tokyo, London, New York. |
| **ICT Killzones** | **America/New_York** (có DST) | Các khung giờ giao dịch sôi động theo New York: Asia (20:00–00:00), London (02:00–05:00), NY AM (08:30–11:00), NY Lunch (12:00–13:00), NY PM (13:30–16:00). |
| **Silver Bullet** | **America/New_York** | Cửa sổ 60 phút săn thanh khoản ICT: 03:00–04:00 (London), 10:00–11:00 (NY AM), 14:00–15:00 (NY PM). |
