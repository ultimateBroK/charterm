[Home](../../README.md) · [Docs Index](../README.md) · [← Workflows](./workflows.md) · **Brand & Packaging**

# Operations: Brand Presets, Packaging, Pixi & Docker

> [!TIP]
> **TL;DR:** Switch between **6 brand presets** with zero code changes, package production builds via `scripts/package-product.mts`, manage the **Pixi Python 3.13** workspace (`kokoro-onnx` + `piper-tts`), deploy with multi-stage Bun Docker, and regenerate docs visuals in 3 commands.

---

## 1. The 6 Brand Presets (`lib/brand/presets.ts`)

| Brand ID | Name | Mark | Primary Accent | Focus |
| :--- | :--- | :--- | :---: | :--- |
| `charterm` *(default)* | Charterm | `emerald-tile` | `#00df81` | Emerald AMOLED terminal default |
| `fx-desk` | FX Desk | `candle-bar` | `#2dd4bf` | Teal/cyan FX desk |
| `gridline` | Gridline | `monogram` (`GL`) | `#94a3b8` | Monochrome minimal |
| `pulse-room` | Pulse Room | `pulse-ring` | `#a78bfa` | Session / Killzone pulse |
| `verdant` | Verdant | `leaf-node` | `#a3e635` | Education-first lab |
| `vertex-lab` | Vertex Lab | `vertex` | `#38bdf8` | Multi-TF confluence |

Switch brands in `.env.local` without editing source files:

```bash
NEXT_PUBLIC_BRAND_ID=fx-desk
# DEFAULT_BRAND_ID=fx-desk
```

---

## 2. Packaging CLI (`scripts/package-product.mts`)

```bash
bun run package:brand   # Print all 6 brand presets
bun run package:check   # Validate brand ID, model defaults, and .env.local secrets hygiene
bun run package:dist    # Production Rsbuild + emit dist-meta/product.json
```

---

## 3. Offline Playbooks & Logistic Signal Gate

Self-contained offline HTML reading pages live in `docs/trading-guide/` (open directly in any browser without a server):
- [`price-action-playbook-2026.html`](../trading-guide/price-action-playbook-2026.html) (synced live at `/playbook`)
- [`prop-firm-playbook-2026.html`](../trading-guide/prop-firm-playbook-2026.html)
- [`vest-markets-guide-2026.html`](../trading-guide/vest-markets-guide-2026.html)
- [`macro-redesign-2026.html`](../trading-guide/macro-redesign-2026.html) (rebuilt via `scripts/build_macro_redesign_page.py`)
- [`portfolio-redesign-2026.html`](../trading-guide/portfolio-redesign-2026.html) (rebuilt via `scripts/build_portfolio_redesign_page.py`)

Train the optional Logistic Signal Gate (`models/signal-gate.json` used by `lib/signals/gate/`):

```bash
bun run scripts/train-gate.ts
```

---

## 4. Python Environment (`pixi.toml`)

- **Workspace**: `charterm` · **Channel**: `conda-forge` · **Platform**: `linux-64` · **Python**: `>=3.13,<3.14`
- **Conda / PyPI Dependencies**: `pytorch-cpu`, `scrapling[all]`, `googlenewsdecoder`, `trafilatura`, `fastembed`, `smartmoneyconcepts`, `pandas`, `numpy`, `typesafe-sdk`, `transformers`, `safetensors`, `kokoro-onnx`, `piper-tts`.

```bash
pixi run fetch-news     # python scripts/fetch_forex_news.py
pixi run scrape         # python scripts/scrape_article.py
pixi run smc-scan       # python scripts/smc_scanner.py
pixi run smc-backtest   # python scripts/smc_backtester.py
```

---

## 5. Multi-Stage Bun Docker & PWA

### 5.1 Docker (`Dockerfile`)

Built on `oven/bun:1` with four stages (`deps`, `prod-deps`, `builder`, `runner`), running non-root as `bunuser` via `bun run start` (`scripts/prod-server.ts` with 64-entry gzip LRU cache and 24/7 MT5 worker boot):

```bash
docker build -t charterm:local .
docker run --rm -p 3000:3000 --env-file .env.local charterm:local
```

Default runner environment variables (override with `-e`): `PORT=3000`, `DEEPSEEK_MODEL=deepseek-flash`, `DEEPSEEK_REASONING_EFFORT=max`.

### 5.2 PWA (`public/sw.js`, `public/offline.html`, `components/install-prompt.tsx`)
Open `http://localhost:3000` in Chrome, Edge, or Safari and click **Install** to launch Charterm as a standalone desktop/mobile app with the `charterm-v2` service worker and institutional AMOLED offline fallback shell.

---

## 6. Docs Visual Refresh & Parity Runbook

Whenever you ship a UI upgrade, new route, new AI tool, or new sound pack, refresh all 12 showcase PNGs and verify 100% documentation parity in three commands (with `bun dev` or `bun run start` running on port `3000`):

```bash
# 1. Capture 10 live HiDPI views (WebGL2 + Dark/Cool Paper Light) into gitignored docs/assets/raw/
pixi run python scripts/capture-docs-screenshots.py

# 2. Compose hero-showcase.png, hubs-showcase.png, theme-split.png & 9 framed screens (<=650 KB each)
bun run scripts/compose-docs-showcase.ts

# 3. Verify links, PNG integrity, file-size cap, and live codebase parity
bun test scripts/verify-docs.test.ts
```

---

**Back to Docs Index → [docs/README.md](../README.md)**
