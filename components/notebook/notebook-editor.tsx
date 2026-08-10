"use client";

import {
  type FC,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import { motion, AnimatePresence } from "motion/react";
import {
  CheckIcon,
  Columns2Icon,
  CopyIcon,
  EyeIcon,
  Link2Icon,
  Link2OffIcon,
  PenIcon,
  SparklesIcon,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { highlight } from "sugar-high";
import mermaid from "mermaid";
import { cn } from "@/lib/utils";
import { useNotebookStore, formatDateDisplay } from "./notebook-store";

import { useTheme } from "next-themes";

type EditorMode = "edit" | "split" | "preview";

type NotebookEditorProps = {
  date: string;
  className?: string;
};

const LANG_DISPLAY: Record<string, string> = {
  js: "JavaScript", javascript: "JavaScript",
  ts: "TypeScript", typescript: "TypeScript",
  tsx: "TSX", jsx: "JSX",
  py: "Python", python: "Python",
  sh: "Shell", bash: "Bash", zsh: "Shell",
  json: "JSON", yaml: "YAML", yml: "YAML", toml: "TOML",
  md: "Markdown", markdown: "Markdown",
  html: "HTML", css: "CSS", sql: "SQL",
  rust: "Rust", go: "Go", java: "Java",
  cpp: "C++", c: "C", cs: "C#", csharp: "C#",
  php: "PHP", ruby: "Ruby", swift: "Swift", kotlin: "Kotlin",
  mermaid: "Mermaid",
  diff: "Diff", text: "Text", txt: "Text", log: "Log",
  csv: "CSV", xml: "XML", graphql: "GraphQL",
  dockerfile: "Dockerfile", nginx: "Nginx", r: "R",
};

let mermaidInitialized = false;

const MermaidBlock = memo(({ code }: { code: string }) => {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const isDark = typeof window !== "undefined" && document.documentElement.classList.contains("dark");

  const [svg, setSvg] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const idRef = useRef(`mermaid-${Math.random().toString(36).slice(2, 9)}`);

  useEffect(() => {
    mermaid.initialize({
      startOnLoad: false,
      theme: isDark ? "dark" : "default",
      securityLevel: "loose",
      fontFamily: "inherit",
    });
    mermaidInitialized = true;

    let isMounted = true;
    const renderDiagram = async () => {
      if (!code.trim()) return;
      try {
        setError(null);
        const { svg: renderedSvg } = await mermaid.render(idRef.current, code.trim());
        if (isMounted) {
          setSvg(renderedSvg);
        }
      } catch (err) {
        if (isMounted) {
          setError(isVi ? "Cú pháp Mermaid chưa hoàn chỉnh hoặc đang chỉnh sửa..." : "Incomplete or editing Mermaid syntax...");
        }
      }
    };

    renderDiagram();

    return () => {
      isMounted = false;
    };
  }, [code, isDark, isVi]);

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [code]);

  return (
    <div className="group relative my-5 overflow-hidden rounded-2xl border border-emerald-500/30 bg-card/80 dark:bg-card/60 shadow-sm backdrop-blur-md">
      <div className="flex items-center justify-between border-b border-border/30 bg-muted/40 px-4 py-2 text-xs">
        <span className="flex items-center gap-1.5 font-mono text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
          <SparklesIcon className="size-3.5 text-emerald-600 dark:text-emerald-400" />
          Mermaid Diagram
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1 rounded-md bg-muted/60 px-2 py-1 text-[11px] font-medium text-muted-foreground transition-all hover:bg-muted hover:text-foreground"
        >
          {copied ? (
            <>
              <CheckIcon className="size-3 text-emerald-600 dark:text-emerald-400" />
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{isVi ? "Đã chép" : "Copied"}</span>
            </>
          ) : (
            <>
              <CopyIcon className="size-3" />
              <span>{isVi ? "Sao chép code" : "Copy code"}</span>
            </>
          )}
        </button>
      </div>

      <div className="p-4 overflow-x-auto flex items-center justify-center min-h-[120px]">
        {error ? (
          <div className="flex flex-col items-center gap-2 text-center py-4 w-full">
            <span className="text-xs text-amber-600 dark:text-amber-500/90 italic">{error}</span>
            <pre className="text-xs font-mono bg-muted/60 dark:bg-zinc-950 p-3 rounded-lg text-foreground dark:text-zinc-300 max-w-full overflow-x-auto text-left w-full border border-border/40">
              {code}
            </pre>
          </div>
        ) : svg ? (
          <div
            ref={containerRef}
            className="mermaid-svg-container w-full flex justify-center [&_svg]:max-w-full [&_svg]:h-auto text-foreground"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        ) : (
          <div className="flex items-center gap-2 text-xs text-muted-foreground animate-pulse">
            {isVi ? "Đang tải sơ đồ Mermaid..." : "Loading Mermaid diagram..."}
          </div>
        )}
      </div>
    </div>
  );
});
MermaidBlock.displayName = "MermaidBlock";

const PreBlock = memo(({ children }: any) => {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const [copied, setCopied] = useState(false);

  const codeElement = Array.isArray(children) ? children[0] : children;
  const rawCode = codeElement?.props?.children;
  const className = codeElement?.props?.className || "";
  const match = /language-(\w+)/.exec(className);
  const language = match ? match[1] : "";

  const codeString = useMemo(() => {
    if (typeof rawCode === "string") return rawCode.replace(/\n$/, "");
    if (Array.isArray(rawCode)) return rawCode.join("").replace(/\n$/, "");
    return String(rawCode || children || "").replace(/\n$/, "");
  }, [rawCode, children]);

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(codeString);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [codeString]);

  if (language.toLowerCase() === "mermaid") {
    return <MermaidBlock code={codeString} />;
  }

  let highlightedHtml = "";
  try {
    if (codeString && language !== "text" && language !== "txt") {
      highlightedHtml = highlight(codeString);
    }
  } catch {
    highlightedHtml = "";
  }

  const langLabel = LANG_DISPLAY[language.toLowerCase()] || language || "code";

  return (
    <div className="group relative my-4 overflow-hidden rounded-2xl border border-border/60 bg-muted/40 dark:bg-zinc-950/90 shadow-sm">
      <div className="flex items-center justify-between border-b border-border/40 bg-muted/70 dark:bg-zinc-900/90 px-3.5 py-1.5 text-xs text-muted-foreground dark:text-zinc-400">
        <span className="font-mono text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
          {langLabel}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1 rounded-md bg-muted/60 dark:bg-zinc-800/60 px-2 py-1 text-[11px] font-medium text-foreground/80 dark:text-zinc-300 transition-all hover:bg-muted dark:hover:bg-zinc-700 hover:text-foreground dark:hover:text-white"
        >
          {copied ? (
            <>
              <CheckIcon className="size-3 text-emerald-600 dark:text-emerald-400" />
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{isVi ? "Đã chép" : "Copied"}</span>
            </>
          ) : (
            <>
              <CopyIcon className="size-3" />
              <span>{isVi ? "Sao chép" : "Copy"}</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-foreground dark:text-zinc-100 scrollbar-thin">
        {highlightedHtml ? (
          <code dangerouslySetInnerHTML={{ __html: highlightedHtml }} className="font-mono text-xs" />
        ) : (
          children
        )}
      </pre>
    </div>
  );
});
PreBlock.displayName = "PreBlock";

const markdownComponents = {
  h1: ({ node, children, ...props }: any) => (
    <h1
      data-line={node?.position?.start?.line}
      className="mb-4 mt-6 first:mt-0 border-b border-border/40 pb-2 text-2xl font-extrabold tracking-tight text-foreground bg-gradient-to-r from-foreground via-foreground to-emerald-500/80 bg-clip-text"
      {...props}
    >
      {children}
    </h1>
  ),
  h2: ({ node, children, ...props }: any) => (
    <h2
      data-line={node?.position?.start?.line}
      className="mb-3 mt-5 first:mt-0 border-b border-border/30 pb-1.5 text-xl font-bold tracking-tight text-foreground"
      {...props}
    >
      {children}
    </h2>
  ),
  h3: ({ node, children, ...props }: any) => (
    <h3
      data-line={node?.position?.start?.line}
      className="mb-2 mt-4 first:mt-0 text-lg font-semibold tracking-tight text-foreground"
      {...props}
    >
      {children}
    </h3>
  ),
  h4: ({ node, children, ...props }: any) => (
    <h4
      data-line={node?.position?.start?.line}
      className="mb-2 mt-3 first:mt-0 text-base font-semibold text-foreground"
      {...props}
    >
      {children}
    </h4>
  ),
  p: ({ node, children, ...props }: any) => (
    <p
      data-line={node?.position?.start?.line}
      className="mb-3 first:mt-0 text-sm leading-relaxed text-foreground/90"
      {...props}
    >
      {children}
    </p>
  ),
  ul: ({ node, children, ...props }: any) => (
    <ul
      data-line={node?.position?.start?.line}
      className="mb-3 first:mt-0 list-disc space-y-1 pl-6 text-sm leading-relaxed text-foreground/90"
      {...props}
    >
      {children}
    </ul>
  ),
  ol: ({ node, children, ...props }: any) => (
    <ol
      data-line={node?.position?.start?.line}
      className="mb-3 first:mt-0 list-decimal space-y-1 pl-6 text-sm leading-relaxed text-foreground/90"
      {...props}
    >
      {children}
    </ol>
  ),
  li: ({ children, ...props }: any) => (
    <li className="leading-relaxed" {...props}>
      {children}
    </li>
  ),
  blockquote: ({ node, children, ...props }: any) => (
    <blockquote
      data-line={node?.position?.start?.line}
      className="mb-3 first:mt-0 border-l-4 border-emerald-500 bg-emerald-500/5 px-4 py-3 italic text-sm text-foreground/85 rounded-r-xl shadow-xs"
      {...props}
    >
      {children}
    </blockquote>
  ),
  code: ({ className, children, ...props }: any) => (
    <code
      className={cn(
        "rounded-md bg-emerald-500/10 px-1.5 py-0.5 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400 border border-emerald-500/20",
        className,
      )}
      {...props}
    >
      {children}
    </code>
  ),
  pre: ({ node, ...props }: any) => (
    <div data-line={node?.position?.start?.line} className="first:mt-0">
      <PreBlock {...props} />
    </div>
  ),
  img: ({ node, src, alt, ...props }: any) => {
    if (!src) return null;
    return (
      <img
        data-line={node?.position?.start?.line}
        src={src}
        alt={alt || ""}
        className="my-2 inline-block max-h-[220px] sm:max-h-[250px] w-auto h-auto object-contain rounded-xl border border-border/40 shadow-sm mr-2 align-middle first:mt-0"
        {...props}
      />
    );
  },
  a: ({ href, children, ...props }: any) => (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="font-medium text-emerald-600 underline underline-offset-4 hover:text-emerald-500 dark:text-emerald-400 transition-colors"
      {...props}
    >
      {children}
    </a>
  ),
  table: ({ node, children, ...props }: any) => (
    <div
      data-line={node?.position?.start?.line}
      className="mb-4 first:mt-0 overflow-hidden rounded-xl border border-border/50 shadow-xs"
      {...props}
    >
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm text-foreground" {...props}>
          {children}
        </table>
      </div>
    </div>
  ),
  th: ({ children, ...props }: any) => (
    <th className="border-b border-border/40 bg-muted/70 px-4 py-2.5 font-bold text-xs uppercase tracking-wider text-muted-foreground" {...props}>
      {children}
    </th>
  ),
  td: ({ children, ...props }: any) => (
    <td className="border-b border-border/20 px-4 py-2.5 text-sm" {...props}>
      {children}
    </td>
  ),
  hr: ({ node, ...props }: any) => <hr data-line={node?.position?.start?.line} className="my-6 first:mt-0 border-border/40" {...props} />,
  div: ({ node, className, children, "data-container": containerType, "data-title": containerTitle, ...props }: any) => {
    if (containerType) {
      const isWarning = containerType === "warning" || containerType === "caution" || containerType === "danger";
      return (
        <div
          data-line={node?.position?.start?.line}
          className={cn(
            "my-4 rounded-2xl p-4 border text-sm shadow-xs backdrop-blur-md",
            isWarning
              ? "bg-amber-500/10 border-amber-500/30 text-amber-900 dark:text-amber-200"
              : "bg-emerald-500/10 border-emerald-500/30 text-emerald-900 dark:text-emerald-200"
          )}
          {...props}
        >
          {containerTitle && (
            <div className="font-bold mb-1.5 text-xs uppercase tracking-wider opacity-90 flex items-center gap-1.5">
              <span>{containerTitle}</span>
            </div>
          )}
          <div className="italic leading-relaxed">{children}</div>
        </div>
      );
    }
    return (
      <div data-line={node?.position?.start?.line} className={className} {...props}>
        {children}
      </div>
    );
  },
  abbr: ({ title, children, ...props }: any) => (
    <abbr
      title={title}
      className="underline decoration-dotted decoration-emerald-500 underline-offset-4 cursor-help font-medium text-foreground"
      {...props}
    >
      {children}
    </abbr>
  ),
  dl: ({ node, children, ...props }: any) => (
    <dl data-line={node?.position?.start?.line} className="my-3 space-y-1.5" {...props}>
      {children}
    </dl>
  ),
  dt: ({ children, ...props }: any) => (
    <dt className="font-bold text-sm text-foreground mt-2" {...props}>
      {children}
    </dt>
  ),
  dd: ({ children, ...props }: any) => (
    <dd className="ml-4 text-sm text-foreground/90 mb-2 leading-relaxed" {...props}>
      {children}
    </dd>
  ),
  sup: ({ children, ...props }: any) => (
    <sup className="text-[11px] align-super font-semibold text-emerald-600 dark:text-emerald-400 px-0.5" {...props}>
      {children}
    </sup>
  ),
  sub: ({ children, ...props }: any) => (
    <sub className="text-[11px] align-sub font-semibold text-emerald-600 dark:text-emerald-400 px-0.5" {...props}>
      {children}
    </sub>
  ),
  ins: ({ children, ...props }: any) => (
    <ins className="underline decoration-emerald-500 underline-offset-4 decoration-2 font-medium text-foreground" {...props}>
      {children}
    </ins>
  ),
  mark: ({ children, ...props }: any) => (
    <mark className="rounded-md bg-amber-400/25 dark:bg-amber-400/20 px-1.5 py-0.5 font-medium text-amber-900 dark:text-amber-200 border border-amber-500/30 shadow-xs" {...props}>
      {children}
    </mark>
  ),
  del: ({ children, ...props }: any) => (
    <del className="line-through text-muted-foreground/70" {...props}>
      {children}
    </del>
  ),
  section: ({ className, children, ...props }: any) => {
    if (className?.includes("footnotes")) {
      return (
        <section className="mt-8 border-t border-border/40 pt-4 text-xs text-muted-foreground" {...props}>
          <h4 className="mb-2 font-bold text-foreground uppercase tracking-wider text-[11px]">Footnotes</h4>
          {children}
        </section>
      );
    }
    return <section className={className} {...props}>{children}</section>;
  },
};

const EMOJI_MAP: Record<string, string> = {
  wink: "😉",
  cry: "😢",
  laughing: "😆",
  yum: "😋",
  smile: "😄",
  grinning: "😀",
  heart: "❤️",
  thumbsup: "👍",
  thumbsdown: "👎",
  fire: "🔥",
  star: "⭐",
  rocket: "🚀",
  tada: "🎉",
  check: "✅",
  x: "❌",
  warning: "⚠️",
  bulb: "💡",
  100: "💯",
  eyes: "👀",
  cat: "🐱",
  sparkles: "✨",
  pray: "🙏",
  sunglasses: "😎",
  blush: "😊",
  joy: "😂",
  sweat_smile: "😅",
  rofl: "🤣",
  thinking: "🤔",
  confused: "😕",
  cool: "😎",
  imp: "😈",
  alien: "👽",
  robot: "🤖",
  poop: "💩",
  raised_hands: "🙌",
  clap: "👏",
};

function parseExtendedMarkdown(raw: string): string {
  if (!raw) return "";

  // 1. Transform Custom Containers ::: warning ... :::
  let result = raw.replace(
    /:::\s*([a-zA-Z0-9_-]+)?\s*(.*?)\n([\s\S]*?)\n:::/g,
    (_, type = "warning", title = "", content = "") => {
      const typeLower = type.toLowerCase();
      return `<div data-container="${typeLower}" data-title="${title.trim()}">${content.trim()}</div>`;
    }
  );

  // 2. Transform Abbreviations *[ABBR]: Definition
  const abbrs: Record<string, string> = {};
  result = result.replace(/^\*\[([^\]]+)\]:\s*(.+)$/gm, (_, abbr, def) => {
    abbrs[abbr.trim()] = def.trim();
    return "";
  });

  for (const [abbr, def] of Object.entries(abbrs)) {
    const regex = new RegExp(`\\b(${abbr})\\b`, "g");
    result = result.replace(regex, `<abbr title="${def}">${abbr}</abbr>`);
  }

  // 3. Transform Definition Lists (Term \n : Definition)
  result = result.replace(
    /^([^\n\:\~\`\#\-\*\>\<\s].+?)\n\s*[\:\~]\s*(.+?)$/gm,
    `<dl><dt>$1</dt><dd>$2</dd></dl>`
  ).replace(/<\/dl>\s*<dl>/g, "");

  // 4. Transform Inline Tokens outside Code Blocks
  const parts = result.split(/(```[\s\S]*?```|`[^`\n]+`)/g);

  return parts
    .map((part, index) => {
      if (index % 2 === 1) return part;

      let subResult = part;

      subResult = subResult.replace(/:([a-zA-Z0-9_+-]+):/g, (match, code) => {
        return EMOJI_MAP[code] || match;
      });

      subResult = subResult
        .replace(/:\-\)/g, "🙂")
        .replace(/:\-\(/g, "🙁")
        .replace(/8-\)/g, "😎")
        .replace(/;\)/g, "😉")
        .replace(/:\-D/g, "😃")
        .replace(/:\-P/g, "😛");

      subResult = subResult.replace(/\^([^\^\n]+)\^/g, "<sup>$1</sup>");
      subResult = subResult.replace(/~([^~\n]+)~/g, "<sub>$1</sub>");
      subResult = subResult.replace(/\+\+([^\+\n]+)\+\+/g, "<ins>$1</ins>");
      subResult = subResult.replace(/==([^=\n]+)==/g, "<mark>$1</mark>");

      return subResult;
    })
    .join("");
}

export const NotebookEditor: FC<NotebookEditorProps> = memo(({ date, className }) => {
  const { locale } = useI18n();
  const isVi = locale === "vi";
  const entries = useNotebookStore((s) => s.entries);
  const setEntry = useNotebookStore((s) => s.setEntry);

  const entryContent = useMemo(() => entries[date]?.content ?? "", [entries, date]);

  const [localContent, setLocalContent] = useState(entryContent);
  const [debouncedContent, setDebouncedContent] = useState(entryContent);
  const [mode, setMode] = useState<EditorMode>("split");
  const [syncScroll, setSyncScroll] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const activePaneRef = useRef<"editor" | "preview" | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const targetScrollRef = useRef<{ pane: "editor" | "preview"; top: number } | null>(null);
  const pendingScrollRef = useRef<{ pane: "editor" | "preview"; top: number } | null>(null);
  const loopRunningRef = useRef(false);
  const programmaticTopRef = useRef<number | null>(null);
  const lineMapRef = useRef<Array<{ line: number; top: number }>>([]);
  const metricsRef = useRef({ charWidth: 8.41, lineHeight: 22.75 });
  const computeTargetRef = useRef<(pending: { pane: "editor" | "preview"; top: number }) => void>(() => {});

  useEffect(() => {
    setLocalContent(entryContent);
  }, [date, entryContent]);

  // Phase D: debounce preview re-render while typing so long docs don't jank
  useEffect(() => {
    if (mode === "edit") {
      setDebouncedContent(localContent);
      return;
    }
    const t = setTimeout(() => setDebouncedContent(localContent), 150);
    return () => clearTimeout(t);
  }, [localContent, mode]);

  const handleChange = useCallback(
    (val: string) => {
      setLocalContent(val);
      setIsSaving(true);
      clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        setEntry(date, val);
        setIsSaving(false);
      }, 800);
    },
    [date, setEntry],
  );

  useEffect(() => {
    return () => clearTimeout(debounceRef.current);
  }, []);

  // ── Phase A: measure real textarea metrics (actual font, not hard-coded) ──
  const measureMetrics = useCallback((ta: HTMLTextAreaElement) => {
    const cs = getComputedStyle(ta);
    const lineHeight = parseFloat(cs.lineHeight) || 22.75;
    const ctx = document.createElement("canvas").getContext("2d");
    if (!ctx) {
      metricsRef.current = { charWidth: 8.41, lineHeight };
      return;
    }
    ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const sample = (ta.value || "M").replace(/\s+/g, " ").slice(0, 300) || "M";
    const width = ctx.measureText(sample).width;
    metricsRef.current = {
      charWidth: Math.max(width / sample.length, 4),
      lineHeight,
    };
  }, []);

  // ── Phase A: cached [data-line] position map, rebuilt only on content/layout change ──
  useEffect(() => {
    if (mode === "edit") return;
    let cancelled = false;

    const rebuild = () => {
      if (cancelled) return;
      const preview = previewRef.current;
      if (!preview) return;
      const textarea = textareaRef.current;
      if (textarea) measureMetrics(textarea);

      const raw = Array.from(preview.querySelectorAll<HTMLElement>("[data-line]"))
        .map((el) => ({
          line: parseInt(el.getAttribute("data-line") || "1", 10),
          top: el.offsetTop - preview.offsetTop,
        }))
        .filter((el) => !isNaN(el.line))
        .sort((a, b) => a.top - b.top);

      const lineElements: Array<{ line: number; top: number }> = [];
      let lastLine = -1;
      let lastTop = -1;
      for (const el of raw) {
        if (el.line > lastLine && el.top >= lastTop) {
          lineElements.push(el);
          lastLine = el.line;
          lastTop = el.top;
        }
      }
      lineMapRef.current = lineElements;
    };

    const rafId = requestAnimationFrame(() => requestAnimationFrame(rebuild));
    const ro = new ResizeObserver(rebuild);
    const textarea = textareaRef.current;
    const preview = previewRef.current;
    if (textarea) ro.observe(textarea);
    if (preview) ro.observe(preview);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [debouncedContent, mode, measureMetrics]);

  // Cancel in-flight sync when the feature or mode is left
  useEffect(() => {
    targetScrollRef.current = null;
    pendingScrollRef.current = null;
  }, [mode, syncScroll]);

  // ── Target computation: editor ↔ preview (runs once per user scroll frame) ──
  useEffect(() => {
    computeTargetRef.current = (pending) => {
      const textarea = textareaRef.current;
      const preview = previewRef.current;
      if (!textarea || !preview) return;

      const textareaMax = textarea.scrollHeight - textarea.clientHeight;
      const previewMax = preview.scrollHeight - preview.clientHeight;
      if (textareaMax <= 0 || previewMax <= 0) return;

      const lines = localContent.split("\n");
      const totalLines = Math.max(lines.length, 1);
      const lineMap = lineMapRef.current;

      if (pending.pane === "editor") {
        const { charWidth, lineHeight } = metricsRef.current;
        const availableWidth = Math.max(textarea.clientWidth - 32, 120);
        const approxCharsPerLine = Math.max(Math.floor(availableWidth / charWidth), 15);

        let currentPixelTop = 0;
        let visibleTopLine = 1;
        for (let i = 0; i < lines.length; i++) {
          const visualLines = Math.max(1, Math.ceil(lines[i].length / approxCharsPerLine));
          const linePixelHeight = visualLines * lineHeight;
          if (currentPixelTop + linePixelHeight >= pending.top) {
            visibleTopLine = i + 1 + (pending.top - currentPixelTop) / linePixelHeight;
            break;
          }
          currentPixelTop += linePixelHeight;
        }

        if (lineMap.length > 0) {
          const firstEl = lineMap[0];
          const lastEl = lineMap[lineMap.length - 1];

          if (visibleTopLine <= firstEl.line) {
            const ratio = Math.max(0, (visibleTopLine - 1) / Math.max(firstEl.line - 1, 1));
            targetScrollRef.current = { pane: "preview", top: Math.max(0, ratio * firstEl.top) };
            return;
          }

          if (visibleTopLine >= lastEl.line) {
            const remainingLines = Math.max(totalLines - lastEl.line, 1);
            const lineProgress = Math.min(1, Math.max(0, (visibleTopLine - lastEl.line) / remainingLines));
            targetScrollRef.current = {
              pane: "preview",
              top: Math.min(previewMax, lastEl.top + lineProgress * (previewMax - lastEl.top)),
            };
            return;
          }

          for (let i = 0; i < lineMap.length - 1; i++) {
            const prevEl = lineMap[i];
            const nextEl = lineMap[i + 1];
            if (visibleTopLine >= prevEl.line && visibleTopLine <= nextEl.line) {
              const lineSpan = nextEl.line - prevEl.line;
              const lineProgress = lineSpan > 0 ? (visibleTopLine - prevEl.line) / lineSpan : 0;
              const calculatedTop = prevEl.top + lineProgress * (nextEl.top - prevEl.top);
              targetScrollRef.current = { pane: "preview", top: Math.min(Math.max(calculatedTop, 0), previewMax) };
              return;
            }
          }
        }

        targetScrollRef.current = {
          pane: "preview",
          top: Math.min(Math.max((pending.top / textareaMax) * previewMax, 0), previewMax),
        };
        return;
      }

      // preview → editor
      const averageLineHeight = textarea.scrollHeight / totalLines;

      if (lineMap.length > 0) {
        const firstEl = lineMap[0];
        const lastEl = lineMap[lineMap.length - 1];

        if (pending.top <= firstEl.top) {
          const ratio = firstEl.top > 0 ? pending.top / firstEl.top : 0;
          const targetLine = 1 + ratio * (firstEl.line - 1);
          targetScrollRef.current = {
            pane: "editor",
            top: Math.min(Math.max(0, (targetLine - 1) * averageLineHeight), textareaMax),
          };
          return;
        }

        if (pending.top >= lastEl.top) {
          const remainingDist = Math.max(previewMax - lastEl.top, 1);
          const progress = Math.min(1, Math.max(0, (pending.top - lastEl.top) / remainingDist));
          const targetLine = lastEl.line + progress * (totalLines - lastEl.line);
          targetScrollRef.current = {
            pane: "editor",
            top: Math.min((targetLine - 1) * averageLineHeight, textareaMax),
          };
          return;
        }

        for (let i = 0; i < lineMap.length - 1; i++) {
          const prevEl = lineMap[i];
          const nextEl = lineMap[i + 1];
          if (pending.top >= prevEl.top && pending.top <= nextEl.top) {
            const distSpan = nextEl.top - prevEl.top;
            const progress = distSpan > 0 ? (pending.top - prevEl.top) / distSpan : 0;
            const targetLine = prevEl.line + progress * (nextEl.line - prevEl.line);
            targetScrollRef.current = {
              pane: "editor",
              top: Math.min(Math.max((targetLine - 1) * averageLineHeight, 0), textareaMax),
            };
            return;
          }
        }
      }

      targetScrollRef.current = {
        pane: "editor",
        top: Math.min(Math.max((pending.top / previewMax) * textareaMax, 0), textareaMax),
      };
    };
  }, [localContent]);

  // ── Phase B: on-demand rAF loop — compute + smooth lerp, idles when done ──
  const tick = useCallback(() => {
    const pending = pendingScrollRef.current;
    if (pending) {
      pendingScrollRef.current = null;
      computeTargetRef.current(pending);
    }

    const target = targetScrollRef.current;
    if (target) {
      const dest = target.pane === "preview" ? previewRef.current : textareaRef.current;
      if (dest) {
        const diff = target.top - dest.scrollTop;
        if (Math.abs(diff) < 0.5) {
          programmaticTopRef.current = target.top;
          dest.scrollTop = target.top;
          targetScrollRef.current = null;
        } else {
          const step = Math.abs(diff) > dest.clientHeight ? diff * 0.5 : diff * 0.35;
          programmaticTopRef.current = dest.scrollTop + step;
          dest.scrollTop = programmaticTopRef.current;
        }
      }
    }

    if (pendingScrollRef.current || targetScrollRef.current) {
      animationFrameRef.current = requestAnimationFrame(tick);
    } else {
      loopRunningRef.current = false;
    }
  }, []);

  const handlePaneScroll = useCallback(
    (pane: "editor" | "preview") => {
      if (!syncScroll || mode !== "split") return;
      const el = pane === "editor" ? textareaRef.current : previewRef.current;
      if (!el) return;

      if (programmaticTopRef.current !== null && Math.abs(el.scrollTop - programmaticTopRef.current) < 0.5) {
        programmaticTopRef.current = null;
        return;
      }
      programmaticTopRef.current = null;

      activePaneRef.current = pane;
      if (targetScrollRef.current?.pane === pane) targetScrollRef.current = null;
      pendingScrollRef.current = { pane, top: el.scrollTop };

      if (!loopRunningRef.current) {
        loopRunningRef.current = true;
        animationFrameRef.current = requestAnimationFrame(tick);
      }
    },
    [syncScroll, mode, tick],
  );

  // ── Phase B: passive native listeners (React onScroll is non-passive) ──
  useEffect(() => {
    if (mode !== "split") return;
    const textarea = textareaRef.current;
    const preview = previewRef.current;
    if (!textarea || !preview) return;

    const onTextareaScroll = () => handlePaneScroll("editor");
    const onPreviewScroll = () => handlePaneScroll("preview");
    const onTextareaWheel = () => {
      activePaneRef.current = "editor";
    };
    const onPreviewWheel = () => {
      activePaneRef.current = "preview";
    };

    textarea.addEventListener("scroll", onTextareaScroll, { passive: true });
    preview.addEventListener("scroll", onPreviewScroll, { passive: true });
    textarea.addEventListener("wheel", onTextareaWheel, { passive: true });
    preview.addEventListener("wheel", onPreviewWheel, { passive: true });

    return () => {
      textarea.removeEventListener("scroll", onTextareaScroll);
      preview.removeEventListener("scroll", onPreviewScroll);
      textarea.removeEventListener("wheel", onTextareaWheel);
      preview.removeEventListener("wheel", onPreviewWheel);
    };
  }, [mode, handlePaneScroll]);

  useEffect(() => {
    return () => {
      if (animationFrameRef.current !== null) cancelAnimationFrame(animationFrameRef.current);
    };
  }, []);

  const previewEmpty = !debouncedContent.trim();
  const wordCount = useMemo(() => {
    return localContent.trim() ? localContent.trim().split(/\s+/).length : 0;
  }, [localContent]);
  const charCount = localContent.length;

  const modeTabs = [
    { mode: "edit", icon: PenIcon, label: "Edit" },
    { mode: "split", icon: Columns2Icon, label: "Split" },
    { mode: "preview", icon: EyeIcon, label: "Preview" },
  ] as const;

  return (
    <div className={cn("flex h-full w-full flex-col rounded-2xl md:rounded-3xl border border-border/40 bg-card/40 backdrop-blur-xl shadow-xs overflow-hidden", className)}>
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border/20 px-5 py-3.5 bg-card/60">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <SparklesIcon className="size-4 text-emerald-500" />
            <h2 className="text-base font-extrabold tracking-tight text-foreground">
              {formatDateDisplay(date)}
            </h2>
          </div>
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground bg-muted/40 rounded-full px-3 py-1 border border-border/30">
            <span>{wordCount} {isVi ? "từ" : "words"}</span>
            <span>·</span>
            <span>{charCount} {isVi ? "ký tự" : "chars"}</span>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-muted-foreground/80">
            <span
              className={cn(
                "size-2 rounded-full transition-colors",
                isSaving
                  ? "bg-amber-500 animate-pulse"
                  : "bg-emerald-500"
              )}
            />
            <span className="text-[11px] font-medium">
              {isSaving ? (isVi ? "Đang lưu..." : "Saving...") : (isVi ? "Đã lưu" : "Saved")}
            </span>
          </div>
        </div>

        <div className="relative flex items-center rounded-xl border border-border/40 bg-muted/40 p-1 shadow-inner backdrop-blur-md">
          {modeTabs.map(({ mode: m, icon: Icon, label }) => {
            const isActive = mode === m;
            return (
              <motion.button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                title={label}
                className={cn(
                  "relative z-10 flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                  isActive
                    ? "text-emerald-600 dark:text-emerald-400 font-bold"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {isActive && (
                  <motion.div
                    layoutId="notebook-mode-pill"
                    className="absolute inset-0 rounded-lg bg-emerald-500/15 border border-emerald-500/30 shadow-xs z-[-1]"
                    transition={{ type: "spring", stiffness: 450, damping: 32 }}
                  />
                )}
                <Icon className="size-3.5" />
                <span className="hidden sm:inline">{label}</span>
              </motion.button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 overflow-hidden p-3 bg-card/20">
        <AnimatePresence mode="wait">
          {mode === "edit" && (
            <motion.div
              key="edit-mode"
              initial={{ opacity: 0, y: 8, scale: 0.995 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.995 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="flex h-full w-full flex-col overflow-hidden rounded-2xl border border-border/40 bg-background/80 shadow-inner"
            >
              <textarea
                ref={textareaRef}
                value={localContent}
                onChange={(e) => handleChange(e.target.value)}
                placeholder={isVi ? "Bắt đầu viết nhật ký hôm nay... (hỗ trợ Markdown: # H1, ## H2, - danh sách, ```code```, ```mermaid```)" : "Start writing today's journal... (supports Markdown: # H1, ## H2, - list, ```code```, ```mermaid```)"}
                className="h-full w-full resize-none bg-transparent p-5 font-sans text-sm leading-relaxed text-foreground outline-none placeholder:text-muted-foreground/40 scrollbar-thin"
                spellCheck={false}
              />
            </motion.div>
          )}

          {mode === "split" && (
            <motion.div
              key="split-mode"
              initial={{ opacity: 0, y: 8, scale: 0.995 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.995 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="grid h-full w-full grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-border/30 overflow-hidden rounded-2xl border border-border/40 bg-background/50 shadow-inner"
            >
              <div className="flex flex-col overflow-hidden bg-background/80">
                <div className="flex shrink-0 items-center justify-between border-b border-border/20 px-4 py-2 bg-muted/20">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground/80 flex items-center gap-1.5">
                    <PenIcon className="size-3 text-emerald-500" />
                    {isVi ? "Chỉnh sửa" : "Edit"}
                  </span>
                </div>
                <textarea
                  ref={textareaRef}
                  value={localContent}
                  onChange={(e) => handleChange(e.target.value)}
                  placeholder={isVi ? "Bắt đầu viết nhật ký hôm nay..." : "Start writing today's journal..."}
                  className="h-full w-full resize-none bg-transparent p-4 font-sans text-sm leading-relaxed text-foreground outline-none placeholder:text-muted-foreground/40 scrollbar-thin"
                  spellCheck={false}
                />
              </div>

              <div className="flex flex-col overflow-hidden bg-card/30">
                <div className="flex shrink-0 items-center justify-between border-b border-border/20 px-4 py-2 bg-muted/20">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground/80 flex items-center gap-1.5">
                    <EyeIcon className="size-3 text-emerald-500" />
                    {isVi ? "Xem trước" : "Preview"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSyncScroll((prev) => !prev)}
                    className={cn(
                      "flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-medium transition-all cursor-pointer",
                      syncScroll
                        ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20"
                        : "bg-muted text-muted-foreground hover:text-foreground"
                    )}
                    title={syncScroll ? (isVi ? "Đang bật cuộn đồng bộ (nhấp để tắt)" : "Sync scroll enabled (click to disable)") : (isVi ? "Đang tắt cuộn đồng bộ (nhấp để bật)" : "Sync scroll disabled (click to enable)")}
                  >
                    {syncScroll ? (
                      <>
                        <Link2Icon className="size-3" />
                        <span>{isVi ? "Cuộn đồng bộ" : "Sync Scroll"}</span>
                      </>
                    ) : (
                      <>
                        <Link2OffIcon className="size-3" />
                        <span>{isVi ? "Cuộn độc lập" : "Independent Scroll"}</span>
                      </>
                    )}
                  </button>
                </div>
                <div
                  ref={previewRef}
                  className="flex-1 overflow-y-auto p-4 scrollbar-thin [&>:first-child]:mt-0 [&>div:first-child]:mt-0"
                >
                  {previewEmpty ? (
                    <div className="flex h-full items-center justify-center text-sm text-muted-foreground/50 italic">
                      {isVi ? "Chưa có nội dung xem trước..." : "No preview content yet..."}
                    </div>
                  ) : (
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      rehypePlugins={[rehypeRaw]}
                      components={markdownComponents}
                    >
                      {parseExtendedMarkdown(debouncedContent)}
                    </ReactMarkdown>
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {mode === "preview" && (
            <motion.div
              key="preview-mode"
              initial={{ opacity: 0, y: 8, scale: 0.995 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.995 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="flex h-full w-full flex-col overflow-y-auto rounded-2xl border border-border/40 bg-card/40 p-6 md:p-8 backdrop-blur-sm scrollbar-thin shadow-inner [&>:first-child]:mt-0"
            >
              {previewEmpty ? (
                <div className="flex h-full min-h-[300px] items-center justify-center text-sm text-muted-foreground/50 italic">
                  {isVi ? "Chưa có nội dung xem trước..." : "No preview content yet..."}
                </div>
              ) : (
                <div className="mx-auto w-full max-w-4xl [&>:first-child]:mt-0">
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    rehypePlugins={[rehypeRaw]}
                    components={markdownComponents}
                  >
                    {parseExtendedMarkdown(debouncedContent)}
                  </ReactMarkdown>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
});
NotebookEditor.displayName = "NotebookEditor";


