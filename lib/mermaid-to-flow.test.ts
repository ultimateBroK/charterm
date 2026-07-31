import assert from "node:assert/strict";
import { test } from "node:test";

import {
  cleanLabel,
  parseMermaidToReactFlow,
  sanitizeMermaidCode,
  type MermaidFlowNode,
} from "./mermaid-to-flow";

function byId(nodes: MermaidFlowNode[]): Map<string, MermaidFlowNode> {
  return new Map(nodes.map((n) => [n.id, n]));
}

test("cleanLabel strips wrapping quotes, pipes and backticks", () => {
  assert.equal(cleanLabel('"hello"'), "hello");
  assert.equal(cleanLabel("'hi'"), "hi");
  assert.equal(cleanLabel("`code`"), "code");
  assert.equal(cleanLabel("|edge|"), "edge");
  // repeated / nested wrappers
  assert.equal(cleanLabel('  "|deep|"  '), "deep");
});

test("cleanLabel decodes entities and <br> variants", () => {
  assert.equal(cleanLabel("a &amp; b &lt;c&gt; &quot;q&quot; &#39;s&#39;"), 'a & b <c> "q" \'s\'');
  assert.equal(cleanLabel("line1<br/>line2<br>line3<br />line4"), "line1\nline2\nline3\nline4");
  assert.equal(cleanLabel(""), "");
});

test("sanitizeMermaidCode trims and passes flowcharts through", () => {
  const src = "  flowchart TD\n  A-->B  ";
  assert.equal(sanitizeMermaidCode(src), "flowchart TD\n  A-->B");
});

test("sanitizeMermaidCode converts gantt to a flowchart", () => {
  const gantt = [
    "gantt",
    "  title My Plan",
    "  section Phase 1",
    "  Task A :a1, 2024-01-01, 3d",
    "  Task B :a2, 2024-01-04, 2d",
  ].join("\n");
  const out = sanitizeMermaidCode(gantt);
  assert.ok(out.startsWith("flowchart TD"));
  assert.ok(out.includes("📅 My Plan"));
  assert.ok(out.includes("Phase 1: Task A"));
  assert.ok(out.includes("HEAD --> node_0"));
});

test("sanitizeMermaidCode removes stray asterisks inside labels", () => {
  const out = sanitizeMermaidCode('A["Bold**Text"]');
  assert.equal(out, 'A["BoldText"]');
});

test("parses a simple flowchart TD with a single edge", () => {
  const { nodes, edges, direction } = parseMermaidToReactFlow(
    "flowchart TD\nA[Start] --> B[End]",
  );
  assert.equal(direction, "TB");
  assert.equal(nodes.length, 2);
  assert.equal(edges.length, 1);
  const map = byId(nodes);
  assert.equal(map.get("A")?.data.label, "Start");
  assert.equal(map.get("B")?.data.label, "End");
  assert.equal(edges[0].source, "A");
  assert.equal(edges[0].target, "B");
  assert.equal(edges[0].label, undefined);
  // dagre gives every node a numeric position
  assert.equal(typeof nodes[0].position.x, "number");
  assert.equal(typeof nodes[0].position.y, "number");
});

test("parses flowchart LR direction and pipe-labelled edges", () => {
  const { direction, edges, nodes } = parseMermaidToReactFlow(
    "flowchart LR\nA -->|yes| B\nA -->|no| C",
  );
  assert.equal(direction, "LR");
  assert.equal(nodes.length, 3);
  assert.equal(edges.length, 2);
  assert.deepEqual(
    edges.map((e) => e.label),
    ["yes", "no"],
  );
  // horizontal layout sets handle positions left/right
  assert.equal(nodes[0].sourcePosition, "right");
  assert.equal(nodes[0].targetPosition, "left");
});

test("parses inline dashed edge labels (A -- text --> B)", () => {
  const { edges } = parseMermaidToReactFlow("graph TD\nA -- go here --> B");
  assert.equal(edges.length, 1);
  assert.equal(edges[0].label, "go here");
});

test("detects dotted and thick edge styling", () => {
  const dotted = parseMermaidToReactFlow("flowchart TD\nA -.-> B");
  assert.equal(dotted.edges[0].animated, true);
  assert.equal(dotted.edges[0].style?.strokeDasharray, "5,5");

  const thick = parseMermaidToReactFlow("flowchart TD\nA ==> B");
  assert.equal(thick.edges[0].animated, false);
  assert.equal(thick.edges[0].style?.strokeWidth, 2.5);
});

test("recognises every node shape", () => {
  const src = [
    "flowchart TD",
    "R[Rectangle]",
    "RO(Rounded)",
    "DI{Decision}",
    "CI((Circle))",
    "DB[(Database)]",
    "ST([Stadium])",
  ].join("\n");
  const map = byId(parseMermaidToReactFlow(src).nodes);
  assert.equal(map.get("R")?.data.shape, "rectangle");
  assert.equal(map.get("RO")?.data.shape, "rounded");
  assert.equal(map.get("DI")?.data.shape, "diamond");
  assert.equal(map.get("CI")?.data.shape, "circle");
  assert.equal(map.get("DB")?.data.shape, "database");
  assert.equal(map.get("ST")?.data.shape, "stadium");
});

test("ignores comments, subgraph and end lines but keeps inner nodes", () => {
  const src = [
    "flowchart TD",
    "%% a comment",
    "subgraph Group One",
    "A[Inside] --> B[AlsoInside]",
    "end",
  ].join("\n");
  const { nodes, edges } = parseMermaidToReactFlow(src);
  const map = byId(nodes);
  assert.ok(map.has("A"));
  assert.ok(map.has("B"));
  assert.equal(edges.length, 1);
  // "subgraph"/"end" never become nodes
  assert.ok(!map.has("subgraph"));
  assert.ok(!map.has("end"));
});

test("upgrades a bare node id label when a richer declaration appears", () => {
  // A referenced first with no label, then declared standalone with a label
  const { nodes } = parseMermaidToReactFlow(
    "flowchart TD\nA --> B\nA[Real Label]",
  );
  const map = byId(nodes);
  assert.equal(map.get("A")?.data.label, "Real Label");
  assert.equal(map.get("B")?.data.label, "B");
});

test("falls back to a single info node when nothing parses", () => {
  const { nodes, edges } = parseMermaidToReactFlow("this is just prose text");
  assert.equal(nodes.length, 1);
  assert.equal(edges.length, 0);
  assert.equal(nodes[0].id, "node_0");
  assert.equal(nodes[0].data.shape, "rounded");
  assert.equal(nodes[0].data.label, "this is just prose text");
});

test("parses a converted gantt chart end-to-end", () => {
  const gantt = [
    "gantt",
    "  title Roadmap",
    "  section Build",
    "  Design :d1, 2024-02-01, 5d",
  ].join("\n");
  const { nodes, edges } = parseMermaidToReactFlow(gantt);
  const map = byId(nodes);
  assert.ok(map.has("HEAD"));
  assert.ok(map.has("node_0"));
  assert.equal(edges.length, 1);
  assert.equal(edges[0].source, "HEAD");
});

test("empty input still yields a fallback node without throwing", () => {
  const { nodes } = parseMermaidToReactFlow("   ");
  assert.equal(nodes.length, 1);
  assert.equal(nodes[0].id, "node_0");
});
