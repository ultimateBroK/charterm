# Research Desk Dashboard

App **Research Desk** cá nhân (không thương mại): product nav + data pages; tab **Chat** ngang hàng.

> Phân tích mang tính **giáo dục / heuristic** — không phải lời khuyên đầu tư.

## Routes

| Path | Nội dung |
|------|----------|
| `/` | **Command desk** — focus hero (XAUUSD), session pulse 24h, market board, calendar strip, status rail |
| `/watchlist` | Bảng H1 + **Edit** symbols (SQLite prefs) |
| `/analyze?symbol=&tf=` | Zoomable TradingChart + presets **Clean / Trend / SMC** + overlays + AI signal + deep-dive tabs |
| `/correlation` | Pearson log-return matrix 2–6 pairs |
| `/calendar` | Economic calendar · Actual \| Forecast \| Previous · timeline |
| `/sessions` | Dual clock UTC/UTC+7 · day map · FX sessions (UTC) · ICT killzones (**America/New_York**) · SB ET |
| `/chat` | Full lab chat (DeepSeek V4 Flash · thinking ON · `reasoningEffort: max`) |
| `/chat?q=...` | Banner + suggestion “From desk” |

## Product defaults

| Knob | Default |
|------|---------|
| Focus symbol | **XAUUSD** (`lib/desk/defaults.ts`) |
| Watchlist order | XAUUSD first, then majors |
| Analyze TF | **m15** (URL `?tf=`) |
| Market data | **Dukascopy** (optional **Gate TradFi** via Settings / prefs) |
| Model | `deepseek-v4-flash` |
| Thinking | ON (client + server) |
| Reasoning effort | `max` (`DEEPSEEK_REASONING_EFFORT`) |
| Background | Dual-theme canvas + optional WebGL aurora (`NEXT_PUBLIC_DESK_AURORA=1`) |
| Surfaces | **Liquid Glass** + dual palette in `app/globals.css` |

## Dual-theme palette

Contrast-first tokens in `app/globals.css` (not raw Tailwind emerald/red).

| Mode | Canvas | Primary | Market |
|------|--------|---------|--------|
| **Dark** | AMOLED black | Soft mint `oklch(0.78 0.13 168)` | brighter bull/bear |
| **Light** | Cool paper | Deep teal `oklch(0.4 0.1 170)` | darker bull/bear |

Utilities: `text-bull`, `text-bear`, `text-warn`, `text-info`, `bg-primary-soft`, `bg-bull/10`…  
Prefer these over `text-emerald-*` / `text-red-*` so light + dark stay readable.

## Liquid Glass

| Utility | Use for |
|---------|---------|
| `glass-surface` | Cards, panels (`DeskCard` default) |
| `glass-elevated` | Sheets, composer, hero / AI cards |
| `glass-nav` | Sidebar, topbar, bottom nav, sticky headers |
| `glass-inset` | Nested wells inside a surface |
| `glass-chip` | Segmented controls, pills, select chrome |
| `glass-solid` | Chart card underlay (readability) |

- Chart **canvas** stays solid; chrome uses glass.
- `prefers-reduced-transparency: reduce` → solid `--card`.

## Analyze IA

Focus stack (top → bottom):

1. **Hero KPI** — Last · Change · Trend · Zone (4 only)
2. **Chart** — `TradingChart` (lightweight-charts) · scroll/zoom · presets + overlays
3. **AI signal** — narrative from `/api/desk/interpret` (educational)
4. **Deep dive tabs** — Bias (default) · Levels · EMA · Structure

### Indicator presets (`lib/desk/indicator-profiles.ts`)

| Preset | Overlays |
|--------|----------|
| **Clean** | None |
| **Trend** | **EMA 21** + **S/R** only |
| **SMC** | Range (PD) · FVG · OB · Liquidity |

Overlays (More): EMA 21/34/89 · **Fib** pivots · S/R · Range · FVG · OB · Liq.  
Visibility saved in `localStorage` key `desk:analyze:indicators:v5` (no custom profile CRUD).

### Chart / levels semantics

| Layer | Behavior |
|-------|----------|
| **Candles** | Stable identity when toggling overlays (no blank reset) |
| **EMA lines** | Autoscale does not steal candle scale |
| **Fib pivots** | Type **Fibonacci**, timeframe **Auto** (AIO Pine): ≤15m→**daily**, other intraday→**weekly**, d1→**monthly**. History segments per period (P / R1–3 / S1–3), P orange · R blue · S red |
| **S/R** | AIO pattern boxes (fallback swing cluster) |

Domain: `lib/forex/indicators/*` · series wiring `lib/desk/series.ts`.

## Multi-platform UI

- **Desktop:** left rail · full-width Analyze · dense tables  
- **Tablet:** collapsible rail  
- **Mobile:** bottom tab bar · hamburger full nav · safe-area · touch ≥44px  
- **Loaders:** [dot/matrix](https://dot-matrix-animations.vercel.app/) 5×5 (`loading` · `thinking` · `radar` · `scan` · `stream` · `pulse`)  
- **Calendar:** table (desk) / compact chips (chat + overview)  
- **Time:** always show **UTC + UTC+7** (`Asia/Ho_Chi_Minh`) where clocks appear  
- **a11y:** `prefers-reduced-motion` freezes loaders; aurora off when reduced-motion; reduced-transparency solidifies glass  

## Sessions tab (logic)

| Layer | Behavior |
|-------|----------|
| **SessionHero** | Strip: UTC · UTC+7 · active session + remaining · KZ · Silver Bullet now |
| **UTC day map** | Two tracks (sessions / killzones) · now needle · hour ticks · UTC+7 row |
| **Window lists** | Active first · dual range labels · progress bar · “Xm left” |
| **FX sessions** | Fixed **UTC**: Sydney (wrap), Tokyo, London, New York |
| **ICT killzones** | **America/New_York** (DST) — AIO Pine: Asia 20:00–00:00, London 02:00–05:00, NY AM 08:30–11:00, NY Lunch 12:00–13:00, NY PM 13:30–16:00. Projected onto UTC map for drawing |
| **Silver Bullet** | **America/New_York** 03–04 / 10–11 / 14–15 (DST-aware) |

Domain math: `lib/forex/sessions/*` + `window-math.ts` (`toUtcClockWindow` for NY→UTC map).

## API desk

| Endpoint | Notes |
|----------|--------|
| `GET /api/desk/watchlist` | `symbols?`, `timeframe?` · default from SQLite prefs · **no-store** |
| `GET /api/desk/calendar` | `scope?`, `currencies?`, `limit?` (FF + FXEmpire path where wired) |
| `GET /api/desk/session` | Active sessions / KZ / SB snapshot |
| `GET /api/desk/series` | Candle + snapshot + indicators (EMA, Fib Auto, S/R) · optional `source` |
| `GET /api/desk/smc` | SMC panel payload (+ optional HTF) |
| `GET /api/desk/correlation` | Pearson matrix |
| `GET/PUT/POST /api/desk/prefs` | Watchlist **and/or** `dataSource` (`dukascopy` \| `gate`) · SQLite · **no-store** |
| `POST /api/desk/interpret` | AI educational signal from series+SMC context |

Client fetch: `hooks/use-desk-fetch.ts` always `cache: "no-store"` + bust query.

Domain: `lib/desk/*` → `lib/forex/*`. Chat tools share the same domain modules.

## Market data sources

| Source | Role |
|--------|------|
| **dukascopy** (default) | Historical OHLC via `dukascopy-node` · cache `.cache/dukascopy/` |
| **gate** | Optional TradFi path (`lib/forex/gate-tradfi.ts`) · select in Settings / prefs |

Resolver: `lib/forex/resolve-source.ts` · types: `lib/forex/data-source.ts`.

## Shell

| Piece | Role |
|-------|------|
| `DashboardShell` | Nav + topbar + safe padding |
| `MobileBottomNav` | Primary tabs &lt; md |
| `DeskTopbar` | DualClock topbar · settings · theme |
| `DeskProviders` | Desk routes (no AI runtime) |
| `ChatWorkspace` | AI runtime only under `/chat` |

## Database

SQLite: `data/chat-lab.sqlite` (gitignored). Built-in `node:sqlite` (ExperimentalWarning filtered in `lib/db/suppress-sqlite-warning.ts`).

| Content | Key |
|---------|-----|
| Chat threads / messages | `chat-lab:*` |
| Watchlist prefs | `desk:watchlist:symbols` |
| Data source prefs | `desk:dataSource` |

```bash
pnpm db:clean   # wipe kv + re-seed XAUUSD-first watchlist
```

## Packaging / brand

See [BRAND.md](./BRAND.md).

```bash
pnpm package:brand
pnpm package:check
pnpm package:dist
docker build -t chat-lab:local .
```
