# Acceptance Gates: Pure Price Action Migration

## Gate 1: No Lagging Indicators in Factor Scoring
CHECK: bun test lib/desk/interpret-confluence.test.ts
EXPECT: 0 fail
STATUS: VERIFIED PASS (1 pass, 0 fail)

## Gate 2: Candlestick Anatomy & Displacement Evaluation Pass
CHECK: bun test lib/forex/price-action.test.ts
EXPECT: 0 fail
STATUS: VERIFIED PASS (18 pass, 0 fail)

## Gate 3: 9-Point A+ Scorecard & Sizing Pass
CHECK: bun test lib/forex/price-action-scorecard.test.ts
EXPECT: 0 fail
STATUS: VERIFIED PASS (5 pass, 0 fail)

## Gate 4: Desk Test Suite Integrity
CHECK: bun test lib/desk/
EXPECT: 0 fail
STATUS: VERIFIED PASS (167 pass, 0 fail)

## Gate 5: TypeScript Compilation Zero Error
CHECK: bun x tsc --noEmit
EXPECT: 0 fail
STATUS: VERIFIED PASS (exit code 0, 0 errors)

## Gate 6: Zero Lagging-Indicator Code Identifiers
CHECK: grep -rnE "computeClassicPack|computeEmaPack|computeVwapPack|computeDivergences|BollingerBands|rsiMatch|emaAlignment|priceVsEma|DeskEmaOverlay|classicOverlay|indicators\.classic|indicators\.ema" lib components app toolkit --include="*.ts" --include="*.tsx" | grep -v "\.test\." | grep -v "^components/mt5/"
EXPECT: 0 lines
STATUS: VERIFIED PASS (0 lines)
NOTE: copy cấm đoán (TRADER_PLAYBOOK, system-trading "Vứt bỏ RSI/MACD…") và markdown-sanitizer được phép nhắc tên chỉ báo.
NOTE: `components/mt5/` nằm ngoài phạm vi gate — `trading-overview-card.tsx` vẽ MA/EMA/Bollinger trên **đường cong lợi nhuận tích luỹ của tài khoản** (phân tích hiệu suất), không phải biểu đồ giá thị trường. User ruling 2026-10-18: giữ nguyên, không xoá.

## Gate 7: Forecast Engine Removed
CHECK: ls lib/desk/forecast.ts lib/tools/forex-forecast.ts lib/forex/indicators/kalman.ts lib/forex/indicators/auto-regression.ts lib/forex/indicators/hybrid-forecast.ts 2>&1
EXPECT: "No such file" cho cả 5
STATUS: VERIFIED PASS (5/5 "No such file or directory")

## Gate 8: Full Suite Integrity
CHECK: bun test
EXPECT: 0 fail
STATUS: VERIFIED PASS (860 pass, 0 fail — 83 files)

## Gate 9: TypeScript + Build Zero Error
CHECK: bun x tsc --noEmit && bun run build
EXPECT: exit 0
STATUS: VERIFIED PASS (exit code 0; "✓ built in 588ms")
NOTE: `bun run build` overwrites the `dist/` that `chat-test.service` serves from, and
the unit only rebuilds in its `ExecStartPre` — so a manual build leaves the live server
emitting chunk names that no longer exist. On 2026-10-18 exactly that happened: the
browser hit `Failed to fetch dynamically imported module:
/assets/_desk.macro-C5AiE5Cl.js`, because a missing `/assets/*` used to fall through to
SSR and come back as `200 text/html`. Pair any manual build with
`systemctl --user restart chat-test.service`, or run it while the unit is stopped.

## Gate 10: Chat Composer Contract
CHECK: bun test lib/chat/
EXPECT: 0 fail
STATUS: VERIFIED PASS (39 pass, 0 fail — 3 files)
NOTE: pure logic for the composer only — slash-menu visibility and the queued-message
state (`lib/chat/slash-menu-state.ts`, `lib/chat/message-queue-state.ts`). The React
wiring in `components/assistant-ui/thread.tsx` and `hooks/use-composer-message-queue.ts`
is not covered here: the repo has no DOM/jsdom test environment, so those paths need a
manual check in the browser.


---

## Desk V2 — P2: Terminal Canvas & Layout Persistence (2026-10-19)

Scope: `components/panels/terminal-canvas.tsx` (flag `NEXT_PUBLIC_DESK_V2=1`).

|Check|EXPECT|STATUS|
|---|---|---|
|`bun test lib/desk/`|0 fail|VERIFIED PASS (167/0)|
|`bun run typecheck`|0 errors|VERIFIED PASS|
|`bun run build`|exit 0|VERIFIED PASS ("✓ built in 632ms")|
|`bun run test`|0 fail|VERIFIED PASS (856/0 — 202 suites)|
|Insight tab wired real data|"SMC Quick Score" hiển thị điểm `scoreMarketConfluence` thật (không còn mock "Grade A 8/9")|VERIFIED — XAUUSD H1: "Bán Mạnh (Đồng Thuận Cao) · 15/100, Bull 7% · Bear 93% · Net −6.9, Vùng Premium, BOS BEAR" (browser 2026-10-19)|
|Layout persistence|localStorage `react-resizable-panels:desk-terminal-layout:chart:bottom`, chỉ lưu sau drag người dùng|VERIFIED — drag chart→77.1/22.9, reload giữ nguyên 77.2/22.8, reset về 62/38 sau khi clear key|
|Zero-scroll viewport|`scrollHeight ≤ innerHeight`|VERIFIED (900/900)|
|MT5 fetch qua `useDeskFetch`|bỏ setInterval tay + mock fallback trong canvas|DONE — vị thế 0/0 hiển thị đúng từ `/api/mt5/account` (GOAT FUNDED LTD.)|

Removed: `lib/shell/panels.ts` (dead-code scaffold, 0 import).
Types: `ConfluenceScore`/`SignalTierInfo` được export tên từ `lib/desk` thay vì `ReturnType<...>`.
---

## Merge verification — `main` → `pa-completion` (2026-10-18)

`main` carried an earlier parallel WIP (commits 09:44–09:45) that hollowed the
indicator fields to `null` and kept the forecast engine (`/plan-forecast`), plus
UI/prompt redesign work. The completion branch (commits 09:52–10:18) removes them
outright. Merge resolution: the `lib/**` contract is the completion branch's
(`DeskSeriesIndicators = { atr, pivot, sr }`; forecast + lagging packs deleted);
`main`'s orthogonal work is preserved (analysis-detail rewrite, candle anatomy
`candleMetrics`, 9-criteria A+ prompt, ATR SL buffer, 0.25–0.5% risk text) with its
forecast/RSI remnants stripped. `main`'s duplicate `computeAtrSeries` (superseded by
`lib/forex/indicators/atr.ts`) was dropped as dead code.

Gates 1–9 re-verified on the merged tree: Gate 1 (1/0), Gate 2 (18/0), Gate 3 (5/0),
Gate 4 (167/0), Gate 5 (0 errors), Gate 6 (0 lines), Gate 7 (5/5 absent),
Gate 8 (831 pass / 0 fail), Gate 9 (tsc 0 + `vite build` exit 0).
