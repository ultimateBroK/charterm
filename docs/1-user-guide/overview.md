[Home](../../README.md) / [Docs Index](../README.md) / **Terminal** / [Next → Connections](mt5-telegram.md)

# Terminal and Gate Demo

> [!TIP]
> Open `/` to inspect the current chart. Browser prefetch for `XAUUSD` `h1` uses the selected data source. Share a view with query parameters such as `/?symbol=XAUUSD&tf=m15` — remember that two feeds can quote different prices.

<div align="center">
  <img src="../assets/screens/terminal.png" alt="Terminal and bottom dock" width="96%" />
  <br />
  <sub><em>Trading Terminal (<code>/</code>) showing AuroraChart, drawing toolbar, ContextRail, and collapsible bottom dock.</em></sub>
</div>

---

## Practice in Gate Demo

> [!IMPORTANT]
> Check for **Gate Demo** in the status bar and **Demo** on the order buttons before submitting. This mode uses an isolated simulated USD account on this server.

<div align="center">
  <img src="../assets/screens/demo.png" alt="Gate Demo order ticket with simulated market data" width="96%" />
  <br />
  <sub><em>Gate Demo order ticket on <code>/demo?symbol=XAUUSD&amp;tf=m15</code>.</em></sub>
</div>

1. **Enter Demo mode.** Toggle **Demo Trading** in Terminal or open `/demo?symbol=XAUUSD&tf=m15`. Confirm the **Demo** badge is visible.
2. **Choose a CFD contract.** Pick a contract from the list. A ticker such as `BTCUSD` here represents a TradFi contract. Review bid, ask, decimals, session state, and available leverage. Change leverage before placing orders on that symbol.
3. **Submit a Market order.** Open the **Order** tab in the cockpit (or the trading drawer on narrow screens). Choose **Market**, enter a permitted size, check margin/spread/commission, and click **Buy XAUUSD Demo** or **Sell XAUUSD Demo** during an open session with a fresh quote.
4. **Manage the position.** Expand **Positions** in the bottom dock and switch between **Deck** and **Table**. Inspect the fill, adjust SL/TP, then close the trade. Review results under **History** and [`/portfolio?mode=demo`](../../README.md#try-demo).
5. **Test pending orders.** Select **Limit** or **Stop**, enter a valid trigger price, and submit. Locate it under pending orders to edit the trigger or cancel before fill. If already filled, manage it as an open position.
6. **Exit Demo mode.** Return to `/demo` and turn off the Demo switch. Leaving the page does not clear the simulated account — always verify the active provider before interacting with an order form.

> [!NOTE]
> **When a control is disabled**, check for a closed session, stale quote, unsupported size, or an in-flight request. After a revision conflict, refresh and inspect current positions and orders before retrying. Clearing browser site data or switching origins can detach the saved demo ID; resetting replaces simulation state.

---

## Adjust a Demo stop for swap

In **Positions**, open the SL/TP editor for a filled Demo trade. Select **BE**, check the proposed stop in **Price** mode, then save. The simulator accounts for the fee and signed swap and rounds to a valid tick. BE stays disabled if the market is closed, the exit quote is too close to the target, or the current stop already protects as much or more.

After rollover the server recalculates the target. It only tightens the stop. If the quote is stale or the minimum distance fails, it keeps the current stop and retries on later quotes. Removing or loosening the SL clears tracking unless the new SL equals the current BE level.

For a connected Propr account, see [live position actions](mt5-telegram.md#manage-a-propr-position).

## Inspect a chart

| Tool | How to use it |
| --- | --- |
| **Command Palette** | Press `Ctrl+K` or `Cmd+K` to jump between symbols, timeframes, and hubs. Check the chart label before drawing. |
| **Series Styles** | Switch candle styles such as `heikin_ashi`. Note that transformed candles can differ from the bid/ask in the order ticket. |
| **19 drawing tools** | `cursor`, `measure`, `trendline`, `ray`, `extended_line`, `arrow`, `horizontal`, `horizontal_ray`, `vertical`, `crossline`, `channel`, `fvg_box`, `rect`, `fib_retracement`, `path`, `brush`, `text`, `position_long`, and `position_short`. Use the magnet for candle snapping and `Shift` for angle locking. |
| **Bar Replay** | Pick a historical candle and step forward (`0.5x`–`5x`). Exit replay before comparing against a live quote. Replay scrubs history; Gate Demo simulates against current quotes. |

In Demo mode, **Replay Paper** lets you practice on the replayed candles. Enter lots and optional SL/TP, then advance the replay. If a candle reaches both levels, the simulator counts the SL first. Replay positions live in the current replay session. They do not appear in the server's Demo ledger.

<div align="center">
  <img src="../assets/screens/command-palette.png" alt="Command palette" width="90%" />
  <br />
  <sub><em>Quick launcher (<code>Ctrl+K</code> / <code>Cmd+K</code>) for symbols, timeframes, and hubs.</em></sub>
</div>

---

## Control the overlays

Use **`Alt+V`** to hide or restore all indicators in one step. Adjust `textScale` if chart labels feel tight or small.

- **Overlay toggles:** higher-timeframe levels (`htf`), zones (`ob`), killzones (`kz`), pivots (`pp`), EMA (`ema`), multi-timeframe dashboard (`mtf_dash`), and Trend Signals Pro (`trend_signals`). Market breaks are toggled separately in chart appearance.
- **Saved profiles:** `pa_sr`, `pivot_range`, `smc_core`, `price_structure`, `xau_session_edge`, `orb_fvg`, and `clean`. Older profile names can remain selected even when individual overlays are hidden — check the active legend after loading a profile.

---

## Move between views

| Hub | Useful paths | What to check |
| --- | --- | --- |
| **Terminal** | `/`, `/demo` | Feed, interval, positions, history, and news |
| **Macro** | `/macro`, `/macro?tab=calendar`, `/macro?tab=correlation` | Session clocks, event timestamps, and comparison window. Calendar uses **Biquote** with fallback; check freshness and `UTC+7` times. |
| **Portfolio** | `/portfolio`, `/portfolio?tab=backtest`, `/portfolio?tab=shadow`, `/portfolio?tab=gate` | Account, journal, simulated alternatives, and Gate Finance |
| **Chat** | `/chat`, `/chat/$threadId` | Ask a question or reopen a saved thread. Check timestamps on saved results. |
| **Blog** | `/blog`, `/blog/$slug` | Filter research essays and open an article. |

<div align="center">
  <img src="../assets/screens/macro.png" alt="Macro sessions" width="96%" />
  <br />
  <sub><em>Macro hub (<code>/macro</code>) showing session clocks, ICT killzones, and <code>UTC+7</code> timeline.</em></sub>
</div>

---

## Choose a color palette

Open Settings with `Ctrl+,` or `Cmd+,`, then select **Desk & Display → Appearance**. Choose light or dark mode and a palette separately. **Emerald & Crimson** is the default. **Emerald & Amber** uses orange for declines, **Emerald & Gold** uses gold for key levels, and **Deep Emerald & Red** pairs a deeper green with red. Check the chart and the position labels together after switching.

If candles keep their old colors, check for a custom chart background or explicit candle and wick colors. These can override the palette. Use the text size control in **Desk & Display** to adjust the interface, HUDs, and chart axes.

## Audio and accessibility

Open **Settings → Audio Studio** to select a sound pack (`tos`, `mt5`, `ctrader`, `bloomberg`, `binance`, `robinhood`, or `voice`), set volume, and preview events. Interact with the page once if the browser blocks autoplay. Spoken alerts call `/api/audio/tts` via the optional `charterm_tts` runtime — see [Platform Setup](../3-operations/platform-setup.md) for voice dependencies.

For chart contributors, the host binds `components/charts/aurora/drawings.ts` to `@auroragl/core`. Drawing geometry under `packages/core/src/drawings/` exposes `snapToCandleBuffer` and `applyAngleLock`. Follow [DESIGN.md](../../DESIGN.md) for presentation tokens.

---

**Next → [Connections and account permissions](mt5-telegram.md)**
