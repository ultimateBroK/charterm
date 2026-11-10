"use client";

import React, { useMemo, useState, useCallback } from "react";
import { CodeIcon, CopyIcon, CheckIcon, EyeIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// --- Mathematical AST Definitions ---
export type MathNode =
  | { type: "text"; value: string }
  | { type: "symbol"; value: string; display: string }
  | { type: "func"; name: string }
  | { type: "variable"; name: string; sub?: MathNode[]; sup?: MathNode[] }
  | { type: "number"; value: string }
  | { type: "operator"; op: string }
  | { type: "frac"; num: MathNode[]; den: MathNode[] }
  | { type: "sqrt"; content: MathNode[] }
  | { type: "accent"; kind: "bar" | "hat"; content: MathNode[] }
  | { type: "space"; kind: "quad" | "thin" };

const SYMBOLS: Record<string, string> = {
  "\\sigma": "σ",
  "\\lambda": "λ",
  "\\alpha": "α",
  "\\beta": "β",
  "\\gamma": "γ",
  "\\mu": "μ",
  "\\rho": "ρ",
  "\\tau": "τ",
  "\\varepsilon": "ε",
  "\\epsilon": "ε",
  "\\Delta": "Δ",
  "\\sum": "∑",
  "\\mathbb{E}": "𝔼",
  "\\mathbb{I}": "𝕀",
  "\\mathbb{R}": "ℝ",
  "\\approx": "≈",
  "\\le": "≤",
  "\\ge": "≥",
  "\\in": "∈",
  "\\land": "∧",
  "\\lor": "∨",
  "\\cdot": "·",
  "\\times": "×",
  "\\pm": "±",
  "\\infty": "∞",
  "\\%": "%",
};

const FUNCS: Record<string, true> = {
  "\\ln": true,
  "\\max": true,
  "\\min": true,
  "\\exp": true,
  "\\sin": true,
  "\\cos": true,
  "\\log": true,
};
function extractBraced(str: string, startIndex: number): { content: string; nextIndex: number } | null {
  if (str[startIndex] !== "{") return null;
  let depth = 0;
  for (let i = startIndex; i < str.length; i++) {
    if (str[i] === "{") depth++;
    else if (str[i] === "}") {
      depth--;
      if (depth === 0) {
        return { content: str.slice(startIndex + 1, i), nextIndex: i + 1 };
      }
    }
  }
  return null;
}

export function parseLatex(latex: string): MathNode[] {
  const nodes: MathNode[] = [];
  let i = 0;
  const len = latex.length;

  while (i < len) {
    const char = latex[i];

    // Whitespace
    if (/\s/.test(char)) {
      i++;
      continue;
    }

    // Commands starting with backslash
    if (char === "\\") {
      // Check \frac
      if (latex.startsWith("\\frac", i)) {
        i += 5;
        while (i < len && /\s/.test(latex[i])) i++;
        const numRes = extractBraced(latex, i);
        if (numRes) {
          i = numRes.nextIndex;
          while (i < len && /\s/.test(latex[i])) i++;
          const denRes = extractBraced(latex, i);
          if (denRes) {
            i = denRes.nextIndex;
            nodes.push({
              type: "frac",
              num: parseLatex(numRes.content),
              den: parseLatex(denRes.content),
            });
            continue;
          }
        }
      }

      // Check \sqrt
      if (latex.startsWith("\\sqrt", i)) {
        i += 5;
        while (i < len && /\s/.test(latex[i])) i++;
        const contentRes = extractBraced(latex, i);
        if (contentRes) {
          i = contentRes.nextIndex;
          nodes.push({
            type: "sqrt",
            content: parseLatex(contentRes.content),
          });
          continue;
        }
      }

      // Check \text{...}
      if (latex.startsWith("\\text", i)) {
        i += 5;
        while (i < len && /\s/.test(latex[i])) i++;
        const textRes = extractBraced(latex, i);
        if (textRes) {
          i = textRes.nextIndex;
          const cleanText = textRes.content.replace(/\\_/g, "_").replace(/\\%/g, "%");
          let sub: MathNode[] | undefined;
          let sup: MathNode[] | undefined;
          let changed = true;
          while (changed) {
            changed = false;
            if (i < len && latex[i] === "_") {
              i++;
              if (latex[i] === "{") {
                const b = extractBraced(latex, i);
                if (b) { sub = parseLatex(b.content); i = b.nextIndex; }
              } else if (i < len) {
                sub = parseLatex(latex[i]); i++;
              }
              changed = true;
            } else if (i < len && latex[i] === "^") {
              i++;
              if (latex[i] === "{") {
                const b = extractBraced(latex, i);
                if (b) { sup = parseLatex(b.content); i = b.nextIndex; }
              } else if (i < len) {
                sup = parseLatex(latex[i]); i++;
              }
              changed = true;
            }
          }
          if (sub || sup) {
            nodes.push({ type: "variable", name: cleanText, sub, sup });
          } else {
            nodes.push({ type: "text", value: cleanText });
          }
          continue;
        }
      }

      // Check \bar{...}
      if (latex.startsWith("\\bar", i)) {
        i += 4;
        while (i < len && /\s/.test(latex[i])) i++;
        let contentStr = "";
        if (latex[i] === "{") {
          const res = extractBraced(latex, i);
          if (res) { contentStr = res.content; i = res.nextIndex; }
        } else if (i < len) {
          contentStr = latex[i]; i++;
        }
        nodes.push({ type: "accent", kind: "bar", content: parseLatex(contentStr) });
        continue;
      }

      // Check \hat{...}
      if (latex.startsWith("\\hat", i)) {
        i += 4;
        while (i < len && /\s/.test(latex[i])) i++;
        let contentStr = "";
        if (latex[i] === "{") {
          const res = extractBraced(latex, i);
          if (res) { contentStr = res.content; i = res.nextIndex; }
        } else if (i < len) {
          contentStr = latex[i]; i++;
        }
        nodes.push({ type: "accent", kind: "hat", content: parseLatex(contentStr) });
        continue;
      }

      // Parentheses and braces
      if (latex.startsWith("\\left(", i)) { i += 6; nodes.push({ type: "operator", op: "(" }); continue; }
      if (latex.startsWith("\\right)", i)) { i += 7; nodes.push({ type: "operator", op: ")" }); continue; }
      if (latex.startsWith("\\left[", i)) { i += 6; nodes.push({ type: "operator", op: "[" }); continue; }
      if (latex.startsWith("\\right]", i)) { i += 7; nodes.push({ type: "operator", op: "]" }); continue; }
      if (latex.startsWith("\\left\\{", i)) { i += 7; nodes.push({ type: "operator", op: "{" }); continue; }
      if (latex.startsWith("\\right\\}", i)) { i += 8; nodes.push({ type: "operator", op: "}" }); continue; }
      // Functions (e.g. \ln, \max, \min)
      let matchedFunc = false;
      for (const fn of Object.keys(FUNCS)) {
        if (latex.startsWith(fn, i)) {
          nodes.push({ type: "func", name: fn.slice(1) });
          i += fn.length;
          matchedFunc = true;
          break;
        }
      }
      if (matchedFunc) continue;

      // Mathematical & Greek Symbols
      let matchedSym = false;
      const symKeys = Object.keys(SYMBOLS).sort((a, b) => b.length - a.length);
      for (const sym of symKeys) {
        if (latex.startsWith(sym, i)) {
          const display = SYMBOLS[sym]!;
          i += sym.length;
          let sub: MathNode[] | undefined;
          let sup: MathNode[] | undefined;
          let changed = true;
          while (changed) {
            changed = false;
            if (i < len && latex[i] === "_") {
              i++;
              if (latex[i] === "{") {
                const b = extractBraced(latex, i);
                if (b) { sub = parseLatex(b.content); i = b.nextIndex; }
              } else if (i < len) {
                sub = parseLatex(latex[i]); i++;
              }
              changed = true;
            } else if (i < len && latex[i] === "^") {
              i++;
              if (latex[i] === "{") {
                const b = extractBraced(latex, i);
                if (b) { sup = parseLatex(b.content); i = b.nextIndex; }
              } else if (i < len) {
                sup = parseLatex(latex[i]); i++;
              }
              changed = true;
            }
          }
          if (sub || sup) {
            nodes.push({ type: "variable", name: display, sub, sup });
          } else {
            nodes.push({ type: "symbol", value: sym, display });
          }
          matchedSym = true;
          break;
        }
      }
      if (matchedSym) continue;

      // Unknown LaTeX command: strip slash and take identifier
      const m = latex.slice(i).match(/^\\[a-zA-Z]+/);
      if (m) {
        nodes.push({ type: "text", value: m[0].slice(1) });
        i += m[0].length;
        continue;
      }

      // Single escaped char
      nodes.push({ type: "text", value: latex[i + 1] || "" });
      i += 2;
      continue;
    }

    // Numbers (integer or floating point)
    const numMatch = latex.slice(i).match(/^[0-9]+(\.[0-9]+)?/);
    if (numMatch) {
      nodes.push({ type: "number", value: numMatch[0] });
      i += numMatch[0].length;
      continue;
    }

    // Variables and words (e.g. r_t, P_{t-1}, Mom, RSI, EV)
    if (/[a-zA-Z]/.test(char)) {
      const wordMatch = latex.slice(i).match(/^[A-Za-z]+/);
      const name = wordMatch ? wordMatch[0] : char;
      i += name.length;

      let sub: MathNode[] | undefined;
      let sup: MathNode[] | undefined;
      let changed = true;
      while (changed) {
        changed = false;
        if (i < len && latex[i] === "_") {
          i++;
          if (latex[i] === "{") {
            const b = extractBraced(latex, i);
            if (b) { sub = parseLatex(b.content); i = b.nextIndex; }
          } else if (i < len) {
            sub = parseLatex(latex[i]); i++;
          }
          changed = true;
        } else if (i < len && latex[i] === "^") {
          i++;
          if (latex[i] === "{") {
            const b = extractBraced(latex, i);
            if (b) { sup = parseLatex(b.content); i = b.nextIndex; }
          } else if (i < len) {
            sup = parseLatex(latex[i]); i++;
          }
          changed = true;
        }
      }
      nodes.push({ type: "variable", name, sub, sup });
      continue;
    }

    // Operators and brackets
    if (/[=+\-*/><,;:|()[\]!~]/.test(char)) {
      nodes.push({ type: "operator", op: char });
      i++;
      continue;
    }

    // Fallback: character verbatim
    nodes.push({ type: "text", value: char });
    i++;
  }

  return nodes;
}

// --- Recursive React Renderer ---
function MathNodes({ nodes }: { nodes: MathNode[] }) {
  return (
    <>
      {nodes.map((node, idx) => (
        <MathNodeView key={idx} node={node} />
      ))}
    </>
  );
}

function MathNodeView({ node }: { node: MathNode }) {
  switch (node.type) {
    case "frac":
      return (
        <span className="inline-flex flex-col items-center justify-center align-middle mx-1 my-0.5 text-[0.88em] leading-tight select-text">
          <span className="border-b border-current/40 pb-0.5 text-center px-1 w-full inline-flex items-center justify-center">
            <MathNodes nodes={node.num} />
          </span>
          <span className="pt-0.5 text-center px-1 w-full inline-flex items-center justify-center">
            <MathNodes nodes={node.den} />
          </span>
        </span>
      );

    case "sqrt":
      return (
        <span className="inline-flex items-center align-middle mx-0.5 select-text">
          <span className="text-[1.2em] font-serif leading-none select-none -mr-0.5 font-light opacity-90">√</span>
          <span className="border-t border-current/40 pt-0.5 px-0.5 inline-flex items-center text-[0.92em]">
            <MathNodes nodes={node.content} />
          </span>
        </span>
      );

    case "variable":
      return (
        <span className="inline-flex items-baseline align-middle select-text">
          <span
            className={cn(
              node.name.length > 2 || /^[A-Z0-9_ -]+$/.test(node.name)
                ? "font-sans font-medium text-zinc-300 not-italic"
                : "font-serif italic text-primary/95 font-medium px-[0.5px]"
            )}
          >
            {node.name}
          </span>
          {node.sub && !node.sup && (
            <sub className="text-[0.72em] ml-0.5 font-sans text-zinc-400 -bottom-0.5 leading-none select-text">
              <MathNodes nodes={node.sub} />
            </sub>
          )}
          {node.sup && !node.sub && (
            <sup className="text-[0.72em] ml-0.5 font-sans text-zinc-300 -top-1 leading-none select-text">
              <MathNodes nodes={node.sup} />
            </sup>
          )}
          {node.sub && node.sup && (
            <span className="inline-flex flex-col justify-center align-middle text-[0.72em] leading-none ml-0.5 select-text">
              <span className="leading-none pb-0.5 font-sans text-zinc-300">
                <MathNodes nodes={node.sup} />
              </span>
              <span className="leading-none pt-0.5 font-sans text-zinc-400">
                <MathNodes nodes={node.sub} />
              </span>
            </span>
          )}
        </span>
      );

    case "symbol":
      return (
        <span className="font-serif text-amber-300/90 px-0.5 select-text">
          {node.display}
        </span>
      );

    case "func":
      return (
        <span className="font-sans font-normal not-italic text-zinc-300 px-0.5 select-text">
          {node.name}
        </span>
      );

    case "text":
      return (
        <span className="font-sans font-normal text-zinc-300 px-0.5 select-text">
          {node.value}
        </span>
      );

    case "number":
      return (
        <span className="font-mono text-zinc-200 select-text">
          {node.value}
        </span>
      );

    case "operator": {
      const isParenOrBracket = /[()[\]{}|]/.test(node.op);
      const isRelational = /[=><≈≤≥∈∧∨]/.test(node.op);
      return (
        <span
          className={cn(
            "select-text",
            isParenOrBracket
              ? "text-zinc-400 font-light px-[1px]"
              : isRelational
              ? "mx-1.5 text-zinc-300 font-normal"
              : "mx-0.5 text-zinc-400 font-light"
          )}
        >
          {node.op}
        </span>
      );
    }

    case "accent":
      return (
        <span className="relative inline-flex items-baseline justify-center select-text">
          <span className="absolute -top-[0.25em] inset-x-0 text-center font-bold text-[0.8em] leading-none select-none text-zinc-400">
            {node.kind === "bar" ? "¯" : "^"}
          </span>
          <MathNodes nodes={node.content} />
        </span>
      );

    case "space":
      return <span className={node.kind === "quad" ? "inline-block w-3.5" : "inline-block w-1"} />;

    default:
      return null;
  }
}

// --- Main MathFormula Component Props ---
export interface MathFormulaProps {
  latex: string;
  formulaId?: string;
  displayMode?: "inline" | "block";
  showSourceToggle?: boolean;
  className?: string;
}

export function MathFormula({
  latex,
  formulaId,
  displayMode = "inline",
  showSourceToggle = false,
  className,
}: MathFormulaProps) {
  const [showSource, setShowSource] = useState(false);
  const [copied, setCopied] = useState(false);

  const parsedNodes = useMemo(() => {
    try {
      return parseLatex(latex);
    } catch {
      return [{ type: "text", value: latex }] as MathNode[];
    }
  }, [latex]);

  const handleCopyLatex = useCallback(async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(latex);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // ignore clipboard error
    }
  }, [latex]);

  const isBlock = displayMode === "block";

  return (
    <div
      className={cn(
        "group relative transition-all duration-150",
        isBlock
          ? "p-3.5 rounded-xl bg-black/80 border border-white/10 space-y-2"
          : "inline-flex items-center text-[12px] font-mono text-primary/95",
        className
      )}
    >
      {/* Block Header with Source Toggle & Copy */}
      {isBlock && (
        <div className="flex items-center justify-between gap-2 border-b border-white/5 pb-2 text-[10.5px]">
          <span className="uppercase font-mono font-semibold tracking-wider text-muted-foreground flex items-center gap-1.5">
            <span>{formulaId ? `Formula ${formulaId}` : "Math"}</span>
            <span className="opacity-40">•</span>
            <span>{showSource ? "LaTeX Source" : "Typographic Math"}</span>
          </span>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleCopyLatex}
              aria-label="Copy LaTeX"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-mono text-zinc-400 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <CheckIcon className="w-3 h-3 text-emerald-400" />
                  <span className="text-emerald-400">Copied!</span>
                </>
              ) : (
                <>
                  <CopyIcon className="w-3 h-3" />
                  <span>Copy LaTeX</span>
                </>
              )}
            </button>

            {showSourceToggle && (
              <button
                type="button"
                onClick={() => setShowSource(!showSource)}
                aria-label={showSource ? "Show Math Render" : "Show LaTeX Source"}
                className={cn(
                  "inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-mono transition-colors border cursor-pointer",
                  showSource
                    ? "bg-primary/20 text-primary border-primary/30 font-semibold"
                    : "bg-white/5 text-zinc-400 hover:text-white border-white/10"
                )}
              >
                {showSource ? (
                  <>
                    <EyeIcon className="w-3 h-3" />
                    <span>Math</span>
                  </>
                ) : (
                  <>
                    <CodeIcon className="w-3 h-3" />
                    <span>LaTeX</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      {showSource ? (
        <div className="p-2.5 rounded-lg bg-zinc-950 border border-white/5 font-mono text-xs text-primary/90 overflow-x-auto select-all">
          <code>{latex}</code>
        </div>
      ) : (
        <div
          className={cn(
            "overflow-x-auto scrollbar-none",
            isBlock
              ? "py-1.5 text-base sm:text-lg text-primary font-medium flex items-center justify-start min-h-[38px]"
              : "py-0.5 leading-normal"
          )}
        >
          <div className="inline-flex items-baseline flex-wrap gap-y-1">
            <MathNodes nodes={parsedNodes} />
          </div>
        </div>
      )}
    </div>
  );
}
