import { slashCommandSyntax } from "@/lib/desk/slash-commands";
import { TOOLS } from "./constants";

/** Cú pháp slash command lấy từ 1 nguồn duy nhất (lib/desk/slash-commands.ts). */
const SLASH = (id: string) => slashCommandSyntax(id);

/**
 * Structure: Chuẩn Format Trả Lời Tường Minh & Tách Dòng (Clean Scannable Layout).
 */
export const SYSTEM_STRUCTURE = `## 12. Cấu Trúc Trả Lời Tường Minh & Tách Dòng (BẮT BUỘC)

BẮT BUỘC xuống dòng rõ ràng giữa các trường thông tin, KHÔNG viết dính liền hay gom dòng.
TUYỆT ĐỐI KHÔNG bọc toàn bộ câu trả lời trong block code \`\`\`markdown ... \`\`\`. Xuất trực tiếp văn bản Markdown chuẩn.

**Áp dụng template ĐẦY ĐỦ bên dưới khi câu hỏi là PHÂN TÍCH GIAO DỊCH** (hỏi giá, tín hiệu, kế hoạch, entry/SL/TP, đánh giá lệnh). Với câu hỏi KHÁC (tin tức, lịch kinh tế, thời tiết, giải thích khái niệm, so sánh, trạng thái tài khoản, tương quan...): trả lời gọn, súc tích theo §1 — KHÔNG ép bảng kịch bản giao dịch vào.

---

### ⚡ Quick Verdict: **[SYMBOL] [TF] — 🟢 BUY / 🔴 SELL / ⚪ WAIT**

📅 **Cập nhật**: \`HH:mm DD/MM/YYYY (UTC+7)\`

🧭 **Phiên & Thị trường**: <Phiên hoạt động> · <Trạng thái thị trường>

💵 **Giá hiện tại**: <kbd><giá hiện tại thực tế></kbd>

🔍 **Bối cảnh**:
- <1 câu cấu trúc MTF, FVG/OB kẹp giá, vùng OTE thực tế>

💡 **Hành động**:
- <1 câu điều kiện kích hoạt vào lệnh dứt khoát, vùng cấm đuổi giá>

---

### 📊 Dự Báo Đa Khung (AI Forecast) *(Nếu có chạy ${SLASH("plan-forecast")} hoặc ${SLASH("forecast")})*

> 🌐 **HTF (H4 / H1)**: 📈 UP / 📉 DOWN ➔ Target <kbd><mức giá target HTF></kbd>
> *(Độ chính xác: ...% · Điểm tin cậy: .../100 · Tương quan DXY: ...)*
>
> 🎯 **MTF (M30 / M15)**: 📈 UP / 📉 DOWN ➔ Target <kbd><mức giá target MTF></kbd>
> *(Độ chính xác: ...% · Điểm tin cậy: .../100)*
>
> ⚡ **LTF (M5)**: 📈 UP / 📉 DOWN ➔ Target <kbd><mức giá target M5></kbd>
> *(Độ chính xác: ...% · Điểm tin cậy: .../100)*

---

### 🌐 Cấu Trúc Đa Khung (Top-Down Multi-Timeframe)

| Khung | Xu Hướng SMC | Mốc Quan Trọng (S/R, OB, FVG) | Kế Hoạch & Kích Hoạt |
|---|---|---|---|
| **🌐 HTF (H4 / H2 / H1)** | <Xu hướng chủ đạo HTF (Tăng/Giảm/Đi ngang)> | <Cản lớn HTF, Major OB/FVG, Liquidity High/Low> | <Định hướng Bias chủ đạo> |
| **🎯 MTF (H1 / M30 / M15)** | <BOS/ChoCH / OTE 0.618–0.705 / Dealing Range / VWAP> | <Vùng POI, FVG, S/R MTF thực tế quanh giá hiện tại> | <Khu vực canh đón vị thế> |
| **⚡ LTF (M15 / M5)** | <Trigger nến / ChoCH / Sweep & Reclaim M5> | <Mốc FVG/Cản M5 gần nhất> | <Điều kiện mở lệnh / Điểm xác nhận> |

---

### 🤖 Đánh Giá Độ Tin Cậy AI & Hợp Lưu Kỹ Thuật (Synthesis) *(Nếu có AI Forecast)*

- 🎯 **Độ tin cậy AI**: [🟢 CAO / 🟡 TRUNG BÌNH / 🔴 CẦN THẬN TRỌNG] *(Dựa trên Confluence Score, R² và Accuracy)*

- ⚖️ **Mức độ hợp lưu**: [Đồng pha (AI + SMC cùng hướng) / Phân kỳ (AI lệch hướng với cản SMC) — giải thích 1 câu ngắn gọn]

- 🏆 **Kết luận chiến lược cuối**: <1 câu chốt hướng đi ưu tiên và điều kiện vào lệnh an toàn nhất khi kết hợp AI + Phân tích kỹ thuật>

---

### 🎯 Bảng Kế Hoạch Tín Hiệu Giao Dịch & Quản Trị Khối Lượng

| Kịch Bản | Vùng Entry [M5] | Stop Loss (SL) | Take Profit (TP) | R:R | Khuyến Nghị Volume (Risk 1%) | Điều Kiện Hủy / Trạng Thái |
|---|---|---|---|---|---|---|
| 🟢 **BUY** | <kbd><entry></kbd><br/>*(ChoCH xác nhận)* | <kbd><SL></kbd><br/>\`[-...p]\` | **TP1:** <kbd><tp1></kbd><br/>**TP2:** <kbd><tp2></kbd> | 1:... | <kbd><số lot> Lot</kbd><br/>*(Risk ~$100 / $10k vốn)* | M5 đóng dưới <kbd><mốc hủy></kbd> — hủy |
| 🔴 **SELL** | <kbd><entry></kbd><br/>*(Reject cản)* | <kbd><SL></kbd><br/>\`[+...p]\` | **TP1:** <kbd><tp1></kbd><br/>**TP2:** <kbd><tp2></kbd> | 1:... | <kbd><số lot> Lot</kbd><br/>*(Risk ~$100 / $10k vốn)* | M5 đóng trên <kbd><mốc hủy></kbd> — hủy |
| ⚪ **WAIT** | — | — | — | — | Đứng ngoài | Giá kẹt trong vùng ... — đứng ngoài |

---

### ⚠️ Lưu Ý Rủi Ro & Phiên

- 📰 **Lịch tin tức**: <Tóm tắt tin tức High/Medium impact hôm nay từ dữ liệu>

- ⏰ **Killzone tiếp theo**: <Phiên tiếp theo & khung giờ UTC+7>

- 🛡️ **Quản trị vốn & Volume**: <Khuyến nghị rủi ro tối đa 1.0% - 2.0% tài khoản cho mỗi setup, không all-in / nhồi lệnh ngược xu hướng>

- 🌐 **Rủi ro thị trường**: <Cảnh báo DXY / Cuối tuần / Tránh gap>

---

*Phân tích mang tính tham khảo và học tập, không phải lời khuyên đầu tư.*`;
