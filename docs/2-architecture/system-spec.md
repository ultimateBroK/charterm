[Home](../../README.md) · [Docs Index](../README.md) · [← Concepts](../1-user-guide/concepts.md) · **System Spec** · [Next: Tools & APIs →](./tools-api.md)

# Architecture: System Specification

> [!TIP]
> **TL;DR:** Charterm pairs a **TanStack Start + Rsbuild / React 19** frontend (`dist/client`) with a **pure-Rust Axum `0.8` production server (`crates/charterm_server`)**, serving **47 `/api/*` endpoints** (+ `/healthz`), a 5-layer WebGL2 chart (`AuroraChart`), **66 PanelUI entries**, native Rust `charterm_core` SMC/ORB math, Rust `charterm_tts` neural speech, and **Dual SQLite (WAL)** storage.

---

## 1. High-Level Topology

```mermaid
flowchart TB
    subgraph Client["Browser Client (AMOLED Obsidian / Cool Paper · PanelUI 66 Entries)"]
        HUBS["5 Hubs: / · /macro · /portfolio · /playbook · /chat"]
        CHART["AuroraChart (5-Layer WebGL2 + 2D)<br/>Replay · Docked Drawings · 7 Presets · MtfHud"]
        AUDIO["Client Audio Queue<br/>7 Trading / 9 Playbook Packs · Sequential Playback"]
    end

    subgraph Server["Prod: charterm_server (Pure-Rust Axum · 47 Routes + /healthz) | Dev: src/routes/api.$.ts"]
        CORE["Core & Audio (4)<br/>/api/chat · /api/models · /api/storage · /api/audio/tts"]
        DESK["Desk, Playbook & ORB (19)<br/>Series · SMC · ORB · Signals · Backtest · SSE Candle Stream"]
        MT5API["MT5 & Quant (9)<br/>Account · SSE Trade Events · Risk Guard · Fingerprint · Chart"]
        GATEAPI["Gate.io Finance (4)<br/>Account · Config · History · Telegram Digest"]
        PROPRAPI["Propr.xyz Gateway (5)<br/>Config · Account · Margin · ULID Orders · Live WS Stream"]
        TGAPI["Telegram Suite (6)<br/>Positions · Pure-Rust PNG Charts · Account Growth"]
    end

    subgraph Runtime["Rust Workspace Engines & Persistence"]
        FEED["MarketFeedHub<br/>MT5 MCP -> Gate WS -> Gate REST (<=2 req/s)"]
        SMC["charterm_core<br/>Linked rlib in prod / cdylib FFI (<0.2ms) in Bun"]
        AUX["Rust Companion Binaries<br/>charterm_tts · charterm_news · charterm_ws_bridge · charterm_julia"]
        DB["Dual SQLite WAL (rusqlite / node:sqlite)<br/>data/charterm.sqlite + data/market-history.sqlite"]
    end

    HUBS --> CORE & DESK & MT5API & GATEAPI & PROPRAPI & TGAPI
    CHART --> DESK
    AUDIO --> CORE & MT5API
    DESK --> FEED & SMC & AUX & DB
    CORE --> AUX & DB
    MT5API --> FEED & DB
    GATEAPI --> DB
    PROPRAPI --> AUX
```

---

## 2. Layer Responsibility Matrix

| Layer | Paths | Responsibility |
| :--- | :--- | :--- |
| **Routes** | `src/routes/*` | TanStack Router: 5 hubs (`_desk.index.tsx`, `_desk.macro.tsx`, `_desk.portfolio.tsx`, `_desk.playbook.tsx`, `_desk.chat*.tsx`), API multiplexer (`api.$.ts`), 308 redirects (`$.tsx`). |
| **Terminal Chrome** | `components/terminal/*`, `components/desk/*`, `components/panels/terminal-canvas/*`, `components/shell/*` | `AuroraChart` wrapper, 24px OHLC telemetry bar, Vela Bar Replay, docked header drawing toolbar, `TerminalBottomDock` (Positions/History/News), `CommandBar`, PanelUI `CommandPalette` (`Ctrl+K`), `RailNav` 5-dot floating dock, collapsed-by-default `MtfHud`, avionics `ContextRail`, 230° `ChallengeMeters`. |
| **Aurora WebGL2 Engine** | `components/charts/aurora/*`, `components/charts/aurora-chart.tsx` | 5-layer GPU instanced SDF candle renderer, `Float64Array` buffer, single-pass `label-layer.ts`, `primitives-renderer.ts`, `candle-animator.ts`, Canvas 2D fallback. |
| **PanelUI Design System** | `components/panelui/*` (**66 primitives**) | Unified `@base-ui/react` + `tailwind-variants` UI chrome and telemetry widgets (`Frame`, `Inspector`, `Card`, `Kpi`, `RangeMeter`, `Command`, `Sheet`, `Tabs`, `NavRail`, charts, inputs). |
| **Playbook & ORB Engine** | `lib/playbook/*`, `lib/orb/*`, `crates/charterm_core/src/orb_engine.rs` | Consolidated 4-tab `Inspector` workspace (`runPlaybookPipeline`, `PlaybookPreTradeView`, `AntiDcaSheet`, `usePlaybookSignal`) + tracked `trading_signals` & `orb_fvg_signals` lifecycles. |
| **Rust Core Engine** | `crates/charterm_core`, `lib/forex/smc/` | Compiled as `rlib` directly inside `charterm_server` and as `cdylib` (`libcharterm_core.so`/`.dylib`) for Bun `dlopen` (`charterm_smc_scan`, `charterm_smc_backtest`, `charterm_free_string`). |
| **Audio & Neural TTS** | `lib/audio/*`, `crates/charterm_tts`, `crates/charterm_server/src/tts/` | Web Audio mastering bus (`lib/audio/audio-master.ts`, 56 mastered MP3 cues), 7 Trading / 9 Playbook sound packs, sequential cue playback, pure-Rust Kokoro ONNX (EN) & Piper TTS (VI) speech synthesis via `dlopen libonnxruntime.so` + `libespeak-ng`. |
| **Market Schedule & Specs** | `lib/forex/market-schedule.ts`, `crates/charterm_server/src/market/` | Asset-class trading hours, 3-mode weekend breaks, contract multipliers & spreads. |
| **Market Feed Hub** | `lib/forex/market-feed-hub.ts`, `crates/charterm_server/src/market/` | 3-tier feed routing + `TokenBucketLimiter` (`<= 2 req/s`) + live M1 candle aggregation (NY 17:00 rollover bucketing). |
| **Desk & Signal APIs** | `crates/charterm_server/src/lib.rs`, `src/routes/api.$.ts`, `app/api/*` | **47 REST & SSE endpoints** (+ `/healthz` in Rust) + signal lifecycle + panoramic milestone snapshot engine. |
| **Propr.xyz Live Gateway** | `crates/charterm_server/src/propr/`, `crates/charterm_ws_bridge`, `lib/propr/` | Signed Propr REST + ULID order execution + `libcurl` WebSocket bridge + `/api/propr/*` (5 endpoints). |
| **Gate.io Finance** | `crates/charterm_server/src/gate/`, `lib/gate/*`, `components/gate/*` | Read-only Gate.io v4 client, multi-wallet NAV, Stocks/ETF & Simple Earn dashboard, 5-min `gate_equity_snapshots`, CSV export, Telegram digest. |
| **Behavioral Bias Engine** | `lib/desk/behavioral-bias-engine.ts`, `crates/charterm_server/src/routes/mt5_shadow.rs` | 6 behavioral biases + counterfactual equity delta for `/portfolio?tab=shadow`. |
| **MT5, Guard & Telegram** | `crates/charterm_server/src/mt5/`, `crates/charterm_server/src/telegram/`, `crates/charterm_server/src/charts/` | Native MCP port detector (`22345–22350`), live `/api/mt5/events` SSE, strategy fingerprint, Prop Firm Reset Guard, pure-Rust SVG/PNG chart rasterizer + Telegram suite (6 endpoints). |
| **AI Copilot & Tools** | `crates/charterm_server/src/ai/`, `app/api/chat/route.ts`, `lib/tools/*` | DeepSeek / LM Studio streaming, **13 unified tools**, `MAX_TOOL_STEPS = 8`, `charterm_julia` optional local decision meta-filter. |
| **Dual SQLite & Prod Server** | `crates/charterm_server/src/db/`, `lib/db/*`, `scripts/prod-server.ts`, `public/sw.js` | Isolated WAL SQLite databases (`rusqlite` in prod, `node:sqlite` in dev), pure-Rust Axum static SPA server (Bun gzip server fallback), PWA service worker. |

---

## 3. PanelUI Web Design Language (`components/panelui/` — 66 Primitives)

Charterm's interface is standardized on **66 PanelUI Web entries** built over `@base-ui/react` and `tailwind-variants`, enforcing eight structural rules:

1. **Color Is a Role, Never a Value**: UI chrome uses semantic roles (`primary`, `info`, `success`, `warning`, `destructive`) rather than raw Tailwind palette overrides or hardcoded hex fills.
2. **Concentric Tray & Panel Geometry**: `Frame` nests rounded inner panels concentrically inside outer trays (`default`, `band`, `inset`, `plain`), preventing double borders.
3. **Tinted Status vs. Single Solid Focal Accent**: Only the primary focal action uses solid `bg-primary`; status badges use `color-mix(in oklab, ...)` tints readable across dark and light modes.
4. **Compound Parts + Base UI `render`**: Dot-notation composition (`Frame.Header`, `Command.Dialog`, `Sheet.Content`, `Tabs.Trigger`) with polymorphic `render` props.
5. **Data-First KPI Grammar**: Tabular numerals (`tabular-nums`), `RollingNumber` live animations, and signed polarity-aware `Kpi.Trend`.
6. **Quiet AMOLED Surface Hierarchy**: Zero legacy `.glass-*` / `.liquid-glass-*` blur clutter—clean flat elevation from `#000000` canvas (`--background`) through `--card`, `--muted`, and `--popover` with hairline `1px` borders.
7. **Tactile Physics & Reduced-Motion Discipline**: Weighted drawers, sliding tab markers, instant zero-animation `Command.Dialog`, and `motion-reduce` guards everywhere.
8. **Accessibility Contracts**: Explicit `aria-label` on icon controls, semantic `role="alert"` / `role="status"` on `Alert`, and keyboard-only focus rings.

<details>
<summary><b>All 66 PanelUI entries in <code>components/panelui/</code></b></summary>

`alert` · `alert-dialog` · `area-chart` · `avatar` · `badge` · `bar-chart` · `breadcrumb` · `button` · `button-group` · `candlestick-chart` · `canvas` · `card` · `checkbox` · `chip` · `choice-cards` · `collapsible` · `collapsible-motion` · `combobox` · `command` · `day-grid` · `dialog` · `dot-matrix` · `field` · `frame` · `frosted-surface` · `funnel-chart` · `heatmap-chart` · `image-viewer` · `input` · `inspector` · `kpi` · `label` · `line-chart` · `menu` · `message` · `mirror-area-chart` · `nav-rail` · `navigation-menu` · `not-found` · `pagination` · `pie-chart` · `popover` · `progress` · `prompt` · `radar-chart` · `radio-group` · `range-meter` · `rolling-number` · `scroll-area` · `scroll-header` · `select` · `sheet` · `slider` · `spinner` · `stat` · `stat-band-card` · `switch` · `table` · `table-of-contents` · `tabs` · `textarea` · `tilt-card` · `toast` · `toolbar` · `tooltip` · `usage`

</details>

---

## 4. Chart, Replay & Signal Engines

### 4.1 `AuroraChart` 5-Layer Canvas Stack (`components/charts/aurora/`)
1. **Layer 0 (Canvas 2D)**: Background grid, bands, and zone fills.
2. **Layer 1 (WebGL2, Canvas 2D fallback)**: `gl.drawArraysInstanced()` SDF rounded candlesticks & volume (`sdRoundedBox`).
3. **Layer 2 (Canvas 2D)**: Overlays & drawings (`primitives-renderer.ts`) plus single-pass label collision (`label-layer.ts`).
4. **Layer 3 (Canvas 2D)**: Price and time scales (`scale-renderer.ts`).
5. **Layer 4 (Canvas 2D)**: Crosshair and high-frequency HUD (`hud-controller.ts`).

### 4.2 Vela Bar Replay, Docked Drawings & Logistic Gate
- **Vela Bar Replay (`use-bar-replay.ts`)**: Strictly slices candle memory to `[0..T]` with zero lookahead (`0.5x`, `1x`, `2x`, `5x`).
- **Docked Header Drawing Toolbar (`components/charts/aurora/drawings.ts`, `drawing-toolbar.tsx`)**: Localized controls docked cleanly in the terminal header with `off | weak | strong` OHLC magnet snap (`snapToCandleBuffer`), `Shift` angle lock (`applyAngleLock`), primitive conversion (`drawingsToPrimitives`), and 8 tools (`cursor`, `measure`, `trendline`, `ray`, `horizontal`, `fvg_box`, `position_long`, `position_short`).
- **Playbook Overlay & Logistic Gate (`usePlaybookSignal`, `lib/signals/gate/`)**: Evaluates 6 Pure Price Action setups across 3 execution models (`MIN_EXECUTABLE_SCORE = 8` on the 9-point scorecard) with an optional logistic meta-label filter (`models/signal-gate.json`, shadow mode default `SIGNAL_GATE_SHADOW !== "0"`).

---

## 5. Feed Failover, Rust FFI Acceleration & Audio TTS

```mermaid
flowchart LR
    subgraph Feed["MarketFeedHub (3-Tier Routing)"]
        F1["Tier 1: MT5 Native MCP<br/>Local JSON-RPC (<5ms)"]
        F2["Tier 2: Gate WebSockets<br/>Spot WS v4 + TradFi WS"]
        F3["Tier 3: Gate REST Poller<br/>TokenBucket <= 2 req/s"]
        F1 -->|failover| F2 -->|failover| F3
    end

    subgraph Smc["SMC Math Core (2-Tier Fallback)"]
        S1["Tier 1: Rust FFI cdylib<br/>libcharterm_core (<0.2ms)"]
        S2["Tier 2: TypeScript In-Memory<br/>(~1ms)"]
        S1 -->|unavailable| S2
    end
```

- **SSE Candle Stream (`/api/desk/candle-stream`)**: Drops closed-market bars via `isSymbolMarketClosed`, emits 15s keepalive pings, and batches updates client-side in `useCandleStream` on `requestAnimationFrame` with automatic gap healing on `visibilitychange`.
- **Audio & Neural TTS (`/api/audio/tts`, `lib/audio/`)**: `lib/audio/tts-server.ts` and `charterm_server` invoke `crates/charterm_tts` (Kokoro ONNX for English, Piper VITS for Vietnamese via system `libonnxruntime.so` + `libespeak-ng`), caching generated buffers (`X-TTS-Cache: HIT | MISS`, `Cache-Control: public, max-age=3600`) and queueing chimes + speech sequentially for MT5 and Playbook events.

---

## 6. Dual Runtime, Before vs After Rust Comparison & Design Tokens

### 6.1 Production Runtime (`crates/charterm_server`) vs Dev Fallback (`scripts/prod-server.ts`)
- **Primary Pure-Rust Server (`./target/release/charterm_server`, `13M`)**:
  - Loads `.env` and `.env.local` via `env_loader.rs`, opens `MainDb` (`data/charterm.sqlite`) and `CandleDb` (`data/market-history.sqlite`) with `rusqlite` WAL mode, starts `mt5_worker`, and spawns a 300-second background WAL checkpoint loop.
  - Serves all **47 `/api/*` routes**, `/healthz`, immutable `/assets/*` (with bounded 64-entry `flate2` gzip LRU cache), `public/*` (with traversal protection), and SPA fallback `_shell.html` from `dist/client`.
- **Bun Fallback (`scripts/prod-server.ts`)**: Kept for `bun run start` (`Bun.serve` + `dist/server/index.js` + `idleTimeout: 255`), while `bun dev` runs `rsbuild dev` with `src/routes/api.$.ts`.

### 6.2 Before vs After Rust Migration

| Component | Before (Bun / Node / Python) | After (Pure-Rust Cargo Workspace) | Crate / Artifact |
| :--- | :--- | :--- | :--- |
| **HTTP + SSE + SPA** | `Bun.serve` (`scripts/prod-server.ts`) + SSR `dist/server` | Axum `0.8` + Tokio + static `dist/client` SPA | `crates/charterm_server` (`13M`) |
| **SMC / ORB Math** | TS (~1 ms) or Bun `dlopen` FFI (`<0.2 ms`) | Linked in-process as `rlib` + `cdylib` (`1.3M`) for Bun FFI | `crates/charterm_core` |
| **SQLite Engine** | `node:sqlite` + Drizzle ORM | `rusqlite` bundled WAL + 300s checkpoint (TS Drizzle kept for dev/tests) | `charterm_server/src/db/` |
| **Chart Rasterizer** | `sharp` (libvips native addon) | Pure-Rust SVG/PNG chart rasterizer | `charterm_server/src/charts/` |
| **Neural TTS** | Python Kokoro/Piper worker (`onnxruntime`) | NDJSON daemon (`dlopen libonnxruntime.so` + `libespeak-ng`) | `crates/charterm_tts` (`623K`) |
| **News Aggregator** | TS fetch/parse scripts | `libcurl` FFI multi-source scraper (20 feeds) | `crates/charterm_news` (`675K`) |
| **Propr WebSocket** | JS WebSocket client | `libcurl` FFI WebSocket bridge + `ws_hub.rs` | `crates/charterm_ws_bridge` (`494K`) |
| **Decision Model** | Python PyTorch `Julia-1` | Native safetensors + BLAS inference | `crates/charterm_julia` (`712K`) |
| **Docker Runner** | Required Bun + `node_modules` + Python/PyTorch | `debian:bookworm-slim` + static `dist/client` (zero Bun/Node/Python) | `Dockerfile` |

### 6.2 Core Design Tokens & Type Scale (`app/globals.css`)

Typography uses `Inter Variable` + `JetBrains Mono Variable` across a 7-step semantic terminal scale (`--text-micro` `11px` floor through `--text-kpi-hero` `24px`).

| Token | AMOLED Obsidian (Dark) | Cool Paper (Light) | Role |
| :--- | :--- | :--- | :--- |
| `--background` | `oklch(0 0 0)` (`#000000`) | `oklch(0.985 0.003 240)` | Canvas level 0 |
| `--card` | `oklch(0.082 0.004 250)` | `oklch(1 0 0)` | Surface level 1 + hairline border |
| `--primary` | `oklch(0.78 0.145 160)` | `oklch(0.46 0.12 165)` | Brand focal accent |
| `--bull` | `oklch(0.75 0.155 158)` | `oklch(0.460 0.120 168.0)` | Bullish / Buy / TP |
| `--bear` | `oklch(0.68 0.205 24)` | `oklch(0.52 0.19 25)` | Bearish / Sell / SL |

### 6.3 SSR Hydration Contract (TanStack Start + React 19)
1. Never access `window`, `document`, `localStorage`, or `sessionStorage` during render.
2. Guard client-only storage behind SSR no-op shims (e.g., `layoutStorage` in `components/panels/terminal-canvas.tsx`).
3. Gate client-only mounts with `useState(false)` + `useEffect` or `useSyncExternalStore`.

---

**Next → [13 AI Tools & 47 REST APIs](./tools-api.md)**
