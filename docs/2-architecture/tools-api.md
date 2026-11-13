# Architecture: 17 AI Tools & 31 REST APIs

Exact contracts for AI tools (`lib/tools/`), workflow orchestration (`lib/ai/`), and HTTP routes (`app/api/`).

---

## 1. 17 AI Tools (`lib/ai/prompts/constants.ts`, `lib/tools/*.ts`)

| # | Tool | Purpose | Output UI |
|---:|:---|:---|:---|
| 1 | `analyze_forex` | OHLC candles, ATR14, Fib Pivots, Pattern S/R, optional position check | Candle + Snapshot + Levels |
| 2 | `compare_forex` | Base-100 normalized comparison (2–4 symbols, timestamp intersection) | Normalized Chart |
| 3 | `economic_calendar` | Forex Factory / FXEmpire events (`week`, `today`, `tomorrow`, `next_24h`, `upcoming_high`) | Calendar Panel |
| 4 | `forex_session` | FX sessions, 5 ICT Killzones, 3 Silver Bullet windows (default `m15`) | Session Panel |
| 5 | `forex_smc` | Swings, FVG, OB, BOS/CHoCH, Liquidity, PD + OTE | SMC Panel |
| 6 | `forex_full` | Parallel one-shot: `SMC` + `Session` + `Calendar` | Full ICT Panel |
| 7 | `forex_correlation` | Pearson log-returns matrix (2–6 symbols) | Correlation Matrix |
| 8 | `forex_interpret` | Desk Score (0–100), regime, family alignment (AI + deterministic fallback) | Interpretation Card |
| 9 | `forex_web_analysis` | Scrape 20 news feeds (`analysis`: 13 portals, `hot_news`: 7 feeds) | News Card |
| 10 | `show_plan` | Render step-by-step plan card before multi-step tool chains | Plan Card |
| 11 | `evaluate_plan` | Check `{ symbol, type: 'buy'|'sell', entryPrice, tp?, sl?, entryTime?, timeframe? }` | Plan Evaluator Card |
| 12 | `calculate_position_size` | Exact lot size from `{ symbol, entryPrice, slPrice, riskPercent?, riskAmountUsd?, accountBalance? }` | Position Size Card |
| 13 | `get_risk_exposure` | Total lots, margin level, floating DD (`{ symbolFilter? }`) | Risk Exposure Card |
| 14 | `get_trade_analytics` | Win rate, profit factor, realized R:R (`{ period, symbolFilter? }`) | Analytics Card |
| 15 | `export_trade_journal` | Markdown trade journal (`{ period, title? }`) | Journal Card |
| 16 | `trade_memory` | SQLite trade memory (`action: 'lookup'|'pattern_probabilities'|'asset_profile'|'record_setup'|'evaluate'`) | Trade Memory Card |
| 17 | `batch_scan_workflow` | Concurrent scan of 1–10 `{ symbol, timeframe }` via `PtcRunner` | Scanner Panel |

### 1.1 Key Input Schemas (Verified)
- `analyze_forex`: `{ symbol, timeframe?, fromDate?, toDate?, lookbackDays?, chartStyle? ('candle'|'close'|'range'), intent? ('overview'|'strategy'|'levels'|'compare_context'), modules? (['atr','pivot_fib','sr','session']), position? }`
- `show_plan`: `{ id?, title, description?, steps: [{ id, title, description?, status?, tool? }] }`
- `evaluate_plan`: `{ symbol, type: 'buy'|'sell', entryPrice, tp?, sl?, entryTime?, timeframe? }`
- `calculate_position_size`: `{ symbol, entryPrice, slPrice, riskPercent? (default 0.5), riskAmountUsd?, accountBalance? }`
- `get_risk_exposure`: `{ symbolFilter? }`
- `get_trade_analytics`: `{ period: 'today'|'this_week'|'this_month'|'all', symbolFilter? }`
- `export_trade_journal`: `{ period: 'today'|'this_week'|'this_month'|'all', title? }`
- `trade_memory`: `{ action: 'lookup'|'pattern_probabilities'|'asset_profile'|'record_setup'|'evaluate', symbol, timeframe?, direction?, entryPrice?, stopLoss?, takeProfit?, pattern?, setupReason?, session? }`
- `batch_scan_workflow`: `{ targets: 1..10 { symbol, timeframe? }, minConfluence? (0–100, default 60), sessionCheck? (default true) }`

### 1.2 AI Workflow Subsystems (`lib/ai/`)
- **`PtcRunner` (`lib/ai/workflow/ptc-runner.ts`)**: Plan-Then-Commit concurrent workflow runner (used by `batch_scan_workflow`).
- **`TaskDag` (`lib/ai/swarm/task-dag.ts`)**: DAG dependency scheduler for parallel execution.
- **`GroundingGate` (`lib/ai/grounding-gate.ts`)**: Validates numbers/dates/facts against tool outputs to block hallucinations.
- **`SwarmCommittee` (`lib/ai/prompts/swarm-committee.ts`)**: Multi-persona review when `deskMode === "swarm"`.

---

## 2. 31 REST APIs (`src/routes/api.$.ts` -> `app/api/`)

### 2.1 Desk APIs (`app/api/desk/*` — 15 Endpoints)

| Endpoint | Methods | Params / Body | Purpose |
|:---|:---:|:---|:---|
| `/api/desk/candle-stream` | `GET` | `symbol`, `tf` | Live SSE candle stream (`text/event-stream`), 15s keepalive |
| `/api/desk/series` | `GET` | `symbol`, `timeframe`, `source?` | OHLC series + ATR + Fib Pivots + Pattern S/R |
| `/api/desk/market-schedule` | `GET` | `symbol?`, `tz?`, `locale?` | Market profile, open/closed status, weekly schedule, holidays |
| `/api/desk/smc` | `GET` | `symbol`, `timeframe`, `htfTimeframe?` | Swings, FVG, OB, BOS/CHoCH, OTE, PD |
| `/api/desk/smc-quant` | `GET`, `POST` | `symbol`, `timeframe?`, `action?`, `forcePython?` | Rust FFI / TS / Python SMC scan or backtest |
| `/api/desk/price-action-signal` | `GET`, `POST` | `symbol`, `timeframe`, `htf?`, `executionModel?`, `accountBalance?`, `riskPercent?` | Closed-bar PA signal + 9-pt scorecard + optional Logistic Gate |
| `/api/desk/price-action-backtest` | `GET`, `POST` | `symbol`, `timeframe`, `htf?`, `barsCount?`, `executionModel?`, `initialBalance?`, `riskPercent?` | 6-setup quantitative backtest + equity curve |
| `/api/desk/playbook` | `GET` | `symbol`, `timeframe`, `htf?`, `executionModel?`, `accountBalance?`, `riskPercent?` | Live 8-stage Playbook funnel for `/model-lab` |
| `/api/desk/calendar` | `GET` | `scope?`, `currencies?`, `limit?`, `minImpact?`, `bypassCache?` | Economic calendar + `stale` cache fallback |
| `/api/desk/session` | `GET` | — | Active FX sessions, ICT Killzones, Silver Bullets |
| `/api/desk/correlation` | `GET` | `symbols` | Pearson log-returns correlation matrix |
| `/api/desk/watchlist` | `GET` | `symbols?`, `timeframe?` | Watchlist OHLC summary + day change |
| `/api/desk/cache` | `GET`, `POST` | action/key | Inspect or clear desk cache |
| `/api/desk/prefs` | `GET`, `PUT`, `POST` | `{ symbols?, dataSource? ('gate'|'mt5') }` | Read/save watchlist & data source in SQLite `kv` |
| `/api/desk/interpret` | `POST` | `{ series, smc }` | Generate Educational Signal Card |

### 2.2 MT5 APIs (`app/api/mt5/*` — 6 Endpoints)

| Endpoint | Methods | Payload / Query | Purpose |
|:---|:---:|:---|:---|
| `/api/mt5/config` | `GET`, `POST` | `{ endpoint, apiKey, enabled, candidatePorts, mtMarketDataKey }` | Configure MT5 MCP ports (22345–22350) |
| `/api/mt5/risk-guard` | `GET`, `POST` | `{ firmId, initialBalance, maxDailyDdPercent, maxTotalDdPercent }` | Prop Firm Reset Guard config & status |
| `/api/mt5/account` | `GET` | — | Live balance, equity, margin, open positions, history |
| `/api/mt5/price` | `GET` | `symbol` | Live bid/ask from MT5 |
| `/api/mt5/webhook` | `POST` | `{ account, positions, history }` | EA webhook fallback |
| `/api/mt5/trade-chart` | `GET`, `POST` | `ticket`, `symbol`, `tf`, `format?` | Render PNG/SVG trade review chart (Sharp) |

### 2.3 Telegram APIs (`app/api/telegram/*` — 7 Endpoints)

| Endpoint | Methods | Purpose |
|:---|:---:|:---|
| `/api/telegram/test` | `POST` | Test bot token & chat ID |
| `/api/telegram/dispatch-signal` | `POST` | Send HTML signal card |
| `/api/telegram/send-positions` | `POST` | Send open positions |
| `/api/telegram/send-direct-positions` | `POST` | Send plain-text open positions |
| `/api/telegram/send-position-charts` | `POST` | Send Sharp PNG chart per open position |
| `/api/telegram/send-account-growth` | `POST` | Send account summary + Sharp equity chart |
| `/api/telegram/test-chart` | `POST` | Render & send test chart |

### 2.4 Core APIs (3 Endpoints)

| Endpoint | Methods | Purpose |
|:---|:---:|:---|
| `/api/chat` | `POST` | AI Copilot `streamText` (AI SDK v7, 17 tools, `MAX_TOOL_STEPS = 10`, `maxDuration = 90s`? check route) |
| `/api/models` | `GET` | List models for `deepseek` and `lmstudio` |
| `/api/storage` | `GET`, `PUT`, `DELETE` | Client KV sync (`X-Client-ID`) for chat threads & settings |

---

## 3. Provider Routing & Prompt Rules (`app/api/chat/route.ts`, `lib/ai/`)

- **`deepseek` (default)**: Uses `deepseek-flash` by default (`DEEPSEEK_MODEL` overrides). Thinking ON by default (`DEFAULT_REASONING_EFFORT = "high"`, env `DEEPSEEK_REASONING_EFFORT` overrides e.g. `max`). All 17 tools active, `MAX_TOOL_STEPS = 10`.
- **`lmstudio`**: OpenAI-compatible local endpoint (`http://localhost:1234/v1`). Tool calling disabled (`supportsTools = false`).
- **Message Sanitizer (`lib/chat/message-sanitizer.ts`)**: Strips unsupported binary parts and flattens history for text-only providers.
- **KV-Cache Prefix Stabilization (`lib/chat/chat-context-builder.ts`)**: Static system prompt stays frozen at byte 0; dynamic UTC / UTC+7 / MT5 DST time (`UTC+2` DST vs `UTC+3` non-DST) + live prices + session/news inject in trailing context.
- **LAN Guard (`lib/auth/api-guard.ts`)**: Non-localhost requests require `LAN_ACCESS_PIN` or client-supplied API key.
