[Home](../../README.md) · [Docs Index](../README.md) · [← System Spec](./system-spec.md) · **Tools & APIs** · [Next: Database →](./database.md)

# Architecture: 13 Unified AI Tools & 47 REST APIs

> [!TIP]
> **TL;DR:** Exact contracts for all **13 unified server tools** (`lib/tools/`, `crates/charterm_server/src/ai/tools/`), the AI Copilot stream pipeline, and all **47 `/api/*` REST & SSE endpoints** (+ `/healthz`) mounted in both `crates/charterm_server/src/lib.rs` (production) and `src/routes/api.$.ts` (dev).

---

## 1. AI Copilot Request Lifecycle

```mermaid
sequenceDiagram
    participant U as User (/chat)
    participant R as POST /api/chat
    participant C as Context Builder (KV-Cache Prefix)
    participant M as DeepSeek / LM Studio
    participant T as 13 Unified Server Tools

    U->>R: Messages + activeSymbol
    R->>C: Freeze immutable system prefix + append live UTC/UTC+7/MT5 context
    C->>M: streamText / DeepSeek stream (MAX_TOOL_STEPS = 8)
    M->>T: Execute unified tool calls (market_*, account_*, propr_account, trade_memory)
    T-->>M: Verified OHLC, SMC, Propr, MT5, Calendar, Memory JSON
    M-->>U: Streamed UI tool cards + tool-grounded prose
```

---

## 2. All 13 Unified AI Tools (`lib/ai/prompts/constants.ts`, `lib/tools/*.ts`)

| # | Tool | Purpose | Output Card |
| ---: | :--- | :--- | :--- |
| 1 | `market_analyze` | OHLC candles, ATR14, MTF Fib Pivots, Pattern S/R, Order Flow (`POC`/`VAH`/`VAL`/`VPOC`), HTF Levels, and live Buy/Sell TP/SL position evaluation | Candle + Levels + Eval |
| 2 | `market_smc` | Unified SMC/PA: `structure` (FVG/OB/BOS/Liquidity Sweeps/POI Rejections/P-D), `full` (5-TF Top-Down + Session + Calendar), `score` (0–100 Desk Score) | SMC / Full / Interpret Card |
| 3 | `market_playbook` | Playbook 2026 & Quant Engine: `evaluate` (6 setups + 3 execution models + 9-pt A+ scorecard), `backtest` (SQN, Wilson CI, MAE/MFE, session attribution), `signals`, `orb` | Playbook / Quant Card |
| 4 | `market_compare` | Base-100 performance chart and/or Pearson log-return correlation matrix (2–6 symbols) | Chart / Correlation Matrix |
| 5 | `market_scan` | Concurrent scan of 1–10 `{ symbol, timeframe }` targets with confluence & Killzone filtering | Scanner Panel |
| 6 | `market_session` | FX sessions, 5 DST-aware ICT Killzones, 3 Silver Bullet windows (default `m15`) | Session Panel |
| 7 | `market_calendar` | TradingView / Biquote / FXEmpire events (`week`, `today`, `tomorrow`, `next_24h`, `upcoming_high`) | Calendar Panel |
| 8 | `market_news` | Aggregates 20 curated news feeds (`analysis`: 13 portals, `hot_news`: 7 hot feeds incl. Telegram) | News Card |
| 9 | `account_size` | Exact lot size from `{ symbol, entryPrice, slPrice, riskPercent?, riskAmountUsd?, accountBalance?, source?, accountId? }` | Position Size Card |
| 10 | `account_risk` | Total lots, margin level, floating DD, SL liquidity-pool exposure warnings & Prop Guard warnings across MT5 or Propr (`{ symbolFilter?, source?, accountId? }`) | Risk Exposure Card |
| 11 | `account_journal` | Realized win rate, profit factor, R:R analytics, Shadow Audit behavioral biases & optional Markdown journal (`{ period, symbolFilter?, includeJournal?, includeAudit?, source?, accountId? }`) | Analytics / Journal Card |
| 12 | `propr_account` | Propr Prop-Firm inspector: Challenge/Funded overview, Daily/Max DD buffers, Profit Target, open positions (`dailyBreachPrice`/`drawdownBreachPrice`), trades & leverage limits | Propr Account Card |
| 13 | `trade_memory` | SQLite trade memory (`lookup`, `pattern_probabilities`, `asset_profile`, `record_setup`, `evaluate`) | Trade Memory Card |

<details>
<summary><b>Verified Zod Input Contracts</b></summary>

#### Key Input Contracts
- `market_analyze`: `{ symbol, timeframe?, fromDate?, toDate?, lookbackDays?, chartStyle? ('candle'|'close'|'range'), intent? ('overview'|'strategy'|'levels'|'position_eval'), modules? (['atr','pivot_fib','sr','session','orderflow','price_action']), position? }`
- `market_smc`: `{ symbol, mode? ('structure'|'full'|'score'), timeframe?, htfTimeframe?, includeM5?, calendarScope?, includeSilverBullet?, lookbackDays?, position? }`
- `market_playbook`: `{ symbol, mode? ('evaluate'|'backtest'|'signals'|'orb'), timeframe?, htfTimeframe?, executionModel? ('confirmation'|'retest'|'limit_ce'), accountBalance?, riskPercent? }`
- `market_compare`: `{ symbols (2..6), mode? ('performance'|'correlation'|'both'), timeframe?, lookbackDays?, fromDate?, toDate? }`
- `market_scan`: `{ targets: 1..10 { symbol, timeframe? }, minConfluence? (0–100, default 60), sessionCheck? (default true) }`
- `account_size`: `{ symbol, entryPrice, slPrice, riskPercent? (default 0.5), riskAmountUsd?, accountBalance?, source? ('auto'|'mt5'|'propr'), accountId? }`
- `account_risk`: `{ symbolFilter?, source? ('auto'|'mt5'|'propr'), accountId? }`
- `account_journal`: `{ period: 'today'|'this_week'|'this_month'|'all', symbolFilter?, includeJournal?, includeAudit?, title?, source?, accountId? }`
- `propr_account`: `{ action? ('overview'|'positions'|'trades'|'leverage'), accountId?, symbolFilter?, forceRefresh? }`
- `trade_memory`: `{ action: 'lookup'|'pattern_probabilities'|'asset_profile'|'record_setup'|'evaluate', symbol, timeframe?, direction?, entryPrice?, stopLoss?, takeProfit?, pattern?, setupReason?, session? }`

</details>

---

## 3. All 47 REST & SSE APIs (`crates/charterm_server/src/lib.rs` & `src/routes/api.$.ts`)

In production, `charterm_server` (Axum `0.8`) serves all **47 `/api/*` endpoints** plus `/healthz` (`GET` health & candle DB count) natively in Rust. In dev (`bun dev`), `src/routes/api.$.ts` lazily imports `app/api/*`, boots the MT5 worker once per process, and maps benign client aborts to `499`.

### 3.1 Core & Audio APIs (4 Endpoints)

| Endpoint | Methods | Purpose |
| :--- | :---: | :--- |
| `/api/chat` | `POST` | AI Copilot multi-step stream (13 unified tools, `MAX_TOOL_STEPS = 8`) |
| `/api/models` | `GET` | Lists available models for `deepseek` and `lmstudio` |
| `/api/storage` | `GET`, `PUT`, `DELETE` | Client KV sync (`X-Client-ID`) for chat threads and desk preferences |
| `/api/audio/tts` | `GET`, `POST` | Local neural speech synthesis (`charterm_tts`: Kokoro EN / Piper VI); supports `?status=1`, `?warm=1&lang=en|vi`, `X-TTS-Engine`, and `X-TTS-Cache` |

### 3.2 Desk, Playbook & ORB APIs (19 Endpoints)

| Endpoint | Methods | Key Params / Body | Purpose |
| :--- | :---: | :--- | :--- |
| `/api/desk/candle-stream` | `GET` | `symbol`, `tf` | Live SSE candle stream (`text/event-stream`), 15s keepalive |
| `/api/desk/series` | `GET` | `symbol`, `timeframe`, `source?` | OHLC series + ATR + MTF Fib Pivots + Pattern S/R |
| `/api/desk/market-schedule` | `GET` | `symbol?`, `tz?`, `locale?` | Market profile, open/closed status, weekly schedule, holidays |
| `/api/desk/smc` | `GET` | `symbol`, `timeframe`, `htfTimeframe?` | Swings, FVG, OB, BOS/CHoCH, OTE, Premium/Discount |
| `/api/desk/smc-quant` | `GET`, `POST` | `symbol`, `timeframe?`, `action?` | Rust `charterm_core` SMC scan or backtest |
| `/api/desk/price-action-signal` | `GET`, `POST` | `symbol`, `timeframe`, `htf?` / `htfTimeframe?`, `executionModel?`, `accountBalance?`, `riskPercent?` | Closed-bar PA signal + 9-pt scorecard + optional Logistic Gate |
| `/api/desk/price-action-backtest` | `GET`, `POST` | `symbol`, `timeframe`, `htf?` / `htfTimeframe?`, `barsCount?`, `executionModel?`, `initialBalance?`, `riskPercent?` | 6-setup quantitative backtest + equity curve |
| `/api/desk/playbook` | `GET` | `symbol`, `timeframe`, `htf?`, `executionModel?`, `accountBalance?`, `riskPercent?` | Live 8-stage Playbook funnel for `/playbook` |
| `/api/desk/playbook/signals` | `GET`, `POST` | `GET`: filters or `?action=snapshot&id=...`<br>`POST`: `action` (`scan_all` \| `evaluate_live` \| `cancel`) | Tracked signal lifecycle CRUD, batch 5-pair scan, live bar evaluation, and frozen panoramic milestone snapshots (`TP1_HIT`, `TP2_HIT`, `BE_HIT`, `SL_HIT`) |
| `/api/desk/orb` | `GET` | `symbol`, `timeframe?`, `lookbackDays?` | Live NY Opening Range Breakout (30m) + FVG detector |
| `/api/desk/orb/signals` | `GET`, `POST` | `GET`: `symbol?`, `status?`<br>`POST`: `action` (`scan` \| `evaluate` \| `cancel`) | Tracked `orb_fvg_signals` SQLite lifecycle CRUD & bar evaluation |
| `/api/desk/calendar` | `GET` | `scope?`, `currencies?`, `limit?`, `minImpact?`, `bypassCache?` | Economic calendar with stale cache fallback |
| `/api/desk/session` | `GET` | — | Active FX sessions, ICT Killzones, 3 Silver Bullets |
| `/api/desk/correlation` | `GET` | `symbols` | Pearson log-returns correlation matrix |
| `/api/desk/watchlist` | `GET` | `symbols?`, `timeframe?` | Watchlist OHLC summary + day change |
| `/api/desk/symbols` | `GET` | — | Supported Market Watch / Gate / FX symbol catalog |
| `/api/desk/cache` | `GET`, `DELETE` (Rust) / `POST` (TS) | `key?`, `prefix?` | Inspect cache stats (`GET`) or purge desk caches (`DELETE` in `charterm_server`, `POST` in TS fallback) |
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
| `/api/mt5/shadow-counterfactuals` | `GET`, `POST` | `{ trades?, journal? }` | Shadow Audit 6 behavioral biases & counterfactual equity delta |
| `/api/mt5/trade-chart` | `GET`, `POST` | `ticket`, `symbol`, `format? ('json'\|'png'\|'svg')`, `language?` | Renders `m30` trade review payload (`json` default) or pure-Rust PNG / SVG chart (Sharp in TS) |
| `/api/mt5/strategy-fingerprint` | `GET` | `symbol?` | Multi-TF (`m1`–`d1`) historical candle & execution strategy fingerprint |

### 3.4 Telegram Suite APIs (6 Endpoints)

| Endpoint | Methods | Purpose |
| :--- | :---: | :--- |
| `/api/telegram/test` | `POST` | Verify bot token & chat ID |
| `/api/telegram/send-positions` | `POST` | Send formatted open MT5 positions |
| `/api/telegram/send-direct-positions` | `POST` | Send plain-text open MT5 positions |
| `/api/telegram/send-position-charts` | `POST` | Render and send PNG candlestick chart per open position (pure-Rust rasterizer / Sharp) |
| `/api/telegram/send-account-growth` | `POST` | Send account summary + PNG equity growth chart |
| `/api/telegram/test-chart` | `POST` | Render and dispatch a test candlestick PNG to verify media upload |

### 3.5 Gate.io Finance APIs (4 Endpoints)

| Endpoint | Methods | Key Params / Body | Purpose |
| :--- | :---: | :--- | :--- |
| `/api/gate/account` | `GET` | `refresh? ('0'\|'1')`, `range? ('24h'\|'7d'\|'30d'\|'all')` | Live Gate.io multi-wallet snapshot (NAV, Gate Stocks/ETF, dividends, Simple Earn, Spot/Dust, FX) + 5-min SQLite equity history |
| `/api/gate/config` | `GET`, `POST` | `POST`: `{ apiKey, apiSecret, testConnection? }` | Masked server credential status and LAN-guarded read-only API key verification/save (`data/gate/gate-server-config.json`, mode `0600`) |
| `/api/gate/history` | `GET` | `range? ('24h'\|'7d'\|'30d'\|'all')`, `uid?` | Chronological `gate_equity_snapshots` equity history |
| `/api/gate/telegram-report` | `POST` | `{ config?, targetChatId? }` | Formats and sends Gate.io financial digest via configured Telegram channels |

### 3.6 Propr.xyz Live & Execution Gateway APIs (5 Endpoints)

| Endpoint | Methods | Key Params / Body | Purpose |
| :--- | :---: | :--- | :--- |
| `/api/propr/config` | `GET`, `POST` | `POST`: `{ apiKey, builderCode?, env?, testConnection? }` | Masked server credential status and LAN-guarded live API key verification/save (`data/propr/propr-server-config.json`, mode `0600`) |
| `/api/propr/account` | `GET` | `accountId?`, `force? ('0'\|'1')` | Propr Live snapshot (Funded + Challenge accounts, daily metrics, positions, open orders, trade history, leverage limits, derived risk buffers) |
| `/api/propr/orders` | `POST`, `PUT`, `DELETE` | `{ accountId, symbol, side, size, type, price?, sl?, tp? }` | LAN-guarded ULID order placement, modification, and cancellation via Propr REST |
| `/api/propr/margin-config` | `GET`, `PUT` | `{ accountId, symbol, leverage }` | Inspect or update per-symbol Propr leverage & margin mode |
| `/api/propr/stream` | `GET` | — | Live SSE bridge (`text/event-stream`, 15s keepalive) fanning out `charterm_ws_bridge` events (`mark.updated`, `account.updated`, `position.*`, `trade.created`) without exposing secrets |

---

## 4. Provider Routing, KV-Cache Prefixing & LAN Guard

- **DeepSeek (`deepseek`, default)**: Uses `deepseek-flash` (`DEEPSEEK_MODEL` overrides), thinking ON by default (`DEFAULT_REASONING_EFFORT = "high"`, env override `max`), all 13 unified tools enabled, `MAX_TOOL_STEPS = 8`.
- **LM Studio (`lmstudio`)**: OpenAI-compatible local server (`http://localhost:1234/v1`); tool calling disabled (`supportsTools = false`).
- **Message Sanitizer (`lib/chat/message-sanitizer.ts`)**: Strips unsupported binary parts and flattens history for text-only local models.
- **KV-Cache Prefix Stabilization (`lib/chat/chat-context-builder.ts`)**: Keeps the static system prompt immutable from byte 0 while injecting dynamic UTC / UTC+7 / MT5 DST timestamps, live prices, and session/calendar snapshots in trailing context.
- **LAN Guard (`lib/auth/api-guard.ts`)**: Non-localhost requests must present `LAN_ACCESS_PIN` or a client-supplied provider API key.

---

**Next → [Dual SQLite Database](./database.md)**
