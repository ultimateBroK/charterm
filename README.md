<div align="center">

<img src="./public/favicon.svg" width="56" height="56" alt="Charterm logo" />

# Charterm

**Local-first trading terminal for pure price action, session replay, and risk-disciplined execution.**

<p>
  <code>Rust · Axum</code>
  <code>TanStack Start · React 19</code>
  <code>AuroraGL · WebGL2</code>
  <code>Dual SQLite WAL</code>
  <code>Gate Demo Simulator</code>
</p>

<p>
  <a href="#run-locally"><strong>Quick Start</strong></a> ·
  <a href="#try-demo"><strong>Try Demo</strong></a> ·
  <a href="#explore-the-desk"><strong>Explore Hubs</strong></a> ·
  <a href="./docs/README.md"><strong>Handbook</strong></a> ·
  <a href="./docs/2-architecture/tools-api.md"><strong>API Reference</strong></a> ·
  <a href="./packages/README.md"><strong>Packages</strong></a>
</p>

<br />

<img src="./docs/assets/hero-showcase.png" alt="Charterm Trading Terminal with AuroraChart, drawing toolbar, and account controls" width="100%" />

<sub><em>Screenshots use synthetic sample accounts and simulated price paths.</em></sub>

</div>

---

## Highlights

| Area | What Charterm ships |
| --- | --- |
| **Charting (`@auroragl/*`)** | GPU-instanced WebGL2 `AuroraChart` with Canvas 2D fallback, **13 series styles** (incl. `heikin_ashi`), **19 drawing tools**, OHLC magnet snap, **Bar Replay** (`0.5x`–`5x`), `Alt+V` hide-all, and global `textScale`. |
| **Pure-Rust Runtime** | Single Axum `0.8` + Tokio binary (`charterm_server`) serving all **50 `/api/*` endpoints**, `/healthz`, `/readyz`, `/metrics`, and the static `dist/client` SPA — **7 workspace crates** with dual SQLite WAL storage. |
| **Gate Demo Desk** | Server-side USD CFD simulator at `/demo` and `/portfolio?mode=demo` with Market, Limit, and Stop orders, live bid/ask quoting, session-hours checks, and persistent ledger history. |
| **Position management** | [Gate Demo](docs/1-user-guide/overview.md#adjust-a-demo-stop-for-swap) can adjust a simulated stop after rollover. [Propr](docs/1-user-guide/mt5-telegram.md#manage-a-propr-position) supports live partial closes and opt-in break-even tracking as funding changes. |
| **Risk & Behavioral Audit** | Real-time Risk Guard, 9-point A+ scorecard, and **Shadow Audit** comparing recorded exits against counterfactual candle replays across six behavioral bias checks. |
| **Grounded AI Copilot** | Chat workspace on `/chat` powered by **12 unified server tools** for market analysis, multi-frame plans, session clocks, position sizing, account risk, and trade memory lookup. |

---

## Run locally

> [!TIP]
> Start without brokerage or AI credentials. You can explore charts, replay, and Gate Demo first — configure optional integrations only when you need them.

**Prerequisites:** Bun, stable Rust and Cargo, a native build toolchain, and `libcurl`. See [Platform Setup](docs/3-operations/platform-setup.md) for OS libraries, Windows PowerShell commands, and optional neural TTS (`charterm_tts`).

### Development

```sh
bun install --frozen-lockfile
HOST=127.0.0.1 bun dev
```

Open [http://localhost:3000/](http://localhost:3000/). Browser prefetch for `XAUUSD` `h1` runs on entry with default settings. The dev launcher serves the UI on `:3000` and proxies `/api/*` to Rust on `:3001`.

```sh
# Verify backend readiness in a second terminal
curl -fsS http://127.0.0.1:3001/readyz
# Expect: {"candleDb":true,"mainDb":true,"ok":true,"ready":true,"shuttingDown":false}
```

<details>
<summary><strong>First-run notes &amp; optional AI credentials</strong></summary>

- **First Rust build takes time.** If the launcher times out, run `cargo build --locked -p charterm_server` and start `bun dev` again. Rebuild and restart after Rust changes.
- **Hosted Chat credentials.** Copy [.env.example](.env.example) to a private `.env.local`, set `DEEPSEEK_API_KEY` or `GEMINI_API_KEY`, and restart. Requests to external AI providers leave the machine — keep keys and SQLite files private.
- **Need diagnostics?** Follow [startup checks and troubleshooting](docs/3-operations/workflows.md).

</details>

### Production build

Stop the dev server first. This command builds workspace packages, typechecks, compiles the SPA and Rust release workspace, then starts `charterm_server`.

```sh
HOST=127.0.0.1 bun run start:prod
```

Check [http://127.0.0.1:3000/readyz](http://127.0.0.1:3000/readyz). For later restarts using existing build outputs, run `HOST=127.0.0.1 bun run start:rust`. A standalone `bun run build` compiles only the web app; use `bun run build:rust` for release binaries.

### Docker

```sh
docker build -t charterm:local .
docker run --rm -p 127.0.0.1:3000:3000 -v charterm-data:/app/data charterm:local
```

The named volume preserves both SQLite databases across container restarts. See [Brand & Packaging](docs/3-operations/branding-packaging.md) for `--build-arg WITH_LOCAL_AI=0`, brand presets, and screenshot refresh.

---

## Try Demo

> [!IMPORTANT]
> Gate Demo simulates orders on this server using public market quotes. By contrast, configured **Propr** actions can affect a live account — always verify the **Demo** badge before submitting orders.

1. Open [Gate Demo](http://localhost:3000/demo?symbol=XAUUSD&tf=m15) and confirm the **Demo** label appears on the order buttons.
2. Pick a CFD contract from the catalog, check the session state and bid/ask, then submit a simulated Market order.
3. Open **Positions** in the bottom dock to edit SL/TP or close the position, then inspect [Portfolio in Demo mode](http://localhost:3000/portfolio?mode=demo).

Follow the [full Gate Demo walkthrough](docs/1-user-guide/overview.md#practice-in-gate-demo) for Limit/Stop pending orders and session edge cases, or review the [connection & permissions guide](docs/1-user-guide/mt5-telegram.md) for Gate Finance, MT5, Propr, and Telegram.

<div align="center">
  <img src="./docs/assets/screens/demo.png" alt="Gate Demo order ticket with simulated market data" width="92%" />
  <br />
  <sub><em>Gate Demo ticket reusing Terminal on <code>/demo?symbol=XAUUSD&amp;tf=m15</code>.</em></sub>
</div>

---

## Explore the desk

| Hub | Route | What you can do |
| --- | --- | --- |
| **Terminal** | [`/`](http://localhost:3000/) | Inspect price action, switch symbols/timeframes, draw levels, track signals, and replay history. |
| **Macro** | [`/macro`](http://localhost:3000/macro) | Monitor sessions and ICT killzones (`UTC+7`), economic calendar (`Biquote`), and correlation. |
| **Portfolio** | [`/portfolio`](http://localhost:3000/portfolio) | Review Risk Guard, trade journal, backtest stats, Shadow Audit, and Gate Finance history. |
| **Chat** | [`/chat`](http://localhost:3000/chat) | Query markets, sizing, risk, and trade memory using [guided prompts](docs/1-user-guide/prompts.md). |
| **Blog** | [`/blog`](http://localhost:3000/blog) | Browse long-form research articles and interactive diagrams by topic. |

<div align="center">
  <img src="./docs/assets/hubs-showcase.png" alt="Macro, Portfolio, Shadow Audit, and AI Copilot views" width="100%" />
</div>

<details>
<summary><strong>Theme comparison, mobile layouts &amp; Gate Finance</strong></summary>

<br />

<div align="center">
  <img src="./docs/assets/theme-split.png" alt="Terminal in AMOLED Obsidian and Bone Paper" width="100%" />
  <p><sub>Choose a light or dark surface and one of four <a href="./docs/1-user-guide/overview.md#choose-a-color-palette">color palettes</a>.</sub></p>
  <br />
  <img src="./docs/assets/mobile-showcase.png" alt="Mobile responsive layouts for Terminal, Macro, Portfolio, and Shadow Audit" width="100%" />
  <p><sub><em>Mobile layouts at <code>390×844 @2x</code> across Terminal, Macro, Portfolio, and Shadow Audit.</em></sub></p>
  <br />
  <img src="./docs/assets/screens/gate-finance.png" alt="Gate Finance account and equity overview" width="92%" />
  <p><sub><em>Gate Finance overview (<code>/portfolio?tab=gate</code>) with synthetic snapshot data.</em></sub></p>
</div>

</details>

---

## Architecture overview

```mermaid
flowchart LR
  UI["React SPA · AuroraChart"] -->|HTTP and SSE| API["Rust · charterm_server"]
  API --> Data["Market feeds"]
  API --> DB["SQLite · app and candle history"]
  API --> Sim["Gate Demo simulator"]
  API --> Opt["Configured providers and accounts"]
```

The frontend runs TanStack Start and Rsbuild with PanelUI primitives styled by [DESIGN.md](DESIGN.md). The Rust workspace owns the HTTP/SSE API, SQLite persistence, market feeds, and native SMC/backtest calculations.

| Reference | Scope |
| --- | --- |
| [System Map](docs/2-architecture/system-spec.md) | Request lifecycle, module boundaries, chart contracts, and companion binaries. |
| [Tools & API Reference](docs/2-architecture/tools-api.md) | Method/path table for every backend route, streams, and the 12 AI tools. |
| [Database Schema](docs/2-architecture/database.md) | Dual SQLite WAL layout, Drizzle migrations, signal state machine, and candle cache. |
| [Workspace Packages](packages/README.md) | Public imports for `@auroragl/*` (4 packages) and `@charterm/*` (6 packages). |

---

## Verification & checks

```sh
bun run packages:build   # Build all @auroragl/* and @charterm/* workspaces
bun run typecheck        # TypeScript check (tsc --noEmit)
bun run test:docs        # Docs, links, anchors, API/tool/DB parity & screenshots
bun run test:all         # Full Bun + 7-crate Cargo workspace test suites
bun run build            # Frontend SPA production build (dist/client)
bun run test:e2e         # Playwright E2E suite (requires Chromium installed once)
```

See [Operations](docs/3-operations/workflows.md) for targeted checks, SQLite backups, and troubleshooting. [GATES.md](GATES.md) tracks dated verification runs, environments, and known limits.

## License

Copyright © 2026 Hieu Nguyen. All rights reserved. See the [proprietary license](LICENSE) for terms covering the software, documentation, and assets.

---

<div align="center">

**[Handbook](docs/README.md)** · **[User Guide](docs/1-user-guide/overview.md)** · **[Architecture](docs/2-architecture/system-spec.md)** · **[Operations](docs/3-operations/workflows.md)** · **[Design System](DESIGN.md)**

</div>
