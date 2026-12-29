[Home](../../README.md) / [Docs Index](../README.md) / [← System Spec](./system-spec.md) / **Tools & APIs** / [Next: Database →](./database.md)

# Architecture: 12 Unified AI Tools & 50 REST APIs

> [!TIP]
> **TL;DR:** Exact contracts for all **12 unified server tools** (`crates/charterm_server/src/ai/tools/`), the AI Copilot stream pipeline, and all **50 `/api/*` REST & SSE endpoints** (+ `/healthz`, `/readyz`, `/metrics`) mounted in `crates/charterm_server/src/lib.rs` (sole backend in both dev and production).

---

## 1. AI Copilot Request Lifecycle

```mermaid
sequenceDiagram
    participant U as User (/chat)
    participant R as POST /api/chat
    participant C as Context Builder (KV-Cache Prefix)
    participant M as DeepSeek / Google AI Studio
    participant T as 12 Unified Server Tools

    U->>R: Messages + activeSymbol
    R->>C: Freeze immutable system prefix + append live UTC/UTC+7/MT5 context
    C->>M: streamText / DeepSeek stream (MAX_TOOL_STEPS = 8)
    M->>T: Execute unified tool calls (market_*, account_*, propr_account, trade_memory)
    T-->>M: Verified OHLC, SMC, Propr, MT5, Calendar, Memory JSON
    M-->>U: Streamed UI tool cards + tool-grounded prose
```

---

## 2. All 12 Unified AI Tools (`lib/ai/prompts/constants.ts`, `crates/charterm_server/src/ai/tools/`)

| # | Tool | Purpose | Output Card |
| ---: | :--- | :--- | :--- |
| 1 | `market_analyze` | OHLC candles, ATR14, MTF Fib Pivots, Pattern S/R, Order Flow (`POC`/`VAH`/`VAL`/`VPOC`), HTF Levels, and live Buy/Sell TP/SL position evaluation | Candle + Levels + Eval |
| 2 | `market_plan` | Pure Price Action & S/R: `full` (5-TF H4–M5 + S/R + Pivot Fib + Session + Calendar + Score), `structure` (swing HH/HL/LH/LL, S/R zones, PA candle), `score` (0–100 PA & S/R Confluence) | PA Plan / PA / Interpret Card |
| 3 | `market_compare` | Base-100 performance chart and/or Pearson log-return correlation matrix (2–6 symbols) | Chart / Correlation Matrix |
| 4 | `market_scan` | Concurrent scan of 1–10 `{ symbol, timeframe }` targets with confluence & Killzone filtering | Scanner Panel |
| 5 | `market_session` | FX sessions, 5 DST-aware ICT Killzones, 3 Silver Bullet windows (default `m15`) | Session Panel |
| 6 | `market_calendar` | Biquote (default) / FXEmpire fallback events (`week`, `today`, `tomorrow`, `next_24h`, `upcoming_high`) | Calendar Panel |
| 7 | `market_news` | Aggregates 20 curated news feeds (`analysis`: 13 portals, `hot_news`: 7 hot feeds incl. Telegram) | News Card |
| 8 | `account_size` | Exact lot size from `{ symbol, entryPrice, slPrice, riskPercent?, riskAmountUsd?, accountBalance?, source?, accountId? }` | Position Size Card |
| 9 | `account_risk` | Total lots, margin level, floating DD, SL liquidity-pool exposure warnings & Prop Guard warnings across MT5 or Propr (`{ symbolFilter?, source?, accountId? }`) | Risk Exposure Card |
| 10 | `account_journal` | Realized win rate, profit factor, R:R analytics, Shadow Audit behavioral biases & optional Markdown journal (`{ period, symbolFilter?, includeJournal?, includeAudit?, source?, accountId? }`) | Analytics / Journal Card |
| 11 | `propr_account` | Propr Prop-Firm inspector: Challenge/Funded overview, Daily/Max DD buffers, Profit Target, open positions (`dailyBreachPrice`/`drawdownBreachPrice`), trades & leverage limits | Propr Account Card |
| 12 | `trade_memory` | SQLite trade memory (`lookup`, `pattern_probabilities`, `asset_profile`, `record_setup`, `evaluate`) | Trade Memory Card |

<details>
<summary><b>Verified Zod Input Contracts</b></summary>

#### Key Input Contracts
- `market_analyze`: `{ symbol, timeframe?, fromDate?, toDate?, lookbackDays?, chartStyle? ('candle'|'close'|'range'), intent? ('overview'|'strategy'|'levels'|'position_eval'), modules? (['atr','pivot_fib','sr','session','orderflow','price_action']), position? }`
- `market_plan`: `{ symbol, mode? ('full'|'structure'|'score'), timeframe?, htfTimeframe?, includeM5?, calendarScope?, lookbackDays?, swingLength? }`
- `market_compare`: `{ symbols (2..6), mode? ('performance'|'correlation'|'both'), timeframe?, lookbackDays?, fromDate?, toDate? }`
- `market_scan`: `{ targets: 1..10 { symbol, timeframe? }, minConfluence? (0–100, default 60), sessionCheck? (default true) }`
- `account_size`: `{ symbol, entryPrice, slPrice, riskPercent? (default 0.5), riskAmountUsd?, accountBalance?, source? ('auto'|'mt5'|'propr'), accountId? }`
- `account_risk`: `{ symbolFilter?, source? ('auto'|'mt5'|'propr'), accountId? }`
- `account_journal`: `{ period: 'today'|'this_week'|'this_month'|'all', symbolFilter?, includeJournal?, includeAudit?, title?, source?, accountId? }`
- `propr_account`: `{ action? ('overview'|'positions'|'trades'|'leverage'), accountId?, symbolFilter?, forceRefresh? }`
- `trade_memory`: `{ action: 'lookup'|'pattern_probabilities'|'asset_profile'|'record_setup'|'evaluate', symbol, timeframe?, direction?, entryPrice?, stopLoss?, takeProfit?, pattern?, setupReason?, session? }`

</details>

---

## 3. All 50 REST & SSE APIs (`crates/charterm_server/src/lib.rs`)

`charterm_server` (Axum `0.8`) serves all **50 `/api/*` endpoints** plus `/healthz` (process liveness), `/readyz` (DB + shutdown readiness), and LAN-guarded `/metrics` (Prometheus exposition) natively in Rust for both production and dev (`bun run dev` proxies `/api` and `/healthz` from Rsbuild `:3000` to `charterm_server` `:3001`).

### 3.1 Core, System & Audio APIs (5 Endpoints)

| Endpoint | Methods | Purpose |
| :--- | :---: | :--- |
| `/api/chat` | `POST` | AI Copilot multi-step stream (12 unified tools, `MAX_TOOL_STEPS = 8`) |
| `/api/models` | `GET` | Lists available models for `deepseek` and `google` |
| `/api/storage` | `GET`, `PUT`, `DELETE` | Client KV sync (`X-Client-ID`) for chat threads and desk preferences |
| `/api/audio/tts` | `GET`, `POST` | Local neural speech synthesis (`charterm_tts`: Kokoro EN / Piper VI); supports `?status=1`, `?warm=1&lang=en|vi`, `X-TTS-Engine`, and `X-TTS-Cache` |
| `/api/system/health` | `GET` | LAN-guarded system health snapshot (DB pings, WAL sizes, MT5 worker, SSE count, latency percentiles) |

### 3.2 Desk & ORB APIs (18 Endpoints)

| Endpoint | Methods | Key Params / Body | Purpose |
| :--- | :---: | :--- | :--- |
| `/api/desk/candle-stream` | `GET` | `symbol`, `tf` | Live SSE candle stream (`text/event-stream`), 15s keepalive |
| `/api/desk/series` | `GET` | `symbol`, `timeframe`, `source?` | OHLC series + ATR + MTF Fib Pivots + Pattern S/R |
| `/api/desk/market-schedule` | `GET` | `symbol?`, `tz?`, `locale?` | Market profile, open/closed status, weekly schedule, holidays |
| `/api/desk/structure` | `GET` | `symbol`, `timeframe`, `htfTimeframe?` | Swings, structure breaks, supply/demand & imbalance zones, range midpoint |
| `/api/desk/structure-scan` | `GET`, `POST` | `symbol`, `timeframe?`, `action?` | Rust `charterm_core` structure scan or backtest |
| `/api/desk/signals` | `GET` | `symbol?`, `timeframe?`, `setup?`, `executionModel?`, `source?`, `executionSource?`, `statusGroup?`, `status?`, `limit?` | List tracked `trading_signals` with lifecycle stats & `executionSplit` breakdown |
| `/api/desk/signals/{id}` | `GET` | `id` (path) | Fetch single tracked signal record + chronological `signal_state_events` audit log |
| `/api/desk/signals/{id}/link-execution` | `POST` | `{ executionSource, executionVenueOrderId, actualFillPrice, mt5Ticket?, sourceDivergenceBps? }` | Idempotently link a live MT5/Propr fill to a signal, compute slippage, and emit audit event |
| `/api/desk/orb` | `GET` | `symbol`, `timeframe?`, `lookbackDays?` | Live NY Opening Range Breakout (30m) + FVG detector |
| `/api/desk/orb/signals` | `GET`, `POST` | `GET`: `symbol?`, `status?`<br>`POST`: `action` (`scan` \| `evaluate` \| `cancel`) | Tracked `orb_fvg_signals` SQLite lifecycle CRUD & bar evaluation |
| `/api/desk/calendar` | `GET` | `scope?`, `currencies?`, `limit?`, `minImpact?`, `bypassCache?` | Economic calendar (`biquote` default, `fxempire` fallback, stale cache fallback) |
| `/api/desk/session` | `GET` | — | Active FX sessions, ICT Killzones, 3 Silver Bullets |
| `/api/desk/correlation` | `GET` | `symbols` | Pearson log-returns correlation matrix |
| `/api/desk/watchlist` | `GET` | `symbols?`, `timeframe?` | Watchlist OHLC summary + day change |
| `/api/desk/symbols` | `GET` | — | Supported Market Watch / Gate / FX symbol catalog |
| `/api/desk/cache` | `GET`, `DELETE` | `key?`, `prefix?` | Inspect cache stats (`GET`) or purge desk caches (`DELETE`) in `charterm_server` |
| `/api/desk/prefs` | `GET`, `PUT`, `POST` | `{ symbols?, dataSource? ('gate'\|'mt5') }` | Read/save watchlist & feed source in SQLite `kv` |
| `/api/desk/interpret` | `POST` | `{ symbol, timeframe, last, smc }` | Generates structured Desk Interpretation card |

### 3.3 MT5 & Quant APIs (9 Endpoints)

| Endpoint | Methods | Key Params / Body | Purpose |
| :--- | :---: | :--- | :--- |
| `/api/mt5/account` | `GET` | — | Live balance, equity, margin, open positions, and closed history |
| `/api/mt5/events` | `GET` | `sinceSeq?` | Live SSE trade event stream (`hello`, `trade`, 20s ping) with cursor replay |
| `/api/mt5/price` | `GET` | `symbol` | Live bid/ask quote from MT5 |
| `/api/mt5/webhook` | `POST` | `{ account, positions, history }` | EA webhook fallback (`MT5_WEBHOOK_SECRET`) |
| `/api/mt5/config` | `GET`, `POST`, `PUT` | `{ mcpEndpoint?, apiKey?, mtMarketDataKey?, leverage?, portKeys?, telegramConfig? }` | Configure MT5 MCP endpoint, per-port keys, leverage, and Telegram alerts |
| `/api/mt5/risk-guard` | `GET`, `POST` | `{ firmId, initialBalance, maxDailyDdPercent, maxTotalDdPercent }` | Prop Firm Reset Guard config and live DD status |
| `/api/mt5/shadow-counterfactuals` | `GET`, `POST` | `{ trades?, journal?, serverOffsetHours?, forceRefresh? }` | Shadow Audit 6 behavioral biases, counterfactual equity delta & `signalComparison` (live vs shadow R delta) |
| `/api/mt5/trade-chart` | `GET`, `POST` | `ticket`, `symbol`, `format? ('json'\|'png'\|'svg')`, `language?` | Renders `m30` trade review payload (`json` default) or pure-Rust PNG / SVG chart |
| `/api/mt5/strategy-fingerprint` | `GET`, `POST` | `symbol?`, `source?`, `provider?`, `{ trades?, positions?, account?, serverOffsetHours? }` | Multi-TF (`m1`–`d1`) strategy fingerprint for MT5, Propr, or Gate Demo accounts |

### 3.4 Telegram Suite APIs (6 Endpoints)

| Endpoint | Methods | Purpose |
| :--- | :---: | :--- |
| `/api/telegram/test` | `POST` | Verify bot token & chat ID |
| `/api/telegram/send-positions` | `POST` | Send formatted open MT5 positions |
| `/api/telegram/send-direct-positions` | `POST` | Send plain-text open MT5 positions |
| `/api/telegram/send-position-charts` | `POST` | Render and send PNG candlestick chart per open position (pure-Rust rasterizer) |
| `/api/telegram/send-account-growth` | `POST` | Send account summary + PNG equity growth chart |
| `/api/telegram/test-chart` | `POST` | Render and dispatch a test candlestick PNG to verify media upload |

### 3.5 Gate.io APIs (6 Endpoints)

| Endpoint | Methods | Key Params / Body | Purpose |
| :--- | :---: | :--- | :--- |
| `/api/gate/demo` | `GET`, `POST` | `symbol`, `x-demo-id`, mutation revision | Multi-symbol demo account, place, modify, cancel, close, leverage, reset. No broker execution. |
| `/api/gate/market` | `GET` | `catalog=true` or `symbol`, optional `tf` | CFD catalog with leverage variants, public Gate TradFi bid/ask and session status, or up to 200 candles when a timeframe is supplied. |
| `/api/gate/account` | `GET` | `refresh? ('0'\|'1')`, `range? ('24h'\|'7d'\|'30d'\|'all')` | Live Gate.io multi-wallet snapshot (NAV, Gate Stocks/ETF, dividends, Simple Earn, Spot/Dust, FX) + 5-min SQLite equity history |
| `/api/gate/config` | `GET`, `POST` | `POST`: `{ apiKey, apiSecret, testConnection? }` | Masked server credential status and LAN-guarded read-only API key verification/save (`data/gate/gate-server-config.json`, mode `0600`) |
| `/api/gate/history` | `GET` | `range? ('24h'\|'7d'\|'30d'\|'all')`, `uid?` | Chronological `gate_equity_snapshots` equity history |
| `/api/gate/telegram-report` | `POST` | `{ config?, targetChatId? }` | Formats and sends Gate.io financial digest via configured Telegram channels |

### 3.6 Propr.xyz Live & Execution Gateway APIs (6 Endpoints)

| Endpoint | Methods | Key Params / Body | Purpose |
| :--- | :---: | :--- | :--- |
| `/api/propr/config` | `GET`, `POST` | `POST`: `{ apiKey, builderCode?, env?, testConnection? }` | Masked server credential status and LAN-guarded live API key verification/save (`data/propr/propr-server-config.json`, mode `0600`) |
| `/api/propr/account` | `GET` | `accountId?`, `force? ('0'\|'1')` | Propr Live snapshot (Funded + Challenge accounts, daily metrics, positions, open orders, trade history, leverage limits, derived risk buffers) |
| `/api/propr/orders` | `POST`, `PUT`, `DELETE` | `{ accountId, symbol, side, size, type, price?, sl?, tp?, idempotencyKey? }` + `Idempotency-Key` | LAN-guarded ULID order placement (pre-trade safety rails, SHA-256 idempotency, fill reconciliation, append-only audit log), modification, and cancellation via Propr REST |
| `/api/propr/margin-config` | `GET`, `PUT` | `{ accountId, symbol, leverage }` | Inspect or update per-symbol Propr leverage & margin mode |
| `/api/propr/safety` | `GET`, `PUT` | `PUT`: `{ killSwitch, maxQuoteAgeMs, maxDeviationBps, maxSpreadBps, maxOpenRiskPct, maxDailyLossPct }` | Inspect active execution safety rails (`CHARTERM_KILL_SWITCH` override flag + latest 50 `execution_audit_log` rows) or update thresholds |
| `/api/propr/stream` | `GET` | — | Live SSE bridge (`text/event-stream`, 15s keepalive) fanning out `charterm_ws_bridge` events (`mark.updated`, `account.updated`, `position.*`, `trade.created`) without exposing secrets |

---

## 4. Provider Routing, KV-Cache Prefixing & LAN Guard

- **DeepSeek (`deepseek`, default)**: Uses `deepseek-flash` (`DEEPSEEK_MODEL` overrides), thinking ON by default (`DEFAULT_REASONING_EFFORT = "high"`, env override `max`), all 12 unified tools enabled, `MAX_TOOL_STEPS = 8`.
- **Google AI Studio (`google`)**: OpenAI-compatible Gemini endpoint (`https://generativelanguage.googleapis.com/v1beta/openai`); supports thinking (`reasoning_effort`), vision, and tool calling (`supportsTools = true`, preserves `extra_content.google.thought_signature` across multi-step tool turns).
- **Message Sanitizer (`lib/chat/message-sanitizer.ts`)**: Strips unsupported binary parts and flattens history for text-only local models.
- **KV-Cache Prefix Stabilization (`lib/chat/chat-context-builder.ts`)**: Keeps the static system prompt immutable from byte 0 while injecting dynamic UTC / UTC+7 / MT5 DST timestamps, live prices, and session/calendar snapshots in trailing context.
- **LAN Guard (`lib/auth/api-guard.ts`)**: Non-localhost requests must present `LAN_ACCESS_PIN` or a client-supplied provider API key.

---

**Next → [Dual SQLite Database](./database.md)**
