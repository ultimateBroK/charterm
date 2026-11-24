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

A dockable, collapsible multi-timeframe confluence HUD on `/` (exported as `MtfHud` and `PerformanceHud`):
- **10-Timeframe Strip**: `1m`, `3m`, `5m`, `15m`, `30m`, `1h`, `2h`, `4h`, `8h`, `1d` with live Bull/Bear tally (`X/10 Bullish`). Click any badge to jump directly to that timeframe.
- **EMA 89 Context**: Reads active timeframe bias (`Above EMA (+Bullish)` / `Below EMA (-Bearish)`).
- **HTF Conflict Banner**: Surfaces a warning whenever your execution timeframe fights HTF direction, paired with a 1-click **`Sync HTF`** jump button.
- **Active ICT Killzone Pill**: Confirms whether price is inside a high-probability London or New York window.

---

## 3. The 9-Point A+ Scorecard (`/playbook?tab=scorecard`)

Implemented in `lib/forex/price-action-scorecard.ts`. **Grade A** requires **>= 7/9** criteria and **R:R >= 2.0:1** at **0.25%–0.50%** risk per trade:

| # | Criterion | Pass Condition |
| ---: | :--- | :--- |
| 1 | **HTF Bias & DOL** | Higher-timeframe direction and Draw on Liquidity (`BSL`/`SSL`) are unambiguous |
| 2 | **Key POI / Level** | Price has arrived at a marked structural POI or HTF level |
| 3 | **Liquidity Sweep** | Resting stops swept prior to reversal or continuation trigger |
| 4 | **Displacement Break** | Decisive `BOS` or `MSS` with candle body close |
| 5 | **Fair Value Gap** | Clean 3-candle imbalance (`FVG`) left in the displacement leg |
| 6 | **PD / OTE Location** | Entry sits in Discount (long) / Premium (short) or OTE (`61.8%–78.6%`) |
| 7 | **Time Window** | Inside an active ICT Killzone or Silver Bullet window |
| 8 | **News Clearance** | No imminent High-Impact macro release conflicting with the currency |
| 9 | **Math & Sizing** | `R:R >= 2.0:1` with exact lot sizing within daily risk cap |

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

- **230° `ChallengeMeters` (`components/shell/challenge-meters.tsx`)**: Tracks Profit Target progress, Daily Shield remaining R-buffer, Max DD Shield floor, and Prop Firm reset countdown (`goat`, `ftmo`, `the5ers`, `e8`, `custom`) right inside the Terminal cockpit.
- **Calm Audio Cues (`lib/audio/sound-packs.ts`)**: Choose `robinhood` (warm soft SL cue) or `bloomberg` (composed studio cues) in Settings to avoid jarring buzzer sounds that trigger emotional re-entries after a stop-out.

**Reference Playbooks (Vietnamese):**
- [Price Action Playbook 2026](../trading-guide/price-action-playbook-2026.md)
- [Prop Firm Playbook 2026](../trading-guide/prop-firm-playbook-2026.md)

---

**Next → [Prompt Library (17 AI Tools)](./prompts.md)**
