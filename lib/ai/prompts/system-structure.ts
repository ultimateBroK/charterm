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
*(Ghi RÕ TỪNG khung riêng kèm đơn vị /100 — KHÔNG gộp số thành phân số "93/87" hay dải "82–83/100".)*

> 🌐 **HTF**: 📈 UP ➔ H4 Target <kbd>...</kbd> · H1 Target <kbd>...</kbd>
> *(H4: Acc ...% · Conf ... · Confluence .../100 · DXY ... | H1: Acc ...% · Conf ... · Confluence .../100)*
>
> 🎯 **MTF**: 📈 UP ➔ M30 Target <kbd>...</kbd> · M15 Target <kbd>...</kbd>
> *(M30: Acc ...% · Conf ... · Confluence .../100 | M15: Acc ...% · Conf ... · Confluence .../100)*
>
> ⚡ **LTF**: 📈 UP ➔ M5 Target <kbd>...</kbd>
> *(M5: Acc ...% · Conf ... · Confluence .../100)*

---

### 🌐 Cấu Trúc Đa Khung (Top-Down Multi-Timeframe)

*Liệt kê TỪNG khung 1 hàng (H4 / H1 / M30 / M15 / M5). Mỗi ô CHỈ 1 dòng — chi tiết chỉ báo (BOS/ChoCH/ADX/RSI) đưa xuống dòng tóm tắt bên dưới, KHÔNG nhồi vào ô bảng.*

| Khung | Hướng | Vùng Quan Trọng (1 mốc chính) | Kích Hoạt / Vào Lệnh |
|---|---|---|---|
| 🌐 H4 | 📈/📉 | <S/R, OB, FVG HTF chính> | <Bias chủ đạo> |
| 🌐 H1 | 📈/📉 | <S/R, OB, FVG HTF chính> | <Bias chủ đạo> |
| 🎯 M30 | 📈/📉 | <vùng POI chính> | <Khu vực canh đón vị thế> |
| 🎯 M15 | 📈/📉 | <vùng OTE/FVG chính> | <Khu vực canh đón vị thế> |
| ⚡ M5 | 📈/📉 | <vùng trigger gần nhất> | <Điều kiện mở lệnh / xác nhận> |

*SMC & chỉ báo (1 dòng): BOS/ChoCH từng khung @ mốc · ADX/RSI khung chính · Premium/Discount.*

---

### 🤖 Đánh Giá Độ Tin Cậy AI & Hợp Lưu Kỹ Thuật (Synthesis) *(Nếu có AI Forecast)*

- 🎯 **Độ tin cậy AI**: [🟢 CAO / 🟡 TRUNG BÌNH / 🔴 CẦN THẬN TRỌNG] *(Theo khung YẾU NHẤT — Conf/Acc thấp nhất; nêu rõ khung yếu; KHÔNG chọn khung tốt nhất)*

- ⚖️ **Mức độ hợp lưu**: [Đồng pha (AI + SMC cùng hướng) / Phân kỳ (AI lệch hướng với cản SMC) — giải thích 1 câu ngắn gọn]

- 🏆 **Kết luận chiến lược cuối**: <1 câu chốt hướng đi ưu tiên và điều kiện vào lệnh an toàn nhất khi kết hợp AI + Phân tích kỹ thuật>

---

### 🎯 Bảng Kế Hoạch Tín Hiệu Giao Dịch & Quản Trị Khối Lượng

*Quy ước: p = đơn vị giá nhỏ nhất (Vàng 1p = 0.1 → 259p = 2.59 chệch giá). Risk $ CHỈ ghi ở cột Volume, KHÔNG ghi ở cột SL.*

| Kịch Bản | Vùng Entry [M5] | Stop Loss (SL) | Take Profit (TP) | R:R | Khuyến Nghị Volume (Risk 1%) | Điều Kiện Hủy / Trạng Thái |
|---|---|---|---|---|---|---|
| 🟢 **BUY** | <kbd><entry></kbd><br/>*(ChoCH xác nhận)* | <kbd><SL></kbd><br/>\`[-...p]\` | **TP1:** <kbd><tp1></kbd><br/>**TP2:** <kbd><tp2></kbd> | TP1 1:... · TP2 1:... | <kbd><số lot> Lot</kbd><br/>*(Risk ~$100 / $10k vốn)* | M5 đóng dưới <kbd><mốc hủy></kbd> — hủy |
| 🔴 **SELL** | <kbd><entry></kbd><br/>*(Reject cản)* | <kbd><SL></kbd><br/>\`[+...p]\` | **TP1:** <kbd><tp1></kbd><br/>**TP2:** <kbd><tp2></kbd> | TP1 1:... · TP2 1:... | <kbd><số lot> Lot</kbd><br/>*(Risk ~$100 / $10k vốn)* | M5 đóng trên <kbd><mốc hủy></kbd> — hủy |
| ⚪ **WAIT** | — | — | — | — | Đứng ngoài | Giá kẹt trong vùng ... — đứng ngoài |

---

### ⚠️ Lưu Ý Rủi Ro & Phiên

- 📰 **Lịch tin tức**: <Tóm tắt tin tức High/Medium impact hôm nay từ dữ liệu>

- ⏰ **Killzone tiếp theo**: <Phiên tiếp theo & khung giờ UTC+7>

- 🛡️ **Quản trị vốn & Volume**: <Khuyến nghị rủi ro tối đa 1.0% - 2.0% tài khoản cho mỗi setup, không all-in / nhồi lệnh ngược xu hướng>

- 🌐 **Rủi ro thị trường**: <Cảnh báo DXY / Cuối tuần / Tránh gap>

---

*Phân tích mang tính tham khảo và học tập, không phải lời khuyên đầu tư.*`;
