[Home](../../README.md) · [Docs Index](../README.md) · [← Tools & APIs](./tools-api.md) · **Database** · [Next: Workflows →](../3-operations/workflows.md)

# Architecture: Dual SQLite Database

> [!TIP]
> **TL;DR:** Charterm isolates high-frequency OHLC candle writes (`data/market-history.sqlite`) from application state, AI memory, and no-repaint signal tracking (`data/charterm.sqlite`). `charterm_server` accesses both via bundled `rusqlite` in WAL mode with `prepare_cached` and a 300s periodic checkpoint, executing `drizzle/*.sql` migrations at startup.

---

## 1. Dual SQLite Topology

```mermaid
flowchart LR
    subgraph MainDB["1. Main App DB — data/charterm.sqlite (WAL · 8 Tables)"]
        KV["kv<br/>Watchlist · Prefs · Threads · MT5 Snapshot"]
        MEM["trade_memories<br/>AI Setups · Pattern Probs · Lessons"]
        SIG["trading_signals (57 cols)<br/>5-Col No-Repaint Unique Index · Execution Link · Milestone Snapshots"]
        EVT["signal_state_events (8 cols)<br/>Append-Only Lifecycle & Execution Audit Log"]
        GATE["gate_equity_snapshots (13 cols)<br/>5-Min Buckets · Multi-Wallet NAV"]
        ORB["orb_fvg_signals (31 cols)<br/>NY ORB(30m) + FVG Lifecycle"]
        AUD["execution_audit_log (15 cols)<br/>Append-Only Order & Safety Rail Audit Log"]
        IDEM["execution_idempotency_keys (6 cols)<br/>24h SHA-256 Order Replay Guard"]
    end

    subgraph CandleDB["2. Dedicated Candle DB — data/market-history.sqlite (WAL)"]
        OHLC["historical_candles<br/>PK (symbol, timeframe, timestamp)<br/>Index idx_candles_range<br/>Auto :memory: in tests"]
    end

    APP["charterm_server (rusqlite WAL + prepare_cached)"] --> MainDB
    FEED["MarketFeedHub + SSE Stream + Sanitizer"] --> CandleDB
```

---

## 2. Main App Schema (`drizzle/*.sql`, `crates/charterm_server/src/db/main_db.rs`)

### 2.1 `kv`
- Columns: `key` (`TEXT PRIMARY KEY`), `value` (`TEXT NOT NULL`), `updated_at` (`TEXT NOT NULL`).
- Index: case-insensitive `idx_kv_key_nocase`.

### 2.2 `trade_memories`
- Columns: `id` (`TEXT PRIMARY KEY`), `symbol`, `timeframe`, `direction` (`BUY` | `SELL`), `entry_price`, `stop_loss`, `take_profit`, `status` (`PENDING` | `TP_HIT` | `SL_HIT` | `CANCELLED` | `EXPIRED`), `pnl_pips`, `pnl_rr`, `session`, `pattern`, `setup_reason`, `outcome_reason`, `lesson`, `created_at`, `evaluated_at`.

### 2.3 `trading_signals` (57 Columns + Execution Link & Frozen Milestone Snapshots)

Migration `0012_verified_exit` adds `execution_account_key` and `broker_realized_pnl`. The evaluator reconciles verified entries with matching account snapshots. MT5 uses profit plus swap and commission. Propr uses the closed position’s reported realized P&L for a single attributable entry. Legacy links require re-verification to bind an account. Unresolved and merged positions are excluded from live win rate. Candle outcomes remain separate.

```mermaid
stateDiagram-v2
    [*] --> PENDING: Closed-bar Grade A signal anchored
    PENDING --> ACTIVE: Entry zone filled (entry_filled_at)
    PENDING --> INVALIDATED: Structure invalidated before fill
    PENDING --> CHASED: Price ran past entry without fill
    PENDING --> EXPIRED: bars_elapsed >= max_pending_bars
    PENDING --> CANCELLED: User cancelled
    ACTIVE --> TP1_HIT: TP1 reached -> active_stop_loss moves to BE
    ACTIVE --> SL_HIT: Stop loss hit (snapshot_json captured)
    TP1_HIT --> TP2_HIT: Full target hit (snapshot_json captured)
    TP1_HIT --> BE_HIT: Reversed to breakeven stop (snapshot_json captured)
```

- **Identity & Setup**: `id` (`sig_<timestamp>_<rand>`), `symbol`, `timeframe`, `htf_timeframe` (default `h4`), `stance` (`buy` | `sell`), `setup` (6 setup IDs), `setup_name_vi`, `setup_name_en`, `execution_model` (`confirmation` | `retest` | `limit_ce`), `confirmed_bar_time` (closed-bar epoch ms).
- **Risk & Levels**: `entry_price`, `entry_min`, `entry_max`, `stop_loss`, `active_stop_loss` (moves to `entry_price` after `TP1_HIT`), `take_profit_1`, `take_profit_2`, `rr_ratio`, `lot_size`, `risk_usd`, `risk_percent`, `account_balance` (default `10000`).
- **Scoring & Routing**: `score_total`, `score_grade` (`A` | `B` | `C`), `scorecard_json` (9-criterion breakdown), `source` (`live` ranking winner | `shadow` Grade A alternate tracked for stats only), `signal_source` (candle feed origin, e.g. `mt5` | `gate`).
- **Execution Link & Separation**: `execution_source` (`mt5` | `propr` | `shadow`), `execution_venue_order_id` (unique venue order identifier when linked), `simulated_fill_price` (candle-simulated shadow fill), `actual_fill_price` (real broker/venue fill), `slippage_points` (direction-signed live fill vs planned entry), `source_divergence_bps` (feed price divergence at evaluation).
- **Lifecycle & Telemetry**: `status` (`PENDING`, `ACTIVE`, `TP1_HIT`, `TP2_HIT`, `BE_HIT`, `SL_HIT`, `INVALIDATED`, `CHASED`, `EXPIRED`, `CANCELLED`), `entry_filled_at`, `entry_filled_price`, `tp1_hit_at`, `invalidation_reason`, `bars_elapsed`, `max_pending_bars` (default `10`), `current_price`, `hit_price`, `hit_time`, `pnl_pips`, `realized_rr`, `max_favorable_pips`, `max_adverse_pips`, `dispatched_to_telegram`, `dispatched_to_mt5`, `mt5_ticket`, `notes_vi`, `snapshot_json` (frozen `SignalSnapshotBundle` captured at `TP1_HIT` / `TP2_HIT` / `BE_HIT` / `SL_HIT` milestones), `created_at`, `evaluated_at`.
- **Indexes**:
  - `UNIQUE(symbol, timeframe, confirmed_bar_time, source, setup)` (`trading_signals_symbol_tf_bar_idx`) — enforces zero repaint while allowing independent `live` vs `shadow` tracking per setup.
  - `UNIQUE(execution_venue_order_id) WHERE execution_venue_order_id IS NOT NULL` (`trading_signals_venue_order_idx`) — prevents duplicate live execution linking across signals.
  - `INDEX(status)` (`trading_signals_status_idx`).

### 2.4 `signal_state_events` (8 Columns — Lifecycle & Execution Audit Log)
- **Columns**: `id` (`TEXT PRIMARY KEY`), `signal_id` (`TEXT NOT NULL`), `from_status`, `to_status` (`TEXT NOT NULL`), `reason`, `bar_time_ms` (`INTEGER`), `source`, `created_at_ms` (`INTEGER NOT NULL`).
- **Index**: `INDEX(signal_id, created_at_ms)` (`signal_state_events_signal_idx`) — chronological audit history per signal.

### 2.5 `gate_equity_snapshots` (13 Columns)
- **Columns**: `id` (`INTEGER PRIMARY KEY AUTOINCREMENT`), `account_uid`, `recorded_at`, `bucket_minute`, `total_usdt`, `total_btc`, `unrealized_pnl_usdt`, `stocks_equity_usdt`, `earn_usdt`, `spot_usdt`, `futures_usdt`, `today_pnl_usdt`, `cumulative_dividends_usdt`.
- **Indexes**:
  - `UNIQUE(account_uid, bucket_minute)` (`gate_equity_uid_bucket_idx`) — deduplicates 5-minute snapshot buckets per Gate.io UID.
  - `INDEX(account_uid, recorded_at)` (`gate_equity_recorded_idx`).

### 2.6 `orb_fvg_signals` (31 Columns — `crates/charterm_server/src/db/orb_repo.rs`)
- **Columns**: `id`, `symbol`, `timeframe`, `session_date`, `or_high`, `or_low`, `fvg_top`, `fvg_bottom`, `confirmed_bar_time`, `stance`, `entry_price`, `stop_loss`, `take_profit`, `rr_ratio`, `risk_percent`, `risk_usd`, `lot_size`, `account_balance`, `status` (`PENDING`, `ACTIVE`, `TP_HIT`, `SL_HIT`, `INVALIDATED`, `EXPIRED`, `CANCELLED`), `bars_elapsed`, `max_pending_bars`, `entry_filled_at`, `entry_filled_price`, `current_price`, `exit_at`, `exit_price`, `realized_rr`, `pnl_usd`, `invalidation_reason`, `created_at`, `updated_at`.
- **Indexes**:
  - `UNIQUE(symbol, timeframe, confirmed_bar_time)` (`idx_orb_signals_unique_bar`) — prevents duplicate ORB+FVG signals on the same confirmed bar.
  - `INDEX(status, session_date)` (`idx_orb_signals_status`).

### 2.7 `execution_audit_log` (15 Columns — Append-Only Order & Safety Audit Log)
- **Columns**: `id` (`TEXT PRIMARY KEY`), `idempotency_key`, `venue`, `account_id`, `symbol`, `side`, `order_kind`, `quantity`, `requested_price`, `filled_price`, `filled_qty`, `status`, `rail_blocked_reason`, `response_json`, `created_at_ms` (`INTEGER NOT NULL`).
- **Immutability**: Enforced via SQLite `BEFORE UPDATE` (`execution_audit_log_no_update`) and `BEFORE DELETE` (`execution_audit_log_no_delete`) triggers raising `ABORT`.
- **Index**: `INDEX(created_at_ms DESC)` (`execution_audit_log_created_idx`).

### 2.8 `execution_idempotency_keys` (6 Columns — 24h Order Replay Guard)
- **Columns**: `key` (`TEXT PRIMARY KEY`), `request_hash` (`TEXT NOT NULL`, SHA-256 hex of canonical order payload), `status_code` (`INTEGER NOT NULL`), `response_json` (`TEXT NOT NULL`), `created_at_ms` (`INTEGER NOT NULL`), `expires_at_ms` (`INTEGER NOT NULL`).

---

## 3. Dedicated Candle DB (`crates/charterm_server/src/db/candle_db.rs`)

```sql
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
PRAGMA page_size = 4096;
PRAGMA cache_size = -8000;

CREATE TABLE IF NOT EXISTS historical_candles (
  symbol TEXT NOT NULL,
  timeframe TEXT NOT NULL,
  timestamp INTEGER NOT NULL,
  open REAL NOT NULL,
  high REAL NOT NULL,
  low REAL NOT NULL,
  close REAL NOT NULL,
  volume REAL DEFAULT 0,
  PRIMARY KEY (symbol, timeframe, timestamp)
);

CREATE INDEX IF NOT EXISTS idx_candles_range
  ON historical_candles(symbol, timeframe, timestamp DESC);
```

- **Zero-pollution tests**: Automatically switches to `:memory:` when `NODE_ENV === "test"`, `VITEST`, or `NODE_TEST_CONTEXT` is present.
- **Automatic hygiene**: `sanitizeOverlappingCandles` and `sanitizeClosedMarketCandles` purge session-misaligned duplicates and closed-market garbage candles.

---

## 4. KV Store Helpers & Statement Cache (`crates/charterm_server/src/db/main_db.rs`)

`rusqlite` `prepare_cached` reuses compiled SQLite statements across requests inside `MainDb` and `CandleDb`.

- **Helpers**: `kv_get(key)`, `kv_set(key, value, updated_at)`, `kv_delete(key)`, `kv_list(prefix)`, `checkpoint()`.
- **Key Conventions**:
  - `desk:watchlist:symbols` — JSON `{ symbols, updatedAt }` (`lib/desk/types.ts`)
  - `desk:dataSource` — JSON `{ dataSource: "mt5" | "gate", updatedAt }`
  - `mt5:account:snapshot` — Latest MT5 account snapshot
  - `mt5:risk-guard:config` — Prop firm reset rules
  - `charterm:threads:*` — `@assistant-ui/react` threads scoped per `X-Client-ID`
  - `desk:trade-journal:trades` — Persisted trade journal records
- **Client UI Preference Keys (`localStorage`)**:
  - `desk:analyze:indicators:v27-curated` — Curated active indicator visibility (8 UI keys across 13 `IndicatorKey` entries)
  - Chart appearance & drawing prefs — `textScale` (`compact | standard | large`), `seriesStyle` (13 styles incl. `heikin_ashi`), `magnet`, `stay-in-mode`, and `hide-all` drawing toggles

---

## 5. Admin Commands

```bash
bun run db:clean      # Reset KV & re-seed default watchlist (XAUUSD)
```

---

**Next → [Operations: Tool Workflows, Checks & Anti-Patterns](../3-operations/workflows.md)**
