[Home](../../README.md) / [Docs Index](../README.md) / [← Operations](../3-operations/workflows.md) / **Brand & Packaging**

# Brand Presets, Packaging, Rust Runtime & Docker

> [!TIP]
> Choose `PUBLIC_BRAND_ID` before building. Keep provider keys, tokens, and SQLite databases outside the web bundle and container image. For standard local setup, start with the [quick start](../../README.md#run-locally).

---

## 1. Brand Presets (`lib/brand/presets.ts`)

| Brand ID | Name | Mark | Accent | Focus |
| :--- | :--- | :--- | :---: | :--- |
| `charterm` *(default)* | Charterm | `stepped-c` | `#10b981` | Flat obsidian `#000000` Stepped C mark |
| `fx-desk` | FX Desk | `candle-bar` | `#2dd4bf` | Teal/cyan FX desk |
| `gridline` | Gridline | `monogram` (`GL`) | `#94a3b8` | Monochrome minimal |
| `pulse-room` | Pulse Room | `pulse-ring` | `#a78bfa` | Session / Killzone pulse |
| `verdant` | Verdant | `leaf-node` | `#a3e635` | Education-first lab |
| `vertex-lab` | Vertex Lab | `vertex` | `#38bdf8` | Multi-TF confluence |

`PUBLIC_BRAND_ID` configures the build (`NEXT_PUBLIC_BRAND_ID` is accepted as fallback). Verify the rendered name and logo mark after rebuilding.

The [display palette](../1-user-guide/overview.md#choose-a-color-palette) is a per-browser preference. Changing it leaves the build preset and installed icons intact.

### Refresh the default icons

1. Keep `STEPPED_C_PATH` in [ProductLogo](../../components/brand/product-logo.tsx) and the [icon generator](../../scripts/generate-brand-icons.ts) in sync. Run `bun run scripts/generate-brand-icons.ts` to regenerate Charterm's SVG and PNG assets in `public/`.
2. Check icon URLs in [the root route](../../src/routes/__root.tsx), [manifest](../../public/manifest.json) and [service worker](../../public/sw.js). When changing icons, update the versioned URLs and worker cache version together.
3. Verify the tab icon and installed app after the worker activates. The [Rust static handler](../../crates/charterm_server/src/http/static_files.rs) sends `Cache-Control: no-cache` for `/sw.js` and `/manifest.json` so browsers revalidate them. The worker still caches static assets, skips `/api/`, and serves the offline page if navigation fails.

---

## 2. Build the intended artifact

```sh
bun run package:brand
bun run package:check
PUBLIC_BRAND_ID=fx-desk bun run package:dist
```

[package-product.mts](../../scripts/package-product.mts) runs hygiene checks, builds the web app, and emits `dist-meta/product.json`. Build the server separately with `bun run build:rust`, or run `bun run build:prod` for both. When deploying from the application root, keep `dist/client`, `public`, `drizzle`, and any enabled companion binaries together.

---

## 3. Docker

The [Dockerfile](../../Dockerfile) compiles the UI and Rust workspace in separate stages and runs `./charterm_server` as the non-root `charterm` user. Pass `--build-arg WITH_LOCAL_AI=0` to skip optional local AI artifacts.

```sh
docker build --build-arg PUBLIC_BRAND_ID=charterm -t charterm:local .
docker run --rm -p 127.0.0.1:3000:3000 -v charterm-data:/app/data charterm:local
```

Supply runtime env vars outside the image. Verify `/healthz`, `/readyz`, a nested SPA route, and persistence across container restart. Always run the [backup procedure](workflows.md#back-up-before-changing-data) before modifying an existing volume.

---

## 4. Refresh the documentation images

> [!IMPORTANT]
> Always capture docs screenshots against synthetic fixture data. The older live CDP capture script expects a configured account and can expose private data.

Install Playwright Chromium once. In terminal 1, build and serve a clean preview:

```sh
bun run build
bun x rsbuild preview --host 127.0.0.1 --port 4173
```

In terminal 2 at the repo root, capture, compose, and verify:

```sh
bun run scripts/capture-docs-fixtures.ts
bun run scripts/compose-docs-showcase.ts
bun run test:docs
```

[capture-docs-fixtures.ts](../../scripts/capture-docs-fixtures.ts) writes intermediate PNGs to gitignored `docs/assets/raw/`. [compose-docs-showcase.ts](../../scripts/compose-docs-showcase.ts) generates **4 showcase composites** and **8 framed screens** (including `demo.png`), each capped at **650 KiB**. Visually inspect charts, theme split, phone layouts, and account labels before committing.

---

## 5. Offline research

The [research index](../README.md#trading-research-in-vietnamese) pairs Markdown with self-contained HTML editions. Preserve original observation dates and re-check provider links whenever updating an edition.

- Run `bash scripts/rebuild-price-action.sh` and `bash scripts/rebuild-prop-firms.sh` where their font and verification helpers are installed.
- Run `python3 scripts/build_cfd_firms_page.py`, which reuses the four-firm HTML as its style source.
- The Vest edition is maintained separately with embedded fonts — cross-check it against its Markdown and test all pages offline before committing.

---

**Back to Docs Index → [Handbook](../README.md)**
