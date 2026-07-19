# Research Desk Dashboard

App **Research Desk** cá nhân (không thương mại): product nav + data pages; tab **Chat** ngang hàng.

> Phân tích mang tính **giáo dục / heuristic** — không phải lời khuyên đầu tư.

## Routes

| Path | Nội dung |
|------|----------|
| `/` | **Overview** — KPI focus (default **XAUUSD**), watchlist, session strip, calendar dense |
| `/watchlist` | Bảng H1 + **Edit** symbols (SQLite prefs) |
| `/analyze?symbol=&tf=` | Candle + **SMC** (tabs mobile · resizable split desktop) |
| `/correlation` | Pearson log-return matrix 2–6 pairs |
| `/calendar` | FF calendar · cột **Actual \| Forecast \| Previous** |
| `/sessions` | Dual clock UTC/UTC+7 · day map · window lists · SB ET |
| `/chat` | Full lab chat (DeepSeek V4 Flash · thinking ON · `reasoningEffort: max`) |
| `/chat?q=...` | Banner + suggestion “From desk” |

## Product defaults

| Knob | Default |
|------|---------|
| Focus symbol | **XAUUSD** (`lib/desk/defaults.ts`) |
| Watchlist order | XAUUSD first, then majors |
| Model | `deepseek-v4-flash` |
| Thinking | ON (client + server) |
| Reasoning effort | `max` (`DEEPSEEK_REASONING_EFFORT`) |
| Background | Static emerald AMOLED (`NEXT_PUBLIC_DESK_AURORA=1` bật WebGL) |

## Multi-platform UI

- **Desktop:** left rail · resizable Analyze · dense tables  
- **Tablet:** collapsible rail  
- **Mobile:** bottom tab bar · hamburger full nav · safe-area · touch ≥44px  
- **Loaders:** [dot/matrix](https://dot-matrix-animations.vercel.app/) 5×5 (`loading` · `thinking` · `radar` · `scan` · `stream` · `pulse`)  
- **Calendar:** table (desk) / compact chips (chat + overview)  
- **Time:** always show **UTC + UTC+7** (`Asia/Ho_Chi_Minh`) where clocks appear  
- **a11y:** `prefers-reduced-motion` freezes loaders; aurora off when reduced-motion  

## Sessions tab (logic)

| Layer | Behavior |
|-------|----------|
| **SessionHero** | Strip: UTC · UTC+7 · active session + remaining · KZ · Silver Bullet now |
| **UTC day map** | Two tracks (sessions / killzones) · now needle · hour ticks 1h · labels 3h · UTC+7 row |
| **Window lists** | Active first · dual range labels · progress bar · “Xm left” |
| **Sessions / KZ** | Fixed **UTC** windows (Sydney wraps midnight) |
| **Silver Bullet** | **America/New_York** (DST-aware) |

Domain math: `lib/forex/sessions/*` + `lib/forex/sessions/window-math.ts`.

## API desk

| Endpoint | Notes |
|----------|--------|
| `GET /api/desk/watchlist` | `symbols?`, `timeframe?` · default from SQLite prefs · **no-store** |
| `GET /api/desk/calendar` | `scope?`, `currencies?`, `limit?` |
| `GET /api/desk/session` | Active sessions / KZ / SB snapshot |
| `GET /api/desk/series` | Candle + snapshot |
| `GET /api/desk/smc` | SMC panel payload (+ optional HTF) |
| `GET /api/desk/correlation` | Pearson matrix |
| `GET/PUT/POST /api/desk/prefs` | Watchlist symbols · SQLite key `desk:watchlist:symbols` · **no-store** |

Client fetch: `hooks/use-desk-fetch.ts` always `cache: "no-store"` + bust query.

Domain: `lib/desk/*` → `lib/forex/*`. Chat tools không đổi.

## Shell

| Piece | Role |
|-------|------|
| `DashboardShell` | Nav + topbar + safe padding |
| `MobileBottomNav` | Primary tabs &lt; md |
| `DeskTopbar` | DualClock topbar · settings · theme |
| `DeskProviders` | Desk routes (no AI runtime) |
| `ChatWorkspace` | AI runtime only under `/chat` |

## Database

SQLite: `data/chat-lab.sqlite` (gitignored).

| Content | Key prefix |
|---------|------------|
| Chat threads / messages | `chat-lab:*` |
| Watchlist prefs | `desk:watchlist:symbols` |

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
