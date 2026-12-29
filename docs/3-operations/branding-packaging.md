[Home](../../README.md) / [Docs Index](../README.md) / [← Platform Setup](./platform-setup.md) / **Brand & Packaging**

# Operations: Brand Presets, Packaging, Rust Runtime & Docker

> [!TIP]
> **TL;DR:** Switch between **6 brand presets** with zero code changes, package production builds via `scripts/package-product.mts`, build the **`@auroragl/*`** packages (`bun run packages:build`) and **7-crate pure-Rust workspace**, deploy with multi-stage Rust Docker, and regenerate all **11** desktop + mobile docs visuals in 3 commands.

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

## 3. Offline Trading Guides & Logistic Signal Gate

Self-contained offline HTML reading pages live in `docs/trading-guide/` (open directly in any browser without a server):
- [`price-action-market-structure.html`](../trading-guide/price-action-market-structure.html)
- [`vest-markets-guide-2026.html`](../trading-guide/vest-markets-guide-2026.html)
- [`prop-firms-4way-2026.html`](../trading-guide/prop-firms-4way-2026.html) (rebuilt via `scripts/build_prop_firms_page.py`)
- [`quy-cfd-10k-25k-2026.html`](../trading-guide/quy-cfd-10k-25k-2026.html) (rebuilt via `scripts/build_cfd_firms_page.py`)

Train the optional Logistic Signal Gate (`models/signal-gate.json` used by `lib/signals/gate/`):

```bash
bun run scripts/train-gate.ts
```

---

## 4. Pure-Rust Native Workspace (`Cargo.toml`, 7 Crates) & `@auroragl/*` Packages

Build the extracted frontend chart packages first when changing `packages/`:

```bash
bun run packages:build                # Build all @auroragl/* and @charterm/* workspaces
```

Zero Python runtime dependencies: all 7 Rust crates compile cleanly via `cargo build --release --workspace --locked` (`charterm_core` provides `rlib`/`cdylib` SMC & ORB math; `charterm_curl` provides shared `libcurl` HTTP/WS FFI). On Windows, append `.exe` to each binary (`charterm_core.dll` for the `cdylib`); see [Platform Setup](./platform-setup.md) for OS-specific DLL/dylib overrides:

```bash
./target/release/charterm_server      # Axum SPA + API server (Windows: charterm_server.exe)
./target/release/charterm_news        # Forex & macro news aggregator (20 sources)
./target/release/charterm_tts         # Kokoro EN + Piper VI neural TTS worker (dlopen / LoadLibraryExW)
./target/release/charterm_julia       # Local Julia-2-Flash decision meta-filter
./target/release/charterm_ws_bridge   # libcurl FFI WebSocket bridge for Propr
```

---

## 5. Multi-Stage Pure-Rust Docker & PWA

### 5.1 Docker (`Dockerfile`)

Built with `oven/bun:1` (`ui-builder`), `rust:1-slim-bookworm` (`rust-builder`), and `debian:bookworm-slim` (`runner`) with `libcurl4`, `libespeak-ng1`, `espeak-ng-data`, and `libonnxruntime.so`:

```bash
docker build -t charterm:local .
docker run --rm -p 3000:3000 --env-file .env.local charterm:local
```

Default runner environment variables (override with `-e`): `PORT=3000`, `DEEPSEEK_MODEL=deepseek-flash`, `DEEPSEEK_REASONING_EFFORT=max`.

### 5.2 PWA (`public/sw.js`, `public/offline.html`, `components/install-prompt.tsx`)
Open `http://localhost:3000` in Chrome, Edge, or Safari and click **Install** to launch Charterm as a standalone desktop/mobile app with the `charterm-v2` service worker and institutional AMOLED offline fallback shell.

---

## 6. Docs Visual Refresh & Parity Runbook

Whenever you ship a UI upgrade, new route, new AI tool, or new sound pack, refresh all **11** showcase PNGs (desktop + mobile) and verify 100% documentation parity in three commands (with `bun run start:rust` or `bun dev` running on port `3000`):

```bash
# 1. Capture live HiDPI desktop (1440×900 @2x) + mobile (390×844 @2x) views into gitignored docs/assets/raw/
bun run scripts/capture-docs-screenshots.ts

# 2. Compose hero-showcase.png, hubs-showcase.png, theme-split.png, mobile-showcase.png & 7 framed screens (<=650 KB each)
bun run scripts/compose-docs-showcase.ts

# 3. Verify links, PNG integrity, file-size cap, and live codebase parity
bun test scripts/verify-docs.test.ts
```

---

**Back to Docs Index → [docs/README.md](../README.md)**
