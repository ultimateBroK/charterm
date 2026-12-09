# Charterm (Trading Terminal) Developer & Agent Guidelines

## 1. Architecture & Stack
- **App**: TanStack Start + Rsbuild / Rspack (React 19, TypeScript 5.9, Bun).
- **UI**: Tailwind CSS v4, AMOLED obsidian flat tokens (`#000000`, hairline borders), `motion/react`, `PanelUI` (`components/panelui/*`).
- **Charts**:
  - WebGL2 `AuroraChart` (`components/charts/aurora/`, `components/charts/aurora-chart.tsx`): GPU instanced SDF rendering, frustum culling, `Float64Array` timestamps, single-pass `label-layer.ts`, `primitives-renderer.ts`, Canvas 2D layers/fallback.
  - SVG `CandlestickChart` (`components/charts/candlestick-chart.tsx`) for AI tool cards; `PanelUI` & Recharts (`components/evilcharts/`) for telemetry.
  - Bar Replay (`components/panels/terminal-canvas/use-bar-replay.ts`): No-lookahead history replay (`0.5x`, `1x`, `2x`, `5x`).
  - Drawing Tools (`components/charts/aurora/drawings.ts`): Magnet snap to OHLC (`off` | `weak` | `strong` via `snapToCandleBuffer`), Shift snap (`applyAngleLock`), `trendline`, `ray`, `horizontal`, `fvg_box`, `position_long`, `position_short`, `measure`.
- **SMC Acceleration**:
  - `crates/charterm_core`: Rust cdylib (`libcharterm_core.so` / `.dylib`) loaded via Bun FFI `dlopen` (`charterm_smc_scan`, `charterm_smc_backtest`, `charterm_free_string`).
  - 3-tier fallback: Rust FFI (<0.2ms) -> TS In-Memory (~1ms) -> Python subprocess (`scripts/smc_scanner.py`, ~600ms).
- **Market Data**:
  - `MarketFeedHub`: MT5 Local MCP -> Gate Spot/TradFi WebSocket -> Gate REST (2 req/s token bucket).
  - SSE stream (`/api/desk/candle-stream`) + Forex Factory / FXEmpire calendar (stale cache fallback).

## 2. Routing & Core Hubs (`src/routes/`)
- `/` (`src/routes/_desk.index.tsx`): Trading Terminal (SSR prefetch `XAUUSD` `h1`), AuroraChart, Vela Replay, Drawings, live Playbook overlay toggle (`usePlaybookSignal`), collapsible `TerminalBottomDock` (Positions / History / News), collapsed-by-default `MtfHud`, avionics `ContextRail`, Watchlist (`/?tab=watchlist`), Overview (`/?tab=overview`).
- `/macro` (`src/routes/_desk.macro.tsx`): Sessions & ICT Killzones (`/macro`), Economic Calendar (`/macro?tab=calendar`), Pearson Correlation (`/macro?tab=correlation`).
- `/portfolio` (`src/routes/_desk.portfolio.tsx`): MT5 Live & Risk Guard (`/portfolio`), Gate.io Finance (`/portfolio?tab=gate`), Journal & Backtest (`/portfolio?tab=backtest`), Shadow Audit (`/portfolio?tab=shadow`: 6 biases `EarlyExit`, `Revenge`, `FOMO`, `Disposition`, `Anchoring`, `ProtectiveExit` + counterfactual equity curve).
- `/playbook` (`src/routes/_desk.playbook.tsx`): Pure Price Action 2026 Hub (`H4 -> M5`, 4 decoupled tabs): Market Read (`/playbook`, 5 live chart gates 01–05 + Pre-Trade handoff), 3-column Pre-Trade Gate (`?tab=pretrade`, legacy `?tab=scorecard`/`?tab=sizing`), Live Signals (`?tab=live`, multi-pair SQLite lifecycle tracker), and lazy on-demand 100-Trade Backtest (`?tab=backtest`, legacy `?tab=audit`, split into dedicated `PlaybookBacktestView`). Live tabs use `includeBacktest=false`.
- `/chat` & `/chat/$threadId` (`src/routes/_desk.chat*.tsx`): AI Copilot (`@assistant-ui/react`, AI SDK v7), DeepSeek (`deepseek-flash` default, thinking ON, `DEFAULT_REASONING_EFFORT = "high"` or env `max`) / LM Studio local.
- Legacy 308 redirects (`src/routes/$.tsx`): `/terminal`, `/analyze`, `/forecast`, `/overview`, `/watchlist`, `/sessions`, `/calendar`, `/correlation`, `/mt5`, `/backtest`, `/journal`, `/knowledge`, `/blog`, `/academy`.

## 3. Pure Price Action & Gate 6 Invariant
- **Gate 6**: NO legacy lagging-indicator identifiers (`computeClassicPack`, `computeVwapPack`, `computeDivergences`, `BollingerBands`, etc.) in `lib/`, `components/`, `app/`, `src/`, `toolkit/` (excluding tests, `components/mt5/` account-curve charts, and display-only chart overlays `computeEmaPack` EMA 89 / `computeAnchoredVwap` excluded from factor scoring).
- **6 Setups**: `trend_pullback`, `breakout_retest`, `liquidity_sweep_reversal`, `range_fade`, `false_breakout`, `smc_a_sequence`.
- **3 Execution Models**: `confirmation`, `retest`, `limit_ce`.
- **A+ Scorecard (9 Points)**: Grade A >= 7/9 (`MIN_EXECUTABLE_SCORE = 8` in automated Playbook engine), R:R >= 2.0:1, risk 0.25%–0.50% equity.
- **No-Repaint Anchor (`confirmed_bar_time`)**: Signals anchor to closed bar timestamps (`UNIQUE(symbol, timeframe, confirmed_bar_time, source, setup)`).

## 4. Dual SQLite (`lib/db/sqlite.ts`, `lib/forex/candle-storage.ts`)
- **Main DB (`data/charterm.sqlite`)** via Drizzle ORM (`lib/db/schema.ts`): `kv`, `trade_memories`, `trading_signals`, `gate_equity_snapshots`.
- **Candle DB (`data/market-history.sqlite`)**: `historical_candles` (WAL mode, PK `(symbol, timeframe, timestamp)`, index `idx_candles_range`, auto `:memory:` in test env).
- **LRU Cache**: `getCachedStatement` caches up to 200 prepared statements per DB.

## 5. 17 AI Tools & Subsystems (`lib/tools/`, `lib/ai/prompts/constants.ts`)
1. `analyze_forex` · 2. `compare_forex` · 3. `economic_calendar` · 4. `forex_session` · 5. `forex_smc` · 6. `forex_full` · 7. `forex_correlation` · 8. `forex_interpret` · 9. `forex_web_analysis` · 10. `show_plan` · 11. `evaluate_plan` · 12. `calculate_position_size` · 13. `get_risk_exposure` · 14. `get_trade_analytics` · 15. `export_trade_journal` · 16. `trade_memory` · 17. `batch_scan_workflow`
- **Subsystems**: `PtcRunner` (`lib/ai/workflow/ptc-runner.ts`), `TaskDag` (`lib/ai/swarm/task-dag.ts`), `GroundingGate` (`lib/ai/grounding-gate.ts`), `SwarmCommittee` (`lib/ai/prompts/swarm-committee.ts`).

## 6. Verification Commands
```bash
bun test             # Full suite (1806 tests across 204 files)
bun run test:bun     # Bun unit tests (risk calc, calendar, interpret, python bridge)
bun run test:forex   # Forex domain integration suite (alias: test:gate)
bun run test:gate    # Alias for test:forex
bun run typecheck    # tsc --noEmit
bun run build        # rsbuild build
```
