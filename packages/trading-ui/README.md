[Workspace](../README.md) / **`@charterm/ui`**

# `@charterm/ui`

React controls for trading dashboards — SL/TP range corridor, price formatting, and class merging.

<p><code>React Peer Dep</code> <code>Tailwind Tokens</code> <code>Folder: trading-ui</code></p>

## Quick usage

```tsx
import { PositionRangeCorridor } from "@charterm/ui";

const view = <PositionRangeCorridor decimals={2} position={{
  type: "BUY", openPrice: 100, currentPrice: 102, sl: 99, tp: 104, volume: 1,
}} />;
```

## Notes

- Import as **`@charterm/ui`** even though the workspace folder is `packages/trading-ui`.
- No PanelUI or MT5 runtime is required. The host supplies Tailwind tokens (`bull`, `bear`, `muted`, `foreground`, typography) and scans this package's `src/` directory.
- Keep entry, mark, SL, and TP on the same price scale. Convert broker lots to **base units** before estimating linear PnL. Use the `/format` and `/classes` subpaths without mounting the component.
- `formatProfitFactor(pf, trades, wins, losses)` displays `—` for no trades and `∞` for wins without losses or a factor of at least 99. Keep the numeric value for sorting and calculations.

## Verify

```sh
bun test ./packages/trading-ui/
```
