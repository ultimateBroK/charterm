<div align="center">

<img src="./public/favicon.svg" width="56" height="56" alt="Charterm" />

# Charterm — Research Desk

### Pure Price Action & Smart Money Trading Terminal · Local-First · Grounded AI Copilot

<p align="center">
  <a href="./docs/README.md"><b>Docs Portal</b></a> ·
  <a href="./docs/1-user-guide/overview.md"><b>User Guide</b></a> ·
  <a href="./docs/2-architecture/system-spec.md"><b>Architecture</b></a> ·
  <a href="./docs/2-architecture/tools-api.md"><b>17 Tools &amp; 38 APIs</b></a> ·
  <a href="./docs/3-operations/branding-packaging.md"><b>Brand &amp; Packaging</b></a>
</p>

<p align="center">
  <code>TanStack Start</code> ·
  <code>React 19</code> ·
  <code>WebGL2 AuroraChart</code> ·
  <code>Rust FFI (&lt;0.2ms)</code> ·
  <code>54 PanelUI Primitives</code> ·
  <code>Dual SQLite WAL</code> ·
  <code>1,806 Tests</code>
</p>

<br />

<img src="./docs/assets/hero-showcase.png" alt="Charterm Trading Terminal on AMOLED Obsidian showing XAUUSD M15 WebGL2 AuroraChart, docked drawing toolbar, and 230-degree ChallengeMeters" width="100%" />

</div>

<br />

**Charterm** is a personal, local-first Forex, Gold (`XAUUSD`), and Crypto research terminal built for disciplined Pure Price Action and ICT/Smart Money execution. Instead of bloated browser tabs and lagging oscillators, Charterm unifies five purpose-built workspaces, a GPU-instanced WebGL2 charting engine, sub-millisecond Rust FFI structure math, live MetaTrader 5 Native MCP and Gate.io read-only portfolio telemetry, studio-mastered neural voice callouts, and an AI Copilot grounded in 17 server tools.

---

## Why Charterm?

- **Zero-Lag WebGL2 Chart (`AuroraChart`)** — GPU-instanced SDF candlesticks, `Float64Array` timestamps (no 32-bit float jitter), a 24px OHLC telemetry bar, right-margin label rail, docked header drawing toolbar with OHLC magnet snap, and no-lookahead **Vela Bar Replay** (`0.5x`–`5x`).
- **Sub-Millisecond Rust FFI Math** — `crates/charterm_core` loaded via Bun `dlopen` runs SMC scans & backtests in **`<0.2 ms`**, seamlessly failing over to TypeScript (`~1 ms`) and Python (`~600 ms`).
- **Pure Price Action Discipline (Gate 6)** — Lagging-indicator clutter is banned on price charts by automated gates. Execute across **6 setups**, **3 execution models** (`confirmation`, `retest`, `limit_ce`), a **9-point A+ scorecard** (Grade A `>= 7/9`, strict engine execution gate `>= 8/9`), and **5-column no-repaint** signal anchoring.
- **PanelUI Obsidian Craft + Mastered Audio Desk** — Built on **54 PanelUI primitives** (`@base-ui/react` + `tailwind-variants`) with concentric Tray/Panel geometry, 230° `ChallengeMeters` risk dials, a Web Audio mastering bus (**56 mastered MP3 cues** across **9 Playbook / 7 Trading sound packs**), and offline **Kokoro EN / Piper VI** neural voice callouts (`/api/audio/tts`).
- **Grounded AI Copilot & Dual SQLite** — DeepSeek (`deepseek-flash`, thinking ON) or local LM Studio orchestrated by `PtcRunner`, `TaskDag`, `GroundingGate`, and `SwarmCommittee`, backed by two isolated WAL SQLite files (`charterm.sqlite` + `market-history.sqlite`).

---

## Visual Tour: 5 Purpose-Built Hubs

<p align="center">
  <img src="./docs/assets/hubs-showcase.png" alt="Charterm 2x2 showcase mosaic: Macro, Portfolio, Playbook, and AI Copilot" width="100%" />
</p>

| Route | Hub | Built For |
| :--- | :--- | :--- |
| `/` | **Trading Terminal** | SSR-prefetched `XAUUSD` `h1`. WebGL2 `AuroraChart` (24px OHLC telemetry bar, right-margin label rail, killzone ribbons, Playbook overlay toggle), 6 indicator presets, docked header drawing toolbar (8 tools), Vela Bar Replay, collapsible `TerminalBottomDock` (Positions / History / News), collapsed-by-default `MtfHud` (10-TF confluence + EMA 89), avionics `ContextRail` with 230° `ChallengeMeters` & 24H session radar, 5-dot Workspace Compass Floating Dock, Watchlist (`/?tab=watchlist`), Overview (`/?tab=overview`). |
| `/macro` | **Macro & Intelligence** | Live FX Sessions + `SessionOrbitalDial`, 5 DST-aware ICT Killzones (`America/New_York`), Silver Bullet windows, UTC/UTC+7 dual timeline scrubber, Economic Calendar (`?tab=calendar`), and Pearson Log-Returns Correlation observatory (`?tab=correlation`). |
| `/portfolio` | **Portfolio & Quant** | Shared Account Spine, MT5 Live + Prop Firm Reset Guard (`goat`, `ftmo`, `the5ers`, `e8`, `custom`) + 20W `HeatmapChart` / `DayGrid` calendar (`/portfolio`), **Gate.io Finance** multi-wallet NAV, Gate Stocks/ETF, Dividends & Simple Earn (`?tab=gate`), Trade Journal & Backtest Lab (`?tab=backtest`), and **Shadow Audit** (`?tab=shadow`: 6 behavioral biases + counterfactual equity). |
| `/playbook` | **Price Action Playbook** | Consolidated 4-tab `Inspector` workspace (`H1 → M5`) — Live 8-Step PA Funnel (`/playbook`), unified 3-column **Pre-Trade Gate** (9-pt A+ Scorecard + Live Position Sizing + SOP Checklist + on-demand Anti-DCA Sheet at `?tab=pretrade`; legacy aliases `?tab=scorecard`, `?tab=sizing`), **Live Signals** multi-pair tracker (`?tab=live`), and **100-Trade Backtest** MAE/MFE audit (`?tab=backtest`; legacy alias `?tab=audit`). |
| `/chat` | **AI Copilot** | Solo or Swarm committee modes (`@assistant-ui/react`, AI SDK v7), DeepSeek / LM Studio, 12 unified slash commands (`/plan`, `/smc`, `/scan`, `/propr`, `/cal`, `/news`), PanelUI `Message` + reasoning-token `Usage` ring, 12 unified server tools, and persistent `trade_memory`. |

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
    subgraph Client["Browser · 5 Hubs · PanelUI (54 Primitives)"]
        T["/ Terminal<br/>WebGL2 AuroraChart · Replay · Drawings"]
        M["/macro · /portfolio · /playbook"]
        C["/chat AI Copilot<br/>Solo & Swarm"]
    end

    subgraph Server["TanStack Start + Bun Server (38 REST & SSE Routes)"]
        API["src/routes/api.$.ts<br/>Core (4) · Desk (16) · MT5 (8) · Gate (4) · Telegram (6)"]
        WF["AI Engine<br/>PtcRunner · TaskDag · GroundingGate · 17 Tools"]
        AUD["Audio Desk<br/>Mastering Bus · 9 Packs · /api/audio/tts"]
    end

    subgraph Engines["Local Engines & Storage"]
        FEED["MarketFeedHub<br/>MT5 MCP -> Gate WS -> Gate REST (<=2 req/s)"]
        SMC["SMC Core<br/>Rust FFI (<0.2ms) -> TS (~1ms) -> Python (~600ms)"]
        DB["Dual SQLite (WAL)<br/>charterm.sqlite + market-history.sqlite"]
    end

    subgraph External["Integrations"]
        MT5["MetaTrader 5 Desktop<br/>Native MCP (:22345-22350)"]
        GATE["Gate.io v4 Read-Only<br/>Stocks/ETF · Earn · Spot · Futures"]
        LLM["DeepSeek (deepseek-flash)<br/>or LM Studio Local"]
        TG["Telegram Suite (grammy + sharp)<br/>6 Alert & Chart Endpoints"]
    end

    T & M --> API
    C --> API
    API --> WF & AUD & FEED & SMC & DB
    WF --> LLM
    FEED --> MT5
    API --> GATE
    API --> TG
```

---

## Quick Start (Under 2 Minutes)

### 1. Local Development (Bun + Optional Pixi Python)

```bash
bun install
cp .env.example .env.local
# Add at least DEEPSEEK_API_KEY (or LMSTUDIO_BASE_URL for local LLM)
bun dev
```

Open **Trading Terminal** at [http://localhost:3000](http://localhost:3000) or **AI Copilot** at [http://localhost:3000/chat](http://localhost:3000/chat).

### 2. Docker (Production Single-Container)

```bash
docker build -t charterm:local .
docker run --rm -p 3000:3000 --env-file .env.local charterm:local
```

<details>
<summary><b>Tech Stack, Scripts &amp; Verification Commands</b></summary>

#### Stack Summary

| Layer | Implementation |
| :--- | :--- |
| **App Framework** | TanStack Start (Rsbuild / Rspack) + React 19 + TypeScript 5.9 |
| **Runtimes** | **Bun** (JS/TS, `prod-server.ts` gzip LRU) + **Pixi** (Python 3.13 scripts & TTS) |
| **Design System** | **PanelUI Web** (54 primitives in `components/panelui/`, `@base-ui/react`, `tailwind-variants`, Tailwind CSS v4) · `Inter Variable` + `JetBrains Mono` |
| **Charts** | WebGL2 `AuroraChart` (GPU instanced SDF, `label-layer.ts`, Canvas 2D fallback) + SVG `CandlestickChart` + Recharts + `@xyflow/react` |
| **SMC Acceleration** | Rust FFI (`crates/charterm_core` via Bun `dlopen`): `<0.2 ms` -> TS `~1 ms` -> Python `~600 ms` |
| **AI & Chat** | `@assistant-ui/react`, AI SDK v7, DeepSeek (`deepseek-flash`, thinking ON) / LM Studio, 17 server tools |
| **Audio & TTS** | Web Audio mastering bus (**56 mastered MP3 cues**, 7 Trading / 9 Playbook packs) + `/api/audio/tts` (`kokoro-onnx` EN, `piper-tts` VI) |
| **Database** | Dual SQLite (`node:sqlite`, WAL): `data/charterm.sqlite` (4 Drizzle tables incl. `gate_equity_snapshots`) + `data/market-history.sqlite` |
| **MT5, Gate & Telegram** | MT5 Native MCP (`:22345–22350`), `/api/mt5/events` SSE, Prop Firm Reset Guard, Gate.io v4 Read-Only Finance (4 endpoints), Telegram (`grammy` + `sharp`, 6 endpoints) |

#### Essential Commands

```bash
bun dev                              # Dev server (Rsbuild)
bun run build && bun run start       # Production build + Bun gzip-cached server
bun run typecheck                    # tsc --noEmit
bun test                             # Full suite (1,806 tests across 204 files)
bun test scripts/verify-docs.test.ts # Automated docs parity, link & asset checks
bun run test:forex                   # Forex domain integration gate (alias: test:gate)
bun run test:bun                     # Core Bun unit tests (risk, calendar, interpret, bridge)
bun run db:clean                     # Reset SQLite & default watchlist
bun run db:generate && bun run db:studio
bun run seed:forex                   # Seed historical candles
bun run package:brand                # List 6 brand presets
bun run package:check                # Validate brand, env & secrets hygiene
bun run package:dist                 # Production dist + dist-meta/product.json
bun run scripts/train-gate.ts        # Train optional logistic signal gate
pixi run fetch-news                  # Scrape 20 forex news sources
```

</details>

---

## 12 Grounded AI Tools (`lib/tools/`)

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
| **Trader** | [User Guide Overview](./docs/1-user-guide/overview.md) | 5 hubs, 6 presets, Vela Replay, drawings, 9 Playbook sound packs & neural TTS |
| **MT5, Gate & Prop Trader** | [MT5, Gate Finance & Telegram](./docs/1-user-guide/mt5-telegram.md) | Native MCP (`22345–22350`), 230° `ChallengeMeters`, SSE trade events, Gate.io Finance, 6 Telegram APIs |
| **Discipline & Copilot** | [Discipline & Shadow Audit](./docs/1-user-guide/zen-wellness.md) · [Prompt Library](./docs/1-user-guide/prompts.md) · [Concepts](./docs/1-user-guide/concepts.md) | `MtfHud`, 9-pt A+ rules, 6 biases, copy-paste prompts for all 17 tools, ICT/SMC glossary |
| **Engineer** | [System Spec](./docs/2-architecture/system-spec.md) · [Tools & APIs](./docs/2-architecture/tools-api.md) · [Database](./docs/2-architecture/database.md) | WebGL2 `AuroraChart`, 54 PanelUI primitives, Rust FFI, 38 REST APIs, Dual SQLite schema |
| **Operator** | [Workflows & Checks](./docs/3-operations/workflows.md) · [Brand & Packaging](./docs/3-operations/branding-packaging.md) | Tool pipelines `A–O`, 6 brand presets, `pixi.toml`, Docker/PWA, docs screenshot refresh |

> [!CAUTION]
> **Research & education only.** Charterm is a personal analytical terminal and does not provide financial advice or automated brokerage execution.
