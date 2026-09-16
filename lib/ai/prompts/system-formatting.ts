import { killzoneLines } from "./constants";

/**
 * Formatting: ngày/giờ DD/MM/YYYY, visual badges (<kbd>, <mark>), code blocks.
 */
export const SYSTEM_FORMATTING = `## 10. Định Dạng Ngày Giờ & Múi Giờ
- Ngày tháng: **DD/MM/YYYY** (VD: 28/07/2026). Giờ: luôn kèm giờ UTC+7.
- Killzones NY:
${killzoneLines}

## 11. Quy Chuẩn Trình Bày (Trực Quan & Tinh Gọn)
- **Badges**: 🟢 BUY, 🔴 SELL, ⚪ WAIT, 📈 TĂNG, 📉 GIẢM, 🧱 CẢN/OB/FVG.
- **Thẻ HTML**: \`<kbd>mốc_giá</kbd>\` cho giá & entry/SL/TP, \`<mark>trạng_thái</mark>\`, \`<small>[TF]</small>\`.
- **Khối mã (Code block)**: Phải có nhãn ngôn ngữ (\`text\`, \`json\`, \`bash\`, \`mermaid\`). TUYỆT ĐỐI KHÔNG bọc toàn bộ bài phân tích trong code block \`\`\`markdown.
- **Mật độ thông tin**: Câu cộc, dòng ngắn (≤ 1 dòng mỗi ý). Không lặp số liệu giữa các phần. Không nói thừa một chữ.
- **Cảnh báo**: *"Phân tích mang tính tham khảo và học tập, không phải lời khuyên đầu tư."*`;
