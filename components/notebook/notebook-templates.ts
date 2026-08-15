export type NotebookTemplate = {
  id: string;
  nameVi: string;
  nameEn: string;
  descVi: string;
  descEn: string;
  icon: string;
  tags: string[];
  contentVi: string;
  contentEn: string;
};

export const NOTEBOOK_TEMPLATES: NotebookTemplate[] = [
  {
    id: "trading-plan",
    nameVi: "Kế hoạch Giao dịch Ngày",
    nameEn: "Daily Trading Plan",
    descVi: "Phân tích cấu trúc SMC, tin tức kinh tế và các cặp tiền trọng tâm",
    descEn: "SMC market structure, economic calendar, and focus currency pairs",
    icon: "Target",
    tags: ["Planning", "SMC", "Risk"],
    contentVi: `# 🎯 Kế hoạch Giao dịch Ngày - {DATE}

## 🌐 1. Bối cảnh Thị trường & Tin tức Vĩ mô
- **Tin tức quan trọng:** 
  - [ ] 19:30 - USD Core CPI / Retail Sales
  - [ ] 21:00 - FOMC Statement / Fed Chair Speech
- **Tâm lý thị trường:** Ổn định / Thận trọng trước tin
- **Chỉ số DXY:** Xu hướng chủ đạo [Tăng / Giảm / Đi ngang]

---

## 📊 2. Cặp tiền Trọng tâm & Thiết lập SMC

### 🟡 XAUUSD (Gold)
- **Higher Timeframe Bias (H4/D1):** Bullish Order Flow
- **Key Liquidity Pools (BSL/SSL):**
  - Buyside Liquidity (BSL): \`$2,450.00\`
  - Sellside Liquidity (SSL): \`$2,415.50\`
- **Vùng quan tâm (POI / Order Block / FVG):**
  - H1 FVG: \`$2,422.00 - $2,426.00\` (Discount zone)
- **Kịch bản vào lệnh (Setup):**
  - Chờ quét SSL phiên Á -> MSS khung m5 -> Vào lệnh tại OTE / FVG.
  - Risk per trade: **0.5%** ($500)
  - Target: TP1 tại Asian High, TP2 tại BSL H4.

### 🔵 EURUSD
- **HTF Bias:** Bearish
- **Key Levels:** PDH / PDL, London Killzone FVG.

---

## 🛡️ 3. Quy tắc Quản trị Rủi ro Hôm nay
- [ ] Tối đa **2 lệnh** cùng thời điểm.
- [ ] Không trade trong vòng **15 phút trước và sau tin đỏ**.
- [ ] Dừng giao dịch nếu lỗ vượt quá **1.5% tài khoản**.
`,
    contentEn: `# 🎯 Daily Trading Plan - {DATE}

## 🌐 1. Market Context & Macro News
- **High Impact News:**
  - [ ] 19:30 UTC+7 - USD Core CPI / Retail Sales
  - [ ] 21:00 UTC+7 - FOMC Statement / Fed Speech
- **Market Sentiment:** Neutral / Risk-Off
- **DXY Bias:** [Bullish / Bearish / Consolidating]

---

## 📊 2. Watchlist & SMC Setups

### 🟡 XAUUSD (Gold)
- **Higher Timeframe Bias (H4/D1):** Bullish Order Flow
- **Key Liquidity Pools (BSL/SSL):**
  - Buyside Liquidity (BSL): \`$2,450.00\`
  - Sellside Liquidity (SSL): \`$2,415.50\`
- **POI / Fair Value Gap:**
  - H1 FVG: \`$2,422.00 - $2,426.00\` (Discount zone)
- **Execution Strategy:**
  - Wait for Asian SSL sweep -> m5 MSS -> Entry on FVG retest.
  - Risk per trade: **0.5%**
  - Targets: TP1 at Asian High, TP2 at H4 BSL.

---

## 🛡️ 3. Risk Management Rules
- [ ] Max **2 concurrent trades**.
- [ ] No trading **15 mins before & after Red Folder news**.
- [ ] Daily Max Loss limit: **1.5%**.
`,
  },
  {
    id: "session-review",
    nameVi: "Đánh giá & Nhật ký Lệnh (Post-Session)",
    nameEn: "Post-Session Trade Review",
    descVi: "Ghi chép chi tiết kết quả lệnh, sai lầm và bài học rút ra",
    descEn: "Log executed trades, mistakes, psychology, and lessons learned",
    icon: "CheckCircle2",
    tags: ["Review", "Journal", "Analytics"],
    contentVi: `# 📝 Đánh giá Sau Phiên Giao dịch - {DATE}

## 📈 1. Tổng kết Kết quả Ngày
- **Tổng số lệnh:** 3 (2 Thắng / 1 Thua)
- **Win Rate:** 66.7%
- **Net PnL:** \`+$1,450.00 (+1.45%)\`
- **Tỉ lệ R:R trung bình:** 1:2.8

---

## 🔍 2. Chi tiết Các Lệnh Đã Vào

### Lệnh 1: XAUUSD - BUY
- **Thời gian:** 15:30 (London Killzone)
- **Entry:** \`$2,424.50\` | **SL:** \`$2,419.00\` | **TP:** \`$2,438.00\`
- **Lý do vào lệnh:** Quét thanh khoản Asian Low + Phản ứng FVG m15 + ChOCH m1.
- **Kết quả:** Đạt full TP (+2.45R).
- **Cảm xúc / Tâm lý:** Bình tĩnh, kiên nhẫn đợi đúng setup.

### Lệnh 2: EURUSD - SELL
- **Thời gian:** 19:45 (New York Session)
- **Entry:** \`1.08950\` | **SL:** \`1.09150\` | **TP:** \`1.08450\`
- **Kết quả:** Dính SL (-1R).
- **Sai sót:** Vào lệnh quá sớm khi tin chưa ra xong, spread giãn.

---

## 💡 3. Bài học & Cải thiện cho Ngày mai
- **Điều làm tốt:** Tuân thủ đúng quy tắc quản lý vốn, không dời Stop Loss.
- **Cần khắc phục:** Kiên nhẫn hơn ở phiên Mỹ, tuyệt đối không đuổi nến breakout tin tức.
`,
    contentEn: `# 📝 Post-Session Trade Review - {DATE}

## 📈 1. Day Summary
- **Total Trades:** 3 (2 Wins / 1 Loss)
- **Win Rate:** 66.7%
- **Net PnL:** \`+$1,450.00 (+1.45%)\`
- **Average R:R:** 1:2.8

---

## 🔍 2. Trade Execution Log

### Trade #1: XAUUSD - BUY
- **Time:** 15:30 (London KZ)
- **Entry:** \`$2,424.50\` | **SL:** \`$2,419.00\` | **TP:** \`$2,438.00\`
- **Confluence:** Asian Low Sweep + m15 FVG Reaction + m1 MSS.
- **Result:** Hit Full TP (+2.45R).

### Trade #2: EURUSD - SELL
- **Time:** 19:45 (New York Session)
- **Entry:** \`1.08950\` | **SL:** \`1.09150\` | **TP:** \`1.08450\`
- **Result:** Hit SL (-1R).
- **Mistake:** Entered too early right before news release.

---

## 💡 3. Lessons & Action Items for Tomorrow
- **Strength:** Kept disciplined risk sizing without revenge trading.
- **Weakness:** Avoid chasing impulse candles around high-impact news releases.
`,
  },
  {
    id: "psychology-log",
    nameVi: "Nhật ký Tâm lý & Kỷ luật",
    nameEn: "Psychology & Discipline Log",
    descVi: "Theo dõi trạng thái cảm xúc, mức độ tập trung và mức độ kỷ luật",
    descEn: "Track emotional state, focus level, and mental resilience",
    icon: "Brain",
    tags: ["Psychology", "Discipline", "Mindset"],
    contentVi: `# 🧠 Nhật ký Tâm lý & Trạng thái Tinh thần - {DATE}

## 🔋 1. Tình trạng Thể chất & Tinh thần
- **Chất lượng giấc ngủ:** ⭐️⭐️⭐️⭐️ (8/10)
- **Mức độ tập trung:** Cao / Minh mẫn
- **Tâm trạng trước khi mở chart:** Điềm tĩnh, không áp lực phải kiếm tiền hôm nay.

---

## 🧘 2. Tự đánh giá Kỷ luật (Thang điểm 1 - 5)
- Tuân thủ kế hoạch giao dịch: \`5/5\` ⭐⭐⭐⭐⭐
- Chấp nhận rủi ro khi dính SL: \`5/5\` ⭐⭐⭐⭐⭐
- Tránh FOMO đuổi giá: \`4/5\` ⭐⭐⭐⭐
- Không over-trade: \`5/5\` ⭐⭐⭐⭐⭐

---

## 📝 3. Suy nghĩ Tự do (Mental Dump)
Ghi chép bất kỳ cảm xúc, áp lực hay kỳ vọng nào đang diễn ra trong đầu...
`,
    contentEn: `# 🧠 Trader Psychology & Mindset Log - {DATE}

## 🔋 1. Physical & Mental Readiness
- **Sleep Quality:** ⭐️⭐️⭐️⭐️ (8/10)
- **Focus Level:** Sharp & Alert
- **Mindset before trading:** Calm, detached from monetary outcome.

---

## 🧘 2. Discipline Scorecard (1 - 5)
- Followed trading plan: \`5/5\` ⭐⭐⭐⭐⭐
- Accepted losses without frustration: \`5/5\` ⭐⭐⭐⭐⭐
- Avoided FOMO: \`4/5\` ⭐⭐⭐⭐
- No over-trading: \`5/5\` ⭐⭐⭐⭐⭐

---

## 📝 3. Freeform Reflection
Write down any emotional hurdles or mental friction experienced today...
`,
  },
];
