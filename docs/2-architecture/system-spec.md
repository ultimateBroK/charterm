# Architecture: System Spec

Technical layout of **Charterm — Research Desk** (`TanStack Start + Rsbuild / Rspack + React 19 + TypeScript 5.9 + Bun`).

---

## 1. High-Level Topology

```text
Browser Client (AMOLED Flat · Dual Clock UTC / UTC+7)
  ├─ 5 Hubs: / (Terminal) · /macro · /portfolio · /model-lab · /chat
  │    GET /api/desk/*            -> lib/desk · lib/playbook -> lib/forex & Rust FFI
  │    SSE /api/desk/candle-stream -> useCandleStream (rAF queue)
  │    GET /api/desk/playbook     -> 8-stage Playbook funnel
  │    GET/POST /api/mt5/*        -> MT5 MCP + Risk Guard
  │    POST /api/telegram/*       -> Telegram + Sharp charts
  └─ Charts & UI: AuroraChart (WebGL2 + 2D) + CandlestickChart + PanelUI
       ├─ Vela Bar Replay (no-lookahead)
       ├─ Drawing Tools (OHLC magnet snap, trendline, horizontal, fvg_box, position, measure)
       └─ Strategy Dock (6 setups · 3 execution models · 9-pt scorecard)
            │
            │ POST /api/chat
            ▼
TanStack Start API Multiplexer (src/routes/api.$.ts -> app/api/*)
  ├─ Providers: DeepSeek (deepseek-flash default) | LM Studio (local, tools off)
  ├─ Workflow: PtcRunner · TaskDag · GroundingGate · SwarmCommittee
  ├─ Prompt Pipeline: immutable prefix + sanitizer + dynamic context + MT5 DST offset
  └─ 17 AI Tools (lib/tools/*.ts)
       │
       ├── MarketFeedHub (MT5 MCP -> Gate Spot/TradFi WS -> Gate REST <=2 req/s)
       ├── Forex Factory / FXEmpire (stale cache fallback)
       ├── MT5 Native MCP (JSON-RPC :22345–22350)
       └── SMC Core (Rust FFI <0.2ms -> TS ~1ms -> Python scripts/smc_scanner.py ~600ms)
```

---

## 2. Layers

| Layer | Paths | Responsibility |
|:---|:---|:---|
| **Routes** | `src/routes/*` | TanStack Router: 5 hubs (`_desk.index.tsx`, `_desk.macro.tsx`, `_desk.portfolio.tsx`, `_desk.model-lab.tsx`, `_desk.chat*.tsx`), API splat (`api.$.ts`), 308 redirects (`$.tsx`, `_desk.playbook.tsx`). |
| **Terminal UI** | `components/terminal/*`, `components/desk/*`, `components/panels/terminal-canvas/*`, `components/shell/*` | `AuroraChart`, Vela Replay, Drawing tools, Strategy Dock/Toolbar, MT5 bottom tray, `CommandBar`, `CommandPalette` (`Ctrl+K`), `AdhdMtfHud`, `ChallengeMeters`. |
| **Aurora Chart** | `components/charts/aurora/*`, `components/charts/aurora-chart.tsx` | Hybrid WebGL2 + 2D canvas stack: GPU instanced SDF candles, `label-layer.ts` collision pass, `primitives-renderer.ts`, `candle-animator.ts`, Canvas 2D fallback. |
| **PanelUI & Chat Charts** | `components/panelui/*`, `components/charts/candlestick-chart.tsx`, `components/evilcharts/*` | Primitives (`Kpi`, `Card`, `Frame`, `RangeMeter`, `FunnelChart`, `HeatmapChart`, `MirrorAreaChart`, `RadarChart`, `RingChart`, `AreaChart`, `DayGrid`, `Timeline`, `Inspector`, `NavRail`) + SVG `CandlestickChart`. |
| **Playbook Engine** | `lib/playbook/*`, `components/desk/playbook/*` | 8-stage funnel (`runPlaybookPipeline`, `buildDcaHazardTable`) wired to `/model-lab` via `/api/desk/playbook`. |
| **Rust FFI SMC** | `crates/charterm_core`, `lib/forex/smc/` | Rust cdylib (`libcharterm_core.so`/`.dylib`) loaded via Bun `dlopen` (`charterm_smc_scan`, `charterm_smc_backtest`, `charterm_free_string`). |
| **Schedule & Specs** | `lib/forex/market-schedule.ts`, `lib/market/contract-spec.ts` | Asset class hours, 3-mode weekend breaks, contract multipliers/spreads. |
| **Feed Hub** | `lib/forex/market-feed-hub.ts`, `lib/forex/gate-tradfi-ws.ts`, `lib/forex/gate-ws.ts` | 3-tier feed routing + `TokenBucketLimiter` (<= 2 req/s) + live M1 candle aggregation. |
| **Desk & Signal APIs** | `src/routes/api.$.ts`, `app/api/*`, `lib/desk/*`, `lib/signals/*` | 31 REST endpoints + SSE candle stream + signal/backtest engine. |
| **Bias Engine** | `lib/desk/behavioral-bias-engine.ts` | 6 biases + counterfactual equity curve for `/portfolio?tab=shadow`. |
| **MT5 & Guard** | `lib/mt5/mcp-client.ts`, `lib/mt5/mcp-detector.ts`, `lib/mt5/prop-firm-reset.ts` | Auto-probe ports 22345–22350, JSON-RPC client, prop firm reset clocks + DD checks. |
| **Telegram** | `app/api/telegram/*`, `lib/telegram/*` | `grammy` alerts + Sharp PNG chart rendering. |
| **AI & Tools** | `app/api/chat/route.ts`, `lib/tools/*`, `lib/ai/*` | AI SDK v7 `streamText`, 17 tools, `PtcRunner`, `TaskDag`, `GroundingGate`, `SwarmCommittee`. |
| **Storage & PWA** | `lib/db/*`, `lib/forex/candle-storage.ts`, `public/sw.js` | Dual SQLite (`charterm.sqlite`, `market-history.sqlite`), SW + `public/offline.html`. |

---

## 3. Chart & Interaction Engines

### 3.1 `AuroraChart` (`components/charts/aurora/`, `components/charts/aurora-chart.tsx`)
5-layer canvas stack:
1. **Layer 0 (Canvas 2D)**: Background, grid, bands, box fills.
2. **Layer 1 (WebGL2, Canvas 2D fallback)**: `gl.drawArraysInstanced()` SDF rounded candles + volume (`sdRoundedBox`).
3. **Layer 2 (Canvas 2D)**: Grid lines & primitives (`primitives-renderer.ts`) + single-pass label collision (`label-layer.ts`).
4. **Layer 3 (Canvas 2D)**: Price/time scales (`scale-renderer.ts`).
5. **Layer 4 (Canvas 2D)**: Crosshair & high-frequency HUD (`hud-controller.ts`).

Key mechanics:
- **Timestamps**: Stored in `Float64Array` (`data-buffer.ts`), passed relative to viewport origin `T0` to prevent 32-bit float jitter.
- **Zero-GC animation (`candle-animator.ts`)**: Exponential lerp `easeRate = 26.0`, `pulseDecayRate = 3.5` (snaps immediately when `reducedMotion` is true).

### 3.2 Vela Bar Replay (`components/panels/terminal-canvas/use-bar-replay.ts`, `replay-toolbar.tsx`)
- Slices local candle buffer to `[0..T]`.
- Recomputes all structure/overlays on visible slice only -> zero lookahead bias.
- Speeds: `0.5x` (2000ms), `1x` (1000ms), `2x` (500ms), `5x` (200ms).

### 3.3 Drawing Tools (`components/panels/terminal-canvas/drawing-tools.ts`)
- Tools: `cursor`, `trendline`, `horizontal`, `fvg_box`, `position_long`, `position_short`, `measure`.
- Magnet modes: `off | weak | strong` (`snapToCandleOHLC`) + Shift angle lock (`applyShiftAngleSnap`).
- `convertDrawingsToPrimitives` converts drawings into `AuroraChart` boxes/segments/levels.

### 3.4 Strategy Dock, Logistic Gate & Playbook
- **Strategy Dock**: 6 setups, 3 execution models, `/api/desk/price-action-signal`, `/api/desk/price-action-backtest`.
- **Logistic Gate (`lib/signals/gate/`)**: Optional meta-label filter (`models/signal-gate.json`, trained via `scripts/train-gate.ts`). Shadow mode default (`SIGNAL_GATE_SHADOW !== "0"`).
- **Playbook (`lib/playbook/pipeline.ts`)**: 8-stage live funnel via `/api/desk/playbook` + `buildDcaHazardTable`.

---

## 4. Market Schedule & Weekend Breaks (`lib/forex/market-schedule.ts`)

- **Asset classes**: `crypto` (24/7/365), `metals` (23/5, daily break 17:00–18:00 NY), `forex` (24/5), `commodities` & `indices_us` (23/5 CME), `indices_eu`, `indices_asia`, `index_currency`.
- **3 Break Modes**:
  1. Historical dashed separator + gap pip badge.
  2. Live halt shade + reopen countdown (`weekend_closed` / `daily_break`).
  3. TF adaptation: full on `M1–H4`, separator only on `D1`, hidden on `W1`, `MN1`, `crypto`.

---

## 5. Streaming, Rust FFI & Bias Engine

### 5.1 `MarketFeedHub` (`lib/forex/market-feed-hub.ts`)
1. **Tier 1**: MT5 Local MCP (FX/Metals/Indices). Fails over on repeated errors/stale ticks.
2. **Tier 2**: Gate Spot WS v4 (`gate-ws.ts`, crypto) + Gate TradFi WS (`gate-tradfi-ws.ts`, FX/CFD).
3. **Tier 3**: Gate TradFi REST poller guarded by `TokenBucketLimiter` (capacity `2`, `2 req/s`).

### 5.2 SSE `/api/desk/candle-stream`
- Streams `text/event-stream`. Drops bars during closed hours (`isSymbolMarketClosed`). Sends keepalive ping every 15s.
- Client `useCandleStream` batches updates on `requestAnimationFrame` and heals gaps on `visibilitychange`.

### 5.3 Rust FFI (`crates/charterm_core/src/lib.rs`, `lib/forex/smc/native-smc-bridge.ts`)
- Compiled cdylib (`libcharterm_core.so` / `.dylib`) loaded via Bun FFI `dlopen`.
- C ABI exports: `charterm_smc_scan`, `charterm_smc_backtest`, `charterm_free_string` (plus optional `wasm` feature exports).
- 3-tier fallback: **Rust FFI (<0.2ms)** -> **TS in-memory (~1ms)** -> **Python subprocess (`pixi run python scripts/smc_scanner.py`, ~600ms)**.

### 5.4 Behavioral Bias Engine (`lib/desk/behavioral-bias-engine.ts`)
Detects 6 biases (`EarlyExit`, `Revenge`, `FOMO`, `Disposition`, `Anchoring`, `ProtectiveExit`) and computes counterfactual equity + `deltaTotalPnl`.

---

## 6. Design Tokens (`app/globals.css`)

| Token | Dark (AMOLED Flat) | Light (Cool Paper) | Use |
|:---|:---|:---|:---|
| `--background` | `oklch(0 0 0)` (`#000000`) | `oklch(0.985 0.003 240)` | Canvas background |
| `--card` | `oklch(0.068 0.003 250)` | `oklch(1 0 0)` | Card surface + hairline border |
| `--primary` | `oklch(0.78 0.145 160)` | `oklch(0.46 0.12 165)` | Primary accent |
| `--bull` | `oklch(0.75 0.155 158)` | `oklch(0.460 0.120 168.0)` | Bullish / Buy / TP |
| `--bear` | `oklch(0.68 0.205 24)` | `oklch(0.52 0.18 25)` | Bearish / Sell / SL |

---

## 7. SSR Hydration Rules (TanStack Start + React 19)

1. Never read `localStorage`, `sessionStorage`, `window`, or `document` during render.
2. Wrap browser-only storage with no-op SSR shims (e.g., `layoutStorage` in `components/panels/terminal-canvas.tsx`).
3. Gate client-only mounts with `useState(false)` + `useEffect(() => setMounted(true), [])` or `useSyncExternalStore` (e.g., `components/shell/desk-shell.tsx`, `components/panelui/slider.tsx`).
