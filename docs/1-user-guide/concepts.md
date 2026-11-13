# User Guide: Forex, ICT & Pure Price Action Concepts

Short definitions used across Research Desk charts, AI tools, and Playbook.

---

## 1. Pivots & S/R

| Concept | Meaning in Research Desk |
|:---|:---|
| **Fibonacci Pivot (MTF)** | `P`, `R1–R5`, `S1–S5` computed from D1 / W1 / M1 session OHLC (`lib/forex/indicators/pivot-points.ts`). |
| **Pattern S/R** | Swing-based support and resistance zones (`lib/forex/indicators/support-resistance.ts`). |

---

## 2. ICT / Smart Money Concepts (SMC)

| Concept | Meaning |
|:---|:---|
| **BSL (Buy-Side Liquidity)** | Buy stops resting above Swing Highs, Equal Highs (EQH), Session Highs. |
| **SSL (Sell-Side Liquidity)** | Sell stops resting below Swing Lows, Equal Lows (EQL), Session Lows. |
| **Premium / Discount (PD)** | Dealing range: >50% = Premium (sell bias), <50% = Discount (buy bias), 50% = Equilibrium (EQ). |
| **OTE (Optimal Trade Entry)** | Fib retracement `0.618 – 0.705 – 0.786` along impulse leg. |
| **FVG (Fair Value Gap)** | 3-candle imbalance (BISI / SIBI). 50% midpoint = **Consequent Encroachment (CE)**. |
| **Inversion FVG (IFVG)** | Broken FVG that flips polarity (bullish FVG closed below becomes resistance). |
| **Order Block (OB)** | Last opposing candle before displacement break. 50% body = **Mean Threshold (MT)**. |
| **Breaker Block (BB)** | Failed OB after liquidity sweep that flips polarity. |
| **BOS / CHoCH / MSS** | **BOS**: trend continuation break. **CHoCH**: first counter-trend swing break. **MSS**: CHoCH with strong displacement + FVG. |
| **Draw on Liquidity (DOL)** | Target BSL/SSL pool or unmitigated PD array price gravitates toward. |

---

## 3. Sessions & Killzones

| Concept | Clock | Windows |
|:---|:---:|:---|
| **FX Sessions** | UTC | Sydney `21:00–06:00`, Tokyo `00:00–09:00`, London `07:00–16:00`, New York `13:00–22:00`. |
| **5 ICT Killzones** | `America/New_York` (DST-aware) | Asia `20:00–00:00`, London `02:00–05:00`, NY AM `08:30–11:00`, NY Lunch `12:00–13:00`, NY PM `13:30–16:00`. |
| **Silver Bullet** | `America/New_York` | London `03:00–04:00`, NY AM `10:00–11:00`, NY PM `14:00–15:00`. |
| **Precision Macros** | `America/New_York` | `00:50–01:10`, `02:50–03:10`, `09:50–10:10`, `13:50–14:10`, `14:50–15:10`. |

---

## 4. Market Schedule & Weekend Breaks (`lib/forex/market-schedule.ts`)

### 4.1 Asset Hours
- **Forex (`24/5`)**: Sun 17:00 NY -> Fri 17:00 NY.
- **Metals (`23/5`)**: Sun 18:00 NY -> Fri 17:00 NY, daily break `17:00–18:00` NY.
- **Commodities & US Indices (`23/5`)**: CME Globex, daily break `17:00–18:00` NY.
- **EU / Asia Indices**: GER40 `02:15–22:00` CET, UK100 `01:00–21:00` London, JPN225 CME 23/5.
- **Crypto (`24/7/365`)**: Always open. Zero breaks, zero holidays.

### 4.2 3-Mode Weekend Break Rendering
1. **Historical Separator**: Dashed vertical line at Fri close / Sun open midpoint + gap badge.
2. **Live Halt Projection**: Shaded right-edge zone when closed (`weekend_closed` / `daily_break`) + reopen countdown (UTC+7).
3. **Timeframe Adaptation**: Full on `M1–H4`, thin separator only on `D1`, hidden on `W1`, `MN1`, and `crypto`.

---

## 5. Prop Firm Reset Guard (`lib/mt5/prop-firm-reset.ts`)

- **Goat (`17:00 EST`)** & **The 5%ers (`00:00 EET`)**: Day base = `max(balance, equity)` at reset.
- **FTMO (`00:00 CE(S)T`)** & **E8 (`00:00 EET`)**: Midnight balance minus fixed % of initial capital.
- **Alerts**: `Soft Pause` (warn before daily cap) and `Hard Breach` (max limit hit).

---

## 6. Pure Price Action & Strategy Dock

> [!IMPORTANT]
> **Gate 6 Invariant:** No lagging-indicator packs (`RSI`, `MACD`, `Stochastics`, `BollingerBands`) on price charts or scoring.

### 6.1 Vela Bar Replay
Hides all bars `> T`. Structure and overlays recalculate strictly on visible bars `[0..T]`. Zero lookahead.

### 6.2 6 Setups
1. `trend_pullback` — Pullback to POI / FVG in trend.
2. `breakout_retest` — Displacement break of key level + retest.
3. `liquidity_sweep_reversal` — Stop hunt wick sweep + MSS reversal.
4. `range_fade` — Range high/low mean reversion.
5. `false_breakout` — Failed break back inside range.
6. `smc_a_sequence` — HTF Bias -> Liquidity Sweep -> LTF MSS -> FVG/OB/OTE entry.

### 6.3 3 Execution Models
- `confirmation`: Enter after signal candle close confirms.
- `retest`: Enter on POI boundary touch.
- `limit_ce`: Limit order at 50% FVG CE or 50% OB Mean Threshold.

### 6.4 No-Repaint Anchor (`confirmed_bar_time`)
All signals lock to closed bar timestamp `confirmed_bar_time` with DB constraint `UNIQUE(symbol, timeframe, confirmed_bar_time)`.

---

## 7. Behavioral Biases & Shadow Audit

- **6 Biases**: `EarlyExit`, `Revenge`, `FOMO`, `Disposition`, `Anchoring`, `ProtectiveExit`.
- **Counterfactual Delta**: `Delta = Equity_ideal - Equity_actual` (money left on table or lost to discipline breaks).
