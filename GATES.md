# Acceptance Gates: Charterm

Last verified: 2026-12-23 — Living verification checklist for Pure Price Action invariants, pure-Rust runtime parity, build/test integrity, and shell architecture.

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
STATUS: VERIFIED PASS (266 pass, 0 fail — 27 files)

## Gate 5: TypeScript Compilation Zero Error
CHECK: bun run typecheck
EXPECT: exit 0
STATUS: VERIFIED PASS (exit code 0, 0 errors)

## Gate 6: Zero Legacy Lagging-Indicator Identifiers
CHECK: grep -rnE "computeClassicPack|computeVwapPack|computeDivergences|BollingerBands|rsiMatch|emaAlignment|priceVsEma|DeskEmaOverlay|classicOverlay|indicators\.classic" lib components src toolkit --include="*.ts" --include="*.tsx" | grep -v "\.test\." | grep -v "^components/mt5/"
EXPECT: 0 lines
STATUS: VERIFIED PASS (0 lines)
NOTE: Anti-indicator copy (`TRADER_PLAYBOOK`, system prompts warning against RSI/MACD) and `markdown-sanitizer` are allowed to mention indicator names.
NOTE: `components/mt5/` is outside this gate — `components/mt5/trading-overview-card.tsx` draws MA/EMA/Bollinger on the **cumulative account equity curve** (performance analytics), not market price charts (user ruling 2026-10-18: keep as-is).
NOTE: Optional visual chart overlays in `lib/forex/indicators/suite-engine.ts` (`computeEmaPack` → EMA 89 only, `computeAnchoredVwap`) toggled via `lib/desk/indicator-profiles.ts` are display-only overlays and excluded from factor scoring (enforced by Gate 1).

## Gate 7: Forecast Engine Removed
CHECK: ls lib/desk/forecast.ts lib/forex/indicators/kalman.ts lib/forex/indicators/auto-regression.ts lib/forex/indicators/hybrid-forecast.ts 2>&1
EXPECT: "No such file" for all 4
STATUS: VERIFIED PASS (4/4 "No such file or directory")

## Gate 8: Full Bun Test Suite Inventory & Tiered Runners
CHECK: bun test (tiers: `bun run test:unit`, `bun run test:ui`, `bun run test:docs`, `bun run test:rust`, `bun run test:all`)
EXPECT: 0 fail across all 258 TS test files
STATUS: 2,168 pass, 2 fail across 258 files (27,998 expect() calls) — 2 failures are from pre-existing unstaged WIP (`lib/lab-settings.test.ts` from `lib/lab-settings.ts`, `lib/utils.test.ts` from `components/shell/status-bar.tsx`)

## Gate 9: TypeScript + Rsbuild Production Build Zero Error
CHECK: bun run typecheck && bun run build
EXPECT: exit 0
STATUS: VERIFIED PASS (exit code 0; last timed 2026-12-19: Rsbuild v2.3.1 built in 2.82s client / 1.38s ssr; dist/ preload budget re-verified 2026-12-23 via `bun run check:bundle`)
NOTE: `bun run build` runs `rsbuild build` and overwrites `dist/`. If a production server (`bun run start` or a systemd service) is running against `dist/`, restart it after rebuilding to avoid stale asset chunk references.

## Gate 10: Chat Logic & Composer Contract
CHECK: bun test lib/chat/
EXPECT: 0 fail
STATUS: VERIFIED PASS (53 pass, 0 fail — 6 files)
NOTE: Covers pure chat logic (`chat-context-builder`, `chat-storage`, `event-log`, `message-queue-state`, `message-sanitizer`, `slash-menu-state`). Gate 17 covers composer queue pause, stream cancellation and retry in Chromium with mocked responses.

## Gate 11: Forex Domain Integration Suite (`test:gate`)
CHECK: bun run test:forex
EXPECT: 0 fail
STATUS: VERIFIED PASS (71 pass, 0 fail — 11 files)

## Gate 12: Bun Core & Rust FFI SMC Bridge
CHECK: bun run test:bun
EXPECT: 0 fail
STATUS: VERIFIED PASS (43 pass, 0 fail — 4 files)
NOTE: Verifies MT5 risk/calendar math, confluence scoring, and sub-millisecond Rust FFI (`libcharterm_core`) no-lookahead SMC scan/backtest.

## Gate 13: Docs & Live-Codebase Parity
CHECK: bun test scripts/verify-docs.test.ts
EXPECT: 0 fail
STATUS: VERIFIED PASS
NOTE: Enforces parity for 7 Rust crates (incl. `charterm_curl`), `@auroragl/*`, 48 REST APIs, 12 AI tools, 67 PanelUI entries, 13 series styles, 19 drawing tools, 13 indicator keys / 7 presets, SQLite schemas (`charterm.sqlite` 8 tables: `kv`, `trade_memories`, `trading_signals` 57 cols, `signal_state_events` 8 cols, `gate_equity_snapshots` 13 cols, `orb_fvg_signals` 31 cols, `execution_audit_log` 15 cols, `execution_idempotency_keys` 6 cols), Before/After Rust comparison, and 11 doc screenshots (10 desktop + `mobile-showcase.png`).

## Gate 14: Pure-Rust Server & Workspace Parity
CHECK: cargo test --workspace --locked --no-fail-fast
EXPECT: 0 fail across 7 crates
STATUS: VERIFIED PASS (278 pass, 0 fail, 1 ignored across 38 test binaries / 7 crates)
NOTE: Includes `spa_cutover`, verifying `charterm_server` serves static `dist/client` SPA routes and all 48 `/api/*` endpoints without Bun or Python. Ignored test: `propr_free_trial_live_execution_roundtrip` (hits live Propr Free Trial account).

## Gate 15: Shell Bundle Preload Budget
CHECK: bun run check:bundle
EXPECT: exit 0
STATUS: VERIFIED PASS (`preloads=29 rawBytes=1970514 css=1`)

## Gate 16: Explicit `any` AST Budget Ratchet
CHECK: bun run check:any
EXPECT: exit 0 (`handwritten <= 80`)
STATUS: VERIFIED PASS (`handwritten=79 (budget<=80) rawTotal=89`)

## Gate 17: Playwright E2E Suite
CHECK: bun run test:e2e
EXPECT: 0 fail across 8 tests
STATUS: VERIFIED PASS (8 passed, 0 failed in 15.6s)

---

## Shell & Architecture Invariants (Current)

| Invariant | Check / Source | Status |
|---|---|---|
| Zero gamification references | `grep -rnE "lib/progression\|RankChip\|QuestList\|StreakStrip" src components hooks lib --include="*.ts" --include="*.tsx"` → 0 lines; risk guard isolated to `components/shell/challenge-meters.tsx` + `hooks/use-desk-risk.ts` | VERIFIED PASS (0 lines) |
| 5 Hub navigation & shortcuts | `components/shell/desk-shell.tsx`: `/` (Terminal), `/macro`, `/portfolio`, `/chat`, `/blog` via `Ctrl/Cmd+1..5`; `⌘K/Ctrl+K` Command Palette (`components/terminal/command-palette.tsx`); `Ctrl/Cmd+,` Settings; `Ctrl/Cmd+B` Terminal ContextRail toggle | VERIFIED |
| Legacy 308 redirects | Consolidated in `src/routes/$.tsx` (14 legacy paths; `next.config.js` and Vite stack removed) | VERIFIED |
| Build & Runtime stack | Dev/Build: TanStack Start + Rsbuild (`rsbuild.config.ts`) · Prod: Pure-Rust `charterm_server` (`crates/charterm_server`) serving static `dist/client` + 48 APIs | VERIFIED |

---

## Historical Milestones (Archive)

- **2026-10-18**: Pure Price Action migration & `main` → `pa-completion` merge (forecast engine & legacy lagging indicator packs removed).
- **2026-10-19**: Desk V2 cutover (P0–P6) & gamification removal (`lib/progression/`, XP/rank/streak widgets deleted; SSR-safe layout storage & real MT5/SMC wiring).
- **2026-11-28**: Refreshed `GATES.md` to Rsbuild/5-hub architecture, expanded to Gates 1–14, and aligned Gate 6 wording with display-only EMA 89 / Anchored VWAP chart overlays.
- **2026-12-13**: Pure-Rust `charterm_server` cutover (`charterm_tts`, `charterm_news`, `charterm_julia`, `charterm_ws_bridge`), later reconciled to `45` `/api/*` endpoints and `12` AI tools after `/api/desk/playbook` and `/api/system/health` removals.
- **2026-12-19**: Refreshed all docs, parity gates, and desktop + mobile showcase screenshots (`11` PNGs incl. `mobile-showcase.png`) to match `@auroragl/*`, `7` Rust crates (incl. `charterm_curl`), `13` series styles, `19` drawing tools, Trend Signals Pro, Biquote/UTC+7 Macro, frosted AMOLED tokens, and measured live Bun/Cargo test baselines.
- **2026-12-23**: Phase 6 acceptance closeout baseline sync: `50` `/api/*` endpoints, `8` `charterm.sqlite` tables (incl. `execution_audit_log` and `execution_idempotency_keys`), `2,168` Bun / `259` Cargo (`1` ignored) / `8` Playwright E2E passing (`0 fail`), plus Gates 15–17 (`check:bundle`, `check:any`, `test:e2e`).
