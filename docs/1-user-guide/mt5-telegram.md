[Home](../../README.md) / [Docs Index](../README.md) / [← Terminal](overview.md) / **Connections** / [Next → Risk](zen-wellness.md)

# Connections and account permissions

> [!IMPORTANT]
> Verify the account identifier, server, currency, and last snapshot timestamp before interpreting any balance. A provider can be connected while an individual market is closed.

| Connection | Where to start | Access & side effects |
| --- | --- | --- |
| **Gate Demo** | `/demo` | **Simulated write** — positions, pending orders, balance, and history on this server only. |
| **Gate Finance** | `/portfolio?tab=gate` | **Read-only account data** — saves credentials locally; sending a report contacts Telegram. |
| **MT5** | Settings → MT5 Bridge, then `/portfolio` | **Read-only MCP polling** — Settings and Risk Guard persist locally; an EA webhook can supply snapshots. |
| **Propr** | Account settings & Terminal cockpit | **Live execution** — configured order and margin actions can modify the connected account. |
| **Telegram** | Settings → Telegram Bot | **Outbound messaging** — tests and reports send messages or chart images to the configured chat. |

---

## Check MT5 without placing an order

1. Start the MCP service on the machine running MT5 and confirm the intended account is active.
2. Enable MT5 in **Settings → MT5 Bridge**. Fresh configs start disabled. The default endpoint is `http://127.0.0.1:22345/mcp`. Use the reachable address for remote hosts and match each port with its own key.
3. Compare login, server, open tickets, and timestamps in **Portfolio** against MT5 before relying on Risk Guard.
4. On stale data, check the connection and `/api/mt5/events` stream. An empty list can mean zero open positions; a failed request never proves an account is flat.

Environment defaults use `MT5_MCP_ENDPOINT` and `MT5_MCP_API_KEY`, overridden by `data/mt5/mt5-server-config.json`. `MT5_MARKET_DATA_KEY` is optional for market data; `MT5_WEBHOOK_SECRET` secures the separate webhook path. Keep config files private.

<div align="center">
  <img src="../assets/screens/portfolio.png" alt="Portfolio account view" width="96%" />
  <br />
  <sub><em>Portfolio overview (<code>/portfolio</code>) with a simulated account, equity history, and session breakdown.</em></sub>
</div>

---

## Compare Gate Finance with Demo

Use credentials scoped strictly to the read access you need. Configure Gate Finance in the UI or via `GATE_API_KEY` and `GATE_API_SECRET`. Verify the selected history range and snapshot timestamp — missing keys or exchange downtime can leave gaps in the equity curve.

<div align="center">
  <img src="../assets/screens/gate-finance.png" alt="Gate Finance history" width="96%" />
  <br />
  <sub><em>Gate Finance tab (<code>/portfolio?tab=gate</code>) with synthetic NAV curve and balances.</em></sub>
</div>

For simulated positions, open [`/portfolio?mode=demo`](../../README.md#try-demo) on the same browser origin used for [Gate Demo](overview.md#practice-in-gate-demo). `XAUUSD`, `EURUSD`, `GBPUSD`, and `AUDUSD` include built-in Demo contract specifications; other contracts may require a signed Gate read connection to refresh specs.

---

## Inspect Propr

> [!WARNING]
> Configured **Propr** order and margin actions can affect a real account. Verify the selected account ID, kill switch, and size limits before acting.

Compare current balance, open positions, and pending orders against the provider. If a request times out, reconcile the open-order list and audit record before resubmitting. Signals, strategy fingerprints, and broker confirmations represent distinct events — fingerprints inferred from trade history can be wrong.

### Manage a Propr position

Open **Positions**, verify the account, symbol, side, and remaining quantity, then choose an action.

| Action | What to review before confirming |
| --- | --- |
| **Break-even** | Check fees paid, signed funding, estimated closing fee, and the proposed SL. The quick action keeps TP. The mark must be above the target for a long or below it for a short. Slippage can change the realized result. |
| **Partial close** | Pick 25%, 50%, or 75%. The order rounds down to the quantity step. Both the closing amount and remaining position must meet the minimum. Check both quantities before submitting a market order. |
| **Close position** | Check that the review shows the entire position and zero remaining. Verify the fill and any remaining protective orders with Propr. |

**Funding tracking is opt-in per position.** Confirming Break-even enables the server to tighten the SL when funding changes, even with the browser closed. For an existing full-size stop-market order already at BE or better, the review can offer **Keep the current stop and enable funding tracking**. That choice leaves the order in place now and permits later updates.

If the review reports **Fee data unavailable for break-even**, reopen it after refreshing the account. A missing fee or funding value cannot be treated as zero. If a stop update fails, check the actual open orders immediately. See [funding tracking diagnostics](../3-operations/workflows.md#check-propr-funding-tracking).

---

## Send notifications deliberately

Configure the bot token and destination under **Settings → Telegram Bot**. Confirm the recipient and preview what account details a report includes.

> [!CAUTION]
> The connection test may send a real message, and position/growth reports can contain financial data. Never paste bot tokens, chat IDs, or raw API responses into issue reports.

For HTTP methods and side effects, see [Tools & API Reference](../2-architecture/tools-api.md). For connectivity failures, follow [Operations](../3-operations/workflows.md).

---

**Next → [Risk Guard and Shadow Audit](zen-wellness.md)**
