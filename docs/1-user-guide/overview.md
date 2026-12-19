[Home](../../README.md) · [Docs Index](../README.md) · **User Guide: Overview** · [Next: MT5 & Telegram →](./mt5-telegram.md)

# User Guide: Research Desk Overview

> [!TIP]
> **TL;DR:** Charterm splits your trading day across dedicated hubs (`/` Terminal, `/macro`, `/portfolio`, `/chat`, `/blog`), pairs the **`@auroragl/*` WebGL2 chart** (**13 series styles**, **19 drawing tools**, **Trend Signals Pro**, **7 Pure Price Action presets**) with a live **Audio Desk** (7 Trading sound packs + pure-Rust Kokoro/Piper neural voice callouts).

<p align="center">
  <img src="../assets/screens/terminal.png" alt="Charterm Trading Terminal showing WebGL2 AuroraChart, docked drawing toolbar, and Trading Cockpit" width="100%" />
</p>

> [!CAUTION]
> Research and educational use only. Charterm does not place brokerage orders automatically and does not provide financial advice.

---

## 1. The Hubs

| Hub | Route | Sub-Views | What Lives Inside |
| :--- | :--- | :--- | :--- |
| **Trading Terminal** | `/` | `/?symbol=...&tf=...`<br>`/?tab=overview`<br>`/?tab=watchlist` | SSR-prefetched `XAUUSD` `h1`. `@auroragl/*` WebGL2 `AuroraChart` (**13 series styles** incl. `heikin_ashi`, 24px OHLC telemetry bar, borderless scale insets, corner scale menu), **7 indicator presets** (`8` curated active keys incl. `trend_signals`, **`Alt+V`** quick hide-all), floating pill dock (**19 drawing tools** across 6 groups + marquee batch ops), Vela Bar Replay, collapsible `TerminalBottomDock` (dock height lock & smooth transition glide, Positions / History / News), chart vault door loader, collapsed-by-default `MtfHud`, avionics `ContextRail` with 230° `ChallengeMeters`, mobile chart HUD & compact legend tray, Watchlist sidebar. |
| **Macro & Intelligence** | `/macro` | `/macro`<br>`/macro?tab=calendar`<br>`/macro?tab=correlation` | PanelUI-standardized hub on **local `UTC+7`**: live FX Sessions + `SessionOrbitalDial`, 5 DST-aware ICT Killzones (`America/New_York`), Silver Bullet windows, Economic Calendar (**Biquote** default, `fxempire` fallback, stale cache fallback), responsive mobile briefing sheet, and Pearson Log-Returns Correlation observatory (2–6 symbols). |
| **Portfolio & Quant** | `/portfolio` | `/portfolio`<br>`/portfolio?tab=gate`<br>`/portfolio?tab=backtest`<br>`/portfolio?tab=shadow` | Compact 2×2 sticky mobile `AccountSpine`, MT5 Live + **Propr.xyz** Live & ULID Order Gateway + Prop Firm Reset Guard (`propr`, `goat`, `ftmo`, `the5ers`, `e8`, `custom`, auto-save settings) + 2×2 `PulseBand` + 20W `HeatmapChart` / `DayGrid` calendar + symmetric signed radar, **Gate.io Finance** (`?tab=gate`), Trade Journal & Backtest Lab (`?tab=backtest`), and modularized **Shadow Audit** (`?tab=shadow`: 6 behavioral biases + mobile card ledger + unclipped M30 inspection). |
| **AI Copilot** | `/chat` | `/chat`<br>`/chat/$threadId` | Full-screen or drawer (`@assistant-ui/react`), Solo or Swarm committee mode, DeepSeek (`deepseek-flash`, thinking ON) / Google AI Studio (`gemini-4-hydrogen`), unified slash commands (`/plan`, `/smc`, `/scan`, `/propr`, `/cal`, `/news`), PanelUI `Message` + reasoning-token `Usage` ring, **12 unified server tools**, and `trade_memory`. |
| **Research Blog** | `/blog` | `/blog`<br>`/blog/$slug` | 42 long-form trading craft, prop-firm, AI philosophy, and market-microstructure essays with interactive PanelUI diagrams. |

<details>
<summary><b>Legacy 308 Redirects (<code>src/routes/$.tsx</code>)</b></summary>

- `/terminal`, `/analyze`, `/forecast`, `/overview`, `/watchlist`, `/knowledge`, `/blog`, `/academy` → `/`
- `/sessions` → `/macro` · `/calendar` → `/macro?tab=calendar` · `/correlation` → `/macro?tab=correlation`
- `/mt5` → `/portfolio` · `/backtest`, `/journal` → `/portfolio?tab=backtest`

</details>

---

## 2. Trading Terminal (`/`)

### 2.1 `AuroraChart` WebGL2 Engine (`@auroragl/*`, `components/charts/aurora/`)
- **Extracted monorepo packages (`packages/`)**: `@auroragl/core`, `@auroragl/smc`, `@auroragl/react`, and `@auroragl/ui` power the 5-layer hybrid canvas stack (Background 2D → WebGL2 instanced SDF candlesticks/volume with Canvas 2D fallback → Primitives & single-pass collision labels → Price/Time scales → High-frequency crosshair HUD).
- **13 Series Display Styles (`packages/core/src/series-styles.ts`)**: `bars`, `candles`, `hollow_candles`, `hlc_bars`, `line`, `line_markers`, `step_line`, `area`, `hlc_area`, `baseline`, `columns`, `high_low`, and **`heikin_ashi`** (raw OHLC prices stay preserved for labels and drawings).
- **Chart Chrome & Mobile HUD**: Borderless scale insets, corner scale menu, viewport-clamped context menu, chart vault door loader with stream-error retry, compact legend tray, and mobile chart HUD clearances.
- **Zero float jitter & Zero-GC live ticks**: Timestamps live in `Float64Array` relative to viewport origin `T0`; `CandleAnimator` uses exponential lerp (`easeRate = 26.0`, `pulseDecayRate = 3.5`) respecting `prefers-reduced-motion`.
- **Weekend & daily breaks**: Draws historical gap separators, live halt projections, and local `UTC+7` reopen countdowns on non-crypto markets.

### 2.2 Keyboard Navigation, Floating Dock & PanelUI Command Palette

<p align="center">
  <img src="../assets/screens/command-palette.png" alt="PanelUI Command Palette overlay on Trading Terminal" width="90%" />
</p>

- **`Ctrl+K` / `Cmd+K`**: Opens the instant PanelUI `Command.Dialog` to switch symbols (`XAUUSD`, `EURUSD`, `GBPUSD`, `BTCUSD`), jump timeframes (`/1m`, `/5m`, `/15m`, `/1h`, `/4h`, `/1d`), or open `/blog`.
- **`Ctrl+,` / `Cmd+,`**: Opens the modular **Settings Command Deck** with instant deck search across Theme, Audio, Data Source, and Chart Layout.
- **`Ctrl+1` .. `Ctrl+4` & `RailNav` Floating Dock**: Jump directly between core hubs or use the 5-dot Workspace Compass embedded in the bottom status bar (with upward subtab popups and optional pin toggle).
- **Watchlist Sidebar**: Toggle left watchlist panel or open full multi-pair view at `/?tab=watchlist` (edits persist to SQLite `kv` key `desk:watchlist:symbols`, max 8 symbols; reset via `bun run db:clean`).
- **Candle Countdown (`CandleCountdownBadge`)**: Live timer to current bar close.

### 2.3 All 7 Indicator Presets & Trend Signals Pro (`lib/desk/indicator-profiles.ts`)

`IndicatorKey` defines **13 keys** stored under `IND_PREF_KEY = "desk:analyze:indicators:v27-curated"`. The Chart Settings & Legend UI exposes **8 curated active keys** (`htf`, `ob`, `kz`, `pp`, `ema`, `mtf_dash`, `breaks`, and **`trend_signals`** — Trend Signals Pro in its own `signal_engine` group), while 5 deprecated keys (`sr`, `structure`, `liq`, `orb_fvg`, `vwap`) are hidden from the UI and forced off on sanitize. Press **`Alt+V`** to quickly toggle hide-all indicators (`breaks` stays independent on `ChartMarketStatusBadge`).

| Preset ID | Display Focus | Enabled Overlays |
| :--- | :--- | :--- |
| `pa_sr` | Vùng Giá Phản Ứng / Reaction Zones *(terminal default)* | All reachable ATR S/R zones (★ highlights high-reaction) |
| `pivot_range` | Pivot & Biên Độ / Pivot & Mean-Reversion | Fibonacci Pivot Points (`P, R1–R3, S1–S3`) + Anchored VWAP `±1.5σ` |
| `smc_core` | Chuyên SMC / SMC Core | Market structure (`BOS/CHoCH/MSS` + `EQ 50%`) + fresh OB/BB/FVG + Liquidity Sweeps + Killzone boxes |
| `price_structure` | Chuyên Cấu Trúc Giá / Price Structure | Market structure (`BOS/CHoCH` + `EQ 50%`) + HTF levels (`PDH/PDL`, `PWH/PWL`) + `MtfHud` |
| `xau_session_edge` | Chuyên Vàng (XAUUSD) / Gold Session & Flip | Research-backed Gold combo: ATR S/R Flip + HTF (`PDH/PDL`) + Liquidity Sweeps + Asia `Q25-/Q75+` Killzones |
| `orb_fvg` | NY ORB(30m) + FVG Orderflow | Pure NY Opening Range (30m) + Fair Value Gap without S/R clutter |
| `clean` | Nến Trơn / Clean Chart | Raw candlesticks only (all 12 overlays off) |

### 2.4 Floating Pill Drawing Dock, Vela Bar Replay & Bottom Dock
- **Floating Pill Drawing Dock (`packages/core/src/drawings/`, `components/charts/aurora/drawings.ts`, `drawing-toolbar.tsx`)**: Localized floating pill dock with OHLC magnet snap (`off` → `weak` → `strong` via `snapToCandleBuffer`), `Shift` angle lock (`applyAngleLock`), marquee multi-select, batch drag & quickbar, context menu, object manager/inspector popovers, persisted prefs (`magnet`, `stay-in-mode`, `hide-all`), and **19 drawing tools** across **6 groups**:
  - `cursor`: `cursor`
  - `lines`: `trendline`, `ray`, `extended_line`, `arrow`, `horizontal`, `horizontal_ray`, `vertical`, `crossline`, `channel`
  - `zones`: `fib_retracement`, `fvg_box`, `rect`
  - `positions`: `position_long`, `position_short`
  - `annotation`: `brush`, `path`, `text`
  - `measure`: `measure`
- **Vela Bar Replay (`use-bar-replay.ts`, `replay-toolbar.tsx`)**: Strict no-lookahead slicing (`[0..T]`)—every structure break and overlay recalculates exclusively on visible candles. Playback speeds: `0.5x` (2000 ms), `1x` (1000 ms), `2x` (500 ms), `5x` (200 ms).
- **Collapsible `TerminalBottomDock` (`components/panels/terminal-canvas/terminal-bottom-dock.tsx`)**: Resizable dock with height lock, smooth view transition glide, and three tabs—**Positions** (Deck or Table mode), **History**, and **News**—plus Entry/SL/TP projection onto `AuroraChart` when clicking any ticket.

---

## 3. Audio Desk & Neural Voice Callouts (`/api/audio/tts`)

Charterm routes sequential audio cues and optional local AI voice callouts through a **Web Audio mastering bus** (`lib/audio/audio-master.ts`, with studio-mastered MP3 cues and `AudioBuffer` LRU caching) for **MT5 live trade events** (`/api/mt5/events`) without overlapping sounds. Configure packs, test demo sequences, or toggle voice callouts inside **Settings** (`lib/audio/sound-packs.ts`).

| Pack ID | Name | Style |
| :--- | :--- | :--- |
| `tos` | Thinkorswim | Metal service bell, 2.2s coin-win chime, deep bass SL |
| `mt5` | MetaTrader 4/5 | Classic Forex desktop chimes (1.3s–2.1s) |
| `ctrader` | cTrader Desk | Natural resonant announcement ding & crystal bells |
| `bloomberg` | Bloomberg | Composed institutional studio cues for long sessions |
| `binance` | Binance / Bybit | Crisp high-tempo coin cascades for fast volatility |
| `robinhood` | Robinhood Soft | Warm win chimes & calm SL cue to defuse revenge tilt |
| `voice` | IBKR / Ninja Voice | Short studio pre-chime + local neural voice callout |

**Local Neural TTS Voices (`/api/audio/tts` via pure-Rust `crates/charterm_tts` NDJSON daemon with `libonnxruntime` + `libespeak-ng`):**
- **English (`kokoro-onnx`)**: `af_heart` (US F), `am_michael` (US M), `bm_george` (UK M), `af_bella` (US F).
- **Vietnamese (`piper-tts`, offline)**: `vi_VN-vais1000-medium` (VN F).

---

## 4. Themes, Settings & Offline Trading Guides

<p align="center">
  <img src="../assets/theme-split.png" alt="AMOLED Obsidian Dark vs Cool Paper Light split view" width="100%" />
</p>

| Setting | Options | Notes |
| :--- | :--- | :--- |
| **Theme** | AMOLED Obsidian / Cool Paper | True-black `#000000` frosted canvas with mint accent, or sharpened Cool Paper light with deep teal ink ([`DESIGN.md`](../../DESIGN.md); GPU radial-wave View Transition syncs PanelUI chrome + WebGL2 `AuroraChart`). |
| **Text Scale (`textScale`)** | `compact` / `standard` / `large` | Global readability setting (`lib/desk/chart-appearance.ts`) propagating across UI chrome and `AuroraTheme`. |
| **AI Provider & Thinking** | DeepSeek (`deepseek-flash`) / Google AI Studio (`gemini-4-hydrogen`) | Thinking **ON** by default (`DEFAULT_REASONING_EFFORT = "high"`, env override `max` for DeepSeek, `xhigh` for Gemini 4). Both support all 12 unified tools and vision. |
| **Market Data Source** | `mt5` / `gate` | `MarketFeedHub` prefers MT5 Local MCP → Gate Spot/TradFi WS → Gate REST (`<= 2 req/s`). |
| **Local Clock & PWA** | `UTC+7` · Installable | Standardized local `UTC+7` across Macro/Calendar/Sessions; offline PWA support (`charterm-v2`) via `public/sw.js` and institutional AMOLED `public/offline.html`. |

**Offline Self-Contained HTML Guides (`docs/trading-guide/`):**
- [Price Action & Market Structure](../trading-guide/price-action-market-structure.md) ([HTML](../trading-guide/price-action-market-structure.html))
- [Four Perp Prop Firms 2026](../trading-guide/prop-firms-4way-2026.md) ([HTML](../trading-guide/prop-firms-4way-2026.html))
- [Vest Markets Guide 2026](../trading-guide/vest-markets-guide-2026.md) ([HTML](../trading-guide/vest-markets-guide-2026.html))

---

**Next → [MT5 Native MCP, Risk Guard & Telegram](./mt5-telegram.md)**
