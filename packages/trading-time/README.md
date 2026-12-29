[Workspace](../README.md) / **`@charterm/trading-time`**

# `@charterm/trading-time`

`Intl`-based time formatting helpers for exchange-local clocks and dual `UTC` / `UTC+7` displays.

<p><code>Pure TypeScript</code> <code>Depends: @auroragl/core</code> <code>Private Workspace</code></p>

## Quick usage

```ts
import { formatTimePair } from "@charterm/trading-time";
const clocks = formatTimePair("2026-02-18T17:15:00Z");
```

## Notes

- Pass an explicit IANA zone to `formatInZone` for exchange-local display; `formatTimePair` returns `UTC` and `Asia/Ho_Chi_Minh`.
- A date can roll over in Vietnam while `UTC` still shows the previous day — always sort by the original instant.
- Depends on `@auroragl/core/utils/time-ohlc`. Trading calendars and candle bucketing live in `@charterm/market-data`.

## Verify

```sh
bun test ./packages/trading-time/test/
```
