import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  type Node,
  type Edge,
  type OnNodesChange,
  type OnEdgesChange,
  type OnConnect,
  applyNodeChanges,
  applyEdgeChanges,
  addEdge,
  MarkerType,
  type Viewport,
  Position,
} from "@xyflow/react";
import { getLayoutedElements, type LayoutDirection } from "@/lib/canvas-layout";

export type CanvasNodeShape = "square" | "circle" | "diamond" | "pill" | "triangle";
export type StickyColor = "yellow" | "pink" | "green" | "blue" | "purple" | "dark";

export type DatabaseField = {
  id: string;
  name: string;
  type: string;
  isPk?: boolean;
  isFk?: boolean;
};

export type CanvasNodeData = {
  label: string;
  color?: string;
  shape?: CanvasNodeShape;
  imageUrl?: string;
  fields?: DatabaseField[];
  fontSize?: "sm" | "base" | "lg";
  width?: number;
  height?: number;
  borderColor?: string;
  subLabel?: string;
};

export type BackgroundType = "dots" | "lines" | "cross" | "none";
export type EdgeTypeOption = "smoothstep" | "default" | "straight" | "step" | "buttonEdge";

export type CanvasState = {
  nodes: Node<CanvasNodeData>[];
  edges: Edge[];
  viewport: Viewport;
  history: { nodes: Node<CanvasNodeData>[]; edges: Edge[] }[];
  historyIndex: number;

  snapToGrid: boolean;
  backgroundVariant: BackgroundType;
  defaultEdgeType: EdgeTypeOption;
  defaultEdgeAnimated: boolean;
  defaultEdgeColor: string;

  onNodesChange: OnNodesChange<Node<CanvasNodeData>>;
  onEdgesChange: OnEdgesChange;
  onConnect: OnConnect;
  setViewport: (viewport: Viewport) => void;
  addNode: (node: Node<CanvasNodeData>) => void;
  deleteSelected: () => void;
  updateNodeData: (nodeId: string, patch: Partial<CanvasNodeData>) => void;
  updateNodeLabel: (nodeId: string, label: string) => void;
  duplicateSelected: () => void;
  bringToFront: (nodeId: string) => void;
  sendToBack: (nodeId: string) => void;

  updateEdgeData: (edgeId: string, patch: Partial<Edge>) => void;
  deleteEdge: (edgeId: string) => void;
  setSnapToGrid: (snap: boolean) => void;
  setBackgroundVariant: (variant: BackgroundType) => void;
  setDefaultEdgeType: (type: EdgeTypeOption) => void;
  setDefaultEdgeAnimated: (animated: boolean) => void;
  setDefaultEdgeColor: (color: string) => void;

  autoLayout: (direction: LayoutDirection) => void;
  importDiagram: (jsonString: string) => boolean;
  exportDiagram: () => string;
  loadTemplate: (templateName: "flowchart" | "erd" | "mindmap") => void;

  selectAll: () => void;
  deselectAll: () => void;
  copySelected: () => void;
  pasteCopied: () => void;
  nudgeSelected: (dx: number, dy: number) => void;

  undo: () => void;
  redo: () => void;
  clear: () => void;
};

function pushHistory(
  state: CanvasState,
): Pick<CanvasState, "history" | "historyIndex"> {
  const snapshot = {
    nodes: state.nodes.map((n) => ({ ...n, data: { ...n.data } })),
    edges: state.edges.map((e) => ({ ...e })),
  };
  const newHistory = state.history.slice(0, state.historyIndex + 1);
  newHistory.push(snapshot);
  if (newHistory.length > 50) newHistory.shift();
  return { history: newHistory, historyIndex: newHistory.length - 1 };
}

let nodeCounter = 0;

export function nextNodeId(prefix = "node"): string {
  nodeCounter++;
  return `${prefix}_${Date.now()}_${nodeCounter}`;
}

export const useCanvasStore = create<CanvasState>()(
  persist(
    (set, get) => ({
      nodes: [],
      edges: [],
      viewport: { x: 0, y: 0, zoom: 1 },
      history: [],
      historyIndex: -1,

      snapToGrid: true,
      backgroundVariant: "dots",
      defaultEdgeType: "buttonEdge",
      defaultEdgeAnimated: true,
      defaultEdgeColor: "#10b981",

      onNodesChange: (changes) => {
        const prev = get();
        const nextNodes = applyNodeChanges(changes, prev.nodes) as Node<CanvasNodeData>[];
        const historyUpdate = pushHistory(prev);
        set({ nodes: nextNodes, ...historyUpdate });
      },

      onEdgesChange: (changes) => {
        const prev = get();
        const nextEdges = applyEdgeChanges(changes, prev.edges);
        const historyUpdate = pushHistory(prev);
        set({ edges: nextEdges, ...historyUpdate });
      },

      onConnect: (connection) => {
        const prev = get();
        const edgeColor = prev.defaultEdgeColor;
        const newEdge: Edge = {
          ...connection,
          id: `edge_${connection.source}_${connection.target}_${Date.now()}`,
          type: prev.defaultEdgeType,
          animated: prev.defaultEdgeAnimated,
          markerEnd: {
            type: MarkerType.ArrowClosed,
            width: 18,
            height: 18,
            color: edgeColor,
          },
          style: { strokeWidth: 2, stroke: edgeColor },
        };
        const nextEdges = addEdge(newEdge, prev.edges);
        const historyUpdate = pushHistory(prev);
        set({ edges: nextEdges, ...historyUpdate });
      },

      setViewport: (viewport) => set({ viewport }),

      addNode: (node) => {
        const prev = get();
        const historyUpdate = pushHistory(prev);
        set({ nodes: [...prev.nodes, node], ...historyUpdate });
      },

      deleteSelected: () => {
        const prev = get();
        const selectedNodeIds = new Set(
          prev.nodes.filter((n) => n.selected).map((n) => n.id),
        );
        const selectedEdgeIds = new Set(
          prev.edges.filter((e) => e.selected).map((e) => e.id),
        );
        const nextNodes = prev.nodes.filter((n) => !selectedNodeIds.has(n.id));
        const nextEdges = prev.edges.filter(
          (e) =>
            !selectedEdgeIds.has(e.id) &&
            !selectedNodeIds.has(e.source) &&
            !selectedNodeIds.has(e.target),
        );
        const historyUpdate = pushHistory(prev);
        set({ nodes: nextNodes, edges: nextEdges, ...historyUpdate });
      },

      updateNodeData: (nodeId, patch) => {
        const prev = get();
        const nextNodes = prev.nodes.map((n) =>
          n.id === nodeId ? { ...n, data: { ...n.data, ...patch } } : n,
        );
        const historyUpdate = pushHistory(prev);
        set({ nodes: nextNodes, ...historyUpdate });
      },

      updateNodeLabel: (nodeId, label) => {
        get().updateNodeData(nodeId, { label });
      },

      duplicateSelected: () => {
        const prev = get();
        const selectedNodes = prev.nodes.filter((n) => n.selected);
        if (selectedNodes.length === 0) return;

        const idMap = new Map<string, string>();
        const duplicatedNodes: Node<CanvasNodeData>[] = selectedNodes.map((n) => {
          const newId = nextNodeId(n.type || "node");
          idMap.set(n.id, newId);
          return {
            ...n,
            id: newId,
            selected: true,
            position: { x: n.position.x + 30, y: n.position.y + 30 },
            data: { ...n.data },
          };
        });

        // Unselect old nodes
        const unselectedNodes = prev.nodes.map((n) => ({ ...n, selected: false }));

        // Duplicate connected edges between selected nodes
        const duplicatedEdges: Edge[] = prev.edges
          .filter((e) => idMap.has(e.source) && idMap.has(e.target))
          .map((e) => ({
            ...e,
            id: `edge_${idMap.get(e.source)}_${idMap.get(e.target)}_${Date.now()}`,
            source: idMap.get(e.source)!,
            target: idMap.get(e.target)!,
          }));

        const historyUpdate = pushHistory(prev);
        set({
          nodes: [...unselectedNodes, ...duplicatedNodes],
          edges: [...prev.edges, ...duplicatedEdges],
          ...historyUpdate,
        });
      },

      bringToFront: (nodeId) => {
        const prev = get();
        const index = prev.nodes.findIndex((n) => n.id === nodeId);
        if (index === -1 || index === prev.nodes.length - 1) return;
        const targetNode = prev.nodes[index];
        const remaining = prev.nodes.filter((n) => n.id !== nodeId);
        const historyUpdate = pushHistory(prev);
        set({ nodes: [...remaining, targetNode], ...historyUpdate });
      },

      sendToBack: (nodeId) => {
        const prev = get();
        const index = prev.nodes.findIndex((n) => n.id === nodeId);
        if (index <= 0) return;
        const targetNode = prev.nodes[index];
        const remaining = prev.nodes.filter((n) => n.id !== nodeId);
        const historyUpdate = pushHistory(prev);
        set({ nodes: [targetNode, ...remaining], ...historyUpdate });
      },

      selectAll: () => {
        const prev = get();
        set({
          nodes: prev.nodes.map((n) => ({ ...n, selected: true })),
          edges: prev.edges.map((e) => ({ ...e, selected: true })),
        });
      },

      deselectAll: () => {
        const prev = get();
        set({
          nodes: prev.nodes.map((n) => ({ ...n, selected: false })),
          edges: prev.edges.map((e) => ({ ...e, selected: false })),
        });
      },

      copySelected: () => {
        const prev = get();
        const selected = prev.nodes.filter((n) => n.selected);
        (window as unknown as { _canvasClipboard?: Node<CanvasNodeData>[] })._canvasClipboard = selected;
      },

      pasteCopied: () => {
        const prev = get();
        const clipboard = (window as unknown as { _canvasClipboard?: Node<CanvasNodeData>[] })._canvasClipboard;
        if (!clipboard || clipboard.length === 0) return;

        const idMap = new Map<string, string>();
        const pastedNodes: Node<CanvasNodeData>[] = clipboard.map((n) => {
          const newId = nextNodeId(n.type || "node");
          idMap.set(n.id, newId);
          return {
            ...n,
            id: newId,
            selected: true,
            position: { x: n.position.x + 35, y: n.position.y + 35 },
            data: { ...n.data },
          };
        });

        const unselectedNodes = prev.nodes.map((n) => ({ ...n, selected: false }));
        const historyUpdate = pushHistory(prev);

        set({
          nodes: [...unselectedNodes, ...pastedNodes],
          ...historyUpdate,
        });
      },

      nudgeSelected: (dx, dy) => {
        const prev = get();
        const nextNodes = prev.nodes.map((n) =>
          n.selected
            ? { ...n, position: { x: n.position.x + dx, y: n.position.y + dy } }
            : n,
        );
        set({ nodes: nextNodes });
      },

      updateEdgeData: (edgeId, patch) => {
        const prev = get();
        const nextEdges = prev.edges.map((e) =>
          e.id === edgeId ? { ...e, ...patch } : e,
        );
        const historyUpdate = pushHistory(prev);
        set({ edges: nextEdges, ...historyUpdate });
      },

      deleteEdge: (edgeId) => {
        const prev = get();
        const nextEdges = prev.edges.filter((e) => e.id !== edgeId);
        const historyUpdate = pushHistory(prev);
        set({ edges: nextEdges, ...historyUpdate });
      },

      setSnapToGrid: (snapToGrid) => set({ snapToGrid }),
      setBackgroundVariant: (backgroundVariant) => set({ backgroundVariant }),
      setDefaultEdgeType: (defaultEdgeType) => set({ defaultEdgeType }),
      setDefaultEdgeAnimated: (defaultEdgeAnimated) => set({ defaultEdgeAnimated }),
      setDefaultEdgeColor: (defaultEdgeColor) => set({ defaultEdgeColor }),

      autoLayout: (direction) => {
        const prev = get();
        if (prev.nodes.length === 0) return;
        const { nodes: layoutedNodes, edges: layoutedEdges } = getLayoutedElements(
          prev.nodes,
          prev.edges,
          direction,
        );
        const historyUpdate = pushHistory(prev);
        set({
          nodes: layoutedNodes as Node<CanvasNodeData>[],
          edges: layoutedEdges,
          ...historyUpdate,
        });
      },

      importDiagram: (jsonString) => {
        try {
          const parsed = JSON.parse(jsonString);
          if (Array.isArray(parsed.nodes) && Array.isArray(parsed.edges)) {
            const prev = get();
            const historyUpdate = pushHistory(prev);
            set({
              nodes: parsed.nodes,
              edges: parsed.edges,
              viewport: parsed.viewport || { x: 0, y: 0, zoom: 1 },
              ...historyUpdate,
            });
            return true;
          }
        } catch (e) {
          console.error("Failed to import diagram JSON:", e);
        }
        return false;
      },

      exportDiagram: () => {
        const { nodes, edges, viewport } = get();
        return JSON.stringify({ nodes, edges, viewport }, null, 2);
      },

      loadTemplate: (templateName) => {
        const prev = get();
        let newNodes: Node<CanvasNodeData>[] = [];
        let newEdges: Edge[] = [];

        if (templateName === "flowchart") {
          newNodes = [
            {
              id: "start",
              type: "shapeNode",
              position: { x: 270, y: 40 },
              style: { width: 160, height: 60 },
              data: { label: "1. Bắt đầu", shape: "pill", color: "emerald" },
              sourcePosition: Position.Bottom,
              targetPosition: Position.Top,
            },
            {
              id: "process1",
              type: "textNode",
              position: { x: 230, y: 170 },
              style: { width: 240, height: 75 },
              data: { label: "2. Gửi đơn & Thanh toán" },
              sourcePosition: Position.Bottom,
              targetPosition: Position.Top,
            },
            {
              id: "decision",
              type: "shapeNode",
              position: { x: 290, y: 330 },
              style: { width: 120, height: 90 },
              data: { label: "Hợp lệ?", shape: "diamond", color: "amber" },
              sourcePosition: Position.Bottom,
              targetPosition: Position.Top,
            },
            {
              id: "process2",
              type: "textNode",
              position: { x: 230, y: 490 },
              style: { width: 240, height: 75 },
              data: { label: "3. Đóng gói & Giao sản phẩm" },
              sourcePosition: Position.Bottom,
              targetPosition: Position.Top,
            },
            {
              id: "end",
              type: "shapeNode",
              position: { x: 270, y: 650 },
              style: { width: 160, height: 60 },
              data: { label: "4. Hoàn tất đơn", shape: "pill", color: "blue" },
              sourcePosition: Position.Bottom,
              targetPosition: Position.Top,
            },
          ];
          newEdges = [
            {
              id: "e1",
              source: "start",
              sourceHandle: "source-bottom",
              target: "process1",
              targetHandle: "target-top",
              type: "buttonEdge",
              animated: true,
              style: { stroke: "#10b981", strokeWidth: 2 },
            },
            {
              id: "e2",
              source: "process1",
              sourceHandle: "source-bottom",
              target: "decision",
              targetHandle: "target-top",
              type: "buttonEdge",
              animated: true,
              style: { stroke: "#10b981", strokeWidth: 2 },
            },
            {
              id: "e3",
              source: "decision",
              sourceHandle: "source-bottom",
              target: "process2",
              targetHandle: "target-top",
              label: "Đúng",
              type: "buttonEdge",
              animated: true,
              style: { stroke: "#10b981", strokeWidth: 2 },
            },
            {
              id: "e4",
              source: "process2",
              sourceHandle: "source-bottom",
              target: "end",
              targetHandle: "target-top",
              label: "Xong",
              type: "buttonEdge",
              animated: true,
              style: { stroke: "#10b981", strokeWidth: 2 },
            },
          ];
        } else if (templateName === "erd") {
          newNodes = [
            {
              id: "users_table",
              type: "databaseNode",
              position: { x: 80, y: 100 },
              data: {
                label: "Users",
                fields: [
                  { id: "f1", name: "id", type: "UUID", isPk: true },
                  { id: "f2", name: "email", type: "VARCHAR(255)" },
                  { id: "f3", name: "full_name", type: "VARCHAR(100)" },
                  { id: "f4", name: "created_at", type: "TIMESTAMP" },
                ],
              },
            },
            {
              id: "orders_table",
              type: "databaseNode",
              position: { x: 440, y: 100 },
              data: {
                label: "Orders",
                fields: [
                  { id: "o1", name: "id", type: "UUID", isPk: true },
                  { id: "o2", name: "user_id", type: "UUID", isFk: true },
                  { id: "o3", name: "total_amount", type: "DECIMAL" },
                  { id: "o4", name: "status", type: "VARCHAR(50)" },
                ],
              },
            },
            {
              id: "products_table",
              type: "databaseNode",
              position: { x: 800, y: 100 },
              data: {
                label: "Products",
                fields: [
                  { id: "p1", name: "id", type: "UUID", isPk: true },
                  { id: "p2", name: "title", type: "VARCHAR(255)" },
                  { id: "p3", name: "price", type: "DECIMAL" },
                ],
              },
            },
          ];
          newEdges = [
            {
              id: "e_erd_1",
              source: "users_table",
              sourceHandle: "field-source-f1",
              target: "orders_table",
              targetHandle: "field-target-o2",
              label: "1 : N (User Orders)",
              type: "buttonEdge",
              animated: true,
              style: { stroke: "#3b82f6", strokeWidth: 2 },
            },
            {
              id: "e_erd_2",
              source: "orders_table",
              sourceHandle: "field-source-o1",
              target: "products_table",
              targetHandle: "field-target-p1",
              label: "N : M",
              type: "buttonEdge",
              animated: true,
              style: { stroke: "#8b5cf6", strokeWidth: 2 },
            },
          ];
        } else if (templateName === "mindmap") {
          newNodes = [
            {
              id: "root",
              type: "textNode",
              position: { x: 380, y: 220 },
              style: { width: 220, height: 70 },
              data: { label: "🚀 Định Hướng Dự Án 2026" },
            },
            {
              id: "branch1",
              type: "stickyNode",
              position: { x: 60, y: 60 },
              style: { width: 200, height: 120 },
              data: { label: "🎨 Thiết Kế UI/UX\n- Glassmorphism Theme\n- Custom Canvas Nodes", color: "blue" },
            },
            {
              id: "branch2",
              type: "stickyNode",
              position: { x: 700, y: 60 },
              style: { width: 200, height: 120 },
              data: { label: "⚡ Backend Engine\n- Drizzle ORM Sync\n- WebSockets Realtime", color: "green" },
            },
            {
              id: "branch3",
              type: "stickyNode",
              position: { x: 60, y: 380 },
              style: { width: 200, height: 120 },
              data: { label: "🤖 AI Assistant\n- DeepSeek Integration\n- Auto Code Generator", color: "purple" },
            },
            {
              id: "branch4",
              type: "stickyNode",
              position: { x: 700, y: 380 },
              style: { width: 200, height: 120 },
              data: { label: "🧪 Kiểm Thử QA\n- Automated E2E Suite\n- CI/CD Pipeline", color: "yellow" },
            },
          ];
          newEdges = [
            { id: "m1", source: "root", target: "branch1", type: "buttonEdge", animated: true, style: { stroke: "#3b82f6", strokeWidth: 2 } },
            { id: "m2", source: "root", target: "branch2", type: "buttonEdge", animated: true, style: { stroke: "#22c55e", strokeWidth: 2 } },
            { id: "m3", source: "root", target: "branch3", type: "buttonEdge", animated: true, style: { stroke: "#a855f7", strokeWidth: 2 } },
            { id: "m4", source: "root", target: "branch4", type: "buttonEdge", animated: true, style: { stroke: "#eab308", strokeWidth: 2 } },
          ];
        }

        const historyUpdate = pushHistory(prev);
        set({ nodes: newNodes, edges: newEdges, ...historyUpdate });
      },

      undo: () => {
        const { history, historyIndex } = get();
        if (historyIndex < 0) return;
        const entry = history[historyIndex];
        set({
          nodes: entry.nodes.map((n) => ({ ...n, data: { ...n.data } })),
          edges: entry.edges.map((e) => ({ ...e })),
          historyIndex: historyIndex - 1,
        });
      },

      redo: () => {
        const { history, historyIndex } = get();
        if (historyIndex >= history.length - 1) return;
        const entry = history[historyIndex + 1];
        set({
          nodes: entry.nodes.map((n) => ({ ...n, data: { ...n.data } })),
          edges: entry.edges.map((e) => ({ ...e })),
          historyIndex: historyIndex + 1,
        });
      },

      clear: () => {
        const prev = get();
        const historyUpdate = pushHistory(prev);
        set({ nodes: [], edges: [], ...historyUpdate });
      },
    }),
    {
      name: "chart-lab-canvas",
      partialize: (state) => ({
        nodes: state.nodes,
        edges: state.edges,
        viewport: state.viewport,
        snapToGrid: state.snapToGrid,
        backgroundVariant: state.backgroundVariant,
        defaultEdgeType: state.defaultEdgeType,
        defaultEdgeAnimated: state.defaultEdgeAnimated,
        defaultEdgeColor: state.defaultEdgeColor,
      }),
    },
  ),
);
