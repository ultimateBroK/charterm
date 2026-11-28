[Home](../../README.md) · [Docs Index](../README.md) · [← Prompt Library](./prompts.md) · **Concepts** · [Next: Architecture Spec →](../2-architecture/system-spec.md)

# User Guide: Forex, ICT & Pure Price Action Concepts

> [!TIP]
> **TL;DR:** Exact definitions for every price-action term, ICT array, market-hour schedule, execution model, and behavioral bias used across Charterm charts, Playbook, and AI tools.

<p align="center">
  <img src="../assets/screens/macro.png" alt="Charterm Macro & Intelligence hub showing live FX sessions, ICT Killzones, liquidity profile, and dual UTC/UTC+7 timeline" width="100%" />
</p>

---

## 1. Pivots & Support / Resistance

| Concept | Implementation in Charterm |
| :--- | :--- |
| **MTF Fibonacci Pivots** | Central `P`, resistance `R1–R5`, and support `S1–S5` computed from D1 / W1 / M1 session OHLC (`lib/forex/indicators/pivot-points.ts`). |
| **Pattern S/R** | Swing-derived horizontal supply/demand and reaction zones (`lib/forex/indicators/support-resistance.ts`). |

---

## 2. ICT / Smart Money Concepts (SMC)

| Concept | Definition |
| :--- | :--- |
| **BSL (Buy-Side Liquidity)** | Buy stops resting above Swing Highs, Equal Highs (`EQH`), and Session Highs. |
| **SSL (Sell-Side Liquidity)** | Sell stops resting below Swing Lows, Equal Lows (`EQL`), and Session Lows. |
| **Premium / Discount (PD)** | Active dealing range: `>50%` = Premium (sell bias), `<50%` = Discount (buy bias), `50%` = Equilibrium (`EQ`). |
| **OTE (Optimal Trade Entry)** | Fibonacci retracement pocket `0.618 – 0.705 – 0.786` inside the impulse leg. |
| **FVG (Fair Value Gap)** | 3-candle price imbalance (`BISI` / `SIBI`). Its `50%` midpoint is **Consequent Encroachment (CE)**. |
| **Inversion FVG (IFVG)** | A violated FVG whose polarity flips (broken bullish FVG acts as resistance). |
| **Order Block (OB)** | Final opposing candle prior to a displacement break. Its `50%` body midpoint is **Mean Threshold (MT)**. |
| **Breaker Block (BB)** | Failed Order Block following a liquidity sweep that flips polarity into support/resistance. |
| **BOS / CHoCH / MSS** | **BOS**: trend continuation break. **CHoCH**: initial counter-trend swing break. **MSS**: CHoCH backed by strong displacement + FVG. |
| **Draw on Liquidity (DOL)** | Target BSL/SSL pool or unmitigated PD array toward which order flow is repricing. |

---

## 3. Sessions, Killzones & Precision Macros

| Window Group | Reference Clock | Schedule |
| :--- | :---: | :--- |
| **FX Sessions** | `UTC` | Sydney `21:00–06:00` · Tokyo `00:00–09:00` · London `07:00–16:00` · New York `13:00–22:00` |
| **5 ICT Killzones** | `America/New_York` *(DST-aware)* | Asia `20:00–00:00` · London `02:00–05:00` · NY AM `08:30–11:00` · NY Lunch `12:00–13:00` · NY PM `13:30–16:00` |
| **3 Silver Bullets** | `America/New_York` | London `03:00–04:00` · NY AM `10:00–11:00` · NY PM `14:00–15:00` |
| **Precision Macros** | `America/New_York` | `00:50–01:10` · `02:50–03:10` · `09:50–10:10` · `13:50–14:10` · `14:50–15:10` |

---

## 4. Market Schedule & 3-Mode Weekend Breaks (`lib/forex/market-schedule.ts`)

- **Forex (`24/5`)**: Sun `17:00` NY → Fri `17:00` NY.
- **Metals (`23/5`)**: Sun `18:00` NY → Fri `17:00` NY, daily rollover break `17:00–18:00` NY.
- **Commodities & US Indices (`23/5`)**: CME Globex hours, daily break `17:00–18:00` NY.
- **EU / Asia Indices**: `GER40` `02:15–22:00` CET, `UK100` `01:00–21:00` London, `JPN225` CME `23/5`.
- **Crypto (`24/7/365`)**: Continuous trading—zero breaks, zero holidays.

**3-Mode Rendering on `AuroraChart`:**
1. **Historical Separator**: Dashed vertical line at Friday close / Sunday open with pip gap badge.
2. **Live Halt Projection**: Shaded right-edge zone during `weekend_closed` / `daily_break` plus live UTC+7 reopen countdown (distinguishing hard market closes from holiday probes).
3. **Timeframe Adaptation**: Full markers on `M1–H4`, thin separator on `D1`, hidden on `W1`, `MN1`, and `crypto`.

---

## 5. Pure Price Action, Gate 6 & Execution Grammar

> [!IMPORTANT]
> **Gate 6 Invariant:** Lagging-indicator packs (`RSI`, `MACD`, `Stochastics`, `Bollinger` bands) are banned from price charts, signal engines, and scoring pipelines.

### 5.1 The 6 Setups
1. `trend_pullback` — Pullback into POI / FVG aligned with active trend structure.
2. `breakout_retest` — Displacement break of a key level followed by clean retest.
3. `liquidity_sweep_reversal` — Stop-hunt wick sweep followed by MSS reversal.
4. `range_fade` — Rejection from established range high/low back toward equilibrium.
5. `false_breakout` — Failed breakout reclaiming the prior range boundary.
6. `smc_a_sequence` — Full A+ sequence: HTF Bias → Liquidity Sweep → LTF MSS → FVG/OB/OTE entry.

### 5.2 The 3 Execution Models
- `confirmation` — Enter only after the trigger candle closes in direction.
- `retest` — Enter on touch of the POI boundary.
- `limit_ce` — Limit entry resting at `50%` FVG Consequent Encroachment or `50%` OB Mean Threshold.

### 5.3 No-Repaint Anchor & Replay Integrity
- **5-Column DB Anchor**: Every persisted signal locks to a closed bar timestamp (`confirmed_bar_time`) under `UNIQUE(symbol, timeframe, confirmed_bar_time, source, setup)`.
- **Strict Engine Gate & Execution Guards**: The Playbook engine enforces `MIN_EXECUTABLE_SCORE = 8` (`>= 8/9` on the 9-point scorecard), blocks phantom fills and same-POI re-entries, and filters divergent live ticks against the bar range.
- **Vela Bar Replay**: Strictly slices bars to `[0..T]` so overlays and structure math never peek past bar `T`.
- **6 Behavioral Biases**: `EarlyExit`, `Revenge`, `FOMO`, `Disposition`, `Anchoring`, `ProtectiveExit` measured via counterfactual delta `Delta = Equity_shadow - Equity_actual`.

---

**Next → [Architecture: System Spec](../2-architecture/system-spec.md)**
