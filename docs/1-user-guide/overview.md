# User Guide: Research Desk

> [!CAUTION]
> Research and education only. Not financial advice.

---

## 1. 5 Hubs

| Hub | Route | Subtabs | What inside |
|:---|:---|:---|:---|
| **Trading Terminal** | `/` | `/?symbol=...&tf=...`<br>`/?tab=overview`<br>`/?tab=watchlist` | Default SSR `XAUUSD` `m15`. WebGL2 `AuroraChart`, 7 indicator presets, Vela Bar Replay, Drawing tools, Strategy Dock, MT5 bottom tray, `AdhdMtfHud`, Watchlist sidebar (`Ctrl+K`), Mobile Cockpit Drawer. |
| **Macro & Intelligence** | `/macro` | `/macro`<br>`/macro?tab=calendar`<br>`/macro?tab=correlation` | FX Sessions + ICT Killzones (DST-aware `America/New_York`, Silver Bullet, UTC/UTC+7 dual clock), Economic Calendar (Forex Factory / FXEmpire + stale cache fallback), Pearson Log-Returns Correlation (2–6 symbols). |
| **Portfolio & Quant** | `/portfolio` | `/portfolio`<br>`/portfolio?tab=backtest`<br>`/portfolio?tab=shadow` | MT5 Live + Prop Firm Reset Guard (Goat, FTMO, The5ers, E8) + Telegram/MCP config; Trade Journal & Backtest Lab (SMC tags, CSV/Markdown export, `TradeChartReviewDialog`); Shadow Audit (6 behavioral biases + counterfactual equity). |
| **Price Action Playbook** | `/model-lab` | `/model-lab`<br>`/model-lab?tab=scorecard`<br>`/model-lab?tab=sizing`<br>`/model-lab?tab=audit` | Live 8-stage funnel (`/api/desk/playbook`) on `XAUUSD`, `EURUSD`, `GBPUSD`, `USDJPY`, `BTCUSD`. 4 tabs: 8-step funnel, 9-pt A+ scorecard, Lot & Anti-DCA table, 100-trade MAE/MFE audit. `/playbook` 308-redirects here. |
| **AI Copilot** | `/chat` | `/chat`<br>`/chat/$threadId` | Full-screen or drawer (`@assistant-ui/react`), DeepSeek (`deepseek-flash` default, thinking ON) / LM Studio local, 17 server tools, `trade_memory`. |

> [!NOTE]
> **308 Redirects (`src/routes/$.tsx`, `src/routes/_desk.playbook.tsx`):**
> - `/terminal`, `/analyze`, `/forecast`, `/overview`, `/watchlist`, `/knowledge`, `/blog`, `/academy` -> `/`
> - `/sessions` -> `/macro` · `/calendar` -> `/macro?tab=calendar` · `/correlation` -> `/macro?tab=correlation`
> - `/mt5` -> `/portfolio` · `/backtest`, `/journal` -> `/portfolio?tab=backtest`
> - `/playbook` -> `/model-lab` (keeps query string)

---

## 2. Settings

| Setting | Options | Details |
|:---|:---|:---|
| **Theme** | AMOLED Obsidian / Cool Paper | Dark (`#000000` canvas, mint accent) or light bone paper (teal ink). |
| **Thinking Mode** | On / Off | Default **ON** for DeepSeek (`DEFAULT_REASONING_EFFORT = "high"`, env override `max`). |
| **AI Provider** | DeepSeek / LM Studio | DeepSeek Cloud (`deepseek-flash` default) or LM Studio OpenAI-compat (`http://localhost:1234/v1`, tool calling off). |
| **Data Source** | `mt5` / `gate` | `MarketFeedHub` prefers MT5 Local MCP -> Gate Spot/TradFi WS -> Gate REST fallback. |
| **Top Bar Clock** | Dual Clock | Live **UTC** + **UTC+7** (Vietnam). |
| **PWA** | Auto | Installable via `public/sw.js` + `InstallPrompt`. Offline fallback `public/offline.html`. |

---

## 3. Trading Terminal (`/`)

Terminal SSR prefetches `XAUUSD` `m15` from `gate` (`src/routes/_desk.index.tsx`).

### 3.1 AuroraChart (`components/charts/aurora/`)
- **Hybrid 5-layer stack**: Layer 0 Background 2D -> Layer 1 WebGL2 instanced candles/volume (Canvas 2D fallback) -> Layer 2 Primitives 2D (`label-layer.ts`, `primitives-renderer.ts`) -> Layer 3 Scales 2D -> Layer 4 HUD/Crosshairs 2D.
- **No precision drift**: `Float64Array` timestamps, viewport-relative shader math.
- **Zero-GC animation**: `CandleAnimator` exponential decay (`easeRate = 26.0`, `pulseDecayRate = 3.5`).
- **Weekend breaks**: Shows gap separator, live halt projection, reopen countdown.
- **Mobile Cockpit Drawer**: Compact mobile controls for pair/timeframe/MT5 without blocking chart.

### 3.2 Shortcuts & Toolbar
- **Watchlist Toggle**: Left sidebar `WatchlistSidebar` toggle.
- **Command Palette (`Ctrl+K` / `Cmd+K`)**: Jump symbols and timeframes fast.
- **Hub Shortcuts**: `Ctrl+1..4` switch hubs.
- **Candle Countdown (`CandleCountdownBadge`)**: Time left to bar close.

### 3.3 7 Indicator Presets (`lib/desk/indicator-profiles.ts`)
| Preset | What shows |
|:---|:---|
| `smc_blocks` *(default)* | Order Blocks (+OB/-OB), Breaker Blocks (+BB/-BB), 50% Mean Threshold, structure breaks |
| `trend_mtf` | EMA 89 trend filter + `AdhdMtfHud` 10-TF dashboard + structure breaks |
| `vwap` | Session Anchored VWAP + StdDev bands + breaks |
| `key_levels` | HTF levels (PDH/PDL, PWH/PWL) + ICT Killzones + breaks |
| `pivots` | Multi-TF Fibonacci Pivot Points (`P`, `R1–R5`, `S1–S5`) + breaks |
| `clean` | Raw candles only |
| `full` | All 8 indicator layers on |

### 3.4 MTF Fibonacci Pivots
When `pp` (Pivot Points) is enabled (`lib/forex/indicators/pivot-points.ts`):
- Auto-adapts anchor by chart timeframe (D1 / W1 / M1 sessions).
- Plots central Pivot `P`, resistance `R1–R5`, support `S1–S5`.

### 3.5 `AdhdMtfHud` (`components/desk/adhd-hud.tsx`)
Floating MTF confluence HUD on Terminal (alias `AdhdPerformanceHud`):
- Shows **10 Timeframes** (`1m`, `3m`, `5m`, `15m`, `30m`, `1h`, `2h`, `4h`, `8h`, `1d`) with Bull/Bear count; click badge to switch TF.
- Shows **EMA 89** context on active TF (`Above EMA (+Bullish)` / `Below EMA (-Bearish)`).
- Shows **Conflict Warning** + 1-click **Sync HTF** button when active TF fights HTF bias.
- Shows active **ICT Killzone**. Collapsible, dockable left/right.

### 3.6 Vela Bar Replay (`use-bar-replay.ts`, `replay-toolbar.tsx`)
- **No-lookahead**: Slices bars to `[0..T]`. All structure/overlay math runs only on visible bars.
- **Controls**: Play/Pause, Step Forward/Backward, Scrubber slider, Speeds `0.5x` (2000ms), `1x` (1000ms), `2x` (500ms), `5x` (200ms).

### 3.7 Drawing Toolbar (`drawing-tools.ts`, `drawing-toolbar.tsx`)
- **Magnet Mode**: `off` -> `weak` -> `strong` (`snapToCandleOHLC`). Shift key locks angle (`applyShiftAngleSnap`).
- **Tools**: `cursor`, `trendline`, `horizontal`, `fvg_box`, `position_long`, `position_short`, `measure`.

### 3.8 Strategy Dock (`price-action-strategy-dock.tsx`)
- **6 Setups**: `trend_pullback`, `breakout_retest`, `liquidity_sweep_reversal`, `range_fade`, `false_breakout`, `smc_a_sequence`.
- **3 Execution Models**: `confirmation`, `retest`, `limit_ce`.
- **9-Pt Scorecard**: Grade A requires score >= 7/9 and R:R >= 2.0:1.

### 3.9 MT5 Bottom Tray
Drag tray at bottom of Terminal for live Open Positions and History Trades. Click trade to inspect Entry/SL/TP on chart.

---

## 4. Watchlist (`/?tab=watchlist`)

1. Quick view in left `WatchlistSidebar`.
2. Full view at `/?tab=watchlist` (H1 candles, spread, day change).
3. Edit symbols/order -> **Save** writes to SQLite `kv` table key `desk:watchlist:symbols` (`PUT /api/desk/prefs`, max 8 symbols).
4. Reset DB + default watchlist (`XAUUSD`):
   ```bash
   bun run db:clean
   ```

---

## 5. Trading Playbooks (`docs/trading-guide/`)

3 playbooks + self-contained offline HTML versions (no server needed):
- `docs/trading-guide/price-action-playbook-2026.md` + `.html` (14 chapters; live-synced at `/model-lab`)
- `docs/trading-guide/prop-firm-playbook-2026.md` + `.html` (Goat, FTMO, The5ers, E8 rules, DD, sizing)
- `docs/trading-guide/vest-markets-guide-2026.md` + `.html` (15 chapters + 3 appendices: perp, cross margin, funding, Vest Capital)

---

## 6. Shadow Audit (`/portfolio?tab=shadow`)

`lib/desk/behavioral-bias-engine.ts` audits closed MT5 trades + journal against plan:
- **6 Biases**: `EarlyExit`, `Revenge`, `FOMO`, `Disposition`, `Anchoring`, `ProtectiveExit`.
- **Counterfactual Equity Curve**: Actual Equity vs Ideal Equity (if zero rule breaks). `Delta = Ideal - Actual`.
- **`ShadowTradeInspectionDialog`**: Click any flagged trade to inspect candles, exit gap, and save lesson to `trade_memories`.
