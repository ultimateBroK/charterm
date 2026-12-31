[Home](../../README.md) / [Docs Index](../README.md) / [← Concepts](../1-user-guide/concepts.md) / **System map** / [Next → API reference](tools-api.md)

# System Map & Architecture

> [!NOTE]
> The browser runs a **TanStack Start SPA** built by Rsbuild. In production, a single **Axum `charterm_server`** binary serves `dist/client`, all HTTP/SSE routes, SQLite storage, and companion integrations. In development, [scripts/dev.ts](../../scripts/dev.ts) launches or reuses Rust and proxies API calls from the UI server.

```mermaid
flowchart TB
  Browser["DeskShell · React"] --> Router["TanStack Router and Query"]
  Router --> Chart["TerminalCanvas · AuroraChart"]
  Router -->|HTTP| Server["Axum · charterm_server"]
  Server -->|SSE| Browser
  Server --> Feed["Market feeds and session rules"]
  Feed --> History[("market-history.sqlite")]
  Server --> Main[("charterm.sqlite")]
  Server --> Demo["Gate Demo simulator"]
  Demo --> Main
  Server --> Live["Propr orders and safety checks"]
  Main --> Worker["Opt-in Propr funding worker"]
  Worker --> Live
  Server --> Chat["Chat provider and tools"]
```

---

## Follow a chart request

1. **Browser prefetch.** [The index route](../../src/routes/_desk.index.tsx) resolves `symbol` and `tf`/`timeframe`. Its loader exits immediately during server rendering; the browser reads the saved source and prefetches while the shell mounts.
2. **Cold preview & final series.** [Desk series](../../crates/charterm_server/src/routes/desk_series.rs) picks the requested or saved source. Cold Gate requests can stream a partial NDJSON preview parsed by [initial-series.ts](../../lib/desk/initial-series.ts), cached with `updatedAt: 0` so it never blocks a refresh.
3. **Source-isolated history.** Range lookups include `source`. `gate-tradfi` routes to the literal CFD symbol without spot aliases, and SQLite isolates feeds even when symbol, interval, and timestamp collide.
4. **Live SSE updates.** `/api/desk/candle-stream` pushes live bar events. Always inspect both the initial snapshot and the stream when a bar looks stale — `/healthz` reports process liveness only.

---

## Module ownership

| Area | Entry points | Boundary |
| --- | --- | --- |
| **Navigation** | [DeskShell](../../components/shell/desk-shell.tsx), [hub registry](../../lib/shell/nav.ts), [redirects](../../lib/shell/legacy-redirects.json) | Five hubs share the shell. `/demo` changes account mode and reuses Terminal. |
| **Chart** | [React controller](../../packages/react/src/aurora-chart.tsx), [host](../../components/charts/aurora/) | `@auroragl/core` owns rendering and drawing geometry; React owns lifecycle; host supplies instruments, overlays, and controls. |
| **Positions & Replay** | [Bottom dock](../../components/panels/terminal-canvas/terminal-bottom-dock.tsx), [use-bar-replay](../../components/panels/terminal-canvas/use-bar-replay.ts) | Dock layout, tabs, position views, telemetry, and no-lookahead replay belong to the host. |
| **Gate Demo** | [Demo desk](../../components/gate/demo-desk.tsx), [use-demo](../../lib/gate/use-demo.ts), [Rust simulator](../../crates/charterm_server/src/demo/mod.rs) | Order ticket, sizing, protection, and dialogs are separated; commands carry an account revision. |
| **Propr Live** | [Position actions](../../components/mt5/propr-position-actions.tsx), [HTTP helpers](../../lib/propr/http.ts), [handlers](../../crates/charterm_server/src/routes/propr.rs) | The server handles live order requests. A separate [worker](../../crates/charterm_server/src/propr/break_even.rs) manages confirmed funding watches. |
| **Portfolio & Risk** | [Risk Guard](../../components/mt5/risk-guard-card.tsx), [editor](../../components/mt5/use-risk-guard-editor.ts) | Adapters supply snapshots; shared packages compute metrics and render the position corridor. |
| **Signals** | [Signal repository](../../crates/charterm_server/src/db/signal_repo/) | Queries, persistence, event history, snapshots, and execution updates live in dedicated submodules. |
| **Chat** | [Tool registry](../../crates/charterm_server/src/ai/tools/mod.rs), [chart adapter](../../components/tool-ui/chart/README.md) | Server execution emits text and structured UI payloads. Saved threads may reflect older schemas. |

---

## Account loading

The [Portfolio loader](../../src/routes/_desk.portfolio.tsx) prefetches the selected Propr account in the browser with a 15-second freshness window. It skips this step for `?mode=demo` and `?tab=gate`. The [shared portfolio hook](../../lib/mt5/use-mt5-portfolio-data.tsx) supplies the active account to the overview, journal, and Shadow Audit. [MT5 preferences](../../lib/mt5/enabled.ts) start unknown, so the [MT5 client](../../lib/mt5/account-client.ts) can wait for the server preference before polling.

The [Demo session](../../lib/gate/use-demo.ts) polls by symbol every second while enabled. A write cancels the outstanding query and includes the account revision. The client discards stale poll results that race with the write. The server still checks the revision to handle concurrent clients.

## Shared price-action contract

[contract.json](../../crates/charterm_core/src/price_action/contract.json) defines the setup codes and priorities, execution codes, and minimum score and reward-to-risk ratio. [TypeScript](../../lib/signals/price-action-contract.ts) imports it directly. The [Rust build script](../../crates/charterm_core/build.rs) validates contiguous codes and unique priorities, then generates `pa_contract.rs` in Cargo's output directory.

When editing the contract, keep numeric codes stable for existing callers. Rebuild the native library before running parity checks.

```sh
cargo test --locked -p charterm_core --lib contract_tests
cargo build --locked --release -p charterm_core
bun test lib/signals/price-action-native.test.ts
```

## Chart & design contracts

- **Rendering & drawings.** WebGL2 with Canvas 2D fallback, **19 drawing tools**, and series styles including `heikin_ashi`. Host code binds `components/charts/aurora/drawings.ts` to `packages/core/src/drawings/` for hit testing, `snapToCandleBuffer`, and `applyAngleLock`.
- **Ergonomics.** Preserve `textScale` and the `Alt+V` hide-all shortcut when editing toolbars. The `trend_signals` overlay remains independent of automated execution qualification.
- **UI system.** [components/panelui/](../../components/panelui/) contains **68 PanelUI entries** at its top level excluding tests (including subdirectories). Follow [DESIGN.md](../../DESIGN.md) for semantic tokens. See [the workspace guide](../../packages/README.md) for standalone package imports.

---

## Runtime & build boundary

The [Rust workspace](../../Cargo.toml) contains **7 crates**:

| Crate | Role |
| --- | --- |
| `charterm_server` | Axum HTTP/SSE server, SPA static serving, SQLite, AI tools, Gate Demo, Telegram rasterizer |
| `charterm_core` | SMC/ORB/backtest math linked as `rlib` in production (and `cdylib` for Bun dev/test FFI) |
| `charterm_curl` | Shared hardened `libcurl` HTTP & WebSocket transport |
| `charterm_ws_bridge`, `charterm_news`, `charterm_tts`, `charterm_julia` | Companion binaries for Propr WS, news scraping, neural speech, and local inference |

> [!TIP]
> Before the Rust migration, production ran on a Bun SSR server. Today [build-prod.ts](../../scripts/build-prod.ts) builds the static SPA and release workspace, and [start-rust.ts](../../scripts/start-rust.ts) launches the binary. Bun remains a build/test tool only.

For `/api/audio/tts`, successful responses include `X-TTS-Engine` when available, `X-TTS-Cached: 1 | 0`, and `Cache-Control: no-store, no-cache, must-revalidate`. On HTTP `503`, check [voice prerequisites](../3-operations/platform-setup.md).

---

**Next → [Tools and API reference](tools-api.md)**
