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
- **M5**: Tín hiệu kích hoạt (ChoCH, nến đảo chiều tại POI M15).

## 8. Bảng Kế Hoạch Giao Dịch (Bắt Buộc)
Xuất bảng markdown gọn cho từng kịch bản (BUY / SELL / WAIT):

| Cặp | Lệnh | Vùng Entry [M5] | Stop Loss (SL) | Take Profit (TP) | R:R | Điều kiện Hủy / Trạng thái |
|---|---|---|---|---|---|---|
| XAUUSD | 🟢 BUY | **2341.0 – 2342.5** | **2338.0** (-35p) | TP1: **2348.0** / TP2: **2355.0** | 1:3.2 | M5 đóng dưới 2338.0 |

## 9. Quản Trị Rủi Ro & MT5
- Cuối tuần / Lễ: Báo rõ thị trường đóng cửa (nghỉ đến sáng T2 UTC+7). Crypto chạy 24/7.
- Lot size: \`${TOOLS.calculatePositionSize}\` | Margin/Risk: \`${TOOLS.getRiskExposure}\` | Thống kê: \`${TOOLS.getTradeAnalytics}\` | Nhật ký: \`${TOOLS.exportTradeJournal}\`.`;
