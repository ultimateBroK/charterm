# Charterm Design System

Charterm serves active retail and prop-firm traders on desktop and mobile. Keep prices, account identity, and trade direction readable at a glance.

## Screen decisions

- Terminal (`/`) gives the chart the full viewport. Keep the active symbol, interval, and order context visible. The same layout hosts Gate Demo (`/demo`), where the simulated account and order buttons must remain clearly labelled.
- Macro (`/macro`) shows session clocks, killzones, and news risk. Portfolio (`/portfolio`) combines account risk, the journal, and behavioral review. Chat (`/chat`) presents tool results. Blog (`/blog`) uses an editorial reading layout.
- Use the shared `.desk-page-width` constraint (1440px maximum) for Macro, Portfolio, Chat, and Blog. Reuse [PanelUI](components/panelui/) controls and check both compact and wide layouts.

## Surfaces and color

[Global CSS](src/globals.css) defines the semantic tokens. Dark AMOLED Obsidian is the default. The canvas, card, and muted surfaces share black, with hairline borders and subtle changes in secondary, accent, and popover surfaces. Light Bone Paper uses a cool paper canvas with white cards. Keep panels flat and avoid decorative gradients and glows.

Use `--primary` for actions. Reserve `--bull` and `--bear` for direction, actual P&L and populated SL, TP, or liquidation levels. Empty dashes and chrome locks stay neutral. Keep labels and signs visible when color carries meaning.

The [palette registry](lib/desk/color-palette.ts) supplies the display names and chart colors. The values below describe default dark chart candles.

| Palette | Stored ID | Bull | Bear |
| --- | --- | --- | --- |
| Emerald & Crimson (default) | `emerald_crimson` | `#10b981` | `#f03e5e` |
| Emerald & Amber | `emerald_amber` | `#10b981` | `#f97316` |
| Emerald & Gold | `emerald_gold_red` | `#10b981` | `#ef4444` |
| Deep Emerald & Red | `deep_emerald_red` | `#059669` | `#ff3b3b` |

[Startup code](src/routes/__root.tsx) reads `charterm-theme` and the `colorPalette` field of `charterm:settings` before first paint. The root element carries `data-palette`. Keep the startup allowlist, registry, CSS overrides and [chart appearance adapter](lib/desk/chart-appearance.ts) in sync. A custom chart background selects the base theme by luminance. Explicit candle and wick colors take precedence.

## Typography and spacing

Use Inter Variable for labels and controls, JetBrains Mono Variable with `tabular-nums` for prices, timestamps, R-multiples, and P&L, and Source Serif 4 for long-form blog text.

| Role | Token | Size at a 16px root |
| --- | --- | --- |
| Dense annotations | `text-micro` | 11px |
| Captions | `text-caption` | 12px |
| Body | `text-body` | 13px |
| Headings | `text-heading` | 14px |
| Metrics | `text-kpi-sm`, `text-kpi-sub`, `text-kpi-hero` | 16px, 20px, 24px |

The rem scale follows `textScale` (compact 16px, standard 17px, large 18px). Use the shared radius utilities `rounded-sm`, `rounded-md`, `rounded-lg`, `rounded-xl`, and `rounded-2xl`. Overlay stacking follows `--z-toast` (60), `--z-progress` (70), `--z-fullscreen-deck` (80), `--z-overlay` (100), `--z-overlay-nested` (110), and `--z-overlay-top` (120). Check the [display settings](docs/1-user-guide/overview.md#choose-a-color-palette) in both modes when changing a token.

Lay out trade and event metadata in separate spaced cards (`gap-2` grid cells with generous padding) instead of packing multiple label/value pairs onto one tight line. Spell out labels in full (`Commission`, `Gross P&L`, `Swap fee`, `Closed at`, `Entry price`, `Exit price`, `points`, `Win` / `Loss`, `Medium`) instead of cryptic abbreviations (`Comm`, `Gross`, `pts`, `W`/`L`, `TB`, `KZ`).
