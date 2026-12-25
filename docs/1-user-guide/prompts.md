[Home](../../README.md) · [Docs Index](../README.md) · [← Discipline & Shadow Audit](./zen-wellness.md) · **Prompt Library** · [Next: Concepts →](./concepts.md)

# User Guide: AI Copilot Prompt Library (12 Unified Tools)

> [!TIP]
> **TL;DR:** Give the AI Copilot four concrete anchors—**Symbol + Timeframe + Intent + Window**—so it selects the exact unified server tool (`MAX_TOOL_STEPS = 8`), grounds every metric in live data, and returns verifiable numbers instead of vague commentary.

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

*(You can also type `/` in the composer for quick unified slash commands like `/plan XAUUSD`, `/smc XAUUSD`, `/scan`, `/cal today`, `/news XAUUSD`, and `/propr`, toggle **Swarm** mode in the top bar for multi-persona committee review, and monitor both input/output and DeepSeek reasoning tokens via the PanelUI `Usage` ring in the header.)*

---

## 2. Copy-Paste Recipes by Scenario (All 12 Unified Tools)

<details open>
<summary><b>A. Pre-Session Prep — Structure, Sessions, Calendar &amp; Macro (6 Tools)</b></summary>

#### `market_analyze` — Candles, ATR14, Order Flow, MTF Fib Pivots, S/R &amp; Position Eval
- `Overview XAUUSD H1 last 7 days: trend, ATR14, Fib pivots, S/R levels, Order Flow POC/VAH/VAL.`
- `Use market_analyze: buy XAUUSD M15 at 3560, SL 3550, TP 3585. Check TP/SL status and structure.`

#### `market_plan` &amp; `market_session` — Pure Price Action, S/R &amp; Confluence Score
- `Full PA & S/R plan XAUUSD M15 via market_plan mode="full": run 5-TF H4–M5 swings, S/R zones, Pivot Fib, sessions, and today calendar.`
- `Run market_plan mode="structure" on XAUUSD M15: HH/HL/LH/LL swing bias, S/R flip/touches, candle anatomy, and ATR.`
- `Run market_plan mode="score" on XAUUSD M15 for PA & S/R Confluence Score (0–100).`
- `Run market_session for today: when do London Open, NY AM Killzone, and NY PM Silver Bullet start in UTC+7?`

#### `market_calendar` &amp; `market_news` — Catalysts &amp; Curated Feeds
- `Check market_calendar upcoming_high for USD and EUR.`
- `Scrape market_news for XAUUSD technical and macro catalysts.`

#### `market_compare` — Cross-Pair Performance &amp; Correlation
- `Compute market_compare mode="correlation" Pearson matrix for XAUUSD, EURUSD, GBPUSD, USDJPY on H1.`
- `Use market_compare mode="performance" base-100 chart for EURUSD and GBPUSD over the last 14 days.`

</details>

<details open>
<summary><b>B. Multi-Pair Scan &amp; Prop-Safe Position Sizing (2 Tools)</b></summary>

#### `account_size` — Exact Prop-Safe Lot Sizing (MT5 &amp; Propr)
- `Use account_size for XAUUSD: balance 10000 USD, risk 0.5%, entry 3572.19, SL 3589.92.`
- `Sell EURUSD at 1.0850, SL 1.0880, source="propr", 0.5% risk. Exact lot size and remaining buffer?`

#### `market_scan` — Concurrent Multi-Symbol Scanner
- `Run market_scan on XAUUSD, EURUSD, GBPUSD, USDJPY (M15), minConfluence 65, sessionCheck true.`

</details>

<details>
<summary><b>C. Live Propr Prop-Firm, MT5 Risk, Journal &amp; Persistent Memory (4 Tools)</b></summary>

#### `propr_account` — Propr Challenge / Funded Inspector
- `Run propr_account action="overview" to inspect Challenge/Funded balance, Daily Loss & Max DD buffers, Profit Target, and breach prices.`
- `Run propr_account action="positions" or action="trades" or action="leverage" to inspect live Propr positions, closed trades, and leverage caps.`

#### `account_risk` &amp; `account_journal`
- `Run account_risk across open MT5 or Propr positions (check margin level and floating DD).`
- `Run account_journal for this_month (includeJournal=true for Markdown journal + win rate, profit factor, realized R:R).`

#### `trade_memory`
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
