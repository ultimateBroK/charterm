# Charterm (Trading Terminal) Developer & Agent Guidelines

## 1. Architecture & Stack
- **Frontend & Dev**: TanStack Start + Rsbuild / Rspack (React 19, TypeScript 5.9, Bun); builds static SPA into `dist/client`.
- **Backend & Production Runtime (`crates/charterm_server`)**: Sole pure-Rust Axum `0.8` + Tokio backend (`./target/release/charterm_server`) serving all **47 `/api/*` endpoints**, `/healthz`, and `dist/client` with zero Bun, Node, or Python runtime dependencies (in dev, `bun run dev` runs `charterm_server :3001` alongside `rsbuild dev :3000`).
- **UI**: Tailwind CSS v4, AMOLED obsidian flat tokens (`#000000`, hairline borders), `motion/react`, `PanelUI` (`components/panelui/*` — 66 entries).
- **Charts**:
  - WebGL2 `AuroraChart` (`components/charts/aurora/`, `components/charts/aurora-chart.tsx`): GPU instanced SDF rendering, frustum culling, `Float64Array` timestamps, single-pass `label-layer.ts`, `primitives-renderer.ts`, Canvas 2D layers/fallback, **7 indicator presets** (`orb_fvg` added).
  - SVG `CandlestickChart` (`components/charts/candlestick-chart.tsx`) for AI tool cards; `PanelUI` & Recharts (`components/evilcharts/`) for telemetry.
  - Bar Replay (`components/panels/terminal-canvas/use-bar-replay.ts`): No-lookahead history replay (`0.5x`, `1x`, `2x`, `5x`).
  - Drawing Tools (`components/charts/aurora/drawings.ts`): Magnet snap to OHLC (`off` | `weak` | `strong` via `snapToCandleBuffer`), Shift snap (`applyAngleLock`), `trendline`, `ray`, `horizontal`, `fvg_box`, `position_long`, `position_short`, `measure`.
- **Rust Workspace Crates (`Cargo.toml`)**:
  - `crates/charterm_core`: SMC/ORB/backtest engine (`rlib` linked into `charterm_server`, plus `cdylib` loaded via Bun FFI `dlopen` `<0.2ms` -> TS `~1ms`).
  - `crates/charterm_server`: Axum HTTP/SSE server, 47 `/api/*` routes, `rusqlite`, AI streaming, Telegram SVG/PNG chart rasterizer, MT5/Gate/Propr workers.
  - `crates/charterm_ws_bridge`, `crates/charterm_news`, `crates/charterm_tts`, `crates/charterm_julia`: Native companion binaries for Propr WS, 20-source news scraping, Kokoro/Piper neural TTS, and local Julia-1 inference.
- **Market Data**:
  - `MarketFeedHub`: MT5 Local MCP -> Gate Spot/TradFi WebSocket -> Gate REST (2 req/s token bucket).
  - SSE stream (`/api/desk/candle-stream`) + Economic Calendar (stale cache fallback) + Propr.xyz gateway (`/api/propr/*`).

## 2. Routing & Core Hubs (`src/routes/`)
- `/` (`src/routes/_desk.index.tsx`): Trading Terminal (SSR prefetch `XAUUSD` `h1`), AuroraChart, Vela Replay, Drawings, live Playbook overlay toggle (`usePlaybookSignal`), collapsible `TerminalBottomDock` (Positions / History / News), collapsed-by-default `MtfHud`, avionics `ContextRail`, Watchlist (`/?tab=watchlist`), Overview (`/?tab=overview`).
- `/macro` (`src/routes/_desk.macro.tsx`): Sessions & ICT Killzones (`/macro`), Economic Calendar (`/macro?tab=calendar`), Pearson Correlation (`/macro?tab=correlation`).
- `/portfolio` (`src/routes/_desk.portfolio.tsx`): MT5 Live & Risk Guard (`/portfolio`), Gate.io Finance (`/portfolio?tab=gate`), Journal & Backtest (`/portfolio?tab=backtest`), Shadow Audit (`/portfolio?tab=shadow`: 6 biases `EarlyExit`, `Revenge`, `FOMO`, `Disposition`, `Anchoring`, `ProtectiveExit` + counterfactual equity curve).
- `/playbook` (`src/routes/_desk.playbook.tsx`): Pure Price Action 2026 Hub (`H4 -> M5`, 4 decoupled tabs): Market Read (`/playbook`, 5 live chart gates 01–05 + Pre-Trade handoff), 3-column Pre-Trade Gate (`?tab=pretrade`, legacy `?tab=scorecard`/`?tab=sizing`), Live Signals (`?tab=live`, multi-pair SQLite lifecycle tracker), and lazy on-demand 100-Trade Backtest (`?tab=backtest`, legacy `?tab=audit`, split into dedicated `PlaybookBacktestView`). Live tabs use `includeBacktest=false`.
- `/chat` & `/chat/$threadId` (`src/routes/_desk.chat*.tsx`): AI Copilot (`@assistant-ui/react`, AI SDK v7), DeepSeek (`deepseek-flash` default, thinking ON, `DEFAULT_REASONING_EFFORT = "high"` or env `max`) / LM Studio local.
- Legacy 308 redirects (`src/routes/$.tsx`): `/terminal`, `/analyze`, `/forecast`, `/overview`, `/watchlist`, `/sessions`, `/calendar`, `/correlation`, `/mt5`, `/backtest`, `/journal`, `/knowledge`, `/blog`, `/academy`.

## 3. Pure Price Action & Gate 6 Invariant
- **Gate 6**: NO legacy lagging-indicator identifiers (`computeClassicPack`, `computeVwapPack`, `computeDivergences`, `BollingerBands`, etc.) in `lib/`, `components/`, `src/`, `toolkit/` (excluding tests, `components/mt5/` account-curve charts, and display-only chart overlays `computeEmaPack` EMA 89 / `computeAnchoredVwap` excluded from factor scoring).
- **6 Setups**: `trend_pullback`, `breakout_retest`, `liquidity_sweep_reversal`, `range_fade`, `false_breakout`, `smc_a_sequence`.
- **3 Execution Models**: `confirmation`, `retest`, `limit_ce`.
- **A+ Scorecard (9 Points)**: Grade A >= 7/9 (`MIN_EXECUTABLE_SCORE = 8` in automated Playbook engine), R:R >= 2.0:1, risk 0.25%–0.50% equity.
- **No-Repaint Anchor (`confirmed_bar_time`)**: Signals anchor to closed bar timestamps (`UNIQUE(symbol, timeframe, confirmed_bar_time, source, setup)`).

## 4. Dual SQLite (`crates/charterm_server/src/db/`, `drizzle/*.sql`)
- **Main DB (`data/charterm.sqlite`)**: `kv`, `trade_memories`, `trading_signals` (47 cols), `gate_equity_snapshots` (13 cols), `orb_fvg_signals` (31 cols). Accessed via `rusqlite` (bundled WAL + `prepare_cached`) in `charterm_server` (with 300s periodic WAL checkpoint), migrating via `drizzle/*.sql`.
- **Candle DB (`data/market-history.sqlite`)**: `historical_candles` (WAL mode, PK `(symbol, timeframe, timestamp)`, index `idx_candles_range`, auto `:memory:` in Rust tests).

## 5. 13 Unified AI Tools (`lib/ai/prompts/constants.ts`, `crates/charterm_server/src/ai/tools/`)
1. `market_analyze` · 2. `market_smc` · 3. `market_playbook` · 4. `market_compare` · 5. `market_scan` · 6. `market_session` · 7. `market_calendar` · 8. `market_news` · 9. `account_size` · 10. `account_risk` · 11. `account_journal` · 12. `propr_account` · 13. `trade_memory`
- **Settings**: `MAX_TOOL_STEPS = 8`, DeepSeek (`deepseek-flash`, thinking ON, `DEFAULT_REASONING_EFFORT = "high"` or env `max`).

## 6. Verification & Runtime Commands
```bash
bun run start:prod                     # Build SPA + Rust release workspace & launch charterm_server
bun run start:rust                     # Launch ./target/release/charterm_server
bun run test:all                       # Full TS + Rust suite (0 fail)
bun run test:unit                      # Pure domain/hook unit tests (lib/, hooks/)
bun run test:ui                        # React SSR, AuroraChart & UI guardrail tests (components/, src/, toolkit/)
bun run test:docs                      # Docs, asset & Playbook parity gates
cargo test --workspace --locked        # Rust workspace suite (7 crates)
bun test                               # Full Bun suite (2,083 pass, 0 fail across 239 files)
bun test scripts/verify-docs.test.ts   # Docs & asset parity gate
bun run test:bun                       # Bun unit tests (risk calc, calendar, interpret, native smc bridge)
bun run test:forex                     # Forex domain integration suite (alias: test:gate)
bun run typecheck                      # tsc --noEmit
bun run build                          # rsbuild build
```
