# Operations: Brand, Packaging, Pixi & Docker

Brand presets, local packaging CLI, Logistic Gate training, Pixi Python tasks, Docker, and PWA.

---

## 1. 6 Brand Presets (`lib/brand/presets.ts`)

| Id | Name | Mark | Accent | Focus |
|:---|:---|:---|:---|:---|
| `charterm` *(default)* | Charterm | `emerald-tile` | `#00df81` | Emerald terminal default |
| `fx-desk` | FX Desk | `candle-bar` | `#2dd4bf` | Teal/cyan FX desk |
| `gridline` | Gridline | `monogram` (`GL`) | `#94a3b8` | Monochrome minimal |
| `pulse-room` | Pulse Room | `pulse-ring` | `#a78bfa` | Session/killzone pulse |
| `verdant` | Verdant | `leaf-node` | `#a3e635` | Education-first lab |
| `vertex-lab` | Vertex Lab | `vertex` | `#38bdf8` | Multi-TF confluence |

Switch brand in `.env.local` without code edits:
```bash
NEXT_PUBLIC_BRAND_ID=fx-desk
# DEFAULT_BRAND_ID=fx-desk
```

List presets:
```bash
bun run package:brand
```

---

## 2. Packaging CLI (`scripts/package-product.mts`)

```bash
bun run package:check   # Validate brand, model defaults, .env.local hygiene
bun run package:brand   # Print all 6 brand presets
bun run package:dist    # Production build + write dist-meta/product.json
```

---

## 3. Offline Playbooks & Logistic Gate

Offline self-contained HTML playbooks in `docs/trading-guide/`:
- `price-action-playbook-2026.html`
- `prop-firm-playbook-2026.html`
- `vest-markets-guide-2026.html`

Train optional Logistic Signal Gate (`models/signal-gate.json` for `lib/signals/gate/`):
```bash
bun run scripts/train-gate.ts
```

---

## 4. Python Environment (`pixi.toml`)

- **Workspace**: `charterm` · **Channel**: `conda-forge` · **Python**: `>=3.13,<3.14`
- **Key libs**: `scrapling[all]`, `trafilatura`, `googlenewsdecoder`, `fastembed`, `nltk`, `smartmoneyconcepts`, `pandas`, `numpy`, `pytorch-cpu`, `transformers`, `safetensors`, `pyarrow`, `graphifyy`, `typesafe-sdk`.

Tasks:
```bash
pixi run fetch-news     # python scripts/fetch_forex_news.py
pixi run scrape         # python scripts/scrape_article.py
pixi run smc-scan       # python scripts/smc_scanner.py
pixi run smc-backtest   # python scripts/smc_backtester.py
```

---

## 5. Docker & PWA

### Docker (`Dockerfile`)
```bash
docker build -t charterm:local .
docker run --rm -p 3000:3000 --env-file .env.local charterm:local
```
Defaults baked in runner: `PORT=3000`, `DEEPSEEK_MODEL=deepseek-flash`, `DEEPSEEK_REASONING_EFFORT=max`. Starts with `bun run start` (`scripts/prod-server.ts`).

### PWA (`public/sw.js`, `public/offline.html`, `components/install-prompt.tsx`)
Open `http://localhost:3000` in Chrome/Edge/Safari and click **Install** to run as standalone app.
