<div align="center">

# Charterm Documentation

**Guides, architecture references, operations runbooks, and research editions.**

<p>
  <a href="../README.md"><strong>Project Home</strong></a> ·
  <a href="../README.md#run-locally"><strong>Quick Start</strong></a> ·
  <a href="./1-user-guide/overview.md"><strong>User Guide</strong></a> ·
  <a href="./2-architecture/system-spec.md"><strong>Architecture</strong></a> ·
  <a href="./3-operations/workflows.md"><strong>Operations</strong></a> ·
  <a href="../DESIGN.md"><strong>Design System</strong></a>
</p>

</div>

---

## Use the desk

| Goal | Guide |
| --- | --- |
| Practice a trade in Gate Demo, customize charts, or replay bars | [Terminal and Gate Demo](1-user-guide/overview.md) |
| Check how a break-even stop changes with costs | [Demo swap](1-user-guide/overview.md#adjust-a-demo-stop-for-swap) · [Propr funding and partial closes](1-user-guide/mt5-telegram.md#manage-a-propr-position) |
| Adjust colors, text size, and sound alerts | [Desk & Display](1-user-guide/overview.md#choose-a-color-palette) · [Audio Studio](1-user-guide/overview.md#audio-and-accessibility) |
| Connect MT5, Gate Finance, Propr, or Telegram and check write access | [Connections & Permissions](1-user-guide/mt5-telegram.md) |
| Read Risk Guard limits, the 9-point scorecard, or Shadow Audit exits | [Risk Guard & Shadow Audit](1-user-guide/zen-wellness.md) |
| Run guided Chat prompts and verify the data behind tool cards | [Prompts & Tool Results](1-user-guide/prompts.md) |
| Understand setups, execution models, and no-repaint anchors | [Price Action & Scoring](1-user-guide/concepts.md) |

## Develop Charterm

| Document | Focus |
| --- | --- |
| [System Map](2-architecture/system-spec.md) | End-to-end request flow, module ownership, chart contracts, and Rust companions. |
| [Tools & API Reference](2-architecture/tools-api.md) | Backend endpoints, HTTP methods, SSE/NDJSON streams, and the 12 AI tools. |
| [Storage Reference](2-architecture/database.md) | Application tables, Drizzle migrations, signal state machine, and candle history. |
| [Workspace Guide](../packages/README.md) | Public imports and build commands for `@auroragl/*` and `@charterm/*`. |
| [Chat Chart Adapter](../components/tool-ui/chart/README.md) | Zod schema, PanelUI adapter, and usage example for serialized Chat charts. |
| [Blog Authoring](3-operations/blog-editorial-standard.md) | Editorial components, heading rules, numbering, and publishing checklist. |

## Run and release

1. **[Platform Setup](3-operations/platform-setup.md)** — OS prerequisites, native library paths, Windows commands, and voice overrides.
2. **[Operations](3-operations/workflows.md)** — Health probes, failure diagnosis, SQLite backups, restore checks, and test selection.
3. **[Brand & Packaging](3-operations/branding-packaging.md)** — Brand presets, Docker builds, offline research builds, and screenshot refresh.
4. **[Acceptance Gates](../GATES.md)** — Verification criteria, dated runs, and explicit unverified scope.

## Trading research in Vietnamese

> [!NOTE]
> These offline editions preserve findings at their original publication dates. Verify current fees, drawdown rules, and payout terms directly with each provider before relying on a comparison.

| Chủ đề | Markdown | Offline HTML |
| --- | :---: | :---: |
| Price action và cấu trúc thị trường | [Đọc MD](trading-guide/price-action-market-structure.md) | [Mở HTML](trading-guide/price-action-market-structure.html) |
| So sánh bốn quỹ giao dịch perpetual | [Đọc MD](trading-guide/prop-firms-4way-2026.md) | [Mở HTML](trading-guide/prop-firms-4way-2026.html) |
| Năm quỹ CFD ở quy mô 10K và 25K | [Đọc MD](trading-guide/quy-cfd-10k-25k-2026.md) | [Mở HTML](trading-guide/quy-cfd-10k-25k-2026.html) |
| Vest Markets và Vest Capital | [Đọc MD](trading-guide/vest-markets-guide-2026.md) | [Mở HTML](trading-guide/vest-markets-guide-2026.html) |

---

<div align="center">

<sub><a href="../README.md">← Back to Charterm Home</a> · <a href="./1-user-guide/overview.md">Start with Terminal &amp; Gate Demo →</a></sub>

</div>
