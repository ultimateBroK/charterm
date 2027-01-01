export type MarkdownBlogThemeColor =
  | "blue"
  | "emerald"
  | "amber"
  | "red"
  | "indigo"
  | "purple";

export interface MarkdownSectionMeta {
  id: string;
  label: string;
  icon?: string;
  cat?: string;
}

export interface MarkdownBlogFrontmatter {
  themeColor?: MarkdownBlogThemeColor;
  topicLabel?: string;
  readTime?: string;
  sections: MarkdownSectionMeta[];
}

export type MarkdownBlogBlock =
  | { type: "markdown"; content: string }
  | {
      type: "directive";
      name: string;
      attrs: Record<string, string>;
      body: string;
    };

export interface MarkdownBlogSection {
  id: string;
  title: string;
  subtitle?: string;
  icon?: string;
  cat?: string;
  blocks: MarkdownBlogBlock[];
}

export interface ParsedMarkdownBlog {
  frontmatter: MarkdownBlogFrontmatter;
  introBlocks: MarkdownBlogBlock[];
  sections: MarkdownBlogSection[];
}

const VALID_THEMES = new Set<string>([
  "blue",
  "emerald",
  "amber",
  "red",
  "indigo",
  "purple",
]);

export function slugifyBlogId(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

/**
 * Parse simple key="value" attributes from a directive info string or HTML comment.
 */
export function parseAttrs(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([a-zA-Z0-9_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s]+))/g;
  for (const m of raw.matchAll(re)) {
    attrs[m[1]] = m[2] ?? m[3] ?? m[4] ?? "";
  }
  return attrs;
}

function unquoteYaml(raw: string): string {
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    try {
      if (trimmed.startsWith('"')) return JSON.parse(trimmed) as string;
    } catch {
      // fall through to simple slice
    }
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function parseFrontmatter(raw: string): {
  meta: MarkdownBlogFrontmatter;
  body: string;
} {
  const normalized = raw.replace(/\r\n/g, "\n");
  if (!normalized.startsWith("---\n")) {
    return { meta: { sections: [] }, body: normalized };
  }
  const endIdx = normalized.indexOf("\n---\n", 4);
  if (endIdx === -1) {
    return { meta: { sections: [] }, body: normalized };
  }

  const header = normalized.slice(4, endIdx);
  const body = normalized.slice(endIdx + 5);
  const meta: MarkdownBlogFrontmatter = { sections: [] };

  let inSections = false;
  let currentSec: MarkdownSectionMeta | null = null;

  const flushSec = () => {
    if (currentSec && currentSec.id && currentSec.label) {
      meta.sections.push(currentSec);
    }
    currentSec = null;
  };

  for (const line of header.split("\n")) {
    if (!line.trim() || line.trim().startsWith("#")) continue;

    if (inSections && /^\s+-\s+/.test(line)) {
      flushSec();
      currentSec = { id: "", label: "" };
      const kv = line.replace(/^\s+-\s+/, "").match(/^([a-zA-Z0-9_-]+):\s*(.*)$/);
      if (kv) assignSectionField(currentSec, kv[1], unquoteYaml(kv[2]));
      continue;
    }

    if (inSections && /^\s{2,}/.test(line) && currentSec) {
      const kv = line.trim().match(/^([a-zA-Z0-9_-]+):\s*(.*)$/);
      if (kv) assignSectionField(currentSec, kv[1], unquoteYaml(kv[2]));
      continue;
    }

    flushSec();
    inSections = false;

    const kv = line.match(/^([a-zA-Z0-9_-]+):\s*(.*)$/);
    if (!kv) continue;
    const [, key, rawVal] = kv;
    const val = unquoteYaml(rawVal);

    if (key === "sections") {
      inSections = true;
    } else if (key === "themeColor" && VALID_THEMES.has(val)) {
      meta.themeColor = val as MarkdownBlogThemeColor;
    } else if (key === "topicLabel") {
      meta.topicLabel = val;
    } else if (key === "readTime") {
      meta.readTime = val;
    }
  }
  flushSec();

  return { meta, body };
}

function assignSectionField(target: MarkdownSectionMeta, key: string, value: string): void {
  if (key === "id") target.id = value;
  else if (key === "label") target.label = value;
  else if (key === "icon") target.icon = value;
  else if (key === "cat") target.cat = value;
}

const DIRECTIVE_NAMES = new Set<string>([
  "epigraph",
  "keyfacts",
  "callout",
  "quote",
  "image",
  "pillars",
  "bars",
  "tier-cards",
  "numbered-cards",
  "spec-grid",
  "step-timeline",
  "metric-bars",
  "comparison-split",
  "divider",
  "code",
  "mermaid",
  "math",
  "poll",
  "widget",
]);

function pushMarkdown(blocks: MarkdownBlogBlock[], lines: string[]): void {
  const text = lines.join("\n").trim();
  if (text) {
    blocks.push({ type: "markdown", content: text });
  }
  lines.length = 0;
}

function parseBlocks(lines: string[]): MarkdownBlogBlock[] {
  const blocks: MarkdownBlogBlock[] = [];
  const mdBuf: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fenceMatch = line.match(/^(`{3,})([a-zA-Z0-9_-]+)(?:\s+(.*))?$/);
    if (fenceMatch && DIRECTIVE_NAMES.has(fenceMatch[2])) {
      const fence = fenceMatch[1];
      const name = fenceMatch[2];
      const attrs = parseAttrs(fenceMatch[3] ?? "");
      pushMarkdown(blocks, mdBuf);

      const bodyLines: string[] = [];
      let j = i + 1;
      while (j < lines.length && lines[j].trim() !== fence) {
        bodyLines.push(lines[j]);
        j++;
      }
      blocks.push({
        type: "directive",
        name,
        attrs,
        body: bodyLines.join("\n").trim(),
      });
      i = j;
      continue;
    }

    mdBuf.push(line);
  }
  pushMarkdown(blocks, mdBuf);
  return blocks;
}

export function parseMarkdownBlog(source: string): ParsedMarkdownBlog {
  const { meta, body } = parseFrontmatter(source);
  const lines = body.split("\n");

  const metaById = new Map(meta.sections.map((s) => [s.id, s]));
  const introLines: string[] = [];
  const rawSections: Array<{
    id: string;
    title: string;
    subtitle?: string;
    icon?: string;
    cat?: string;
    lines: string[];
  }> = [];

  let activeSection: (typeof rawSections)[number] | null = null;
  let pendingCommentAttrs: Record<string, string> | null = null;
  let inFence: string | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Track fenced code blocks so "##" inside code/directives never splits a section.
    const fenceToggle = line.match(/^(`{3,})/);
    if (fenceToggle) {
      if (!inFence) inFence = fenceToggle[1];
      else if (line.trim() === inFence) inFence = null;
      (activeSection ? activeSection.lines : introLines).push(line);
      continue;
    }
    if (inFence) {
      (activeSection ? activeSection.lines : introLines).push(line);
      continue;
    }

    const commentMatch = line.match(/^<!--\s*section:\s*(.*?)\s*-->$/);
    if (commentMatch) {
      pendingCommentAttrs = parseAttrs(commentMatch[1]);
      continue;
    }

    const headingMatch = line.match(/^##\s+(.+)$/);
    if (headingMatch) {
      const title = headingMatch[1].trim();
      const attrs = pendingCommentAttrs ?? {};
      pendingCommentAttrs = null;

      const id = attrs.id || slugifyBlogId(title);
      const fm = metaById.get(id);
      activeSection = {
        id,
        title,
        subtitle: attrs.subtitle || undefined,
        icon: attrs.icon || fm?.icon,
        cat: attrs.cat || fm?.cat,
        lines: [],
      };
      rawSections.push(activeSection);
      continue;
    }

    // Flush any stray pending comment if not immediately followed by ##.
    if (pendingCommentAttrs) pendingCommentAttrs = null;

    (activeSection ? activeSection.lines : introLines).push(line);
  }

  return {
    frontmatter: meta,
    introBlocks: parseBlocks(introLines),
    sections: rawSections.map((s) => ({
      id: s.id,
      title: s.title,
      subtitle: s.subtitle,
      icon: s.icon,
      cat: s.cat,
      blocks: parseBlocks(s.lines),
    })),
  };
}
