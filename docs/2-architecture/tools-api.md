[Home](../../README.md) · [Docs Index](../README.md) · [← System Spec](./system-spec.md) · **Tools & APIs** · [Next: Database →](./database.md)

# Architecture: 17 AI Tools & 38 REST APIs

> [!TIP]
> **TL;DR:** Exact contracts for every server tool in `lib/tools/`, the AI orchestration layer (`PtcRunner`, `TaskDag`, `GroundingGate`, `SwarmCommittee`), and all **38 REST & SSE endpoints** routed through `src/routes/api.$.ts`.

---

## 1. AI Copilot Request Lifecycle

```mermaid
sequenceDiagram
    participant U as User (/chat)
    participant R as POST /api/chat
    participant C as Context Builder (KV-Cache Prefix)
    participant M as DeepSeek / LM Studio
    participant T as 17 Server Tools (PtcRunner · TaskDag)

    U->>R: Messages + deskMode (solo | swarm)
    R->>C: Freeze immutable system prefix + append live UTC/UTC+7/MT5 context
    C->>M: streamText (MAX_TOOL_STEPS = 10)
    M->>T: Execute tool calls (parallel / DAG)
    T-->>M: Verified OHLC, SMC, MT5, Calendar, Memory JSON
    M-->>U: Streamed UI tool cards + tool-grounded prose
```

---

## 2. All 17 AI Tools (`lib/ai/prompts/constants.ts`, `lib/tools/*.ts`)

| # | Tool | Purpose | Output Card |
| ---: | :--- | :--- | :--- |
| 1 | `analyze_forex` | OHLC candles, ATR14, MTF Fib Pivots, Pattern S/R, optional position check | Candle + Snapshot + Levels |
| 2 | `compare_forex` | Base-100 normalized comparison across 2–4 symbols (timestamp intersection) | Normalized Chart |
| 3 | `economic_calendar` | Forex Factory / FXEmpire events (`week`, `today`, `tomorrow`, `next_24h`, `upcoming_high`) | Calendar Panel |
| 4 | `forex_session` | FX sessions, 5 DST-aware ICT Killzones, 3 Silver Bullet windows (default `m15`) | Session Panel |
| 5 | `forex_smc` | Swings, FVG, OB, BOS/CHoCH, BSL/SSL Liquidity, Premium/Discount & OTE | SMC Panel |
| 6 | `forex_full` | Parallel one-shot bundle: `SMC` + `Session` + `Calendar` | Full ICT Panel |
| 7 | `forex_correlation` | Pearson log-returns correlation matrix (2–6 symbols) | Correlation Matrix |
| 8 | `forex_interpret` | Desk Score (`0–100`), market regime, family alignment (AI + deterministic fallback) | Interpretation Card |
| 9 | `forex_web_analysis` | Scrapes 20 curated news feeds (`analysis`: 13 portals, `hot_news`: 7 hot feeds) | News Card |
| 10 | `show_plan` | Renders a step-by-step execution plan before multi-step tool chains | Plan Card |
| 11 | `evaluate_plan` | Grades `{ symbol, type: 'buy'|'sell', entryPrice, tp?, sl?, entryTime?, timeframe? }` | Plan Evaluator Card |
| 12 | `calculate_position_size` | Exact lot size from `{ symbol, entryPrice, slPrice, riskPercent?, riskAmountUsd?, accountBalance? }` | Position Size Card |
| 13 | `get_risk_exposure` | Total lots, margin level, floating DD across open MT5 positions (`{ symbolFilter? }`) | Risk Exposure Card |
| 14 | `get_trade_analytics` | Realized win rate, profit factor, R:R from MT5 history (`{ period, symbolFilter? }`) | Analytics Card |
| 15 | `export_trade_journal` | Exports MT5 closed trades to clean Markdown (`{ period, title? }`) | Journal Card |
| 16 | `trade_memory` | SQLite trade memory (`lookup`, `pattern_probabilities`, `asset_profile`, `record_setup`, `evaluate`) | Trade Memory Card |
| 17 | `batch_scan_workflow` | Concurrent scan of 1–10 `{ symbol, timeframe }` targets via `PtcRunner` | Scanner Panel |

<details>
<summary><b>Verified Zod Input Schemas &amp; AI Workflow Subsystems</b></summary>

#### Key Input Contracts
- `analyze_forex`: `{ symbol, timeframe?, fromDate?, toDate?, lookbackDays?, chartStyle? ('candle'|'close'|'range'), intent? ('overview'|'strategy'|'levels'|'compare_context'), modules? (['atr','pivot_fib','sr','session']), position? }`
- `show_plan`: `{ id?, title, description?, steps: [{ id, title, description?, status?, tool? }] }`
- `evaluate_plan`: `{ symbol, type: 'buy'|'sell', entryPrice, tp?, sl?, entryTime?, timeframe? }`
- `calculate_position_size`: `{ symbol, entryPrice, slPrice, riskPercent? (default 0.5), riskAmountUsd?, accountBalance? }`
- `get_risk_exposure`: `{ symbolFilter? }`
- `get_trade_analytics`: `{ period: 'today'|'this_week'|'this_month'|'all', symbolFilter? }`
- `export_trade_journal`: `{ period: 'today'|'this_week'|'this_month'|'all', title? }`
- `trade_memory`: `{ action: 'lookup'|'pattern_probabilities'|'asset_profile'|'record_setup'|'evaluate', symbol, timeframe?, direction?, entryPrice?, stopLoss?, takeProfit?, pattern?, setupReason?, session? }`
- `batch_scan_workflow`: `{ targets: 1..10 { symbol, timeframe? }, minConfluence? (0–100, default 60), sessionCheck? (default true) }`

#### Orchestration Subsystems (`lib/ai/`)
- **`PtcRunner` (`lib/ai/workflow/ptc-runner.ts`)**: Plan-Then-Commit concurrent runner powering `batch_scan_workflow`.
- **`TaskDag` (`lib/ai/swarm/task-dag.ts`)**: DAG scheduler resolving parallel tool dependencies.
- **`GroundingGate` (`lib/ai/grounding-gate.ts`)**: Programmatic claim-auditing module (`auditFinancialClaims`) that cross-checks financial numbers against tool snapshots (available for audit/eval pipelines; `/api/chat` currently grounds replies via structured tool cards and strict prompt rules).
- **`SwarmCommittee` (`lib/ai/prompts/swarm-committee.ts`)**: Multi-persona review when `deskMode === "swarm"`.

</details>

---

## 3. All 38 REST & SSE APIs (`src/routes/api.$.ts`)

All API requests flow through the TanStack Start multiplexer (`src/routes/api.$.ts`), which lazily imports handlers from `app/api/*`, boots the 24/7 MT5 worker once per process, and converts client aborts/benign disconnects cleanly to `499`.

### 3.1 Core & Audio APIs (4 Endpoints)

| Endpoint | Methods | Purpose |
| :--- | :---: | :--- |
| `/api/chat` | `POST` | AI Copilot `streamText` (AI SDK v7, 17 tools, `stopWhen: stepCountIs(MAX_TOOL_STEPS)` where `MAX_TOOL_STEPS = 10`) |
| `/api/models` | `GET` | Lists available models for `deepseek` and `lmstudio` |
| `/api/storage` | `GET`, `PUT`, `DELETE` | Client KV sync (`X-Client-ID`) for chat threads and desk preferences |
| `/api/audio/tts` | `GET`, `POST` | Local neural speech synthesis (`kokoro-onnx` EN / `piper-tts` VI); supports `?status=1`, `?warm=1&lang=en|vi`, `X-TTS-Engine`, and `X-TTS-Cache` |

### 3.2 Desk & Playbook APIs (16 Endpoints)

| Endpoint | Methods | Key Params / Body | Purpose |
| :--- | :---: | :--- | :--- |
| `/api/desk/candle-stream` | `GET` | `symbol`, `tf` | Live SSE candle stream (`text/event-stream`), 15s keepalive |
| `/api/desk/series` | `GET` | `symbol`, `timeframe`, `source?` | OHLC series + ATR + MTF Fib Pivots + Pattern S/R |
| `/api/desk/market-schedule` | `GET` | `symbol?`, `tz?`, `locale?` | Market profile, open/closed status, weekly schedule, holidays |
| `/api/desk/smc` | `GET` | `symbol`, `timeframe`, `htfTimeframe?` | Swings, FVG, OB, BOS/CHoCH, OTE, Premium/Discount |
| `/api/desk/smc-quant` | `GET`, `POST` | `symbol`, `timeframe?`, `action?`, `forcePython?` | Rust FFI / TS / Python SMC scan or backtest |
| `/api/desk/price-action-signal` | `GET`, `POST` | `symbol`, `timeframe`, `htf?` / `htfTimeframe?`, `executionModel?`, `accountBalance?`, `riskPercent?` | Closed-bar PA signal + 9-pt scorecard + optional Logistic Gate |
| `/api/desk/price-action-backtest` | `GET`, `POST` | `symbol`, `timeframe`, `htf?` / `htfTimeframe?`, `barsCount?`, `executionModel?`, `initialBalance?`, `riskPercent?` | 6-setup quantitative backtest + equity curve |
| `/api/desk/playbook` | `GET` | `symbol`, `timeframe`, `htf?`, `executionModel?`, `accountBalance?`, `riskPercent?` | Live 8-stage Playbook funnel for `/playbook` |
| `/api/desk/playbook/signals` | `GET`, `POST` | `GET`: filters or `?action=snapshot&id=...`<br>`POST`: `action` (`scan_all` \| `evaluate_live` \| `cancel`) | Tracked signal lifecycle CRUD, batch 5-pair scan, live bar evaluation, and frozen panoramic milestone snapshots (`TP1_HIT`, `TP2_HIT`, `BE_HIT`, `SL_HIT`) |
| `/api/desk/calendar` | `GET` | `scope?`, `currencies?`, `limit?`, `minImpact?`, `bypassCache?` | Economic calendar with stale cache fallback |
| `/api/desk/session` | `GET` | — | Active FX sessions, ICT Killzones, 3 Silver Bullets |
| `/api/desk/correlation` | `GET` | `symbols` | Pearson log-returns correlation matrix |
| `/api/desk/watchlist` | `GET` | `symbols?`, `timeframe?` | Watchlist OHLC summary + day change |
| `/api/desk/cache` | `POST` | — | Clears desk caches (`cacheClearAll()`) |
| `/api/desk/prefs` | `GET`, `PUT`, `POST` | `{ symbols?, dataSource? ('gate'\|'mt5') }` | Read/save watchlist & feed source in SQLite `kv` |
| `/api/desk/interpret` | `POST` | `{ symbol, timeframe, last, smc }` | Generates structured Desk Interpretation card |

### 3.3 MT5 & Quant APIs (8 Endpoints)

| Endpoint | Methods | Key Params / Body | Purpose |
| :--- | :---: | :--- | :--- |
| `/api/mt5/account` | `GET` | — | Live balance, equity, margin, open positions, and closed history |
| `/api/mt5/events` | `GET` | `sinceSeq?` | Live SSE trade event stream (`hello`, `trade`, 20s ping) with cursor replay |
| `/api/mt5/price` | `GET` | `symbol` | Live bid/ask quote from MT5 |
| `/api/mt5/webhook` | `POST` | `{ account, positions, history }` | EA webhook fallback (`MT5_WEBHOOK_SECRET`) |
| `/api/mt5/config` | `GET`, `POST` | `{ mcpEndpoint?, apiKey?, mtMarketDataKey?, leverage?, portKeys?, telegramConfig? }` | Configure MT5 MCP endpoint, per-port keys, leverage, and Telegram alerts |
| `/api/mt5/risk-guard` | `GET`, `POST` | `{ firmId, initialBalance, maxDailyDdPercent, maxTotalDdPercent }` | Prop Firm Reset Guard config and live DD status |
| `/api/mt5/trade-chart` | `GET`, `POST` | `ticket`, `symbol`, `format? ('json'\|'png'\|'svg')`, `language?` | Renders `m30` trade review payload (`json` default) or Sharp PNG / SVG chart |
| `/api/mt5/strategy-fingerprint` | `GET` | `symbol?` | Multi-TF (`m1`–`d1`) historical candle & execution strategy fingerprint |

### 3.4 Telegram Suite APIs (6 Endpoints)

| Endpoint | Methods | Purpose |
| :--- | :---: | :--- |
| `/api/telegram/test` | `POST` | Verify bot token & chat ID |
| `/api/telegram/send-positions` | `POST` | Send formatted open MT5 positions |
| `/api/telegram/send-direct-positions` | `POST` | Send plain-text open MT5 positions |
| `/api/telegram/send-position-charts` | `POST` | Render and send Sharp PNG candlestick chart per open position |
| `/api/telegram/send-account-growth` | `POST` | Send account summary + Sharp PNG equity growth chart |
| `/api/telegram/test-chart` | `POST` | Render and dispatch a test Sharp chart PNG |

### 3.5 Gate.io Finance APIs (4 Endpoints)

| Endpoint | Methods | Key Params / Body | Purpose |
| :--- | :---: | :--- | :--- |
| `/api/gate/account` | `GET` | `refresh? ('0'\|'1')`, `range? ('24h'\|'7d'\|'30d'\|'all')` | Live Gate.io multi-wallet snapshot (NAV, Gate Stocks/ETF, dividends, Simple Earn, Spot/Dust, FX) + 5-min SQLite equity history |
| `/api/gate/config` | `GET`, `POST` | `POST`: `{ apiKey, apiSecret, testConnection? }` | Masked server credential status and LAN-guarded read-only API key verification/save (`data/gate/gate-server-config.json`, mode `0600`) |
| `/api/gate/history` | `GET` | `range? ('24h'\|'7d'\|'30d'\|'all')`, `uid?` | Chronological `gate_equity_snapshots` equity history |
| `/api/gate/telegram-report` | `POST` | `{ config?, targetChatId? }` | Formats and sends Gate.io financial digest via configured Telegram channels |

### 3.6 Propr.xyz Live Gateway APIs (6 Endpoints)

| Endpoint | Methods | Key Params / Body | Purpose |
| :--- | :---: | :--- | :--- |
| `/api/propr/config` | `GET`, `POST` | `POST`: `{ apiKey, builderCode?, env?, testConnection? }` | Masked server credential status and LAN-guarded live API key verification/save (`data/propr/propr-server-config.json`, mode `0600`) |
| `/api/propr/account` | `GET` | `accountId?`, `force? ('0'\|'1')` | Aggregated Propr Live snapshot (Funded + Challenge accounts, daily metrics, positions, open orders, trade history, leverage limits, derived risk buffers) |
| `/api/propr/orders` | `GET`, `POST` | `GET`: `accountId, status?, limit?`<br>`POST`: `{ accountId, asset, side, positionSide, type, quantity, price?, stopLossPrice?, takeProfitPrice? }` | List orders or submit single/bracket orders (`X-API-Key` + `X-Builder-Code`, idempotent ULID `intentId`) |
| `/api/propr/orders/cancel` | `POST` | `{ action: 'cancel' \| 'close_position', accountId, ... }` | Cancel working order (handles HTTP 200/201 & 13053 already-closed) or safely close open position (`reduceOnly: true, closePosition: true`) |
| `/api/propr/margin` | `GET`, `PUT` | `GET`: `accountId, asset`<br>`PUT`: `{ accountId, asset, marginMode, leverage }` | Inspect or update asset margin mode (`cross`/`isolated`) and leverage clamped to `/leverage-limits/effective` |
| `/api/propr/stream` | `GET` | — | Live SSE bridge (`text/event-stream`, 15s keepalive) fanning out server-side `wss://api.propr.xyz/ws` events (`mark.updated`, `order.*`, `position.*`, `trade.created`) without exposing secrets |

---

## 4. Provider Routing, KV-Cache Prefixing & LAN Guard

- **DeepSeek (`deepseek`, default)**: Uses `deepseek-flash` (`DEEPSEEK_MODEL` overrides), thinking ON by default (`DEFAULT_REASONING_EFFORT = "high"`, env override `max`), all 17 tools enabled, `MAX_TOOL_STEPS = 10`.
- **LM Studio (`lmstudio`)**: OpenAI-compatible local server (`http://localhost:1234/v1`); tool calling disabled (`supportsTools = false`).
- **Message Sanitizer (`lib/chat/message-sanitizer.ts`)**: Strips unsupported binary parts and flattens history for text-only local models.
- **KV-Cache Prefix Stabilization (`lib/chat/chat-context-builder.ts`)**: Keeps the static system prompt immutable from byte 0 while injecting dynamic UTC / UTC+7 / MT5 DST timestamps, live prices, and session/calendar snapshots in trailing context.
- **LAN Guard (`lib/auth/api-guard.ts`)**: Non-localhost requests must present `LAN_ACCESS_PIN` or a client-supplied provider API key.

---

**Next → [Dual SQLite Database](./database.md)**
