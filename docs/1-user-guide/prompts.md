# User Guide: Prompt Library (17 AI Tools)

Prompt formula and copy-paste examples for all 17 tools.

---

## 1. 4-Part Formula

Include 4 pieces so AI picks exact tool and scope:

| Piece | Meaning | Examples |
|:---|:---|:---|
| **1. Symbol** | Asset | `XAUUSD`, `EURUSD`, `GBPUSD`, `USDJPY`, `BTCUSD`, `US30` |
| **2. Timeframe** | Candle TF | `m5`, `m15`, `m30`, `h1`, `h4`, `d1` |
| **3. Intent** | Analysis type | `overview`, `strategy`, `levels`, `SMC`, `risk sizing`, `evaluate plan`, `batch scan` |
| **4. Window** | Lookback / session | `last 7 days`, `next 24h`, `today London/NY` |

> [!TIP]
> **Good prompt:**
> `"Analyze XAUUSD M15, last 7 days, SMC (FVG, OB, OTE, NY Silver Bullet), top-down [H1] [M15] [M5]."`

---

## 2. Copy-Paste Prompts by Tool

### 2.1 Market & Levels (`analyze_forex`)
- `Overview XAUUSD H1 last 7 days: trend, ATR14, Fib pivots, S/R levels.`
- `EURUSD M15 right now: last close, ATR14, Pattern S/R.`
- `Analyze GBPUSD H1 14 days with modules atr, pivot_fib, sr and candle chart.`

### 2.2 SMC & Sessions (`forex_smc`, `forex_session`, `forex_full`)
- `Full ICT XAUUSD M15: run SMC, NY Killzones, and next 24h calendar.`
- `XAUUSD M5: scan unmitigated FVG, Order Blocks, and NY AM Silver Bullet today.`
- `GBPUSD H1 with HTF H4: BSL/SSL liquidity, Premium/Discount, OTE (61.8%–78.6%).`
- `Session check today: when do NY AM Killzone and NY PM Silver Bullet start in UTC+7?`

### 2.3 Position Sizing (`calculate_position_size`)
- `Calculate lot size XAUUSD: balance 10000 USD, risk 0.5%, entry 2650.50, SL 2642.00.`
- `Sell EURUSD at 1.0850, SL 1.0880, 50000 USD FTMO account, 0.5% risk. Exact lot and pip loss?`

### 2.4 Plan Check (`evaluate_plan`, `show_plan`)
- `Evaluate plan: buy XAUUSD M15 at 2645, SL 2638, TP 2665. Check outcome and PA.`
- `Evaluate sell GBPUSD H1 at 1.3020, SL 1.3060, TP 1.2900.`
- `Show step-by-step plan before running top-down XAUUSD H4 -> M5 analysis.`

### 2.5 MT5 Risk & Analytics (`get_risk_exposure`, `get_trade_analytics`)
- `Check total MT5 risk exposure across all open positions.`
- `Check XAUUSD open exposure only.`
- `Trade analytics this month: win rate, profit factor, realized R:R.`

### 2.6 Journal & Memory (`export_trade_journal`, `trade_memory`)
- `Export MT5 trade journal for this week.`
- `Record setup in trade_memory: BUY XAUUSD M15 at 2650, SL 2642, TP 2670, pattern NY_SILVER_BULLET, session NY_AM.`
- `Lookup past trade_memory lessons for GBPUSD.`
- `Check pattern_probabilities and asset_profile for XAUUSD.`

### 2.7 Calendar & Web News (`economic_calendar`, `forex_web_analysis`)
- `Economic calendar upcoming_high for USD and EUR.`
- `Any Fed speeches or NFP in next_24h?`
- `Scrape forex_web_analysis for XAUUSD technical and fundamental news.`

### 2.8 Correlation & Compare (`forex_correlation`, `compare_forex`)
- `Pearson correlation matrix for XAUUSD, EURUSD, GBPUSD, USDJPY on H1.`
- `Compare normalized base-100 chart for EURUSD and GBPUSD over last 14 days.`

### 2.9 Multi-Pair Scanner (`batch_scan_workflow`)
- `Batch scan XAUUSD, EURUSD, GBPUSD on M15, minConfluence 65, sessionCheck true.`
- `Scan EURUSD, GBPUSD, USDJPY, AUDUSD on H1 for top setups.`

---

## 3. Response Verification Checklist

1. **TF tags present**: `[H1]`, `[M15]`, `[M5]` labeled cleanly.
2. **R:R >= 2.0**: Skip setups under 1:2.
3. **Risk 0.25%–0.50%**: Lot size matches prop/account DD rules.
4. **Killzone & News**: Inside active window, clear of High Impact news.
5. **Tool match**: Numbers in text match Generative UI card data (`GroundingGate`).
