"use client";

import { useMemo, useState } from "react";

import {
  Background,
  Controls,
  ReactFlow,
  type Edge,
  type Node,
  type NodeMouseHandler,
} from "@xyflow/react";

import dagre from "@dagrejs/dagre";

import "@xyflow/react/dist/style.css";

type DependencyGraphData = {
  nodes: {
    id: string;
    type: string;
  }[];

  edges: {
    from: string;
    to: string;
    type: string;
    details?: string;
  }[];

  circularDependencies: string[][];
};

type DependencyGraphProps = {
  graph: DependencyGraphData;
  className?: string;
  isFullscreen?: boolean;
};

const NODE_WIDTH = 230;
const NODE_HEIGHT = 60;

function getLayoutedElements(graph: DependencyGraphData) {
  const dagreGraph = new dagre.graphlib.Graph();

  dagreGraph.setDefaultEdgeLabel(() => ({}));

  dagreGraph.setGraph({
    rankdir: "LR",
    align: "UL",
    nodesep: 90,
    ranksep: 220,
    marginx: 80,
    marginy: 80,
  });

  const nodes: Node[] = graph.nodes.map((node) => {
    dagreGraph.setNode(node.id, {
      width: NODE_WIDTH,
      height: NODE_HEIGHT,
    });

    return {
      id: node.id,

      type: "default",

      position: {
        x: 0,
        y: 0,
      },

      data: {
        label: node.id,
        type: node.type,
      },

      style: {
        width: NODE_WIDTH,
        minHeight: NODE_HEIGHT,

        background:
          node.type === "api"
            ? "#312e81"
            : node.type === "external"
              ? "#334155"
              : "#111827",

        color: "#e2e8f0",

        border:
          node.type === "api"
            ? "1px solid #818cf8"
            : node.type === "external"
              ? "1px solid #64748b"
              : "1px solid #334155",

        borderRadius: "8px",

        padding: "10px",

        fontSize: "11px",

        overflow: "hidden",

        textOverflow: "ellipsis",

        whiteSpace: "nowrap",
      },
    };
  });

  const edges: Edge[] = graph.edges.map((edge, index) => {
    dagreGraph.setEdge(edge.from, edge.to);

    const isApiCall = edge.type === "api-call";

    const isApiRoute = edge.type === "api-route";

    const isExport = edge.type === "export";

    let stroke = "#475569";

    if (isApiCall) {
      stroke = "#818cf8";
    } else if (isApiRoute) {
      stroke = "#38bdf8";
    } else if (isExport) {
      stroke = "#a78bfa";
    }

    return {
      id: `${edge.from}-${edge.to}-${index}`,

      source: edge.from,

      target: edge.to,

      type: "smoothstep",

      label:
        edge.type === "api-call"
          ? "API"
          : edge.type === "api-route"
            ? "ROUTE"
            : edge.type === "export"
              ? "EXPORT"
              : undefined,

      animated: isApiCall,

      style: {
        stroke,

        strokeWidth: isApiCall ? 1.8 : 1,

        opacity: 0.65,
      },

      labelStyle: {
        fill: "#cbd5e1",

        fontSize: 9,

        fontWeight: 500,
      },

      labelBgStyle: {
        fill: "#080c12",

        fillOpacity: 0.9,

        stroke: "#1e293b",

        strokeWidth: 1,
      },

      labelBgPadding: [4, 2] as [number, number],

      labelBgBorderRadius: 3,
    };
  });

  dagre.layout(dagreGraph);

  for (const node of nodes) {
    const position = dagreGraph.node(node.id);

    if (!position) {
      continue;
    }

    node.position = {
      x: position.x - NODE_WIDTH / 2,

      y: position.y - NODE_HEIGHT / 2,
    };
  }

  return {
    nodes,
    edges,
  };
}

export default function DependencyGraph({
  graph,
  className,
  isFullscreen = false,
}: DependencyGraphProps) {
  const [selectedNode, setSelectedNode] = useState<string | null>(null);

  const layoutedGraph = useMemo(() => getLayoutedElements(graph), [graph]);

  /*
   * ------------------------------------------
   * FIND RELATED NODES
   * ------------------------------------------
   */

  const relatedNodes = useMemo(() => {
    if (!selectedNode) {
      return new Set<string>();
    }

    const related = new Set<string>();

    related.add(selectedNode);

    for (const edge of graph.edges) {
      if (edge.from === selectedNode) {
        related.add(edge.to);
      }

      if (edge.to === selectedNode) {
        related.add(edge.from);
      }
    }

    return related;
  }, [selectedNode, graph.edges]);

  /*
   * ------------------------------------------
   * FIND RELATED EDGES
   * ------------------------------------------
   */

  const relatedEdges = useMemo(() => {
    if (!selectedNode) {
      return new Set<string>();
    }

    const related = new Set<string>();

    for (let index = 0; index < graph.edges.length; index++) {
      const edge = graph.edges[index];

      if (edge.from === selectedNode || edge.to === selectedNode) {
        related.add(`${edge.from}-${edge.to}-${index}`);
      }
    }

    return related;
  }, [selectedNode, graph.edges]);

  /*
   * ------------------------------------------
   * STYLE NODES
   * ------------------------------------------
   */

  const displayNodes = useMemo(() => {
    return layoutedGraph.nodes.map((node) => {
      const isSelected = selectedNode === node.id;

      const isRelated = relatedNodes.has(node.id);

      const isDimmed = selectedNode !== null && !isRelated;

      return {
        ...node,

        style: {
          ...node.style,

          opacity: isDimmed ? 0.2 : 1,

          border: isSelected ? "2px solid #f59e0b" : node.style?.border,

          boxShadow: isSelected ? "0 0 20px rgba(245,158,11,0.35)" : undefined,

          transition:
            "opacity 0.2s ease, border 0.2s ease, box-shadow 0.2s ease",
        },
      };
    });
  }, [layoutedGraph.nodes, selectedNode, relatedNodes]);

  /*
   * ------------------------------------------
   * STYLE EDGES
   * ------------------------------------------
   */

  const displayEdges = useMemo(() => {
    return layoutedGraph.edges.map((edge) => {
      const isRelated = relatedEdges.has(edge.id);

      const isDimmed = selectedNode !== null && !isRelated;

      return {
        ...edge,

        style: {
          ...edge.style,

          opacity: isDimmed ? 0.08 : 0.75,

          strokeWidth: isRelated ? 2.5 : edge.style?.strokeWidth,

          transition: "opacity 0.2s ease",
        },

        labelStyle: {
          ...edge.labelStyle,

          opacity: isDimmed ? 0.05 : 1,
        },
      };
    });
  }, [layoutedGraph.edges, selectedNode, relatedEdges]);

  /*
   * ------------------------------------------
   * NODE CLICK
   * ------------------------------------------
   */

  const handleNodeClick: NodeMouseHandler = (_event, node) => {
    setSelectedNode((current) => (current === node.id ? null : node.id));
  };

  const selectedNodeData = graph.nodes.find((node) => node.id === selectedNode);

  const directDependencies = selectedNode
    ? graph.edges.filter((edge) => edge.from === selectedNode).length
    : 0;

  const directDependents = selectedNode
    ? graph.edges.filter((edge) => edge.to === selectedNode).length
    : 0;

  return (
    <div
      className={
        className ||
        "relative h-[850px] w-full overflow-hidden rounded-xl border border-white/[0.08] bg-[#080c12]"
      }
    >
      <ReactFlow
        nodes={displayNodes}
        edges={displayEdges}
        fitView
        fitViewOptions={{
          padding: isFullscreen ? 0.05 : 0.2,
          minZoom: isFullscreen ? 0.25 : 0.15,
          maxZoom: isFullscreen ? 2 : 1,
        }}
        nodesConnectable={false}
        nodesDraggable={true}
        elementsSelectable={true}
        onNodeClick={handleNodeClick}
        onPaneClick={() => setSelectedNode(null)}
        attributionPosition="bottom-left"
      >
        <Background gap={20} size={1} />

        <Controls
          showInteractive={false}
          style={{
            background: "#0f172a",
            border: "1px solid #334155",
            borderRadius: 8,
          }}
        />
      </ReactFlow>

      {selectedNodeData && (
        <div className="absolute right-4 top-4 z-20 w-[280px] rounded-lg border border-white/[0.08] bg-[#0d121b]/95 p-4 shadow-2xl backdrop-blur">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Selected node
              </p>

              <p className="mt-1 break-all font-mono text-xs text-white">
                {selectedNodeData.id}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setSelectedNode(null)}
              className="shrink-0 rounded px-2 py-1 text-xs text-slate-500 transition hover:bg-white/[0.05] hover:text-white"
            >
              ×
            </button>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            <div className="rounded-md border border-white/[0.06] bg-white/[0.02] p-2">
              <p className="text-[9px] uppercase text-slate-600">Type</p>

              <p className="mt-1 text-[11px] font-medium text-indigo-300">
                {selectedNodeData.type}
              </p>
            </div>

            <div className="rounded-md border border-white/[0.06] bg-white/[0.02] p-2">
              <p className="text-[9px] uppercase text-slate-600">Depends on</p>

              <p className="mt-1 text-sm font-semibold text-white">
                {directDependencies}
              </p>
            </div>

            <div className="rounded-md border border-white/[0.06] bg-white/[0.02] p-2">
              <p className="text-[9px] uppercase text-slate-600">Used by</p>

              <p className="mt-1 text-sm font-semibold text-white">
                {directDependents}
              </p>
            </div>
          </div>

          <p className="mt-3 text-[10px] leading-4 text-slate-600">
            Click the node again or click the graph background to clear the
            selection.
          </p>
        </div>
      )}

      {!selectedNode && (
        <div className="pointer-events-none absolute left-4 top-4 z-10 rounded-md border border-white/[0.06] bg-[#0d121b]/90 px-3 py-2 text-[10px] text-slate-500 backdrop-blur">
          Click a node to inspect its dependencies
        </div>
      )}
    </div>
  );
}
