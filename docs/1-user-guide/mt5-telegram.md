[Home](../../README.md) · [Docs Index](../README.md) · [← Overview](./overview.md) · **MT5 & Telegram** · [Next: Discipline & Shadow Audit →](./zen-wellness.md)

# User Guide: MT5 Native MCP, Risk Guard & Telegram

> [!TIP]
> **TL;DR:** Connect MetaTrader 5 over local Native MCP (`22345–22350`) with sub-5 ms latency, monitor prop firm drawdown limits on 230° `ChallengeMeters`, stream live fills over `/api/mt5/events` SSE, and push Sharp PNG trade/equity reports via **6 Telegram endpoints**.

<p align="center">
  <img src="../assets/screens/portfolio.png" alt="Charterm Portfolio & Quant hub showing Account Spine, Prop Buffer, Weekly Trade Distribution, and Session breakdown" width="100%" />
</p>

---

## 1. End-to-End Integration Topology

```mermaid
flowchart LR
    MT5["MetaTrader 5 Desktop<br/>Native MCP JSON-RPC (:22345-22350)"]
    subgraph Server["Charterm Server (TanStack Start · Bun)"]
        DET["MCP Auto-Detector<br/>lib/mt5/mcp-detector.ts"]
        RG["Prop Firm Reset Guard<br/>lib/mt5/prop-firm-reset.ts"]
        EVT["Live Trade Event Bus<br/>GET /api/mt5/events (SSE)"]
        FP["Strategy Fingerprint<br/>GET /api/mt5/strategy-fingerprint"]
        CH["Sharp Chart Renderer<br/>/api/mt5/trade-chart"]
        WH["EA Webhook Fallback<br/>POST /api/mt5/webhook"]
    end
    UI["/ & /portfolio<br/>230° ChallengeMeters · Audio/TTS"]
    TG["Telegram Suite (grammy)<br/>6 Alert & Sharp PNG Endpoints"]

    MT5 -->|"<5ms local HTTP"| DET
    MT5 -.->|"Optional fallback"| WH
    DET --> RG & EVT & FP & CH
    EVT --> UI
    RG --> UI
    CH --> TG
    DET --> TG
```

---

## 2. MT5 Native MCP Client (`22345–22350`)

### 2.1 Multi-Port Auto-Detection & Config Hydration
- **Candidate ports (`lib/mt5/mcp-detector.ts`)**: Probes `22345`, `22346`, `22347`, `22348`, `22349`, and `22350` automatically.
- **Per-port API keys**: `resolveMcpApiKey` checks `portKeys[port]` first, then falls back to the default `apiKey`.
- **Official MarketData Key**: Optionally supply `MT5_MARKET_DATA_KEY` (`mq-...`) for MetaTrader MarketData MCP historical candles.
- **Server Config Hydration**: Open `/portfolio` → **MT5 & Telegram** tab to inspect live connection state (Connected / Disconnected, broker, login, server, latency) and edit candidate ports, per-port keys, or Telegram credentials directly with instant server persistence (`/api/mt5/config`).

### 2.2 Environment Variables (`.env.local`)

```bash
MT5_MCP_ENDPOINT="http://127.0.0.1:22345/mcp"
MT5_MCP_API_KEY=""              # Optional MCP auth key
MT5_MARKET_DATA_KEY="mq-..."    # Optional MetaTrader MarketData key
MT5_WEBHOOK_SECRET=""           # Optional EA webhook secret (POST /api/mt5/webhook)
```

### 2.3 Live SSE Trade Events & Strategy Fingerprint
- **`GET /api/mt5/events?sinceSeq=<n>`**: Streams real-time MT5 order opens, TP/SL hits, partial closes, and SL/TP modifications over `text/event-stream` (with `sinceSeq` cursor replay and 20-second keepalive pings) to drive Trading Cockpit updates and sequential Audio/TTS callouts.
- **`GET /api/mt5/strategy-fingerprint?symbol=XAUUSD`**: Analyzes closed history and open positions against multi-timeframe SQLite candles (`m1`, `m5`, `m15`, `h1`, `h4`, `d1`) to reveal session edge, hold-time profile, and execution fingerprint.

---

## 3. Prop Firm Reset Guard (`lib/mt5/prop-firm-reset.ts`)

Tracks DST-aware daily reset clocks, live daily/total drawdown shields, and remaining R-multiples inside both the Terminal right cockpit (`ChallengeMeters` 230° radial dials) and `/portfolio`.

| Firm | Preset ID | Timezone | Reset Time | Daily Limit Base Formula |
| :--- | :---: | :--- | :---: | :--- |
| **Goat Funded Trader** | `goat` | `America/New_York` | `17:00` EST/EDT | `higher_of_balance_equity`: `max(balance, equity)` at reset; daily DD subtracted from day start |
| **FTMO** | `ftmo` | `Europe/Prague` | `00:00` CE(S)T | `starting_balance_minus_fixed_cap`: midnight balance minus fixed `%` of initial capital |
| **The 5%ers** | `the5ers` | `Europe/Athens` | `00:00` EET | `higher_of_balance_equity`: `max(balance, equity)` at 00:00 EET; daily DD subtracted from day start |
| **E8 Markets** | `e8` | `Europe/Athens` | `00:00` EET | `starting_balance_minus_fixed_cap`: midnight balance minus fixed `%` of initial capital |
| **Custom** | `custom` | `America/New_York` | `17:00` NY | `higher_of_balance_equity` (configurable caps) |

**Risk States (`lib/mt5/risk-calc.ts`):**
- **Nominal / Safe**: Full risk budget available (`0.25%–0.50%` per trade).
- **Soft Pause**: Early warning before hitting the hard daily drawdown cap—stand aside until the reset countdown reaches `00:00`.
- **Hard Breach**: Daily or total drawdown threshold reached; lockout warning surfaces across Terminal and Portfolio.

---

## 4. Telegram Bot Suite (`app/api/telegram/*`)

### 4.1 Environment Variables (`.env.local`)

```bash
TELEGRAM_BOT_TOKEN="1234567890:ABCdefGhIJKlmNoPQRstuVWXyz"
TELEGRAM_CHAT_ID="-1001234567890"
```

### 4.2 All 6 Live Endpoints

| Endpoint | Method | What It Sends |
| :--- | :---: | :--- |
| `/api/telegram/test` | `POST` | Verifies bot token and chat ID connectivity |
| `/api/telegram/send-positions` | `POST` | Formatted summary of all currently open MT5 positions |
| `/api/telegram/send-direct-positions` | `POST` | Lightweight plain-text snapshot of open positions |
| `/api/telegram/send-position-charts` | `POST` | Renders a Sharp PNG candlestick chart with Entry/SL/TP per open position |
| `/api/telegram/send-account-growth` | `POST` | Account equity summary + Sharp PNG equity growth curve |
| `/api/telegram/test-chart` | `POST` | Renders and dispatches a test Sharp candlestick PNG to verify media upload |

<details>
<summary><b>Quick verification <code>curl</code> commands</b></summary>

```bash
# 1. Verify Telegram credentials
curl -X POST http://localhost:3000/api/telegram/test

# 2. Send Sharp PNG charts for all open MT5 positions
curl -X POST http://localhost:3000/api/telegram/send-position-charts

# 3. Send account summary + Sharp equity growth chart
curl -X POST http://localhost:3000/api/telegram/send-account-growth
```

</details>

---

**Next → [Discipline, `MtfHud` & Shadow Audit](./zen-wellness.md)**
