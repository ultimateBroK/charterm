# Acceptance Gates: Charterm

Last verified: 2026-11-28 — Living verification checklist for Pure Price Action invariants, build/test integrity, and shell architecture.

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
STATUS: VERIFIED PASS (7 pass, 0 fail)

## Gate 4: Desk Test Suite Integrity
CHECK: bun test lib/desk/
EXPECT: 0 fail
STATUS: VERIFIED PASS (217 pass, 0 fail — 22 files)

## Gate 5: TypeScript Compilation Zero Error
CHECK: bun run typecheck
EXPECT: exit 0
STATUS: VERIFIED PASS (exit code 0, 0 errors)

## Gate 6: Zero Legacy Lagging-Indicator Identifiers
CHECK: grep -rnE "computeClassicPack|computeVwapPack|computeDivergences|BollingerBands|rsiMatch|emaAlignment|priceVsEma|DeskEmaOverlay|classicOverlay|indicators\.classic" lib components app src toolkit --include="*.ts" --include="*.tsx" | grep -v "\.test\." | grep -v "^components/mt5/"
EXPECT: 0 lines
STATUS: VERIFIED PASS (0 lines)
NOTE: Anti-indicator copy (`TRADER_PLAYBOOK`, system prompts warning against RSI/MACD) and `markdown-sanitizer` are allowed to mention indicator names.
NOTE: `components/mt5/` is outside this gate — `components/mt5/trading-overview-card.tsx` draws MA/EMA/Bollinger on the **cumulative account equity curve** (performance analytics), not market price charts (user ruling 2026-10-18: keep as-is).
NOTE: Optional visual chart overlays in `lib/forex/indicators/suite-engine.ts` (`computeEmaPack` → EMA 89 only, `computeAnchoredVwap`) toggled via `lib/desk/indicator-profiles.ts` are display-only overlays and excluded from factor scoring (enforced by Gate 1).

## Gate 7: Forecast Engine Removed
CHECK: ls lib/desk/forecast.ts lib/tools/forex-forecast.ts lib/forex/indicators/kalman.ts lib/forex/indicators/auto-regression.ts lib/forex/indicators/hybrid-forecast.ts 2>&1
EXPECT: "No such file" for all 5
STATUS: VERIFIED PASS (5/5 "No such file or directory")

## Gate 8: Full Test Suite Integrity
CHECK: bun test
EXPECT: 0 fail
STATUS: VERIFIED PASS (1806 pass, 0 fail — 204 files)

## Gate 9: TypeScript + Rsbuild Production Build Zero Error
CHECK: bun run typecheck && bun run build
EXPECT: exit 0
STATUS: VERIFIED PASS (exit code 0; Rsbuild v2.3.1 built in 2.82s client / 1.38s ssr)
NOTE: `bun run build` runs `rsbuild build` and overwrites `dist/`. If a production server (`bun run start` or a systemd service) is running against `dist/`, restart it after rebuilding to avoid stale asset chunk references.

## Gate 10: Chat Logic & Composer Contract
CHECK: bun test lib/chat/
EXPECT: 0 fail
STATUS: VERIFIED PASS (53 pass, 0 fail — 6 files)
NOTE: Covers pure chat logic (`chat-context-builder`, `chat-storage`, `event-log`, `message-queue-state`, `message-sanitizer`, `slash-menu-state`). React wiring in `components/assistant-ui/thread.tsx` and `hooks/use-composer-message-queue.ts` still requires manual browser verification (no DOM/jsdom test env).

## Gate 11: Forex Domain Integration Suite (`test:gate`)
CHECK: bun run test:forex
EXPECT: 0 fail
STATUS: VERIFIED PASS (68 pass, 0 fail — 26 suites)

## Gate 12: Bun Core & Rust FFI SMC Bridge
CHECK: bun run test:bun
EXPECT: 0 fail
STATUS: VERIFIED PASS (36 pass, 0 fail — 4 files)
NOTE: Verifies MT5 risk/calendar math, confluence scoring, and sub-millisecond Rust FFI (`libcharterm_core`) no-lookahead SMC scan/backtest.

## Gate 13: Playbook & Pre-Trade Gate Math
CHECK: bun test lib/playbook/
EXPECT: 0 fail
STATUS: VERIFIED PASS (28 pass, 0 fail — 2 files)

## Gate 14: Docs & Live-Codebase Parity
CHECK: bun test scripts/verify-docs.test.ts
EXPECT: 0 fail
STATUS: VERIFIED PASS (14 pass, 0 fail)
NOTE: Enforces parity for 38 REST APIs, 17 AI tools, 53 PanelUI primitives, 8 indicator presets, SQLite schemas (`trading_signals` 47 cols, `gate_equity_snapshots` 13 cols), and 12 doc screenshots.

---

## Shell & Architecture Invariants (Current)

| Invariant | Check / Source | Status |
|---|---|---|
| Zero gamification references | `grep -rnE "lib/progression\|RankChip\|QuestList\|StreakStrip" src components hooks lib --include="*.ts" --include="*.tsx"` → 0 lines; risk guard isolated to `components/shell/challenge-meters.tsx` + `hooks/use-desk-risk.ts` | VERIFIED PASS (0 lines) |
| 5 Hub navigation & shortcuts | `components/shell/desk-shell.tsx`: `/` (Terminal), `/macro`, `/portfolio`, `/playbook`, `/chat` via `Ctrl/Cmd+1..5`; `⌘K/Ctrl+K` Command Palette (`components/terminal/command-palette.tsx`); `Ctrl/Cmd+,` Settings; `Ctrl/Cmd+B` Terminal ContextRail toggle | VERIFIED |
| Legacy 308 redirects | Consolidated in `src/routes/$.tsx` (14 legacy paths; `next.config.js` and Vite stack removed) | VERIFIED |
| Build & SSR stack | Pure TanStack Start + Rsbuild (`rsbuild.config.ts`) | VERIFIED |

---

## Historical Milestones (Archive)

- **2026-10-18**: Pure Price Action migration & `main` → `pa-completion` merge (forecast engine & legacy lagging indicator packs removed).
- **2026-10-19**: Desk V2 cutover (P0–P6) & gamification removal (`lib/progression/`, XP/rank/streak widgets deleted; SSR-safe layout storage & real MT5/SMC wiring).
- **2026-11-28**: Refreshed `GATES.md` to Rsbuild/5-hub architecture, expanded to Gates 1–14, and aligned Gate 6 wording with display-only EMA 89 / Anchored VWAP chart overlays.
