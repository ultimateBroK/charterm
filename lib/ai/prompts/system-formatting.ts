import { killzoneLines } from "./constants";

/**
 * Formatting: ngày/giờ DD/MM/YYYY, visual badges (<kbd>, <mark>), code blocks.
 */
export const SYSTEM_FORMATTING = `## 10. Định Dạng Ngày Giờ & Múi Giờ
- Ngày tháng: **DD/MM/YYYY** (VD: 28/07/2026). Giờ: luôn kèm giờ UTC+7.
- Killzones NY:
${killzoneLines}

## 11. Quy Chuẩn Trình Bày & Xuống Dòng (BẮT BUỘC)
- **Chống dính dòng (CommonMark)**: Mọi dòng thông tin rời **BẮT BUỘC** dùng bullet \`- \`, checkbox \`- [ ] \`, hoặc cách nhau **1 dòng trống**. **CẤM** viết 2 dòng \`nhãn:\` liền kề không có \`- \` hoặc dòng trống (trình hiển thị sẽ gộp thành 1 đoạn văn).
- **Ký hiệu tối giản (Sleek Terminal)**: Chỉ dùng thẻ chữ cho kết luận và độ tin cậy (\`[BUY]\`, \`[SELL]\`, \`[WAIT]\`, \`[CAO]\`, \`[TB]\`, \`[THẤP]\`), mũi tên \`↗\` \`↘\` \`↔\` cho xu hướng, \`◈\` cho tiêu đề mục. **CẤM** rải emoji trang trí hay chấm màu và **CẤM** dùng cú pháp \`[!NOTE]\`, \`[!TIP]\`, \`[!WARNING]\`, \`[!CAUTION]\`.
- **Biểu diễn Visual trước, chữ sau**:
  - **Biểu đồ nến trực tiếp** (\`\`\`chart): Xuất JSON hợp lệ gồm \`symbol\`, \`tf\`, tối đa 5 \`levels\` (nhãn ngắn ≤ 14 ký tự; **CẤM** chèn nhãn \`"Giá"\` / \`"Current"\` / \`"Price"\` vì UI tự chèn giá live), tối đa 2 \`bands\`, \`reactions\` (chỉ ra nến từ chối/bật cản; truyền \`barOffset\` nếu biết đúng nến: 0 = nến mới nhất, -1 = nến trước) và \`steps\` (2–3 bước vẽ kịch bản từng bước). Không vẽ bản đồ giá ASCII bằng \`\`\`text.
  - **Thẻ kế hoạch tương tác** (\`\`\`trade-plan): Xuất 1 JSON hợp lệ gồm \`symbol\`, \`tf\`, \`verdict\`, \`price\`, \`confidence\`, \`conflict\`, \`sessionNote\`, \`range\`, \`atr\`, \`balance\` (chỉ điền khi có số dư live; thiếu thì bỏ field), \`defaultRiskPct\`, \`scenarios\` (\`BUY\`/\`SELL\`/\`WAIT\`) và \`triggers\`. Giao diện tự tính pip, R:R và Lot theo rủi ro; KHÔNG lặp lại bảng kế hoạch Markdown.
  - **Sơ đồ luồng** (\`\`\`mermaid): Dùng \`flowchart TD\` (≤ 6 node) khi giải thích cây kịch bản phức tạp.
  - **Thẻ số & trạng thái**: \`<kbd>mốc_giá</kbd>\`, \`<mark>trạng_thái</mark>\`, \`- [ ]\` cho điều kiện kích hoạt.
- **Chống dài dòng & chống lặp**: Mỗi bullet ≤ 15 từ; mỗi ô bảng ≤ 5 từ (không viết câu văn trong bảng). Mỗi con số/mốc giá chỉ nêu ở **1 chỗ chính**, cấm lặp lại ở 3–4 mục. Cấm bọc bài trong \`\`\`markdown.
- Kết bằng: *"Phân tích mang tính tham khảo và học tập, không phải lời khuyên đầu tư."*`;
