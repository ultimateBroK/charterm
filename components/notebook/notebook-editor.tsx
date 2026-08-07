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
import { Columns2Icon, EyeIcon, PenIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useNotebookStore, formatDateDisplay } from "./notebook-store";

type EditorMode = "edit" | "split" | "preview";

type NotebookEditorProps = {
  date: string;
  className?: string;
};

const markdownComponents = {
  h1: ({ children }: any) => (
    <h1 className="mb-4 mt-6 border-b border-border/40 pb-2 text-2xl font-extrabold tracking-tight text-foreground">
      {children}
    </h1>
  ),
  h2: ({ children }: any) => (
    <h2 className="mb-3 mt-5 border-b border-border/20 pb-1.5 text-xl font-bold tracking-tight text-foreground">
      {children}
    </h2>
  ),
  h3: ({ children }: any) => (
    <h3 className="mb-2 mt-4 text-lg font-semibold tracking-tight text-foreground">
      {children}
    </h3>
  ),
  h4: ({ children }: any) => (
    <h4 className="mb-2 mt-3 text-base font-semibold text-foreground">
      {children}
    </h4>
  ),
  p: ({ children }: any) => (
    <p className="mb-3 text-sm leading-relaxed text-foreground/90">
      {children}
    </p>
  ),
  ul: ({ children }: any) => (
    <ul className="mb-3 list-disc space-y-1 pl-6 text-sm leading-relaxed text-foreground/90">
      {children}
    </ul>
  ),
  ol: ({ children }: any) => (
    <ol className="mb-3 list-decimal space-y-1 pl-6 text-sm leading-relaxed text-foreground/90">
      {children}
    </ol>
  ),
  li: ({ children }: any) => (
    <li className="leading-relaxed">
      {children}
    </li>
  ),
  blockquote: ({ children }: any) => (
    <blockquote className="mb-3 border-l-4 border-emerald-500/60 bg-emerald-500/5 px-4 py-2 italic text-sm text-foreground/80 rounded-r-md">
      {children}
    </blockquote>
  ),
  code: ({ inline, className, children, ...props }: any) => {
    if (inline) {
      return (
        <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400" {...props}>
          {children}
        </code>
      );
    }
    return (
      <pre className="mb-3 overflow-x-auto rounded-xl border border-border/60 bg-zinc-950 p-4 font-mono text-xs text-zinc-100 shadow-sm">
        <code className={className} {...props}>{children}</code>
      </pre>
    );
  },
  pre: ({ children }: any) => <>{children}</>,
  a: ({ href, children }: any) => (
    <a href={href} target="_blank" rel="noreferrer" className="font-medium text-emerald-600 underline underline-offset-4 hover:text-emerald-500 dark:text-emerald-400">
      {children}
    </a>
  ),
  table: ({ children }: any) => (
    <div className="mb-3 overflow-x-auto rounded-xl border border-border/40">
      <table className="w-full text-left text-sm text-foreground">
        {children}
      </table>
    </div>
  ),
  th: ({ children }: any) => (
    <th className="border-b border-border/40 bg-muted/60 px-4 py-2 font-semibold">
      {children}
    </th>
  ),
  td: ({ children }: any) => (
    <td className="border-b border-border/20 px-4 py-2">
      {children}
    </td>
  ),
  hr: () => <hr className="my-6 border-border/40" />,
};

export const NotebookEditor: FC<NotebookEditorProps> = memo(({ date, className }) => {
  const entries = useNotebookStore((s) => s.entries);
  const setEntry = useNotebookStore((s) => s.setEntry);

  const entryContent = useMemo(() => entries[date]?.content ?? "", [entries, date]);

  const [localContent, setLocalContent] = useState(entryContent);
  const [mode, setMode] = useState<EditorMode>("split");
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setLocalContent(entryContent);
  }, [date, entryContent]);

  const handleChange = useCallback(
    (val: string) => {
      setLocalContent(val);
      clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        setEntry(date, val);
      }, 800);
    },
    [date, setEntry],
  );

  useEffect(() => {
    return () => clearTimeout(debounceRef.current);
  }, []);

  const isEmpty = !localContent.trim();
  const wordCount = useMemo(() => {
    return localContent.trim() ? localContent.trim().split(/\s+/).length : 0;
  }, [localContent]);
  const charCount = localContent.length;

  return (
    <div className={cn("flex h-full w-full flex-col bg-background", className)}>
      <div className="flex shrink-0 items-center justify-between border-b border-border/15 px-4 py-3 bg-card/40">
        <div className="flex items-center gap-3">
          <h2 className="text-base font-extrabold tracking-tight text-foreground">
            {formatDateDisplay(date)}
          </h2>
          <span className="text-xs font-medium text-muted-foreground">
            {wordCount} từ · {charCount} ký tự
          </span>
        </div>
        <div className="flex items-center gap-1">
          <div className="flex items-center rounded-lg border border-border bg-background p-0.5 shadow-xs">
            {(
              [
                { mode: "edit", icon: PenIcon, label: "Edit" },
                { mode: "split", icon: Columns2Icon, label: "Split" },
                { mode: "preview", icon: EyeIcon, label: "Preview" },
              ] as const
            ).map(({ mode: m, icon: Icon, label }) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                title={label}
                className={cn(
                  "rounded-md p-1.5 text-xs font-semibold transition-all flex items-center gap-1.5",
                  mode === m
                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-bold"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="size-3.5" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {(mode === "edit" || mode === "split") && (
          <div className={cn("flex-1 overflow-hidden flex flex-col", mode === "split" && "border-r border-border/20")}>
            <textarea
              ref={textareaRef}
              value={localContent}
              onChange={(e) => handleChange(e.target.value)}
              placeholder="Bắt đầu viết nhật ký hôm nay... (hỗ trợ Markdown: # H1, ## H2, - danh sách, ```code```)"
              className="h-full w-full resize-none bg-transparent p-5 font-sans text-sm leading-relaxed text-foreground outline-none placeholder:text-muted-foreground/40"
              spellCheck={false}
            />
          </div>
        )}
        {(mode === "preview" || mode === "split") && (
          <div className="flex-1 overflow-y-auto p-6 bg-background/50">
            {isEmpty ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground/50 italic">
                Chưa có nội dung xem trước...
              </div>
            ) : (
              <div className="mx-auto max-w-3xl">
                <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                  {localContent}
                </ReactMarkdown>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
});
NotebookEditor.displayName = "NotebookEditor";
