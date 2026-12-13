[Home](../../README.md) · [Docs Index](../README.md) · **User Guide: Overview** · [Next: MT5 & Telegram →](./mt5-telegram.md)

# User Guide: Research Desk Overview

> [!TIP]
> **TL;DR:** Charterm splits your trading day across **5 dedicated hubs** (`/` Terminal, `/macro`, `/portfolio`, `/playbook`, `/chat`), pairs a GPU WebGL2 chart with **7 Pure Price Action presets**, and adds a live **Audio Desk** (9 Playbook sound packs + pure-Rust Kokoro/Piper neural voice callouts).

<p align="center">
  <img src="../assets/screens/terminal.png" alt="Charterm Trading Terminal showing WebGL2 AuroraChart, docked drawing toolbar, and Trading Cockpit" width="100%" />
</p>

> [!CAUTION]
> Research and educational use only. Charterm does not place brokerage orders automatically and does not provide financial advice.

---

## 1. The 5 Hubs

| Hub | Route | Sub-Views | What Lives Inside |
| :--- | :--- | :--- | :--- |
| **Trading Terminal** | `/` | `/?symbol=...&tf=...`<br>`/?tab=overview`<br>`/?tab=watchlist` | SSR-prefetched `XAUUSD` `h1`. WebGL2 `AuroraChart` (24px OHLC telemetry bar, right-margin label rail, killzone ribbons, Playbook overlay toggle), **7 indicator presets** (incl. `orb_fvg`), docked header drawing toolbar (8 tools), Vela Bar Replay, collapsible `TerminalBottomDock` (Positions / History / News), collapsed-by-default `MtfHud`, avionics `ContextRail` with 230° `ChallengeMeters` & 24H session radar, 5-dot Workspace Compass Floating Dock, Watchlist sidebar, and Mobile Cockpit Drawer. |
| **Macro & Intelligence** | `/macro` | `/macro`<br>`/macro?tab=calendar`<br>`/macro?tab=correlation` | Live FX Sessions + `SessionOrbitalDial`, 5 DST-aware ICT Killzones (`America/New_York`), Silver Bullet windows, interactive UTC/UTC+7 timeline scrubber, Economic Calendar (Forex Factory / FXEmpire with stale cache fallback), and Pearson Log-Returns Correlation observatory (2–6 symbols). |
| **Portfolio & Quant** | `/portfolio` | `/portfolio`<br>`/portfolio?tab=gate`<br>`/portfolio?tab=backtest`<br>`/portfolio?tab=shadow` | Shared Account Spine, MT5 Live + **Propr.xyz** Live & ULID Order Gateway + Prop Firm Reset Guard (`propr`, `goat`, `ftmo`, `the5ers`, `e8`, `custom`) + 20W `HeatmapChart` / `DayGrid` calendar, **Gate.io Finance** multi-wallet NAV, Stocks/ETF, Dividends & Simple Earn (`?tab=gate`), Trade Journal & Backtest Lab (`TradeChartReviewDialog`, CSV/Markdown export), and **Shadow Audit** (6 behavioral biases + counterfactual equity). |
| **Price Action Playbook** | `/playbook` | `/playbook`<br>`/playbook?tab=pretrade`<br>`/playbook?tab=live`<br>`/playbook?tab=backtest` | Consolidated 4-tab `Inspector` workspace (`H1 → M5`): live 8-Step PA Funnel (`/playbook`), unified 3-column **Pre-Trade Gate** (`?tab=pretrade`; legacy aliases `?tab=scorecard`, `?tab=sizing`), **Live Signals** tracker (`?tab=live`), and **100-Trade Backtest** MAE/MFE audit (`?tab=backtest`; legacy alias `?tab=audit`). |
| **AI Copilot** | `/chat` | `/chat`<br>`/chat/$threadId` | Full-screen or drawer (`@assistant-ui/react`), Solo or Swarm committee mode, DeepSeek (`deepseek-flash`, thinking ON) / LM Studio local, unified slash commands (`/plan`, `/smc`, `/scan`, `/propr`, `/cal`, `/news`), PanelUI `Message` + reasoning-token `Usage` ring, **13 unified server tools**, and `trade_memory`. |

<details>
<summary><b>Legacy 308 Redirects (<code>src/routes/$.tsx</code>)</b></summary>

- `/terminal`, `/analyze`, `/forecast`, `/overview`, `/watchlist`, `/knowledge`, `/blog`, `/academy` → `/`
- `/sessions` → `/macro` · `/calendar` → `/macro?tab=calendar` · `/correlation` → `/macro?tab=correlation`
- `/mt5` → `/portfolio` · `/backtest`, `/journal` → `/portfolio?tab=backtest`

</details>

---

## 2. Trading Terminal (`/`)

### 2.1 `AuroraChart` WebGL2 Engine (`components/charts/aurora/`)
- **5-layer hybrid canvas stack**: Background 2D → WebGL2 instanced SDF candlesticks & volume (with automatic Canvas 2D fallback) → Primitives & single-pass collision labels (`label-layer.ts`, `primitives-renderer.ts`) → Price/Time scales → High-frequency crosshair HUD.
- **24px OHLC Telemetry Bar & Right-Margin Label Rail**: Compact live bar readout paired with right-margin viewport presets, non-overlapping label lanes, killzone ribbons, and hover-to-reveal segment HUDs.
- **Zero float jitter**: Timestamps live in `Float64Array` and render relative to the viewport origin `T0`.
- **Zero-GC live ticks**: `CandleAnimator` uses exponential lerp (`easeRate = 26.0`, `pulseDecayRate = 3.5`) and snaps immediately when `prefers-reduced-motion` is active.
- **Weekend & daily breaks**: Draws historical gap separators, live halt projections, and UTC+7 reopen countdowns on non-crypto markets (distinguishing hard weekend/daily closes from holiday probes).

### 2.2 Keyboard Navigation, Floating Dock & PanelUI Command Palette

<p align="center">
  <img src="../assets/screens/command-palette.png" alt="PanelUI Command Palette overlay on Trading Terminal" width="90%" />
</p>

- **`Ctrl+K` / `Cmd+K`**: Opens the instant PanelUI `Command.Dialog` to switch symbols (`XAUUSD`, `EURUSD`, `GBPUSD`, `BTCUSD`), jump timeframes (`/1m`, `/5m`, `/15m`, `/1h`, `/4h`, `/1d`), or open `/playbook`.
- **`Ctrl+,` / `Cmd+,`**: Opens the modular **Settings Command Deck** with instant deck search across Theme, Audio, Data Source, and Chart Layout.
- **`Ctrl+1` .. `Ctrl+4` & `RailNav` Floating Dock**: Jump directly between core hubs or use the 5-dot Workspace Compass embedded in the bottom status bar (with upward subtab popups and optional pin toggle).
- **Watchlist Sidebar**: Toggle left watchlist panel or open full multi-pair view at `/?tab=watchlist` (edits persist to SQLite `kv` key `desk:watchlist:symbols`, max 8 symbols; reset via `bun run db:clean`).
- **Candle Countdown (`CandleCountdownBadge`)**: Live timer to current bar close.

### 2.3 All 7 Indicator Presets (`lib/desk/indicator-profiles.ts`)

Presets separate trading lenses across **12 overlay keys** (`sr`, `structure`, `ob`, `liq`, `htf`, `kz`, `orb_fvg`, `mtf_dash`, `ema`, `vwap`, `pp`, `breaks`) stored in local preferences (`breaks` can be toggled independently from `ChartMarketStatusBadge` without switching the active preset to custom):

| Preset ID | Display Focus | Enabled Overlays |
| :--- | :--- | :--- |
| `pa_sr` | Vùng Giá Phản Ứng / Reaction Zones *(terminal default)* | All reachable ATR S/R zones (★ highlights high-reaction) |
| `pivot_range` | Pivot & Biên Độ / Pivot & Mean-Reversion | Fibonacci Pivot Points (`P, R1–R3, S1–S3`) + Anchored VWAP `±1.5σ` |
| `smc_core` | Chuyên SMC / SMC Core | Market structure (`BOS/CHoCH/MSS` + `EQ 50%`) + fresh OB/BB/FVG + Liquidity Sweeps + Killzone boxes |
| `price_structure` | Chuyên Cấu Trúc Giá / Price Structure | Market structure (`BOS/CHoCH` + `EQ 50%`) + HTF levels (`PDH/PDL`, `PWH/PWL`) + `MtfHud` |
| `xau_session_edge` | Chuyên Vàng (XAUUSD) / Gold Session & Flip | Research-backed Gold combo: ATR S/R Flip + HTF (`PDH/PDL`) + Liquidity Sweeps + Asia `Q25-/Q75+` Killzones |
| `orb_fvg` | NY ORB(30m) + FVG Orderflow | Pure NY Opening Range (30m) + Fair Value Gap without S/R clutter |
| `clean` | Nến Trơn / Clean Chart | Raw candlesticks only (all 12 overlays off) |

### 2.4 Docked Drawing Toolbar, Vela Bar Replay, Playbook Overlay & Bottom Dock
- **Docked Drawing Toolbar (`components/charts/aurora/drawings.ts`, `drawing-toolbar.tsx`, terminal header)**: Localized labels, OHLC magnet snap (`off` → `weak` → `strong` via `snapToCandleBuffer`), `Shift` angle lock (`applyAngleLock`), and **8 tools**: `cursor`, `measure`, `trendline`, `ray`, `horizontal`, `fvg_box`, `position_long`, `position_short`.
- **Vela Bar Replay (`use-bar-replay.ts`, `replay-toolbar.tsx`)**: Strict no-lookahead slicing (`[0..T]`)—every structure break and overlay recalculates exclusively on visible candles. Playback speeds: `0.5x` (2000 ms), `1x` (1000 ms), `2x` (500 ms), `5x` (200 ms).
- **Live Playbook Chart Overlay (`usePlaybookSignal`, `playbook-chart-overlays.ts`)**: Optional toggle on `/` that streams active `H1 → M5` Pure Price Action levels across **6 setups** (`trend_pullback`, `breakout_retest`, `liquidity_sweep_reversal`, `range_fade`, `false_breakout`, `smc_a_sequence`) and **3 execution models** (`confirmation`, `retest`, `limit_ce`) directly onto `AuroraChart` (`MIN_EXECUTABLE_SCORE = 8` on the 9-point scorecard, Grade A `>= 7/9` & `R:R >= 2.0:1`).
- **Collapsible `TerminalBottomDock` (`components/panels/terminal-canvas/terminal-bottom-dock.tsx`)**: Resizable bottom dock with three tabs—**Positions** (Deck or Table mode), **History**, and **News**—plus Entry/SL/TP projection onto `AuroraChart` when clicking any ticket.

---

## 3. Price Action Playbook (`/playbook`)

<p align="center">
  <img src="../assets/screens/playbook.png" alt="Price Action Playbook live 8-stage funnel with A+ execution card" width="100%" />
</p>

The `/playbook` hub turns [`docs/trading-guide/price-action-playbook-2026.md`](../trading-guide/price-action-playbook-2026.md) into a consolidated 4-tab `Inspector` workspace (`H1 → M5`) across `XAUUSD`, `EURUSD`, `GBPUSD`, `USDJPY`, and `BTCUSD`:
- **8-Step PA Funnel (`/playbook`)**: Walks live price through HTF dealing range, Premium/Discount & OTE (`0.618–0.786`), liquidity sweep, MSS/displacement, FVG/OB entry, and live R-multiple tracking (`PENDING → ACTIVE → TP1_HIT → TP2_HIT | BE_HIT | SL_HIT`).
- **Pre-Trade Gate (`?tab=pretrade`; legacy aliases `?tab=scorecard`, `?tab=sizing`)**: Unified 3-column gate combining the interactive 9-Point A+ Scorecard (`>= 7/9` Grade A, `>= 8/9` automated engine threshold), Live Lot & Stop-Placement Sizing, SOP Pre-Trade Checklist, and an on-demand **Anti-DCA Simulator** (`anti-dca-sheet.tsx`) showing why averaging down destroys prop firm daily limits.
- **Live Signals (`?tab=live`)**: Multi-symbol tracked signal monitor fed by SQLite `trading_signals` (`/api/desk/playbook/signals`) with compact void reasons and live R telemetry.
- **100-Trade Backtest (`?tab=backtest`; legacy alias `?tab=audit`)**: Equity curve, MAE/MFE distribution, and frozen panoramic milestone snapshots stored in SQLite.

<p align="center">
  <img src="../assets/screens/pretrade-gate.png" alt="Playbook 3-column Pre-Trade Gate combining 9-point scorecard, position sizing, and SOP checklist" width="100%" />
</p>

---

## 4. Audio Desk & Neural Voice Callouts (`/api/audio/tts`)

Charterm routes sequential audio cues and optional local AI voice callouts through a **Web Audio mastering bus** (`lib/audio/audio-master.ts`, with **56 studio-mastered MP3 cues** and `AudioBuffer` LRU caching) for both **MT5 live trade events** (`/api/mt5/events`) and **Playbook signal milestones** (`signal`, `fill`, `tp1`, `tp2`, `sl`) without overlapping sounds. Configure packs, test demo sequences, or toggle voice callouts inside **Settings** (`lib/audio/sound-packs.ts`, `lib/audio/playbook-sound.ts`).

| Pack ID | Name | Style | Available In |
| :--- | :--- | :--- | :--- |
| `tos` | Thinkorswim | Metal service bell, 2.2s coin-win chime, deep bass SL | Trading & Playbook |
| `mt5` | MetaTrader 4/5 | Classic Forex desktop chimes (1.3s–2.1s) | Trading & Playbook |
| `ctrader` | cTrader Desk | Natural resonant announcement ding & crystal bells | Trading & Playbook |
| `bloomberg` | Bloomberg | Composed institutional studio cues for long sessions | Trading & Playbook |
| `binance` | Binance / Bybit | Crisp high-tempo coin cascades for fast volatility | Trading & Playbook |
| `robinhood` | Robinhood Soft | Warm win chimes & calm SL cue to defuse revenge tilt | Trading & Playbook |
| `voice` | IBKR / Ninja Voice | Short studio pre-chime + local neural voice callout | Trading & Playbook |
| `studio` | Studio Pro | Clean resonant studio crystal chimes | Playbook |
| `meme` | Meme Pack | Retro 8-bit cues (Alert `!`, Mario Coin, Level Up, Airhorn, Sad Trombone) | Playbook |

**Local Neural TTS Voices (`/api/audio/tts` via pure-Rust `crates/charterm_tts` NDJSON daemon with `libonnxruntime` + `libespeak-ng`):**
- **English (`kokoro-onnx`)**: `af_heart` (US F), `am_michael` (US M), `bm_george` (UK M), `af_bella` (US F).
- **Vietnamese (`piper-tts`, offline)**: `vi_VN-vais1000-medium` (VN F).

---

## 5. Themes, Settings & Offline Playbooks

<p align="center">
  <img src="../assets/theme-split.png" alt="AMOLED Obsidian Dark vs Cool Paper Light split view" width="100%" />
</p>

| Setting | Options | Notes |
| :--- | :--- | :--- |
| **Theme** | AMOLED Obsidian / Cool Paper | True-black `#000000` canvas with mint accent, or warm Cool Paper light with deep teal ink (GPU radial-wave View Transition syncs PanelUI chrome + WebGL2 `AuroraChart`). |
| **AI Provider & Thinking** | DeepSeek (`deepseek-flash`) / LM Studio | Thinking **ON** by default (`DEFAULT_REASONING_EFFORT = "high"`, env override `max`). LM Studio runs locally with tool calling disabled. |
| **Market Data Source** | `mt5` / `gate` | `MarketFeedHub` prefers MT5 Local MCP → Gate Spot/TradFi WS → Gate REST (`<= 2 req/s`). |
| **Dual Clock & PWA** | UTC + UTC+7 · Installable | Live dual clock in status bar; offline PWA support (`charterm-v2`) via `public/sw.js` and institutional AMOLED `public/offline.html`. |

**Offline Self-Contained HTML Playbooks (`docs/trading-guide/`):**
- [Price Action Playbook 2026](../trading-guide/price-action-playbook-2026.md) ([HTML](../trading-guide/price-action-playbook-2026.html))
- [Prop Firm Playbook 2026](../trading-guide/prop-firm-playbook-2026.md) ([HTML](../trading-guide/prop-firm-playbook-2026.html))
- [Vest Markets Guide 2026](../trading-guide/vest-markets-guide-2026.md) ([HTML](../trading-guide/vest-markets-guide-2026.html))

---

**Next → [MT5 Native MCP, Risk Guard & Telegram](./mt5-telegram.md)**
