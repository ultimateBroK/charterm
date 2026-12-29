# @charterm/ui

React controls for trading dashboards. The host supplies the Tailwind theme
(including bull, bear, muted, foreground and typography tokens). Include this
package's src directory in Tailwind source scanning. No PanelUI or MT5 runtime
is required.

```tsx
import { PositionRangeCorridor } from "@charterm/ui";

const view = <PositionRangeCorridor decimals={2} position={{
  type: "BUY", openPrice: 100, currentPrice: 102, sl: 99, tp: 104, volume: 1,
}} />;
```

For linear PnL estimates, volume must be in base units. Use the format and
classes subpaths for number formatting and class merging without the component.
