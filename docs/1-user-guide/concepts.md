[Home](../../README.md) / [Docs Index](../README.md) / [← Chat](prompts.md) / **Concepts** / [Next → System map](../2-architecture/system-spec.md)

# Price action and scoring concepts

## Read the chart first

Check the **feed source**, **timeframe**, and **last closed bar** before evaluating structure:

| Term | Meaning |
| --- | --- |
| **HH / HL / LH / LL** | Confirmed swing comparisons against the preceding swing of the same kind. Swing direction can differ between H4 and M15. |
| **S/R zone & pivots** | Support/resistance spans a price range; Fibonacci pivots project levels from the prior period's range and pivot. |
| **Sweep / BOS / CHoCH** | A wick beyond a prior extreme may indicate a liquidity sweep; BOS and CHoCH mark changes in the swing sequence. |
| **OB / FVG** | Order blocks mark candidate reaction areas; fair value gaps mark candle imbalances. Their midpoints serve as entry references — a zone alone never confirms a fill. |

---

## Identify the setup

The [strategy registry](../../lib/signals/setups/index.ts) runs six detectors mapping to **five active setup IDs** (plus `none` when no candidate qualifies):

| Setup ID | Priority | What the detector looks for |
| --- | ---: | --- |
| `liquidity_sweep_reversal` | 5 | Sweep of an extreme followed by a reversal |
| `trend_pullback` | 4 | Return to a zone aligned with the higher-timeframe direction |
| `false_breakout` | 3 | Failed break or zone reversal without higher-timeframe alignment |
| `breakout_retest` | 2 | Break through a boundary followed by a revisit |
| `range_fade` | 1 | Reaction at the boundary of a range |

The [shared contract](../../crates/charterm_core/src/price_action/contract.json) assigns each setup a numeric code and a separate priority. Higher priority ranks first when comparing competing candidates. It adds no points to the scorecard.

The [zone reversal detector](../../lib/signals/setups/zone-reversal.ts) maps aligned reversals to `trend_pullback` and others to `false_breakout`. Historical `smc_a_sequence` rows retain their original label in `legacy_setup` after [migration 0014](../../drizzle/0014_reclassify_legacy_setup.sql). Inferred strategies from external trade history carry less evidence than signals anchored at confirmation.

---

## Separate the setup from the entry

| Execution model | Anchor behavior |
| --- | --- |
| `confirmation` *(default)* | Waits for a confirmation close. |
| `retest` | Waits for a revisit to the relevant structural level. |
| `limit_ce` | Uses the midpoint defined by the detector. |
| `market_close` | Accepted in [types.ts](../../lib/signals/setups/types.ts); shares the default execution code with `confirmation` in the native bridge. |

> [!NOTE]
> Read the [9-point scorecard](zen-wellness.md#read-a-setup-score) before acting on a status. Chat confluence scores (`0–100`) and signal scorecards (`0–9`) use different scales. **Gate 6** excludes legacy indicator packs from factor scoring — chart overlays and portfolio equity analytics stay strictly display-only.

---

## Reconstruct an observation

1. Match the 5-column unique identity: **`symbol`**, **`timeframe`**, **`confirmed_bar_time`**, **`source`**, and **`setup`**. Here `source` separates `live` from `shadow` signals; the candle feed is stored separately in `signal_source`.
2. Open that same feed and step through closed bars with **Bar Replay**. Weekend gaps and daily breaks can interrupt a series — verify session clocks and New York DST in **Macro**.
3. Compare the stored snapshot against replay. Flag missing bars or ambiguous intrabar ordering as uncertain, and verify broker history separately before attributing realized PnL.

---

**Next → [System map](../2-architecture/system-spec.md)**
