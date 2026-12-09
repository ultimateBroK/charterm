import { killzoneLines } from "./constants";

/**
 * Formatting: ngày/giờ DD/MM/YYYY, visual badges (<kbd>, <mark>), code blocks.
 */
export const SYSTEM_FORMATTING = `## 10. Định Dạng Ngày Giờ & Múi Giờ
- Ngày tháng: **DD/MM/YYYY** (VD: 28/07/2026). Giờ: luôn kèm giờ UTC+7.
- Killzones NY:
${killzoneLines}

## 11. Quy Chuẩn Trình Bày
- **Badges**: 🟢 BUY, 🔴 SELL, ⚪ WAIT, 📈 TĂNG, 📉 GIẢM, 🧱 CẢN/OB/FVG.
- **HTML gọn**: \`<kbd>mốc_giá</kbd>\`, \`<mark>trạng_thái</mark>\`, \`<small>[TF]</small>\`.
- **Code block**: Luôn gắn ngôn ngữ (\`text\`, \`json\`, \`bash\`, \`mermaid\`). Cấm bọc cả bài trong \`\`\`markdown.
- **Mật độ**: Câu cộc ≤ 1 dòng/ý, không lặp số giữa các phần. Kết bằng: *"Phân tích mang tính tham khảo và học tập, không phải lời khuyên đầu tư."*`;
