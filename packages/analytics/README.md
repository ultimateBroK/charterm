# @charterm/analytics

Pure TypeScript for daily and cumulative PnL series, streak probabilities and
Wilson confidence intervals. Works without a server or a native library.

```ts
import { computeWilsonInterval, computeLosingStreakProbability } from "@charterm/analytics";
const interval = computeWilsonInterval(5, 10);
const probabilityPct = computeLosingStreakProbability(50, 2, 2);
```

MT5 trade decoding and the native overview ABI stay in lib/mt5. The application
prefers charterm_core when available and keeps a TypeScript fallback for the
browser. Both paths share the same input conversion in overview-input.ts.

Pass closed trades to `calculateTradeOverview(trades, options)` with Unix
milliseconds and net PnL after costs. Commission and swap fields report costs
separately. Supply a positive baseBalance, optional serverOffsetHours and
nowMs. Empty input returns null. Broker decoding stays outside this package.
