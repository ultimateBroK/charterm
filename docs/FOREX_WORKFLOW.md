# Forex Analysis Workflow

Chuẩn compose tool cho lab chat (`chat-test`). Heuristic / giáo dục — **không phải lời khuyên đầu tư**.

Tài liệu liên quan: [USER_GUIDE](./USER_GUIDE.md) · [PROMPT_EXAMPLES](./PROMPT_EXAMPLES.md) · [SPEC](./SPEC.md) · [DASHBOARD](./DASHBOARD.md)

---

## Tool groups

| Group | Tools | Role |
|-------|--------|------|
| Classic TA | `analyze_forex`, `compare_forex` | OHLC + EMA / **Fib Auto pivot** / AIO S/R + relative strength |
| ICT structure | `forex_smc` | FVG, BOS/ChoCH, OB, liquidity, PD/OTE, multi-TF |
| Timing | `forex_session` | FX sessions (UTC), **ICT killzones (NY)**, Silver Bullet (NY) |
| News risk | `economic_calendar` | FF week (+ domain FXEmpire client) |
| Orchestrator | `forex_full` | smc ∥ session ∥ calendar (1 call) |
| Basket | `forex_correlation` | Pearson log-return (timestamp-aligned) |

---

## Pipelines

### A — Quick overview
```
analyze_forex(intent=overview, chartStyle=candle)
∥ economic_calendar(scope=next_24h)   # optional
```
**Đời sống:** Check nhiệt độ ngoài trời — chưa cần áo mưa chi tiết.

### B — Classic TA strategy
```
analyze_forex(intent=strategy, modules=[ema,pivot_fib,sr], chartStyle=candle)
# pivot_fib = Fibonacci + Auto TF (≤15m daily, other intraday weekly, d1 monthly)
# sr = AIO pattern zones (fallback swing cluster)
# lookback auto-bumped for EMA89 by TF (h1≥14d, h4≥30d, d1≥90d)
```
**Đời sống:** Bản đồ đường phố + cột mốc km (S/R, pivot).

### C — Full ICT / Silver Bullet (preferred)
```
forex_full(symbol, timeframe=m5|m15, htfTimeframe?, calendarScope=next_24h)
# OR parallel:
forex_smc ∥ forex_session ∥ economic_calendar
```
**Đời sống:** Bản đồ tỉnh (HTF) + phường (LTF) + giờ cao điểm + lịch họp lớn.

### D — News only
```
economic_calendar(scope=today|tomorrow|next_24h|upcoming_high, symbol|currencies)
```
**Đời sống:** Xem lịch họp sếp trước khi “lao ra đường”.

### E / F — Basket & relative strength
```
forex_correlation(symbols[2–6]) ∥ compare_forex(symbols[2–4])
→ deep-dive analyze_forex / forex_smc on lead pair
```
**Đời sống:** Ai đua nhanh (compare) · ai hay đi cùng nhau (correlation).

---

## Desk without chat

Same domain, lean HTTP:

| Need | Endpoint / page |
|------|-----------------|
| Chart + EMA/Fib/S/R | `/analyze` · `GET /api/desk/series` |
| SMC structure | `GET /api/desk/smc` |
| Educational AI blurb | `POST /api/desk/interpret` |
| Sessions / KZ / SB | `/sessions` · `GET /api/desk/session` |
| Data provider | Settings → prefs `dataSource` (`dukascopy` \| `gate`) |

Analyze presets: **Clean** · **Trend** (EMA21+S/R) · **SMC** — see [DASHBOARD.md](./DASHBOARD.md).

---

## Answer template

1. Context (pair, TF, window, data source if relevant)  
2. Bias (EMA stack or MTF confluence)  
3. Location (PD / price vs EMA)  
4. Levels (tool only — Fib Auto, pattern S/R, SMC)  
5. Timing & news risk (KZ NY · SB · calendar)  
6. Scenarios + invalidation  
7. Educational disclaimer  

---

## Anti-patterns

| Sai | Đúng |
|-----|------|
| FVG/OB qua `analyze_forex` | `forex_smc` / `forex_full` |
| SB chỉ bằng module `session` mỏng | `forex_session` (default **m15**) |
| Coi killzone là UTC cố định kiểu SMC cũ | KZ = **America/New_York** (AIO) |
| Bịa số ngoài modelBrief | Chỉ brief + panel UI |
| Bịa tin ngoài feed tuần | Nói “không có trong feed tuần này” |

---

## Accuracy notes

| Area | Behavior |
|------|----------|
| Correlation / compare | Align by **timestamp**, not last-N index |
| Pearson null | Zero variance / n&lt;3 → `null` (not `0`) |
| EMA lookback | Min days by TF so EMA89 can warm up |
| Fib pivots | Auto TF + prior-period HLC; multi-period history on desk chart |
| S/R | AIO pattern default; swing_cluster fallback |
| modelBrief | R3/S3, priceVsEma, warnings, OTE, impulse |
| Calendar `to=YYYY-MM-DD` | End of UTC day `23:59:59.999Z` |
| Session overnight | ~48h window for wrap / NY Asia |
| PD OTE | Direction-aware retracement |
| Order block | Last opposing body before break |

---

## Runtime limits

- `stepCountIs(10)`, `maxDuration=90s`
- m5 span cap ~7d (server)
- Calendar: this week primarily (FF free feed)
- Model sees `modelBrief` via `toModelOutput`; UI still gets full panels/charts

---

## Demo prompts (rút gọn)

Xem bản đầy đủ: **[PROMPT_EXAMPLES.md](./PROMPT_EXAMPLES.md)**

```
Full ICT XAUUSD m15: Silver Bullet + multi-TF h1 + tin 24h.
XAUUSD h1 strategy: ema + pivot_fib + sr, chart nến.
Lịch high impact USD 24h tới.
Correlation XAUUSD EURUSD GBPUSD DXY h1 30 ngày.
So sánh XAUUSD EURUSD GBPUSD 14 ngày.
```
