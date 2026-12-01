<div align="center">

# Charterm Documentation Portal

### User Guides · System Architecture · Operations & Trading Playbooks

<p align="center">
  <a href="../README.md"><b>Home (README)</b></a> ·
  <a href="./1-user-guide/overview.md"><b>1. User Guide</b></a> ·
  <a href="./2-architecture/system-spec.md"><b>2. Architecture</b></a> ·
  <a href="./3-operations/workflows.md"><b>3. Operations</b></a>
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
| **2. Engineering Deep Dive** | Extending `AuroraChart`, PanelUI (54 primitives), Rust FFI, 38 APIs, or Dual SQLite | [System Spec](./2-architecture/system-spec.md) → [17 Tools & 38 APIs](./2-architecture/tools-api.md) → [Dual SQLite Database](./2-architecture/database.md) |
| **3. Operations & Packaging** | Running tool pipelines, brand presets, Pixi Python, Docker, and refreshing doc screenshots | [Workflows & Checks](./3-operations/workflows.md) → [Brand, Packaging & Pixi](./3-operations/branding-packaging.md) |

---

## Directory Structure

```text
docs/
├── README.md                          # You are here
├── assets/                            # Flagship showcase composites & framed hub screenshots
│   ├── hero-showcase.png              # AMOLED Obsidian terminal hero frame
│   ├── hubs-showcase.png              # 2x2 hub mosaic (/macro, /portfolio, /playbook, /chat)
│   ├── theme-split.png                # AMOLED Obsidian vs Cool Paper Light split
│   └── screens/                       # 9 framed individual hub & feature captures
├── 1-user-guide/                      # Trader manuals
│   ├── overview.md                    # 5 Hubs, AuroraChart, 8 presets, Replay, Drawings, Audio Desk
│   ├── mt5-telegram.md                # MT5 Native MCP (22345–22350), Gate Finance, Reset Guard, Telegram
│   ├── zen-wellness.md                # MtfHud, 9-pt A+ scorecard, Shadow Audit 6 biases, Risk Guard
│   ├── prompts.md                     # 4-part formula & scenario prompts for all 17 AI tools
│   └── concepts.md                    # ICT/SMC, Market Schedule, Gate 6, 6 setups, 3 execution models
├── 2-architecture/                    # Engineering specifications
│   ├── system-spec.md                 # WebGL2 AuroraChart, 54 PanelUI primitives, Audio TTS, Rust FFI
│   ├── tools-api.md                   # 17 AI tools, PtcRunner/TaskDag/GroundingGate, 38 REST APIs
│   └── database.md                    # Dual SQLite, 47-col trading_signals (5-col unique), 13-col gate_equity_snapshots
├── 3-operations/                      # Ops & release runbooks
│   ├── workflows.md                   # Pipelines A–O, MT5/Gate/Telegram/TTS checks, test suite, anti-patterns
│   └── branding-packaging.md          # 6 brand presets, packaging CLI, Pixi, Docker/PWA, doc refresh
├── trading-guide/                     # Deep Vietnamese playbooks & standalone HTML editions
│   ├── price-action-playbook-2026.md  (+ .html · live-synced at /playbook)
│   ├── prop-firm-playbook-2026.md     (+ .html · Goat, FTMO, The5ers, E8 rules)
│   ├── prop-firms-4way-2026.md        (+ .html · Vest, Propr, Hypernova, HyroTrader side by side)
│   ├── quy-cfd-10k-25k-2026.md        (+ .html · 5 quỹ CFD ở cỡ 10K và 25K cho trader Việt)
│   ├── vest-markets-guide-2026.md     (+ .html · Perp, cross margin, funding, Vest Capital)
│   ├── macro-redesign-2026.md         (+ .html · /macro layout audit & spec)
│   └── portfolio-redesign-2026.md     (+ .html · /portfolio Account Spine & Shadow spec)
└── legal/                             # Vietnamese legal & policy briefings (md + standalone HTML)
    └── luat-hinh-su-2026.md           (+ .html · AMOLED aurora reader · penal-code 2026 package)
```

---

## Complete Guide Index

### 1. User Guide
- **[Overview](./1-user-guide/overview.md)** — Tour of all 5 hubs (including consolidated 4-tab `/playbook` with Pre-Trade Gate), WebGL2 `AuroraChart`, **8 indicator presets**, docked drawing toolbar, Vela Bar Replay, **9 Playbook / 7 Trading sound packs**, and Kokoro/Piper neural voice callouts.
- **[MT5 Native MCP, Gate Finance & Telegram](./1-user-guide/mt5-telegram.md)** — Multi-port MT5 MCP discovery (`22345–22350`), `/api/mt5/events` live SSE stream, `/api/mt5/strategy-fingerprint`, **Gate.io Finance Dashboard (`/portfolio?tab=gate`)**, Prop Firm Reset Guard with 230° `ChallengeMeters`, and **6 Telegram endpoints**.
- **[Discipline, `MtfHud` & Shadow Audit](./1-user-guide/zen-wellness.md)** — 10-TF `MtfHud`, 9-point A+ criteria (`>= 7/9` Grade A, `>= 8/9` engine gate), Shadow Audit 6 behavioral biases, Counterfactual Equity Delta, and calm desk audio cues.
- **[Prompt Library (17 AI Tools)](./1-user-guide/prompts.md)** — 4-part prompt formula and scenario-grouped copy-paste prompts covering all 17 AI Copilot tools.
- **[Forex, ICT & Pure Price Action Concepts](./1-user-guide/concepts.md)** — Fibonacci Pivots, ICT/SMC arrays, Market Schedule & 3-mode weekend breaks, Gate 6 invariant, 6 setups, 3 execution models, and 5-column no-repaint anchoring.

### 2. Architecture
- **[System Spec](./2-architecture/system-spec.md)** — TanStack Start + React 19 topology, **PanelUI Web design language (54 primitives)**, 5-layer `AuroraChart`, Audio/Neural TTS engine, Rust FFI 3-tier fallback, `MarketFeedHub`, `prod-server.ts` gzip LRU, and SSR hydration rules.
- **[17 AI Tools & 38 REST APIs](./2-architecture/tools-api.md)** — Verified Zod input schemas, `PtcRunner`/`TaskDag`/`GroundingGate`/`SwarmCommittee` flow, all **38 REST & SSE endpoints** (including 4 Gate.io Finance routes), `MAX_TOOL_STEPS = 10`, KV-cache prefix stabilization, and LAN guard.
- **[Dual SQLite Database](./2-architecture/database.md)** — `data/charterm.sqlite` + `data/market-history.sqlite` (WAL), **47-column `trading_signals`** with milestone `snapshot_json` and 5-column unique index, **13-column `gate_equity_snapshots`**, `historical_candles`, and 200-statement LRU cache.

### 3. Operations
- **[Workflows, Checks & Anti-Patterns](./3-operations/workflows.md)** — Pipelines `A–O`, MT5/Gate/Telegram/TTS health checks, verification suite (`1,806 tests`), Top-Down format, and runtime limits.
- **[Brand, Packaging, Pixi & Docker](./3-operations/branding-packaging.md)** — 6 brand presets, `package-product.mts`, Logistic Signal Gate training, `pixi.toml` environment (`kokoro-onnx` & `piper-tts`), Docker/PWA (`charterm-v2`), and the automated Docs Visual Refresh workflow.

### 4. Trading Playbooks & Design Specs (Vietnamese · Offline HTML Available)
- **[Price Action Playbook 2026](./trading-guide/price-action-playbook-2026.md)** ([HTML](./trading-guide/price-action-playbook-2026.html)) — 14 chapters on pure price action, structure, zones, and patience SOP (live-synced at `/playbook`).
- **[Prop Firm Playbook 2026](./trading-guide/prop-firm-playbook-2026.md)** ([HTML](./trading-guide/prop-firm-playbook-2026.html)) — Drawdown math, daily resets, and position sizing across Goat, FTMO, The5ers, and E8.
- **[Four Perp Prop Firms 2026](./trading-guide/prop-firms-4way-2026.md)** ([HTML](./trading-guide/prop-firms-4way-2026.html)) — Vest Markets, Propr, Hypernova and HyroTrader side by side: fees, drawdown geometry, payout rails, cost per 1% of target, and where their own documents contradict each other (built via `scripts/build_prop_firms_page.py`).
- **[Five CFD Firms at 10K and 25K](./trading-guide/quy-cfd-10k-25k-2026.md)** ([HTML](./trading-guide/quy-cfd-10k-25k-2026.html)) — FTMO, FundedNext, The5ers, Goat and E8 on the two account sizes a Vietnamese trader actually buys: signed fees, dollar daily floors, static vs trailing max loss, consistency traps, payout rails (USDT/Rise/wire), the 06:00 VN reset clock, and the arithmetic of how many attempts a first payout really costs (built via `scripts/build_cfd_firms_page.py`).
- **[Vest Markets Guide 2026](./trading-guide/vest-markets-guide-2026.md)** ([HTML](./trading-guide/vest-markets-guide-2026.html)) — Perpetual futures, cross margin, funding rates, and Vest Capital mechanics.
- **[Macro Redesign Spec](./trading-guide/macro-redesign-2026.md)** ([HTML](./trading-guide/macro-redesign-2026.html)) — Measured UX audit & 3-tab layout contract for `/macro` (built via `scripts/build_macro_redesign_page.py`).
- **[Portfolio Redesign Spec](./trading-guide/portfolio-redesign-2026.md)** ([HTML](./trading-guide/portfolio-redesign-2026.html)) — Shared Account Spine, table Journal, and inverted Shadow Audit spec for `/portfolio` (built via `scripts/build_portfolio_redesign_page.py`).

### 5. Legal & Policy Briefings (Vietnamese · Offline HTML)
- **[Ba tầng miễn trừ — Bộ luật Hình sự 2026](./legal/luat-hinh-su-2026.md)** ([HTML](./legal/luat-hinh-su-2026.html)) — Bản đọc thẳng gói hình sự 2026: loại trừ, tạm hoãn và miễn trách nhiệm hình sự, tấm khiên Điều 26a cho lực lượng vũ trang, Nghị quyết 37/2026/QH16, đãi ngộ công an – quân đội, và phần "cái không đổi". Dựng từ markdown bằng `scripts/build_legal_page.py` (AMOLED aurora reader, font nhúng, mở offline).

---

## Quick Start

```bash
bun install
cp .env.example .env.local
bun dev
```

Root README: [README.md](../README.md) · First Guide: [User Guide Overview →](./1-user-guide/overview.md)
