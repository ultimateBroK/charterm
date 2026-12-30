[Workspace](../README.md) / **`@charterm/risk`**

# `@charterm/risk`

Deterministic drawdown, daily loss buffer, target, and trading-day metrics from broker-neutral snapshots.

<p><code>Pure TypeScript</code> <code>Deterministic Clock</code> <code>Private Workspace</code></p>

## Quick usage

```ts
import { calculateRisk } from "@charterm/risk";

const result = calculateRisk({
  account: { balance: 9950, equity: 9900 },
  rules: { firm: "custom", preset: "custom", initialBalance: 10000 },
  now: new Date("2026-03-08T22:00:00Z"),
});
console.log(result.daily.bufferRemaining);
```

## Notes & boundaries

- Pass `balance`, `equity`, and `initialBalance` in the same currency, closed trades in any order, and an explicit `now` clock + account timezone for reproducible comparisons across resets.
- Omitting `rules` retains Charterm account detection and preset defaults.

> [!NOTE]
> Computes metrics only — does not authorize orders or replace server-side execution checks. Themes and display labels live in `lib/mt5/risk-calc.ts`.

## Verify

```sh
bun test ./packages/risk/test/
```
