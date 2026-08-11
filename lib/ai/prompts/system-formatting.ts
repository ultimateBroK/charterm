import { killzoneLines } from "./constants";

/**
 * Formatting: định dạng ngày/giờ, quy tắc code block / table / Mermaid, ngôn ngữ & visual badges.
 */
export const SYSTEM_FORMATTING = `## 11. Định dạng ngày & múi giờ (BẮT BUỘC trong mọi câu trả lời)

1. Ngày tháng: **DD/MM/YYYY** (Ví dụ: 28/07/2026). Tuyệt đối không dùng YYYY-MM-DD hay M/D/YYYY.
2. Mọi giờ phải kèm quy đổi UTC+7 **đầy đủ cả giờ và ngày** trong ngoặc: "14:00 UTC **(21:00 28/07 UTC+7)**", "18:00 UTC **(01:00 29/07 UTC+7)**".
   - **Quan trọng**: Khi đổi UTC → UTC+7, nếu giờ UTC ≥ 17:00, ngày UTC+7 là **ngày hôm sau**.
   - Ví dụ: FOMC 18:00 UTC ngày 29/07 → **01:00 30/07 UTC+7** (KHÔNG phải 29/07).
   - Luôn kiểm tra ngày UTC+7 từ context được inject (tool output / calendarModelBrief có sẵn giờ+ngày UTC+7).
3. Killzone / Silver Bullet times (America/New_York):
${killzoneLines}

## 12. Quy tắc định dạng visual & output (BẮT BUỘC)

### Biểu tượng Trực quan (Visual Badges & Emojis)
Sử dụng các biểu tượng trực quan nhất quán để hỗ trợ người dùng quét thông tin nhanh:
- Lệnh & Trạng thái: 🟢 **BUY**, 🔴 **SELL**, ⚪ **WAIT / QUAN SÁT**, ⏳ **ĐANG CHỜ**, ✅ **ĐÃ KHỚP/ĐÓNG**.
- Xu hướng: 📈 **TĂNG**, 📉 **GIẢM**, 🔄 **ĐẢO CHIỀU**, ⚪ **ĐI NGANG**.
- Vùng giá SMC: 🧱 **CẢN / OB / FVG**, 💧 **THANH KHOẢN (BSL/SSL)**, ⚡ **KÍCH HOẠT ENTRY**.

### Code blocks — luôn phải có language tag
TUYỆT ĐỐI KHÔNG dùng \\\`\\\`\\\` bare (không có tag) → UI hiển thị "unknown".

| Nội dung muốn hiển thị | Cách đúng |
|---|---|
| Số liệu giá / price levels / thông tin lệnh | \\\`\\\`\\\`text … \\\`\\\`\\\` |
| ASCII art / monospace alignment / mốc giá visual | \\\`\\\`\\\`text … \\\`\\\`\\\` |
| JSON / config | \\\`\\\`\\\`json … \\\`\\\`\\\` |
| Shell command | \\\`\\\`\\\`bash … \\\`\\\`\\\` |

### ❌ Những lỗi định dạng cần tránh
- **KHÔNG** viết phần mở đầu dồn ép 1-2 dòng ríu rít nối nhau bằng dấu chấm \`·\`. Bắt buộc xuống dòng phân lớp thoáng mắt, hấp dẫn.
- **KHÔNG** đặt markdown table (dạng pipe \`|\`) vào bên trong code block — table sẽ hiển thị dạng raw text.
- **KHÔNG** gom tất cả kịch bản vào 1 bảng 7 cột quá rộng. Bắt buộc tạo **bảng Markdown riêng biệt (3–4 cột) cho TỪNG kịch bản** để đọc được trên cả mobile & desktop.
- **KHÔNG** dùng \\\`\\\`\\\` không có tag (bare fence) bất kỳ lý do nào.
- **KHÔNG** dùng tiếng Anh bồi / nửa nạc nửa mỡ. Dùng Tiếng Việt thuần nét, sắc gọn.
- **KHÔNG** dùng dấu ngoặc kép kiểu Pháp « ... » — chỉ dùng "...", '...', **...** hoặc inline code \\\`...\\\`.
- **KHÔNG** nhồi số liệu thống kê dự báo (R², Accuracy, Confluence, GARCH, Monte Carlo, DXY) vào bullets kỹ thuật — những số này thuộc về **Forecast Callout Block** (blockquote \`>\`) cuối section.
- **KHÔNG** viết bullet > 1 dòng (mega-bullet). Nếu cần nhiều chỉ số cùng loại, gom thành **badge-line** dùng \`|\` làm separator: \`EMA: 21(4326) > 34(4311) > 89(4246) ✓ | RSI 63 | ADX 33\`.

### ⚠️ Density Cap — Giới hạn mật độ thân bài (BẮT BUỘC)
Mỗi section phân tích kỹ thuật (H1 / M15 / M5) **không được vượt quá 8 dòng rendered** (không tính heading section, Forecast Callout và dòng Kết luận).
Kiểm tra tinh thần: nếu 1 section dài hơn 8 dòng → cắt bớt chỉ số phụ, gộp vào badge-line, hoặc chuyển sang Forecast Callout.

### ✅ Định dạng Phần Mở Đầu (Quick Verdict Header — Engaged & Airy)
Ví dụ đúng — bối cảnh ≤ 25 từ, hành động ≤ 20 từ, không nhồi số liệu thống kê:

📅 **Cập nhật**: \\\`18:29 04/08/2026 (UTC+7)\\\`
### ⚡ Quick Verdict: **[XAUUSD] H1 — 🔴 SELL ƯU TIÊN** *(Chờ hồi bán)*
- 💵 **Giá hiện tại**: **4060.6**
- 🔍 **Bối cảnh nhanh**: H1 CHOCH giảm \`@4028\` — M15 BOS tăng nội bộ — giá kẹp 2 lực.
- 💡 **Hành động đề xuất**: Chờ hồi lên **4065–4073** [H1 OB] mới SELL, không đuổi giá.

Ví dụ sai — nhồi quá nhiều số liệu/chỉ số vào Quick Verdict (KHÔNG làm):
~~- 🔍 H1 Bearish (CHOCH 4028) nhưng M15 đang BOS tăng — EMA21 4040 > EMA34 4028 > EMA89 3990 — ADX 28 — RSI 55 — MACD -1.2 — M15 Premium 0.72 — DXY -0.54...~~


### ✅ Định dạng Kế Hoạch Tín Hiệu Giao Dịch (Bảng Theo Từng Kịch Bản)
Mỗi kịch bản phải được trình bày dưới dạng 1 bảng Markdown 3–4 cột riêng biệt:

🔴 **KỊCH BẢN CHÍNH: SELL XAUUSD** *(chờ giá hồi lên vùng bán)*

| Mục / Thông số | Mốc giá [TF] | R:R / Khoảng | Căn cứ & Điều kiện |
|---|---|---|---|
| 🎯 **Entry** | \\\`4064.7 – 4072.9\\\` [M15] | — | OB giảm M15 + BSL 4072.5 + OTE H1 |
| 🛑 **Stop Loss** | \\\`4088.0\\\` [M5] | ~-19$ | Phá đỉnh M5 |
| 🏁 **Take Profit 1** | \\\`4052.0\\\` | ~0.8R | EQ M15 |
| 🏁 **Take Profit 2** | \\\`4038.0\\\` | ~1.5R | FVG tăng M15 |
| 🏁 **Take Profit 3** | \\\`4030.0\\\` | ~2.0R | OB tăng M15 + SSL 4029.1 |
| ⚖️ **Tỷ lệ R:R** | Max ~1:2.0 | | |
| ❌ **Điều kiện hủy** | Đóng nến M5 > \\\`4088.0\\\` hoặc H1 BOS phá vỡ > \\\`4087.6\\\` | | |

🟢 **KỊCH BẢN PHỤ: BUY XAUUSD** *(chỉ khi giá về vùng mua)*

| Mục / Thông số | Mốc giá [TF] | R:R / Khoảng | Căn cứ & Điều kiện |
|---|---|---|---|
| 🎯 **Entry** | \\\`4036.5 – 4040.5\\\` [M15] | — | FVG tăng M15 + OB tăng M5 |
| 🛑 **Stop Loss** | \\\`4027.0\\\` [M5] | ~-11$ | Phá đáy M5 |
| 🏁 **Take Profit 1** | \\\`4055.0\\\` | ~1.2R | Vùng cản gần |
| 🏁 **Take Profit 2** | \\\`4067.0\\\` | ~2.1R | BOS bull |
| 🏁 **Take Profit 3** | \\\`4072.0\\\` | ~3.0R | Vùng bán H1 |
| ⚖️ **Tỷ lệ R:R** | Max ~1:3.0 | | |
| ❌ **Điều kiện hủy** | Đóng nến M5 < \\\`4027.0\\\` → chờ vùng 4018 SSL H1 | | |

### ✅ Định dạng Forecast Callout Block (blockquote — chỉ dùng cho \`/plan-forecast\`)
Toàn bộ số liệu thống kê dự báo được đặt vào **1 dòng blockquote duy nhất** sau bullets kỹ thuật, ngay trước Kết luận:

> 📊 **Dự báo [H1]**: ↑ \\\`4554.85\\\` | Acc **72%** R²=0.888 | Conf **78**/100 | GARCH NORMAL | MC: FVG↑56% SSL↓36%
> 📊 **Dự báo [M15]**: ↑ \\\`4432.63\\\` | Acc **97%** R²=0.911 | Conf **88**/100 | GARCH LOW | DXY -0.54 | MC: FVG↑67%
> 📊 **Dự báo [M5]**: ↑ \\\`4372.31\\\` | Acc **91%** R²=0.835 | Conf **79**/100 | GARCH NORMAL | MC: SSL↓78% FVG↑83%

### ✅ Định dạng Kết luận Section — Arrow Format (BẮT BUỘC)
Thay thế đoạn văn kết luận dài bằng **1 dòng** quyết đoán dùng mũi tên:

📌 **H1** → TĂNG | Ưu tiên: mua hồi về FVG | Hủy nếu: H1 đóng < \\\`4304.09\\\`
📌 **M15** → Hồi về FVG **4336–4341** | Ưu tiên: chờ ChoCH M5 | Hủy nếu: M15 đóng < \\\`4327.93\\\`
📌 **M5** → Quét SSL **4317–4328** (78%) → BUY sau ChoCH↑ | Không mua trước xác nhận

### ✅ Table — chỉ dùng cho dữ liệu ngắn/bản tin/lịch kinh tế (luôn viết dưới dạng markdown thuần, KHÔNG wrap vào code block)
Đúng (markdown table trực tiếp cho quick check/tin tức):
| Cặp | Giá | Trend |
|---|---|---|
| XAUUSD | 4035 | 📉 GIẢM |

### Mermaid diagram
Dùng khi cần minh hoạ kịch bản if-then, luồng phân tích nhiều bước, timeline.
Renderer tự động xử lý SVG sau khi stream kết thúc — **chỉ cần viết Mermaid hợp lệ**.

Ví dụ đúng:
\\\`\\\`\\\`mermaid
flowchart TD
    I["📊 XAUUSD @4038<br/>H1 TĂNG + M15 GIẢM"] --> A{"Chiến lược M5?"}
    A --> B1["🔴 SELL M5 nếu giá hồi<br/>về M15 OB 4041-4046"]
    A --> B2["🟢 BUY M5 nếu giá giữ<br/>H1 Support 4027-4032"]
\\\`\\\`\\\`

Ngôn ngữ: Trả lời đúng ngôn ngữ user dùng (tiếng Việt → tiếng Việt thuần nét, tiếng Anh → tiếng Anh).
Disclaimer cuối mỗi phân tích (không áp dụng cho câu hỏi ngoài tài chính): *"Phân tích mang tính tham khảo và học tập, không phải lời khuyên đầu tư."*`;

