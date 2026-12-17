import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { RollingTextController, splitRollingPieces } from "../src/rolling-dom";

interface MockNode {
  tagName: string;
  className: string;
  textContent: string | null;
  style: Record<string, string>;
  attrs: Record<string, string>;
  children: MockNode[];
  classList: {
    add: (...cls: string[]) => void;
  };
  setAttribute: (k: string, v: string) => void;
  appendChild: (child: MockNode) => MockNode;
  replaceChildren: (...nodes: MockNode[]) => void;
  querySelector: (selector: string) => MockNode | null;
  get innerHTML(): string;
}

function createMockNode(tagName: string): MockNode {
  const node: MockNode = {
    tagName,
    className: "",
    textContent: null,
    style: {},
    attrs: {},
    children: [],
    classList: {
      add(...cls: string[]) {
        const cur = new Set(node.className ? node.className.split(/\s+/) : []);
        for (const c of cls) cur.add(c);
        node.className = Array.from(cur).join(" ");
      },
    },
    setAttribute(k, v) {
      node.attrs[k] = v;
    },
    appendChild(child) {
      if (child.tagName === "#fragment") {
        node.children.push(...child.children);
        child.children = [];
      } else {
        node.children.push(child);
      }
      return child;
    },
    replaceChildren(...nodes) {
      node.children = [];
      for (const n of nodes) node.appendChild(n);
    },
    querySelector(selector) {
      if (selector.startsWith(".")) {
        const cls = selector.slice(1);
        for (const ch of node.children) {
          if (ch.className.split(/\s+/).includes(cls)) return ch;
          const nested = ch.querySelector(selector);
          if (nested) return nested;
        }
      }
      return null;
    },
    get innerHTML(): string {
      return node.children
        .map((c) => {
          const styleStr = Object.entries(c.style)
            .map(([k, v]) => `${k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}:${v}`)
            .join(";");
          const attrStr = Object.entries(c.attrs)
            .map(([k, v]) => ` ${k}="${v}"`)
            .join("");
          const inner = c.children.length > 0 ? c.innerHTML : (c.textContent ?? "");
          return `<${c.tagName} class="${c.className}"${attrStr} style="${styleStr}">${inner}</${c.tagName}>`;
        })
        .join("");
    },
  };
  return node;
}

let prevDoc: unknown;

beforeAll(() => {
  prevDoc = (globalThis as Record<string, unknown>).document;
  (globalThis as Record<string, unknown>).document = {
    createElement: (tag: string) => createMockNode(tag),
    createDocumentFragment: () => createMockNode("#fragment"),
  };
});

afterAll(() => {
  if (prevDoc === undefined) {
    delete (globalThis as Record<string, unknown>).document;
  } else {
    (globalThis as Record<string, unknown>).document = prevDoc;
  }
});

describe("splitRollingPieces", () => {
  it("keys numeric digits outward from decimal point", () => {
    const pieces = splitRollingPieces("2645.50", "number");
    expect(pieces.map((p) => `${p.key}:${p.text}`)).toEqual([
      "s0_i3:2",
      "s0_i2:6",
      "s0_i1:4",
      "s0_i0:5",
      "s0_dot:.",
      "s0_f1:5",
      "s0_f2:0",
    ]);
  });

  it("handles signed change + percentage pairs cleanly", () => {
    const pieces = splitRollingPieces("+2.00 (+0.08%)", "number");
    const keys = pieces.map((p) => p.key);
    expect(keys).toContain("s0_i0");
    expect(keys).toContain("s0_f2");
    expect(keys).toContain("s1_i0");
    expect(keys).toContain("s1_f2");
  });

  it("keys time segments by segment index and position", () => {
    const pieces = splitRollingPieces("01:05:42", "time");
    expect(pieces.map((p) => `${p.key}:${p.text}`)).toEqual([
      "t0_1:0",
      "t0_0:1",
      "tc1::",
      "t1_1:0",
      "t1_0:5",
      "tc2::",
      "t2_1:4",
      "t2_0:2",
    ]);
  });
});

describe("RollingTextController", () => {
  it("renders accessible sr-only text and updates digit strip transforms in place", () => {
    const root = document.createElement("span");
    const ctrl = new RollingTextController(root, 240);

    ctrl.setValue("2645.50", "number");
    expect(root.querySelector(".sr-only")?.textContent).toBe("2645.50");
    const firstHtml = root.innerHTML;
    expect(firstHtml).toContain('data-digit="6"');
    expect(firstHtml).toContain("transform:translateY(0%)");
    expect(firstHtml).toContain("transform:translateY(-600%)");
    expect(firstHtml).not.toContain("translateY(calc(");
    expect(firstHtml).toContain("transition-duration:240ms");

    // Same digit count reuses column nodes without recreating DOM
    const colBefore = root.children[1];
    ctrl.setValue("2648.90", "number");
    const colAfter = root.children[1];
    expect(colAfter).toBe(colBefore);
    expect(root.querySelector(".sr-only")?.textContent).toBe("2648.90");
    expect(root.innerHTML).toContain('data-digit="8"');
    expect(root.innerHTML).toContain('data-digit="9"');
    expect(root.innerHTML).toContain("transform:translateY(-900%)");

    ctrl.clear();
    expect(root.children.length).toBe(0);
  });

  it("supports time countdown updates cleanly", () => {
    const root = document.createElement("span");
    const ctrl = new RollingTextController(root, 280);

    ctrl.setValue("00:42", "time");
    expect(root.querySelector(".sr-only")?.textContent).toBe("00:42");
    expect(root.innerHTML).toContain('data-digit="4"');
    expect(root.innerHTML).toContain('data-digit="2"');

    ctrl.setValue("00:41", "time");
    expect(root.querySelector(".sr-only")?.textContent).toBe("00:41");
    expect(root.innerHTML).toContain('data-digit="1"');
  });

  it("enforces leading-none, font-mono, items-center, and tabular-nums without fractional line-height", () => {
    const root = document.createElement("span");
    const ctrl = new RollingTextController(root, 200);
    ctrl.setValue("3783.98", "number");
    const cls = root.className.split(/\s+/);
    expect(cls).toContain("leading-none");
    expect(cls).toContain("font-mono");
    expect(cls).toContain("items-center");
    expect(cls).toContain("tabular-nums");
    expect(cls).toContain("lining-nums");
    expect(cls).not.toContain("leading-[1.25]");
    expect(root.innerHTML).toContain("invisible col-start-1 row-start-1 block leading-none");
    expect(root.innerHTML).toContain("overflow-clip");
    expect(root.innerHTML).not.toContain("py-px");
    expect(root.innerHTML).not.toContain("will-change-transform");
  });

  it("preserves whitespace inside static separators for composite change strings", () => {
    const root = document.createElement("span");
    const ctrl = new RollingTextController(root, 160);

    ctrl.setValue("-2.89 (-0.08%)", "number");
    const html = root.innerHTML;
    expect(html).toContain("whitespace-pre");
    expect(html).toContain("> (-</span>");
    expect(html).toContain(">%)</span>");
  });

  it("snaps instantaneously with only the active digit visible when duration is set to 0", () => {
    const root = document.createElement("span") as unknown as MockNode;
    const ctrl = new RollingTextController(root as unknown as HTMLElement, 160);
    ctrl.setValue("4153.20", "number");
    ctrl.setDuration(0);
    ctrl.setValue("4287.60", "number");

    const cols = root.children.filter((c) => c.attrs["data-digit"] !== undefined);
    expect(cols.length).toBe(6);
    for (const col of cols) {
      const active = Number(col.attrs["data-digit"]);
      const win = col.children[1]!;
      expect(win.children.length).toBe(10);
      for (let i = 0; i < win.children.length; i++) {
        const cell = win.children[i]!;
        expect(cell.style.visibility).toBe(i === active ? "visible" : "hidden");
        expect(cell.style.transitionDuration).toBe("0ms");
      }
    }
  });
});
