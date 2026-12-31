[Workspace](../README.md) / **`@charterm/analytics`**

# `@charterm/analytics`

Pure TypeScript for daily/cumulative PnL series, streak probabilities, and Wilson confidence intervals. Runs without a server or native library.

<p><code>Pure TypeScript</code> <code>Zero Server Deps</code> <code>Private Workspace</code></p>

## Quick usage

```ts
import { computeWilsonInterval, computeLosingStreakProbability } from "@charterm/analytics";
const interval = computeWilsonInterval(5, 10);
const probabilityPct = computeLosingStreakProbability(50, 2, 2);
```

## Notes & boundaries

- Use `@charterm/analytics/statistics` for the probability helpers alone. Check sample size alongside the interval (`50` represents `50%`).
- Pass closed trades to `calculateTradeOverview(trades, options)` with **Unix milliseconds** and **net PnL after costs** (commission/swap report costs separately), positive `baseBalance`, optional `serverOffsetHours`, and `nowMs`. Empty input returns `null`.
- For the same labels as the overview, call `overviewSessionName(new Date(closeTimeMs).getUTCHours())`. The fixed UTC buckets are Asia (00–06), London (07–12), New York (13–21), and Outside (22–23). These group trades by closing hour independently of the Macro calendar.
- MT5 decoding and native overview ABI stay in `lib/mt5/`. The host prefers `charterm_core` when available and shares input conversion in `overview-input.ts`.

## Verify

```sh
bun test ./packages/analytics/test/
```
