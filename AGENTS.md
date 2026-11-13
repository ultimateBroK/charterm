# Charterm (Trading Terminal) Developer & Agent Guidelines

## 1. Architecture Overview & Tech Stack
- **Framework & Bundler**: TanStack Start + Rsbuild / Rspack (React 19, TypeScript 5.9, Bun runtime).
- **Styling**: Tailwind CSS v4, AMOLED obsidian flat tokens (`#000000` canvas, hairline borders), Motion (`motion/react`), PanelUI primitives (`components/panelui/*`).
- **Chart Engines**:
  - WebGL2 Aurora Institutional Engine (`components/charts/aurora/`, `components/charts/aurora-chart.tsx`): Instanced GPU SDF rendering, frustum culling, Float64Array timestamps, single-pass label collision layer (`label-layer.ts`), flat badge primitives, and DOM-ref high-frequency HUD updates.
  - SVG/Canvas `CandlestickChart` (`components/charts/candlestick-chart.tsx`) for AI tool cards and lightweight overlays, plus `PanelUI` (`components/panelui/*`) & Recharts (`components/evilcharts/`) telemetry charts.
  - Bar Replay Engine (`components/panels/terminal-canvas/use-bar-replay.ts`): No-lookahead bias historical tape reading with variable speed controls.
  - Interactive Drawing Tools (`components/panels/terminal-canvas/drawing-tools.ts`): Magnet snap to OHLC extremes, Trendline, FVG/OB Box, Fib Retracement.
- **SMC Acceleration (Rust FFI)**:
  - `crates/charterm_core`: Compiled Rust cdylib (`libcharterm_core.so` / `.dylib`), loaded via Bun FFI `dlopen`.
  - 3-tier fallback hierarchy: Rust FFI (<0.2ms) -> TypeScript In-Memory (~1ms) -> Python subprocess fallback (~600ms).
- **Market Data Feeds**:
  - 3-tier multi-feed: MT5 Local MCP Direct (<5ms) -> Gate TradFi WebSocket -> Gate REST token-bucket.
  - SSE candle stream (`/api/desk/candle-stream`) + Dukascopy backtest archive + Forex Factory calendar.

## 2. Routing & Core Hubs
All page routing is managed by TanStack Router under `src/routes/`:
- **Trading Terminal (`/`, `src/routes/_desk.index.tsx`)**:
  - Unified multi-timeframe charts, Vela Bar Replay, Interactive Drawings, Zero-Obstruction Strategy Dock, MT5 Positions & History bottom tray.
  - Tabs: Watchlist (`/?tab=watchlist`), Market Overview (`/?tab=overview`).
- **Macro & Intelligence (`/macro`, `src/routes/_desk.macro.tsx`)**:
  - Global trading sessions & ICT Killzones (`/macro`), Economic Calendar (`/macro?tab=calendar`), Pearson Correlation Matrix (`/macro?tab=correlation`).
- **Portfolio & Quant (`/portfolio`, `src/routes/_desk.portfolio.tsx`)**:
  - Live MT5 account summary & Risk Guard (`/portfolio`).
  - Trade Journal & Backtesting (`/portfolio?tab=backtest`).
  - **Shadow Audit Dashboard (`/portfolio?tab=shadow`)**: Automated behavioral bias detection (6 biases: EarlyExit, Revenge, FOMO, Disposition, Anchoring, ProtectiveExit) & Counterfactual equity curve.
- **Price Action Playbook (`/model-lab`, `src/routes/_desk.model-lab.tsx`)**:
   - Live 8-stage funnel from `docs/trading-guide/price-action-playbook-2026.md` on XAUUSD, EURUSD, GBPUSD, USDJPY, and BTCUSD.
   - Tabs: 8-step funnel (`/model-lab`), A+ scorecard (`/model-lab?tab=scorecard`), lot and anti-DCA (`/model-lab?tab=sizing`), 100-trade MAE/MFE audit (`/model-lab?tab=audit`).
   - `/playbook` 308-redirects here and keeps the query.
- **AI Copilot (`/chat` & `/chat/$threadId`, `src/routes/_desk.chat*.tsx`)**:
  - `@assistant-ui/react` + AI SDK v7 full-screen or slide-out drawer, DeepSeek (`deepseek-chat`, `deepseek-reasoner` with Thinking ON) / LM Studio offline.

*Note: Legacy routes (`/terminal`, `/analyze`, `/forecast`, `/sessions`, `/calendar`, `/mt5`, `/backtest`, `/zen`, etc.) are permanently 308 redirected via `src/routes/$.tsx`.*

## 3. Pure Price Action Guidelines & Gate 6 Anti-Patterns
- **Gate 6 Invariant**: Strictly **NO lagging indicators** (RSI, MACD, Stochastics, Bollinger Bands) on market price charts.
- **6 Core Setups**:
  1. `trend_pullback` (Trend continuation pullback to POI / FVG)
  2. `breakout_retest` (Breakout beyond key level with confirmed retest)
  3. `liquidity_sweep_reversal` (Turtle soup / liquidity purge & MSS)
  4. `range_fade` (Range high/low mean reversion)
  5. `false_breakout` (Failed breakout trap)
  6. `smc_a_sequence` (ICT classic sequence: HTF bias -> Liquidity sweep -> MSS -> FVG/OB retest)
- **3 Execution Models**:
  - `confirmation`: Wait for bar close confirmation.
  - `retest`: Limit or market entry on key POI boundary touch.
  - `limit_ce`: Limit entry at 50% Consequent Encroachment of FVG/OB.
- **A+ Scorecard Criteria (9 Points)**:
  - Minimum Grade A threshold: Score >= 7/9, minimum expected R:R >= 2.0:1.
  - Strict risk per trade: 0.25% to 0.50% equity.
- **No-Repaint Anchor (`confirmed_bar_time`)**:
  - All signals MUST anchor to closed bar timestamps. Repainting on unconfirmed bars is strictly forbidden.

## 4. Dual SQLite Architecture & Persistence
- **Main App DB (`data/charterm.sqlite`)** via Drizzle ORM (`lib/db/schema.ts`):
  - `kv`: Key-Value client storage (`assistant-ui` thread state, client settings keyed by `clientId`).
  - `trade_memories`: Long-term AI trade experience and heuristics.
  - `trading_signals`: Signal engine state, anchor bar `confirmed_bar_time`, scorecard details, MT5 ticket tracking, PnL, realized R:R.
- **Dedicated Candle DB (`data/market-history.sqlite`)**:
  - `historical_candles`: High-throughput time-series candle storage (WAL mode, index on `symbol, timeframe, time`).
- **Connection Engine (`lib/db/sqlite.ts`)**:
  - Built on `node:sqlite` with WAL mode enabled (`PRAGMA journal_mode = WAL`).
  - `getCachedStatement` with LRU cache (capacity: 200 statements) to eliminate prepared statement reallocation.

## 5. 17 AI Tools & AI SDK v7 Integration
All tools are defined in `lib/tools/` and cataloged in `lib/ai/prompts/constants.ts`:
1. `analyze_forex`
2. `compare_forex`
3. `economic_calendar`
4. `forex_session`
5. `forex_smc`
6. `forex_full`
7. `forex_correlation`
8. `forex_interpret`
9. `forex_web_analysis`
10. `show_plan`
11. `evaluate_plan`
12. `calculate_position_size`
13. `get_risk_exposure`
14. `get_trade_analytics`
15. `export_trade_journal`
16. `trade_memory`
17. `batch_scan_workflow` (Concurrent multi-pair scanner with minimum confluence filter and killzone validation via PtcRunner)

### AI Workflow Subsystems
- **PtcRunner (`lib/ai/workflow/ptc-runner.ts`)**: Plan-Then-Commit execution engine for reliable multi-step workflows.
- **TaskDag (`lib/ai/swarm/task-dag.ts`)**: Directed Acyclic Graph orchestrator for parallel tool execution.
- **GroundingGate (`lib/ai/grounding-gate.ts`)**: Anti-hallucination factual validation against live candle and calendar data.
- **SwarmCommittee (`lib/ai/prompts/swarm-committee.ts`)**: Multi-persona consensus (Risk Guardian, SMC Quant, Macro Analyst, Trading Psychologist).

## 6. Testing & Quality Gate Commands
Always verify changes with the following test commands:
```bash
bun test             # Run entire test suite (1386 tests across 153 files)
bun run test:bun     # Run bun-specific unit tests (risk calc, calendar, SMC bridge)
bun run test:forex   # Run forex domain integration suite (also aliased as test:gate)
bun run test:gate    # Alias for test:forex (domain integration suite)
bun run typecheck    # Validate TypeScript types without emit
bun run build        # Validate production build bundle
```
