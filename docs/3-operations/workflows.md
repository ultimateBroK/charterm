[Home](../../README.md) · [Docs Index](../README.md) · [← Database](../2-architecture/database.md) · **Workflows & Checks** · [Next: Brand & Packaging →](./branding-packaging.md)

# Operations: Tool Workflows, Health Checks & Anti-Patterns

> [!TIP]
> **TL;DR:** Standard AI tool pipelines (`A–O`), live health checks for MT5 MCP, Gate.io Finance, Telegram, and Neural TTS, the automated verification suite (`1,806 tests`), and hard anti-patterns.

---

## 1. AI & Desk Pipelines (`A–O`)

<details open>
<summary><b>Pipelines A–H: Market Structure, Macro, Correlation &amp; Risk Sizing</b></summary>

```text
Pipeline A — Quick Overview
  analyze_forex(intent="overview", chartStyle="candle")
    || economic_calendar(scope="next_24h")

Pipeline B — Levels & MTF Fib Pivots
  analyze_forex(intent="strategy", modules=["atr", "pivot_fib", "sr"], chartStyle="candle")

Pipeline C — One-Shot ICT / Silver Bullet
  forex_full(symbol, timeframe="m15", htfTimeframe="h1", calendarScope="next_24h")
  # Equivalent parallel fan-out: forex_smc || forex_session || economic_calendar

Pipeline D — High-Impact Catalysts
  economic_calendar(scope="upcoming_high", currencies=["USD", "EUR"])

Pipeline E / F — Cross-Pair Correlation & Normalized Compare
  forex_correlation(symbols=["XAUUSD", "EURUSD", "GBPUSD", "USDJPY"])
    -> compare_forex(symbols=["EURUSD", "GBPUSD"])
    -> analyze_forex / forex_smc on leader pair

Pipeline G — Curated Web News + TA
  forex_web_analysis(partition="all", keyword="Gold") || analyze_forex(symbol="XAUUSD")

Pipeline H — Risk Sizing & Plan Evaluation
  forex_smc(symbol="XAUUSD", timeframe="m15")
    -> calculate_position_size(symbol="XAUUSD", entryPrice=3572.19, slPrice=3589.92, riskPercent=0.5)
    -> evaluate_plan(symbol="XAUUSD", type="sell", entryPrice=3572.19, sl=3589.92, tp=3536.73, timeframe="m15")
```

</details>

<details open>
<summary><b>Pipelines I–O: Telegram Charts, Playbook Signals, Shadow Audit &amp; Replay</b></summary>

```text
Pipeline I — Telegram Position Charts & Account Growth
  POST /api/telegram/send-position-charts
  POST /api/telegram/send-account-growth

Pipeline J — Live Risk, Analytics, Journal & Trade Memory
  get_risk_exposure() || get_trade_analytics(period="this_month")
    -> export_trade_journal(period="this_week")
    -> trade_memory(action="record_setup", symbol="XAUUSD", ...)

Pipeline K — Offline Playbooks & Live /playbook
  Offline HTML manuals live in docs/trading-guide/*.html.
  Live 8-stage funnel runs at /playbook via GET /api/desk/playbook.

Pipeline L — Concurrent Batch Scan (PtcRunner)
  batch_scan_workflow(
    targets=[{symbol: "XAUUSD", timeframe: "m15"}, {symbol: "EURUSD", timeframe: "m15"}],
    minConfluence=65,
    sessionCheck=true
  )

Pipeline M — Playbook Signals, Audio Alerts & Backtest APIs
  GET  /api/desk/playbook?symbol=XAUUSD&timeframe=m15&htf=h4&executionModel=limit_ce
  GET  /api/desk/playbook/signals?symbol=ALL&source=live
  POST /api/desk/playbook/signals   # { action: "scan_all" | "evaluate_live" | "cancel" }
  GET  /api/desk/price-action-signal?symbol=XAUUSD&timeframe=m15
  GET  /api/desk/price-action-backtest?symbol=XAUUSD&timeframe=m15

Pipeline N — Shadow Audit (/portfolio?tab=shadow)
  Closed MT5 trades + journal -> lib/desk/behavioral-bias-engine.ts (6 biases)
    -> counterfactual equity & deltaTotalPnl -> inspect in ShadowTradeInspectionDialog

Pipeline O — Vela Bar Replay
  Pick symbol/TF on / -> toggle Replay -> select start bar -> play/step (0.5x–5x, zero lookahead)
```

</details>

---

## 2. Live Ops Health Checks

### 2.1 MT5 Native MCP & Live SSE (`22345–22350`)

```bash
curl http://localhost:3000/api/mt5/account
curl "http://localhost:3000/api/mt5/price?symbol=XAUUSD"
curl "http://localhost:3000/api/mt5/strategy-fingerprint?symbol=XAUUSD"
curl -N http://localhost:3000/api/mt5/events   # Expect `event: hello` SSE handshake
```

### 2.2 Telegram Suite (6 Endpoints)

```bash
curl -X POST http://localhost:3000/api/telegram/test
curl -X POST http://localhost:3000/api/telegram/test-chart
curl -X POST http://localhost:3000/api/telegram/send-account-growth
```

### 2.3 Local Neural TTS (`/api/audio/tts`)

```bash
curl "http://localhost:3000/api/audio/tts?status=1"
curl "http://localhost:3000/api/audio/tts?warm=1&lang=en"
```

### 2.4 Gate.io Finance (`/api/gate/*`)

```bash
curl http://localhost:3000/api/gate/config
curl "http://localhost:3000/api/gate/account?range=7d"
curl "http://localhost:3000/api/gate/history?range=7d"
curl -X POST http://localhost:3000/api/gate/telegram-report
```

### 2.5 Verification Suite

```bash
bun run typecheck                             # tsc --noEmit (0 errors)
bun test                                      # Full suite (1,806 tests across 204 files)
bun test scripts/verify-docs.test.ts          # Docs parity, links, and <=650 KB asset checks
bun test scripts/verify-playbook-docs.test.ts # Playbook math & HTML/MD parity checks
bun run test:forex                            # Forex domain integration gate (alias: test:gate)
bun run test:bun                              # Core Bun unit tests (risk, calendar, interpret, bridge)
```

---

## 3. Standard Top-Down Response Format

1. **`[H1]` HTF Context**: Bias (`Bullish`/`Bearish`/`Ranging`), key swings, HTF FVG/OB, Draw on Liquidity (`BSL`/`SSL`).
2. **`[M15]` MTF Setup**: Internal structure, POI zones, active Killzone / Silver Bullet state.
3. **`[M5]` LTF Execution**: Trigger (`CHoCH`/`MSS` + displacement), Entry, SL, TP, `R:R >= 2.0:1`, exact lot size.
4. **News & Disclaimer**: Upcoming High-Impact calendar window + research-only notice.

---

## 4. Anti-Patterns & Runtime Limits

| Avoid | Do Instead |
| :--- | :--- |
| Calling `analyze_forex` to scan FVG/OB arrays | Call `forex_smc` or `forex_full`. |
| Checking Silver Bullet without `m15` candles | Use `forex_session` (defaults to `m15`). |
| Hardcoding UTC offsets for ICT Killzones | Always compute in `America/New_York` (DST-aware). |
| Citing prices or events absent from tool results | Ground every figure on tool output (`GroundingGate`). |
| Calling `show_plan` repeatedly in one turn | Call `show_plan` once at the start of a multi-step chain. |
| Entering straight into Tier-1 red news | Warn to stand aside around the release window. |

**Runtime Guardrails:**
- **AI Tool Steps**: `MAX_TOOL_STEPS = 10` (`lib/ai/prompts/constants.ts`).
- **Gate REST Rate Limit**: `TokenBucketLimiter` capped at `<= 2 req/s`.
- **Economic Calendar Cache**: 30-minute TTL with stale cache fallback.
- **Production Server Idle Timeout**: `idleTimeout: 255` seconds (`scripts/prod-server.ts`).

---

**Next → [Brand, Packaging, Pixi & Docker](./branding-packaging.md)**
