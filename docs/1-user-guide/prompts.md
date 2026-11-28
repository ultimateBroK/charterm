[Home](../../README.md) · [Docs Index](../README.md) · [← Discipline & Shadow Audit](./zen-wellness.md) · **Prompt Library** · [Next: Concepts →](./concepts.md)

# User Guide: AI Copilot Prompt Library (17 Tools)

> [!TIP]
> **TL;DR:** Give the AI Copilot four concrete anchors—**Symbol + Timeframe + Intent + Window**—so it selects the exact server tool, runs `GroundingGate`, and returns verifiable numbers instead of vague commentary.

<p align="center">
  <img src="../assets/screens/copilot.png" alt="Charterm AI Copilot hub with Solo/Swarm mode selector and slash command shortcuts" width="100%" />
</p>

---

## 1. The 4-Part Prompt Formula

| Piece | What to Specify | Examples |
| :--- | :--- | :--- |
| **1. Symbol** | Exact ticker | `XAUUSD`, `EURUSD`, `GBPUSD`, `USDJPY`, `BTCUSD`, `US30` |
| **2. Timeframe** | Execution or HTF candle | `m5`, `m15`, `m30`, `h1`, `h4`, `d1` |
| **3. Intent** | Exact analysis or action | `overview`, `strategy`, `SMC`, `position size`, `evaluate plan`, `batch scan` |
| **4. Window** | Lookback or session | `last 7 days`, `next 24h`, `today NY AM Killzone` |

**Example high-signal prompt:**
> `"Analyze XAUUSD M15, last 7 days, SMC (FVG, OB, OTE, NY Silver Bullet), top-down [H1] [M15] [M5] with next_24h news check."`

*(You can also type `/` in the composer for quick slash commands like `/pn XAUUSD`, `/plan XAUUSD`, `/news today`, and `/session`, toggle **Swarm** mode in the top bar for multi-persona committee review, and monitor both input/output and DeepSeek reasoning tokens via the PanelUI `Usage` ring in the header.)*

---

## 2. Copy-Paste Recipes by Scenario (All 17 Tools)

<details open>
<summary><b>A. Pre-Session Prep — Structure, Sessions, Calendar &amp; Macro (9 Tools)</b></summary>

#### `analyze_forex` — Candles, ATR14, MTF Fib Pivots & Pattern S/R
- `Overview XAUUSD H1 last 7 days: trend, ATR14, Fib pivots, S/R levels.`
- `Analyze GBPUSD H1 last 14 days with modules atr, pivot_fib, sr and candle chart.`

#### `forex_smc` · `forex_session` · `forex_full` — ICT / Smart Money & Killzones
- `Full ICT XAUUSD M15 via forex_full: run SMC, NY Killzones, and next_24h calendar.`
- `Run forex_smc on XAUUSD M5: unmitigated FVG, Order Blocks, BSL/SSL, and OTE.`
- `Run forex_session for today: when do London Open, NY AM Killzone, and NY PM Silver Bullet start in UTC+7?`

#### `forex_interpret` — Desk Score & Regime Readout
- `Run forex_interpret on XAUUSD M15 to score confluence (0–100) and classify the current regime.`

#### `economic_calendar` & `forex_web_analysis` — Catalysts & Curated Feeds
- `Check economic_calendar upcoming_high for USD and EUR.`
- `Scrape forex_web_analysis for XAUUSD technical and macro catalysts.`

#### `forex_correlation` & `compare_forex` — Cross-Pair Alignment
- `Compute forex_correlation Pearson matrix for XAUUSD, EURUSD, GBPUSD, USDJPY on H1.`
- `Use compare_forex normalized base-100 chart for EURUSD and GBPUSD over the last 14 days.`

</details>

<details open>
<summary><b>B. Execution Planning, Risk Sizing &amp; Multi-Pair Scanning (4 Tools)</b></summary>

#### `show_plan` & `evaluate_plan` — Structured Chain & Plan Grading
- `Call show_plan first, then run a top-down XAUUSD H4 -> M15 -> M5 analysis.`
- `Use evaluate_plan: buy XAUUSD M15 at 3560, SL 3550, TP 3585. Grade structure and R:R.`

#### `calculate_position_size` — Exact Prop-Safe Lot Sizing
- `Use calculate_position_size for XAUUSD: balance 10000 USD, risk 0.5%, entry 3572.19, SL 3589.92.`
- `Sell EURUSD at 1.0850, SL 1.0880, 50000 USD FTMO account, 0.5% risk. Exact lot size and pip risk?`

#### `batch_scan_workflow` — Concurrent Multi-Symbol Scanner (`PtcRunner`)
- `Run batch_scan_workflow on XAUUSD, EURUSD, GBPUSD, USDJPY (M15), minConfluence 65, sessionCheck true.`

</details>

<details>
<summary><b>C. Live MT5 Risk, Analytics, Journal &amp; Persistent Memory (4 Tools)</b></summary>

#### `get_risk_exposure` & `get_trade_analytics`
- `Run get_risk_exposure across all open MT5 positions (and check total floating DD).`
- `Run get_trade_analytics for this_month: win rate, profit factor, realized R:R.`

#### `export_trade_journal` & `trade_memory`
- `Use export_trade_journal for this_week in clean Markdown.`
- `Record in trade_memory: SELL XAUUSD M5 at 3572.19, SL 3589.92, TP 3536.73, pattern NY_SILVER_BULLET, session NY_PM.`
- `Lookup past trade_memory lessons, pattern_probabilities, and asset_profile for XAUUSD.`

</details>

---

## 3. Response Verification Checklist (`GroundingGate`)

Before acting on any AI analysis, verify these five checks:
1. **Explicit timeframe tags**: `[H1]`, `[M15]`, and `[M5]` contexts are separated cleanly.
2. **Minimum asymmetry**: Planned `R:R >= 2.0:1`.
3. **Prop-safe sizing**: Risk stays within `0.25%–0.50%` equity and daily shield buffer.
4. **Session & news hygiene**: Inside an active Killzone/Silver Bullet and clear of Tier-1 red news.
5. **Card-to-prose match**: Every price and metric cited in text matches the rendered tool card.

---

**Next → [Forex, ICT & Pure Price Action Concepts](./concepts.md)**
