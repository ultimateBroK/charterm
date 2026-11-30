[Home](../../README.md) · [Docs Index](../README.md) · [← Concepts](../1-user-guide/concepts.md) · **System Spec** · [Next: Tools & APIs →](./tools-api.md)

# Architecture: System Specification

> [!TIP]
> **TL;DR:** Charterm runs on **TanStack Start + Rsbuild / Rspack + React 19 + TypeScript 5.9 + Bun**, pairing a 5-layer WebGL2 chart (`AuroraChart`), **54 PanelUI Web primitives**, sub-millisecond **Rust FFI SMC math**, a local **Neural TTS Audio Desk**, and **Dual SQLite (WAL)** storage.

---

## 1. High-Level Topology

```mermaid
flowchart TB
    subgraph Client["Browser Client (AMOLED Obsidian / Cool Paper · PanelUI 54 Primitives)"]
        HUBS["5 Hubs: / · /macro · /portfolio · /playbook · /chat"]
        CHART["AuroraChart (5-Layer WebGL2 + 2D)<br/>Replay · Docked Drawings · Strategy Dock · MtfHud"]
        AUDIO["Client Audio Queue<br/>7 Trading / 9 Playbook Packs · Sequential Playback"]
    end

    subgraph Server["TanStack Start API Multiplexer (src/routes/api.$.ts -> 38 Routes)"]
        CORE["Core (4)<br/>/api/chat · /api/models · /api/storage · /api/audio/tts"]
        DESK["Desk & Playbook (16)<br/>Series · SMC · Signals · Backtest · SSE Candle Stream"]
        MT5API["MT5 & Quant (8)<br/>Account · SSE Trade Events · Risk Guard · Fingerprint"]
        GATEAPI["Gate.io Finance (4)<br/>Account · Config · History · Telegram Digest"]
        TGAPI["Telegram Suite (6)<br/>Positions · Sharp Charts · Account Growth"]
    end

    subgraph Runtime["Engines & Persistence"]
        FEED["MarketFeedHub<br/>MT5 MCP -> Gate WS -> Gate REST (<=2 req/s)"]
        SMC["SMC Core<br/>Rust FFI (<0.2ms) -> TS (~1ms) -> Python (~600ms)"]
        TTS["TTS Worker (scripts/tts_worker.py)<br/>Kokoro ONNX (EN) · Piper TTS (VI)"]
        DB["Dual SQLite WAL<br/>data/charterm.sqlite + data/market-history.sqlite"]
    end

    HUBS --> CORE & DESK & MT5API & GATEAPI & TGAPI
    CHART --> DESK
    AUDIO --> CORE & MT5API
    DESK --> FEED & SMC & DB
    CORE --> TTS & DB
    MT5API --> FEED & DB
    GATEAPI --> DB
```

---

## 2. Layer Responsibility Matrix

| Layer | Paths | Responsibility |
| :--- | :--- | :--- |
| **Routes** | `src/routes/*` | TanStack Router: 5 hubs (`_desk.index.tsx`, `_desk.macro.tsx`, `_desk.portfolio.tsx`, `_desk.playbook.tsx`, `_desk.chat*.tsx`), API multiplexer (`api.$.ts`), 308 redirects (`$.tsx`). |
| **Terminal Chrome** | `components/terminal/*`, `components/desk/*`, `components/panels/terminal-canvas/*`, `components/shell/*` | `AuroraChart` wrapper, 24px OHLC telemetry bar, Vela Bar Replay, docked header drawing toolbar, `TerminalBottomDock` (Positions/History/News), `CommandBar`, PanelUI `CommandPalette` (`Ctrl+K`), `RailNav` 5-dot floating dock, collapsed-by-default `MtfHud`, avionics `ContextRail`, 230° `ChallengeMeters`. |
| **Aurora WebGL2 Engine** | `components/charts/aurora/*`, `components/charts/aurora-chart.tsx` | 5-layer GPU instanced SDF candle renderer, `Float64Array` buffer, single-pass `label-layer.ts`, `primitives-renderer.ts`, `candle-animator.ts`, Canvas 2D fallback. |
| **PanelUI Design System** | `components/panelui/*` (**54 primitives**) | Unified `@base-ui/react` + `tailwind-variants` UI chrome and telemetry widgets (`Frame`, `Inspector`, `Card`, `Kpi`, `RangeMeter`, `Command`, `Sheet`, `Tabs`, `NavRail`, charts, inputs). |
| **Playbook Engine** | `lib/playbook/*`, `components/desk/playbook/*` | Consolidated 4-tab `Inspector` workspace (`runPlaybookPipeline`, `PlaybookPreTradeView`, `AntiDcaSheet`, `usePlaybookSignal` chart overlay) + tracked signal lifecycle (`/api/desk/playbook/signals`). |
| **Rust FFI SMC Core** | `crates/charterm_core`, `lib/forex/smc/` | Compiled Rust cdylib (`libcharterm_core.so`/`.dylib`) loaded via Bun `dlopen` (`charterm_smc_scan`, `charterm_smc_backtest`, `charterm_free_string`). |
| **Audio & Neural TTS** | `lib/audio/*`, `app/api/audio/tts/route.ts`, `scripts/tts_worker.py` | Web Audio mastering bus (`lib/audio/audio-master.ts`, 56 mastered MP3 cues), 7 Trading / 9 Playbook sound packs, sequential cue playback, local Kokoro ONNX (EN) & Piper TTS (VI) speech synthesis with PCM loudness mastering. |
| **Market Schedule & Specs** | `lib/forex/market-schedule.ts`, `lib/market/contract-spec.ts` | Asset-class trading hours, 3-mode weekend breaks, contract multipliers & spreads. |
| **Market Feed Hub** | `lib/forex/market-feed-hub.ts`, `lib/forex/gate-tradfi-ws.ts`, `lib/forex/gate-ws.ts` | 3-tier feed routing + `TokenBucketLimiter` (`<= 2 req/s`) + live M1 candle aggregation. |
| **Desk & Signal APIs** | `src/routes/api.$.ts`, `app/api/*`, `lib/desk/*`, `lib/signals/*` | **38 REST & SSE endpoints** + signal lifecycle + panoramic milestone snapshot engine. |
| **Gate.io Finance** | `lib/gate/*`, `components/gate/*`, `app/api/gate/*` | Read-only Gate.io v4 client, multi-wallet NAV, Stocks/ETF & Simple Earn dashboard, 5-min `gate_equity_snapshots`, CSV export, Telegram digest. |
| **Behavioral Bias Engine** | `lib/desk/behavioral-bias-engine.ts` | 6 behavioral biases + counterfactual equity delta for `/portfolio?tab=shadow`. |
| **MT5, Guard & Telegram** | `lib/mt5/*`, `app/api/mt5/*`, `app/api/telegram/*` | Native MCP port detector (`22345–22350`), live `/api/mt5/events` SSE, strategy fingerprint, Prop Firm Reset Guard, `grammy` + `sharp` Telegram suite (6 endpoints). |
| **AI Copilot & Tools** | `app/api/chat/route.ts`, `lib/tools/*`, `lib/ai/*` | AI SDK v7 `streamText`, **17 server tools**, `PtcRunner`, `TaskDag`, `GroundingGate`, `SwarmCommittee`. |
| **Dual SQLite & Prod Server** | `lib/db/*`, `lib/forex/candle-storage.ts`, `scripts/prod-server.ts`, `public/sw.js` | Isolated WAL SQLite databases, Bun gzip-cached prod server (`idleTimeout: 255`), PWA service worker. |

---

## 3. PanelUI Web Design Language (`components/panelui/` — 54 Primitives)

Charterm's interface is standardized on **54 PanelUI Web primitives** built over `@base-ui/react` and `tailwind-variants`, enforcing eight structural rules:

1. **Color Is a Role, Never a Value**: UI chrome uses semantic roles (`primary`, `info`, `success`, `warning`, `destructive`) rather than raw Tailwind palette overrides or hardcoded hex fills.
2. **Concentric Tray & Panel Geometry**: `Frame` nests rounded inner panels concentrically inside outer trays (`default`, `band`, `inset`, `plain`), preventing double borders.
3. **Tinted Status vs. Single Solid Focal Accent**: Only the primary focal action uses solid `bg-primary`; status badges use `color-mix(in oklab, ...)` tints readable across dark and light modes.
4. **Compound Parts + Base UI `render`**: Dot-notation composition (`Frame.Header`, `Command.Dialog`, `Sheet.Content`, `Tabs.Trigger`) with polymorphic `render` props.
5. **Data-First KPI Grammar**: Tabular numerals (`tabular-nums`), `RollingNumber` live animations, and signed polarity-aware `Kpi.Trend`.
6. **Quiet AMOLED Surface Hierarchy**: Zero legacy `.glass-*` / `.liquid-glass-*` blur clutter—clean flat elevation from `#000000` canvas (`--background`) through `--card`, `--muted`, and `--popover` with hairline `1px` borders.
7. **Tactile Physics & Reduced-Motion Discipline**: Weighted drawers, sliding tab markers, instant zero-animation `Command.Dialog`, and `motion-reduce` guards everywhere.
8. **Accessibility Contracts**: Explicit `aria-label` on icon controls, semantic `role="alert"` / `role="status"` on `Alert`, and keyboard-only focus rings.

<details>
<summary><b>All 54 PanelUI primitives in <code>components/panelui/</code></b></summary>

`alert` · `alert-dialog` · `area-chart` · `avatar` · `badge` · `bar-chart` · `breadcrumb` · `button` · `button-group` · `candlestick-chart` · `card` · `checkbox` · `chip` · `choice-cards` · `combobox` · `command` · `day-grid` · `dialog` · `field` · `frame` · `funnel-chart` · `heatmap-chart` · `input` · `inspector` · `kpi` · `label` · `menu` · `message` · `mirror-area-chart` · `nav-rail` · `navigation-menu` · `not-found` · `pagination` · `pie-chart` · `progress` · `prompt` · `radar-chart` · `radio-group` · `range-meter` · `rolling-number` · `scroll-area` · `select` · `sheet` · `slider` · `spinner` · `stat` · `switch` · `table` · `tabs` · `textarea` · `toast` · `toolbar` · `tooltip` · `usage`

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

    subgraph Smc["SMC Math Core (3-Tier Fallback)"]
        S1["Tier 1: Rust FFI cdylib<br/>libcharterm_core (<0.2ms)"]
        S2["Tier 2: TypeScript In-Memory<br/>(~1ms)"]
        S3["Tier 3: Python Subprocess<br/>scripts/smc_scanner.py (~600ms)"]
        S1 -->|unavailable| S2 -->|forcePython| S3
    end
```

- **SSE Candle Stream (`/api/desk/candle-stream`)**: Drops closed-market bars via `isSymbolMarketClosed`, emits 15s keepalive pings, and batches updates client-side in `useCandleStream` on `requestAnimationFrame` with automatic gap healing on `visibilitychange`.
- **Audio & Neural TTS (`/api/audio/tts`, `lib/audio/`)**: `lib/audio/tts-server.ts` invokes `scripts/tts_worker.py` (Kokoro ONNX for English, Piper TTS for Vietnamese), caching generated buffers (`X-TTS-Cache: HIT | MISS`, `Cache-Control: public, max-age=3600`) and queueing chimes + speech sequentially for MT5 and Playbook events.

---

## 6. Production Server, Design Tokens & SSR Rules

### 6.1 Production Server (`scripts/prod-server.ts`)
- Runs `Bun.serve` with `idleTimeout: 255` so long AI streaming and SSR routes never abort prematurely.
- Maintains a bounded **64-entry gzip LRU cache** (`Bun.gzipSync`, level 6) for immutable `/assets/*` payloads and dynamically compresses eligible JSON/HTML responses while bypassing `text/event-stream`.
- Boots the 24/7 MT5 background worker via `instrumentation.ts` and suppresses client disconnect noise via `lib/common/benign-network-errors.ts`.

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

**Next → [17 AI Tools & 38 REST APIs](./tools-api.md)**
