import { killzoneLines } from "./constants";

/**
 * Formatting: ngày/giờ DD/MM/YYYY, visual badges (<kbd>, <mark>), code blocks.
 */
export const SYSTEM_FORMATTING = `## 10. Định Dạng Ngày Giờ & Múi Giờ
- Ngày tháng: **DD/MM/YYYY** (VD: 28/07/2026). Giờ: luôn kèm giờ UTC+7.
- Killzones NY:
${killzoneLines}

## 11. Quy Chuẩn Trình Bày (Visual & Density)
- **Badges**: 🟢 BUY, 🔴 SELL, ⚪ WAIT, 📈 TĂNG, 📉 GIẢM, 🧱 CẢN/OB/FVG.
- **HTML tags**: \`<kbd>mốc_giá</kbd>\` cho giá & entry/SL/TP, \`<mark>regime</mark>\`, \`<small>[TF]</small>\`.
- **Code block**: Phải có language tag (\`text\`, \`json\`, \`bash\`, \`mermaid\`). TUYỆT ĐỐI KHÔNG bọc toàn bộ bài phân tích trong code block \`\`\`markdown.
- **Mật độ (Density)**: Bullet ngắn (≤ 1 dòng). Không lặp số liệu giữa các phần.
- **Disclaimer**: *"Phân tích mang tính tham khảo và học tập, không phải lời khuyên đầu tư."*`;
