[Home](../../README.md) · [Docs Index](../README.md) · [← MT5 & Telegram](./mt5-telegram.md) · **Discipline & Shadow Audit** · [Next: Prompt Library →](./prompts.md)

# User Guide: Trading Discipline, `MtfHud` & Shadow Audit

> [!TIP]
> **TL;DR:** Most funded accounts are lost to behavior, not chart reading. Charterm combines real-time guards (`MtfHud`, 9-point A+ grading, 230° `ChallengeMeters`) with a post-trade **Shadow Audit** that prices your exact dollar leak across **6 behavioral biases**.

<p align="center">
  <img src="../assets/screens/shadow-audit.png" alt="Charterm Shadow Audit dashboard showing per-trade divergence, Actual vs Shadow equity curve, and biases ranked by dollar impact" width="100%" />
</p>

---

## 1. The 3 Traps That Break Prop Accounts

1. **FOMO Chasing**: Entering far past a valid POI or FVG extension, inflating stop distance and crushing R:R.
2. **Revenge Trading**: Clicking back into the market within 15 minutes of a stop-out—often with escalated lot size.
3. **Overtrading Outside Windows**: Taking sub-7/9 setups during dead liquidity or straight into Tier-1 red news.

---

## 2. `MtfHud` (`components/desk/mtf-hud.tsx`)

A dockable, collapsible multi-timeframe confluence HUD on `/` (exported as `MtfHud` and `PerformanceHud`; **collapsed by default** so right-edge live candles stay unobstructed until clicked):
- **10-Timeframe Strip**: `1m`, `3m`, `5m`, `15m`, `30m`, `1h`, `2h`, `4h`, `8h`, `1d` with live Bull/Bear tally (`X/10 Bullish`). Click any badge to jump directly to that timeframe.
- **EMA 89 Context**: Reads active timeframe bias (`Above EMA (+Bullish)` / `Below EMA (-Bearish)`).
- **HTF Conflict Banner**: Surfaces a warning whenever your execution timeframe fights HTF direction, paired with a 1-click **`Sync HTF`** jump button.
- **Active ICT Killzone Pill**: Confirms whether price is inside a high-probability London or New York window.

---

## 3. The 9-Point A+ Scorecard (`/playbook?tab=pretrade`)

Implemented in `lib/forex/price-action-scorecard.ts` (**7 criteria totaling 9 points**) and integrated into the 3-column **Pre-Trade Gate** (`/playbook?tab=pretrade`; legacy aliases `?tab=scorecard`, `?tab=sizing`). **Grade A** requires **>= 7/9** (`5–6` = Grade B wait; `< 5` = Grade C skip) with `R:R >= 2.0:1`, while the automated Playbook signal engine enforces an even stricter **`MIN_EXECUTABLE_SCORE = 8`** (`>= 8/9`):

| # | Criterion | Max Pts | Scoring Rule |
| ---: | :--- | :---: | :--- |
| 1 | **HTF Structure Alignment** (`D1`/`H4`) | **Max 2** | Aligned = `2` · Neutral/ranging = `1` · Counter-trend = `0` |
| 2 | **POI Zone Freshness** | **Max 2** | Untested fresh zone = `2` · Tested once = `1` · Tested 3+ times = `0` |
| 3 | **Signal Candle Quality** | **Max 1** | Range `>= 0.8 ATR` with close in trade direction = `1` |
| 4 | **Liquidity Logic / Sweep** | **Max 1** | Confirmed BSL/SSL sweep or clean uncollected DOL = `1` |
| 5 | **Trading Killzone Window** | **Max 1** | Inside active ICT Killzone or scheduled trading window = `1` |
| 6 | **High-Impact News Filter** | **Max 1** | Clear of red news within 30 minutes = `1` |
| 7 | **Risk:Reward Ratio (`>= 2.0R`)** | **Max 1** | Planned `R:R >= 2.0:1` = `1` · `< 2.0:1` = `0` |

---

## 4. Shadow Audit (`/portfolio?tab=shadow`)

Powered by `lib/desk/behavioral-bias-engine.ts`, Shadow Audit replays your closed MT5 trades and journal against your written rules to measure **what your equity curve would have been with zero discipline breaks**.

### 4.1 The 6 Behavioral Biases

| Bias | How Charterm Detects It | Account Cost |
| :--- | :--- | :--- |
| `EarlyExit` | Manual close before TP with no opposing reversal structure | Truncates A+ expectancy |
| `Revenge` | New order opened `<15m` after a closed loss (especially with larger lots) | Accelerates daily DD breach |
| `FOMO` | Entry chased well beyond valid POI / FVG boundary | Wide stop, degraded R:R |
| `Disposition` | Holding losers far longer than winners, or widening/removing SL | Fat-tail account damage |
| `Anchoring` | Re-entering a stale level after a confirmed `CHoCH`/`MSS` flip | Fighting fresh order flow |
| `ProtectiveExit` | Pulling stop to Breakeven prematurely (`<0.5R`) | Wicked out right before TP |

### 4.2 Counterfactual Equity & Trade Inspection
- **Counterfactual Delta**: Computes `deltaTotalPnl = shadowTotalPnl - actualTotalPnl` and plots **Actual Equity** vs **Shadow Equity** side by side.
- **Biases Ranked by Dollar Cost**: Highlights the single highest-leak habit and prescribes one concrete rule (e.g., *Enable 15-Minute Cooldown After Stop Loss*).
- **Per-Trade Inspection (`ShadowTradeInspectionDialog`)**: Click any flagged ticket to inspect candle replay around the exit gap and save a structured lesson into SQLite `trade_memories`.

---

## 5. 230° Risk Guard Dials & Calm Desk Acoustics

- **230° `ChallengeMeters` & Avionics `ContextRail` (`components/shell/challenge-meters.tsx`, `components/shell/context-rail.tsx`)**: Tracks Profit Target progress, Daily Shield remaining R-buffer, Max DD Shield floor, 24H session radar, and Prop Firm reset countdown (`propr`, `goat`, `ftmo`, `the5ers`, `e8`, `custom`) right inside the Terminal cockpit alongside the simplified `RiskGuardCard` on `/portfolio`.
- **Calm Audio Cues (`lib/audio/sound-packs.ts`)**: Choose `robinhood` (warm soft SL cue) or `bloomberg` (composed studio cues) in Settings to avoid jarring buzzer sounds that trigger emotional re-entries after a stop-out.

**Reference Playbooks (Vietnamese):**
- [Price Action Playbook 2026](../trading-guide/price-action-playbook-2026.md)
- [Prop Firm Playbook 2026](../trading-guide/prop-firm-playbook-2026.md)

---

**Next → [Prompt Library (13 AI Tools)](./prompts.md)**
