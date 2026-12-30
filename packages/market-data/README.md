[Workspace](../README.md) / **`@charterm/market-data`**

# `@charterm/market-data`

Normalize OHLC, aggregate ticks and M1 bars, and resolve instrument trading calendars.

<p><code>Pure TypeScript</code> <code>Depends: @auroragl/core</code> <code>Private Workspace</code></p>

## Quick usage

```ts
import { getBucketTimes, normalizeTimeframe } from "@charterm/market-data";

const bar = getBucketTimes(Date.now(), normalizeTimeframe("15m"));
console.log(bar.bucketSec);
```

For historical data, pass one feed at a time to `resampleBars`. Both callbacks use the same time unit. Choose `missingVolume: "preserve"` to distinguish unreported volume from zero. The caller decides whether to keep the last incomplete candle.

```ts
import { getBucketTimes, resampleBars } from "@charterm/market-data";

const aggregateH4 = (bars: Array<{ timestamp: number; open: number; high: number; low: number; close: number; volume?: number }>) =>
  resampleBars(bars, {
    time: bar => bar.timestamp,
    bucketStart: ms => getBucketTimes(ms, "h4", "XAUUSD", "propr").bucketMs,
    missingVolume: "preserve",
    sanitize: true,
  });
```

## Subpaths & notes

- **Subpaths:** `/candle`, `/candle-aggregator`, `/instruments`, `/market-schedule`, and `/holiday-utils` (all relative to `@charterm/market-data`).
- **Units:** Bucket-lookup inputs use **milliseconds**; candle timestamps are **seconds**. Pass `source` explicitly when a perpetual contract uses a different calendar from spot, and call `getCandle(symbol, timeframe, source)` in multi-feed stores to avoid ambiguity.
- **Registry:** Instrument metadata is shared per process (`AssetClass` for instrument type, `ScheduleAssetClass` for calendar). Opens no broker connection.

## Build & verify

```sh
bun run packages:build
bun test ./packages/market-data/test/
```
