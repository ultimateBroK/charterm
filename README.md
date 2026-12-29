<div align="center">

<img src="./public/favicon.svg" width="56" height="56" alt="Charterm" />

# Charterm: Research Desk

### Pure Price Action & Smart Money Trading Terminal (Local-First, Grounded AI Assistant)

<p align="center">
  <a href="./docs/README.md"><b>Docs Portal</b></a>,
  <a href="./docs/1-user-guide/overview.md"><b>User Guide</b></a>,
  <a href="./docs/2-architecture/system-spec.md"><b>Architecture</b></a>,
  <a href="./docs/2-architecture/tools-api.md"><b>12 Tools &amp; 50 APIs</b></a>,
  <a href="./docs/3-operations/branding-packaging.md"><b>Brand &amp; Packaging</b></a>,
  <a href="./DESIGN.md"><b>Design System</b></a>
</p>

<p align="center">
  <code>Pure-Rust Axum Server</code>
  <code>TanStack Start + React 19</code>
  <code>@auroragl WebGL2</code>
  <code>7 Rust Crates</code>
  <code>68 PanelUI Primitives</code>
  <code>Dual SQLite WAL</code>
  <code>2,204 Bun + 278 Rust + 8 E2E Tests</code>
</p>

<br />

<img src="./docs/assets/hero-showcase.png" alt="Charterm Trading Terminal on AMOLED Obsidian showing XAUUSD M15 WebGL2 AuroraChart, docked drawing toolbar, and 230-degree ChallengeMeters" width="100%" />

</div>

<br />

**Charterm** is a personal, local-first Forex, Gold (`XAUUSD`), and Crypto research terminal built for disciplined Pure Price Action and ICT/Smart Money execution. Instead of bloated browser tabs and lagging oscillators, Charterm unifies dedicated workspaces, a GPU-instanced WebGL2 charting engine, a pure-Rust production HTTP/SSE/SPA server (`crates/charterm_server`), sub-millisecond Rust SMC math (`crates/charterm_core`), live MetaTrader 5 Native MCP, Propr.xyz and Gate.io portfolio telemetry, studio-mastered neural voice callouts (`crates/charterm_tts`), and an AI Copilot grounded in **12 unified server tools**.

---

## Why Charterm?

- **[Workspace packages](packages/README.md)** include six private libraries for market data, risk, analytics, trading UI, streaming and time formatting.
- **Extracted `@auroragl/*` WebGL2 Chart (`@auroragl/core`, `sessions`, `react`, `ui`)**: GPU-instanced SDF rendering, **13 series styles** (incl. `heikin_ashi`), `Float64Array` timestamps (no 32-bit float jitter), floating pill dock with **19 drawing tools** (6 groups, OHLC magnet snap, marquee multi-select & batch quickbar), **Trend Signals Pro** (`trend_signals`), `Alt+V` quick hide-all, and no-lookahead **Vela Bar Replay** (`0.5x`–`5x`).
- **Pure-Rust Server & Native Engine (`Cargo.toml`, 7 Crates)**: Production runs natively via `./target/release/charterm_server` (Axum `0.8` + Tokio + `rusqlite`), serving all **50 `/api/*` endpoints**, `/healthz`, `/readyz`, `/metrics`, and the static React SPA (`dist/client`) with zero Bun, `node_modules`, or Python runtime dependencies. `charterm_core` links directly as an `rlib` in production and exposes `<0.2 ms` FFI (`cdylib`) for Bun dev/tests; `charterm_curl` shares hardened `libcurl` HTTP/WS FFI across `server`, `news`, and `ws_bridge`.
- **Pure Price Action Discipline (Gate 6)**: Lagging-indicator clutter is banned on price charts by automated gates. Execute across **7 indicator presets** (`8` curated active keys across `13` `IndicatorKey` entries incl. `trend_signals`), **6 setups**, **3 execution models** (`confirmation`, `retest`, `limit_ce`), a **9-point A+ scorecard** (Grade A `>= 7/9`, strict engine execution gate `>= 8/9`), and **5-column no-repaint** signal anchoring.
- **PanelUI Obsidian Craft + Mastered Audio Desk**: Built on **68 PanelUI entries** (`@base-ui/react` + `tailwind-variants`), frosted AMOLED obsidian & sharpened light-mode tokens ([`DESIGN.md`](./DESIGN.md)), global `textScale` (`compact | standard | large`), 230° `ChallengeMeters` risk dials, a Web Audio mastering bus (**7 Trading sound packs**), and pure-Rust **Kokoro EN / Piper VI** neural voice callouts (`/api/audio/tts` via `charterm_tts`).
- **Grounded AI Copilot & Dual SQLite**: DeepSeek (`deepseek-flash`, thinking ON, `MAX_TOOL_STEPS = 8`) or Google AI Studio (`gemini-4-hydrogen`) orchestrated with `12` unified tools (`market_*`, `account_*`, `propr_account`, `trade_memory`), backed by two isolated WAL SQLite files (`charterm.sqlite` + `market-history.sqlite`).

---

## Visual Tour: Core Hubs

<p align="center">
  <img src="./docs/assets/hubs-showcase.png" alt="Charterm showcase mosaic: Macro, Portfolio, and AI Copilot" width="100%" />
</p>

| Route | Hub | Built For |
| :--- | :--- | :--- |
| `/` | **Trading Terminal** | SSR-prefetched `XAUUSD` `h1`. `@auroragl/*` WebGL2 `AuroraChart` (**13 series styles** incl. `heikin_ashi`, borderless scale insets, corner scale menu), **7 indicator presets** (`8` active keys incl. `trend_signals`, `Alt+V` hide-all), floating pill dock (**19 drawing tools** + marquee batch ops), Vela Bar Replay, collapsible `TerminalBottomDock` (dock height lock & smooth glide), vault door loader, collapsed-by-default `MtfHud`, avionics `ContextRail` with 230° `ChallengeMeters`, mobile chart HUD & compact legend tray, Watchlist (`/?tab=watchlist`), Overview (`/?tab=overview`). |
| `/macro` | **Macro & Intelligence** | PanelUI-standardized hub on **local `UTC+7`**: live FX Sessions + `SessionOrbitalDial`, 5 DST-aware ICT Killzones (`America/New_York`), Silver Bullet windows, Economic Calendar (**Biquote** default, `fxempire` fallback, `?tab=calendar`), responsive mobile briefing sheet, and Pearson Log-Returns Correlation observatory (`?tab=correlation`). |
| `/portfolio` | **Portfolio & Quant** | Compact 2×2 sticky mobile `AccountSpine`, MT5 Live + Propr.xyz Live/Order Gateway + Prop Firm Reset Guard (`propr`, `goat`, `ftmo`, `the5ers`, `e8`, `custom`, auto-save settings) + 2×2 `PulseBand` + 20W `HeatmapChart` / `DayGrid` calendar + symmetric signed radar (`/portfolio`), **Gate.io Finance** (`?tab=gate`), Trade Journal & Backtest Lab (`?tab=backtest`), and modularized **Shadow Audit** (`?tab=shadow`: 6 behavioral biases + mobile card ledger + unclipped M30 inspection). |
| `/chat` | **AI Copilot** | Solo or Swarm committee modes (`@assistant-ui/react`, AI SDK v7), DeepSeek / Google AI Studio, 12 unified slash commands (`/plan`, `/smc`, `/scan`, `/propr`, `/cal`, `/news`), PanelUI `Message` + reasoning-token `Usage` ring, **12 unified server tools**, and persistent `trade_memory`. |
| `/blog` | **Research Blog** | 42 long-form trading craft, prop-firm, AI philosophy, and market-microstructure essays with interactive PanelUI diagrams. |

> [!NOTE]
> Legacy routes (`/terminal`, `/analyze`, `/forecast`, `/overview`, `/watchlist`, `/sessions`, `/calendar`, `/correlation`, `/mt5`, `/backtest`, `/journal`, `/knowledge`, `/blog`, `/academy`) cleanly `308`-redirect via [`src/routes/$.tsx`](./src/routes/$.tsx).

<details>
<summary><b>Browse individual hub &amp; feature screenshots</b></summary>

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

| AI Copilot (`/chat`) |
| :---: |
| <img src="./docs/assets/screens/copilot.png" alt="AI Copilot" width="75%" /> |

</details>

### Designed for Night Desks & Daylight Readability

<p align="center">
  <img src="./docs/assets/theme-split.png" alt="AMOLED Obsidian Dark vs Cool Paper Light split comparison on XAUUSD M15" width="100%" />
</p>

Switch instantaneously between **AMOLED Obsidian** (`#000000` frosted canvas with Electric Mint Emerald accents) and **Cool Paper** (sharpened bone-paper light surfaces with Deep Teal ink); both the PanelUI chrome and WebGL2 `AuroraChart` repaint in sync.

### Mobile Experience (390×844 @2x)

<p align="center">
  <img src="./docs/assets/mobile-showcase.png" alt="Charterm mobile responsive layouts across Terminal, Macro UTC+7, Portfolio 2x2 AccountSpine, and Shadow Audit" width="100%" />
</p>

---

## Architecture at a Glance

```mermaid
flowchart LR
    subgraph Client["Browser: 5 Hubs, PanelUI (67 Entries), @auroragl/*"]
        T["/ Terminal<br/>@auroragl WebGL2: 13 Styles, 19 Tools, Replay"]
        M["/macro (UTC+7), /portfolio, /blog"]
        C["/chat AI Copilot<br/>Solo & Swarm"]
    end

    subgraph Server["Prod: charterm_server (Pure-Rust Axum, 50 APIs + /healthz + /readyz) / Dev: Rsbuild + Bun"]
        API["50 /api/* Endpoints<br/>Core/Sys/Audio (5), Desk/ORB (18), MT5 (9), TG (6), Gate (6), Propr (6)"]
        WF["AI Engine<br/>12 Unified Tools, MAX_TOOL_STEPS=8, DeepSeek / Google AI Studio"]
        AUD["Audio Desk<br/>Mastering Bus, 7 Packs, charterm_tts"]
    end

    subgraph Engines["Rust Workspace (7 Crates) & Storage"]
        FEED["MarketFeedHub<br/>MT5 MCP -> Gate WS -> Gate REST (<=2 req/s)"]
        SMC["charterm_core<br/>In-Process Rust rlib (prod) / cdylib FFI (<0.2ms)"]
        AUX["Companion Crates & Binaries<br/>charterm_curl, charterm_news, charterm_ws_bridge, charterm_julia"]
        DB["Dual SQLite (WAL)<br/>charterm.sqlite + market-history.sqlite"]
    end

    subgraph External["Integrations"]
        MT5["MetaTrader 5 Desktop<br/>Native MCP (:22345-22350)"]
        PROPR["Propr.xyz Gateway<br/>REST + ULID Orders + WS Bridge"]
        GATE["Gate.io v4 Read-Only<br/>Stocks/ETF, Earn, Spot, Futures"]
        LLM["DeepSeek (deepseek-flash)<br/>or Google AI Studio (gemini-4-hydrogen)"]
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
| **Production Runtime** | `Bun.serve` + `dist/server/index.js` SSR bundle (retired) | `./target/release/charterm_server` (Axum `0.8` + Tokio, static `dist/client` SPA, `/healthz`) |
| **API Layer** | `src/routes/api.$.ts` lazy TS modules (`app/api/*`) | All **50 `/api/*` endpoints** compiled natively in `crates/charterm_server` (`bun run dev` proxies `/api` to Rust `:3001`) |
| **SQLite Persistence** | `node:sqlite` + Drizzle ORM (`lib/db/sqlite.ts`) | `rusqlite` bundled WAL + 300s periodic WAL checkpoint (`MainDb` / `CandleDb`), migrating via `drizzle/*.sql` |
| **SMC & ORB Engine** | TS in-memory (`~1 ms`) or Bun FFI `dlopen` (`<0.2 ms`) | `crates/charterm_core` linked directly (`rlib`) in `charterm_server` + `cdylib` (`1.3M`) for Bun FFI |
| **Telegram PNG Charts** | `grammy` + Node `sharp` SVG→PNG | Pure-Rust SVG/PNG chart rasterizer (`charterm_server/src/charts/`) + `reqwest` |
| **Neural TTS** | Python Kokoro/Piper worker (`onnxruntime`) | Pure-Rust `crates/charterm_tts` (`623K`) NDJSON daemon (`dlopen` / `LoadLibraryExW` for ONNX Runtime + eSpeak NG) |
| **News & Propr WS** | TS fetchers & JS WebSocket wrapper | `crates/charterm_news` (`675K`, `libcurl` FFI, 20 sources) + `crates/charterm_ws_bridge` (`494K`) |
| **Shared `libcurl` FFI** | Duplicated C bindings per crate | `crates/charterm_curl` shared HTTP/WS FFI crate |
| **Local Decision Model** | Python PyTorch `Julia-1` | Pure-Rust `crates/charterm_julia` (`Julia-2-Flash` Qwen3.5 hybrid, packed int4/int8 `text.safetensors`, AVX2+FMA) |
| **Docker Runner** | Required Bun + `node_modules` + Python/PyTorch/`sharp` | `debian:bookworm-slim` with `charterm_server` + static `dist/client` (**zero Bun, zero Node, zero Python**) |

---

## Quick Start (Under 2 Minutes)

### 1. Pure-Rust Production Server (Recommended)

```bash
bun install
cp .env.example .env.local
# Add at least DEEPSEEK_API_KEY or GEMINI_API_KEY
bun run start:prod   # Builds dist/client + Cargo release workspace, then starts ./target/release/charterm_server
```

### 2. Local Development (Rust Backend + Rsbuild UI)

```bash
bun dev              # Launches charterm_server (:3001) + rsbuild dev (:3000) proxying /api & /healthz
```

Open **Trading Terminal** at [http://localhost:3000](http://localhost:3000) or **AI Copilot** at [http://localhost:3000/chat](http://localhost:3000/chat).

> [!TIP]
> **Per-OS Setup (Linux / macOS / Windows):** See [`docs/3-operations/platform-setup.md`](./docs/3-operations/platform-setup.md) for prerequisites, Homebrew `.dylib` overrides (`CHARTERM_ORT_LIB`, `CHARTERM_ESPEAK_LIB`, `CHARTERM_CURL_LIB`), Windows `.exe`/`.dll` + PowerShell notes, and MT5 connectivity.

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
| **Runtimes** | **Rust** (7 crates: `charterm_server`, `charterm_core`, `charterm_curl`, `charterm_tts`, `charterm_news`, `charterm_julia`, `charterm_ws_bridge`) + **Bun** (UI build, dev server, TS tests) |
| **Design System** | **PanelUI Web** (68 entries in `components/panelui/`, `@base-ui/react`, `tailwind-variants`, Tailwind CSS v4), `Inter Variable` + `JetBrains Mono`, [`DESIGN.md`](./DESIGN.md) |
| **Charts** | **`@auroragl/{core,sessions,react,ui}`** WebGL2 `AuroraChart` (13 series styles incl. `heikin_ashi`, 19 drawing tools, Canvas 2D fallback) + SVG `CandlestickChart` + Recharts + `@xyflow/react` |
| **SMC Acceleration** | `crates/charterm_core` linked directly in `charterm_server` (`rlib`) and loaded via Bun `dlopen` (`cdylib`, `<0.2 ms` → TS `~1 ms`) |
| **AI & Chat** | `@assistant-ui/react`, AI SDK v7, DeepSeek (`deepseek-flash`, thinking ON, `MAX_TOOL_STEPS = 8`) / Google AI Studio (`gemini-4-hydrogen`), **12 unified server tools** |
| **Audio & TTS** | Web Audio mastering bus (7 Trading packs) + `/api/audio/tts` (`charterm_tts` Kokoro EN / Piper VI) |
| **Database** | Dual SQLite WAL (`rusqlite` in Rust, DDL in `drizzle/*.sql`): `data/charterm.sqlite` (8 tables: `kv`, `trade_memories`, `trading_signals`, `signal_state_events`, `gate_equity_snapshots`, `orb_fvg_signals`, `execution_audit_log`, `execution_idempotency_keys`) + `data/market-history.sqlite` |
| **MT5, Propr, Gate & TG** | MT5 Native MCP (`:22345–22350`), `/api/mt5/events` SSE, Propr.xyz Live & ULID Orders (6 endpoints), Gate.io v4 Read-Only Finance (4 endpoints), Telegram (6 endpoints) |

#### Essential Commands

```bash
bun run start:prod                     # Build SPA + Rust workspace & launch charterm_server(.exe)
bun run start:rust                     # Launch pre-built target/release/charterm_server(.exe)
bun dev                                # Dev launcher (charterm_server :3001 + rsbuild dev :3000)
bun run build && bun run start         # Build dist/client & launch Rust server (alias for start:rust)
bun run packages:build                 # Build all @auroragl/* and @charterm/* workspaces
bun run build:rust                     # cargo build --release --workspace --locked
bun run typecheck                      # tsc --noEmit
bun run test:all                       # Full Bun + Cargo workspace suite
bun run test:unit                      # Pure domain/hook unit tests (lib/, hooks/)
bun run test:ui                        # React SSR, AuroraChart & UI guardrail tests
bun run test:docs                      # Automated docs parity, link & asset checks
cargo test --workspace --locked        # Rust workspace suite (278 passed, 0 failed, 1 ignored across 38 test binaries)
bun test                               # Bun suite (2,204 tests across 267 files; 2,204 pass, 0 fail)
bun run test:forex                     # Forex domain integration gate (alias: test:gate)
bun run test:bun                       # Core Bun unit tests (risk, calendar, interpret, bridge)
bun run db:clean                       # Reset SQLite & default watchlist
bun run package:brand                  # List 6 brand presets
bun run package:check                  # Validate brand, env & secrets hygiene
bun run package:dist                   # Production dist + dist-meta/product.json
bun run scripts/train-gate.ts          # Train optional logistic signal gate
./target/release/charterm_news         # Scrape 20 forex news sources (pure Rust)
```
*Linux verification on 2026-12-26: 278 Rust tests (0 fail, 1 ignored live Propr trial), 8 Playwright E2E tests (0 fail), and 2,204/2,204 Bun tests passed (0 fail, 267 files), with `check:any` at 0 handwritten `any`. See `GATES.md`.*

</details>

---

## 12 Grounded AI Tools (`crates/charterm_server/src/ai/tools/`)

AI Copilot responses cite live server tool cards directly (`MAX_TOOL_STEPS = 8`), using unified `<domain>_<action>` tools across Market, Account, Propr Prop-Firm, and Trade Memory.

<details>
<summary><b>View all 12 AI tools grouped by workflow</b></summary>

#### Market Structure, Sessions & Macro (7 Tools)
| # | Tool | Capability |
| ---: | :--- | :--- |
| 1 | `market_analyze` | OHLC candles, ATR14, MTF Fib Pivots, Pattern S/R, Order Flow (`POC`/`VAH`/`VAL`/`VPOC`), HTF Levels, and live Buy/Sell TP/SL position evaluation |
| 2 | `market_plan` | Pure Price Action & S/R: `full` (5-TF Top-Down H4–M5 + S/R + Pivot Fib + Session + Calendar + Score), `structure` (swing HH/HL/LH/LL, S/R flip/touches, candle anatomy), `score` (0–100 PA & S/R Confluence) | PA Plan / PA / Interpret Card |
| 3 | `market_compare` | Base-100 normalized performance chart and/or Pearson log-return correlation matrix (2–6 symbols) |
| 4 | `market_scan` | Concurrent multi-pair/multi-TF SMC & Killzone scanner with structural entry/SL/TP levels |
| 5 | `market_session` | FX sessions, 5 DST-aware ICT Killzones (`America/New_York`), 3 Silver Bullet windows |
| 6 | `market_calendar` | Biquote (default) / FXEmpire fallback economic events (`week`, `today`, `tomorrow`, `next_24h`, `upcoming_high`) |
| 7 | `market_news` | Aggregates 20 curated news portals (13 analysis portals + 7 hot news feeds incl. Telegram) |

#### Account Risk, Propr Prop-Firm & Trade Memory (5 Tools)
| # | Tool | Capability |
| ---: | :--- | :--- |
| 8 | `account_size` | Exact lot size from balance, risk `%` or USD, and SL distance (auto-pulls live Equity from MT5 or Propr) |
| 9 | `account_risk` | Aggregates open lots, margin level, floating drawdown, SL liquidity-pool exposure warnings, and Prop Guard warnings across MT5 or Propr |
| 10 | `account_journal` | Realized win rate, profit factor, R:R analytics, Shadow Audit behavioral bias scoring, and optional clean Markdown journal (`includeJournal`) |
| 11 | `propr_account` | Propr Prop-Firm inspector: Challenge/Funded accounts, Daily Loss & Max DD buffers, Profit Target, open positions with `dailyBreachPrice`/`drawdownBreachPrice`, and leverage limits |
| 12 | `trade_memory` | Persistent SQLite memory for setups, pattern probabilities, asset profiles, and post-trade lessons |

</details>

---

## Documentation Map

Start with the track that matches what you need right now, or browse the full [Docs Portal](./docs/README.md).

| Role | Start Here | What You'll Learn |
| :--- | :--- | :--- |
| **Trader** | [User Guide Overview](./docs/1-user-guide/overview.md) | Core hubs, 7 presets, Vela Replay, drawings, 7 Trading sound packs & Rust neural TTS |
| **MT5, Propr, Gate & TG** | [MT5, Gate Finance & Telegram](./docs/1-user-guide/mt5-telegram.md) | Native MCP (`22345–22350`), 230° `ChallengeMeters`, SSE trade events, Gate.io Finance, Propr.xyz, 6 Telegram APIs |
| **Discipline & Copilot** | [Discipline & Shadow Audit](./docs/1-user-guide/zen-wellness.md), [Prompt Library](./docs/1-user-guide/prompts.md), [Concepts](./docs/1-user-guide/concepts.md) | `MtfHud`, 9-pt A+ rules, 6 biases, copy-paste prompts for all 12 unified tools, ICT/SMC glossary |
| **Engineer** | [System Spec](./docs/2-architecture/system-spec.md), [Tools & APIs](./docs/2-architecture/tools-api.md), [Database](./docs/2-architecture/database.md), [Design System](./DESIGN.md) | Pure-Rust `charterm_server` (7 crates), `@auroragl/*` WebGL2, 68 PanelUI entries, 50 REST APIs, Dual SQLite schema |
| **Operator** | [Workflows & Checks](./docs/3-operations/workflows.md), [Platform Setup](./docs/3-operations/platform-setup.md), [Brand & Packaging](./docs/3-operations/branding-packaging.md) | Tool pipelines `A–O`, Linux/macOS/Windows setup & DLL/dylib overrides, 6 brand presets, Docker/PWA, docs refresh |

> [!CAUTION]
> **Research & education only.** Charterm is a personal analytical terminal and does not provide financial advice or automated brokerage execution.
