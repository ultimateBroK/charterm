# Đặc tả kỹ thuật — Research Desk + Forex Lab

> **Phiên bản:** 1.2 · **Repo:** `chat-test`  
> **Phạm vi:** Research Desk (App Router) + chat lab (assistant-ui + DeepSeek V4 Flash).  
> **Tính chất:** Giáo dục / heuristic — **không phải hệ thống tín hiệu giao dịch**.  
> **Desk IA / API:** [DASHBOARD.md](./DASHBOARD.md)

---

## 1. Mục tiêu hệ thống

1. **Desk lean** — xem OHLC snapshot, calendar, sessions, SMC **không** qua LLM (`GET /api/desk/*`).
2. **Chat** — hỏi ngôn ngữ tự nhiên; tool-calling + generative UI.
3. **Số liệu thật** — Dukascopy OHLC, Forex Factory week.
4. **modelBrief** — model không được bịa giá/levels/tin.

**Defaults product:** focus symbol **XAUUSD**; thinking ON; `reasoningEffort: max`.

---

## 2. Kiến trúc tổng quan

```
┌────────────────────────── Browser ──────────────────────────┐
│  DashboardShell (nav · DualClock UTC/UTC+7 · settings)      │
│  ├─ Desk pages → GET /api/desk/* → lib/desk → lib/forex     │
│  └─ /chat ChatWorkspace · labToolkit · AssistantRuntime     │
└────────────────────────────┬────────────────────────────────┘
                             │ POST /api/chat
┌────────────────────────────▼────────────────────────────────┐
│  streamText(deepseek-v4-flash)                              │
│  thinking.enabled + reasoningEffort=max (default)           │
│  stopWhen: stepCountIs(10) · maxDuration: 90s               │
│  tools: analyze_forex | compare_forex | economic_calendar   │
│         forex_session | forex_smc | forex_full              │
│         forex_correlation | get_weather | demos             │
└───────────┬─────────────────┬───────────────────┬───────────┘
            │                 │                   │
     Dukascopy OHLC     FF week JSON         Open-Meteo
     (.cache/dukascopy) (.cache/…)
```

| Lớp | Trách nhiệm |
|-----|-------------|
| **Desk UI** `app/(desk)/*`, `components/desk/*` | Overview, watchlist, analyze, calendar, sessions, corr |
| **Desk API** `app/api/desk/*` | Lean REST · no-store prefs/watchlist |
| **Desk domain** `lib/desk/*` | Watchlist, series, smc, corr, prefs, session-now |
| **Chat route** `app/api/chat/route.ts` | Model, system prompt, tools |
| **Tools** `lib/tools/*` | Zod input/output, `execute`, `toModelOutput` |
| **Domain** `lib/forex/*` | Fetch, indicator, SMC, session, calendar, corr |
| **Toolkit** `toolkit/forex.tsx` | Map tool result → React panels |
| **Time** `lib/time/display.ts` | UTC + UTC+7 formatting |

---

## 3. Catalog tool (hợp đồng)

### 3.1 `analyze_forex`

| Trường | Chi tiết |
|--------|----------|
| **Mục đích** | OHLC + chart + metrics + modules cổ điển |
| **Input** | `symbol`, `timeframe?` (m5…d1), `fromDate?`/`toDate?`/`lookbackDays?`, `chartStyle?`, `intent?`, `modules?` |
| **Modules** | `ema` (21/34/89), `pivot_fib`, `sr`, `session` (snapshot mỏng) |
| **Output UI** | Candle/close/range chart, snapshot, levels |
| **modelBrief** | last, OHLC, change%, trend, EMA stack + priceVs + warnings, Fib P/R1–3/S1–3, S/R |
| **Ràng buộc** | EMA auto lookback tối thiểu theo TF; m5 span server-cap ~7 ngày |

### 3.2 `compare_forex`

| Trường | Chi tiết |
|--------|----------|
| **Mục đích** | Relative strength 2–4 cặp (base 100) |
| **Align** | **Timestamp chung** (không slice theo index) |
| **modelBrief** | last + change% + trend từng symbol; partial fail nếu rớt series |

### 3.3 `economic_calendar`

| Trường | Chi tiết |
|--------|----------|
| **Nguồn** | Forex Factory weekly JSON (tuần hiện tại only) |
| **Scope** | `week` \| `today` \| `tomorrow` \| `next_24h` \| `upcoming_high` |
| **Filter** | `currencies`, `symbol` → auto currency, `minImpact`, `fromDate`/`toDate` |
| **Date-only** | `from` = 00:00Z; `to` = **23:59:59.999Z** (EOD) |
| **Cache** | 30 phút |

### 3.4 `forex_session`

| Trường | Chi tiết |
|--------|----------|
| **Default TF** | **m15** (phù hợp killzone / Silver Bullet) |
| **Sessions** | Sydney, Tokyo, London, New York (UTC) |
| **Killzones** | Asian / London Open / NY / London Close (UTC cố định) |
| **Silver Bullet** | 03–04 / 10–11 / 14–15 **America/New_York** (DST-aware) |
| **Overnight** | Khi `lastDayOnly`, giữ phần ngày trước cho cửa sổ wrap (vd Sydney 21–06) |

### 3.5 `forex_smc`

| Trường | Chi tiết |
|--------|----------|
| **Components** | Swings, FVG, BoS/ChoCH, OB/Breaker, Liquidity, Premium/Discount + OTE, optional MTF |
| **OB** | Ưu tiên nến đối ứng (opposing body) trước break |
| **OTE** | Direction-aware theo impulse up/down |
| **MTF** | `htfTimeframe` → bias + confluence narrative |

### 3.6 `forex_full` (orchestrator)

| Trường | Chi tiết |
|--------|----------|
| **Mục đích** | 1 call = SMC ∥ session ∥ calendar |
| **Default** | LTF `m15`, HTF suy ra (m15→h1, h1→h4…), calendar `next_24h` |
| **UI** | Stack 3 panel; partial errors hiển thị amber |
| **Khi dùng** | ICT setup / Silver Bullet / “phân tích đầy đủ” |

### 3.7 `forex_correlation`

| Trường | Chi tiết |
|--------|----------|
| **Method** | Pearson trên log-return |
| **Align** | Timestamp intersection; `alignedBars` trong output |
| **null** | n&lt;3 hoặc zero-variance → `pearson: null` (**không** ghi 0) |

---

## 4. Symbols hỗ trợ

Majors: EURUSD, GBPUSD, USDJPY, USDCHF, AUDUSD, USDCAD, NZDUSD  
Crosses: EURGBP, EURJPY, GBPJPY  
Metals / index: XAUUSD, XAGUSD, DXY  

Alias resolve qua `lib/forex/instruments.ts` (vd “gold” → XAUUSD).

---

## 5. System prompt — hợp đồng hành vi model

Nguồn: `SYSTEM_PROMPT` trong `app/api/chat/route.ts`.

| Quy tắc | Mô tả |
|---------|--------|
| **Routing** | Intent → tool đúng (bảng matrix trong prompt) |
| **Anti-hallucination** | Chỉ số trong modelBrief; tool error → nói rõ |
| **TF** | Không đổi TF user (M15 → m15) |
| **Date** | “13/7” → năm hiện tại UTC inject |
| **Answer template** | Context → Bias → Location → Levels → Risk → Scenarios → Disclaimer |
| **Confidence** | Cao / trung bình / thấp theo confluence + tin |

---

## 6. Giới hạn & non-goals

| Có | Không (chưa) |
|----|----------------|
| OHLC historical + cache | Tick realtime / DOM |
| FF tuần hiện tại | Lịch multi-week / backtest tin |
| Heuristic ICT | Displacement score / Judas / PO3 dedicated |
| Pearson full-window | Rolling correlation / beta |
| Giáo dục setup | Auto lot / broker order |

---

## 7. Kiểm thử

```bash
pnpm test          # unit + integration forex/weather
pnpm typecheck
pnpm exec tsx scripts/forex-tool-smoke.mts   # live execute 10 tools
```

Coverage chính: instruments, EMA/pivot/S-R, sessions+SB, SMC/FVG/OTE/OB, correlation align+null, calendar EOD, analyze_forex live.

---

## 8. File quan trọng

| Path | Vai trò |
|------|---------|
| `app/api/chat/route.ts` | System prompt + tool registry |
| `lib/tools/*.ts` | Tool contracts |
| `lib/forex/**` | Domain logic |
| `toolkit/forex.tsx` | Generative UI |
| `docs/FOREX_WORKFLOW.md` | Pipeline compose |
| `docs/USER_GUIDE.md` | Hướng dẫn người dùng |
| `docs/PROMPT_EXAMPLES.md` | Ví dụ prompt tình huống |

---

## 9. Changelog hardening (1.1)

- Correlation / compare: timestamp align  
- Pearson `null` ≠ 0  
- EMA lookback theo TF  
- modelBrief đầy đủ hơn (R3/S3, OTE, warnings)  
- Calendar toDate EOD; session overnight wrap  
- OTE direction-aware; OB opposing candle  
- `forex_full` + system prompt workflow  
