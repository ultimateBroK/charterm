# Pure Price Action — Completion Plan (Residue Removal + Forecast Teardown)

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development hoặc superpowers:executing-plans. Đánh dấu `- [ ]` khi chạy.
> **Giai đoạn 2** nối tiếp [`2026-10-17-pure-price-action-transition.md`](./2026-10-17-pure-price-action-transition.md) (Task 1–5 đã commit, `GATES.md` 5/5 PASS).

**Goal:** Hoàn tất chuyển đổi Pure Price Action theo [Price Action Playbook 2026](../trading-guide/price-action-playbook-2026.md):
1. Cắt bỏ **mọi** chỉ báo trễ (RSI, MACD, EMA cross/stack, Bollinger, ADX, Stochastic, Divergence, VWAP, SMA) khỏi data contract, prompt, UI và AI tools.
2. Xoá **hoàn toàn** engine Forecast (AutoRegression, Kalman, GARCH, MonteCarlo, Hybrid, Volume Profile) và hub Forecast.

**Tech Stack:** TypeScript, Bun (`bun test`, `bun x tsc --noEmit`), Zod, Lucide React, TailwindCSS.

## Global Constraints

- **Chạy bằng Bun** cho mọi tác vụ TS/JS.
- **Không chỉ báo trễ**: RSI, MACD, EMA cross/stack, Bollinger, Stochastic, Divergence, VWAP, SMA bị CẤM như nhân tố ra quyết định hoặc nội dung hiển thị/prompt. **Ngoại lệ hợp lệ**: copy *cấm đoán* được nhắc tên chúng (vd "Vứt bỏ RSI/MACD") và comment sanitizer.
- **ATR được phép** — chỉ để đo nén/displacement và đệm SL, không tính hướng.
- **Pivot / Swing S-R / FVG / OB / Liquidity / OTE / Sessions giữ nguyên** — playbook cho phép.
- **Field `forecast` của lịch kinh tế KHÔNG được đụng** (`lib/forex/calendar/*`, `components/forex/calendar-panel.tsx`, `components/desk/calendar-*.tsx`). Chỉ xoá *engine dự báo giá*.
- Working tree đang có diff **chưa commit** ở `lib/desk/series.ts`, `lib/forex/price-action.ts`, `lib/tools/analyze-forex.ts` (việc của user) — commit/giữ trước khi bắt đầu, không overwrite.

## Review Focus

1. **Không để AI tool nào còn advertise module `ema`/`classic`** trong `description` — model sẽ gọi rồi nhận stub.
2. **Route validation**: `app/api/desk/interpret/route.ts` chặn cứng `indicators.ema` → bỏ trước khi bỏ `ema` khỏi schema, nếu không route sập 400.
3. **Forecast bị feed vào chat** (`chat-analysis-context`, `system-core`, `system-structure`) — bỏ đồng bộ; `SLASH`/`SLASH_LIST` nhận string thô nên xoá command không lỗi type, nhưng prompt sẽ nhắc tool không còn.
4. **`lib/forex/analyze.ts` `sma`** đang nhét vào `modelBrief` của `analyze_forex` — bỏ khỏi brief, không chỉ UI.
5. **False-positive khi kiểm chứng**: từ "forecast" trùng field lịch kinh tế; "RSI/MACD" trùng copy cấm đoán. Gate phải target identifier cụ thể + allowlist.

---

### Task 6: Cắt data contract chỉ báo trễ (series / types / API / UI snapshot)

**Files:**
- Modify: `lib/desk/series.ts` (`:11-13,25,36-129,171-184,247-276`)
- Modify: `lib/desk/types.ts` (`:83-102,104-186,262-275`)
- Modify: `lib/desk/interpret-schema.ts` (`:19,36,52,165-170`)
- Modify: `lib/desk/interpret-confluence.ts` (`:396`, `:583-585`, `:640`)
- Modify: `app/api/desk/interpret/route.ts` (`:16-21`)
- Modify: `components/desk/analyze-page.tsx` (`:289-292`)
- Modify: `components/desk/ai-signal-card.tsx` (`:325-340`)
- Modify: `components/desk/analysis-detail.tsx` (`:439,476`)
- Modify: `components/forex/forex-snapshot.tsx` (`:22-25,63-64`)
- Modify: `toolkit/forex/common.tsx` (`:74-76`)

**Interfaces:**
- `DeskSeriesIndicators` sau cùng = `{ atr: { value: number|null; pct: number|null; overlay: AtrOverlayPoint[] }, pivot, sr }`. Đổi `DeskClassicOverlayPoint` → `AtrOverlayPoint` = `{ atr?: number }`; xoá `DeskEmaOverlayPoint`.
- `InterpretInput.indicators` = `{ pivot?: …; sr?: … }` (bỏ `ema?`, `classic?`; ATR lấy từ `priceAction.lastCandle.atr`).

- [ ] **Step 1:** `lib/desk/types.ts` xoá `DeskEmaOverlayPoint` (`:83-87`); thu gọn `DeskClassicOverlayPoint` (`:89-102`) thành `AtrOverlayPoint = { atr?: number }`; xoá khối `ema` + `classic` khỏi `DeskSeriesIndicators` (`:105-…`), giữ `atr: { value, pct, overlay: AtrOverlayPoint[] }`, `pivot`, `sr`; xoá `ema21/34/89/emaAlignment` khỏi snapshot (`:271-274`) và `sma` (`:267`).
- [ ] **Step 2:** `lib/desk/series.ts`: bỏ import `DeskClassicOverlayPoint`→`AtrOverlayPoint`; `buildIndicators` (`:84-129`) bỏ nhánh `ema` + `classic`, trả `atr: { value: lastAtr, pct: atrPct, overlay: classicOverlay }`; xoá `emaAlignmentLabel()` (`:171-184`) và 4 field snapshot (`:272-275`).
- [ ] **Step 3:** `lib/desk/interpret-schema.ts:165-170` bỏ `ema?`, `classic?`. Sửa describe `:19` (bỏ "ADX/MTF not fighting"), `:36` (bỏ RSI/MACD/ADX/BB/Kalman/VWAP/Divergence khỏi ví dụ layer id), `:52` (bỏ ví dụ "+ RSI").
- [ ] **Step 4:** `lib/desk/interpret-confluence.ts` — **cả hai** chỗ: `:396` `const atrVal = pa?.lastCandle?.atr ?? ind?.classic?.atr?.value;` → `pa?.lastCandle?.atr`; `:583-585` xoá `const c = ind?.classic;` và `atr = pa?.lastCandle?.atr ?? c?.atr?.value ?? null` → `pa?.lastCandle?.atr ?? null`. `:640` `ind?.pivot` giữ.
- [ ] **Step 5:** `app/api/desk/interpret/route.ts` xoá khối `if (!body.indicators?.ema) {…}` (`:16-21`).
- [ ] **Step 6:** `components/desk/analyze-page.tsx:289-292` đọc `series.data.indicators.atr.overlay`. `ai-signal-card.tsx:325-340` bỏ `ema`/`classic` khỏi payload gửi POST. `analysis-detail.tsx:439` `indicators.classic?.atr?.value` → `indicators.atr?.value`; kiểm `:476` prop `atr=`.
- [ ] **Step 7:** `components/forex/forex-snapshot.tsx:22-25,63-64` + `toolkit/forex/common.tsx:74-76` bỏ field ema.
- [ ] **Step 8:** `bun x tsc --noEmit` → 0 lỗi. `bun test lib/desk/` → pass.
- [ ] **Step 9: Commit** `refactor(desk): drop lagging-indicator fields from series/interpret contract`

> `lib/desk/interpret-fallback.ts` **không cần sửa** (chỉ dùng `indicators?.sr`).

---

### Task 7: Dọn AI prompt & signal layer (copy/tool advertisement + SMA)

**Files:**
- Modify: `lib/ai/prompts/live-price-snapshot.ts` (`:26-29,43-45`)
- Modify: `lib/ai/prompts/chat-analysis-context.ts` (`:51,60-63`)
- Modify: `lib/signals/jev-bridge.ts` (`:22-27`)
- Modify: `lib/signals/short-term.ts` (`:29-37,62-70`)
- Modify: `lib/forex/analyze.ts` (`:19,53-54,74`)
- Modify: `lib/tools/analyze-forex.ts` (`:29-35,66,130,142-149,219-246,272-278,387,419,449-461`)
- Modify: `lib/memory/pattern-engine.ts` (`:73`)
- Modify: `lib/i18n/messages.ts` (`:974,1760` presetWave) + `lib/ai/prompts/dynamic-context.test.ts` (`:115`)
- Modify: `lib/desk/slash-commands.ts` (`:64` "Động lượng" trong guidanceText `/plan`)

- [ ] **Step 1:** `live-price-snapshot.ts` xoá `rsi?/rsiSlope?/macdCross?/emaAlignment?` (`:26-29`) + nhánh fallback RSI (`:43-45`); giữ `candleMetrics`.
- [ ] **Step 2:** `chat-analysis-context.ts:51` xoá `rsiMatch`; bỏ `indicators:{rsi, emaTrend}` ở `:60-63` khi gọi `evaluateJuliaSignal`.
- [ ] **Step 3:** `jev-bridge.ts:22-27` xoá `indicators?` khỏi `JevMarketStateInput` + mọi payload build.
- [ ] **Step 4:** `short-term.ts` xoá `momentum?`, `emaAlignment?`, `vwapBias?` khỏi type (`:29-37`) + nhánh fallback (`:62-70`).
- [ ] **Step 5:** `analyze.ts` xoá `sma` khỏi `ForexAnalysis` (`:19,53-54,74`); cập nhật `SnapshotSchema` trong `analyze-forex.ts:66` và `modelBrief:419`, output `:387`.
- [ ] **Step 6:** `analyze-forex.ts` xoá `"ema"`/`"classic"` khỏi `ModuleSchema` (`:29-35`) + `minLookbackDaysForEma` (`:219-238`) + `defaultLookbackForAnalyze` nhánh ema; viết lại `description` (`:272-278`); bỏ hint "≥14 when modules include ema" (`:130`); xoá `ema`/`classic` khỏi output (`:449-461`) + `AnalyzeToolResult`/`AnalyzeOutputSchema`.
- [ ] **Step 7:** `pattern-engine.ts:73` viết lại tiêu chí (bỏ "Phân kỳ RSI" → cấu trúc/rejection wick). `i18n/messages.ts:974,1760` đổi `presetWave`. `dynamic-context.test.ts:115` cập nhật assertion.
- [ ] **Step 8:** `slash-commands.ts:64` đổi copy `/plan` bỏ "Động lượng" → "Giải phẫu nến, S/R, Killzone, Trigger MSS".
- [ ] **Step 9:** `bun test lib/` → pass; `bun x tsc --noEmit` → 0 lỗi.
- [ ] **Step 10: Commit** `refactor(ai): purge lagging-indicator refs from prompts, signals, tools`

---

### Task 8: Xoá hẳn thư viện chỉ báo trễ + dead indicators

**Files:**
- Delete: `lib/forex/indicators/classic.ts`, `ema.ts`, `divergence.ts`, `vwap.ts`, `volume-profile.ts`
- Delete: `lib/forex/indicators/indicators.test.ts`, `divergence.test.ts`, `vwap.test.ts`, `volume-profile.test.ts`
- Modify: `lib/forex/indicators/index.ts`
- Modify: `lib/import-all.test.ts` (`:81-82`)

- [ ] **Step 1:** Xác nhận không còn production consumer: `grep -rn "computeClassicPack\|computeEmaPack\|computeDivergences\|computeVwapPack\|computeVolumeProfile" lib components app toolkit --include=*.ts --include=*.tsx` → chỉ còn test.
- [ ] **Step 2:** Xoá 5 file lib + 4 file test.
- [ ] **Step 3:** `index.ts` bỏ export `classic`/`ema`/`divergence`/`vwap`/`volume-profile` + types (`RsiPack, MacdPack, AdxPack, BollingerPack, ClassicIndicatorPack, DivergencePack, VwapPack, EmaPack`, `VolumeBin/ProfileResult/Options`).
- [ ] **Step 4:** `lib/import-all.test.ts` bỏ **cả** `:81 "./forex/indicators/classic"` **và** `:82 "./forex/indicators/ema"`.
- [ ] **Step 5:** `bun test lib/` → pass.
- [ ] **Step 6: Commit** `chore(forex): delete lagging-indicator libraries`

---

### Task 9: Xoá hoàn toàn engine + hub Forecast

**Files — DELETE:**
- `lib/desk/forecast.ts`, `lib/desk/forecast.test.ts`
- `lib/tools/forex-forecast.ts`
- `components/charts/forecast-chart.tsx`
- `components/desk/forecast-page.tsx`
- `toolkit/forex/forecast-render.tsx`
- `app/api/desk/forecast/route.ts`
- `lib/forex/indicators/auto-regression.ts` (+ `.test.ts`), `kalman.ts` (+ test), `monte-carlo.ts` (+ test), `garch-volatility.ts` (+ test), `hybrid-forecast.ts` (+ test)

**Files — MODIFY:**
- `lib/forex/indicators/index.ts` (bỏ 6 export khối: auto-regression, kalman, monte-carlo, garch-volatility, hybrid-forecast)
- `lib/desk/index.ts:9` (bỏ `export * from "./forecast"`)
- `lib/desk/defaults.ts:12-13` (bỏ `DEFAULT_FORECAST_SYMBOLS` — không ai dùng)
- `lib/tools/tools.test.ts` (bỏ import `:9` + `describe("forexForecastTool")` `:551-588`)
- `lib/ai/prompts/constants.ts:15` (bỏ `forexForecast`)
- `app/api/chat/route.ts:32,54` (bỏ import + `TOOLS.forexForecast`)
- `lib/ai/prompts/system-core.ts:51,53,55` (bỏ `"plan-forecast"`, `"forecast"` khỏi `SLASH_LIST` + 2 dòng `SLASH`)
- `lib/ai/prompts/system-structure.ts:35` (bỏ mục "Dự Báo Đa Khung")
- `lib/ai/prompts/chat-analysis-context.ts` (bỏ import `forexForecastTool`, `isPlanForecast`, `isForecast`, 2 nhánh prefetch `:173-199`, `:227-235`)
- `lib/ai/prompts/chat-analysis-context.test.ts:7,22` (đổi `/plan-forecast` → command còn tồn tại, vd `/plan-news`; test standalone-help sẽ fail nếu giữ)
- `lib/desk/slash-commands.ts:35-84` (bỏ 2 command `plan-forecast`, `forecast`) + `slash-commands.test.ts:24-39`
- `components/chat/slash-command-menu.tsx:23-27`
- `toolkit/forex.tsx:10,61-64` (bỏ import `ForexForecastRender` + entry `[TOOLS.forexForecast]`)
- `toolkit/forex/renders.tsx:726` (bỏ re-export)
- `components/terminal/unified-terminal-page.tsx:7,60,67,125-164` (bỏ tab/toggle Forecast)
- `components/layout/app-nav.tsx:111-116` (bỏ nav forecast)
- `components/layout/chat-welcome.tsx:20` (bỏ chip `/forecast XAUUSD`)
- `lib/i18n/messages.ts` (bỏ block `forecast:` `:250`, `:1028` + keys `:29,:546,:800,:1329,:1585,:2114`)
- `src/routes/api.$.ts:17`, `src/routes/$.tsx:6` (bỏ mapping route + redirect `/forecast`)

**Docs — MODIFY:**
`README.md` (hub table + tool #12 `forex_forecast` + scripts), `docs/README.md:55,63`, `docs/2-architecture/system-spec.md:30`, `docs/2-architecture/tools-api.md:59-61,100`, `docs/1-user-guide/overview.md:20,27`, `docs/1-user-guide/prompts.md:46-48`

- [ ] **Step 1:** Xoá tất cả file DELETE.
- [ ] **Step 2:** Sửa từng dòng MODIFY + Docs đã liệt kê.
- [ ] **Step 3: Kiểm chứng runtime (target identifier, KHÔNG dùng từ "forecast" thô):**
  ```
  grep -rnE "DeskForecastResponse|buildDeskForecast|ForecastPageComponent|ForecastChart|forexForecast|forex_forecast|ForexForecastRender|forecastH[0-9]|parseForecast(Bars|Symbol)|DEFAULT_FORECAST_SYMBOLS|computeAutoRegression|computeHybridForecast|computeKalmanFilter|computeMonteCarlo|computeGarchVolatility" lib components app toolkit src --include=*.ts --include=*.tsx
  ```
  Expected: 0 dòng (field `forecast` của calendar KHÔNG khớp pattern này).
- [ ] **Step 4:** `bun x tsc --noEmit` → 0 lỗi; `bun test lib/` → pass; `bun run build` → 0 gãy.
- [ ] **Step 5: Commit** `feat: remove forecast engine and hub entirely`

> `docs/trading-guide/adhd-trader-ui-2026.md:28` và `docs/superpowers/specs/2026-10-17-dashboard-layout-redesign.md:18` nhắc Forecast như bối cảnh layout — cập nhật nếu muốn, không bắt buộc cho build.

---

### Task 10: Dọn capability biểu đồ không còn dùng (EMA overlay / oscillator panes)

**Files:**
- Modify: `components/charts/trading-chart.tsx`
- Modify: `components/charts/candlestick-chart.tsx`

- [ ] **Step 1:** Kiểm consumer trước khi xoá: `grep -rn "oscillatorPanes\|panes=\|overlayLines\|classicOverlay" components toolkit`.
- [ ] **Step 2:** `trading-chart.tsx` — xoá EMA overlay path (`:767`) và oscillator sub-pane (`:56,148,895,1020`) nếu không còn consumer. Giữ `lines`/`levels`/`boxes` (pivot/SR/SMC dùng).
- [ ] **Step 3:** `candlestick-chart.tsx:66,119,355` — bỏ option overlay EMA nếu không còn ai truyền.
- [ ] **Step 4:** `bun x tsc --noEmit` → 0 lỗi. `bun run build` → pass.
- [ ] **Step 5: Commit** `chore(charts): remove unused EMA overlay and oscillator panes`

---

### Task 11: Cập nhật Acceptance Gates

**Files:**
- Modify: `GATES.md`

- [ ] **Step 1:** Thêm vào `GATES.md`:

```markdown
## Gate 6: Zero Lagging-Indicator Code Identifiers
CHECK: grep -rnE "computeClassicPack|computeEmaPack|computeVwapPack|computeDivergences|BollingerBands|rsiMatch|emaAlignment|priceVsEma|DeskEmaOverlay|classicOverlay|indicators\.classic|indicators\.ema" lib components app toolkit --include=*.ts --include=*.tsx | grep -v "\.test\."
EXPECT: 0 lines
NOTE: copy cấm đoán (TRADER_PLAYBOOK, system-trading "Vứt bỏ RSI/MACD…") và markdown-sanitizer được phép nhắc tên chỉ báo.

## Gate 7: Forecast Engine Removed
CHECK: ls lib/desk/forecast.ts lib/tools/forex-forecast.ts lib/forex/indicators/kalman.ts lib/forex/indicators/auto-regression.ts lib/forex/indicators/hybrid-forecast.ts 2>&1
EXPECT: "No such file" cho cả 5

## Gate 8: Full Suite Integrity
CHECK: bun test
EXPECT: 0 fail

## Gate 9: TypeScript + Build Zero Error
CHECK: bun x tsc --noEmit && bun run build
EXPECT: exit 0
```

- [ ] **Step 2:** Chạy Gate 1–9, ghi STATUS vào `GATES.md`, tất cả PASS.

---

## Thứ tự thực thi

`Task 6 → 7 → 8 → 9 → 10 → 11` (cắt consumer trước khi xoá file).

## Điểm cần lưu (không phải lỗi build)

- `lib/desk/backtest.test.ts:555,579,582` dùng `"RSI"` làm **factor id giả** trong fixture — đổi thành `"Momentum"` nếu muốn sạch, hoặc giữ.
- `lib/markdown-sanitizer.test.ts` nhắc RSI/ADX/MACD chỉ là **chuỗi test** sanitizer backtick — giữ.
- `lib/ai/prompts/system-trading.ts:17` và `interpret-confluence.ts:733` nhắc RSI/MACD trong câu **cấm dùng** — giữ.
