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

## Desk V2 — Clean Cutover — Gamified Progression Removed (2026-10-19)

Scope: Đã gỡ bỏ toàn bộ engine gamified (`lib/progression/`), các widgets (`RankChip`, `QuestList`, `StreakStrip`), và `hooks/use-progression.ts`. Tách biệt `ChallengeMeters` (`components/shell/challenge-meters.tsx`) và tạo `hooks/use-desk-risk.ts` chỉ quản trị rủi ro quỹ thực (`calculateRiskGuard`).

|Check|EXPECT|STATUS|
|---|---|---|
|`bun run typecheck`|0 errors|VERIFIED PASS|
|`bun run test`|0 fail|VERIFIED PASS|
|Zero dead references|`grep -rn "lib/progression"` = 0 lines in src/components/hooks/lib|VERIFIED PASS (0 references)|
|Zero gamified widgets|`grep -rn "RankChip\|QuestList\|StreakStrip"` = 0 lines in src/components/hooks/lib|VERIFIED PASS (0 references)|
|ChallengeMeters tách biệt|vị trí `components/shell/challenge-meters.tsx`, sử dụng `useDeskRisk`|VERIFIED PASS|
|Chrome sạch|CommandBar, ContextRail, StatusBar không còn XP/streak/rank|VERIFIED PASS|
## Desk V2 — P5: 4 Hub Liên Kết + Journal Wiring + SSR Fix (2026-10-19)

Scope: `hooks/use-desk-risk.ts`, SSR-safe layout storage
trong `components/panels/terminal-canvas.tsx`.

|Check|EXPECT|STATUS|
|---|---|---|
|`bun run typecheck`|0 errors|VERIFIED PASS|
|`bun run build`|exit 0|VERIFIED ("✓ built in 683ms")|
|`bun run test`|0 fail|VERIFIED (872/0)|
|4 hub truy cập|`/`, `/macro`, `/portfolio`, `/chat` 200|VERIFIED (curl 200×4)|
|Route legacy redirect|`/terminal` `/analyze` `/sessions` `/mt5` → 308|VERIFIED (curl 308×4; REDIRECTS map trùng `next.config.js`)|
|SSR không crash|server render root OK|VERIFIED — phát hiện + sửa `useDefaultLayout` đọc `localStorage` trên server (TanStack Start SSR): thêm `layoutStorage` shim no-op SSR; trước fix SSR log `Cannot read properties of undefined (reading 'getItem')`|
|Layout persistence sau shim|drag → lưu → reload giữ nguyên|VERIFIED — 74.61/25.39 lưu, reload render 74.65/25.35|
|Widgets sau SSR fix|Rank/Challenge/Quests/Streak/StatusBar render, 0 JS error|VERIFIED (browser)|
|Journal wiring|`buildDays` đọc backtest records: journalBeforeEntry (record ≤ openTime+15'), aGradeTrades (score ≥ 70), journalNotes (notes non-empty)|DONE — hydration-safe qua useEffect|
|Floating panel nổi|Shell V2 không render FloatingConnectionHub (chỉ V1 DashboardShell)|VERIFIED — connection status đã là dot trong StatusBar + RailNav|

NOTE P5: 2 bảng redirect (`src/routes/$.tsx` + `next.config.js`) vẫn song song —
cả hai giữ cho Vite (client nav) và Next (API host) stack; sẽ gộp ở phân khu D
khi xoá V1 shell.

## Desk V2 — P6: A11y & Hiệu Năng (2026-10-19)

Scope: phím tắt hub trong `components/shell/desk-shell.tsx`, ⌘K toggle trong
`components/terminal/command-palette.tsx`, `aria-live="off"` đồng hồ StatusBar.

|Check|EXPECT|STATUS|
|---|---|---|
|`bun run typecheck`|0 errors|VERIFIED PASS|
|`bun run build`|exit 0|VERIFIED ("✓ built in 653ms")|
|`bun run test`|0 fail|VERIFIED (872/0)|
|Ctrl+1..4 chuyển hub|Ctrl+2→`/macro`, Ctrl+3→`/portfolio`, Ctrl+4→`/chat`, Ctrl+1→`/`|VERIFIED (browser keyboard)|
|⌘K/Ctrl+K mở palette|input search hiện, ESC đóng|VERIFIED — palette mở bằng phím (trước đây chỉ đóng được), Escape đóng OK|
|Đồng hồ StatusBar không đọc bởi screen reader|`aria-live="off"`|VERIFIED|
|CLS|< 0.05|VERIFIED — 0.02 (browser vitals)|

**Desk V2 (P0–P6) hoàn thành.** Phân khu A đóng; tiếp theo theo bản đồ: E (kiểm kê
dữ liệu vật lý) → B (tách file khổng lồ) → C (lib nứt lớp) → D (xoá trùng lặp V1/V2).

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
