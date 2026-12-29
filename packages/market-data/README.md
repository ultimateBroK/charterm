# @charterm/market-data

Normalize OHLC, aggregate ticks and M1 bars, and resolve instrument schedules.
Use the root API or the subpaths in package.json. Time inputs for bucket lookup
are milliseconds. Candle timestamps are seconds. Pass the source explicitly
when a perpetual contract uses a different trading calendar from spot.

```ts
import { getBucketTimes, normalizeTimeframe } from "@charterm/market-data";

const bar = getBucketTimes(Date.now(), normalizeTimeframe("15m"));
console.log(bar.bucketSec);
```

The instrument registry is shared by all entry points in a process.
`AssetClass` describes an instrument, `ScheduleAssetClass` its trading calendar.
This package depends on AuroraGL's types and pure OHLC helpers. It opens no
broker connection. Run `bun run packages:build` from the workspace root.
