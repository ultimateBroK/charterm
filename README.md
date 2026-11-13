<div align="center">

# Charterm — Research Desk
### Forex & Gold Terminal · AI Copilot (DeepSeek / LM Studio)

<p align="center">
  <a href="./docs/README.md"><b>Docs Index</b></a> •
  <a href="./docs/1-user-guide/overview.md"><b>User Guide</b></a> •
  <a href="./docs/2-architecture/system-spec.md"><b>Architecture</b></a> •
  <a href="./docs/3-operations/branding-packaging.md"><b>Brand & Packaging</b></a>
</p>

---

</div>

Personal trading terminal. 5 hubs (`/`, `/macro`, `/portfolio`, `/model-lab`, `/chat`). Pure Price Action + SMC. WebGL2 chart. Rust FFI math. MT5 MCP live feed. Dual SQLite. AI copilot with 17 tools.

---

## Tech Stack

| Layer | Stack |
|:---|:---|
| **App** | TanStack Start (Rsbuild / Rspack) + React 19 + TypeScript 5.9 |
| **Runtime** | **Bun** (JS/TS) + **Pixi** (Python scripts) |
| **Chat UI** | `@assistant-ui/react` + `@assistant-ui/react-ai-sdk` + AI SDK v7 + `@tool-ui/*` |
| **AI Models** | DeepSeek (`deepseek-flash` default, thinking ON, default effort `high`, env override `max`) + LM Studio (local OpenAI-compat, tools off) |
| **AI Workflow** | `PtcRunner` (Plan-Then-Commit), `TaskDag`, `GroundingGate`, `SwarmCommittee` |
| **SMC Core** | Rust FFI (`crates/charterm_core` via Bun `dlopen`): Rust FFI (<0.2ms) -> TS (~1ms) -> Python `scripts/smc_scanner.py` (~600ms) |
| **Charts** | WebGL2 `AuroraChart` (GPU instanced SDF, `label-layer.ts`, Canvas 2D fallback) + SVG `CandlestickChart` + `PanelUI` + Recharts + `@xyflow/react` |
| **Database** | Dual SQLite (`node:sqlite`, WAL): `data/charterm.sqlite` (Drizzle ORM) + `data/market-history.sqlite` (`historical_candles`) |
| **Feeds** | `MarketFeedHub`: MT5 Local MCP -> Gate Spot/TradFi WS -> Gate REST (2 req/s token bucket), SSE `/api/desk/candle-stream` |
| **MT5 & Alerts** | MT5 Native MCP (ports 22345–22350), Prop Firm Reset Guard (Goat, FTMO, The5ers, E8), Webhook, Telegram (`grammy` + `sharp`) |
| **UI & PWA** | Tailwind CSS v4, AMOLED Obsidian flat (`#000000`), `motion/react`, `public/sw.js` |

---

## Setup & Run

```bash
bun install
cp .env.example .env.local
# Edit .env.local:
# DEEPSEEK_API_KEY=sk-...
# LMSTUDIO_BASE_URL=http://localhost:1234/v1
# LAN_ACCESS_PIN=...
# MT5_MCP_API_KEY=...
# MT5_WEBHOOK_SECRET=...
# TELEGRAM_BOT_TOKEN=...
# TELEGRAM_CHAT_ID=...
bun dev
```

Terminal: [http://localhost:3000](http://localhost:3000) · Chat: [http://localhost:3000/chat](http://localhost:3000/chat)

---

## 5 Hubs

| Route | Hub | What inside |
|:---|:---|:---|
| `/` | **Trading Terminal** | SSR prefetch `XAUUSD` `m15`. WebGL2 `AuroraChart`, Vela Bar Replay (`0.5x`–`5x`, no lookahead), Drawing tools (`trendline`, `horizontal`, `fvg_box`, `position_long/short`, `measure`, magnet `off/weak/strong`), Strategy Dock (6 setups, 3 execution models), MT5 bottom tray, `AdhdMtfHud` (10-TF confluence + EMA 89 + killzone), Watchlist (`/?tab=watchlist`), Market Overview (`/?tab=overview`). |
| `/macro` | **Macro & Intelligence** | FX Sessions + ICT Killzones (DST-aware `America/New_York`, Silver Bullet, UTC/UTC+7 dual clock), Economic Calendar (`/macro?tab=calendar`, Forex Factory / FXEmpire + stale cache fallback), Pearson Log-Returns Correlation (`/macro?tab=correlation`). |
| `/portfolio` | **Portfolio & Quant** | MT5 Live + Risk Guard (`/portfolio`), Trade Journal & Backtest (`/portfolio?tab=backtest`), **Shadow Audit** (`/portfolio?tab=shadow`: 6 behavioral biases + counterfactual equity + `ShadowTradeInspectionDialog`). |
| `/model-lab` | **Price Action Playbook** | Live 8-stage funnel (`/api/desk/playbook`) from `price-action-playbook-2026.md` on `XAUUSD`, `EURUSD`, `GBPUSD`, `USDJPY`, `BTCUSD`. Tabs: Funnel (`/model-lab`), 9-pt Scorecard (`?tab=scorecard`), Lot & Anti-DCA (`?tab=sizing`), 100-trade MAE/MFE audit (`?tab=audit`). `/playbook` 308-redirects here. |
| `/chat`, `/chat/$threadId` | **AI Copilot** | Full-screen or drawer (`@assistant-ui/react`), DeepSeek / LM Studio, 17 server tools, `trade_memory`. |

> [!NOTE]
> Legacy routes (`/terminal`, `/analyze`, `/forecast`, `/overview`, `/watchlist`, `/sessions`, `/calendar`, `/correlation`, `/mt5`, `/backtest`, `/journal`, `/knowledge`, `/blog`, `/academy`) 308-redirect in `src/routes/$.tsx`. `/playbook` 308-redirects in `src/routes/_desk.playbook.tsx`.

---

## 17 AI Tools (`lib/tools/`)

| # | Tool | What it does |
|---:|:---|:---|
| 1 | `analyze_forex` | OHLC candles, ATR, Fib Auto Pivots, Pattern S/R, optional position check |
| 2 | `compare_forex` | Base-100 normalized comparison across 2–4 symbols (timestamp intersection) |
| 3 | `economic_calendar` | Forex Factory / FXEmpire calendar (`week`, `today`, `tomorrow`, `next_24h`, `upcoming_high`) |
| 4 | `forex_session` | FX sessions, 5 ICT Killzones (`America/New_York`), 3 Silver Bullet windows |
| 5 | `forex_smc` | Swings, FVG, OB, BOS/CHoCH, Liquidity (BSL/SSL), Premium/Discount + OTE |
| 6 | `forex_full` | Parallel one-shot: `SMC` + `Session` + `Calendar` |
| 7 | `forex_correlation` | Pearson log-return correlation matrix (2–6 symbols) |
| 8 | `forex_interpret` | Desk Score (0–100) + regime + alignment (AI + deterministic fallback) |
| 9 | `forex_web_analysis` | Scrape 20 news sources (13 analysis portals + 7 hot news feeds) |
| 10 | `show_plan` | Render step-by-step plan card before multi-step work |
| 11 | `evaluate_plan` | Check buy/sell entry, SL, TP against live series & PA |
| 12 | `calculate_position_size` | Exact lot size from account balance, risk % or USD, and SL distance |
| 13 | `get_risk_exposure` | Total lots, margin level, floating DD across open MT5 positions |
| 14 | `get_trade_analytics` | Win rate, profit factor, realized R:R from MT5 closed history |
| 15 | `export_trade_journal` | Export MT5 closed trades to Markdown journal |
| 16 | `trade_memory` | Read/write trade lessons, pattern probabilities, asset profiles in SQLite |
| 17 | `batch_scan_workflow` | Concurrent scan of 1–10 targets via `PtcRunner`, filter by confluence & killzone |

---

## Scripts

```bash
bun dev                         # Dev server (Rsbuild)
bun run build                   # Production build
bun run typecheck               # tsc --noEmit
bun test                        # Full test suite (1386 tests / 153 files)
bun run test:bun                # Bun unit tests (risk calc, calendar, interpret, python bridge)
bun run test:forex              # Forex domain integration tests (alias: test:gate)
bun run db:clean                # Wipe & reset SQLite + default watchlist
bun run db:generate             # Generate Drizzle migrations
bun run db:studio               # Drizzle Studio
bun run seed:forex              # Seed candle history
bun run package:brand           # List 6 brand presets
bun run package:check           # Check brand, env defaults, secrets hygiene
bun run package:dist            # Build prod dist + dist-meta/product.json
bun run scripts/train-gate.ts   # Train logistic signal gate (models/signal-gate.json)
pixi run fetch-news             # Scrape forex news (scripts/fetch_forex_news.py)
```

Docker:
```bash
docker build -t charterm:local .
docker run --rm -p 3000:3000 --env-file .env.local charterm:local
```

---

## Docs Map

| Area | File | Topic |
|:---|:---|:---|
| Index | [docs/README.md](./docs/README.md) | Full docs tree & links |
| User | [docs/1-user-guide/overview.md](./docs/1-user-guide/overview.md) | 5 Hubs, AuroraChart, Replay, Drawings, Shadow Audit, Playbooks |
| User | [docs/1-user-guide/mt5-telegram.md](./docs/1-user-guide/mt5-telegram.md) | MT5 MCP (22345–22350), Prop Firm Reset Guard, 7 Telegram APIs |
| User | [docs/1-user-guide/zen-wellness.md](./docs/1-user-guide/zen-wellness.md) | `AdhdMtfHud`, 9-pt A+ discipline, Shadow Audit biases, Risk Guard |
| User | [docs/1-user-guide/prompts.md](./docs/1-user-guide/prompts.md) | 4-part prompt formula & copy-paste prompts for 17 tools |
| User | [docs/1-user-guide/concepts.md](./docs/1-user-guide/concepts.md) | ICT/SMC, Market Schedule, 6 setups, 3 execution models, 6 biases |
| Arch | [docs/2-architecture/system-spec.md](./docs/2-architecture/system-spec.md) | AuroraChart WebGL2, PanelUI, Replay, Drawings, Rust FFI, MarketFeedHub |
| Arch | [docs/2-architecture/tools-api.md](./docs/2-architecture/tools-api.md) | 17 AI tools, 31 REST APIs, `PtcRunner`/`TaskDag`/`GroundingGate` |
| Arch | [docs/2-architecture/database.md](./docs/2-architecture/database.md) | Dual SQLite (`charterm.sqlite` + `market-history.sqlite`), LRU cache |
| Ops | [docs/3-operations/workflows.md](./docs/3-operations/workflows.md) | Pipelines A–O, MT5/Telegram checks, tests, anti-patterns |
| Ops | [docs/3-operations/branding-packaging.md](./docs/3-operations/branding-packaging.md) | 6 brand presets, packaging CLI, Pixi env, offline HTML, Docker/PWA |

> [!CAUTION]
> Research & education only. Not financial advice.
