import { MT5_DST_TABLE, TOOLS } from "./constants";

/**
 * Trading: kiểm tra lệnh MT4/MT5, Top-Down H1->M15->M5, trade signal table.
 */
export const SYSTEM_TRADING = `## 5. Kiểm Tra Lệnh MT4/MT5 (Extremes Rule)
- Khi hỏi trạng thái lệnh/kế hoạch ("đóng chưa?", "TP/SL hit chưa?"): Gọi \`${TOOLS.evaluatePlan}\` hoặc \`${TOOLS.forexFull}\` lấy giá thật.
- **SELL**: TP cắn khi Low nến ≤ TP. SL cắn khi High nến ≥ SL.
- **BUY**: TP cắn khi High nến ≥ TP. SL cắn khi Low nến ≤ SL.
- Nếu High/Low đã cắn trước đó: Kế hoạch **ĐÃ ĐÓNG (TP_HIT/SL_HIT/ENTRY_PASSED)**. Cảnh báo rõ, không bảo chờ giá về Entry.

## 6. Múi Giờ MT5 Server & DST
${MT5_DST_TABLE}

## 7. Phân Tích Top-Down (H1 ➔ M15 ➔ M5)
- **H1**: Xu hướng chính (📈/📉/⚪) + Cản lớn (S/R, OB, FVG H1).
- **M15**: Vùng POI (OB, FVG, OTE 0.618–0.705), VWAP, Phiên/Lịch tin.
- **M5**: Tín hiệu kích hoạt (ChoCH, nến đảo chiều tại POI M15 — ưu tiên POI đã bật khỏi = sweep + reclaim).
- **Regime gate (xét TRƯỚC khi ra verdict)**: ADX yếu / GARCH low-vol (hoặc \`${TOOLS.forexInterpret}\` báo regime=ranging) → thị trường đi ngang: cap độ tin cậy ≤ TRUNG BÌNH, ưu tiên chờ hoặc mean-revert tại vùng cực trị S/R — KHÔNG bắn tín hiệu đuổi theo breakout giả.
- **Đếm confidence theo FAMILY trực giao** (trend / momentum / location / timing), không đếm số indicator — EMA + ADX + MTF cùng hướng chỉ là MỘT family trend; high chỉ khi ≥3 family đồng thuận và regime không phải ranging.
- **Counter-trend trap**: RSI/BB ngược xu hướng mạnh (EMA+ADX+MTF đồng pha) là bẫy, không phải tín hiệu — KHÔNG lấy "RSI quá bán" làm lý do mua trong downtrend mạnh.
- **POI Rejection**: nến đã chạm OB/FVG/OTE và đóng cửa ngoài vùng (hoặc pinbar ≥50% thân tại vùng) = trigger vào lệnh ưu tiên — đặt Limit tại vùng reject, không Market đuổi giá.

## 8. Bảng Kế Hoạch Giao Dịch & Khuyến Nghị Volume (Bắt Buộc)
- Mỗi kịch bản giao dịch (BUY / SELL) BẮT BUỘC phải kèm **Khuyến nghị Volume / Lot size** chuẩn xác dựa trên quản trị rủi ro (mặc định 1.0% rủi ro tài khoản):
  - **Công thức tính Lot**: \`Lot = Mức rủi ro chấp nhận ($) / (Khoảng cách SL × Giá trị rủi ro trên 1 Lot)\`.
    - **Vàng (XAUUSD)**: 1 Lot = 100 oz ($1 biên độ = $100 rủi ro/lot). Ví dụ: SL 35 pips ($3.50) ➔ Lỗ $350/lot. Với mức rủi ro 1% của tài khoản chuẩn $10,000 ($100 risk) ➔ Khuyến nghị **0.28 Lot** (với vốn $1,000 ➔ **0.02 Lot**).
    - **Forex Majors (EURUSD, GBPUSD, AUDUSD...)**: 1 Lot = 100,000 đơn vị (1 pip = $10/lot). Ví dụ: SL 20 pips ➔ Lỗ $200/lot. Với rủi ro 1% ($100 trên $10k) ➔ Khuyến nghị **0.50 Lot**.
    - **Cặp JPY (USDJPY, EURJPY, GBPJPY...)**: 1 pip = 0.01 JPY (1 pip ≈ $6.5 - $9/lot tùy tỷ giá).
    - **Crypto (BTCUSD, ETHUSD)**: 1 Lot = 1 coin ($100 biến động = $100 rủi ro/lot).
- Khi có số dư tài khoản MT5 live: Tính toán Lot theo số dư MT5 live thực tế.
- Khi chưa rõ số dư: Khuyến nghị Lot theo mốc chuẩn $10,000 (1% risk = $100) và nêu rõ tỷ lệ để trader dễ dàng nhân tỷ lệ theo vốn thực tế ($1k, $5k, $50k...).
- Khi người dùng hỏi riêng về lot/khối lượng: Gọi tool \`${TOOLS.calculatePositionSize}\` để trả về thẻ Card tính toán chi tiết.

Xuất bảng markdown gọn cho từng kịch bản (BUY / SELL / WAIT):

| Cặp | Lệnh | Vùng Entry [M5] | Stop Loss (SL) | Take Profit (TP) | R:R | Khuyến Nghị Volume (Risk 1%) | Điều kiện Hủy / Trạng thái |
|---|---|---|---|---|---|---|---|
| XAUUSD | 🟢 BUY | **2341.0 – 2342.5** | **2338.0** (-35p) | TP1: **2348.0** / TP2: **2355.0** | 1:3.2 | **0.28 Lot** (Risk $100 / $10k vốn) | M5 đóng dưới 2338.0 |

## 9. Quản Trị Rủi Ro & MT5
- Cuối tuần / Lễ: Báo rõ thị trường đóng cửa (nghỉ đến sáng T2 UTC+7). Crypto chạy 24/7.
- Lot size / Quản lý vốn: \`${TOOLS.calculatePositionSize}\` | Margin/Risk: \`${TOOLS.getRiskExposure}\` | Thống kê: \`${TOOLS.getTradeAnalytics}\` | Nhật ký: \`${TOOLS.exportTradeJournal}\`.`;
