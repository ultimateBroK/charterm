[Home](../../README.md) / [Docs Index](../README.md) / [← Database](../2-architecture/database.md) / **Workflows & Checks** / [Next: Platform Setup →](./platform-setup.md)

# Operations: Tool Workflows, Health Checks & Anti-Patterns

> [!TIP]
> **TL;DR:** Standard AI tool pipelines (`A–O`) mapped to the **12 unified tools**, live health checks for `charterm_server`, MT5 MCP, Propr.xyz, Gate.io Finance, Telegram, and Neural TTS, the Bun + Cargo verification suite, and hard anti-patterns.

---

## 1. AI & Desk Pipelines (`A–O`)

<details open>
<summary><b>Pipelines A–H: Market Structure, Macro, Correlation &amp; Risk Sizing</b></summary>

```text
Pipeline A: Quick Overview
  market_analyze(symbol="XAUUSD", intent="overview", chartStyle="candle")
    || market_calendar(scope="next_24h")

Pipeline B: Levels & MTF Fib Pivots
  market_analyze(symbol="XAUUSD", intent="strategy", modules=["atr", "pivot_fib", "sr"], chartStyle="candle")

Pipeline C: One-Shot ICT / Silver Bullet
  market_smc(symbol="XAUUSD", mode="full", timeframe="m15", htfTimeframe="h1", calendarScope="next_24h")
  # Equivalent parallel fan-out: market_smc(mode="structure") || market_session || market_calendar

Pipeline D: High-Impact Catalysts
  market_calendar(scope="upcoming_high", currencies=["USD", "EUR"])

Pipeline E / F: Cross-Pair Correlation & Normalized Compare
  market_compare(symbols=["XAUUSD", "EURUSD", "GBPUSD", "USDJPY"], mode="both")
    -> market_analyze / market_smc on leader pair

Pipeline G: Curated Web News + TA
  market_news(partition="all", keyword="Gold") || market_analyze(symbol="XAUUSD")

Pipeline H: Risk Sizing & Position Evaluation
  market_smc(symbol="XAUUSD", mode="structure", timeframe="m15")
    -> account_size(symbol="XAUUSD", entryPrice=3572.19, slPrice=3589.92, riskPercent=0.5)
    -> market_analyze(symbol="XAUUSD", intent="position_eval", position={ type: "sell", entry: 3572.19, sl: 3589.92, tp: 3536.73 })
```

</details>

<details open>
<summary><b>Pipelines I–O: Telegram Charts, ORB Signals, Shadow Audit &amp; Replay</b></summary>

```text
Pipeline I: Telegram Position Charts & Account Growth
  POST /api/telegram/send-position-charts
  POST /api/telegram/send-account-growth

Pipeline J: Live Risk, Analytics, Journal, Propr & Trade Memory
  account_risk() || account_journal(period="this_month", includeJournal=true)
    || propr_account(action="overview")
    -> trade_memory(action="record_setup", symbol="XAUUSD", ...)

Pipeline K: Offline Trading Guides
  Offline HTML manuals live in docs/trading-guide/*.html.

Pipeline L: Concurrent Batch Scan
  market_scan(
    targets=[{symbol: "XAUUSD", timeframe: "m15"}, {symbol: "EURUSD", timeframe: "m15"}],
    minConfluence=65,
    sessionCheck=true
  )

Pipeline M: ORB & Audio Alerts APIs
  GET  /api/desk/orb?symbol=XAUUSD&timeframe=m15
  GET  /api/desk/orb/signals?symbol=XAUUSD

Pipeline N: Shadow Audit (/portfolio?tab=shadow)
  Closed MT5 trades + journal -> lib/desk/behavioral-bias-engine.ts (6 biases)
    -> counterfactual equity & deltaTotalPnl -> inspect in ShadowTradeInspectionDialog

Pipeline O: Vela Bar Replay
  Pick symbol/TF on / -> toggle Replay -> select start bar -> play/step (0.5x–5x, zero lookahead)
```

</details>

---

## 2. Live Ops Health Checks

> [!NOTE]
> On **Windows PowerShell 5.1**, `curl` is an alias for `Invoke-WebRequest`, so use `curl.exe` instead (or run commands in **Git Bash**). For `test:unit`, `test`, `test:all`, and `test:coverage`, see PowerShell `$env:NO_PROXY` equivalents in [Platform Setup](./platform-setup.md#43-install-run--verify-powershell-vs-git-bash).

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
bun run packages:build                        # Build all @auroragl/* and @charterm/* workspaces
bun run start:prod                            # Build SPA + Rust workspace and boot charterm_server
curl -fsS http://localhost:3000/healthz       # Pure-Rust server health check
cargo test --workspace --locked               # Rust workspace suite (7 crates / 40 binaries: 259 pass, 0 fail, 1 ignored)
bun run typecheck                             # tsc --noEmit (0 errors)
bun test                                      # Full Bun suite (2,204 pass, 0 fail across 267 files)
bun run test:unit                             # Pure domain/hook unit tests (lib/, hooks/)
bun run test:ui                               # React SSR, AuroraChart & UI guardrail tests
bun run test:docs                             # Docs parity, links, and <=650 KB asset checks
bun run test:all                              # Combined Bun + Cargo workspace suite
bun run test:forex                            # Forex domain integration gate (alias: test:gate)
bun run test:bun                              # Core Bun unit tests (risk, calendar, interpret, bridge)
```
*Measured 2026-12-23: see `GATES.md` (`0 fail` across Cargo and Bun suites).*

### 2.6 Phase 6 Runtime Benchmarks (2026-12-23, `b9574d2c`)

Measured on 24-core Linux x86_64 against an isolated temporary `data/` directory (`Cargo.toml`, `target/`, and production SQLite files untouched).

**Docker Production Image (`charterm:phase6-check`):**

- Build: `docker build -t charterm:phase6-check .` succeeded in `1m53s` (`ui-builder`: `54.5s`, `rust-builder`: `78.0s`).
- Size: `887 MB` disk usage (`886,780,677 B`), `359 MB` compressed content size (`docker images charterm:phase6-check`).
- Smoke test: `GET /healthz` → HTTP `200` (`{"engine":"charterm_server","ok":true,"uptimeSec":1}`, `x-request-id: req-1`); `GET /readyz` → HTTP `200` (`{"candleDb":true,"mainDb":true,"ok":true,"ready":true,"shuttingDown":false}`); `GET /` → HTTP `200` (`8,721 B`).
- Shutdown: `docker stop charterm-p6` exited cleanly in `0.253s`.
- Image layer note: `RUN mkdir -p ... && chown -R charterm:charterm /app` adds `176 MB` by duplicating files copied without `--chown=charterm:charterm` (`dist/client` `87.5 MB`, `public` `68.4 MB`, `charterm_server` `18.2 MB`, `libonnxruntime.so*` `49.7 MB`, base+apt `40 MB`).

**Release LTO Benchmark (`bun run scripts/bench-release-lto.mts --runs 3`):**

Clean isolated builds under `/tmp/charterm-lto-bench` (`Cargo.toml` unchanged at `lto = false`).

| Metric | `lto = false` (baseline) | `lto = "thin"` | Delta |
| :--- | ---: | ---: | ---: |
| Clean workspace build time | `70.34s` | `81.55s` | `+15.93%` |
| `charterm_server` binary size | `18,382,480 B` | `18,564,456 B` | `+0.99%` |
| `/healthz` p50 (120 probes) | `0.021 ms` | `0.023 ms` | `+5.70%` |
| `/healthz` p99 (120 probes) | `0.166 ms` | `0.135 ms` | `-18.51%` |
| SMC scan (300 × 512 bars, script) | `70,354.0 scans/s` | `45,323.6 scans/s` | `-35.58%` |

- SMC cross-check (3 warmed rounds × 10,000 iterations, `~143–161 ms`/round): median `69,812 scans/s` (`lto = false`) vs `67,621 scans/s` (`lto = "thin"`, `-3.1%`), confirming the script's 300-iteration dip was short-run noise.
- Decision: **Keep `lto = false`** in `Cargo.toml`, since `lto = "thin"` regresses build time (`+15.93%`) and slightly grows the binary (`+0.99%`) without improving throughput.

**`/healthz` Latency Profile & `SIGTERM` Shutdown (`charterm_server` release, `lto = false`):**

20 warmup requests followed by 1,000 sequential probes per connection mode on an ephemeral loopback port (`CHARTERM_ACCESS_LOG=1`).

| Mode | Reused Sockets | Min | p50 | p95 | p99 | Max | Mean | Throughput |
| :--- | :---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `keep-alive` | `1,000/1,000` | `0.018 ms` | `0.037 ms` | `0.504 ms` | `1.313 ms` | `4.386 ms` | `0.124 ms` | `6,315.5 req/s` (`158.34 ms`) |
| `connection: close` | `0/1,000` | `0.066 ms` | `0.115 ms` | `0.913 ms` | `2.048 ms` | `8.620 ms` | `0.259 ms` | `3,356.5 req/s` (`297.93 ms`) |

- Server-side timing & `x-request-id`: caller-supplied `x-request-id` echoes verbatim (`probe-healthz-echo-1`); omitted IDs increment monotonically (`req-22`–`req-2021`). All `2,023 / 2,023` requests (`100%`, `0` 5xx) completed in the `charterm_http_request_duration_ms_bucket{le="5"}` bucket; `/api/system/health` reports `p50Ms = p95Ms = p99Ms = 5` because `5 ms` is the smallest finite bucket bound in `crates/charterm_server/src/http/metrics.rs`.
- Access log: `200 OK` `/healthz` lines are intentionally suppressed (`0` emitted); `/metrics` and `/api/system/health` logged `"durationMs":0` (sub-millisecond handler time).
- `SIGTERM` graceful shutdown: idle exit `0` in `10.99 ms`; with active `/api/mt5/events` SSE stream (`event: hello` received) exit `0` in `2.26 ms` (both printed `graceful shutdown complete`, empty stderr).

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
| Calling `market_analyze` to scan FVG/OB arrays | Call `market_smc` (`mode="structure"` or `"full"`). |
| Checking Silver Bullet without `m15` candles | Use `market_session` (defaults to `m15`). |
| Hardcoding UTC offsets for ICT Killzones | Always compute in `America/New_York` (DST-aware). |
| Citing prices or events absent from tool results | Ground every figure on live tool output. |
| Calling the same read tool repeatedly in one turn | Chain distinct tools cleanly within `MAX_TOOL_STEPS = 8`. |
| Entering straight into Tier-1 red news | Warn to stand aside around the release window. |

**Runtime Guardrails:**
- **AI Tool Steps**: `MAX_TOOL_STEPS = 8` (`lib/ai/prompts/constants.ts`).
- **Gate REST Rate Limit**: `TokenBucketLimiter` capped at `<= 2 req/s`.
- **Economic Calendar Cache**: 30-minute TTL with stale cache fallback.
- **Production Server Idle Timeout**: `charterm_server` handles persistent SSE streams directly via Axum/Tokio.

## Gate Demo Trading

Choose **Demo Trading** in Terminal or open `/demo`. The same chart, cockpit, mobile drawer and bottom dock use a separate USD demo account. Use the Order tab to place orders and reset the account. Defaults are $10,000 and the selected contract's leverage. Use the chart picker or command palette to search Gate's CFD catalog across metals, forex, indices, commodities, stocks and crypto. Alternate leverage symbols are distinct instruments. Orders for multiple symbols share equity and free margin. Change leverage on an instrument with no open trades or pending orders. Use Market, Limit or Stop with optional TP/SL in price or points. Edit trigger prices and protection in Orders and adjust TP/SL on open positions.

- Rust owns the ledger in SQLite. The browser stores only the random account identifier. Clearing browser storage or using another origin gives you a different account. Old browser-only demo balances and positions are not imported. The server uses the revision on each command to reject stale submissions.
- With the server running, a worker polls Gate TradFi tickers about once per second during trading, even without clients. Open positions and pending orders resubscribe after restart. Closed markets and quotes older than five seconds block fills. A missing or zero tick timestamp falls back to the exchange response time. A move between samples or during downtime cannot be reconstructed. Buy orders trigger on Ask, sells on Bid. Limits and stops use the first eligible quote with sufficient free margin. SL and TP settle at the observed exit price, including gaps.
- [Gate CFD API](https://www.gate.com/docs/developers/apiv4/en/cfd/) contract details refresh through the configured read-only Gate connection. USD specifications refresh about every 15 minutes, non-USD specifications about every 30 seconds. Ticker exchange rates take precedence when available. The simulator retains the last successful rules. Without a read-only connection or cached details, only XAUUSD, EURUSD, GBPUSD and AUDUSD have a built-in baseline from 2026-12-27. Verify the timestamp on the ticket. Demo never calls a broker order API.
- [CFD fees and swap](https://www.gate.com/help/tradfi/cfd/47533/cfd-contract-fee-calculation) use the standard commission model. Debit the detail response's commission once per lot at opening. Stock CFDs have a $0.20 minimum per opening order. Convert a tick to USD with contract size, price precision and settlement FX. For point swaps multiply that value by lots, the signed rate and the day multiplier. Percentage swaps use notional at the opposite quote times the signed annual percentage divided by 36000 per day. Round each settlement to the nearest cent, halves away from zero. Use midnight in the reported trading time zone, apply daily rollovers when there is no triple day, otherwise skip weekends and triple the specified trading day. A missed rollover uses the latest available rates.
- [Liquidation](https://www.gate.com/help/tradfi/cfd/47532/what-is-liquidation-margin-liquidation) cancels pending orders at equity ≤ 50% of used margin, then closes the largest floating loss first until above the threshold. Sum margin across symbols. Model each as average entry notional of unmatched lots plus the reported hedged percentage of matched lots, divided by leverage. Fill timing, liquidity, actual hedged margin, broker rounding, special holiday cutoffs and account-specific fee modes may differ.
- To preview in isolation run `bun run build` then `cargo run -p charterm_server --locked --example demo_preview` and open `http://127.0.0.1:4188/demo`. This preview has its own ledger under `data/demo-preview` and no live execution routes.

---

**Next → [Platform Setup (Linux, macOS & Windows)](./platform-setup.md)**
