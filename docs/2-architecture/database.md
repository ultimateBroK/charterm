[Home](../../README.md) / [Docs Index](../README.md) / [← API](tools-api.md) / **Storage** / [Next → Operations](../3-operations/workflows.md)

# SQLite Storage

> [!IMPORTANT]
> `charterm_server` uses `rusqlite` in **WAL mode** with cached prepared statements across **two independent databases**. Backing up only `data/charterm.sqlite` cannot reconstruct market candle history in `data/market-history.sqlite`.

```mermaid
flowchart LR
  Journal["Drizzle journal and SQL"] --> App[("data/charterm.sqlite")]
  Orb["ORB repository"] --> App
  Demo["Gate Demo state"] --> App
  Watches["Propr funding watches"] --> App
  Signals["Signal repository"] --> App
  Feed["Market data by source"] --> Bars[("data/market-history.sqlite")]
```

## 1. Schema ownership

[MainDb](../../crates/charterm_server/src/db/main_db.rs) reads [the journal](../../drizzle/meta/_journal.json) and tracks applied tags in `__migrations`. The [ORB repository](../../crates/charterm_server/src/db/orb_repo.rs) initializes its own table. The eight application tables below exclude migration metadata and SQLite internals. Inspect the schema and journal together when investigating an older installation.

## 2. Application tables

### 2.1 `kv`
- Columns: `key` (`TEXT PRIMARY KEY`), `value` (`TEXT NOT NULL`), `updated_at` (`TEXT NOT NULL`).
- Index: case-insensitive `idx_kv_key_nocase`.

| Key | Stored state and lifecycle |
| --- | --- |
| `gate-demo-v2/<id>` | Simulated account JSON. The revision advances on save. A tracked position's optional `be_swap` records the signed swap covered by its stop. The browser stores the ID in `charterm:gate-demo:id:v2`. Clearing site data can detach that browser from the ledger. |
| `demo-catalog-v2`, `demo-contract/<symbol>` | Cached Demo catalog and contract specifications. |
| `propr-be-v1/<env>/<account>/<position>` | One [funding watch](../../crates/charterm_server/src/propr/break_even.rs) per opted-in position. The account and position segments are URI-encoded. The JSON contains the account, position, asset, side, cost basis, and last tracked stop. |

Restoring the main database also restores saved watches. With matching credentials the worker can resume live stop updates. Follow the [isolated restore procedure](../3-operations/workflows.md#back-up-before-changing-data) before reconnecting providers.

### 2.2 `trade_memories`
- Columns: `id` (`TEXT PRIMARY KEY`), `symbol`, `timeframe`, `direction` (`BUY` | `SELL`), `entry_price`, `stop_loss`, `take_profit`, `status` (`PENDING` | `TP_HIT` | `SL_HIT` | `CANCELLED` | `EXPIRED`), `pnl_pips`, `pnl_rr`, `session`, `pattern`, `setup_reason`, `outcome_reason`, `lesson`, `created_at`, `evaluated_at`.

### 2.3 `trading_signals` (58 Columns + Execution Link, Legacy Setup & Frozen Milestone Snapshots)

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

- **Identity & Setup**: `id` (`sig_<timestamp>_<rand>`), `symbol`, `timeframe`, `htf_timeframe` (default `h4`), `stance` (`buy` | `sell`), `setup` (5 current setup IDs, with original labels preserved in `legacy_setup`), `setup_name_vi`, `setup_name_en`, `execution_model` (`confirmation` | `retest` | `limit_ce`), `confirmed_bar_time` (closed-bar epoch ms).
- **Risk & Levels**: `entry_price`, `entry_min`, `entry_max`, `stop_loss`, `active_stop_loss` (moves to `entry_price` after `TP1_HIT`), `take_profit_1`, `take_profit_2`, `rr_ratio`, `lot_size`, `risk_usd`, `risk_percent`, `account_balance` (default `10000`).
- **Scoring & Routing**: `score_total`, `score_grade` (`A` | `B` | `C`), `scorecard_json` (7-criterion breakdown), `source` (`live` ranking winner | `shadow` Grade A alternate tracked for stats only), `signal_source` (candle feed origin, e.g. `mt5` | `gate`).
- **Execution Link & Separation**: `execution_source` (`mt5` | `propr` | `shadow`), `execution_venue_order_id` (unique venue order identifier when linked), `simulated_fill_price` (candle-simulated shadow fill), `actual_fill_price` (real broker/venue fill), `slippage_points` (direction-signed live fill vs planned entry), `source_divergence_bps` (feed price divergence at evaluation).
- **Lifecycle & Telemetry**: `status` (`PENDING`, `ACTIVE`, `TP1_HIT`, `TP2_HIT`, `BE_HIT`, `SL_HIT`, `INVALIDATED`, `CHASED`, `EXPIRED`, `CANCELLED`), `entry_filled_at`, `entry_filled_price`, `tp1_hit_at`, `invalidation_reason`, `bars_elapsed`, `max_pending_bars` (default `10`), `current_price`, `hit_price`, `hit_time`, `pnl_pips`, `realized_rr`, `max_favorable_pips`, `max_adverse_pips`, `dispatched_to_telegram`, `dispatched_to_mt5`, `mt5_ticket`, `notes_vi`, `snapshot_json` (frozen `SignalSnapshotBundle` captured at `TP1_HIT` / `TP2_HIT` / `BE_HIT` / `SL_HIT` milestones), `created_at`, `evaluated_at`.
- **Indexes**:
  - `UNIQUE(symbol, timeframe, confirmed_bar_time, source, setup)` (`trading_signals_symbol_tf_bar_idx`): enforces zero repaint while allowing independent `live` vs `shadow` tracking per setup.
  - `UNIQUE(execution_venue_order_id) WHERE execution_venue_order_id IS NOT NULL` (`trading_signals_venue_order_idx`): prevents duplicate live execution linking across signals.
  - `INDEX(status)` (`trading_signals_status_idx`).

### 2.4 `signal_state_events` (8 Columns: Lifecycle & Execution Audit Log)
- **Columns**: `id` (`TEXT PRIMARY KEY`), `signal_id` (`TEXT NOT NULL`), `from_status`, `to_status` (`TEXT NOT NULL`), `reason`, `bar_time_ms` (`INTEGER`), `source`, `created_at_ms` (`INTEGER NOT NULL`).
- **Index**: `INDEX(signal_id, created_at_ms)` (`signal_state_events_signal_idx`), providing chronological audit history per signal.

### 2.5 `gate_equity_snapshots` (13 Columns)
- **Columns**: `id` (`INTEGER PRIMARY KEY AUTOINCREMENT`), `account_uid`, `recorded_at`, `bucket_minute`, `total_usdt`, `total_btc`, `unrealized_pnl_usdt`, `stocks_equity_usdt`, `earn_usdt`, `spot_usdt`, `futures_usdt`, `today_pnl_usdt`, `cumulative_dividends_usdt`.
- **Indexes**:
  - `UNIQUE(account_uid, bucket_minute)` (`gate_equity_uid_bucket_idx`): deduplicates 5-minute snapshot buckets per Gate.io UID.
  - `INDEX(account_uid, recorded_at)` (`gate_equity_recorded_idx`).

### 2.6 `orb_fvg_signals` (31 Columns: `crates/charterm_server/src/db/orb_repo.rs`)
- **Columns**: `id`, `symbol`, `timeframe`, `session_date`, `or_high`, `or_low`, `fvg_top`, `fvg_bottom`, `confirmed_bar_time`, `stance`, `entry_price`, `stop_loss`, `take_profit`, `rr_ratio`, `risk_percent`, `risk_usd`, `lot_size`, `account_balance`, `status` (`PENDING`, `ACTIVE`, `TP_HIT`, `SL_HIT`, `INVALIDATED`, `EXPIRED`, `CANCELLED`), `bars_elapsed`, `max_pending_bars`, `entry_filled_at`, `entry_filled_price`, `current_price`, `exit_at`, `exit_price`, `realized_rr`, `pnl_usd`, `invalidation_reason`, `created_at`, `updated_at`.
- **Indexes**:
  - `UNIQUE(symbol, timeframe, confirmed_bar_time)` (`idx_orb_signals_unique_bar`): prevents duplicate ORB+FVG signals on the same confirmed bar.
  - `INDEX(status, session_date)` (`idx_orb_signals_status`).

### 2.7 `execution_audit_log` (15 Columns: Append-Only Order & Safety Audit Log)
- **Columns**: `id` (`TEXT PRIMARY KEY`), `idempotency_key`, `venue`, `account_id`, `symbol`, `side`, `order_kind`, `quantity`, `requested_price`, `filled_price`, `filled_qty`, `status`, `rail_blocked_reason`, `response_json`, `created_at_ms` (`INTEGER NOT NULL`).
- **Immutability**: Enforced via SQLite `BEFORE UPDATE` (`execution_audit_log_no_update`) and `BEFORE DELETE` (`execution_audit_log_no_delete`) triggers raising `ABORT`.
- **Index**: `INDEX(created_at_ms DESC)` (`execution_audit_log_created_idx`).

### 2.8 `execution_idempotency_keys` (6 Columns: 24h Order Replay Guard)
- **Columns**: `key` (`TEXT PRIMARY KEY`), `request_hash` (`TEXT NOT NULL`, SHA-256 hex of canonical order payload), `status_code` (`INTEGER NOT NULL`), `response_json` (`TEXT NOT NULL`), `created_at_ms` (`INTEGER NOT NULL`), `expires_at_ms` (`INTEGER NOT NULL`).

## 3. Candle history

[CandleDb](../../crates/charterm_server/src/db/candle_db.rs) manages `PRAGMA user_version` independently. Version 3 adds the feed to the key. When rebuilding a legacy table without a source column, the migration assigns `gate` to those rows. This default does not independently verify the origin of old prices.

```sql
PRAGMA cache_size = -8000;
CREATE TABLE IF NOT EXISTS historical_candles (
  symbol TEXT NOT NULL,
  timeframe TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'gate',
  timestamp INTEGER NOT NULL,
  open REAL NOT NULL, high REAL NOT NULL,
  low REAL NOT NULL, close REAL NOT NULL,
  volume REAL DEFAULT 0,
  PRIMARY KEY (symbol, timeframe, source, timestamp)
);
CREATE INDEX IF NOT EXISTS idx_candles_range
  ON historical_candles(symbol, timeframe, source, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_candles_any_source
  ON historical_candles(symbol, timeframe, timestamp DESC);
```

Use a read-only connection to inspect coverage. Timestamps here are Unix milliseconds. Keep price and volume from the same row and source.

```sql
SELECT symbol, timeframe, source, COUNT(*) AS bars,
       MIN(timestamp) AS first_ms, MAX(timestamp) AS last_ms
FROM historical_candles
WHERE symbol = 'XAUUSD' AND timeframe = 'm15'
GROUP BY symbol, timeframe, source;
```

A missing interval can indicate a closed session or incomplete data. Resolve that distinction before using bar history to assess an exit. Preserve the original snapshot and keep broker-reported PnL separate from a simulated outcome.

**Next → [Operations and backups](../3-operations/workflows.md)**
