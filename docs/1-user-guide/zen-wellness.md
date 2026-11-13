# User Guide: Trading Discipline, `AdhdMtfHud` & Shadow Audit

Tools in Terminal (`/`) and Portfolio (`/portfolio`) to keep focus, enforce A+ criteria, and measure behavioral leaks.

---

## 1. 3 Main Trader Traps

1. **FOMO**: Chasing price far past valid POI / FVG.
2. **Revenge Trading**: Re-entering fast (<15m) after a loss with oversized lots.
3. **Overtrading**: Clicking low-score setups outside Killzones.

---

## 2. `AdhdMtfHud` (`components/desk/adhd-hud.tsx`)

Floating HUD on Terminal (`/`, exported as `AdhdMtfHud` and `AdhdPerformanceHud`):
- **10-Timeframe Grid**: `1m`, `3m`, `5m`, `15m`, `30m`, `1h`, `2h`, `4h`, `8h`, `1d`. Shows Bull/Bear state + count (`X/10 Bullish`). Click any tile to switch chart TF.
- **EMA 89 Context**: Shows EMA 89 value and whether price is `Above EMA (+Bullish)` or `Below EMA (-Bearish)`.
- **HTF Conflict Warning**: Amber banner when active TF contradicts HTF bias, with 1-click `Sync HTF` jump button.
- **Active Killzone**: Displays current ICT session window when active.
- **Dock & Collapse**: Toggle left/right corner or collapse to header pill.

---

## 3. A+ 9-Point Scorecard (`lib/forex/price-action-scorecard.ts`, `/model-lab?tab=scorecard`)

Grade A requires **>= 7/9** and **R:R >= 2.0:1**. Risk **0.25%–0.50%** equity per trade:
1. HTF bias & Draw on Liquidity (DOL) clear.
2. Price at key POI / level.
3. Liquidity Sweep confirmed.
4. Strong displacement break (BOS/MSS).
5. Fair Value Gap (FVG) left behind.
6. Entry inside Discount/Premium or OTE (61.8%–78.6%).
7. Inside active ICT Killzone or Silver Bullet window.
8. No High Impact news window conflict.
9. R:R >= 2.0:1 and exact risk sizing.

---

## 4. Shadow Audit Dashboard (`/portfolio?tab=shadow`)

Powered by `lib/desk/behavioral-bias-engine.ts`. Audits closed MT5 trades + journal.

### 4.1 6 Behavioral Biases
| Bias | Detection | Cost |
|:---|:---|:---|
| `EarlyExit` | Manual close before TP with no reversal structure | Cuts A+ expectancy |
| `Revenge` | Trade opened <15m after loss with escalated lot size | Spikes daily DD risk |
| `FOMO` | Entry chased past valid POI / FVG extension | Wide SL, weak R:R |
| `Disposition` | Losers held far longer than winners, or SL widened/removed | Tail losses |
| `Anchoring` | Re-entering stale level after clear CHoCH/MSS flip | Fading order flow |
| `ProtectiveExit` | Moving SL to Breakeven too early (<0.5R) | Wicked out before TP |

### 4.2 Counterfactual Equity & Delta
- Compares **Actual Equity** vs **Shadow (Counterfactual) Equity** if rules were followed.
- `deltaTotalPnl = shadowTotalPnl - actualTotalPnl`.
- Click any trade to open `ShadowTradeInspectionDialog` (`components/portfolio/shadow-trade-inspection-dialog.tsx`), inspect candles, and log lessons into `trade_memories`.

---

## 5. Risk Guard (`components/shell/challenge-meters.tsx`, `components/mt5/risk-guard-card.tsx`)

Powered by `lib/mt5/prop-firm-reset.ts` and `lib/mt5/risk-calc.ts`:
- Tracks real-time daily DD, total DD, and countdown to prop firm daily reset (`goat`, `ftmo`, `the5ers`, `e8`, `custom`).
- Surfaces **Soft Pause** and **Hard Breach** warnings before blowing funded/challenge accounts.

---

## 6. Reference Playbooks
- [Price Action Playbook 2026](../trading-guide/price-action-playbook-2026.md)
- [Prop Firm Playbook 2026](../trading-guide/prop-firm-playbook-2026.md)
