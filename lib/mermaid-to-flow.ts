import dagre from "@dagrejs/dagre";
import { Position, type Node, type Edge } from "@xyflow/react";

export type NodeShape =
  | "rectangle"
  | "rounded"
  | "diamond"
  | "circle"
  | "database"
  | "stadium";

export interface ParsedMermaidData extends Record<string, unknown> {
  label: string;
  shape: NodeShape;
}

export type MermaidFlowNode = Node<ParsedMermaidData>;

export interface ParsedGraph {
  nodes: MermaidFlowNode[];
  edges: Edge[];
  direction: "TB" | "LR" | "BT" | "RL";
}

/**
 * Sanitize Mermaid code string before parsing
 */
export function sanitizeMermaidCode(raw: string): string {
  let cleaned = raw.trim();

  // 1. If gantt chart, auto-convert to flowchart TD so it can be parsed as a flowchart
  if (cleaned.startsWith("gantt")) {
    const lines = cleaned.split("\n");
    const titleMatch = lines.find((l) => l.trim().startsWith("title"));
    const titleText = titleMatch ? titleMatch.replace("title", "").trim() : "Lịch trình";
    const tasks: Array<{ section: string; name: string; time: string }> = [];
    let currentSection = "Tổng quan";

    for (const l of lines) {
      const line = l.trim();
      if (line.startsWith("section")) {
        currentSection = line.replace("section", "").trim();
      } else if (line.includes(":") && !line.startsWith("dateFormat") && !line.startsWith("axisFormat")) {
        const parts = line.split(":");
        const rawName = parts[0].trim().replace(/^(🔴|🟢|🔵|🟡)\s*/, "");
        const meta = parts[1] ? parts[1].split(",").map((s) => s.trim()) : [];
        const timeStr = meta[1] || meta[0] || "";
        tasks.push({ section: currentSection, name: rawName, time: timeStr });
      }
    }

    if (tasks.length > 0) {
      const flowchartLines = [
        "flowchart TD",
        `    HEAD["📅 ${titleText}"]`,
      ];
      let prevId = "HEAD";
      tasks.forEach((t, idx) => {
        const id = `node_${idx}`;
        const timeLabel = t.time ? `<br/>⏱️ ${t.time}` : "";
        flowchartLines.push(`    ${id}["${t.section}: ${t.name}${timeLabel}"]`);
        flowchartLines.push(`    ${prevId} --> ${id}`);
        prevId = id;
      });
      return flowchartLines.join("\n");
    }
  }

  // 2. Fix unescaped asterisks or broken quotes
  cleaned = cleaned.replace(/(\w+\["[^"]*?)\*+([^"]*?"\])/g, "$1$2");

  return cleaned;
}

export function cleanLabel(raw: string): string {
  if (!raw) return "";
  let s = raw.trim();

  // Strip surrounding quotes or pipes repeatedly
  let prev = "";
  while (s !== prev) {
    prev = s;
    s = s.trim();
    if (
      (s.startsWith('"') && s.endsWith('"')) ||
      (s.startsWith("'") && s.endsWith("'")) ||
      (s.startsWith('`') && s.endsWith('`')) ||
      (s.startsWith('|') && s.endsWith('|'))
    ) {
      s = s.slice(1, -1);
    }
  }

  // Unescape backslash-escaped quotes
  s = s.replace(/\\(["'])/g, "$1");

  // Replace common HTML entities
  s = s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");

  // Replace <br/>, <br>, <br />, </br> with newline \n
  s = s.replace(/<br\s*\/?>/gi, "\n").replace(/<\/br>/gi, "");

  return s.trim();
}

/**
 * Extract node ID, label, and shape from a raw node representation
 */
function parseNodeToken(rawToken: string): { id: string; label: string; shape: NodeShape } {
  const token = rawToken.trim();

  // Database [(Label)]
  const dbMatch = token.match(/^([A-Za-z0-9_]+)\[\((.*?)\)\]$/);
  if (dbMatch) {
    return { id: dbMatch[1], label: cleanLabel(dbMatch[2]), shape: "database" };
  }

  // Stadium ([Label])
  const stadiumMatch = token.match(/^([A-Za-z0-9_]+)\(\[(.*?)\]\)$/);
  if (stadiumMatch) {
    return { id: stadiumMatch[1], label: cleanLabel(stadiumMatch[2]), shape: "stadium" };
  }

  // Circle ((Label))
  const circleMatch = token.match(/^([A-Za-z0-9_]+)\(\((.*?)\)\)$/);
  if (circleMatch) {
    return { id: circleMatch[1], label: cleanLabel(circleMatch[2]), shape: "circle" };
  }

  // Diamond / Decision {Label} or {{Label}}
  const diamondMatch = token.match(/^([A-Za-z0-9_]+)\{+(.*?)\}+$/);
  if (diamondMatch) {
    return { id: diamondMatch[1], label: cleanLabel(diamondMatch[2]), shape: "diamond" };
  }

  // Rounded rectangle (Label)
  const roundedMatch = token.match(/^([A-Za-z0-9_]+)\((.*?)\)$/);
  if (roundedMatch) {
    return { id: roundedMatch[1], label: cleanLabel(roundedMatch[2]), shape: "rounded" };
  }

  // Square / Rectangle [Label]
  const rectMatch = token.match(/^([A-Za-z0-9_]+)\[(.*?)\]$/);
  if (rectMatch) {
    return { id: rectMatch[1], label: cleanLabel(rectMatch[2]), shape: "rectangle" };
  }

  // Plain ID (without brackets)
  const plainId = token.replace(/[^A-Za-z0-9_]/g, "");
  return { id: plainId, label: plainId, shape: "rectangle" };
}

/**
 * Parse Mermaid code into React Flow nodes and edges, then apply Dagre auto-layout
 */
export function parseMermaidToReactFlow(rawMermaid: string): ParsedGraph {
  const code = sanitizeMermaidCode(rawMermaid);
  const lines = code.split("\n");

  let direction: "TB" | "LR" | "BT" | "RL" = "TB";
  const nodesMap = new Map<string, MermaidFlowNode>();
  const edges: Edge[] = [];

  const getOrCreateNode = (rawToken: string): MermaidFlowNode => {
    const { id, label, shape } = parseNodeToken(rawToken);
    if (!nodesMap.has(id)) {
      const newNode: MermaidFlowNode = {
        id,
        type: "mermaidNode",
        data: { label, shape },
        position: { x: 0, y: 0 },
      };
      nodesMap.set(id, newNode);
      return newNode;
    }
    const existing = nodesMap.get(id)!;
    if (label && label !== id && existing.data.label === id) {
      existing.data.label = label;
      existing.data.shape = shape;
    }
    return existing;
  };

  // Regex patterns for arrows
  const edgeRegexes = [
    // A[...] -->|label| B[...]
    /^(.+?)\s*(?:-->|==>|-\.->|---)\|([^|]+)\|\s*(.+)$/,
    // A[...] -- label --> B[...]
    /^(.+?)\s*--\s*(.*?)\s*-->(.+)$/,
    // A[...] -. label .-> B[...] or A == label ==> B[...]
    /^(.+?)\s*(?:--|==|-\.)\s*(.*?)\s*(?:-->|==>|-\.->|---)\s*(.+)$/,
    // A[...] --> B[...]
    /^(.+?)\s*(?:-->|==>|-\.->|---)\s*(.+)$/,
  ];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("%%") || trimmed.startsWith("subgraph") || trimmed.startsWith("end")) {
      continue;
    }

    // Direction line
    const dirMatch = trimmed.match(/^(?:flowchart|graph)\s+(TD|TB|LR|RL|BT)/i);
    if (dirMatch) {
      const dir = dirMatch[1].toUpperCase();
      if (dir === "TD" || dir === "TB") direction = "TB";
      else if (dir === "LR") direction = "LR";
      else if (dir === "RL") direction = "RL";
      else if (dir === "BT") direction = "BT";
      continue;
    }

    let parsedEdge = false;

    // Check edge matches
    for (const regex of edgeRegexes) {
      const match = trimmed.match(regex);
      if (match) {
        let srcToken = "";
        let tgtToken = "";
        let edgeLabel = "";

        if (match.length === 4) {
          srcToken = match[1];
          edgeLabel = cleanLabel(match[2]);
          tgtToken = match[3];
        } else if (match.length === 3) {
          srcToken = match[1];
          tgtToken = match[2];
        }

        if (srcToken && tgtToken) {
          const srcNode = getOrCreateNode(srcToken);
          const tgtNode = getOrCreateNode(tgtToken);

          const isDotted = trimmed.includes("-.-") || trimmed.includes("-.");
          const isThick = trimmed.includes("==>");

          edges.push({
            id: `edge-${srcNode.id}-${tgtNode.id}-${edges.length}`,
            source: srcNode.id,
            target: tgtNode.id,
            label: edgeLabel || undefined,
            type: "default",
            animated: isDotted,
            style: {
              stroke: "var(--border)",
              strokeWidth: isThick ? 2.5 : 1.5,
              strokeDasharray: isDotted ? "5,5" : undefined,
            },
          });
          parsedEdge = true;
          break;
        }
      }
    }

    // Single standalone node declaration e.g. A["Hello World"]
    if (!parsedEdge) {
      const standaloneMatch = trimmed.match(/^([A-Za-z0-9_]+[\[\(\{\<].+?[\]\)\}\>]*)$/);
      if (standaloneMatch) {
        getOrCreateNode(standaloneMatch[1]);
      }
    }
  }

  // Fallback if no nodes found: create a single info node
  if (nodesMap.size === 0) {
    const singleNode: MermaidFlowNode = {
      id: "node_0",
      type: "mermaidNode",
      data: { label: code || "Diagram", shape: "rounded" },
      position: { x: 0, y: 0 },
    };
    nodesMap.set("node_0", singleNode);
  }

  // Perform Dagre Layout calculation
  const g = new dagre.graphlib.Graph();
  g.setGraph({
    rankdir: direction,
    nodesep: 60,
    ranksep: 75,
    marginx: 30,
    marginy: 30,
  });
  g.setDefaultEdgeLabel(() => ({}));

  nodesMap.forEach((node) => {
    // Estimate width & height based on label length & multiline count
    const labelLines = node.data.label.split("\n");
    const maxLineLength = Math.max(...labelLines.map((l) => l.length));

    let width = Math.max(180, Math.min(320, maxLineLength * 9 + 44));
    let height = Math.max(56, labelLines.length * 22 + 28);

    if (node.data.shape === "diamond") {
      width = Math.max(170, Math.min(340, maxLineLength * 10 + 60));
      height = Math.max(90, labelLines.length * 22 + 46);
    } else if (node.data.shape === "circle") {
      const size = Math.max(110, maxLineLength * 9 + 34);
      width = size;
      height = size;
    }

    // Attach width and height to node data for exact DOM matching
    (node.data as Record<string, unknown>).width = width;
    (node.data as Record<string, unknown>).height = height;

    g.setNode(node.id, { width, height });
  });

  edges.forEach((edge) => {
    g.setEdge(edge.source, edge.target);
  });

  dagre.layout(g);

  // Determine handle positions based on layout direction (per React Flow official Dagre pattern)
  const isHorizontal = direction === "LR" || direction === "RL";

  // Raw nodes from Dagre layout
  const rawNodes = Array.from(nodesMap.values()).map((node) => {
    const posNode = g.node(node.id);
    const w = posNode?.width ?? 160;
    const h = posNode?.height ?? 54;
    return {
      id: node.id,
      node,
      cx: posNode?.x ?? 0,
      cy: posNode?.y ?? 0,
      w,
      h,
    };
  });

  const nodeItemMap = new Map(rawNodes.map((item) => [item.id, item]));

  // Build parent-child relationships for alignment
  const outDegreeMap = new Map<string, string[]>();
  const inDegreeMap = new Map<string, string[]>();

  edges.forEach((edge) => {
    if (!outDegreeMap.has(edge.source)) outDegreeMap.set(edge.source, []);
    outDegreeMap.get(edge.source)!.push(edge.target);

    if (!inDegreeMap.has(edge.target)) inDegreeMap.set(edge.target, []);
    inDegreeMap.get(edge.target)!.push(edge.source);
  });

  // Step 1: Alignment for 1-to-1 parent-child chains (e.g. Node 1 -> Diamond Node)
  // Ensures single parent-child nodes are centered on the exact same X (or Y) axis!
  for (const item of rawNodes) {
    const children = outDegreeMap.get(item.id) || [];
    if (children.length === 1) {
      const childId = children[0];
      const parentsOfChild = inDegreeMap.get(childId) || [];
      if (parentsOfChild.length === 1) {
        const childItem = nodeItemMap.get(childId);
        if (childItem) {
          if (!isHorizontal) {
            childItem.cx = item.cx; // Align center X perfectly
          } else {
            childItem.cy = item.cy; // Align center Y perfectly
          }
        }
      }
    }
  }

  // Step 2: Snap Y for vertical layout (or Snap X for horizontal layout) for same rank siblings
  if (!isHorizontal) {
    // Group by Y (within 35px threshold)
    const yGroups: Array<{ sumY: number; count: number; items: typeof rawNodes }> = [];
    for (const item of rawNodes) {
      const group = yGroups.find((g) => Math.abs(g.sumY / g.count - item.cy) < 35);
      if (group) {
        group.items.push(item);
        group.sumY += item.cy;
        group.count += 1;
      } else {
        yGroups.push({ sumY: item.cy, count: 1, items: [item] });
      }
    }
    for (const g of yGroups) {
      const avgY = Math.round(g.sumY / g.count);
      for (const item of g.items) {
        item.cy = avgY;
      }
    }
  } else {
    // Group by X for horizontal layout
    const xGroups: Array<{ sumX: number; count: number; items: typeof rawNodes }> = [];
    for (const item of rawNodes) {
      const group = xGroups.find((g) => Math.abs(g.sumX / g.count - item.cx) < 35);
      if (group) {
        group.items.push(item);
        group.sumX += item.cx;
        group.count += 1;
      } else {
        xGroups.push({ sumX: item.cx, count: 1, items: [item] });
      }
    }
    for (const g of xGroups) {
      const avgX = Math.round(g.sumX / g.count);
      for (const item of g.items) {
        item.cx = avgX;
      }
    }
  }

  // Position nodes based on aligned layout, and set sourcePosition/targetPosition on each node
  const layoutedNodes: MermaidFlowNode[] = rawNodes.map(({ node, cx, cy, w, h }) => {
    return {
      ...node,
      sourcePosition: isHorizontal ? Position.Right : Position.Bottom,
      targetPosition: isHorizontal ? Position.Left : Position.Top,
      position: {
        x: cx - w / 2,
        y: cy - h / 2,
      },
    };
  });

  return { nodes: layoutedNodes, edges, direction };
}
