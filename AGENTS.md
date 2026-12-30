# Charterm (Trading Terminal) Developer & Agent Guidelines

## 1. Architecture & Stack
- **Frontend & Dev**: TanStack Start + Rsbuild / Rspack (React 19, TypeScript 5.9, Bun); builds static SPA into `dist/client`.
- **Backend & Production Runtime (`crates/charterm_server`)**: Sole pure-Rust Axum `0.8` + Tokio backend (`./target/release/charterm_server`) serving all **50 `/api/*` endpoints**, `/healthz`, `/readyz`, `/metrics`, and `dist/client` with zero Bun, Node, or Python runtime dependencies (in dev, `bun run dev` runs `charterm_server :3001` alongside `rsbuild dev :3000`).
- **UI**: Tailwind CSS v4, AMOLED obsidian flat tokens (`#000000`, hairline borders), `motion/react`, `PanelUI` (`components/panelui/*` — 68 entries).
- **Charts & `@auroragl/*` Packages (`packages/{core,sessions,react,ui}`)**:
  - WebGL2 `AuroraChart` (`@auroragl/{core,sessions,react,ui}` + host `components/charts/aurora/`): GPU instanced SDF rendering, frustum culling, `Float64Array` timestamps, **13 series styles** (incl. `heikin_ashi`), single-pass `label-layer.ts`, `primitives-renderer.ts`, Canvas 2D fallback, **7 indicator presets** (`7` curated active keys across `13` keys incl. `trend_signals`), `Alt+V` quick hide-all, global `textScale`.
  - SVG `CandlestickChart` (`components/charts/candlestick-chart.tsx`) for AI tool cards; `PanelUI` (`@tanstack/charts` + `d3-shape`, incl. `ComposedChart`) for telemetry.
  - Bar Replay (`components/panels/terminal-canvas/use-bar-replay.ts`): No-lookahead history replay (`0.5x`, `1x`, `2x`, `5x`).
  - Drawing Tools (`packages/core/src/drawings/`, `components/charts/aurora/drawings.ts`): Floating pill dock, **19 tools across 6 groups**, marquee multi-select, batch drag/quickbar, object manager/inspector popovers, magnet snap (`off` | `weak` | `strong` via `snapToCandleBuffer`), Shift snap (`applyAngleLock`).
- **Rust Workspace Crates (`Cargo.toml` — 7 crates)**:
  - `crates/charterm_core`: SMC/ORB/backtest engine (`rlib` linked into `charterm_server`, plus `cdylib` loaded via Bun FFI `dlopen` `<0.2ms` -> TS `~1ms`).
  - `crates/charterm_curl`: Shared hardened `libcurl` HTTP & WebSocket FFI crate used by `server`, `news`, and `ws_bridge`.
  - `crates/charterm_server`: Axum HTTP/SSE server, 50 `/api/*` routes, `rusqlite`, AI streaming, Telegram SVG/PNG chart rasterizer, MT5/Gate/Propr workers.
  - `crates/charterm_ws_bridge`, `crates/charterm_news`, `crates/charterm_tts`, `crates/charterm_julia`: Native companion binaries for Propr WS, 20-source news scraping, Kokoro/Piper neural TTS, and local `Julia-2-Flash` Qwen3.5 hybrid decision inference.
- **Shared libraries**: See [packages/README.md](packages/README.md) for the six private `@charterm/*` packages. Keep their sources independent of host imports.
- **Market Data**:
  - `MarketFeedHub`: MT5 Local MCP -> Gate Spot/TradFi WebSocket -> Gate REST (2 req/s token bucket).
  - SSE stream (`/api/desk/candle-stream`) + Economic Calendar (stale cache fallback) + Propr.xyz gateway (`/api/propr/*`).

## 2. Routing & Core Hubs (`src/routes/`)
- `/` (`src/routes/_desk.index.tsx`): Trading Terminal (Browser prefetch for `XAUUSD` `h1`), AuroraChart, Vela Replay, Drawings, collapsible `TerminalBottomDock` (Positions / History / News), collapsed-by-default `MtfHud`, avionics `ContextRail`, Watchlist (`/?tab=watchlist`), Overview (`/?tab=overview`).
- `/demo` and `/portfolio?mode=demo` reuse Terminal and Portfolio with a server-side Gate simulator. See [Demo](docs/1-user-guide/overview.md#practice-in-gate-demo).
- `/macro` (`src/routes/_desk.macro.tsx`): PanelUI-standardized on local `UTC+7` — Sessions & ICT Killzones (`/macro`), Economic Calendar (`biquote` default + `fxempire` fallback, `/macro?tab=calendar`), Pearson Correlation (`/macro?tab=correlation`).
- `/portfolio` (`src/routes/_desk.portfolio.tsx`): MT5 Live & Risk Guard (`/portfolio`), Gate.io Finance (`/portfolio?tab=gate`), Journal & Backtest (`/portfolio?tab=backtest`), Shadow Audit (`/portfolio?tab=shadow`: 6 biases `EarlyExit`, `Revenge`, `FOMO`, `Disposition`, `Anchoring`, `ProtectiveExit` + counterfactual equity curve).
- `/chat` & `/chat/$threadId` (`src/routes/_desk.chat*.tsx`): AI Copilot (`@assistant-ui/react`, AI SDK v7), DeepSeek (`deepseek-flash` default, thinking ON, `DEFAULT_REASONING_EFFORT = "high"` or env `max`) / Google AI Studio (`gemini-4-hydrogen`, OpenAI-compatible endpoint).
- `/blog` & `/blog/$slug` (`src/routes/_desk.blog*.tsx`): Research Blog & monographs.
- Legacy 308 redirects (`src/routes/$.tsx`): `/terminal`, `/analyze`, `/forecast`, `/overview`, `/watchlist`, `/sessions`, `/calendar`, `/correlation`, `/mt5`, `/backtest`, `/journal`, `/knowledge`, `/academy`.

## 3. Pure Price Action & Gate 6 Invariant
- **Gate 6**: NO legacy lagging-indicator identifiers (`computeClassicPack`, `computeVwapPack`, `computeDivergences`, `BollingerBands`, etc.) in `lib/`, `components/`, `src/`, `toolkit/` (excluding tests, `components/mt5/` account-curve charts, and display-only chart overlays `computeEmaPack` EMA 89 / `computeAnchoredVwap` excluded from factor scoring).
- **6 detectors, 5 current setup IDs**: `trend_pullback`, `breakout_retest`, `liquidity_sweep_reversal`, `range_fade`, `false_breakout`. Migration 0014 preserves `smc_a_sequence` in `legacy_setup`.
- **3 Execution Models**: `confirmation`, `retest`, `limit_ce`. The TS type also accepts `market_close` with the default native execution code.
- **A+ Scorecard (9 Points)**: Grade A >= 7/9 (`MIN_EXECUTABLE_SCORE = 8` in automated signal engine), R:R >= 2.0:1, risk 0.25%–0.50% equity.
- **No-Repaint Anchor (`confirmed_bar_time`)**: Signals anchor to closed bar timestamps (`UNIQUE(symbol, timeframe, confirmed_bar_time, source, setup)`).

## 4. Dual SQLite (`crates/charterm_server/src/db/`, `drizzle/*.sql`)
- **Main DB (`data/charterm.sqlite`)**: 8 tables — `kv`, `trade_memories`, `trading_signals` (58 cols), `signal_state_events` (8 cols), `gate_equity_snapshots` (13 cols), `orb_fvg_signals` (31 cols), `execution_audit_log` (15 cols, append-only), `execution_idempotency_keys` (6 cols). Accessed via `rusqlite` (bundled WAL + `prepare_cached`) in `charterm_server` (with 300s periodic WAL checkpoint), migrating via `drizzle/*.sql`.
- **Candle DB (`data/market-history.sqlite`)**: `historical_candles` (WAL mode, PK `(symbol, timeframe, source, timestamp)`, indexes `idx_candles_range` and `idx_candles_any_source`, explicit in-memory test helper).

## 5. 12 Unified AI Tools (`lib/ai/prompts/constants.ts`, `crates/charterm_server/src/ai/tools/`)
1. `market_analyze` · 2. `market_plan` · 3. `market_compare` · 4. `market_scan` · 5. `market_session` · 6. `market_calendar` · 7. `market_news` · 8. `account_size` · 9. `account_risk` · 10. `account_journal` · 11. `propr_account` · 12. `trade_memory`
- **Settings**: `MAX_TOOL_STEPS = 8`, DeepSeek (`deepseek-flash`, thinking ON, `DEFAULT_REASONING_EFFORT = "high"` or env `max`).

## 6. Verification & Runtime Commands
```bash
bun run start:prod                     # Build SPA + Rust release workspace & launch charterm_server
bun run start:rust                     # Launch ./target/release/charterm_server
bun run test:all                       # Full TS + Rust suite
bun run test:unit                      # Pure domain/hook unit tests (lib/, hooks/)
bun run test:ui                        # React SSR, AuroraChart & UI guardrail tests (components/, src/, toolkit/)
bun run test:docs                      # Docs & asset parity gates
cargo test --workspace --locked        # Rust workspace suite
bun test                               # Full Bun suite
bun run packages:build                 # Build all @auroragl/* and @charterm/* workspaces
bun test scripts/verify-docs.test.ts   # Docs & asset parity gate
bun run test:bun                       # Bun unit tests (risk calc, calendar, interpret, native smc bridge)
bun run test:forex                     # Forex domain integration suite (alias: test:gate)
bun run typecheck                      # tsc --noEmit
bun run build                          # rsbuild build
```
