# @charterm/trading-time

Time presentation helpers using Intl. Pass an explicit time zone to formatInZone
for exchange-local display. Use formatTimePair for UTC and Asia/Ho_Chi_Minh.

```ts
import { formatTimePair } from "@charterm/trading-time";
const clocks = formatTimePair("2026-02-18T17:15:00Z");
```

Trading calendars and candle alignment live in @charterm/market-data.
