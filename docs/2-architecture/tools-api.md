[Home](../../README.md) / [Docs Index](../README.md) / [← System map](system-spec.md) / **API** / [Next → Storage](database.md)

# Tools and HTTP API

> [!NOTE]
> The [Axum router](../../crates/charterm_server/src/lib.rs) exposes **50 `/api/*` routes** alongside `GET /healthz`, `GET /readyz`, and guarded `GET /metrics`. The AI Copilot runs **12 unified server tools** inside `POST /api/chat` (`MAX_TOOL_STEPS = 8`).

---

## Chat tool contracts

[The registry](../../crates/charterm_server/src/ai/tools/mod.rs) defines JSON schemas for the model. [The TypeScript constants](../../lib/ai/prompts/constants.ts) use the same identifiers. Tool names are internal to `POST /api/chat`. A client sends messages to Chat and consumes the response stream. The server executes tool calls, returns structured UI output and feeds text back to the model. `MAX_TOOL_STEPS = 8` bounds the loop.

| Tool | Required input | Options and result |
| --- | --- | --- |
| `market_analyze` | `symbol` | `intent` selects overview, strategy, levels or position evaluation. Modules include ATR, pivots, S/R, session and price action. A supplied `position` requires `type` buy or sell. |
| `market_plan` | `symbol` | `mode` selects full, structure or score. `includeM5` controls M5 in full mode. `htfTimeframe`, `calendarScope` and `swingLength` refine the analysis. |
| `market_compare` | `symbols`, 2–6 | Performance, correlation or both. `lookbackDays` accepts 1–90. |
| `market_scan` | `targets`, 1–10 objects with `symbol` | Optional per-target timeframe, `minConfluence` from 0–100 and `sessionCheck`. Returns qualifying setups. |
| `market_session` | `symbol` | Active sessions, windows and closures |
| `market_calendar` | None | Filter by `currencies`, `minImpact`, `symbol`, `scope` and `limit` from 1–80 |
| `market_news` | None | Filter by `partition`, `category`, `symbol`, `sources`, `keyword`, `maxAgeHours` and `limit` from 1–40 |
| `account_size` | `symbol` | Provide entry and stop prices, or `scenarios` with `entryPrice` and `slPrice`. Supply risk and balance assumptions for size estimates. |
| `account_risk` | None | Account risk snapshot with optional `symbolFilter` |
| `account_journal` | None | `period` accepts today, this_week, this_month or all. Journal, audit and diagnostic sections are optional. |
| `propr_account` | None | `action` selects overview, positions, trades or leverage. Optional `accountId`, `symbolFilter` and `forceRefresh`. |
| `trade_memory` | `action` and `symbol` | Read via `lookup`, `pattern_probabilities` or `asset_profile`. `record_setup` and `evaluate` can update stored observations. |

Account tools supporting `source` accept `auto`, `mt5` or `propr` and optional `accountId`. Market timeframe enums use `m5`, `m15`, `m30`, `h1`, `h2`, `h4` and `d1`. The UI may expose additional chart intervals. See [example prompts](../1-user-guide/prompts.md).

## HTTP conventions

The [Axum router](../../crates/charterm_server/src/lib.rs) declares 50 `/api/*` routes. Each row counts one path regardless of method count. Outside that namespace, `GET /healthz` probes the process, `GET /readyz` checks both databases and shutdown state, and `GET /metrics` exposes guarded metrics.

- Use query parameters for reads and JSON for structured bodies unless the handler specifies otherwise. The tables show key inputs. `?` marks optional fields. Check the corresponding [Rust handler](../../crates/charterm_server/src/routes/) for validation and response fields.
- Guarded operations check the peer and credentials in [guard.rs](../../crates/charterm_server/src/http/guard.rs). For LAN access, configure `LAN_ACCESS_PIN` and send `x-lan-pin` on requests that require it. Keep the PIN out of URLs. Webhook authorization and Chat provider credentials have separate checks.
- Inspect the status and content type first. A validation error may be JSON or an extractor rejection. Treat 403 as an access failure, 409 as a conflict requiring reconciliation and 503 as unavailable. Do not retry a live write blindly.
- For SSE, consume events incrementally until disconnect. For a cold Gate history request, `Accept: application/x-ndjson` with `limit` above 450 can yield a preview and a final snapshot. This path excludes pagination, cache bypass and candles-only requests. Accept a regular JSON response too.

### 1 Core, System & Audio APIs (5 Endpoints)

| Endpoint | Methods | Purpose |
| :--- | :---: | :--- |
| `/api/chat` | `POST` | AI Copilot multi-step stream (12 unified tools, `MAX_TOOL_STEPS = 8`) |
| `/api/models` | `GET` | Lists available models for `deepseek` and `google` |
| `/api/storage` | `GET`, `PUT`, `DELETE` | Client KV sync (`X-Client-ID`) for chat threads and desk preferences |
| `/api/audio/tts` | `GET`, `POST` | Local neural speech synthesis (`charterm_tts`: Kokoro EN / Piper VI); supports `?status=1`, `?warm=1&lang=en` or `lang=vi`, `X-TTS-Engine`, and `X-TTS-Cached` |
| `/api/system/health` | `GET` | LAN-guarded system health snapshot (DB pings, WAL sizes, MT5 worker, SSE count, latency percentiles) |

### 2 Desk & ORB APIs (18 Endpoints)

| Endpoint | Methods | Key Params / Body | Purpose |
| :--- | :---: | :--- | :--- |
| `/api/desk/candle-stream` | `GET` | `symbol`, `timeframe`, `source` | SSE candle updates (`text/event-stream`) |
| `/api/desk/series` | `GET` | `symbol`, `timeframe` (alias `tf`), `source?`, `limit?`, `beforeTs?`, `candlesOnly?` | OHLC snapshot or progressive Gate history. Use `source=gate-tradfi` for Demo CFDs. |
| `/api/desk/market-schedule` | `GET` | `symbol?` | Alias of the session handler |
| `/api/desk/structure` | `GET` | `symbol`, `timeframe`, `htfTimeframe?` | Swings, structure breaks, supply/demand & imbalance zones, range midpoint |
| `/api/desk/structure-scan` | `GET`, `POST` | `symbol`, `timeframe?`, `action?` | Rust `charterm_core` structure scan or backtest |
| `/api/desk/signals` | `GET` | `symbol?`, `timeframe?`, `setup?`, `executionModel?`, `source?`, `executionSource?`, `statusGroup?`, `status?`, `limit?` | List tracked `trading_signals` with lifecycle stats & `executionSplit` breakdown |
| `/api/desk/signals/{id}` | `GET` | `id` (path) | Fetch single tracked signal record + chronological `signal_state_events` audit log |
| `/api/desk/signals/{id}/link-execution` | `POST` | `{ executionSource, executionVenueOrderId, actualFillPrice, mt5Ticket?, sourceDivergenceBps? }` | Idempotently link a live MT5/Propr fill to a signal, compute slippage, and emit audit event |
| `/api/desk/orb` | `GET` | `symbol`, `timeframe?`, `lookbackDays?` | Live NY Opening Range Breakout (30m) + FVG detector |
| `/api/desk/orb/signals` | `GET`, `POST` | `GET`: `symbol?`, `status?`<br>`POST`: `action` (`scan` \| `evaluate` \| `cancel`) | Tracked `orb_fvg_signals` SQLite lifecycle CRUD & bar evaluation |
| `/api/desk/calendar` | `GET` | `scope?`, `currencies?`, `limit?`, `minImpact?`, `bypassCache?` | Economic calendar (`biquote` default, `fxempire` fallback, stale cache fallback) |
| `/api/desk/session` | `GET` | `symbol?` | Session and market clock snapshot |
| `/api/desk/correlation` | `GET` | `symbols` | Pearson log-returns correlation matrix |
| `/api/desk/watchlist` | `GET` | `symbols?`, `timeframe?` | Watchlist OHLC summary + day change |
| `/api/desk/symbols` | `GET` | — | Supported Market Watch / Gate / FX symbol catalog |
| `/api/desk/cache` | `GET`, `DELETE` | `key?`, `prefix?` | Inspect cache stats (`GET`) or purge desk caches (`DELETE`) in `charterm_server` |
| `/api/desk/prefs` | `GET`, `PUT`, `POST` | `{ symbols?, dataSource? ('gate'\|'mt5') }` | Read/save watchlist & feed source in SQLite `kv` |
| `/api/desk/interpret` | `POST` | `{ symbol, timeframe, last, smc }` | Generates structured Desk Interpretation card |

### 3 MT5 & Quant APIs (9 Endpoints)

| Endpoint | Methods | Key Params / Body | Purpose |
| :--- | :---: | :--- | :--- |
| `/api/mt5/account` | `GET` | — | Live balance, equity, margin, open positions, and closed history |
| `/api/mt5/events` | `GET` | `sinceSeq?` | Live SSE trade event stream (`hello`, `trade`, 20s ping) with cursor replay |
| `/api/mt5/price` | `GET` | `symbol` | Live bid/ask quote from MT5 |
| `/api/mt5/webhook` | `POST` | `{ account, positions, history }` | EA webhook fallback (`MT5_WEBHOOK_SECRET`) |
| `/api/mt5/config` | `GET`, `POST`, `PUT` | `{ enabled?, mcpEndpoint?, apiKey?, mtMarketDataKey?, leverage?, portKeys?, telegramConfig? }` | Configure MT5 MCP endpoint, per-port keys, leverage, and Telegram alerts |
| `/api/mt5/risk-guard` | `GET`, `POST` | `{ firmId, initialBalance, maxDailyDdPercent, maxTotalDdPercent }` | Prop Firm Reset Guard config and live DD status |
| `/api/mt5/shadow-counterfactuals` | `GET`, `POST` | `{ trades?, journal?, serverOffsetHours?, forceRefresh? }` | Shadow Audit 6 behavioral biases, counterfactual equity delta & `signalComparison` (live vs shadow R delta) |
| `/api/mt5/trade-chart` | `GET`, `POST` | `ticket`, `symbol`, `format? ('json'\|'png'\|'svg')`, `language?` | Renders `m30` trade review payload (`json` default) or pure-Rust PNG / SVG chart |
| `/api/mt5/strategy-fingerprint` | `GET`, `POST` | `symbol?`, `source?`, `provider?`, `{ trades?, positions?, account?, serverOffsetHours? }` | Multi-TF (`m1`–`d1`) strategy fingerprint for MT5, Propr, or Gate Demo accounts |

### 4 Telegram Suite APIs (6 Endpoints)

| Endpoint | Methods | Purpose |
| :--- | :---: | :--- |
| `/api/telegram/test` | `POST` | Verify bot token & chat ID |
| `/api/telegram/send-positions` | `POST` | Send formatted open MT5 positions |
| `/api/telegram/send-direct-positions` | `POST` | Send plain-text open MT5 positions |
| `/api/telegram/send-position-charts` | `POST` | Render and send PNG candlestick chart per open position (pure-Rust rasterizer) |
| `/api/telegram/send-account-growth` | `POST` | Send account summary + PNG equity growth chart |
| `/api/telegram/test-chart` | `POST` | Render and dispatch a test candlestick PNG to verify media upload |

### 5 Gate.io APIs (6 Endpoints)

| Endpoint | Methods | Key Params / Body | Purpose |
| :--- | :---: | :--- | :--- |
| `/api/gate/demo` | `GET`, `POST` | `symbol`, header `x-demo-id`. POST carries `revision` and `action` with action-specific fields. | Simulated account, contract and quote snapshot. Writes affect the local simulation. |
| `/api/gate/market` | `GET` | `catalog=true` or `symbol`, optional `tf` | CFD catalog with leverage variants, public Gate TradFi bid/ask and session status, or up to 200 candles when a timeframe is supplied. |
| `/api/gate/account` | `GET` | `refresh? ('0'\|'1')`, `range? ('24h'\|'7d'\|'30d'\|'all')` | Live Gate.io multi-wallet snapshot (NAV, Gate Stocks/ETF, dividends, Simple Earn, Spot/Dust, FX) + 5-min SQLite equity history |
| `/api/gate/config` | `GET`, `POST` | `POST`: `{ apiKey, apiSecret, testConnection? }` | Masked server credential status and LAN-guarded read-only API key verification/save (`data/gate/gate-server-config.json`, mode `0600`) |
| `/api/gate/history` | `GET` | `range? ('24h'\|'7d'\|'30d'\|'all')`, `uid?` | Chronological `gate_equity_snapshots` equity history |
| `/api/gate/telegram-report` | `POST` | `{ config?, targetChatId? }` | Formats and sends Gate.io financial digest via configured Telegram channels |

### 6 Propr.xyz Live & Execution Gateway APIs (6 Endpoints)

| Endpoint | Methods | Key Params / Body | Purpose |
| :--- | :---: | :--- | :--- |
| `/api/propr/config` | `GET`, `POST` | `POST`: `{ apiKey, builderCode?, env?, testConnection? }` | Masked server credential status and LAN-guarded live API key verification/save (`data/propr/propr-server-config.json`, mode `0600`) |
| `/api/propr/account` | `GET` | `accountId?`, `force? ('0'\|'1')` | Propr Live snapshot (Funded + Challenge accounts, daily metrics, positions, open orders, trade history, leverage limits, derived risk buffers) |
| `/api/propr/orders` | `POST`, `PUT`, `DELETE` | `POST` takes `accountId`, `symbol`, `orderKind`, `side`, `quantity` and optional `limitPrice`, `conditionalLegs`, `signalId`, `idempotencyKey`. `PUT` targets a position. `DELETE` takes `accountId` and cancellation filters. | Places live orders, changes TP/SL or cancels orders. Check audit and venue response. |
| `/api/propr/margin-config` | `GET`, `PUT` | `accountId`, `symbol`. `PUT` also takes `marginMode`, `leverage` and optional `configId` | Read or change live margin settings |
| `/api/propr/safety` | `GET`, `PUT` | `PUT`: `{ killSwitch, maxQuoteAgeMs, maxDeviationBps, maxSpreadBps, maxOpenRiskPct, maxDailyLossPct }` | Inspect active execution safety rails (`CHARTERM_KILL_SWITCH` override flag + latest 50 `execution_audit_log` rows) or update thresholds |
| `/api/propr/stream` | `GET` | — | Live SSE bridge (`text/event-stream`, 15s keepalive) fanning out `charterm_ws_bridge` events (`mark.updated`, `account.updated`, `position.*`, `trade.created`) without exposing secrets |

## Trace an account action

**Demo.** The client generates a 32-character hexadecimal ID and sends `x-demo-id` on reads and writes. The server checks the ID and the command revision. A malformed ID returns 400. A rejected command can return 409 with an `error` code. Reload the snapshot and inspect the account before retrying. Storage errors return 500. See [the simulator](../../crates/charterm_server/src/demo/mod.rs).

The [Demo command union](../../lib/gate/demo.ts) groups writes by purpose. All commands carry the current `revision`.

| Action | Additional fields |
| --- | --- |
| `place` | `ticket` with `symbol`, `side`, `size`, `sl`, `tp`, `limit` and optional `stop`. A null limit selects market execution. A stop order requires a trigger in `limit` and `stop: true`. |
| `modify` | `id`, `sl`, `tp`, `limit`. Price levels use integer ticks and may be null. A position SL matching net BE enables swap tracking. |
| `partial_close` | `id`, `size` |
| `close`, `cancel` | `id` |
| `close_all`, `cancel_all` | No extra fields |
| `leverage`, `balance`, `clear_history` | `leverage`, `balance`, or `keep_balance`, respectively |
| `reset` | `initial`, `leverage` |

**Propr.** A creation request can carry `Idempotency-Key`. Record the returned order identity and reconcile the account when the result is uncertain. For a protection update, the handler requires `accountId`, `symbol`, `positionId`, `positionSide` and `quantity`. Cancel filters include `orderId`, `all` and `symbol`. Treat every order mutation as a live operation. [Implementation](../../crates/charterm_server/src/routes/propr.rs).

### Propr break-even tracking

| Request | Contract |
| --- | --- |
| `GET /api/propr/account` | An open position can expose `autoBreakEven` as a boolean and `lastTakerRate` from the latest taker fill matching its position ID and asset. The flag reports a saved watch. Check open orders separately. |
| `PUT /api/propr/orders` | To opt in, include `autoBreakEven` as an object with numeric `entry`, signed cumulative `funding`, decimal exit fee `rate`, and optional boolean `watchOnly` (default false). Supply the computed net stop as `slPrice` or as a single full-size SL leg without a limit price in `conditionalLegs`. |

The [position editor](../../components/mt5/propr-position-actions.tsx) first looks for a valid stop-market fee rate, then a non-estimated rate from `GET /api/propr/margin-config`, then the matching taker fill. The [target calculation](../../lib/propr/position-actions.ts) includes paid fees, funding, and the exit fee at the proposed price. It rounds up for longs and down for shorts.

With `watchOnly: true`, the server requires one existing full-size stop-market order at least as protective as the calculated target. It saves the watch without changing orders on that request. **Future funding adjustments can write live orders.**

| Response | Recovery |
| --- | --- |
| `409 BE_CHANGED` | Refresh the position, funding, mark, and orders. Recalculate before asking for confirmation again. |
| `502 BE_ORDERS` | The server could not verify the order list. Check the provider response. |
| `500 BE_STORAGE` | The tracking write failed. Orders may already have changed. Reconcile the position and open orders before retrying. |

An interactive update can cancel matching orders before submitting replacements. The [background worker](../3-operations/workflows.md#check-propr-funding-tracking) uses a different sequence and verifies a new stop before cancelling the old one.

**Next → [Storage](database.md)**
