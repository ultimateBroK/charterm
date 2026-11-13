# Architecture: Dual SQLite Database

Two separate SQLite files (`node:sqlite`, WAL mode). High-speed candle writes never lock UI/chat/signal writes.

---

## 1. Dual SQLite Layout

```text
┌───────────────────────────────────────┬───────────────────────────────────────┐
│ 1. MAIN APP DB                        │ 2. DEDICATED CANDLE DB                │
│ File: data/charterm.sqlite            │ File: data/market-history.sqlite      │
│ Engine: Drizzle ORM + node:sqlite     │ Engine: node:sqlite (WAL)             │
│ Tables:                               │ Table:                                │
│ - kv (settings, watchlist, threads)   │ - historical_candles                  │
│ - trade_memories (AI lessons/setups)  │   PK: (symbol, timeframe, timestamp)  │
│ - trading_signals (no-repaint anchor) │   Index: idx_candles_range            │
│ LRU Cache: 200 prepared statements    │ Auto :memory: when NODE_ENV === "test" │
└───────────────────────────────────────┴───────────────────────────────────────┘
```

---

## 2. Main App Schema (`lib/db/schema.ts`)

### `kv`
- `key` (`TEXT PRIMARY KEY`), `value` (`TEXT`), `updated_at` (`TEXT`).
- Case-insensitive index `idx_kv_key_nocase`.

### `trade_memories`
- `id` (`TEXT PRIMARY KEY`), `symbol`, `timeframe`, `direction` (`BUY`|`SELL`), `entry_price`, `stop_loss`, `take_profit`, `status` (`PENDING`|`TP_HIT`|`SL_HIT`|`CANCELLED`|`EXPIRED`), `pnl_pips`, `pnl_rr`, `session`, `pattern`, `setup_reason`, `outcome_reason`, `lesson`, `created_at`, `evaluated_at`.

### `trading_signals`
- `id` (`TEXT PRIMARY KEY`, `sig_<ts>_<rand>`), `symbol`, `timeframe`, `htf_timeframe` (default `h4`), `stance` (`buy`|`sell`), `setup` (6 setup IDs), `setup_name_vi`, `execution_model` (`confirmation`|`retest`|`limit_ce`), `confirmed_bar_time` (closed-bar epoch ms), `entry_price`, `entry_min`, `entry_max`, `stop_loss`, `take_profit_1`, `take_profit_2`, `rr_ratio`, `lot_size`, `risk_usd`, `risk_percent`, `score_total`, `score_grade` (`A`|`B`|`C`), `scorecard_json`, `status` (`PENDING`|`ACTIVE`|`TP1_HIT`|`TP2_HIT`|`SL_HIT`|`EXPIRED`|`CANCELLED`), `current_price`, `hit_price`, `hit_time`, `pnl_pips`, `realized_rr`, `max_favorable_pips`, `max_adverse_pips`, `dispatched_to_telegram`, `dispatched_to_mt5`, `mt5_ticket`, `notes_vi`, `created_at`, `evaluated_at`.
- Indexes:
  - `UNIQUE(symbol, timeframe, confirmed_bar_time)` (`trading_signals_symbol_tf_bar_idx`) — enforces zero repaint.
  - `INDEX(status)` (`trading_signals_status_idx`).

---

## 3. Dedicated Candle DB (`lib/forex/candle-storage.ts`)

```sql
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
PRAGMA page_size = 4096;
PRAGMA cache_size = -16000;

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

Notes:
- **Test isolation**: Switches to `:memory:` when `NODE_ENV === "test"`, `VITEST`, or `NODE_TEST_CONTEXT` is set.
- **Auto sanitization**: `sanitizeOverlappingCandles` and `sanitizeClosedMarketCandles` purge duplicate session-misaligned bars and closed-market garbage bars.

---

## 4. KV Store Helpers (`lib/db/sqlite.ts`)

`getCachedStatement(db, sql)` caches up to **200** prepared statements per `DatabaseSync` via `WeakMap`.

Helpers: `kvGet(key)`, `kvSet(key, value)`, `kvRemove(key)`, `kvList(prefix)`, `kvGetFallback(suffix)`, `checkpointMainDb()`.

Key conventions:
- `desk:watchlist:symbols` — JSON `{ symbols, updatedAt }` (`lib/desk/prefs.ts`)
- `desk:dataSource` — JSON `{ dataSource: "mt5" | "gate", updatedAt }`
- `mt5:account:snapshot` — latest MT5 snapshot
- `mt5:risk-guard:config` — prop firm rules
- `charterm:threads:*` — `@assistant-ui/react` threads per `X-Client-ID`
- `desk:trade-journal:trades` — trade journal records

---

## 5. Admin Commands

```bash
bun run db:clean      # Reset DB & seed default watchlist (XAUUSD)
bun run db:generate   # Generate Drizzle SQL migrations into ./drizzle
bun run db:studio     # Open Drizzle Studio
bun run seed:forex    # Seed historical candles
```
