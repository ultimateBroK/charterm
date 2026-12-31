[Home](../../README.md) / [Docs Index](../README.md) / [← Risk](zen-wellness.md) / **Chat** / [Next → Concepts](concepts.md)

# Chat prompts for the 12 Unified Tools

> [!TIP]
> Open `/chat`, pick a configured provider, and state the **symbol**, **timeframe**, **time range**, and **evidence** you want back. Slash commands like `/plan XAUUSD` or `/pa XAUUSD m15` guide the prompt — inspect the tool card to see which server tool actually executed.

<div align="center">
  <img src="../assets/screens/copilot.png" alt="New Assistant conversation with suggested market commands" width="96%" />
  <br />
  <sub><em>Assistant (<code>/chat</code>) offers starting prompts for a trade plan, market structure, events, and account review.</em></sub>
</div>

---

## Inspect a market

| Server tool | Example prompt |
| --- | --- |
| `market_analyze` | Show `XAUUSD` M15 support and resistance. Include the last candle timestamp and the feed if available. |
| `market_plan` | Run one full `XAUUSD` plan with M5 included. List the frames actually returned and flag any missing frame. |
| `market_compare` | Compare `EURUSD` and `GBPUSD` H1 returns and correlation over 10 days. State the overlapping sample. |
| `market_scan` | Scan `XAUUSD` and `EURUSD` M15 with minimum confluence 70. Show filtered and unavailable symbols separately. |
| `market_session` | Which `XAUUSD` session is active? Give the next transition in `UTC+7`. |
| `market_calendar` | List high-impact USD events over the next 24 hours. Include timestamps and any stale-data warning. |
| `market_news` | Summarize the latest fundamental headlines. Include the publisher and publication time for each. |

## Inspect an account or saved observation

| Server tool | Example prompt |
| --- | --- |
| `account_size` | For a hypothetical balance of USD 10,000, entry 3000 and stop 2995 on `XAUUSD`, show how a USD 25 risk input translates to size. State the contract assumptions. |
| `account_risk` | Read the connected MT5 risk snapshot. Which values come from account settings? |
| `account_journal` | Summarize closed trades this week for MT5. Show the number of trades and net PnL. |
| `propr_account` | Read open positions for the selected Propr account. Return the snapshot time and any missing fields. |
| `trade_memory` | Look up `XAUUSD` entries only. Separate resolved outcomes from pending observations. |

> [!NOTE]
> Account tools that accept `source` take `auto`, `mt5`, or `propr`. `trade_memory` supports read-only `lookup` plus write actions `record_setup` and `evaluate`. Keep credentials and secrets out of prompts.

---

## Check the answer

- **Verify timestamps and feed.** Open the tool card and compare symbol, timeframe, and candle time against Terminal. Note whether the latest candle is still forming.
- **Inspect each frame separately.** A full plan spans H4, H1, M30, M15, and optional M5. Saved threads at `/chat/$threadId` can reflect older schemas or missing frames — run a fresh query for live state.
- **Distinguish empty from unavailable.** Ask which fields failed if a feed, account, or calendar looks blank; an empty result alone cannot prove zero positions or events.
- **Cross-check contracts.** Consult [Tools & API Reference](../2-architecture/tools-api.md) for accepted parameters and verify any execution directly against account history.

---

**Next → [Price action and scoring](concepts.md)**
