# @charterm/risk

Pass a snapshot in account currency, closed trades in either order and
a clock for reproducible calculations. Use explicit rules when available.
Omitting rules retains the Charterm account detection and preset defaults.

```ts
import { calculateRisk } from "@charterm/risk";

const result = calculateRisk({
  account: { balance: 9950, equity: 9900 },
  rules: { firm: "custom", preset: "custom", initialBalance: 10000 },
  now: new Date("2026-03-08T22:00:00Z"),
});
console.log(result.daily.bufferRemaining);
```

The package computes metrics only. Broker adapters provide the data. Charterm
adds themes and display labels in lib/mt5/risk-calc.ts. This package does not
authorize orders or replace server-side execution checks.
