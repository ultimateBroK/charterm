# Operations: Tool Workflows, Checks & Anti-Patterns

Tool pipelines (`A–O`), MT5/Telegram verification, test commands, and rules.

---

## 1. Tool Pipelines (`A–O`)

### Pipeline A — Quick Overview
```text
analyze_forex(intent="overview", chartStyle="candle")
  || economic_calendar(scope="next_24h")
```

### Pipeline B — Levels & Fib Pivots
```text
analyze_forex(intent="strategy", modules=["atr", "pivot_fib", "sr"], chartStyle="candle")
```

### Pipeline C — One-Shot ICT / Silver Bullet
```text
forex_full(symbol, timeframe="m15", htfTimeframe="h1", calendarScope="next_24h")
# Or parallel:
forex_smc || forex_session || economic_calendar
```

### Pipeline D — High-Impact News
```text
economic_calendar(scope="upcoming_high", currencies=["USD", "EUR"])
```

### Pipeline E / F — Correlation & Compare
```text
forex_correlation(symbols=["XAUUSD", "EURUSD", "GBPUSD", "USDJPY"])
  -> compare_forex(symbols=["EURUSD", "GBPUSD"])
  -> analyze_forex / forex_smc on leader pair
```

### Pipeline G — Web News + TA
```text
forex_web_analysis(partition="all", keyword="Gold") || analyze_forex(symbol="XAUUSD")
```

### Pipeline H — Risk Sizing & Plan Check
```text
forex_smc(symbol="XAUUSD", timeframe="m15")
  -> calculate_position_size(symbol="XAUUSD", entryPrice=2650, slPrice=2642, riskPercent=0.5)
  -> evaluate_plan(symbol="XAUUSD", type="buy", entryPrice=2650, sl=2642, tp=2670, timeframe="m15")
```

### Pipeline I — Telegram Signal Dispatch
```text
forex_full(symbol="XAUUSD", timeframe="m15")
  -> evaluate_plan(...)
  -> POST /api/telegram/dispatch-signal
```

### Pipeline J — Analytics, Journal & Memory
```text
get_risk_exposure() || get_trade_analytics(period="this_month")
  -> export_trade_journal(period="this_week")
  -> trade_memory(action="record_setup", symbol="XAUUSD", ...)
```

### Pipeline K — Playbooks (`docs/trading-guide/` & `/model-lab`)
Offline HTML playbooks live in `docs/trading-guide/*.html`. Live 8-stage funnel runs at `/model-lab` via `GET /api/desk/playbook`.

### Pipeline L — Batch Scan (`batch_scan_workflow` + `PtcRunner`)
```text
batch_scan_workflow(
  targets=[{symbol: "XAUUSD", timeframe: "m15"}, {symbol: "EURUSD", timeframe: "m15"}],
  minConfluence=65,
  sessionCheck=true
)
```

### Pipeline M — Price Action Playbook & Signal API
```text
GET /api/desk/playbook?symbol=XAUUSD&timeframe=m15&htf=h4&executionModel=limit_ce
GET /api/desk/price-action-signal?symbol=XAUUSD&timeframe=m15
GET /api/desk/price-action-backtest?symbol=XAUUSD&timeframe=m15
```

### Pipeline N — Shadow Audit (`/portfolio?tab=shadow`)
Closed MT5 trades + journal -> `lib/desk/behavioral-bias-engine.ts` (6 biases) -> counterfactual equity & `deltaTotalPnl` -> inspect in `ShadowTradeInspectionDialog`.

### Pipeline O — Vela Bar Replay
Pick symbol/TF -> open Replay -> pick start bar -> step/play (`0.5x`–`5x`) with zero lookahead.

---

## 2. Ops Checks

### 2.1 MT5 Native MCP (Ports 22345–22350)
```bash
curl http://localhost:3000/api/mt5/account
curl "http://localhost:3000/api/mt5/price?symbol=XAUUSD"
```
Check `/portfolio` status badge shows Connected.

### 2.2 Telegram Suite
```bash
curl -X POST http://localhost:3000/api/telegram/test
curl -X POST http://localhost:3000/api/telegram/test-chart
curl -X POST http://localhost:3000/api/telegram/send-account-growth
```

### 2.3 Verification Suite
```bash
bun run typecheck    # tsc --noEmit
bun test             # Full suite (1386 tests across 153 files)
bun run test:forex   # Forex domain suite (alias: test:gate)
bun run test:bun     # Bun unit tests
```

---

## 3. Standard Top-Down Response Format

1. **`[H1]` HTF Context**: Bias (`Bullish`/`Bearish`/`Ranging`), swings, major S/R, HTF FVG/OB, DOL (`BSL`/`SSL`).
2. **`[M15]` MTF Setup**: Internal structure, POI zones, Killzone / Silver Bullet state.
3. **`[M5]` LTF Execution**: Trigger (`CHoCH`/`MSS` + displacement), Entry, SL, TP, R:R >= 2.0, lot size.
4. **News & Disclaimer**: Upcoming High Impact window + research-only notice.

---

## 4. Anti-Patterns

| Bad | Fix |
|:---|:---|
| Calling `analyze_forex` for FVG/OB | Use `forex_smc` or `forex_full`. |
| Checking Silver Bullet without `m15` | Use `forex_session` (default `m15`). |
| Hardcoding UTC for Killzones | Compute in `America/New_York` (DST-aware). |
| Inventing prices/news not in tool output | Cite only verified tool outputs (`GroundingGate`). |
| Calling `show_plan` multiple times per turn | Call `show_plan` once at start of complex chain. |
| Trading into High Impact red news | Warn to stand aside around news window. |

---

## 5. Runtime Limits

- **AI Steps**: `MAX_TOOL_STEPS = 10`.
- **Gate REST**: `TokenBucketLimiter` capped at `<= 2 req/s`.
- **Calendar Cache**: 30 min TTL + stale cache fallback.
