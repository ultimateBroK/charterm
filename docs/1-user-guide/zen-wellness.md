[Home](../../README.md) / [Docs Index](../README.md) / [← Connections](mt5-telegram.md) / **Risk review** / [Next → Chat](prompts.md)

# Risk Guard and Shadow Audit

## Start with the account

Open `/portfolio` and verify the selected account, initial balance, currency, rule preset, and reset time. Compare the daily loss buffer, overall drawdown, and profit target against your account statement.

Open `/portfolio?subtab=rules` to review the model and phase. For the simulated account, use `/portfolio?mode=demo&subtab=rules`. Selecting a model or one of its phases resets custom profit targets. Recheck the target and loss limits after switching. A phase change on a custom account keeps the custom firm.

- A session rollover can reset the daily baseline while the overall drawdown limit remains active.
- An unavailable feed or wrong reset timezone can distort a meter.
- In Terminal, the status bar separates **Gate Demo** from funded accounts: Demo shows simulator margin and stop-out rules; connected accounts must be verified against the provider.

---

## Read a setup score

Expand `MtfHud` on Terminal to compare timeframe direction — a bullish tally describes visible context only. The price-action scorecard in [price-action-scorecard.ts](../../lib/forex/price-action-scorecard.ts) evaluates **7 criteria** totaling **9 points**:

| Criterion | Weight | Scoring rule |
| --- | :---: | --- |
| **Higher-timeframe alignment** | Max 2 | Aligned: `2` · Neutral: `1` · Opposing: `0` |
| **POI Zone Freshness** | Max 2 | Untested: `2` · Tested once: `1` · Repeated tests: `0` |
| **Signal candle** | 1 | Relative range `>= 0.8 ATR` with an aligned close |
| **Liquidity** | 1 | Sweep or draw on liquidity recorded |
| **Window** | 1 | Active killzone flag |
| **News** | 1 | No imminent high-impact flag |
| **Reward relative to risk** | 1 | Displayed 2R criterion uses a `1.95` comparison tolerance |

> [!NOTE]
> **Grades vs. execution threshold:** Grade `A` requires `>= 7` points and a direction other than `wait` (`B >= 5`, otherwise `C`). In the [TypeScript signal engine](../../lib/signals/price-action-engine.ts), qualification further requires **`>= 8` points**, higher-timeframe score `>= 1`, actual R:R `>= 1.95`, and no imminent high-impact news flag. Entry validity and execution state are checked separately.

A directional `7/9` can display Grade `A` while remaining below the automated execution gate. Even a `9/9` still requires a separate fill record to establish execution — the score is a rule tally, not a probability of profit.

---

## Investigate an exit

<div align="center">
  <img src="../assets/screens/shadow-audit.png" alt="Shadow Audit with the trade comparison and account curve" width="96%" />
  <br />
  <sub><em>Shadow Audit (<code>/portfolio?tab=shadow</code>) comparing recorded exits against counterfactual candle replays.</em></sub>
</div>

1. Open `/portfolio?tab=shadow` and align the account and date range with your journal.
2. Select a closed ticket and compare the recorded exit against the simulated alternative. Check replay status — missing bars can leave an alternative hypothetical.
3. Read the delta as **`shadow PnL - actual PnL`** (e.g., shadow `35` minus actual `20` = `+15` in account units). Only the actual result belongs in the account record.
4. Review the ticket tag. Aggregate metrics track `Disposition`, `Revenge`, `FOMO`, and `Anchoring`; per-trade comparisons can also flag `EarlyExit` and `ProtectiveExit`. Treat every label as a prompt to verify against your written plan.
5. Save a journal note capturing what you knew at entry and exit. Review recurring patterns across multiple tickets before adjusting a rule.

---

**Next → [Chat prompts](prompts.md)**
