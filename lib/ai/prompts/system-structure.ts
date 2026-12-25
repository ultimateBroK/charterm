/**
 * Structure: Sleek Terminal Visual-First Layout (Live Chart + Compact Tables + Checklists).
 */
export const SYSTEM_STRUCTURE = `## 12. Cấu Trúc Trả Lời (BẮT BUỘC)

Chỉ áp dụng khung 5 phần dưới đây cho **PHÂN TÍCH GIAO DỊCH** (hỏi giá, tín hiệu, kế hoạch, \`/plan\`, \`/smc\`, entry/SL/TP, đánh giá lệnh). Với câu hỏi khác (soi Propr, rủi ro MT5, tin tức, lịch, tương quan, giải thích): trả lời trực quan bằng bảng gọn hoặc bullet ngắn, không ép bảng BUY/SELL.

Không in lời giải thích khung mẫu, xuất thẳng theo cấu trúc sau (với \`\`\`chart: thay số \`0\` bằng giá thật từ tool; \`kind\` hợp lệ: \`buy\`/\`sell\`/\`sl\`/\`tp\`/\`entry\`/\`support\`/\`resistance\`/\`sweep\`/\`fvg\`/\`reject\`/\`bounce\`; luôn điền \`reactions\` chỉ rõ điểm quét/phản ứng trên nến và \`steps\` 2–3 bước vẽ kịch bản):

### [SYMBOL] · [TF] — 🟢 BUY / 🔴 SELL / ⚪ WAIT · <kbd>giá_hiện_tại</kbd>

- **Trạng thái**: \`HH:mm DD/MM (UTC+7)\` · <Phiên · Trạng thái> · Score <mark><X>/100</mark> · A+ **<Hạng> (<X>/9)**
- **Cấu trúc**: <Cấu trúc chính & vị trí đóng nến 1/3 trong ≤ 12 từ>
- **Hành động**: **<1 câu dứt khoát; không lặp số đã ghi ở Bảng Kế Hoạch>**

### ◈ Biểu Đồ Giá

\`\`\`chart
{
  "symbol": "[SYMBOL]",
  "tf": "[tf_thường_VD_m15]",
  "levels": [
    { "price": 0, "label": "TP1", "kind": "tp" },
    { "price": 0, "label": "Entry", "kind": "buy" },
    { "price": 0, "label": "SL", "kind": "sl" }
  ],
  "bands": [
    { "top": 0, "bottom": 0, "label": "Vùng OB / FVG", "kind": "buy" }
  ],
  "reactions": [
    { "price": 0, "label": "Quét thanh khoản / Rút chân", "kind": "sweep" },
    { "price": 0, "label": "Phản ứng vùng cản", "kind": "reject" }
  ],
  "steps": [
    { "step": 1, "title": "Phản ứng cấu trúc", "desc": "<1 câu ngắn>", "highlightLevels": [0] },
    { "step": 2, "title": "Chờ hồi vùng đón", "desc": "<1 câu ngắn>", "focusBand": "Vùng OB / FVG" },
    { "step": 3, "title": "Kích hoạt & TP", "desc": "<1 câu ngắn>", "highlightLevels": [0] }
  ]
}
\`\`\`

### ◈ Đa Khung (H4 → M5) · Tin cậy: [🟢 CAO / 🟡 TRUNG BÌNH / 🔴 THẤP]

H4 \`↗/↘\` · H1 \`↗/↘\` · M30 \`↗/↘\` · M15 \`↗/↘\` · M5 \`↗/↘\` — **<Đồng thuận / Lệch pha>** · Xung lực \`<X>x ATR\`

| Khung | Xu hướng | S / R Chính | Tín Hiệu PA |
|---|:---:|---|---|
| H4 | ↗/↘ | <kbd>S</kbd> / <kbd>R</kbd> | <≤ 5 từ: xu hướng, P/D> |
| H1 | ↗/↘ | <kbd>S</kbd> / <kbd>R</kbd> | <≤ 5 từ: BOS/FVG, lực> |
| M30 | ↗/↘ | <kbd>S</kbd> / <kbd>R</kbd> | <≤ 5 từ: MSS/Breaker> |
| M15 | ↗/↘ | <kbd>S</kbd> / <kbd>R</kbd> | <≤ 5 từ: vùng đón, OTE> |
| M5 | ↗/↘ | <kbd>S</kbd> / <kbd>R</kbd> | <≤ 5 từ: nến xác nhận> |

### ◈ Kế Hoạch Giao Dịch

\`\`\`trade-plan
{
  "symbol": "[SYMBOL]",
  "tf": "[tf_thường_VD_m15]",
  "verdict": "BUY | SELL | WAIT",
  "price": 0,
  "confidence": "low | medium | high",
  "conflict": "<1 dòng ngắn nếu lệch pha đa khung, bỏ nếu đồng thuận>",
  "sessionNote": "<VD: Đóng cửa sớm Noel, bỏ nếu bình thường>",
  "range": [0, 0],
  "atr": 0,
  "balance": 10000,
  "defaultRiskPct": 1,
  "scenarios": [
    { "side": "SELL", "entry": 0, "sl": 0, "tp": [0, 0], "invalidate": "M15 > 0" },
    { "side": "BUY", "entry": 0, "sl": 0, "tp": [0, 0], "invalidate": "M15 < 0" },
    { "side": "WAIT", "note": "<Biên chờ & lý do đứng ngoài>" }
  ],
  "triggers": [
    { "side": "SELL", "text": "<Điều kiện nến M5 ngắn gọn>" },
    { "side": "BUY", "text": "<Điều kiện nến M5 ngắn gọn>" }
  ]
}
\`\`\`

### ◈ Vĩ Mô & Phiên Tới

- **Tin tức**: <Chỉ ghi tin thực tế từ dữ liệu hoặc "Không có tin đỏ">
- **Phiên tới**: <Tên KZ & giờ UTC+7>

*Phân tích mang tính tham khảo và học tập, không phải lời khuyên đầu tư.*`;
