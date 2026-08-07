import dagre from "@dagrejs/dagre";
import { type Node, type Edge, Position } from "@xyflow/react";

export type LayoutDirection = "TB" | "LR";

/**
 * Auto layout nodes using dagre graph algorithm.
 * Takes node.measured dimensions (React Flow v12) or fallback defaults.
 * Provides ample ranksep space to ensure edge labels and nodes never overlap.
 */
export function getLayoutedElements(
  nodes: Node[],
  edges: Edge[],
  direction: LayoutDirection = "TB",
): { nodes: Node[]; edges: Edge[] } {
  const isHorizontal = direction === "LR";
  const dagreGraph = new dagre.graphlib.Graph();
  dagreGraph.setDefaultEdgeLabel(() => ({}));

  // Increase ranksep and nodesep so nodes and edge labels never overlap
  dagreGraph.setGraph({
    rankdir: direction,
    nodesep: isHorizontal ? 70 : 90,
    ranksep: isHorizontal ? 140 : 170,
  });

  nodes.forEach((node) => {
    // React Flow v12 measured dimensions or realistic fallbacks
    const width = node.measured?.width ?? node.width ?? 220;
    const height = node.measured?.height ?? node.height ?? 120;
    dagreGraph.setNode(node.id, { width, height });
  });

  edges.forEach((edge) => {
    dagreGraph.setEdge(edge.source, edge.target);
  });

  dagre.layout(dagreGraph);

  const newNodes = nodes.map((node) => {
    const nodeWithPosition = dagreGraph.node(node.id);
    if (!nodeWithPosition) return node;

    const width = node.measured?.width ?? node.width ?? 220;
    const height = node.measured?.height ?? node.height ?? 120;

    return {
      ...node,
      targetPosition: isHorizontal ? Position.Left : Position.Top,
      sourcePosition: isHorizontal ? Position.Right : Position.Bottom,
      // Shift position from center point (Dagre default) to top-left corner (React Flow default)
      position: {
        x: nodeWithPosition.x - width / 2,
        y: nodeWithPosition.y - height / 2,
      },
    };
  });

  return { nodes: newNodes, edges };
}
