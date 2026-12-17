/**
 * Imperative zero-React-re-render rolling digit controller for AuroraChart overlays.
 * Mirrors the column/window/strip geometry of `RollingNumber` (`components/panelui/rolling-number.tsx`)
 * so price pills, countdowns, and OHLC hover legends roll smoothly without triggering React reconciliations.
 */

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;
const STRIP_EASING = "cubic-bezier(0.2, 0, 0, 1)";

export type RollingDomMode = "number" | "time";

export interface RollingPiece {
  key: string;
  digit: number | null;
  text: string;
}

/**
 * Splits any formatted numeric or time string into keyed rolling digit pieces and static separators.
 * Numeric segments are keyed from their decimal point outward so adding/removing leading digits
 * preserves column identity for lower-order digits.
 */
export function splitRollingPieces(
  rawText: string,
  mode: RollingDomMode = "number",
): RollingPiece[] {
  if (!rawText) return [];

  if (mode === "time") {
    const pieces: RollingPiece[] = [];
    const parts = rawText.split(":");
    parts.forEach((part, segIdx) => {
      if (segIdx > 0) {
        pieces.push({ key: `tc${segIdx}`, digit: null, text: ":" });
      }
      const len = part.length;
      for (let i = 0; i < len; i++) {
        const ch = part[i]!;
        const digit = ch >= "0" && ch <= "9" ? Number(ch) : null;
        pieces.push({
          key: `t${segIdx}_${len - 1 - i}`,
          digit,
          text: ch,
        });
      }
    });
    return pieces;
  }

  const pieces: RollingPiece[] = [];
  let segmentIdx = 0;
  let i = 0;
  const n = rawText.length;

  while (i < n) {
    const ch = rawText[i]!;
    if (ch >= "0" && ch <= "9") {
      // Scan contiguous numeric token [digits]+(.[digits]+)?
      let j = i;
      while (j < n && rawText[j]! >= "0" && rawText[j]! <= "9") j++;
      const intEnd = j;
      let hasDot = false;
      if (j < n && rawText[j] === "." && j + 1 < n && rawText[j + 1]! >= "0" && rawText[j + 1]! <= "9") {
        hasDot = true;
        j++;
        while (j < n && rawText[j]! >= "0" && rawText[j]! <= "9") j++;
      }

      const intLen = intEnd - i;
      for (let k = 0; k < intLen; k++) {
        const d = rawText[i + k]!;
        pieces.push({
          key: `s${segmentIdx}_i${intLen - 1 - k}`,
          digit: Number(d),
          text: d,
        });
      }
      if (hasDot) {
        pieces.push({ key: `s${segmentIdx}_dot`, digit: null, text: "." });
        const fracStart = intEnd + 1;
        for (let k = fracStart; k < j; k++) {
          const d = rawText[k]!;
          pieces.push({
            key: `s${segmentIdx}_f${k - fracStart + 1}`,
            digit: Number(d),
            text: d,
          });
        }
      }

      segmentIdx++;
      i = j;
      continue;
    }

    // Group non-digit static character keyed by position relative to upcoming/current segment
    let j = i;
    while (j < n && !(rawText[j]! >= "0" && rawText[j]! <= "9")) j++;
    const chunk = rawText.slice(i, j);
    pieces.push({
      key: `sep_${segmentIdx}_${i}`,
      digit: null,
      text: chunk,
    });
    i = j;
  }

  return pieces;
}

interface DigitColumn {
  root: HTMLSpanElement;
  cells: HTMLSpanElement[];
  currentDigit: number;
  cleanupTimer: ReturnType<typeof setTimeout> | null;
}

function applyColumnDigit(col: DigitColumn, activeDigit: number, durationMs: number): void {
  const prevDigit = col.currentDigit;
  col.currentDigit = activeDigit;
  col.root.setAttribute("data-digit", String(activeDigit));

  if (col.cleanupTimer !== null && typeof clearTimeout !== "undefined") {
    clearTimeout(col.cleanupTimer);
    col.cleanupTimer = null;
  }

  const lo = Math.min(prevDigit, activeDigit);
  const hi = Math.max(prevDigit, activeDigit);
  const dur = `${durationMs}ms`;
  const snapInstant = durationMs <= 0;

  for (let i = 0; i < col.cells.length; i++) {
    const cell = col.cells[i]!;
    const inTravel = snapInstant ? i === activeDigit : i >= lo && i <= hi;
    cell.style.visibility = inTravel ? "visible" : "hidden";
    cell.style.transitionDuration = !snapInstant && inTravel ? dur : "0ms";
    cell.style.transform = `translateY(${(i - activeDigit) * 100}%)`;
  }

  if (!snapInstant && typeof setTimeout !== "undefined") {
    col.cleanupTimer = setTimeout(() => {
      col.cleanupTimer = null;
      for (let i = 0; i < col.cells.length; i++) {
        const cell = col.cells[i]!;
        const isCurrent = i === col.currentDigit;
        cell.style.visibility = isCurrent ? "visible" : "hidden";
        cell.style.transitionDuration = isCurrent ? dur : "0ms";
      }
    }, durationMs + 40);
  }
}

function createDigitColumn(durationMs: number, initialDigit = 0): DigitColumn {
  const column = document.createElement("span");
  column.setAttribute("aria-hidden", "true");
  column.setAttribute("data-digit", String(initialDigit));
  column.className = "inline-grid h-[1lh] shrink-0 leading-none";

  const spacer = document.createElement("span");
  spacer.className = "invisible col-start-1 row-start-1 block leading-none";
  spacer.textContent = "0";

  const win = document.createElement("span");
  win.className = "col-start-1 row-start-1 grid h-[1lh] overflow-clip leading-none";

  const cells: HTMLSpanElement[] = [];
  for (let i = 0; i < DIGITS.length; i++) {
    const cell = document.createElement("span");
    cell.className =
      "col-start-1 row-start-1 block h-[1lh] w-full text-center leading-none transition-transform motion-reduce:transition-none";
    cell.style.transitionTimingFunction = STRIP_EASING;
    cell.style.transitionDuration = i === initialDigit ? `${durationMs}ms` : "0ms";
    cell.style.visibility = i === initialDigit ? "visible" : "hidden";
    cell.style.transform = `translateY(${(i - initialDigit) * 100}%)`;
    cell.textContent = DIGITS[i]!;
    win.appendChild(cell);
    cells.push(cell);
  }

  column.appendChild(spacer);
  column.appendChild(win);

  return { root: column, cells, currentDigit: initialDigit, cleanupTimer: null };
}

export class RollingTextController {
  private root: HTMLElement;
  private durationMs: number;
  private columns = new Map<string, DigitColumn>();
  private staticNodes = new Map<string, HTMLSpanElement>();
  private srNode: HTMLSpanElement | null = null;
  private lastKeys: string[] = [];
  private lastText = "";

  constructor(root: HTMLElement, durationMs = 260) {
    this.root = root;
    this.durationMs = durationMs;
    this.root.classList.add(
      "inline-flex",
      "items-center",
      "font-mono",
      "leading-none",
      "tabular-nums",
      "lining-nums",
    );
  }

  public setDuration(durationMs: number): void {
    if (this.durationMs === durationMs) return;
    this.durationMs = durationMs;
    const dur = `${durationMs}ms`;
    for (const col of this.columns.values()) {
      for (let i = 0; i < col.cells.length; i++) {
        col.cells[i]!.style.transitionDuration = i === col.currentDigit ? dur : "0ms";
      }
    }
  }

  public setValue(text: string, mode: RollingDomMode = "number"): void {
    if (text === this.lastText) return;
    this.lastText = text;

    if (!text) {
      this.clear();
      return;
    }

    const pieces = splitRollingPieces(text, mode);
    const nextKeys = pieces.map((p) => p.key);
    const sameStructure =
      nextKeys.length === this.lastKeys.length &&
      nextKeys.every((k, idx) => k === this.lastKeys[idx]);

    if (!this.srNode) {
      this.srNode = document.createElement("span");
      this.srNode.className = "sr-only";
    }
    this.srNode.textContent = text;

    if (sameStructure) {
      for (const piece of pieces) {
        if (piece.digit !== null) {
          const col = this.columns.get(piece.key);
          if (col && col.currentDigit !== piece.digit) {
            applyColumnDigit(col, piece.digit, this.durationMs);
          }
        } else {
          const st = this.staticNodes.get(piece.key);
          if (st && st.textContent !== piece.text) {
            st.textContent = piece.text;
          }
        }
      }
      return;
    }

    // Reconcile structure while reusing matching keyed nodes
    const fragment = document.createDocumentFragment();
    fragment.appendChild(this.srNode);

    const usedCols = new Set<string>();
    const usedStatic = new Set<string>();

    for (const piece of pieces) {
      if (piece.digit !== null) {
        usedCols.add(piece.key);
        let col = this.columns.get(piece.key);
        if (!col) {
          col = createDigitColumn(this.durationMs, piece.digit);
          this.columns.set(piece.key, col);
        } else if (col.currentDigit !== piece.digit) {
          applyColumnDigit(col, piece.digit, this.durationMs);
        }
        fragment.appendChild(col.root);
      } else {
        usedStatic.add(piece.key);
        let st = this.staticNodes.get(piece.key);
        if (!st) {
          st = document.createElement("span");
          st.setAttribute("aria-hidden", "true");
          st.className = "inline-block h-[1lh] leading-none whitespace-pre";
          this.staticNodes.set(piece.key, st);
        }
        if (st.textContent !== piece.text) {
          st.textContent = piece.text;
        }
        fragment.appendChild(st);
      }
    }

    for (const [key, col] of this.columns.entries()) {
      if (!usedCols.has(key)) {
        if (col.cleanupTimer !== null && typeof clearTimeout !== "undefined") {
          clearTimeout(col.cleanupTimer);
          col.cleanupTimer = null;
        }
        this.columns.delete(key);
      }
    }
    for (const key of this.staticNodes.keys()) {
      if (!usedStatic.has(key)) this.staticNodes.delete(key);
    }

    this.lastKeys = nextKeys;
    this.root.replaceChildren(fragment);
  }

  public clear(): void {
    this.lastText = "";
    this.lastKeys = [];
    for (const col of this.columns.values()) {
      if (col.cleanupTimer !== null && typeof clearTimeout !== "undefined") {
        clearTimeout(col.cleanupTimer);
        col.cleanupTimer = null;
      }
    }
    this.columns.clear();
    this.staticNodes.clear();
    this.srNode = null;
    this.root.replaceChildren();
  }
}
