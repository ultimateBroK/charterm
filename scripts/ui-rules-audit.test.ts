import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import postcss from "postcss";

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    const stat = statSync(fullPath);
    if (stat.isDirectory()) walk(fullPath, out);
    else if (/\.(tsx?|css)$/.test(entry) && !/\.test\./.test(entry)) out.push(fullPath);
  }
  return out;
}

export function scanUiFiles(): Array<{ path: string; content: string; lines: string[] }> {
  const paths = [...walk("src"), ...walk("components"), ...walk("packages/ui/src")]
    .filter((p) => !p.includes("routeTree.gen.ts") && !p.startsWith("components/blog/articles/"))
    .sort();
  return paths.map((path) => {
    const content = readFileSync(path, "utf8");
    return { path, content, lines: content.split("\n") };
  });
}

function collectHits(
  files: ReturnType<typeof scanUiFiles>,
  match: (line: string, file: string, lineIndex: number) => boolean,
): string[] {
  const hits: string[] = [];
  for (const file of files) {
    file.lines.forEach((line, idx) => {
      if (match(line, file.path, idx)) {
        hits.push(`${file.path}:${idx + 1}: ${line.trim().slice(0, 120)}`);
      }
    });
  }
  return hits;
}

function isCommentLine(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.startsWith("//") || trimmed.startsWith("/*") || trimmed.startsWith("*");
}

const files = scanUiFiles();

// Only the transparent sweep on each arrival overlay is a motion cue.
// Keep other declarations (even on the same selector or line) in the audit.
const arrivalAccents = new Map([
  ['.order-ticket-slot[data-order-phase="entering"] .order-ticket-card::after', "var(--ticket-accent, var(--primary)) 14%"],
  [".toast-motion-glint", "var(--toast-color, var(--primary)) 16%"],
]);

function withoutArrivalGlints(css: string): string {
  const root = postcss.parse(css);
  root.walkDecls("background", (decl) => {
    if (decl.parent?.type !== "rule") return;
    const accent = arrivalAccents.get(decl.parent.selector);
    if (!accent) return;
    const sweep = `linear-gradient(90deg, transparent,
      color-mix(in oklab, ${accent}, transparent) 45%,
      color-mix(in oklab, var(--foreground) 7%, transparent) 60%, transparent)`;
    if (decl.value.replace(/\s/g, "") === sweep.replace(/\s/g, "")) {
      decl.value = decl.value.replace("linear-gradient(", "arrival-glint(");
    }
  });
  return root.toString();
}

function withoutExitStampTracking(source: string): string {
  return source.replace(
    /(<span\s+aria-hidden="true"\s+className="order-ticket-exit-stamp [^"]*?) uppercase tracking-wide("(?=\s*>))/g,
    "$1$2",
  );
}

const motionFiles = files.map((file) => {
  if (file.path === "src/globals.css") {
    return { ...file, lines: withoutArrivalGlints(file.content).split("\n") };
  }
  if (file.content.includes("order-ticket-exit-stamp")) {
    return { ...file, lines: withoutExitStampTracking(file.content).split("\n") };
  }
  return file;
});

describe("motion exceptions", () => {
  it("keeps decorative gradients in the audit even on a glint overlay", () => {
    const css = ".toast-motion-glint { background: linear-gradient(red, blue); }";
    expect(withoutArrivalGlints(css)).toBe(css);
  });

  it("only excludes tracking on the aria-hidden exit stamp itself", () => {
    const stamp = '<span aria-hidden="true" className="order-ticket-exit-stamp inline-flex uppercase tracking-wide">';
    const heading = '<span aria-hidden="true" className="uppercase tracking-wide">';
    const visible = stamp.replace('aria-hidden="true" ', "");
    expect(withoutExitStampTracking(stamp + heading + visible)).toBe(
      stamp.replace(" uppercase tracking-wide", "") + heading + visible,
    );
  });
});

describe("30-Rule UI Compliance Guardrails", () => {
  it("#1 no colored left borders (border-l-2 / border-s-2 / border-inline-start-width: 2px)", () => {
    const hits = collectHits(files, (line) => {
      if (isCommentLine(line)) return false;
      return /\bborder-(?:l|s)-(?:[248]|\[[^\]]+\])\b|border-inline-start-width:\s*[2-9]px|border-inline-start:\s*[2-9]px/.test(
        line,
      );
    });
    expect(hits).toEqual([]);
  });

  it("#11/#21 no decorative color gradients outside approved /blog GradientASCII masthead", () => {
    const hits = collectHits(motionFiles, (line, path) => {
      if (isCommentLine(line)) return false;
      // Explicit user-approved decorative accent on /blog masthead only.
      if (path.includes("gradient-ascii")) return false;
      if (path === "components/blog/hub/blog-masthead.tsx" && /GradientASCII|blog-spectrum/.test(line)) {
        return false;
      }
      if (path === "src/globals.css" && /blog-spectrum|radial-gradient\(ellipse at (?:12% 42%|76% 34%|right)/.test(line)) {
        return false;
      }
      if (/\bblog-cover-atmosphere\b|\bblog-cover-halo\b|\bblog-spotlight-atmosphere\b|\bcharterm-door-seam-glow\b/.test(line)) {
        return true;
      }
      if (path.startsWith("components/panelui/")) return false;
      if (/mask-image/.test(line)) return false;
      return /\b(?:bg-gradient-to|bg-linear-to|bg-radial|bg-conic)-[a-z]|linear-gradient\(|radial-gradient\(/.test(
        line,
      );
    });
    expect(hits).toEqual([]);
  });

  it("#22 never use the Sparkles icon", () => {
    const hits = collectHits(files, (line) => {
      if (isCommentLine(line)) return false;
      return /\bSparkles(?:Icon)?\b/.test(line);
    });
    expect(hits).toEqual([]);
  });

  it("#12 emoji are not icons", () => {
    const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{2B50}\u{2B00}-\u{2BFF}]/u;
    const hits = collectHits(files, (line) => {
      if (isCommentLine(line)) return false;
      return emojiRe.test(line);
    });
    expect(hits).toEqual([]);
  });

  it("#13/#10 no non-skeleton animate-pulse / animate-ping in app UI", () => {
    const hits = collectHits(files, (line, path) => {
      if (isCommentLine(line)) return false;
      if (path === "components/ui/skeleton.tsx") return false;
      if (path === "src/globals.css" && /animation-play-state:\s*paused/.test(line)) return false;
      if (path === "src/globals.css" && /\.animate-(?:pulse|ping)/.test(line)) return false;
      if (path === "components/panelui/toast/index.tsx" && /loading\s*\?/.test(line)) return false;
      if (path === "components/panelui/message.tsx" && /caret/.test(line) || (path === "components/panelui/message.tsx" && /after:animate-pulse/.test(line))) return false;
      if (path === "components/panelui/prompt/variants.ts" && /recorderDot:/.test(line)) return false;
      return /\banimate-(?:pulse|ping|bounce)\b|dot="pulse"/.test(line);
    });
    expect(hits).toEqual([]);
  });

  it("#17 zero sub-11px arbitrary font sizes", () => {
    const sub11Re =
      /\btext-\[(?:[0-9]|10)(?:\.[0-9]+)?px\]|\btext-\[0?\.(?:5|53125|59375|625)rem\]/;
    const hits = collectHits(files, (line, path) => {
      if (isCommentLine(line)) return false;
      if (path === "src/globals.css") return false;
      return sub11Re.test(line);
    });
    expect(hits).toEqual([]);
  });

  it("#14 no uppercase wide-tracked eyebrow labels", () => {
    const eyebrowRe =
      /uppercase[^\n"']{0,60}tracking-(?:wide|wider|widest|\[0?\.[0-9])|tracking-(?:wide|wider|widest|\[0?\.[0-9][^\]]*\])[^\n"']{0,60}uppercase/;
    const hits = collectHits(motionFiles, (line, path) => {
      if (isCommentLine(line)) return false;
      if (path.startsWith("components/panelui/")) return false;
      return eyebrowRe.test(line);
    });
    expect(hits).toEqual([]);
  });

  it("#27 zero banned AI buzzwords in visible UI copy", () => {
    const aiRe =
      /\b(?:AI Copilot|Vibe-Trading|Piper Neural|offline neural voice|Insights|Seamless|Supercharge|Revolutionary)\b/;
    const hits = collectHits(files, (line, path) => {
      if (isCommentLine(line)) return false;
      if (path.startsWith("components/panelui/")) return false;
      if (/charterm:open-copilot|import |export /.test(line)) return false;
      return aiRe.test(line);
    });
    expect(hits).toEqual([]);
  });

  it("#19 no silent MOCK_DEMO imports in production UI", () => {
    const hits = collectHits(files, (line) => {
      if (isCommentLine(line)) return false;
      return /\bMOCK_DEMO_(?:ACCOUNT|POSITIONS|HISTORY)\b/.test(line);
    });
    expect(hits).toEqual([]);
  });

  it("#18 no decorative unicode shapes (◆ ▲ ▼ ★ ⚡) in UI chrome", () => {
    const hits = collectHits(files, (line) => {
      if (isCommentLine(line)) return false;
      return /[◆▲▼★⚡↔]/.test(line);
    });
    expect(hits).toEqual([]);
  });
});
