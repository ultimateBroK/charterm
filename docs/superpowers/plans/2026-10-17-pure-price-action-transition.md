# Pure Price Action Transition Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Chuyển đổi toàn bộ hệ thống phân tích, chấm điểm tín hiệu và giao diện sang phương pháp **Pure Price Action** theo quy chuẩn tài liệu [Price Action Playbook 2026](file:///home/ultimatebrok/Projects/chat-test/docs/trading-guide/price-action-playbook-2026.md); loại bỏ hoàn toàn các chỉ báo kỹ thuật trễ (RSI, MACD, EMA crossover/stack, Bollinger Bands, Divergences).

**Architecture:** Thay thế hệ thống chấm điểm đa chỉ báo cũ bằng kiến trúc Price Action 5 trụ cột: (1) Cấu trúc đa khung HTF/LTF & Swings, (2) Vị trí Dealing Range & Premium/Discount/OTE, (3) Vùng POI tươi (OB/FVG/Key S/R) & BSL/SSL Sweeps, (4) Giải phẫu nến (Pin bar, Engulfing, Marubozu >1.2 ATR, Close 1/3 biên), (5) Phiên giao dịch & Killzones. Tích hợp thang điểm 9 tiêu chí A+ làm chốt chặn quyết định vào lệnh.

**Tech Stack:** TypeScript, Next.js (App Router), Bun Test Runner, Zod, Lucide React, TailwindCSS.

**Spec:** [docs/trading-guide/price-action-playbook-2026.md](file:///home/ultimatebrok/Projects/chat-test/docs/trading-guide/price-action-playbook-2026.md)

## Global Constraints

- **Công cụ chạy**: Luôn sử dụng Bun (`bun test`, `bun run`) cho các tác vụ TypeScript/JavaScript.
- **Không dùng chỉ báo trễ**: Cấm sử dụng RSI, MACD, EMA crossover, Bollinger Bands, Stochastic, hay Divergences làm nhân tố ra quyết định mua/bán.
- **Vai trò duy nhất của ATR**: ATR(14) chỉ được dùng để đo độ nén (<0.5 ATR), xung lực displacement (>1.2 ATR) và tính khoảng đệm Stop Loss / Sizing.
- **Quy tắc R:R và Invalidation**: Mọi setup phải xác định mức invalidation trước khi vào lệnh; Target phải đạt tối thiểu R:R ≥ 2:1, nếu không thì bỏ lệnh.
- **Quy tắc an toàn vốn**: Cấm DCA nhồi lệnh khi giá đi ngược (Mục 8.7); rủi ro cố định 0.25%–0.5%/lệnh; dừng ngày khi chạm 2 lệnh thua.

## Review Focus

1. **Sai lệch khung thời gian (HTF vs LTF)**: Tín hiệu khung nhỏ (M5/M15) xung đột với xu hướng khung lớn (D1/H4) phải bị chặn hoặc hạ điểm nghiêm ngặt.
2. **Ngộ nhận nến không bối cảnh**: Pin bar hay Engulfing xuất hiện lơ lửng ngoài vùng POI (Order Block, FVG, S/R) phải bị loại bỏ điểm kích hoạt.
3. **Quét râu (Wick Sweep) chưa xác nhận MSS**: Quét thanh khoản mà không có xung lực phá cấu trúc ngược chiều (Market Structure Shift) không được coi là điểm đảo chiều.
4. **Sizing sai lệch trên XAUUSD**: Với vàng (1 lot = 100 oz, $1 = $100/lot), công thức Sizing phải bám sát khoảng cách SL cấu trúc, không được dùng pip cố định.
5. **Giao dịch ngoài Killzone hoặc sát tin tức**: Setup hình thành ngoài cửa sổ phiên hoạt động hoặc trước/sau tin CPI/NFP/FOMC 30 phút phải bị gán nhãn Chờ (Wait).

---

### Task 1: Loại bỏ chỉ báo trễ khỏi Scoring Engine & Schema

**Files:**
- Modify: `lib/desk/interpret-schema.ts`
- Modify: `lib/desk/interpret-confluence.ts`
- Test: `lib/desk/interpret-confluence.test.ts`

**Interfaces:**
- Consumes: `InterpretInput` (chứa `bars`, `priceAction`, `smc`, `sessions`, `news`)
- Produces: `scoreMarketConfluence` trả về điểm số từ 5 họ nhân tố Price Action thuần: `structure`, `location`, `poi_liquidity`, `candlestick`, `timing`.

- [ ] **Step 1: Viết test kiểm tra loại bỏ hoàn toàn các chỉ báo trễ**

Tạo file `lib/desk/interpret-confluence.test.ts`:
```typescript
import { describe, it, expect } from "bun:test";
import { scoreMarketConfluence } from "./interpret-confluence";
import type { InterpretInput } from "./interpret-schema";

describe("scoreMarketConfluence - Pure Price Action", () => {
  it("does not include lagging indicators (RSI, MACD, EMA, Bollinger) in factors", () => {
    const input: InterpretInput = {
      symbol: "XAUUSD",
      timeframe: "m15",
      last: 4160.0,
      decimals: 2,
      indicators: {
        classic: {
          rsi: { period: 14, value: 25, zone: "oversold", series: [], warnings: [] },
          macd: { fast: 12, slow: 26, signalPeriod: 9, macd: 1, signal: 0.5, histogram: 0.5, cross: "bullish", series: [], warnings: [] },
          adx: { period: 14, adx: 30, plusDi: 25, minusDi: 15, strength: "strong", bias: "bullish", series: [], warnings: [] },
          atr: { period: 14, value: 5.0, pct: 0.12, series: [], warnings: [] },
          bollinger: { period: 20, mult: 2, upper: 4180, middle: 4160, lower: 4140, percentB: 0.5, bandwidth: 0.01, position: "inside", series: [], warnings: [] },
          divergence: { count: 0, items: [], warnings: [] },
          vwap: { vwap: null, upperBand: null, lowerBand: null, stdDev: null, bands: [], status: "insufficient" },
        },
        ema: { alignment: "bullish_stack", priceVsEma: { above21: true, above89: true, above200: true }, series: [] },
      },
    };

    const res = scoreMarketConfluence(input);
    const factorIds = res.factors.map((f) => f.id);

    expect(factorIds).not.toContain("RSI");
    expect(factorIds).not.toContain("MACD");
    expect(factorIds).not.toContain("EMA");
    expect(factorIds).not.toContain("Bollinger");
    expect(factorIds).not.toContain("ADX");
    expect(factorIds).not.toContain("Divergence");
  });
});
```

- [ ] **Step 2: Chạy test để xác nhận FAIL**

Run: `bun test lib/desk/interpret-confluence.test.ts`
Expected: FAIL (vì hiện tại engine vẫn đang push RSI, MACD, EMA, ADX).

- [ ] **Step 3: Cập nhật Schema & Phân họ Factor**

Trong `lib/desk/interpret-schema.ts`:
- Chuẩn hóa `FactorFamily`:
```typescript
export const FACTOR_FAMILIES = [
  "structure",       // Cấu trúc HTF/LTF, Swings, BOS, CHoCH, MSS
  "location",        // Dealing Range, Premium/Discount, OTE (0.618 - 0.79)
  "poi_liquidity",   // Order Block, FVG, Key S/R, BSL/SSL Sweeps
  "candlestick",     // Giải phẫu nến: Pin bar, Engulfing, Marubozu, Rejection
  "timing",          // Killzones (Á, Âu, Mỹ), Silver Bullet, Lịch tin tức
] as const;
```
- Cập nhật mapping `FAMILY_BY_ID` tương ứng.

- [ ] **Step 4: Tinh giản `scoreMarketConfluence` trong `interpret-confluence.ts`**

- Loại bỏ toàn bộ các khối code push nhân tố: `EMA stack`, `RSI`, `MACD`, `ADX`, `Bollinger`, `Divergence`, `VWAP`, `Kalman`.
- Giữ và củng cố:
  * `Price Action`: Nến tín hiệu, râu từ chối (Rejection wicks), biên độ so với ATR.
  * `Price Action Structure`: Higher Highs/Lows, Swing fractal.
  * `SMC Structure & Bias`: HTF D1/H4 bias, LTF MSS/BOS.
  * `SMC Zone & Location`: Dealing Range, Discount (<50%), Premium (>50%), OTE.
  * `SMC Liquidity & Sweeps`: BSL/SSL swept, nam châm thanh khoản đối diện.
  * `SMC POI Rejection`: Phản ứng tại OB (Mean Threshold), FVG (Consequent Encroachment 50%).
  * `Sessions & Killzones`: Cửa sổ Á, London Open, NY AM, Silver Bullet.

- [ ] **Step 5: Chạy lại test xác nhận PASS**

Run: `bun test lib/desk/interpret-confluence.test.ts`
Expected: PASS (không còn chỉ báo trễ trong danh sách yếu tố đánh giá).

---

### Task 2: Nâng cấp Engine Nhận diện Nến & Cấu trúc Price Action

**Files:**
- Modify: `lib/forex/price-action.ts`
- Modify: `lib/forex/smc/run.ts`
- Test: `lib/forex/price-action.test.ts`

**Interfaces:**
- Consumes: Mảng `OhlcBar[]`, `atrValue` tùy chọn
- Produces: `PriceActionAnalysis` bổ sung:
  * `displacement`: Nến có thân dài dứt khoát (>1.2 ATR)
  * `compression`: Nến co cụm (<0.5 ATR)
  * `closeThird`: Vị trí đóng nến ("top_third" | "bottom_third" | "middle_third")
  * `marketState`: "uptrend" | "downtrend" | "range"

- [ ] **Step 1: Viết test mở rộng cho `price-action.ts`**

Trong `lib/forex/price-action.test.ts`, bổ sung test case:
```typescript
it("evaluates candlestick anatomy according to Playbook Section 2", () => {
  const bars = [
    { open: 4150, high: 4155, low: 4148, close: 4152 },
    { open: 4152, high: 4156, low: 4150, close: 4154 },
    { open: 4154, high: 4158, low: 4152, close: 4155 },
    { open: 4155, high: 4160, low: 4153, close: 4158 },
    // Displacement bar: range 16 USD, close near top
    { open: 4158, high: 4174, low: 4157, close: 4173 },
  ];
  const res = analyzePriceAction(bars, 2, { atr: 10 });
  expect(res).not.toBeNull();
  expect(res!.lastCandle.closeThird).toBe("top_third");
  expect(res!.lastCandle.isDisplacement).toBe(true);
});
```

- [ ] **Step 2: Chạy test để xác nhận FAIL**

Run: `bun test lib/forex/price-action.test.ts`
Expected: FAIL (vì thiếu thuộc tính `closeThird` và `isDisplacement`).

- [ ] **Step 3: Triển khai logic giải phẫu nến theo Mục 2 Playbook**

Trong `lib/forex/price-action.ts`:
- Tính toán vị trí đóng nến:
  * `(close - low) / range >= 0.67` => `"top_third"` (phe mua kiểm soát).
  * `(high - close) / range >= 0.67` => `"bottom_third"` (phe bán kiểm soát).
  * Ngược lại => `"middle_third"` (lưỡng lự).
- Đo xung lực bằng ATR:
  * `range >= 1.2 * atr` => `isDisplacement = true`.
  * `range <= 0.5 * atr` => `isCompression = true`.
- Tinh chỉnh điều kiện Pin bar: râu nến ≥ 2/3 tổng range, thân nến nhỏ và đóng cửa sát 1/3 biên ngược lại.

- [ ] **Step 4: Chạy test xác nhận PASS**

Run: `bun test lib/forex/price-action.test.ts`
Expected: PASS toàn bộ các test nhận diện nến và cấu trúc.

---

### Task 3: Xây dựng Bộ Chấm Điểm 9 Tiêu Chí A+ & Engine Quản Trị Rủi Ro

**Files:**
- Create: `lib/forex/price-action-scorecard.ts`
- Test: `lib/forex/price-action-scorecard.test.ts`
- Modify: `lib/desk/interpret.ts`

**Interfaces:**
- Consumes: Dữ liệu bối cảnh (HTF bias, POI freshness, Candle trigger, Liquidity sweep, Killzone, News, R:R)
- Produces:
  * `evaluateAplusSetup(context)`: `{ totalScore: number, maxScore: 9, grade: "A" | "B" | "C", canExecute: boolean, checks: ChecklistItem[] }`
  * `calculatePositionSize(balance, riskPct, stopDistance, pointValue)` theo Mục 8.5.

- [ ] **Step 1: Viết test cho Scorecard 9 điểm**

Tạo file `lib/forex/price-action-scorecard.test.ts`:
```typescript
import { describe, it, expect } from "bun:test";
import { evaluateAplusScorecard, calculatePriceActionLotSize } from "./price-action-scorecard";

describe("Price Action 9-Point Scorecard", () => {
  it("rates setup with >= 7 points as Grade A (executable)", () => {
    const result = evaluateAplusScorecard({
      htfAligned: true,       // 2 pts
      freshPoi: true,         // 2 pts
      validCandleTrigger: true,// 1 pt
      clearLiquidity: true,   // 1 pt
      inKillzone: true,       // 1 pt
      noHighImpactNews: true, // 1 pt
      rrRatio: 2.5,           // 1 pt (>= 2R)
    });
    expect(result.totalScore).toBe(9);
    expect(result.grade).toBe("A");
    expect(result.canExecute).toBe(true);
  });

  it("rejects trades under 2R or with score < 7", () => {
    const result = evaluateAplusScorecard({
      htfAligned: true,       // 2 pts
      freshPoi: false,        // 0 pts
      validCandleTrigger: true,// 1 pt
      clearLiquidity: false,  // 0 pts
      inKillzone: true,       // 1 pt
      noHighImpactNews: true, // 1 pt
      rrRatio: 1.5,           // 0 pt (< 2R)
    });
    expect(result.totalScore).toBe(5);
    expect(result.grade).toBe("B");
    expect(result.canExecute).toBe(false);
  });

  it("calculates accurate lot size for Gold (100 oz contract)", () => {
    // Account 50,000 USD, 0.5% risk = 250 USD, Stop 16 USD, Contract: 1 USD move = 100 USD/lot
    // Lot = 250 / (16 * 100) = 0.156 lot
    const lot = calculatePriceActionLotSize({
      accountBalance: 50000,
      riskPercent: 0.5,
      stopDistance: 16,
      symbol: "XAUUSD",
    });
    expect(lot).toBeCloseTo(0.156, 3);
  });
});
```

- [ ] **Step 2: Chạy test để xác nhận FAIL**

Run: `bun test lib/forex/price-action-scorecard.test.ts`
Expected: FAIL (file chưa tồn tại).

- [ ] **Step 3: Cài đặt Scorecard & Sizing Engine**

Tạo `lib/forex/price-action-scorecard.ts`:
- Cài đặt hàm `evaluateAplusScorecard` với 7 tiêu chí chuẩn từ bảng Mục 9.2:
  1. `htfAligned`: 2 điểm (ngược chiều = 0, đi ngang = 1).
  2. `freshPoi`: 2 điểm (chưa test = 2, test 1 lần = 1, test ≥ 3 = 0).
  3. `validCandleTrigger`: 1 điểm (range ≥ 0.8 ATR, close đúng hướng).
  4. `clearLiquidity`: 1 điểm (có logic sweep / BSL-SSL rõ).
  5. `inKillzone`: 1 điểm (trong killzone/cửa sổ đã định).
  6. `noHighImpactNews`: 1 điểm (không có tin đỏ trong 30 phút).
  7. `rrRatio >= 2.0`: 1 điểm.
- Quy tắc: Tổng điểm ≥ 7 => Hạng A (được mở lệnh). 5–6 điểm => Hạng B (chờ/bỏ lệnh). < 5 điểm => Hạng C (hủy).
- Cài đặt hàm `calculatePriceActionLotSize` tuân thủ công thức Mục 8.5, có kiểm tra hệ số hợp đồng đặc thù của XAUUSD ($100/point/lot).

- [ ] **Step 4: Chạy test xác nhận PASS**

Run: `bun test lib/forex/price-action-scorecard.test.ts`
Expected: PASS (toàn bộ logic chấm điểm và sizing đạt chuẩn toán học của Playbook).

---

### Task 4: Tinh gọn Giao diện Desk & Chart trần (/analyze)

**Files:**
- Modify: `lib/desk/indicator-profiles.ts`
- Modify: `components/desk/indicator-toggles.tsx`
- Modify: `components/desk/analysis-detail.tsx`
- Modify: `components/desk/ai-signal-card.tsx`

**Interfaces:**
- Consumes: `DeskSmcResponse`, `PriceActionAnalysis`, `AplusScorecard`
- Produces: UI thuần Price Action: nến trần, cấu trúc MTF, các vùng thanh khoản/OB/FVG, và thẻ tín hiệu Setup chuẩn (Mục 6).

- [ ] **Step 1: Cập nhật Profile hiển thị mặc định sang Naked Price Action**

Trong `lib/desk/indicator-profiles.ts`:
- Đặt `clean` và `smc` (Price Action Core: FVG, OB, Liquidity, Range) là ưu tiên hàng đầu.
- Tắt mặc định các lớp phụ trợ không thuộc Price Action cơ bản.

- [ ] **Step 2: Cập nhật `analysis-detail.tsx` sang 3 Tab Price Action**

Thay thế 3 tab cũ thành:
1. `bias`: Cấu trúc đa khung & Dealing Range (HTF D1/H4 bias, LTF structure, Equilibrium 50%, Discount/Premium/OTE).
2. `structure`: Vùng giá & Thanh khoản (Order Blocks Mean Threshold, FVG Consequent Encroachment, BSL/SSL Sweeps, PDH/PDL).
3. `scorecard`: Bảng điểm 9 tiêu chí A+ (Chi tiết từng tiêu chí, tổng điểm/9, khuyến nghị vào lệnh/bỏ qua, mức invalidation).

- [ ] **Step 3: Cập nhật `ai-signal-card.tsx` hiển thị Setup cốt lõi theo Mục 6**

Cập nhật giao diện thẻ tín hiệu:
- Hiển thị rõ tên Setup cụ thể: *Trend Pullback (6.1)*, *Breakout Retest (6.2)*, *Liquidity Sweep Reversal (6.3)*, hoặc *SMC Chuỗi A (6.6)*.
- Hiển thị rõ:
  * Điểm Invalidation tuyệt đối (Invalidation Price).
  * Tỉ lệ R:R đo lường tới vùng thanh khoản đối ứng (phải ≥ 2.0R).
  * Khối lượng khuyến nghị (Lot) theo quy tắc rủi ro 0.5%.

- [ ] **Step 4: Kiểm tra build TypeScript toàn dự án**

Run: `bun run build` hoặc `bun x tsc --noEmit`
Expected: Không có lỗi type mismatch hoặc gãy giao diện.

---

### Task 5: Tinh giản AI Tools & Thiết lập Acceptance Gates Ledger

**Files:**
- Modify: `lib/tools/forex-interpret.ts`
- Modify: `lib/tools/analyze-forex.ts`
- Create: `GATES.md` (Ledger kiểm chứng độc lập theo kỹ năng unlazy)

**Interfaces:**
- Consumes: Price Action Engines & Scorecard
- Produces: Phản hồi AI sạch bóng chỉ báo kỹ thuật; Ledger nghiệm thu hoàn chỉnh.

- [ ] **Step 1: Tạo file nghiệm thu `GATES.md` với các lệnh kiểm tra tự động**

Tạo `GATES.md` ở thư mục gốc:
```markdown
# Acceptance Gates: Pure Price Action Migration

## Gate 1: No Lagging Indicators in Factor Scoring
CHECK: bun test lib/desk/interpret-confluence.test.ts
EXPECT: 0 fail

## Gate 2: Candlestick Anatomy & Displacement Evaluation Pass
CHECK: bun test lib/forex/price-action.test.ts
EXPECT: 0 fail

## Gate 3: 9-Point A+ Scorecard & Sizing Pass
CHECK: bun test lib/forex/price-action-scorecard.test.ts
EXPECT: 0 fail

## Gate 4: Desk Test Suite Integrity
CHECK: bun test lib/desk/
EXPECT: 0 fail

## Gate 5: TypeScript Compilation Zero Error
CHECK: bun x tsc --noEmit
EXPECT: 0 fail
```

- [ ] **Step 2: Cập nhật AI Tools loại bỏ mô tả chỉ báo**

Trong `lib/tools/forex-interpret.ts` và `lib/tools/analyze-forex.ts`:
- Loại bỏ các tham số yêu cầu tính toán RSI, MACD, Bollinger, Stochastic.
- Cập nhật prompt tóm lược chỉ tập trung vào: "Thị trường đang đi hướng nào? Vùng giá nào quan trọng? Ngay tại vùng đó giá đang phản ứng thế nào? (BOS/MSS, FVG/OB, Rejection wick)".

- [ ] **Step 3: Chạy toàn bộ Gate kiểm tra trong `GATES.md`**

Run: `bun test` và `bun x tsc --noEmit`
Expected: Toàn bộ 5 Gates đạt 100% PASS, zero failures.
