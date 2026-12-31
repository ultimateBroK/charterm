[Home](../../README.md) / [Docs Index](../README.md) / [← Database](../2-architecture/database.md) / **Operations** / [Next: Platform Setup →](./platform-setup.md)

# Operations: Diagnose, Back Up & Verify

## Check a running server

Follow [installation](../../README.md#run-locally) from the repository root. Run these read-only probes in a second terminal (use `:3001` for dev backend, `:3000` for release server):

```sh
base=http://127.0.0.1:3001
curl -fsS "$base/healthz"
curl -fsS "$base/readyz"
curl -fsS "$base/api/desk/session?symbol=XAUUSD"
```

| Symptom | What to inspect | Next action |
| --- | --- | --- |
| **Connection refused** | Launcher log & port | Check `HOST`, `PORT`, `CHARTERM_RUST_PORT`. Dev launcher prefers running backend → release → debug → Cargo. |
| **Missing executable** | `target/release/charterm_server` (or `.exe`) | Run `bun run build:rust`. Frontend build creates web assets only. |
| **Server up, UI blank** | Working dir, `dist/client/_shell.html`, assets | Run `bun run build` and start from the app root. |
| **`/readyz` returns 503** | `mainDb`, `candleDb`, `shuttingDown` | Check disk space, permissions, migrations, and shutdown logs before restarting. |
| **Empty chart** | `/api/desk/series`, source, session, SSE | Match symbol & interval on one source; inspect `/api/desk/candle-stream`. |
| **Chat fails** | Selected provider, model, env key | Set the matching server key and restart. Check [prompt guide](../1-user-guide/prompts.md). |
| **Account stale** | Saved config, snapshot age, provider status | Follow the [connection checklist](../1-user-guide/mt5-telegram.md). Never send a real order or message as a probe. |
| **Speech unavailable** | `/api/audio/tts?status=1` | Verify companion binary, voice models, and libs in [Platform Setup](platform-setup.md). |

For deeper checks, inspect guarded `/api/system/health` and `/metrics` locally. Redact account IDs, tokens, and message content before sharing logs.

---

## Diagnose a Demo session

Open `/demo` and follow the [practice walkthrough](../1-user-guide/overview.md#practice-in-gate-demo). The simulator restores active symbols from SQLite on boot and continues processing positions and pending orders while the browser is closed.

- **Catalog or contract missing.** Built-in specs cover `XAUUSD`, `EURUSD`, `GBPUSD`, and `AUDUSD`. Refreshing other contracts needs a working signed Gate read connection or cached spec.
- **Wrong chart prices.** Check `source=gate-tradfi` on chart requests. Leverage variants share one base CFD in the picker — inspect selected leverage inside the ticket.
- **Order conflict (`changed`).** A stale revision returns a conflict. Reload on the same browser profile and origin, and confirm whether the order already changed state.
- **Isolated preview.** With `dist/client` built, run `cargo run -p charterm_server --locked --example demo_preview` for [demo_preview.rs](../../crates/charterm_server/examples/demo_preview.rs) on `http://127.0.0.1:4188/demo`.

---

## Check Propr funding tracking

1. Confirm the running `charterm_server` includes the [funding worker](../../crates/charterm_server/src/propr/break_even.rs). Restart after deploying a new binary. The worker waits 30 seconds between passes and reads saved watches for the configured environment. Closing the browser leaves it running.
2. Check the account and position ID, `autoBreakEven` flag, entry, and cumulative funding against the [account response](../2-architecture/tools-api.md#propr-break-even-tracking). An existing stop alone does not enable tracking. If funding has stayed the same, no adjustment is due.
3. Compare the venue's open orders with the remaining quantity. The worker expects one full-size, reduce-only stop-market order for that position. Partial fills, multiple stops, a changed entry, or a mark too close to the new target can block an update. A better manual stop stays in place. A looser stop can end tracking.
4. Check server logs for `Propr BE:`. On a funding adjustment the worker places a tighter stop, fetches open orders again, verifies the replacement and rechecks the old order before cancelling it. An uncertain result can leave two stops. Reconcile both IDs and quantities at the venue before another change.

To exercise this path with a local mock broker, run `cargo test --locked -p charterm_server --test propr_break_even`. For the simulator and net target math, run `cargo test --locked -p charterm_server --lib break_even`.

---

## Back up before changing data

Run from the application root and write copies outside the served web directory. [backup-sqlite.mts](../../scripts/backup-sqlite.mts) runs `VACUUM INTO`, integrity checks, and daily/weekly rotation (pass `--weekly` for the weekly set). Stop writers first if both DBs must match one exact instant.

```sh
bun run scripts/backup-sqlite.mts --data-dir data --out-dir data/backups --restore-test
```

Confirm both `charterm` and `market-history` backups exist and the restore test passed. Back up config files separately and keep all copies private.

**Recovery.** Stop all writers and archive the current `data/`, including WAL/SHM files. Copy verified backups into a clean directory under their original names. Never mix them with an old WAL. Start the restore test without live credentials or provider network access. Check readiness, account identity, sample rows and saved `propr-be-v1/` watches before reconnecting. Compare watches against current venue orders first.

> [!WARNING]
> `bun run db:clean` clears the entire `kv` table, including server-side Demo ledgers, Propr watches, and settings, then re-seeds the watchlist. Removing a watch does not cancel a venue order. On SQL failure, [clean-db.mts](../../scripts/clean-db.mts) can delete the main database file. Use a disposable directory for reset experiments.

---

## Select a verification scope

| Change | Commands |
| --- | --- |
| **Docs, API tables, images** | `bun run test:docs` |
| **Shared packages** | `bun run packages:build && bun test ./packages/ scripts/workspace-packages.test.ts` |
| **Domain, UI, or forex logic** | `bun run test:unit`, `bun run test:ui`, `bun run test:forex` |
| **Release & budgets** | `bun run typecheck`, `bun run build`, `bun run build:rust`, `bun run check:bundle`, `bun run check:any` |
| **Full Bun + Rust suites** | `bun run test:all` (or `bun test` and `cargo test --workspace --locked`) |
| **Browser flows** | `bun x playwright install chromium` once, then `bun run build && bun run test:e2e` |

Playwright launches or reuses `rsbuild preview` on `127.0.0.1:4173`. Run `bun run test:e2e --list` to enumerate tests without executing them. Record actual commit, platform, skips, and results in [GATES.md](../../GATES.md).

---

**Next → [Platform setup](platform-setup.md)**
