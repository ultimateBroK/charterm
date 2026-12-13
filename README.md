<div align="center">

<img src="./public/favicon.svg" width="56" height="56" alt="Charterm" />

# Charterm — Research Desk

### Pure Price Action & Smart Money Trading Terminal · Local-First · Grounded AI Copilot

<p align="center">
  <a href="./docs/README.md"><b>Docs Portal</b></a> ·
  <a href="./docs/1-user-guide/overview.md"><b>User Guide</b></a> ·
  <a href="./docs/2-architecture/system-spec.md"><b>Architecture</b></a> ·
  <a href="./docs/2-architecture/tools-api.md"><b>13 Tools &amp; 47 APIs</b></a> ·
  <a href="./docs/3-operations/branding-packaging.md"><b>Brand &amp; Packaging</b></a>
</p>

<p align="center">
  <code>Pure-Rust Axum Server</code> ·
  <code>TanStack Start + React 19</code> ·
  <code>WebGL2 AuroraChart</code> ·
  <code>6 Rust Crates</code> ·
  <code>66 PanelUI Primitives</code> ·
  <code>Dual SQLite WAL</code> ·
  <code>2,274 Bun + 145 Rust Tests</code>
</p>

<br />

<img src="./docs/assets/hero-showcase.png" alt="Charterm Trading Terminal on AMOLED Obsidian showing XAUUSD M15 WebGL2 AuroraChart, docked drawing toolbar, and 230-degree ChallengeMeters" width="100%" />

</div>

<br />

**Charterm** is a personal, local-first Forex, Gold (`XAUUSD`), and Crypto research terminal built for disciplined Pure Price Action and ICT/Smart Money execution. Instead of bloated browser tabs and lagging oscillators, Charterm unifies five purpose-built workspaces, a GPU-instanced WebGL2 charting engine, a pure-Rust production HTTP/SSE/SPA server (`crates/charterm_server`), sub-millisecond Rust SMC math (`crates/charterm_core`), live MetaTrader 5 Native MCP, Propr.xyz and Gate.io portfolio telemetry, studio-mastered neural voice callouts (`crates/charterm_tts`), and an AI Copilot grounded in **13 unified server tools**.

---

## Why Charterm?

- **Zero-Lag WebGL2 Chart (`AuroraChart`)** — GPU-instanced SDF candlesticks, `Float64Array` timestamps (no 32-bit float jitter), a 24px OHLC telemetry bar, right-margin label rail, docked header drawing toolbar with OHLC magnet snap, and no-lookahead **Vela Bar Replay** (`0.5x`–`5x`).
- **Pure-Rust Server & Native Engine (`Cargo.toml`, 6 Crates)** — Production runs natively via `./target/release/charterm_server` (Axum `0.8` + Tokio + `rusqlite`), serving all **47 `/api/*` endpoints**, `/healthz`, and the static React SPA (`dist/client`) with zero Bun, `node_modules`, or Python runtime dependencies. `charterm_core` links directly as an `rlib` in production and exposes `<0.2 ms` FFI (`cdylib`) for Bun dev/tests.
- **Pure Price Action Discipline (Gate 6)** — Lagging-indicator clutter is banned on price charts by automated gates. Execute across **7 indicator presets** (incl. `orb_fvg`), **6 setups**, **3 execution models** (`confirmation`, `retest`, `limit_ce`), a **9-point A+ scorecard** (Grade A `>= 7/9`, strict engine execution gate `>= 8/9`), and **5-column no-repaint** signal anchoring.
- **PanelUI Obsidian Craft + Mastered Audio Desk** — Built on **66 PanelUI entries** (`@base-ui/react` + `tailwind-variants`) with concentric Tray/Panel geometry, 230° `ChallengeMeters` risk dials, a Web Audio mastering bus (**56 mastered MP3 cues** across **9 Playbook / 7 Trading sound packs**), and pure-Rust **Kokoro EN / Piper VI** neural voice callouts (`/api/audio/tts` via `charterm_tts`).
- **Grounded AI Copilot & Dual SQLite** — DeepSeek (`deepseek-flash`, thinking ON, `MAX_TOOL_STEPS = 8`) or local LM Studio orchestrated with `13` unified tools (`market_*`, `account_*`, `propr_account`, `trade_memory`), backed by two isolated WAL SQLite files (`charterm.sqlite` + `market-history.sqlite`).

---

## Visual Tour: 5 Purpose-Built Hubs

<p align="center">
  <img src="./docs/assets/hubs-showcase.png" alt="Charterm 2x2 showcase mosaic: Macro, Portfolio, Playbook, and AI Copilot" width="100%" />
</p>

| Route | Hub | Built For |
| :--- | :--- | :--- |
| `/` | **Trading Terminal** | SSR-prefetched `XAUUSD` `h1`. WebGL2 `AuroraChart` (24px OHLC telemetry bar, right-margin label rail, killzone ribbons, Playbook overlay toggle), **7 indicator presets** (incl. `orb_fvg`), docked header drawing toolbar (8 tools), Vela Bar Replay, collapsible `TerminalBottomDock` (Positions / History / News), collapsed-by-default `MtfHud` (10-TF confluence + EMA 89), avionics `ContextRail` with 230° `ChallengeMeters` & 24H session radar, 5-dot Workspace Compass Floating Dock, Watchlist (`/?tab=watchlist`), Overview (`/?tab=overview`). |
| `/macro` | **Macro & Intelligence** | Live FX Sessions + `SessionOrbitalDial`, 5 DST-aware ICT Killzones (`America/New_York`), Silver Bullet windows, UTC/UTC+7 dual timeline scrubber, Economic Calendar (`?tab=calendar`), and Pearson Log-Returns Correlation observatory (`?tab=correlation`). |
| `/portfolio` | **Portfolio & Quant** | Shared Account Spine, MT5 Live + Propr.xyz Live/Order Gateway + Prop Firm Reset Guard (`propr`, `goat`, `ftmo`, `the5ers`, `e8`, `custom`) + 20W `HeatmapChart` / `DayGrid` calendar (`/portfolio`), **Gate.io Finance** multi-wallet NAV, Gate Stocks/ETF, Dividends & Simple Earn (`?tab=gate`), Trade Journal & Backtest Lab (`?tab=backtest`), and **Shadow Audit** (`?tab=shadow`: 6 behavioral biases + counterfactual equity). |
| `/playbook` | **Price Action Playbook** | Consolidated 4-tab `Inspector` workspace (`H1 → M5`) — Live 8-Step PA Funnel (`/playbook`), unified 3-column **Pre-Trade Gate** (9-pt A+ Scorecard + Live Position Sizing + SOP Checklist + on-demand Anti-DCA Sheet at `?tab=pretrade`; legacy aliases `?tab=scorecard`, `?tab=sizing`), **Live Signals** multi-pair tracker (`?tab=live`), and **100-Trade Backtest** MAE/MFE audit (`?tab=backtest`; legacy alias `?tab=audit`). |
| `/chat` | **AI Copilot** | Solo or Swarm committee modes (`@assistant-ui/react`, AI SDK v7), DeepSeek / LM Studio, 12 unified slash commands (`/plan`, `/smc`, `/scan`, `/propr`, `/cal`, `/news`), PanelUI `Message` + reasoning-token `Usage` ring, **13 unified server tools**, and persistent `trade_memory`. |

> [!NOTE]
> Legacy routes (`/terminal`, `/analyze`, `/forecast`, `/overview`, `/watchlist`, `/sessions`, `/calendar`, `/correlation`, `/mt5`, `/backtest`, `/journal`, `/knowledge`, `/blog`, `/academy`) cleanly `308`-redirect via [`src/routes/$.tsx`](./src/routes/$.tsx).

<details>
<summary><b>Browse all 9 individual hub &amp; feature screenshots</b></summary>

<br />

| Trading Terminal (`/`) | Command Palette (`Ctrl+K`) |
| :---: | :---: |
| <img src="./docs/assets/screens/terminal.png" alt="Trading Terminal" width="100%" /> | <img src="./docs/assets/screens/command-palette.png" alt="PanelUI Command Palette" width="100%" /> |

| Macro &amp; Killzones (`/macro`) | Portfolio &amp; Risk Guard (`/portfolio`) |
| :---: | :---: |
| <img src="./docs/assets/screens/macro.png" alt="Macro & Sessions" width="100%" /> | <img src="./docs/assets/screens/portfolio.png" alt="Portfolio & Risk Guard" width="100%" /> |

| Gate.io Finance (`/portfolio?tab=gate`) | Shadow Audit (`/portfolio?tab=shadow`) |
| :---: | :---: |
| <img src="./docs/assets/screens/gate-finance.png" alt="Gate.io Finance Dashboard" width="100%" /> | <img src="./docs/assets/screens/shadow-audit.png" alt="Shadow Audit" width="100%" /> |

| Price Action Playbook (`/playbook`) | Pre-Trade Gate (`/playbook?tab=pretrade`) |
| :---: | :---: |
| <img src="./docs/assets/screens/playbook.png" alt="Price Action Playbook" width="100%" /> | <img src="./docs/assets/screens/pretrade-gate.png" alt="Playbook Pre-Trade Gate" width="100%" /> |

| AI Copilot (`/chat`) |
| :---: |
| <img src="./docs/assets/screens/copilot.png" alt="AI Copilot" width="75%" /> |

</details>

### Designed for Night Desks & Daylight Readability

<p align="center">
  <img src="./docs/assets/theme-split.png" alt="AMOLED Obsidian Dark vs Cool Paper Light split comparison on XAUUSD M15" width="100%" />
</p>

Switch instantaneously between **AMOLED Obsidian** (`#000000` true-black canvas with Electric Mint Emerald accents) and **Cool Paper** (warm bone light surfaces with Deep Teal ink)—both the PanelUI chrome and WebGL2 `AuroraChart` repaint in sync.

---

## Architecture at a Glance

```mermaid
flowchart LR
    subgraph Client["Browser · 5 Hubs · PanelUI (66 Entries)"]
        T["/ Terminal<br/>WebGL2 AuroraChart · Replay · Drawings"]
        M["/macro · /portfolio · /playbook"]
        C["/chat AI Copilot<br/>Solo & Swarm"]
    end

    subgraph Server["Prod: charterm_server (Pure-Rust Axum · 47 APIs + /healthz) | Dev: Rsbuild + Bun"]
        API["47 /api/* Endpoints<br/>Core (4) · Desk/ORB (19) · MT5 (9) · TG (6) · Gate (4) · Propr (5)"]
        WF["AI Engine<br/>13 Unified Tools · MAX_TOOL_STEPS=8 · DeepSeek / LM Studio"]
        AUD["Audio Desk<br/>Mastering Bus · 9 Packs · charterm_tts"]
    end

    subgraph Engines["Rust Workspace Crates & Storage"]
        FEED["MarketFeedHub<br/>MT5 MCP -> Gate WS -> Gate REST (<=2 req/s)"]
        SMC["charterm_core<br/>In-Process Rust rlib (prod) / cdylib FFI (<0.2ms)"]
        AUX["Rust Companion Binaries<br/>charterm_news · charterm_ws_bridge · charterm_julia"]
        DB["Dual SQLite (WAL)<br/>charterm.sqlite + market-history.sqlite"]
    end

    subgraph External["Integrations"]
        MT5["MetaTrader 5 Desktop<br/>Native MCP (:22345-22350)"]
        PROPR["Propr.xyz Gateway<br/>REST + ULID Orders + WS Bridge"]
        GATE["Gate.io v4 Read-Only<br/>Stocks/ETF · Earn · Spot · Futures"]
        LLM["DeepSeek (deepseek-flash)<br/>or LM Studio Local"]
        TG["Telegram Suite<br/>6 Alert & Pure-Rust PNG Chart Endpoints"]
    end

    T & M --> API
    C --> API
    API --> WF & AUD & FEED & SMC & AUX & DB
    WF --> LLM
    FEED --> MT5
    AUX --> PROPR
    API --> GATE
    API --> TG
```

---

## Before vs After Rust Migration

| Subsystem | Before (Bun / Node / Python Workers) | After (Pure-Rust `charterm_server` Workspace) |
| :--- | :--- | :--- |
| **Production Runtime** | `scripts/prod-server.ts` (`Bun.serve`) + `dist/server/index.js` SSR bundle | `./target/release/charterm_server` (Axum `0.8` + Tokio, static `dist/client` SPA, `/healthz`) |
| **API Layer** | `src/routes/api.$.ts` lazy TS modules (`app/api/*`) | All **47 `/api/*` endpoints** compiled natively in `crates/charterm_server` (`src/routes/api.$.ts` kept for `bun dev`) |
| **SQLite Persistence** | `node:sqlite` + Drizzle ORM (`lib/db/sqlite.ts`) | `rusqlite` bundled WAL in prod + 300s periodic WAL checkpoint (`MainDb` / `CandleDb`), sharing the exact same DB files |
| **SMC & ORB Engine** | TS in-memory (`~1 ms`) or Bun FFI `dlopen` (`<0.2 ms`) | `crates/charterm_core` linked directly (`rlib`) in `charterm_server` + `cdylib` (`1.3M`) for Bun FFI |
| **Telegram PNG Charts** | `grammy` + Node `sharp` SVG→PNG | Pure-Rust SVG/PNG chart rasterizer (`charterm_server/src/charts/`) + `reqwest` |
| **Neural TTS** | Python Kokoro/Piper worker (`onnxruntime`) | Pure-Rust `crates/charterm_tts` (`623K`) NDJSON daemon (`dlopen libonnxruntime.so` + `libespeak-ng`) |
| **News & Propr WS** | TS fetchers & JS WebSocket wrapper | `crates/charterm_news` (`675K`, `libcurl` FFI, 20 sources) + `crates/charterm_ws_bridge` (`494K`) |
| **Local Decision Model** | Python PyTorch `Julia-1` | Pure-Rust `crates/charterm_julia` (`712K`) safetensors + BLAS inference |
| **Docker Runner** | Required Bun + `node_modules` + Python/PyTorch/`sharp` | `debian:bookworm-slim` with `charterm_server` + static `dist/client` (**zero Bun, zero Node, zero Python**) |

---

## Quick Start (Under 2 Minutes)

### 1. Pure-Rust Production Server (Recommended)

```bash
bun install
cp .env.example .env.local
# Add at least DEEPSEEK_API_KEY (or LMSTUDIO_BASE_URL for local LLM)
bun run start:prod   # Builds dist/client + Cargo release workspace, then starts ./target/release/charterm_server
```

### 2. Local Development (Rsbuild + TanStack Start)

```bash
bun dev              # Hot-reload UI & TS API routes on http://localhost:3000
```

Open **Trading Terminal** at [http://localhost:3000](http://localhost:3000) or **AI Copilot** at [http://localhost:3000/chat](http://localhost:3000/chat).

### 3. Docker (Production Single-Container)

```bash
docker build -t charterm:local .
docker run --rm -p 3000:3000 --env-file .env.local charterm:local
```

<details>
<summary><b>Tech Stack, Scripts &amp; Verification Commands</b></summary>

#### Stack Summary

| Layer | Implementation |
| :--- | :--- |
| **Frontend App** | TanStack Start (Rsbuild / Rspack) + React 19 + TypeScript 5.9 (built to static SPA `dist/client`) |
| **Runtimes** | **Rust** (`charterm_server` Axum production server, `charterm_core`, `charterm_tts`, `charterm_news`, `charterm_julia`, `charterm_ws_bridge`) + **Bun** (UI build, dev server, TS tests) |
| **Design System** | **PanelUI Web** (66 entries in `components/panelui/`, `@base-ui/react`, `tailwind-variants`, Tailwind CSS v4) · `Inter Variable` + `JetBrains Mono` |
| **Charts** | WebGL2 `AuroraChart` (GPU instanced SDF, `label-layer.ts`, Canvas 2D fallback) + SVG `CandlestickChart` + Recharts + `@xyflow/react` |
| **SMC Acceleration** | `crates/charterm_core` linked directly in `charterm_server` (`rlib`) and loaded via Bun `dlopen` (`cdylib`, `<0.2 ms` → TS `~1 ms`) |
| **AI & Chat** | `@assistant-ui/react`, AI SDK v7, DeepSeek (`deepseek-flash`, thinking ON, `MAX_TOOL_STEPS = 8`) / LM Studio, **13 unified server tools** |
| **Audio & TTS** | Web Audio mastering bus (**56 mastered MP3 cues**, 7 Trading / 9 Playbook packs) + `/api/audio/tts` (`charterm_tts` Kokoro EN / Piper VI) |
| **Database** | Dual SQLite WAL (`rusqlite` in Rust / `node:sqlite` + Drizzle in TS): `data/charterm.sqlite` (5 tables: `kv`, `trade_memories`, `trading_signals`, `gate_equity_snapshots`, `orb_fvg_signals`) + `data/market-history.sqlite` |
| **MT5, Propr, Gate & TG** | MT5 Native MCP (`:22345–22350`), `/api/mt5/events` SSE, Propr.xyz Live & ULID Orders (5 endpoints), Gate.io v4 Read-Only Finance (4 endpoints), Telegram (6 endpoints) |

#### Essential Commands

```bash
bun run start:prod                     # Build SPA + Rust workspace & launch charterm_server
bun run start:rust                     # Launch pre-built ./target/release/charterm_server
bun dev                                # Dev server (Rsbuild + TS API routes)
bun run build && bun run start         # Production Bun gzip-cached fallback server
bun run typecheck                      # tsc --noEmit
cargo test --workspace --locked        # Rust workspace suite (145 passed, 1 ignored)
bun test                               # Bun suite (2,274 tests across 256 files)
bun test scripts/verify-docs.test.ts   # Automated docs parity, link & asset checks
bun run test:forex                     # Forex domain integration gate (alias: test:gate)
bun run test:bun                       # Core Bun unit tests (risk, calendar, interpret, bridge)
bun run db:clean                       # Reset SQLite & default watchlist
bun run db:generate && bun run db:studio
bun run seed:forex                     # Seed historical candles
bun run package:brand                  # List 6 brand presets
bun run package:check                  # Validate brand, env & secrets hygiene
bun run package:dist                   # Production dist + dist-meta/product.json
bun run scripts/train-gate.ts          # Train optional logistic signal gate
./target/release/charterm_news         # Scrape 20 forex news sources (pure Rust)
```

</details>

---

## 13 Grounded AI Tools (`lib/tools/` & `crates/charterm_server/src/ai/tools/`)

AI Copilot responses cite live server tool cards directly (`MAX_TOOL_STEPS = 8`), using unified `<domain>_<action>` tools across Market, Account, Propr Prop-Firm, and Trade Memory.

<details>
<summary><b>View all 13 AI tools grouped by workflow</b></summary>

#### Market Structure, Playbook, Sessions & Macro (8 Tools)
| # | Tool | Capability |
| ---: | :--- | :--- |
| 1 | `market_analyze` | OHLC candles, ATR14, MTF Fib Pivots, Pattern S/R, Order Flow (`POC`/`VAH`/`VAL`/`VPOC`), HTF Levels, and live Buy/Sell TP/SL position evaluation |
| 2 | `market_smc` | Unified SMC/Price Action: `structure` (FVG/OB/BOS/Liquidity Sweeps/POI Rejections/P-D), `full` (5-TF Top-Down + Session + Calendar), `score` (0–100 Desk Score & 9-pt A+ Scorecard) |
| 3 | `market_playbook` | Pure Price Action Playbook 2026 & Quant Engine: `evaluate` (6 setups + 3 execution models + 9-pt scorecard), `backtest` (SQN, Wilson CI, MAE/MFE, session attribution), `signals` (SQLite lifecycle), `orb` (NY ORB+FVG) |
| 4 | `market_compare` | Base-100 normalized performance chart and/or Pearson log-return correlation matrix (2–6 symbols) |
| 5 | `market_scan` | Concurrent multi-pair/multi-TF SMC & Killzone scanner with structural entry/SL/TP levels |
| 6 | `market_session` | FX sessions, 5 DST-aware ICT Killzones (`America/New_York`), 3 Silver Bullet windows |
| 7 | `market_calendar` | TradingView / Biquote / FXEmpire economic events (`week`, `today`, `tomorrow`, `next_24h`, `upcoming_high`) |
| 8 | `market_news` | Aggregates 20 curated news portals (13 analysis portals + 7 hot news feeds incl. Telegram) |

#### Account Risk, Propr Prop-Firm & Trade Memory (5 Tools)
| # | Tool | Capability |
| ---: | :--- | :--- |
| 9 | `account_size` | Exact lot size from balance, risk `%` or USD, and SL distance (auto-pulls live Equity from MT5 or Propr) |
| 10 | `account_risk` | Aggregates open lots, margin level, floating drawdown, SL liquidity-pool exposure warnings, and Prop Guard warnings across MT5 or Propr |
| 11 | `account_journal` | Realized win rate, profit factor, R:R analytics, Shadow Audit behavioral bias scoring, and optional clean Markdown journal (`includeJournal`) |
| 12 | `propr_account` | Propr Prop-Firm inspector: Challenge/Funded accounts, Daily Loss & Max DD buffers, Profit Target, open positions with `dailyBreachPrice`/`drawdownBreachPrice`, and leverage limits |
| 13 | `trade_memory` | Persistent SQLite memory for setups, pattern probabilities, asset profiles, and post-trade lessons |

</details>

---

## Documentation Map

Start with the track that matches what you need right now — or browse the full [Docs Portal](./docs/README.md).

| Role | Start Here | What You'll Learn |
| :--- | :--- | :--- |
| **Trader** | [User Guide Overview](./docs/1-user-guide/overview.md) | 5 hubs, 7 presets, Vela Replay, drawings, 9 Playbook sound packs & Rust neural TTS |
| **MT5, Propr, Gate & TG** | [MT5, Gate Finance & Telegram](./docs/1-user-guide/mt5-telegram.md) | Native MCP (`22345–22350`), 230° `ChallengeMeters`, SSE trade events, Gate.io Finance, Propr.xyz, 6 Telegram APIs |
| **Discipline & Copilot** | [Discipline & Shadow Audit](./docs/1-user-guide/zen-wellness.md) · [Prompt Library](./docs/1-user-guide/prompts.md) · [Concepts](./docs/1-user-guide/concepts.md) | `MtfHud`, 9-pt A+ rules, 6 biases, copy-paste prompts for all 13 unified tools, ICT/SMC glossary |
| **Engineer** | [System Spec](./docs/2-architecture/system-spec.md) · [Tools & APIs](./docs/2-architecture/tools-api.md) · [Database](./docs/2-architecture/database.md) | Pure-Rust `charterm_server`, WebGL2 `AuroraChart`, 66 PanelUI entries, 47 REST APIs, Dual SQLite schema |
| **Operator** | [Workflows & Checks](./docs/3-operations/workflows.md) · [Brand & Packaging](./docs/3-operations/branding-packaging.md) | Tool pipelines `A–O`, 6 brand presets, Rust workspace, Docker/PWA, docs screenshot refresh |

> [!CAUTION]
> **Research & education only.** Charterm is a personal analytical terminal and does not provide financial advice or automated brokerage execution.
