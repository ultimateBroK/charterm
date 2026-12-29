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

## Back up before changing data

Run from the application root and write copies outside the served web directory. [backup-sqlite.mts](../../scripts/backup-sqlite.mts) runs `VACUUM INTO`, integrity checks, and daily/weekly rotation (pass `--weekly` for the weekly set). Stop writers first if both DBs must match one exact instant.

```sh
bun run scripts/backup-sqlite.mts --data-dir data --out-dir data/backups --restore-test
```

Confirm both `charterm` and `market-history` backups exist and the restore test passed. Back up config files separately and keep all copies private.

**Recovery:** stop all writers → archive the current `data/` (incl. WAL/SHM) → copy verified backups into a clean directory under original names (never mix with an old WAL) → boot an isolated instance and confirm readiness, account identity, and sample rows before swapping.

> [!WARNING]
> `bun run db:clean` clears the entire `kv` table — including server-side Demo ledgers and settings — then re-seeds the watchlist. On SQL failure, [clean-db.mts](../../scripts/clean-db.mts) can delete the main database file. Use a disposable directory for reset experiments.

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
