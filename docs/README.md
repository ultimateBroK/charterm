<div align="center">

# Charterm Documentation Portal

### User Guides · System Architecture · Operations & Trading Guides

<p align="center">
  <a href="../README.md"><b>Home (README)</b></a> ·
  <a href="./1-user-guide/overview.md"><b>1. User Guide</b></a> ·
  <a href="./2-architecture/system-spec.md"><b>2. Architecture</b></a> ·
  <a href="./3-operations/workflows.md"><b>3. Operations</b></a> ·
  <a href="../DESIGN.md"><b>Design System</b></a>
</p>

<br />

<img src="./assets/hubs-showcase.png" alt="Charterm 5-Hub Showcase" width="92%" />

</div>

---

## Choose Your Reading Track

> [!TIP]
> Every guide includes a top breadcrumb bar and a bottom **Next →** link so you can read straight through like a handbook, or jump straight to the exact contract you need.

| Track | Best For | Sequence |
| :--- | :--- | :--- |
| **1. Trader Onboarding** | Learning the 5 hubs, audio cues, MT5 Risk Guard, Gate Finance, Shadow Audit, and AI prompts | [Overview](./1-user-guide/overview.md) → [MT5, Gate & Telegram](./1-user-guide/mt5-telegram.md) → [Discipline & Shadow Audit](./1-user-guide/zen-wellness.md) → [Prompt Library](./1-user-guide/prompts.md) → [Concepts](./1-user-guide/concepts.md) |
| **2. Engineering Deep Dive** | Extending `AuroraChart`, PanelUI (67 primitives), Rust `charterm_server`, 48 APIs, or Dual SQLite | [System Spec](./2-architecture/system-spec.md) → [12 Tools & 48 APIs](./2-architecture/tools-api.md) → [Dual SQLite Database](./2-architecture/database.md) |
| **3. Operations & Packaging** | Running tool pipelines, Linux/macOS/Windows setup, brand presets, Rust runtime, Docker, and refreshing doc screenshots | [Workflows & Checks](./3-operations/workflows.md) → [Platform Setup](./3-operations/platform-setup.md) → [Brand, Packaging & Docker](./3-operations/branding-packaging.md) |

---

## Directory Structure

```text
docs/
├── README.md                          # You are here
├── assets/                            # Flagship showcase composites & framed hub screenshots
│   ├── hero-showcase.png              # AMOLED Obsidian terminal hero frame
│   ├── hubs-showcase.png              # Hub mosaic (/macro, /portfolio, /chat)
│   ├── theme-split.png                # AMOLED Obsidian vs Cool Paper Light split
│   ├── mobile-showcase.png            # Mobile 390×844 @2x showcase (/, /macro, /portfolio, shadow)
│   └── screens/                       # Framed individual hub & feature captures
├── 1-user-guide/                      # Trader manuals
│   ├── overview.md                    # Hubs, @auroragl AuroraChart, 13 styles, 19 tools, Trend Signals Pro, Audio
│   ├── mt5-telegram.md                # MT5 Native MCP (22345–22350), Gate Finance, Propr.xyz, Telegram
│   ├── zen-wellness.md                # MtfHud, 9-pt A+ scorecard, Shadow Audit 6 biases, Risk Guard
│   ├── prompts.md                     # 4-part formula & scenario prompts for all 12 AI tools
│   └── concepts.md                    # ICT/SMC, Market Schedule, Gate 6, 6 setups, 3 execution models
├── 2-architecture/                    # Engineering specifications
│   ├── system-spec.md                 # Pure-Rust charterm_server (7 crates), @auroragl/*, 67 PanelUI entries
│   ├── tools-api.md                   # 12 AI tools, MAX_TOOL_STEPS = 8, 48 REST & SSE APIs
│   └── database.md                    # Dual SQLite (rusqlite WAL), 8 tables: 57-col trading_signals, signal_state_events, 13-col gate, 31-col orb_fvg_signals, 15-col execution_audit_log, 6-col execution_idempotency_keys
├── 3-operations/                      # Ops & release runbooks
│   ├── workflows.md                   # Pipelines A–O, MT5/Gate/Telegram/TTS checks, test suite, anti-patterns
│   ├── platform-setup.md              # Linux, macOS & Windows setup, .so/.dylib/.dll overrides, shell & MT5 notes
│   └── branding-packaging.md          # 6 brand presets, packaging CLI, Rust workspace, Docker/PWA, doc refresh
└── trading-guide/                     # Deep Vietnamese guides & standalone HTML editions
    ├── price-action-market-structure.md (+ .html)
    ├── prop-firms-4way-2026.md        (+ .html · Vest, Propr, Hypernova, HyroTrader)
    ├── quy-cfd-10k-25k-2026.md        (+ .html · 5 CFD firms at 10K & 25K)
    └── vest-markets-guide-2026.md     (+ .html · Perp, cross margin, funding, Vest Capital)
```

---

## Complete Guide Index

### 1. User Guide
- **[Overview](./1-user-guide/overview.md)** — Tour of the hubs, `@auroragl/*` WebGL2 `AuroraChart` (**13 series styles** incl. `heikin_ashi`, **19 drawing tools**), **7 indicator presets** (`8` curated active keys incl. `trend_signals`, **`Alt+V`**), global `textScale`, Vela Bar Replay, **7 Trading sound packs**, and Kokoro/Piper neural voice callouts (`charterm_tts`).
- **[MT5 Native MCP, Gate Finance & Telegram](./1-user-guide/mt5-telegram.md)** — Multi-port MT5 MCP discovery (`22345–22350`), `/api/mt5/events` live SSE stream, `/api/mt5/strategy-fingerprint`, **Gate.io Finance Dashboard (`/portfolio?tab=gate`)**, **Propr.xyz** live gateway, Prop Firm Reset Guard with 230° `ChallengeMeters`, and **6 Telegram endpoints**.
- **[Discipline, `MtfHud` & Shadow Audit](./1-user-guide/zen-wellness.md)** — 10-TF `MtfHud`, 9-point A+ criteria (`>= 7/9` Grade A, `>= 8/9` engine gate), Shadow Audit 6 behavioral biases, Counterfactual Equity Delta, and calm desk audio cues.
- **[Prompt Library (12 AI Tools)](./1-user-guide/prompts.md)** — 4-part prompt formula and scenario-grouped copy-paste prompts covering all 12 unified AI Copilot tools.
- **[Forex, ICT & Pure Price Action Concepts](./1-user-guide/concepts.md)** — Fibonacci Pivots, ICT/SMC arrays, Market Schedule & 3-mode weekend breaks, Gate 6 invariant, 6 setups, 3 execution models, and 5-column no-repaint anchoring.

### 2. Architecture
- **[System Spec](./2-architecture/system-spec.md)** — Unified Rust runtime (7 crates incl. `charterm_curl`, Before/After Rust comparison), **`@auroragl/{core,smc,react,ui}`** monorepo packages, **PanelUI Web design language (67 primitives)**, [`DESIGN.md`](../DESIGN.md), Audio/Neural TTS engine, `MarketFeedHub`, and SPA hydration rules.
- **[12 AI Tools & 48 REST APIs](./2-architecture/tools-api.md)** — Verified tool input schemas, all **48 REST & SSE endpoints** (+ `/healthz`, `/readyz`, `/metrics`) mounted in `crates/charterm_server/src/lib.rs`, `MAX_TOOL_STEPS = 8`, KV-cache prefix stabilization, and LAN guard.
- **[Dual SQLite Database](./2-architecture/database.md)** — `data/charterm.sqlite` (8 tables) + `data/market-history.sqlite` (WAL, `rusqlite` in `charterm_server` with `drizzle/*.sql` DDL), **57-column `trading_signals`** with execution link columns, `last_evaluated_bar_time`, milestone `snapshot_json` and 5-column unique index, **`signal_state_events`** audit log, **13-column `gate_equity_snapshots`**, **31-column `orb_fvg_signals`**, append-only **`execution_audit_log`**, **`execution_idempotency_keys`**, `historical_candles`, and prepared-statement caching.

### 3. Operations
- **[Workflows, Checks & Anti-Patterns](./3-operations/workflows.md)** — Pipelines `A–O` aligned to the 12 unified tools, MT5/Gate/Propr/Telegram/TTS health checks, Bun + Cargo verification suite, Top-Down format, and runtime limits.
- **[Platform Setup (Linux, macOS & Windows)](./3-operations/platform-setup.md)** — OS prerequisites, `.exe`/`.dll`/`.dylib`/`.so` discovery, `CHARTERM_*` env overrides, PowerShell vs Git Bash commands, UTF-16 Windows paths, and MT5 Desktop notes.
- **[Brand, Packaging & Docker](./3-operations/branding-packaging.md)** — 6 brand presets, `package-product.mts`, Logistic Signal Gate training, pure-Rust workspace binaries (`charterm_server`, `charterm_core`, `charterm_tts`, `charterm_news`, `charterm_julia`, `charterm_ws_bridge`), Docker/PWA (`charterm-v2`), and the automated Docs Visual Refresh workflow.

### 4. Prop Firm & Trading Guides (Vietnamese · Offline HTML Available)
- **[Four Perp Prop Firms 2026](./trading-guide/prop-firms-4way-2026.md)** ([HTML](./trading-guide/prop-firms-4way-2026.html)) — Vest Markets, Propr, Hypernova and HyroTrader side by side: fees, drawdown geometry, payout rails, cost per 1% of target, and where their own documents contradict each other (built via `scripts/build_prop_firms_page.py`).
- **[Five CFD Firms at 10K and 25K](./trading-guide/quy-cfd-10k-25k-2026.md)** ([HTML](./trading-guide/quy-cfd-10k-25k-2026.html)) — FTMO, FundedNext, The5ers, Goat and E8 on the two account sizes a Vietnamese trader actually buys: signed fees, dollar daily floors, static vs trailing max loss, consistency traps, payout rails (USDT/Rise/wire), the 06:00 VN reset clock, and the arithmetic of how many attempts a first payout really costs (built via `scripts/build_cfd_firms_page.py`).
- **[Vest Markets Guide 2026](./trading-guide/vest-markets-guide-2026.md)** ([HTML](./trading-guide/vest-markets-guide-2026.html)) — Perpetual futures, cross margin, funding rates, and Vest Capital mechanics.
- **[Price Action & Market Structure](./trading-guide/price-action-market-structure.md)** ([HTML](./trading-guide/price-action-market-structure.html)) — Dense reference: BOS/CHoCH/MSS, BSL-SSL sweeps, order blocks, FVG/CE; the 8-step top-down routine; the 12-item pre-trade checklist with fakeout/inducement traps, structural stops and the DCA arithmetic; 12 setups with trigger and invalidation (built via `scripts/build_price_action_page.py`, `bash scripts/rebuild-price-action.sh`).

---

## Quick Start

```bash
bun install
cp .env.example .env.local
bun dev
```

OS-specific prerequisites & PowerShell commands: [Platform Setup (Linux, macOS & Windows) →](./3-operations/platform-setup.md)

Root README: [README.md](../README.md) · First Guide: [User Guide Overview →](./1-user-guide/overview.md)
