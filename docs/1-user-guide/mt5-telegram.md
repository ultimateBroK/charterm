# User Guide: MT5 Native MCP, Risk Guard & Telegram

Connect MetaTrader 5 via Native MCP, enforce Prop Firm Reset Guard, and push alerts to Telegram.

---

## 1. Architecture

```text
MetaTrader 5 Desktop (Local)
  └─ Built-in Native MCP Server (JSON-RPC HTTP · Ports 22345–22350)
       │
       ▼ (<5ms local)
Research Desk Server (TanStack Start · Bun)
  ├─ MT5 MCP Client & Auto-Detector (lib/mt5/mcp-detector.ts)
  ├─ Prop Firm Reset Guard (lib/mt5/prop-firm-reset.ts)
  ├─ Trade Chart Renderer (Sharp PNG / SVG via /api/mt5/trade-chart)
  └─ Webhook Fallback (POST /api/mt5/webhook)
       │
       ▼ HTTP REST
Telegram Suite (grammy)
  ├─ dispatch-signal (HTML signal card)
  ├─ send-positions / send-direct-positions
  └─ send-position-charts / send-account-growth (Sharp PNG)
```

---

## 2. MT5 Native MCP Client (Ports 22345–22350)

### 2.1 Port Auto-Detection (`lib/mt5/mcp-detector.ts`)
- **Candidate ports**: `22345`, `22346`, `22347`, `22348`, `22349`, `22350`.
- **Multi-port keys**: `resolveMcpApiKey` checks `portKeys[port]` first, then default `apiKey`.
- **Official MarketData Key**: Optional `MT5_MARKET_DATA_KEY` (`mq-...`) for MetaTrader MarketData MCP history.

### 2.2 Environment Setup (`.env.local`)
```bash
MT5_MCP_ENDPOINT="http://127.0.0.1:22345/mcp"
MT5_MCP_API_KEY=""              # Optional MCP auth key
MT5_MARKET_DATA_KEY="mq-..."    # Optional official MetaTrader MarketData key
MT5_WEBHOOK_SECRET=""           # Optional EA webhook auth secret
```

### 2.3 UI Config (`/portfolio`)
Open `/portfolio` -> MT5 / MCP panel:
- View connection status (Connected / Disconnected, broker, login, server).
- Set custom endpoint, candidate ports, default API key, or per-port keys.

---

## 3. Prop Firm Reset Guard (`lib/mt5/prop-firm-reset.ts`)

Tracks daily reset clocks (DST-aware) and drawdown limits:

### 3.1 Supported Firms (`PROP_FIRM_RESET_CONFIGS`)
| Firm | Timezone | Reset Time | Base Mode |
|:---|:---|:---:|:---|
| **Goat Funded Trader** (`goat`) | `America/New_York` | 17:00 EST/EDT | `higher_of_balance_equity`: `max(balance, equity)` at reset; DD subtracted from day start |
| **FTMO** (`ftmo`) | `Europe/Prague` | 00:00 CE(S)T | `starting_balance_minus_fixed_cap`: midnight balance minus fixed % of initial capital |
| **The 5%ers** (`the5ers`) | `Europe/Athens` | 00:00 EET | `higher_of_balance_equity`: `max(balance, equity)` at 00:00 EET; DD subtracted from day start |
| **E8 Markets** (`e8`) | `Europe/Athens` | 00:00 EET | `starting_balance_minus_fixed_cap`: midnight balance minus fixed % of initial capital |
| **Custom** (`custom`) | `America/New_York` | 17:00 NY | `higher_of_balance_equity` |

### 3.2 Alerts (`lib/mt5/risk-calc.ts`)
- **Soft Pause**: Warns before hitting hard daily DD limit (`softPauseExplanationEn` / `ChallengeMeters`). Stop opening risk until next reset.
- **Hard Breach**: Max daily or total DD threshold hit.
- **Closed Day PnL**: Aggregates `closedTrades` closed after `lastResetTime`.

---

## 4. Telegram Bot Suite (`app/api/telegram/*`)

### 4.1 Environment Setup (`.env.local`)
```bash
TELEGRAM_BOT_TOKEN="1234567890:ABCdefGhIJKlmNoPQRstuVWXyz"
TELEGRAM_CHAT_ID="-1001234567890"
```

### 4.2 7 Endpoints
| Endpoint | Method | What it does |
|:---|:---:|:---|
| `/api/telegram/test` | `POST` | Verify bot token & chat ID |
| `/api/telegram/dispatch-signal` | `POST` | Send formatted HTML trade signal card |
| `/api/telegram/send-positions` | `POST` | Send open MT5 positions |
| `/api/telegram/send-direct-positions` | `POST` | Send plain-text open positions |
| `/api/telegram/send-position-charts` | `POST` | Render Sharp PNG chart per open position & send |
| `/api/telegram/send-account-growth` | `POST` | Send account summary + Sharp equity growth PNG |
| `/api/telegram/test-chart` | `POST` | Test Sharp candle chart render & send |

### 4.3 Example: `dispatch-signal`
```bash
curl -X POST http://localhost:3000/api/telegram/dispatch-signal \
  -H "Content-Type: application/json" \
  -d '{
    "symbol": "XAUUSD",
    "timeframe": "M15",
    "type": "BUY_LIMIT",
    "entry": 2650.00,
    "sl": 2642.00,
    "tp": 2670.00,
    "riskReward": "1:2.5",
    "reasoning": "HTF H1 Bullish Trend + M15 NY AM Silver Bullet FVG Rejection."
  }'
```
