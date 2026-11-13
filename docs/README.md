<div align="center">

# Docs: Charterm · Research Desk
### Architecture, Guides & Ops Contracts

<p align="center">
  <a href="../README.md"><b>Home</b></a> •
  <a href="./1-user-guide/overview.md"><b>User Guide</b></a> •
  <a href="./2-architecture/system-spec.md"><b>Architecture</b></a> •
  <a href="./3-operations/branding-packaging.md"><b>Brand & Packaging</b></a>
</p>

---

</div>

## Structure

```text
docs/
├── 1-user-guide/              # Trader docs
│   ├── overview.md            # 5 Hubs, AuroraChart, Replay, Drawings, Shadow Audit, Playbooks
│   ├── mt5-telegram.md        # MT5 Native MCP (22345–22350), Reset Guard, 7 Telegram APIs
│   ├── zen-wellness.md        # AdhdMtfHud, 9-pt A+ rules, Shadow Audit 6 biases, Risk Guard
│   ├── prompts.md             # 4-part prompt formula & examples for 17 AI tools
│   └── concepts.md            # ICT/SMC, Market Schedule, 6 setups, 3 execution models, biases
│
├── 2-architecture/            # Dev docs
│   ├── system-spec.md         # AuroraChart WebGL2, PanelUI, Replay, Drawings, Rust FFI, Feeds
│   ├── tools-api.md           # 17 AI tools, AI workflow, 31 REST APIs, prompt rules
│   └── database.md            # Dual SQLite (charterm.sqlite + market-history.sqlite), LRU cache
│
└── 3-operations/              # Ops & packaging
    ├── workflows.md           # Pipelines A–O, MT5/Telegram checks, tests, anti-patterns
    └── branding-packaging.md  # 6 brand presets, packaging CLI, Pixi, offline HTML, Docker/PWA
```

### Trading Playbooks (`docs/trading-guide/`)

```text
docs/trading-guide/
├── prop-firm-playbook-2026.md       # 4 prop firms: rules, drawdown, sizing
├── prop-firm-playbook-2026.html     # Offline self-contained HTML
├── price-action-playbook-2026.md    # 14 chapters: candles, structure, zones, patience SOP
├── price-action-playbook-2026.html  # Offline self-contained HTML (synced at /model-lab)
├── vest-markets-guide-2026.md       # Vest Markets: perp, cross margin, funding, Vest Capital
├── vest-markets-guide-2026.html     # Offline self-contained HTML
├── macro-redesign-2026.md           # /macro: 10 lỗi đo được, 5 luật, đặc tả 3 tab, checklist
├── macro-redesign-2026.html         # Reading page + bản dựng hình (build_macro_redesign_page.py)
├── portfolio-redesign-2026.md       # /portfolio: 14 lỗi đo được, 6 luật, 3 phương án, đặc tả spine
└── portfolio-redesign-2026.html     # Reading page + 4 bản dựng hình (build_portfolio_redesign_page.py)
```

---

## Index

### 1. User Guide
- **[Overview](./1-user-guide/overview.md)** — 5 hubs (`/`, `/macro`, `/portfolio`, `/model-lab`, `/chat`), `AuroraChart`, Vela Bar Replay, Drawing tools, Strategy Dock, Watchlist, Shadow Audit.
- **[MT5 & Telegram](./1-user-guide/mt5-telegram.md)** — MT5 Native MCP (ports 22345–22350), Prop Firm Reset Guard (Goat, FTMO, The5ers, E8), 7 Telegram endpoints.
- **[Discipline & HUD](./1-user-guide/zen-wellness.md)** — `AdhdMtfHud` (10-TF confluence + EMA 89), 9-pt A+ checklist, Shadow Audit 6 biases, Counterfactual Delta, Risk Guard.
- **[Prompt Library](./1-user-guide/prompts.md)** — 4-part prompt formula + copy-paste prompts for all 17 AI tools.
- **[Concepts](./1-user-guide/concepts.md)** — Fib Pivots, Pattern S/R, ICT/SMC, Killzones, Market Schedule, 6 PA setups, 3 execution models, no-repaint anchor, 6 biases.

### 2. Architecture
- **[System Spec](./2-architecture/system-spec.md)** — TanStack Start + React 19 layers, WebGL2 `AuroraChart`, `PanelUI`, Vela Replay, Drawings, Rust FFI (`charterm_core`), `MarketFeedHub`, AMOLED tokens, SSR rules.
- **[Tools & APIs](./2-architecture/tools-api.md)** — 17 AI tools Zod schemas, `PtcRunner`/`TaskDag`/`GroundingGate`/`SwarmCommittee`, 31 REST APIs, provider routing, prompt rules.
- **[Database](./2-architecture/database.md)** — Dual SQLite (`data/charterm.sqlite` + `data/market-history.sqlite`), Drizzle schema (`kv`, `trade_memories`, `trading_signals`), WAL + 200-stmt LRU cache.

### Design specs
- **[Macro Redesign](./trading-guide/macro-redesign-2026.md)** — `/macro`: 10 lỗi đo được ở 1680×1050/1280×720/430×932, 5 luật bố cục, đặc tả từng tab, bảng di trú khối, checklist nghiệm thu. Bản HTML: [macro-redesign-2026.html](./trading-guide/macro-redesign-2026.html) — dựng bằng `scripts/build_macro_redesign_page.py`.
- **[Portfolio Redesign](./trading-guide/portfolio-redesign-2026.md)** — `/portfolio`: 14 lỗi đo được (9 số lớn trước biểu đồ, `$450.42` in 8 lần, `9,999.0%` khi không có vị thế, 64 thẻ lệnh cùng lúc), 6 luật, 3 phương án, đặc tả Account Spine dùng chung + Journal dạng bảng + Shadow đảo thứ tự, lộ trình P0–P2, checklist nghiệm thu. Bản HTML: [portfolio-redesign-2026.html](./trading-guide/portfolio-redesign-2026.html) — dựng bằng `scripts/build_portfolio_redesign_page.py`.

### 3. Operations
- **[Workflows](./3-operations/workflows.md)** — Pipelines A–O, MT5/Telegram checks, test commands, Top-Down format, anti-patterns, runtime limits.
- **[Brand & Packaging](./3-operations/branding-packaging.md)** — 6 brand presets, `package-product.mts`, logistic gate training, Pixi Python tasks, Docker & PWA.

---

## Quick Start

```bash
bun install
cp .env.example .env.local
bun dev
```

Root readme: [README.md](../README.md) · User guide: [overview.md](./1-user-guide/overview.md)
