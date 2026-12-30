[Home](../../README.md) / [Docs Index](../README.md) / **Blog authoring**

# Blog Numbering & Editorial Markdown Syntax Standard

All research articles under `components/blog/articles/` use TSX editorial primitives from [`components/blog/blog-article-shell.tsx`](../../components/blog/blog-article-shell.tsx) styled by the `--md-*` typography tokens in [`src/globals.css`](../../src/globals.css).

## Publishing checklist

1. Choose a unique slug in [the post catalog](../../lib/blog/posts-data.ts) and verify the [title registry](../../lib/blog/post-titles.ts). Check the article mapping in [the reader](../../components/blog/blog-post-view.tsx).
2. Open `/blog` and `/blog/<slug>`. Check the cover, reading order, table of contents and internal links. Verify that the heading and diagram labels fit a narrow screen.
3. Run `bun test lib/blog/ components/blog/`. These checks cover catalog and article rendering. Standalone HTML research editions have a [separate workflow](branding-packaging.md#5-offline-research).

## 1. Heading & Numbering Rules

1. **Let `BlogArticleShell` auto-number (`autoNumber` default `true`):**
   - Never hardcode numeric prefixes (`"1. "`, `"1.1. "`, `"01"`, `"P1.1"`) in `SECTIONS[].badge`, `sectionBadge`, or `ArticleSection.title`.
   - When each `Phần X` / `Chương X` contains **1 section**, `generateNumberedSections(..., "auto")` assigns flat `1, 2, 3...`.
   - When at least one `Phần X` / `Chương X` groups **2+ sections**, `auto` mode assigns hierarchical `1.1, 1.2, 2.1...`.
2. **Nest `ArticleSubheading` strictly under its parent `ArticleSection`:**
   - Under Section `2.`, subheadings use `badge="2.1"`, `badge="2.2"` (rendered as `2.1.`, `2.2.`).
   - Under Section `2.1.`, subheadings use `badge="2.1.1"`, `badge="2.1.2"`, or omit `badge`.
   - Use `level={3}` (default, registered in TOC) for major subsections and `level={4}` for minor subsections.
3. **Keep `SECTIONS[].label` and `<ArticleSection title>` aligned:** Never put raw numbers in `ArticleSection.title` or `ArticleSubheading.title`.

## 2. Markdown Syntax → Editorial JSX Mapping

| Markdown Syntax | Required Blog Primitive | Notes |
| :--- | :--- | :--- |
| `## Section` | `<ArticleSection>` | Requires `id`, `title`, `subtitle`, `icon` |
| `###` / `####` | `<ArticleSubheading level={3 \| 4}>` | Renders `h3`/`h4` with consistent serif scale and numeric dot |
| Paragraph | `<ArticleParagraph>` | Adds `data-reading-block` for Focus Mode (`j`/`k`) and `--md-*` measure |
| `- item` / `1. item` | `<ArticleList ordered={...}>` | Adds `data-reading-block`, `ps-5`, and `--md-*` ink/leading |
| `> quote` | `<ArticleQuote>` / `<ArticleCallout>` | Raw `<blockquote className="...border-l-2...">` is forbidden |
| `` `inline` `` | `<code>` | Styled automatically by `.blog-prose :not(pre) > code`; never leave raw `` `...` `` in JSX |
| ```` ```code``` ```` | `<ArticleCodeBlock>` | Includes semantic surface and copy button |
| `---` | `<ArticleDivider />` | Semantic `<hr>` with `border-border-subtle` |
| GFM Table | PanelUI `<Table>` | Use `<Table.Header>`, `<Table.Body>`, `<Table.Row>`, `<Table.Cell>` |
| Operators / Arrows | Unicode `→`, `≤`, `≥`, `×` | Avoid ASCII `->`, `<=`, `>=` in prose so arrows never wrap mid-token |
| Pillar Cards | `<ArticlePillarCard pillarNumber={n} kicker="...">` | Pass numeric `pillarNumber` and optional `kicker` override instead of strings like `"Lặp #1"` |

## 3. Automated Enforcement

Run `bun test components/blog/blog-migration-compliance.test.ts` to verify:
- Unique section numbers aligned with `Phần`/`Chương` eyebrows and zero single-section `X.1` trees.
- `ArticleSubheading` badges strictly nested under their parent `ArticleSection`.
- Zero `01`/`P1.1` legacy badges, raw `border-l-2` blockquotes, or leaked raw Markdown syntax (`**bold**`, `` `code` ``).

**Back to Docs Index → [Handbook](../README.md)**
